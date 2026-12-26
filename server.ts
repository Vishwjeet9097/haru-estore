import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { INITIAL_STATE } from './src/data/seed';
import { Coupon, CrmCustomer, Order, PaymentMethod, Product } from './src/types';
import { extractPdfMetadataAndText } from './server/pdfExtract';
import {
  buildThemeHeadStyleTag,
  evaluateThemeContrast,
  getPresetById,
  isValidHexColor,
  normalizeSemanticTheme,
  semanticToThemeTokens,
} from './src/utils/theme';
import {
  OAUTH_SESSION_COOKIE_NAME,
  OAUTH_STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteOAuthSessionBinding,
  getGoogleRedirectUri,
  getOAuthSessionToken,
  isAllowedRequestOrigin,
  parseCookieHeader,
  renderOAuthCallbackHtml,
  saveOAuthSessionBinding,
} from './server/oauthHelpers';
import { createLaravelPreviewRouter } from './server/laravelPreview';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = __dirname;
const PRIVATE_DIR = path.resolve(ROOT, 'server', 'private');
const PDF_DIR = path.resolve(PRIVATE_DIR, 'pdfs');
const PRIVATE_UPLOAD_PDF_DIR = process.env.PRIVATE_UPLOADS_DIR
  ? path.resolve(process.env.PRIVATE_UPLOADS_DIR)
  : path.resolve(PRIVATE_DIR, 'uploads', 'pdfs');
const PUBLIC_UPLOAD_IMG_DIR = process.env.PUBLIC_UPLOADS_DIR
  ? path.resolve(process.env.PUBLIC_UPLOADS_DIR)
  : path.resolve(ROOT, 'public', 'uploads', 'products');
const PREVIEW_DIR = path.resolve(PRIVATE_DIR, 'previews');
const MASCOT_DIR = path.resolve(PRIVATE_DIR, 'assets', 'calendar-2027');
const DATA_DIR = path.resolve(PRIVATE_DIR, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const FONT_DIR = path.resolve(ROOT, 'public', 'fonts');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(PDF_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_UPLOAD_PDF_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_UPLOAD_IMG_DIR, { recursive: true });
fs.mkdirSync(PREVIEW_DIR, { recursive: true });

// Session signing key (never hardcoded; ephemeral fallback when unset in env)
const SESSION_SIGNING_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const DEMO_MODE = process.env.APP_DEMO_MODE !== 'false';
const PORT = Number(process.env.PORT) || 3000;

function isPlaceholderKey(val: string | undefined): boolean {
  if (!val) return true;
  const trimmed = val.trim();
  return !trimmed || trimmed.includes('DUMMY') || trimmed.includes('YOUR_') || trimmed.includes('MY_');
}

const RAZORPAY_KEY_ID = (process.env.RAZORPAY_KEY_ID || '').trim();
const RAZORPAY_KEY_SECRET = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const DEMO_BYPASS_EMAIL = (process.env.DEMO_BYPASS_EMAIL || 'demo@harupaper.in').trim().toLowerCase();
const HAS_LIVE_RAZORPAY =
  !DEMO_MODE && !isPlaceholderKey(RAZORPAY_KEY_ID) && !isPlaceholderKey(RAZORPAY_KEY_SECRET);
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
const GOOGLE_CLIENT_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
const HAS_GOOGLE_OAUTH =
  !isPlaceholderKey(GOOGLE_CLIENT_ID) && !isPlaceholderKey(GOOGLE_CLIENT_SECRET);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || isPlaceholderKey(apiKey)) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// ---------------------------------------------------------------------------
// Path confinement helper (prevents path traversal)
// ---------------------------------------------------------------------------
function safeResolveWithin(baseDir: string, ...segments: string[]): string | null {
  const cleaned = segments.map((s) => s.replace(/[^a-zA-Z0-9._-]/g, ''));
  if (cleaned.some((s) => !s || s === '.' || s === '..')) return null;
  const target = path.resolve(baseDir, ...cleaned);
  if (!target.startsWith(baseDir + path.sep)) return null;
  return target;
}

// ---------------------------------------------------------------------------
// Password hashing (scrypt + per-user random salt + timingSafeEqual)
// ---------------------------------------------------------------------------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ---------------------------------------------------------------------------
// Persistent Server Store (kept strictly inside server/private/data/)
// ---------------------------------------------------------------------------
interface StoredUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  ageConfirmed18Plus: boolean;
  role: 'customer' | 'admin';
  passwordHash: string;
  joinedAt: string;
  authProvider?: 'email' | 'google' | 'google_demo';
}

interface StoredDownloadGrant {
  token: string;
  orderId: string;
  orderNumber: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  format: string;
  fileSize: string;
  variant: 'A4' | 'US_LETTER';
  expiresAt: string;
  maxDownloads: number;
  downloadsUsed: number;
}

interface StoredOrder extends Omit<Order, 'status' | 'downloads'> {
  userId: string;
  paymentMode?: 'demo_bypass' | 'razorpay';
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  downloads: StoredDownloadGrant[];
}

interface ServerStore {
  adminPasswordHash: string | null;
  users: StoredUser[];
  products: Product[];
  coupons: Coupon[];
  orders: StoredOrder[];
  crmCustomers: CrmCustomer[];
  settings: typeof INITIAL_STATE.settings;
  leads: typeof INITIAL_STATE.leads;
  tickets: typeof INITIAL_STATE.tickets;
  emailLogs: typeof INITIAL_STATE.emailLogs;
  deletionRequests: typeof INITIAL_STATE.deletionRequests;
  activityLog: typeof INITIAL_STATE.activityLog;
}

function mapProductToPdfFile(slug: string, variant: 'A4' | 'US_LETTER' = 'A4'): string | null {
  if (slug === '2027-pastel-friends-calendar') {
    return variant === 'US_LETTER'
      ? '2027-pastel-friends-calendar-us-letter.pdf'
      : '2027-pastel-friends-calendar-a4.pdf';
  }
  if (slug === 'free-2027-gentle-start-sampler') {
    return 'free-2027-gentle-start-sampler.pdf';
  }
  const exact = `${slug.replace(/[^a-z0-9-]/g, '')}.pdf`;
  const resolved = safeResolveWithin(PDF_DIR, exact);
  if (resolved && fs.existsSync(resolved)) return exact;
  return null;
}

function loadStore(): ServerStore {
  if (fs.existsSync(STORE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<ServerStore>;
      return {
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        users: Array.isArray(parsed.users) ? parsed.users : [],
        products: Array.isArray(parsed.products) ? parsed.products : INITIAL_STATE.products,
        coupons: Array.isArray(parsed.coupons) ? parsed.coupons : INITIAL_STATE.coupons,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        crmCustomers: Array.isArray(parsed.crmCustomers) ? parsed.crmCustomers : INITIAL_STATE.crmCustomers,
        settings: {
          ...INITIAL_STATE.settings,
          ...(parsed.settings || {}),
          showAdminFooterLink: parsed.settings?.showAdminFooterLink !== false,
          theme: {
            ...INITIAL_STATE.settings.theme,
            ...(parsed.settings?.theme || {}),
          },
          demoMode: DEMO_MODE,
        },
        leads: Array.isArray(parsed.leads) ? parsed.leads : INITIAL_STATE.leads,
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : INITIAL_STATE.tickets,
        emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : INITIAL_STATE.emailLogs,
        deletionRequests: Array.isArray(parsed.deletionRequests) ? parsed.deletionRequests : INITIAL_STATE.deletionRequests,
        activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : INITIAL_STATE.activityLog,
      };
    } catch {
      // Fall through to clean seed
    }
  }
  const seed: ServerStore = {
    adminPasswordHash: null,
    users: [],
    products: INITIAL_STATE.products.map((p) => ({
      ...p,
      // Strip any raw public paths to private mascots
      imageUrl: p.productKey === 'B' ? undefined : p.imageUrl,
    })),
    coupons: INITIAL_STATE.coupons,
    orders: [],
    crmCustomers: INITIAL_STATE.crmCustomers,
    settings: {
      ...INITIAL_STATE.settings,
      showAdminFooterLink: true,
      demoMode: DEMO_MODE,
    },
    leads: INITIAL_STATE.leads,
    tickets: INITIAL_STATE.tickets,
    emailLogs: INITIAL_STATE.emailLogs,
    deletionRequests: INITIAL_STATE.deletionRequests,
    activityLog: INITIAL_STATE.activityLog,
  };
  saveStore(seed);
  return seed;
}

function saveStore(store: ServerStore) {
  const tmp = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_FILE);
}

const store = loadStore();

// ---------------------------------------------------------------------------
// In-Memory Server-Verified Bearer Sessions
// ---------------------------------------------------------------------------
interface SessionInfo {
  userId: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  expiresAt: number;
}

const sessions = new Map<string, SessionInfo>();

function createSession(info: Omit<SessionInfo, 'expiresAt'>): string {
  const raw = crypto.randomBytes(28).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(raw).digest('base64url').slice(0, 16);
  const token = `${raw}.${sig}`;
  sessions.set(token, { ...info, expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 7 });
  return token;
}

function getSessionFromReq(req: Request): SessionInfo | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  const s = sessions.get(token);
  if (!s) return null;
  if (Date.now() > s.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return s;
}

interface AuthedRequest extends Request {
  session?: SessionInfo;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const s = getSessionFromReq(req);
  if (!s) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.session = s;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const s = getSessionFromReq(req);
  if (!s) {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  if (s.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: admin access required.' });
    return;
  }
  req.session = s;
  next();
}

// ---------------------------------------------------------------------------
// PDF Buyer Order-Number Footer Stamping (server-side on every paid download)
// ---------------------------------------------------------------------------
async function stampOrderFooter(
  sourcePdfPath: string,
  orderNumber: string,
  buyerEmail: string
): Promise<Uint8Array> {
  const bytes = fs.readFileSync(sourcePdfPath);
  const pdfDoc = await PDFDocument.load(bytes);
  pdfDoc.registerFontkit(fontkit);
  const krFontBytes = fs.readFileSync(path.join(FONT_DIR, 'NanumGothic-Regular.ttf'));
  const font = await pdfDoc.embedFont(krFontBytes, { subset: true });

  const footerText = `© Haru (하루) · harupaper.in · Order ${orderNumber} · Licensed personal copy for ${buyerEmail}`;
  const pages = pdfDoc.getPages();
  pages.forEach((p) => {
    p.drawText(footerText, {
      x: 36,
      y: 13,
      size: 6.5,
      font,
      color: rgb(0.45, 0.38, 0.35),
      opacity: 0.78,
    });
  });

  return pdfDoc.save();
}

async function generateOnDemandPaidPdf(
  product: Product,
  orderNumber: string,
  buyerEmail: string
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const serifBold = await doc.embedFont(fs.readFileSync(path.join(FONT_DIR, 'NotoSerifDisplay-Bold.ttf')), { subset: true });
  const krReg = await doc.embedFont(fs.readFileSync(path.join(FONT_DIR, 'NanumGothic-Regular.ttf')), { subset: true });
  const page = doc.addPage([595.28, 841.89]);
  page.drawRectangle({ x: 0, y: 0, width: 595.28, height: 841.89, color: rgb(0.98, 0.96, 0.945) });
  page.drawText(product.title, { x: 48, y: 760, size: 26, font: serifBold, color: rgb(0.24, 0.19, 0.16) });
  page.drawText(product.subtitle, { x: 48, y: 726, size: 11, font: krReg, color: rgb(0.44, 0.38, 0.35) });
  page.drawText(`Format: ${product.format}  ·  ${product.pages} pages  ·  Full edition queued in Phase C`, {
    x: 48,
    y: 696,
    size: 10,
    font: krReg,
    color: rgb(0.66, 0.33, 0.25),
  });
  page.drawText(`© Haru (하루) · harupaper.in · Order ${orderNumber} · Licensed personal copy for ${buyerEmail}`, {
    x: 36,
    y: 13,
    size: 6.5,
    font: krReg,
    color: rgb(0.45, 0.38, 0.35),
  });
  return doc.save();
}

// ---------------------------------------------------------------------------
// Public product sanitizer (strips private/admin/draft fields!)
// ---------------------------------------------------------------------------
function toPublicProduct(p: Product) {
  const previewFolder = safeResolveWithin(PREVIEW_DIR, p.slug);
  let serverPreviewCount = 0;
  if (previewFolder && fs.existsSync(previewFolder)) {
    serverPreviewCount = fs.readdirSync(previewFolder).filter((f) => f.endsWith('.jpg')).length;
  }

  return {
    id: p.id,
    slug: p.slug,
    productKey: p.productKey,
    title: p.title,
    subtitle: p.subtitle,
    category: p.category,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    format: p.format,
    fileSize: p.fileSize,
    pages: p.pages,
    language: p.language,
    ageGroup: p.ageGroup,
    skills: p.skills,
    learningOutcomes: p.learningOutcomes,
    howToUse: p.howToUse,
    productFaqs: p.productFaqs,
    licence: p.licence,
    ageNote: p.ageNote,
    hasRealPdf: Boolean(p.isBundle || mapProductToPdfFile(p.slug)),
    pdfSizes: p.pdfSizes,
    isNew: p.isNew,
    isBestSeller: p.isBestSeller,
    isBundle: p.isBundle,
    isFree: p.isFree,
    publishStatus: 'published' as const,
    art: p.art,
    accentBg: p.accentBg,
    description: p.description,
    whatsIncluded: p.whatsIncluded,
    tags: p.tags,
    active: true,
    reviews: p.reviews.filter((r) => r.approved),
    // Strictly server-burned low-res preview URLs only — NEVER clean originals!
    previewPages: p.isBundle
      ? (p.previewPages || []).filter((pg) => pg.imageUrl?.startsWith('/api/previews/'))
      : serverPreviewCount > 0
        ? Array.from({ length: serverPreviewCount }, (_, idx) => ({
            label: `Preview ${idx + 1}`,
            imageUrl: `/api/previews/${encodeURIComponent(p.slug)}/${idx + 1}`,
            caption: `Watermarked sample page ${idx + 1} of ${p.pages}`,
          }))
        : (p.previewPages || []).slice(0, 3).map((pg, idx) => ({
            label: pg.label,
            art: pg.art,
            caption: pg.caption || `Sample preview ${idx + 1}`,
          })),
    imageUrl: p.isBundle
      ? p.imageUrl
      : serverPreviewCount > 0
        ? `/api/previews/${encodeURIComponent(p.slug)}/1`
        : p.imageUrl,
  };
}

// ---------------------------------------------------------------------------
// Express Setup
// ---------------------------------------------------------------------------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));

// Public product image uploads (served cleanly with nosniff; PDFs stay strictly private)
app.use(
  '/uploads/products',
  express.static(PUBLIC_UPLOAD_IMG_DIR, {
    fallthrough: false,
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);
app.use('/uploads/products', (_err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(404).json({ error: 'Image not found' });
});

// Explicitly block direct access to private/paid folders
app.use(['/server', '/assets/calendar-2027', '/private', '/downloads', '/scripts'], (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ---------------------------------------------------------------------------
// Auth Routes
// ---------------------------------------------------------------------------
app.get('/api/auth/status', (_req, res) => {
  const adminConfigured = Boolean(process.env.ADMIN_PASSCODE || store.adminPasswordHash);
  res.json({ adminConfigured, demoMode: DEMO_MODE, googleConfigured: HAS_GOOGLE_OAUTH });
});

app.get('/api/payments/config', (_req, res) => {
  res.json({
    mode: HAS_LIVE_RAZORPAY ? 'razorpay' : 'demo_bypass',
    keyId: HAS_LIVE_RAZORPAY ? RAZORPAY_KEY_ID : 'rzp_test_DUMMY_KEY_ID',
    demoBypassAllowed: !HAS_LIVE_RAZORPAY,
    demoEmail: DEMO_MODE ? DEMO_BYPASS_EMAIL : null,
  });
});

// One-click demo buyer login (strictly disabled when APP_DEMO_MODE=false)
app.post('/api/auth/demo-login', (_req, res) => {
  if (!DEMO_MODE) {
    res.status(404).json({ error: 'Demo login is disabled in live mode.' });
    return;
  }
  let user = store.users.find((u) => u.email === DEMO_BYPASS_EMAIL);
  if (!user) {
    user = {
      id: 'usr-demo-buyer',
      name: 'Demo Buyer',
      email: DEMO_BYPASS_EMAIL,
      phone: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      ageConfirmed18Plus: true,
      role: 'customer',
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    store.users.push(user);
    saveStore(store);
  }
  const token = createSession({ userId: user.id, email: user.email, name: user.name, role: 'customer' });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: user.city,
      state: user.state,
      ageConfirmed18Plus: user.ageConfirmed18Plus,
      joinedAt: user.joinedAt,
      authProvider: user.authProvider || 'email',
    },
  });
});

// Google OAuth 2.0 popup flow (server-side code exchange + PKCE + email_verified check)
const OAUTH_STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const OAUTH_SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

app.get('/api/auth/google/url', (req, res) => {
  if (!HAS_GOOGLE_OAUTH) {
    res.status(500).json({ error: 'Google OAuth credentials are not configured on the server.' });
    return;
  }
  const ageConfirmed18Plus = req.query.ageConfirmed18Plus === 'true' || req.query.ageConfirmed18Plus === '1';
  if (!ageConfirmed18Plus) {
    res.status(400).json({ error: 'Please confirm you are 18 years or older before continuing with Google.' });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState(true);
  res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
    ...OAUTH_STATE_COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: getGoogleRedirectUri('/auth/callback'),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });

  res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const oauthError = typeof req.query.error === 'string' ? req.query.error : undefined;
  const code = typeof req.query.code === 'string' ? req.query.code : undefined;
  const state = typeof req.query.state === 'string' ? req.query.state : undefined;
  const cookies = parseCookieHeader(req.headers.cookie);
  const stateNonce = cookies[OAUTH_STATE_COOKIE_NAME];

  res.clearCookie(OAUTH_STATE_COOKIE_NAME, OAUTH_STATE_COOKIE_OPTIONS);

  const pending = !oauthError && code ? consumeOAuthState(state, stateNonce) : null;
  if (!pending || !code) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, oauthError || 'Invalid or expired sign-in state. Please try again.'));
    return;
  }

  try {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        code,
        code_verifier: pending.codeVerifier,
        redirect_uri: getGoogleRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json().catch(() => ({}))) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Google token exchange failed');
    }

    const profileResp = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = (await profileResp.json().catch(() => ({}))) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    if (!profileResp.ok || !profile.email) {
      throw new Error('Could not read Google account profile');
    }
    if (!profile.email_verified) {
      res
        .status(403)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Your Google email must be verified to sign in.'));
      return;
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const displayName = (profile.name || normalizedEmail.split('@')[0] || 'Reader').trim();

    let user = store.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      user = {
        id: `usr-${crypto.randomBytes(6).toString('hex')}`,
        name: displayName,
        email: normalizedEmail,
        phone: '',
        city: '',
        state: 'Karnataka',
        ageConfirmed18Plus: pending.ageConfirmed18Plus,
        role: 'customer',
        passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
        joinedAt: new Date().toISOString().slice(0, 10),
        authProvider: 'google',
      };
      store.users.push(user);
      saveStore(store);
    } else {
      let dirty = false;
      if (pending.ageConfirmed18Plus && !user.ageConfirmed18Plus) {
        user.ageConfirmed18Plus = true;
        dirty = true;
      }
      if (!user.authProvider || user.authProvider === 'google_demo') {
        user.authProvider = 'google';
        dirty = true;
      }
      if (!user.name && displayName) {
        user.name = displayName;
        dirty = true;
      }
      if (dirty) saveStore(store);
    }

    // Never auto-grant admin via Google sign-in; keep buyer role scoped strictly to customer
    const appToken = createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: 'customer',
    });

    const oauthSid = crypto.randomBytes(32).toString('hex');
    saveOAuthSessionBinding(oauthSid, appToken);
    res.cookie(OAUTH_SESSION_COOKIE_NAME, oauthSid, {
      ...OAUTH_SESSION_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Google OAuth callback error:', err instanceof Error ? err.message : 'unknown');
    // Avoid 502/503/504 because proxy intercepts them with warmup.html
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Google sign-in could not be completed. Please try again.'));
  }
});

// Exchanges HttpOnly OAuth session cookie for the app's in-memory session token + safe profile
app.get('/api/auth/oauth/session', (req, res) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  const oauthSid = cookies[OAUTH_SESSION_COOKIE_NAME];
  const appToken = getOAuthSessionToken(oauthSid);
  if (!appToken) {
    res.status(401).json({ error: 'No active Google sign-in session.' });
    return;
  }
  const s = sessions.get(appToken);
  if (!s || Date.now() > s.expiresAt) {
    deleteOAuthSessionBinding(oauthSid);
    res.clearCookie(OAUTH_SESSION_COOKIE_NAME, OAUTH_SESSION_COOKIE_OPTIONS);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === s.userId);
  if (!user) {
    deleteOAuthSessionBinding(oauthSid);
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  res.json({
    token: appToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'customer' as const,
      city: user.city,
      state: user.state,
      ageConfirmed18Plus: user.ageConfirmed18Plus,
      joinedAt: user.joinedAt,
      authProvider: user.authProvider || 'google',
    },
  });
});

// Clearly labelled fallback when GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are unset.
// Strictly disabled (404) when APP_DEMO_MODE=false or when real Google OAuth keys exist.
app.post('/api/auth/demo-google', (req, res) => {
  if (!DEMO_MODE || HAS_GOOGLE_OAUTH) {
    res.status(404).json({ error: 'Fallback Google login is disabled when OAuth keys are active.' });
    return;
  }
  const ageConfirmed18Plus = Boolean(req.body?.ageConfirmed18Plus);
  if (!ageConfirmed18Plus) {
    res.status(400).json({ error: 'Please confirm you are 18 years or older before continuing.' });
    return;
  }
  const email = DEMO_BYPASS_EMAIL;
  let user = store.users.find((u) => u.email === email);
  if (!user) {
    user = {
      id: 'usr-demo-buyer',
      name: 'Reader Account',
      email,
      phone: '',
      city: 'Bengaluru',
      state: 'Karnataka',
      ageConfirmed18Plus: true,
      role: 'customer',
      passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
      joinedAt: new Date().toISOString().slice(0, 10),
      authProvider: 'google_demo',
    };
    store.users.push(user);
    saveStore(store);
  } else if (!user.ageConfirmed18Plus) {
    user.ageConfirmed18Plus = true;
    saveStore(store);
  }
  const token = createSession({ userId: user.id, email: user.email, name: user.name, role: 'customer' });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: user.city,
      state: user.state,
      ageConfirmed18Plus: user.ageConfirmed18Plus,
      joinedAt: user.joinedAt,
      authProvider: 'google_demo' as const,
    },
  });
});

// First-run atomic admin setup when env passcode is unset and no admin hash saved
app.post('/api/auth/admin/setup', (req, res) => {
  if (process.env.ADMIN_PASSCODE || store.adminPasswordHash) {
    res.status(409).json({ error: 'Admin password is already configured.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'admin@harupaper.in';
  if (password.length < 8) {
    res.status(400).json({ error: 'Choose an admin password of at least 8 characters.' });
    return;
  }
  store.adminPasswordHash = hashPassword(password);
  store.activityLog.unshift({
    id: `act-${Date.now()}`,
    actor: email,
    action: 'Claimed first-run Admin password (scrypt hashed)',
    timestamp: new Date().toISOString(),
  });
  saveStore(store);

  const token = createSession({ userId: 'admin-owner', email, name: 'Store Owner', role: 'admin' });
  res.status(201).json({ token, user: { id: 'admin-owner', email, name: 'Store Owner', role: 'admin' } });
});

app.post('/api/auth/admin/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'admin@harupaper.in';
  const envPass = process.env.ADMIN_PASSCODE || '';

  let valid = false;
  if (envPass) {
    valid = timingSafeTextEqual(password, envPass);
  } else if (store.adminPasswordHash) {
    valid = verifyPassword(password, store.adminPasswordHash);
  } else {
    res.status(409).json({ error: 'Admin password not set yet. Complete first-run setup.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Incorrect admin credentials.' });
    return;
  }

  const token = createSession({ userId: 'admin-owner', email, name: 'Store Owner', role: 'admin' });
  res.json({ token, user: { id: 'admin-owner', email, name: 'Store Owner', role: 'admin' } });
});

app.post('/api/auth/register', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const ageConfirmed18Plus = Boolean(req.body?.ageConfirmed18Plus);

  if (!name || !email || !email.includes('@') || password.length < 6) {
    res.status(400).json({ error: 'Provide your name, a valid email, and a password (6+ characters).' });
    return;
  }
  if (!ageConfirmed18Plus) {
    res.status(400).json({ error: 'Account holders must confirm they are 18 years or older.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const user: StoredUser = {
    id: `usr-${crypto.randomBytes(6).toString('hex')}`,
    name,
    email,
    phone: '',
    city: '',
    state: 'Karnataka',
    ageConfirmed18Plus: true,
    role: 'customer',
    passwordHash: hashPassword(password),
    joinedAt: new Date().toISOString().slice(0, 10),
  };
  store.users.push(user);
  saveStore(store);

  const token = createSession({ userId: user.id, email: user.email, name: user.name, role: 'customer' });
  res.status(201).json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: user.city,
      state: user.state,
      ageConfirmed18Plus: user.ageConfirmed18Plus,
      joinedAt: user.joinedAt,
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = createSession({ userId: user.id, email: user.email, name: user.name, role: user.role });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      city: user.city,
      state: user.state,
      ageConfirmed18Plus: user.ageConfirmed18Plus,
      joinedAt: user.joinedAt,
    },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.session });
});

app.post('/api/auth/logout', (req, res) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  const oauthSid = cookies[OAUTH_SESSION_COOKIE_NAME];
  if (oauthSid) {
    if (req.headers.origin && !isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const boundToken = getOAuthSessionToken(oauthSid);
    if (boundToken) sessions.delete(boundToken);
    deleteOAuthSessionBinding(oauthSid);
    res.clearCookie(OAUTH_SESSION_COOKIE_NAME, OAUTH_SESSION_COOKIE_OPTIONS);
  }
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    sessions.delete(auth.slice(7).trim());
  }
  res.json({ ok: true });
});

// ---------------------------------------------------------------------------
// Public Catalog & Server-Burned Watermarked Preview Endpoints
// ---------------------------------------------------------------------------
app.get('/api/catalog', (_req, res) => {
  const published = store.products
    .filter((p) => p.active && p.publishStatus === 'published')
    .map(toPublicProduct);

  res.json({
    products: published,
    settings: {
      brandName: store.settings.brandName,
      koreanName: store.settings.koreanName,
      tagline: store.settings.tagline,
      logoMode: store.settings.logoMode,
      announcementEnabled: store.settings.announcementEnabled,
      announcementText: store.settings.announcementText,
      heroTitle: store.settings.heroTitle,
      heroSubtitle: store.settings.heroSubtitle,
      supportEmail: store.settings.supportEmail,
      grievanceEmail: store.settings.grievanceEmail,
      whatsappNumber: store.settings.whatsappNumber,
      studioCity: store.settings.studioCity,
      businessLegalName: store.settings.businessLegalName,
      gstNumber: store.settings.gstNumber,
      theme: store.settings.theme,
      showAdminFooterLink: store.settings.showAdminFooterLink !== false,
      demoMode: DEMO_MODE,
    },
  });
});

// Public Newsletter / Freebie Lead capture (validated & stored for CRM)
app.post('/api/leads', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : 'Reader';
  const consent18Plus = Boolean(req.body?.consent18Plus);
  const source = req.body?.source === 'Free Download Unlock' ? 'Free Download Unlock' : 'Footer Newsletter';
  const unlockedProduct = typeof req.body?.unlockedProduct === 'string' ? req.body.unlockedProduct.trim().slice(0, 120) : undefined;
  if (!email || !email.includes('@') || email.length > 160 || !consent18Plus) {
    res.status(400).json({ error: 'Valid email and 18+ confirmation required.' });
    return;
  }
  const lead = {
    id: `lead-${crypto.randomBytes(5).toString('hex')}`,
    name: name || 'Reader',
    email,
    source: source as 'Footer Newsletter' | 'Free Download Unlock',
    consent18Plus: true,
    marketingConsent: true,
    createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    unlockedProduct,
  };
  store.leads.unshift(lead);
  saveStore(store);
  res.status(201).json({ lead });
});

// Public Support Ticket submission (validated & stored for Admin Support desk)
app.post('/api/tickets', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 140) : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 2000) : '';
  const orderRef = typeof req.body?.orderRef === 'string' ? req.body.orderRef.trim().slice(0, 60) : undefined;
  if (!name || !email || !email.includes('@') || !subject || !message) {
    res.status(400).json({ error: 'Name, valid email, subject, and message are required.' });
    return;
  }
  const ticket = {
    id: `tkt-${crypto.randomBytes(5).toString('hex')}`,
    name,
    email,
    subject,
    message,
    orderRef,
    status: 'open' as const,
    createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
  };
  store.tickets.unshift(ticket);
  saveStore(store);
  res.status(201).json({ ticket });
});

// Serves ONLY low-res JPEG previews with diagonal "HARU © Preview" burned into pixels!
app.get(['/api/previews/:slug/:page', '/api/v1/previews/:slug/:page'], (req, res) => {
  const target = safeResolveWithin(PREVIEW_DIR, req.params.slug, `${req.params.page}.jpg`);
  if (!target || !fs.existsSync(target)) {
    res.status(404).json({ error: 'Preview page not found.' });
    return;
  }
  res.setHeader('Content-Type', 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  fs.createReadStream(target).pipe(res);
});

// Freebie Download (PDF stamped with © Haru & website on every page!)
app.get('/api/freebies/:slug/download', (req, res) => {
  const product = store.products.find((p) => p.slug === req.params.slug && p.isFree && p.active);
  if (!product) {
    res.status(404).json({ error: 'Free download not found.' });
    return;
  }
  const filename = mapProductToPdfFile(product.slug);
  if (!filename) {
    res.status(404).json({ error: 'Free file unavailable.' });
    return;
  }
  const fullPath = safeResolveWithin(PDF_DIR, filename);
  if (!fullPath || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Free file unavailable.' });
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${product.slug}.pdf"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  fs.createReadStream(fullPath).pipe(res);
});

// ---------------------------------------------------------------------------
// Server-Authoritative Orders & Checkout
// (Prices, discounts, GST, and payment status set EXCLUSIVELY by the server!)
// ---------------------------------------------------------------------------
app.post('/api/orders/checkout', requireAuth, async (req: AuthedRequest, res) => {
  const session = req.session!;
  const rawItems: Array<{ productId?: string }> = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Cart is empty.' });
    return;
  }
  if (!req.body?.ageConfirmed18Plus) {
    res.status(400).json({ error: 'Buyer must confirm they are 18 years or older.' });
    return;
  }

  // Deduplicate single digital items (never duplicate charges!)
  const uniqueIds = Array.from(
    new Set(rawItems.map((i) => (typeof i?.productId === 'string' ? i.productId : '')).filter(Boolean))
  );
  const resolvedItems = uniqueIds
    .map((id) => store.products.find((p) => p.id === id && p.active && p.publishStatus === 'published' && !p.isFree))
    .filter((p): p is Product => Boolean(p));

  if (resolvedItems.length === 0) {
    res.status(400).json({ error: 'No valid paid items found in cart.' });
    return;
  }

  // Compute subtotal strictly from server catalog
  const subtotal = resolvedItems.reduce((sum, p) => sum + p.price, 0);

  // Verify coupon strictly on server
  const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode.trim().toUpperCase() : '';
  const coupon = couponCode
    ? store.coupons.find((c) => c.code.toUpperCase() === couponCode && c.active && subtotal >= c.minOrder)
    : undefined;
  const discount = coupon ? Math.round((subtotal * coupon.discountPercent) / 100) : 0;

  const wantGst = Boolean(req.body?.wantGst);
  const taxable = Math.max(0, subtotal - discount);
  const gstAmount = wantGst ? Math.round(taxable * 0.18) : 0;
  const total = taxable + gstAmount;

  const orderId = `ord-${crypto.randomBytes(6).toString('hex')}`;
  const orderNumber = `HR-2027-${Math.floor(1000 + Math.random() * 9000)}`;
  const validMethod: PaymentMethod = ['upi', 'card', 'netbanking', 'wallet'].includes(req.body?.paymentMethod)
    ? req.body.paymentMethod
    : 'upi';

  const isDemoBypassOrder = !HAS_LIVE_RAZORPAY || (DEMO_MODE && session.email.toLowerCase() === DEMO_BYPASS_EMAIL);
  let razorpayOrderId = `order_demo_${crypto.randomBytes(7).toString('hex')}`;

  if (!isDemoBypassOrder) {
    try {
      const authHeader = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const rpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: total * 100, // INR -> paise
          currency: 'INR',
          receipt: orderNumber,
        }),
      });
      if (!rpRes.ok) {
        const errBody = await rpRes.text().catch(() => '');
        console.error('Razorpay order create error:', errBody);
        res.status(502).json({ error: 'Unable to reach Razorpay. Check API keys in environment.' });
        return;
      }
      const rpData = (await rpRes.json()) as { id: string };
      razorpayOrderId = rpData.id;
    } catch (err) {
      console.error('Razorpay network error:', err);
      res.status(502).json({ error: 'Payment gateway unavailable. Please try again.' });
      return;
    }
  }

  const order: StoredOrder = {
    id: orderId,
    orderNumber,
    userId: session.userId,
    createdAt: new Date().toISOString(),
    customerName: typeof req.body?.customerName === 'string' && req.body.customerName.trim() ? req.body.customerName.trim() : session.name,
    customerEmail: session.email,
    isGuest: false,
    isDemo: isDemoBypassOrder,
    paymentMode: isDemoBypassOrder ? 'demo_bypass' : 'razorpay',
    items: resolvedItems.map((p) => ({
      productId: p.id,
      title: p.title,
      price: p.price, // authoritative server price!
      quantity: 1,
      format: p.format,
    })),
    subtotal,
    discount,
    couponCode: coupon?.code,
    gstAmount,
    total,
    gstin: wantGst && typeof req.body?.gstin === 'string' ? req.body.gstin.trim().toUpperCase() : undefined,
    companyName: wantGst && typeof req.body?.companyName === 'string' ? req.body.companyName.trim() : undefined,
    billingState: wantGst && typeof req.body?.billingState === 'string' ? req.body.billingState.trim() : undefined,
    paymentMethod: validMethod,
    razorpayPaymentId: '',
    razorpayOrderId,
    status: 'pending', // NEVER trusted from client!
    downloads: [],
  };

  store.orders.unshift(order);
  saveStore(store);

  res.status(201).json({ order });
});

app.post('/api/orders/:orderId/verify-payment', requireAuth, (req: AuthedRequest, res) => {
  const session = req.session!;
  const order = store.orders.find((o) => o.id === req.params.orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.userId !== session.userId && session.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  if (order.status === 'paid') {
    res.json({ order });
    return;
  }

  const outcome = req.body?.outcome;
  const requiresLiveSignature = HAS_LIVE_RAZORPAY && order.paymentMode !== 'demo_bypass';

  if (requiresLiveSignature) {
    // Live Razorpay HMAC-SHA256 verification
    const paymentId = typeof req.body?.razorpay_payment_id === 'string' ? req.body.razorpay_payment_id : '';
    const signature = typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature : '';
    const expected = crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(`${order.razorpayOrderId}|${paymentId}`).digest('hex');
    if (!paymentId || !timingSafeTextEqual(expected, signature)) {
      order.status = 'failed';
      saveStore(store);
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }
    order.razorpayPaymentId = paymentId;
  } else {
    // Demo / dummy-key bypass (strictly server-controlled when live keys are absent or demo account)
    if (outcome !== 'success') {
      order.status = 'failed';
      saveStore(store);
      res.status(402).json({ error: 'Payment failed or cancelled.', order });
      return;
    }
    order.razorpayPaymentId = `pay_demo_bypass_${crypto.randomBytes(6).toString('hex')}`;
  }

  order.status = 'paid';
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();

  // Mint cryptographic expiring download grants (both A4 + US Letter for Calendar B, multi-PDF for bundles!)
  const BUNDLE_MAP: Record<string, string[]> = {
    'cozy-weekend-kids-bundle': [
      'korean-hangul-coloring-workbook',
      'alphabet-tracing-workbook',
      'sunny-numbers-writing-practice-pack',
      'good-habits-kids-workbook',
    ],
    'complete-2027-haru-desk-bundle': [
      '2027-yearly-planner',
      'one-quiet-day-daily-planner',
      'gentle-home-budget-planner',
      'little-lamp-study-maths-planner',
    ],
    'calendar-2027-collection-bundle': [
      '2027-pastel-friends-calendar',
      'cozy-animal-friends-2027-year-calendar',
      'pastel-bunny-2027-desk-calendar',
      'academic-2027-28-calendar',
    ],
    'colouring-calm-printables-bundle': [
      'pastel-dreams-cozy-colouring-book',
      'gentle-habit-garden-tracker',
      'reading-log-printable-pack',
      'little-sunshine-gratitude-journal',
    ],
  };

  const pushProductGrants = (prod: Product) => {
    if (prod.productKey === 'B') {
      grants.push(
        {
          token: crypto.randomBytes(24).toString('base64url'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          productId: prod.id,
          productSlug: prod.slug,
          productTitle: `${prod.title} (A4)`,
          format: 'PDF · A4 (210 × 297 mm)',
          fileSize: '310 KB',
          variant: 'A4',
          expiresAt,
          maxDownloads: 5,
          downloadsUsed: 0,
        },
        {
          token: crypto.randomBytes(24).toString('base64url'),
          orderId: order.id,
          orderNumber: order.orderNumber,
          productId: prod.id,
          productSlug: prod.slug,
          productTitle: `${prod.title} (US Letter)`,
          format: 'PDF · US Letter (8.5 × 11 in)',
          fileSize: '309 KB',
          variant: 'US_LETTER',
          expiresAt,
          maxDownloads: 5,
          downloadsUsed: 0,
        }
      );
      return;
    }
    grants.push({
      token: crypto.randomBytes(24).toString('base64url'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      productId: prod.id,
      productSlug: prod.slug,
      productTitle: prod.title,
      format: prod.format,
      fileSize: prod.fileSize,
      variant: 'A4',
      expiresAt,
      maxDownloads: 5,
      downloadsUsed: 0,
    });
  };

  const grants: StoredDownloadGrant[] = [];
  order.items.forEach((it) => {
    const prod = store.products.find((p) => p.id === it.productId);
    if (!prod) return;
    const bundleChildren = BUNDLE_MAP[prod.slug];
    if (bundleChildren) {
      bundleChildren.forEach((childSlug) => {
        const childProd = store.products.find((cp) => cp.slug === childSlug);
        if (childProd) pushProductGrants(childProd);
      });
    } else {
      pushProductGrants(prod);
    }
  });
  order.downloads = grants;

  store.emailLogs.unshift({
    id: `eml-${Date.now()}`,
    to: order.customerEmail,
    subject: `Haru Receipt & Download Access · ${order.orderNumber}`,
    category: 'Order Receipt',
    bodyPreview: `Payment verified for ${order.orderNumber}. ${grants.length} expiring download link(s) unlocked.`,
    sentAt: new Date().toISOString(),
  });
  saveStore(store);

  res.json({ order });
});

app.get('/api/orders/mine', requireAuth, (req: AuthedRequest, res) => {
  const session = req.session!;
  const mine = store.orders.filter(
    (o) => o.userId === session.userId || o.customerEmail.toLowerCase() === session.email.toLowerCase()
  );
  res.json({ orders: mine });
});

// ---------------------------------------------------------------------------
// SECURE PAID DOWNLOAD ENDPOINT (CRITICAL #1 & #2)
// Checks: login -> ownership -> paid order -> not expired -> within limit
// Stamps buyer order number footer into the PDF on the server!
// ---------------------------------------------------------------------------
app.get('/api/downloads/:token', requireAuth, async (req: AuthedRequest, res) => {
  const session = req.session!;
  const token = req.params.token;

  let matchedOrder: StoredOrder | undefined;
  let matchedGrant: StoredDownloadGrant | undefined;

  for (const order of store.orders) {
    const g = order.downloads.find((d) => d.token === token);
    if (g) {
      matchedOrder = order;
      matchedGrant = g;
      break;
    }
  }

  if (!matchedOrder || !matchedGrant) {
    res.status(404).json({ error: 'Download link not found.' });
    return;
  }

  if (matchedOrder.userId !== session.userId && matchedOrder.customerEmail !== session.email && session.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: you do not own this order.' });
    return;
  }

  if (matchedOrder.status !== 'paid') {
    res.status(403).json({ error: 'Download blocked: order is not paid.' });
    return;
  }

  if (Date.now() > Date.parse(matchedGrant.expiresAt)) {
    res.status(403).json({ error: 'Download link has expired.' });
    return;
  }

  if (matchedGrant.downloadsUsed >= matchedGrant.maxDownloads) {
    res.status(403).json({ error: 'Download limit reached for this file.' });
    return;
  }

  try {
    const mappedFile = mapProductToPdfFile(matchedGrant.productSlug, matchedGrant.variant);
    let pdfBytes: Uint8Array;

    if (mappedFile) {
      const fullPath = safeResolveWithin(PDF_DIR, mappedFile);
      if (!fullPath || !fs.existsSync(fullPath)) {
        res.status(404).json({ error: 'Stored file missing.' });
        return;
      }
      pdfBytes = await stampOrderFooter(fullPath, matchedOrder.orderNumber, matchedOrder.customerEmail);
    } else {
      const prod = store.products.find((p) => p.id === matchedGrant!.productId);
      if (!prod) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      pdfBytes = await generateOnDemandPaidPdf(prod, matchedOrder.orderNumber, matchedOrder.customerEmail);
    }

    matchedGrant.downloadsUsed += 1;
    saveStore(store);

    const safeFileName = `${matchedGrant.productSlug}-${matchedGrant.variant.toLowerCase()}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(pdfBytes));
  } catch (err) {
    console.error('Download error:', err);
    res.status(500).json({ error: 'Could not prepare download file.' });
  }
});

// ---------------------------------------------------------------------------
// Protected Admin Routes (Role-Checked Server-Side!)
// ---------------------------------------------------------------------------
app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json({
    products: store.products,
    orders: store.orders,
    coupons: store.coupons,
    crmCustomers: store.crmCustomers,
    leads: store.leads,
    tickets: store.tickets,
    emailLogs: store.emailLogs,
    deletionRequests: store.deletionRequests,
    activityLog: store.activityLog,
    settings: store.settings,
    usersCount: store.users.length,
  });
});

app.get('/api/admin/assets/:name', requireAdmin, (req, res) => {
  const fullPath = safeResolveWithin(MASCOT_DIR, req.params.name);
  if (!fullPath || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Asset not found.' });
    return;
  }
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'private, no-store');
  fs.createReadStream(fullPath).pipe(res);
});

const pushActivity = (actor: string, action: string) => {
  store.activityLog.unshift({
    id: `act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actor,
    action,
    timestamp: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
  });
  store.activityLog = store.activityLog.slice(0, 80);
};

const VALID_CATEGORIES = new Set(['kids-learning', 'calendars-2027', 'planners', 'ebooks', 'printables', 'bundles', 'stickers']);
const VALID_STATUSES = new Set(['published', 'draft', 'scheduled', 'archived']);
const VALID_SEGMENTS = new Set(['Repeat Buyer', 'New Customer', 'Freebie Lead', 'Bundle Fan']);

const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB

function formatBytesLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function detectFileTypeFromMagic(filePath: string): 'pdf' | 'png' | 'jpeg' | 'webp' | null {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(16);
    const read = fs.readSync(fd, buf, 0, 16, 0);
    fs.closeSync(fd);
    if (read < 4) return null;
    if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
    if (
      read >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'webp';
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeHttpOrLocalAsset(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/api/') || trimmed.startsWith('/assets/')) return true;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return true;
  return false;
}

function getPublishBlockers(prod: Partial<Product>): string[] {
  const blockers: string[] = [];
  const hasPdf = Boolean(prod.pdfFilename || prod.pdfStoragePath || prod.hasRealPdf || prod.pdfA4DataUrl);
  const hasCover = Boolean(prod.imageUrl && String(prod.imageUrl).trim().length > 0);
  const hasPrice = typeof prod.price === 'number' && Number.isFinite(prod.price) && prod.price > 0;
  if (!hasPdf) blockers.push('PDF file');
  if (!hasCover) blockers.push('cover image');
  if (!hasPrice) blockers.push('price greater than ₹0');
  return blockers;
}

const TEMP_UPLOAD_DIR = path.resolve(PRIVATE_DIR, 'uploads', 'tmp');
fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });

const uploadMiddleware = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, TEMP_UPLOAD_DIR),
    filename: (_req, _file, cb) => cb(null, `tmp-${crypto.randomBytes(10).toString('hex')}`),
  }),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
});

function safeUnlink(targetPath: string | null | undefined) {
  if (!targetPath) return;
  try {
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
  } catch {
    // Ignore cleanup errors
  }
}

// Admin File Upload (private PDF storage / public image storage)
app.post('/api/admin/uploads', requireAdmin, (req: AuthedRequest, res: Response) => {
  uploadMiddleware.single('file')(req, res, async (err: unknown) => {
    if (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: `File exceeds the ${Math.round(MAX_PDF_BYTES / (1024 * 1024))} MB server upload limit.` });
        return;
      }
      res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file received. Choose a PDF or image and try again.' });
      return;
    }

    const kind = req.body?.kind === 'pdf' ? 'pdf' : 'image';
    const rawSlot = typeof req.body?.slot === 'string' ? req.body.slot : kind === 'pdf' ? 'pdf' : 'cover';
    const safeSlot = rawSlot.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'asset';
    const detected = detectFileTypeFromMagic(file.path);

    if (kind === 'pdf') {
      if (detected !== 'pdf') {
        safeUnlink(file.path);
        res.status(400).json({ error: 'Invalid PDF file. Please upload a real PDF document (.pdf).' });
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        safeUnlink(file.path);
        res.status(413).json({ error: 'PDF must be 50 MB or smaller.' });
        return;
      }

      const finalName = `haru-${safeSlot}-${crypto.randomBytes(6).toString('hex')}.pdf`;
      const destPath = safeResolveWithin(PRIVATE_UPLOAD_PDF_DIR, finalName);
      if (!destPath) {
        safeUnlink(file.path);
        res.status(400).json({ error: 'Invalid destination path.' });
        return;
      }
      fs.renameSync(file.path, destPath);

      let pageCount = 1;
      try {
        const extracted = await extractPdfMetadataAndText(destPath);
        pageCount = extracted.pageCount;
      } catch {
        pageCount = 1;
      }

      pushActivity(req.session!.email, `Uploaded private PDF "${file.originalname}" (${formatBytesLabel(file.size)}, ${pageCount}p)`);
      res.status(201).json({
        file: {
          kind: 'pdf',
          slot: safeSlot,
          filename: finalName,
          originalName: file.originalname.slice(0, 160),
          url: `/api/admin/uploads/private/${finalName}`,
          sizeBytes: file.size,
          sizeLabel: formatBytesLabel(file.size),
          mimeType: 'application/pdf',
          pageCount,
          storage: 'private',
          uploadedAt: new Date().toISOString(),
        },
      });
      return;
    }

    if (detected !== 'png' && detected !== 'jpeg' && detected !== 'webp') {
      safeUnlink(file.path);
      res.status(400).json({ error: 'Only PNG, JPG, and WebP images are supported.' });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      safeUnlink(file.path);
      res.status(413).json({ error: 'Images must be 15 MB or smaller.' });
      return;
    }

    const ext = detected === 'jpeg' ? 'jpg' : detected;
    const finalName = `haru-${safeSlot}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const destPath = safeResolveWithin(PUBLIC_UPLOAD_IMG_DIR, finalName);
    if (!destPath) {
      safeUnlink(file.path);
      res.status(400).json({ error: 'Invalid destination path.' });
      return;
    }
    fs.renameSync(file.path, destPath);

    pushActivity(req.session!.email, `Uploaded image "${file.originalname}" (${safeSlot}, ${formatBytesLabel(file.size)})`);
    res.status(201).json({
      file: {
        kind: 'image',
        slot: safeSlot,
        filename: finalName,
        originalName: file.originalname.slice(0, 160),
        url: `/uploads/products/${finalName}`,
        sizeBytes: file.size,
        sizeLabel: formatBytesLabel(file.size),
        mimeType: detected === 'jpeg' ? 'image/jpeg' : `image/${detected}`,
        storage: 'public',
        uploadedAt: new Date().toISOString(),
      },
    });
  });
});

// Admin-only preview stream for private uploaded PDFs
app.get('/api/admin/uploads/private/:filename', requireAdmin, (req: AuthedRequest, res: Response) => {
  const name = String(req.params.filename || '');
  const resolved = safeResolveWithin(PRIVATE_UPLOAD_PDF_DIR, name);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Private PDF not found.' });
    return;
  }
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${path.basename(resolved)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

// Delete an uploaded asset safely (strictly confined to upload directories)
app.delete('/api/admin/uploads', requireAdmin, (req: AuthedRequest, res: Response) => {
  const kind = req.body?.kind === 'pdf' ? 'pdf' : 'image';
  const filename = typeof req.body?.filename === 'string' ? path.basename(req.body.filename.trim()) : '';
  if (!filename) {
    res.status(400).json({ error: 'Filename required.' });
    return;
  }
  const baseDir = kind === 'pdf' ? PRIVATE_UPLOAD_PDF_DIR : PUBLIC_UPLOAD_IMG_DIR;
  const resolved = safeResolveWithin(baseDir, filename);
  if (!resolved) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  safeUnlink(resolved);
  res.json({ ok: true });
});

// Products CRUD
app.post('/api/admin/products', requireAdmin, (req: AuthedRequest, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 140) : '';
  const category = typeof req.body?.category === 'string' && VALID_CATEGORIES.has(req.body.category)
    ? req.body.category
    : 'printables';
  const publishStatus = typeof req.body?.publishStatus === 'string' && VALID_STATUSES.has(req.body.publishStatus)
    ? req.body.publishStatus
    : 'draft';
  const price = Math.max(0, Math.round(Number(req.body?.price) || 0));
  if (!title) {
    res.status(400).json({ error: 'Product title is required.' });
    return;
  }

  const rawSlug = typeof req.body?.slug === 'string' && req.body.slug.trim() ? req.body.slug : title;
  const baseSlug = rawSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `edition-${Date.now()}`;
  const slug = store.products.some((p) => p.slug === baseSlug) ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const prod: Product = {
    id: `prod-${crypto.randomBytes(5).toString('hex')}`,
    slug,
    title,
    subtitle: typeof req.body?.shortDescription === 'string' && req.body.shortDescription.trim()
      ? req.body.shortDescription.trim().slice(0, 260)
      : typeof req.body?.subtitle === 'string'
        ? req.body.subtitle.trim().slice(0, 260)
        : 'Original Haru digital stationery edition.',
    shortDescription: typeof req.body?.shortDescription === 'string' ? req.body.shortDescription.trim().slice(0, 260) : undefined,
    category: category as Product['category'],
    price,
    salePrice: typeof req.body?.salePrice === 'number' && req.body.salePrice > 0 && req.body.salePrice < price ? Math.round(req.body.salePrice) : undefined,
    compareAtPrice: typeof req.body?.salePrice === 'number' && req.body.salePrice > 0 && req.body.salePrice < price
      ? price
      : typeof req.body?.compareAtPrice === 'number' && req.body.compareAtPrice > price
        ? Math.round(req.body.compareAtPrice)
        : undefined,
    format: typeof req.body?.format === 'string' && req.body.format.trim() ? req.body.format.trim().slice(0, 80) : 'PDF (A4 + US Letter)',
    fileSize: typeof req.body?.fileSize === 'string' && req.body.fileSize.trim() ? req.body.fileSize.trim().slice(0, 30) : 'Pending PDF',
    pages: Math.max(1, Math.round(Number(req.body?.pages) || 1)),
    language: typeof req.body?.language === 'string' && req.body.language.trim() ? req.body.language.trim().slice(0, 60) : 'English',
    ageGroup: typeof req.body?.ageGroup === 'string' ? req.body.ageGroup as Product['ageGroup'] : undefined,
    licence: ['Personal Use', 'Family & Classroom Print', 'Commercial Light'].includes(req.body?.licence)
      ? req.body.licence
      : 'Personal Use',
    ageNote: '18+ buyer checkout.',
    isNew: true,
    publishStatus: publishStatus as Product['publishStatus'],
    art: category === 'calendars-2027' ? 'calendar-desk' : 'planner-daily',
    accentBg: 'bg-[#F3DFD6]/60',
    description: typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 4000) : '',
    whatsIncluded: Array.isArray(req.body?.whatsIncluded) && req.body.whatsIncluded.length > 0
      ? req.body.whatsIncluded.map((s: unknown) => String(s).trim()).filter(Boolean)
      : ['300 DPI printable PDF'],
    tags: Array.isArray(req.body?.tags) ? req.body.tags.map((s: unknown) => String(s).trim()).filter(Boolean) : [],
    imageUrl: isSafeHttpOrLocalAsset(req.body?.imageUrl) ? req.body.imageUrl : undefined,
    portraitBannerUrl: isSafeHttpOrLocalAsset(req.body?.portraitBannerUrl) ? req.body.portraitBannerUrl : undefined,
    squareThumbUrl: isSafeHttpOrLocalAsset(req.body?.squareThumbUrl) ? req.body.squareThumbUrl : undefined,
    bannerUrl: isSafeHttpOrLocalAsset(req.body?.bannerUrl) ? req.body.bannerUrl : undefined,
    socialPosterUrl: isSafeHttpOrLocalAsset(req.body?.socialPosterUrl) ? req.body.socialPosterUrl : undefined,
    galleryUrls: Array.isArray(req.body?.galleryUrls) ? req.body.galleryUrls.filter(isSafeHttpOrLocalAsset).slice(0, 6) : [],
    pdfFilename: typeof req.body?.pdfFilename === 'string' ? path.basename(req.body.pdfFilename) : undefined,
    pdfStoragePath: typeof req.body?.pdfStoragePath === 'string' ? path.basename(req.body.pdfStoragePath) : undefined,
    pdfSizeBytes: typeof req.body?.pdfSizeBytes === 'number' ? req.body.pdfSizeBytes : undefined,
    pdfMimeType: typeof req.body?.pdfMimeType === 'string' ? req.body.pdfMimeType : undefined,
    hasRealPdf: Boolean(req.body?.pdfFilename || req.body?.hasRealPdf),
    metaTitle: typeof req.body?.metaTitle === 'string' ? req.body.metaTitle.trim().slice(0, 160) : undefined,
    metaDescription: typeof req.body?.metaDescription === 'string' ? req.body.metaDescription.trim().slice(0, 320) : undefined,
    imageAlt: typeof req.body?.imageAlt === 'string' ? req.body.imageAlt.trim().slice(0, 180) : undefined,
    updatedAt: new Date().toISOString(),
    reviews: [],
    active: publishStatus === 'published',
  };

  if (publishStatus === 'published') {
    const blockers = getPublishBlockers(prod);
    if (blockers.length > 0) {
      res.status(400).json({ error: `Cannot publish yet. Missing: ${blockers.join(', ')}.` });
      return;
    }
  }

  store.products.unshift(prod);
  pushActivity(req.session!.email, `Created product "${prod.title}" (${prod.publishStatus})`);
  saveStore(store);
  res.status(201).json({ product: prod });
});

app.patch('/api/admin/products/:id', requireAdmin, (req: AuthedRequest, res) => {
  const prod = store.products.find((p) => p.id === req.params.id);
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const draftCandidate: Product = { ...prod };
  const allowed: Array<keyof Product> = [
    'title',
    'slug',
    'subtitle',
    'shortDescription',
    'category',
    'price',
    'salePrice',
    'compareAtPrice',
    'format',
    'fileSize',
    'pages',
    'language',
    'ageGroup',
    'licence',
    'description',
    'whatsIncluded',
    'tags',
    'productFaqs',
    'publishStatus',
    'active',
    'imageUrl',
    'squareThumbUrl',
    'bannerUrl',
    'portraitBannerUrl',
    'socialPosterUrl',
    'galleryUrls',
    'pdfA4DataUrl',
    'pdfLetterDataUrl',
    'pdfFilename',
    'pdfStoragePath',
    'pdfSizeBytes',
    'pdfMimeType',
    'hasRealPdf',
    'monthIllustrations',
    'metaTitle',
    'metaDescription',
    'imageAlt',
  ];
  for (const key of allowed) {
    if (key in (req.body || {})) {
      const val = req.body[key];
      if (key === 'category' && !VALID_CATEGORIES.has(val)) continue;
      if (key === 'publishStatus' && !VALID_STATUSES.has(val)) continue;
      if (key === 'slug' && typeof val === 'string') {
        const cleaned = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        if (!cleaned) continue;
        draftCandidate.slug = cleaned;
        continue;
      }
      if (key === 'galleryUrls' && Array.isArray(val)) {
        draftCandidate.galleryUrls = val.filter(isSafeHttpOrLocalAsset).slice(0, 6);
        continue;
      }
      if ((key === 'pdfFilename' || key === 'pdfStoragePath') && typeof val === 'string') {
        (draftCandidate as unknown as Record<string, unknown>)[key] = val ? path.basename(val) : undefined;
        continue;
      }
      (draftCandidate as unknown as Record<string, unknown>)[key] = val;
    }
  }
  if (typeof req.body?.price === 'number') {
    draftCandidate.price = Math.max(0, Math.round(req.body.price));
  }
  if (typeof req.body?.pages === 'number') {
    draftCandidate.pages = Math.max(1, Math.round(req.body.pages));
  }
  if (typeof req.body?.shortDescription === 'string' && req.body.shortDescription.trim()) {
    draftCandidate.subtitle = req.body.shortDescription.trim().slice(0, 260);
  }
  if (typeof req.body?.publishStatus === 'string' && VALID_STATUSES.has(req.body.publishStatus)) {
    draftCandidate.active = req.body.publishStatus === 'published';
  }
  if (draftCandidate.publishStatus === 'published') {
    const blockers = getPublishBlockers(draftCandidate);
    if (blockers.length > 0) {
      res.status(400).json({ error: `Cannot publish yet. Missing: ${blockers.join(', ')}.` });
      return;
    }
  }
  draftCandidate.updatedAt = new Date().toISOString();

  Object.assign(prod, draftCandidate);
  pushActivity(req.session!.email, `Updated product "${prod.title}"`);
  saveStore(store);
  res.json({ product: prod });
});

app.post('/api/admin/products/:id/duplicate', requireAdmin, (req: AuthedRequest, res) => {
  const source = store.products.find((p) => p.id === req.params.id);
  if (!source) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const suffix = crypto.randomBytes(2).toString('hex');
  const clone: Product = {
    ...source,
    id: `prod-${crypto.randomBytes(5).toString('hex')}`,
    slug: `${source.slug}-copy-${suffix}`,
    title: `${source.title} (Copy)`,
    publishStatus: 'draft',
    active: false,
    isNew: true,
    reviews: [],
    updatedAt: new Date().toISOString(),
  };
  store.products.unshift(clone);
  pushActivity(req.session!.email, `Duplicated product "${source.title}"`);
  saveStore(store);
  res.status(201).json({ product: clone });
});

app.post('/api/admin/products/bulk', requireAdmin, (req: AuthedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  const action = typeof req.body?.action === 'string' ? req.body.action : '';
  if (ids.length === 0 || !['publish', 'archive', 'draft', 'delete'].includes(action)) {
    res.status(400).json({ error: 'Select products and a valid bulk action.' });
    return;
  }
  let affected = 0;
  const skipped: string[] = [];
  if (action === 'delete') {
    const idSet = new Set(ids);
    const before = store.products.length;
    store.products = store.products.filter((p) => !idSet.has(p.id));
    affected = before - store.products.length;
  } else {
    for (const id of ids) {
      const prod = store.products.find((p) => p.id === id);
      if (!prod) continue;
      if (action === 'publish') {
        const blockers = getPublishBlockers(prod);
        if (blockers.length > 0) {
          skipped.push(`${prod.title} (missing ${blockers.join(', ')})`);
          continue;
        }
        prod.publishStatus = 'published';
        prod.active = true;
      } else if (action === 'archive') {
        prod.publishStatus = 'archived';
        prod.active = false;
      } else if (action === 'draft') {
        prod.publishStatus = 'draft';
        prod.active = false;
      }
      prod.updatedAt = new Date().toISOString();
      affected++;
    }
  }
  pushActivity(req.session!.email, `Bulk ${action} on ${affected} product(s)`);
  saveStore(store);
  res.json({ ok: true, affected, skipped, products: store.products });
});

app.delete('/api/admin/products/:id', requireAdmin, (req: AuthedRequest, res) => {
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const [removed] = store.products.splice(idx, 1);
  pushActivity(req.session!.email, `Deleted product "${removed.title}"`);
  saveStore(store);
  res.json({ ok: true });
});

// Server-side AI Suggest from uploaded PDF (reads page count, metadata & text;
// uses GEMINI_API_KEY from .env via gemini-helium when set, otherwise clearly
// labelled Demo suggestions built directly from the extracted PDF text).
app.post('/api/admin/ai/suggest-from-pdf', requireAdmin, async (req: AuthedRequest, res: Response) => {
  const requestedPdf = typeof req.body?.pdfFilename === 'string' ? path.basename(req.body.pdfFilename.trim()) : '';
  const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
  const currentTitle = typeof req.body?.currentTitle === 'string' ? req.body.currentTitle.trim() : '';

  let pdfPath: string | null = null;
  if (requestedPdf) {
    pdfPath = safeResolveWithin(PRIVATE_UPLOAD_PDF_DIR, requestedPdf);
    if (!pdfPath || !fs.existsSync(pdfPath)) {
      pdfPath = safeResolveWithin(PDF_DIR, requestedPdf);
    }
  }
  if ((!pdfPath || !fs.existsSync(pdfPath)) && productId) {
    const prod = store.products.find((p) => p.id === productId);
    if (prod?.pdfFilename) {
      const candidate = safeResolveWithin(PRIVATE_UPLOAD_PDF_DIR, prod.pdfFilename);
      if (candidate && fs.existsSync(candidate)) pdfPath = candidate;
    }
    if ((!pdfPath || !fs.existsSync(pdfPath)) && prod?.slug) {
      const legacy = safeResolveWithin(PDF_DIR, `${prod.slug}-a4.pdf`);
      if (legacy && fs.existsSync(legacy)) pdfPath = legacy;
    }
  }

  if (!pdfPath || !fs.existsSync(pdfPath)) {
    res.status(400).json({ error: 'Upload a PDF file first so AI Suggest can read its pages and text.' });
    return;
  }

  const info = await extractPdfMetadataAndText(pdfPath);
  const cleanFileTitle = path
    .basename(pdfPath, '.pdf')
    .replace(/^haru-[a-zA-Z0-9_-]+-/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b[a-f0-9]{12}\b/g, '')
    .trim();
  const inferredTitle = info.title || currentTitle || (cleanFileTitle ? cleanFileTitle.replace(/\b\w/g, (c) => c.toUpperCase()) : 'Haru Printable Edition');

  const gemini = getGeminiClient();
  if (gemini) {
    try {
      const prompt = [
        'You are the catalog editor for Haru eStore, a warm Korean-inspired pastel digital stationery shop in India.',
        'Read the provided PDF metadata and extracted text carefully and suggest accurate product listing & SEO fields.',
        'Do NOT invent customer counts, reviews, or unverified claims. Keep copy warm, calm, clear, and parent/planner friendly.',
        'Respond strictly in JSON matching the requested schema. Include a sensible suggestedPrice (integer INR 49..999) with a brief priceRationale.',
        `Filename: ${path.basename(pdfPath)}`,
        `Page count: ${info.pageCount}`,
        `PDF Title metadata: ${info.title || '(none)'}`,
        `PDF Subject metadata: ${info.subject || '(none)'}`,
        `PDF Keywords: ${info.keywords || '(none)'}`,
        `Extracted PDF text excerpt:\n${info.textExcerpt || '(Scanned/image-based PDF with minimal selectable text)'}`,
      ].join('\n');

      const interaction = await gemini.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              slug: { type: 'string' },
              category: {
                type: 'string',
                enum: ['kids-learning', 'calendars-2027', 'planners', 'ebooks', 'printables', 'bundles', 'stickers'],
              },
              shortDescription: { type: 'string' },
              longDescription: { type: 'string' },
              whatsIncluded: { type: 'array', items: { type: 'string' } },
              pages: { type: 'integer' },
              format: { type: 'string' },
              language: { type: 'string' },
              ageGroup: { type: 'string', enum: ['3-5', '6-8', '9-12', '13-17', 'all-ages'] },
              tags: { type: 'array', items: { type: 'string' } },
              metaTitle: { type: 'string' },
              metaDescription: { type: 'string' },
              imageAlt: { type: 'string' },
              suggestedPrice: { type: 'integer' },
              priceRationale: { type: 'string' },
            },
            required: ['title', 'slug', 'shortDescription', 'longDescription', 'pages', 'metaTitle', 'metaDescription'],
          },
        },
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim());
      res.json({
        source: 'gemini',
        model: 'gemini-helium',
        notice: 'Suggestions generated from your uploaded PDF via server-side Gemini. Review and accept each field individually.',
        extracted: { pageCount: info.pageCount, textLength: info.textExcerpt.length, sizeLabel: formatBytesLabel(info.sizeBytes) },
        suggestions: { ...parsed, pages: info.pageCount },
      });
      return;
    } catch (err) {
      console.error('Gemini PDF suggest error:', err);
      res.status(502).json({
        error: err instanceof Error ? `AI Suggest failed: ${err.message}` : 'AI Suggest encountered an upstream error.',
      });
      return;
    }
  }

  // Clearly labelled Demo mode fallback built from the actual extracted PDF text & page count
  const lower = `${info.title} ${info.subject} ${info.keywords} ${info.textExcerpt}`.toLowerCase();
  const inferredCategory: Product['category'] =
    /calendar|2027|january|february/.test(lower) ? 'calendars-2027' :
    /kids|alphabet|trace|phonics|colouring|worksheet|child/.test(lower) ? 'kids-learning' :
    /planner|habit|daily|weekly|goal/.test(lower) ? 'planners' :
    /bundle|pack|kit/.test(lower) ? 'bundles' :
    /sticker/.test(lower) ? 'stickers' :
    /story|ebook|chapter|book/.test(lower) ? 'ebooks' : 'printables';

  const inferredAge: Product['ageGroup'] =
    inferredCategory === 'kids-learning' ? (/toddler|3-5|alphabet|trace/.test(lower) ? '3-5' : '6-8') : 'all-ages';

  const words = (info.textExcerpt || inferredTitle)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w: string) => w.length >= 4 && !['with', 'that', 'this', 'from', 'your', 'page', 'pages', 'will', 'have', 'into', 'haru', 'estore'].includes(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));

  const snippet = info.textExcerpt
    ? info.textExcerpt.slice(0, 220).replace(/\s+\S*$/, '')
    : `A ${info.pageCount}-page printable digital stationery PDF prepared for calm daily printing.`;

  const suggestedSlug = inferredTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'haru-printable';
  const suggestedPrice = info.pageCount >= 50 ? 299 : info.pageCount >= 24 ? 199 : info.pageCount >= 10 ? 149 : 99;

  res.json({
    source: 'demo_pdf_text',
    model: 'pdf-text-demo',
    notice: 'Suggestions built directly from your uploaded PDF text & page count. Add GEMINI_API_KEY to .env for full AI analysis.',
    extracted: { pageCount: info.pageCount, textLength: info.textExcerpt.length, sizeLabel: formatBytesLabel(info.sizeBytes) },
    suggestions: {
      title: inferredTitle,
      slug: suggestedSlug,
      category: inferredCategory,
      shortDescription: snippet.length > 140 ? `${snippet.slice(0, 137)}…` : snippet,
      longDescription: `${snippet}\n\nIncludes ${info.pageCount} print-ready PDF pages (${formatBytesLabel(info.sizeBytes)}). Designed for home printers and tablet annotation apps.`,
      whatsIncluded: [
        `${info.pageCount}-page high-resolution printable PDF`,
        'Instant digital download link after checkout',
        'A4 home-printing layout guide',
      ],
      pages: info.pageCount,
      format: 'PDF (A4 Print-Ready)',
      language: 'English',
      ageGroup: inferredAge,
      tags: topKeywords.length > 0 ? topKeywords : ['Printable', 'Digital PDF'],
      metaTitle: `${inferredTitle} — ${info.pageCount}p Printable PDF | Haru eStore`.slice(0, 65),
      metaDescription: `Download ${inferredTitle} (${info.pageCount} printable PDF pages). ${snippet}`.slice(0, 155),
      imageAlt: `${inferredTitle} printable PDF cover preview`,
      suggestedPrice,
      priceRationale: `Demo estimate based on ${info.pageCount} pages (${formatBytesLabel(info.sizeBytes)}). Accept only if it fits your store pricing.`,
    },
  });
});

// Coupons CRUD
app.post('/api/admin/coupons', requireAdmin, (req: AuthedRequest, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) : '';
  const discountPercent = Math.min(90, Math.max(1, Math.round(Number(req.body?.discountPercent) || 10)));
  const minOrder = Math.max(0, Math.round(Number(req.body?.minOrder) || 0));
  const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 120) : 'Store coupon';
  if (!code) {
    res.status(400).json({ error: 'Valid coupon code is required.' });
    return;
  }
  if (store.coupons.some((c) => c.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'Coupon code already exists.' });
    return;
  }
  const coupon: Coupon = { code, discountPercent, minOrder, description, active: true };
  store.coupons.unshift(coupon);
  pushActivity(req.session!.email, `Created coupon ${code} (${discountPercent}% off)`);
  saveStore(store);
  res.status(201).json({ coupon });
});

app.patch('/api/admin/coupons/:code', requireAdmin, (req: AuthedRequest, res) => {
  const coupon = store.coupons.find((c) => c.code.toUpperCase() === req.params.code.toUpperCase());
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  if (typeof req.body?.active === 'boolean') coupon.active = req.body.active;
  if (typeof req.body?.discountPercent === 'number') {
    coupon.discountPercent = Math.min(90, Math.max(1, Math.round(req.body.discountPercent)));
  }
  if (typeof req.body?.minOrder === 'number') {
    coupon.minOrder = Math.max(0, Math.round(req.body.minOrder));
  }
  if (typeof req.body?.description === 'string') coupon.description = req.body.description.trim().slice(0, 120);
  pushActivity(req.session!.email, `${coupon.active ? 'Enabled' : 'Paused'} coupon ${coupon.code}`);
  saveStore(store);
  res.json({ coupon });
});

app.delete('/api/admin/coupons/:code', requireAdmin, (req: AuthedRequest, res) => {
  const idx = store.coupons.findIndex((c) => c.code.toUpperCase() === req.params.code.toUpperCase());
  if (idx === -1) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  const [removed] = store.coupons.splice(idx, 1);
  pushActivity(req.session!.email, `Deleted coupon ${removed.code}`);
  saveStore(store);
  res.json({ ok: true });
});

// Customers CRM CRUD
app.post('/api/admin/customers', requireAdmin, (req: AuthedRequest, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const segment = typeof req.body?.segment === 'string' && VALID_SEGMENTS.has(req.body.segment)
    ? req.body.segment
    : 'New Customer';
  if (!name || !email || !email.includes('@')) {
    res.status(400).json({ error: 'Customer name and valid email are required.' });
    return;
  }
  const customer: CrmCustomer = {
    id: `crm-${crypto.randomBytes(5).toString('hex')}`,
    name,
    email,
    segment: segment as CrmCustomer['segment'],
    tags: Array.isArray(req.body?.tags) ? req.body.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10) : [],
    notes: typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 1000) : '',
    ordersCount: 0,
    lifetimeSpend: 0,
    lastActive: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
    newsletterConsent: Boolean(req.body?.newsletterConsent),
  };
  store.crmCustomers.unshift(customer);
  pushActivity(req.session!.email, `Added CRM contact "${customer.name}"`);
  saveStore(store);
  res.status(201).json({ customer });
});

app.patch('/api/admin/customers/:id', requireAdmin, (req: AuthedRequest, res) => {
  const customer = store.crmCustomers.find((c) => c.id === req.params.id);
  if (!customer) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim()) customer.name = req.body.name.trim().slice(0, 80);
  if (typeof req.body?.segment === 'string' && VALID_SEGMENTS.has(req.body.segment)) {
    customer.segment = req.body.segment as CrmCustomer['segment'];
  }
  if (typeof req.body?.notes === 'string') customer.notes = req.body.notes.slice(0, 1000);
  if (Array.isArray(req.body?.tags)) {
    customer.tags = req.body.tags.map((t: unknown) => String(t).trim()).filter(Boolean).slice(0, 10);
  }
  if (typeof req.body?.newsletterConsent === 'boolean') customer.newsletterConsent = req.body.newsletterConsent;
  customer.lastActive = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  pushActivity(req.session!.email, `Updated CRM notes for "${customer.name}"`);
  saveStore(store);
  res.json({ customer });
});

app.delete('/api/admin/customers/:id', requireAdmin, (req: AuthedRequest, res) => {
  const idx = store.crmCustomers.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }
  const [removed] = store.crmCustomers.splice(idx, 1);
  pushActivity(req.session!.email, `Removed CRM contact "${removed.name}"`);
  saveStore(store);
  res.json({ ok: true });
});

// Leads & Tickets CRUD
app.delete('/api/admin/leads/:id', requireAdmin, (req: AuthedRequest, res) => {
  const idx = store.leads.findIndex((l) => l.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }
  store.leads.splice(idx, 1);
  pushActivity(req.session!.email, 'Removed newsletter/freebie lead');
  saveStore(store);
  res.json({ ok: true });
});

app.patch('/api/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res) => {
  const ticket = store.tickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  if (typeof req.body?.reply === 'string') {
    ticket.reply = req.body.reply.trim().slice(0, 2000);
    if (!req.body?.status) ticket.status = 'replied';
  }
  if (['open', 'replied', 'resolved'].includes(req.body?.status)) {
    ticket.status = req.body.status;
  }
  if (typeof req.body?.followUpDate === 'string') {
    ticket.followUpDate = req.body.followUpDate.trim().slice(0, 30);
  }
  pushActivity(req.session!.email, `Updated ticket "${ticket.subject}" (${ticket.status})`);
  saveStore(store);
  res.json({ ticket });
});

app.delete('/api/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res) => {
  const idx = store.tickets.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  store.tickets.splice(idx, 1);
  pushActivity(req.session!.email, 'Deleted support ticket');
  saveStore(store);
  res.json({ ok: true });
});

// Reviews moderation CRUD
app.patch('/api/admin/products/:id/reviews/:reviewId', requireAdmin, (req: AuthedRequest, res) => {
  const prod = store.products.find((p) => p.id === req.params.id);
  const rev = prod?.reviews.find((r) => r.id === req.params.reviewId);
  if (!prod || !rev) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  if (typeof req.body?.approved === 'boolean') rev.approved = req.body.approved;
  if (typeof req.body?.reported === 'boolean') rev.reported = req.body.reported;
  pushActivity(req.session!.email, `${rev.approved ? 'Approved' : 'Hid'} review on "${prod.title}"`);
  saveStore(store);
  res.json({ product: prod });
});

app.delete('/api/admin/products/:id/reviews/:reviewId', requireAdmin, (req: AuthedRequest, res) => {
  const prod = store.products.find((p) => p.id === req.params.id);
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const idx = prod.reviews.findIndex((r) => r.id === req.params.reviewId);
  if (idx === -1) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  prod.reviews.splice(idx, 1);
  pushActivity(req.session!.email, `Deleted review on "${prod.title}"`);
  saveStore(store);
  res.json({ ok: true });
});

// Site Settings & Branding (including toggleable footer Admin Panel CTA)
app.patch('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (typeof b.showAdminFooterLink === 'boolean') store.settings.showAdminFooterLink = b.showAdminFooterLink;
  if (typeof b.announcementEnabled === 'boolean') store.settings.announcementEnabled = b.announcementEnabled;
  if (typeof b.announcementText === 'string') store.settings.announcementText = b.announcementText.trim().slice(0, 200);
  if (typeof b.brandName === 'string' && b.brandName.trim()) store.settings.brandName = b.brandName.trim().slice(0, 60);
  if (typeof b.koreanName === 'string') store.settings.koreanName = b.koreanName.trim().slice(0, 40);
  if (typeof b.tagline === 'string') store.settings.tagline = b.tagline.trim().slice(0, 120);
  if (typeof b.supportEmail === 'string' && b.supportEmail.includes('@')) store.settings.supportEmail = b.supportEmail.trim().slice(0, 120);
  if (typeof b.studioCity === 'string') store.settings.studioCity = b.studioCity.trim().slice(0, 80);
  if (['horizontal', 'stacked', 'icon', 'mono', 'wordmark'].includes(b.logoMode)) store.settings.logoMode = b.logoMode;

  // Hero banner curation & text (max 5 existing product IDs in exact order)
  if (b.heroBanner && typeof b.heroBanner === 'object') {
    const hb = b.heroBanner;
    const validIds = new Set(store.products.map((p) => p.id));
    const orderedIds: string[] = Array.isArray(hb.productIds)
      ? Array.from(
          new Set<string>(
            hb.productIds.filter(
              (id: unknown): id is string => typeof id === 'string' && validIds.has(id)
            )
          )
        ).slice(0, 5)
      : store.settings.heroBanner?.productIds || [];
    const safeStr = (val: unknown, max: number) =>
      typeof val === 'string' ? val.trim().slice(0, max) : undefined;
    store.settings.heroBanner = {
      badgeText: safeStr(hb.badgeText, 48) ?? store.settings.heroBanner?.badgeText,
      line1: safeStr(hb.line1, 48) ?? store.settings.heroBanner?.line1,
      line2Accent: safeStr(hb.line2Accent, 48) ?? store.settings.heroBanner?.line2Accent,
      line3: safeStr(hb.line3, 48) ?? store.settings.heroBanner?.line3,
      subtitle: safeStr(hb.subtitle, 220) ?? store.settings.heroBanner?.subtitle,
      ctaLabel: safeStr(hb.ctaLabel, 40) ?? store.settings.heroBanner?.ctaLabel,
      linkLabel: safeStr(hb.linkLabel, 40) ?? store.settings.heroBanner?.linkLabel,
      stickerText: safeStr(hb.stickerText, 40) ?? store.settings.heroBanner?.stickerText,
      productIds: orderedIds,
    };
  }

  // Optional right-column Membership Box (only shown on storefront when enabled + real benefits entered)
  if (b.membershipBox && typeof b.membershipBox === 'object') {
    const mb = b.membershipBox;
    const safeUrl = (val: unknown) => {
      if (typeof val !== 'string') return '';
      const trimmed = val.trim().slice(0, 300);
      return /^(\/|https?:\/\/)/i.test(trimmed) ? trimmed : '';
    };
    const benefits = Array.isArray(mb.benefits)
      ? mb.benefits.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0).map((x: string) => x.trim().slice(0, 120)).slice(0, 8)
      : [];
    store.settings.membershipBox = {
      enabled: Boolean(mb.enabled),
      title: typeof mb.title === 'string' ? mb.title.trim().slice(0, 80) : '',
      description: typeof mb.description === 'string' ? mb.description.trim().slice(0, 220) : '',
      benefits,
      ctaLabel: typeof mb.ctaLabel === 'string' ? mb.ctaLabel.trim().slice(0, 40) : '',
      ctaUrl: safeUrl(mb.ctaUrl),
    };
  }

  // Optional right-column Social Links (only shown on storefront when enabled + real URLs entered)
  if (b.socialLinks && typeof b.socialLinks === 'object') {
    const sl = b.socialLinks;
    const links = Array.isArray(sl.links)
      ? sl.links
          .filter(
            (x: unknown): x is { label: string; url: string } =>
              Boolean(x && typeof x === 'object') &&
              typeof (x as { label?: unknown }).label === 'string' &&
              typeof (x as { url?: unknown }).url === 'string' &&
              /^https?:\/\//i.test((x as { url: string }).url.trim())
          )
          .map((x: { label: string; url: string }) => ({
            label: x.label.trim().slice(0, 40),
            url: x.url.trim().slice(0, 300),
          }))
          .filter((x: { label: string; url: string }) => x.label.length > 0)
          .slice(0, 8)
      : [];
    store.settings.socialLinks = {
      enabled: Boolean(sl.enabled),
      heading: typeof sl.heading === 'string' ? sl.heading.trim().slice(0, 60) : '',
      links,
    };
  }

  // Server-validated Theme Presets & Custom Tokens (hex check + WCAG 4.5:1 gate)
  if (b.resetThemeToDefault === true) {
    const def = getPresetById('haru-default');
    store.settings.activeThemePreset = 'haru-default';
    store.settings.theme = semanticToThemeTokens(def.tokens);
  } else if (b.theme && typeof b.theme === 'object') {
    const allowedSemantic = [
      'background',
      'surface',
      'primary',
      'primaryText',
      'accent',
      'soft1',
      'soft2',
      'soft3',
      'soft4',
      'text',
      'muted',
      'border',
      'sidebar',
      'sidebarText',
      'cream',
      'card',
      'rose',
      'terracotta',
      'blush',
      'sage',
      'olive',
      'ink',
    ] as const;

    const currentSem = normalizeSemanticTheme(store.settings.theme);
    const mergedRaw: Record<string, string> = { ...currentSem };

    for (const k of allowedSemantic) {
      if (b.theme[k] === undefined) continue;
      if (!isValidHexColor(b.theme[k])) {
        res.status(400).json({ error: `Invalid hex colour for "${k}". Use #RRGGBB format.` });
        return;
      }
      const hex = b.theme[k].trim().toUpperCase();
      if (k === 'cream') mergedRaw.background = hex;
      else if (k === 'card') mergedRaw.surface = hex;
      else if (k === 'rose') mergedRaw.accent = hex;
      else if (k === 'terracotta') mergedRaw.primary = hex;
      else if (k === 'blush') mergedRaw.soft1 = hex;
      else if (k === 'sage') mergedRaw.soft2 = hex;
      else if (k === 'ink') mergedRaw.text = hex;
      else mergedRaw[k] = hex;
    }

    const candidate = normalizeSemanticTheme(mergedRaw);
    const contrast = evaluateThemeContrast(candidate, 4.5);
    if (!contrast.allPass) {
      const msg = contrast.failures
        .map((f) => `${f.label} (${f.ratio}:1 < 4.5:1)`)
        .join(', ');
      res.status(422).json({
        error: `Theme blocked: contrast must be at least 4.5:1. Failing pairs: ${msg}`,
        contrastFailures: contrast.failures,
      });
      return;
    }

    if (
      typeof b.activeThemePreset === 'string' &&
      ['haru-default', 'lavender-dream', 'cute-neutrals', 'custom'].includes(b.activeThemePreset)
    ) {
      store.settings.activeThemePreset = b.activeThemePreset as typeof store.settings.activeThemePreset;
    }
    store.settings.theme = semanticToThemeTokens(candidate);
  }

  pushActivity(req.session!.email, 'Updated storefront settings, banner & theme');
  saveStore(store);
  res.json({ settings: store.settings });
});

app.post('/api/admin/orders/:id/refund', requireAdmin, (req: AuthedRequest, res) => {
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.status = 'refunded';
  pushActivity(req.session!.email, `Refunded order ${order.orderNumber}`);
  saveStore(store);
  res.json({ order });
});

app.post('/api/admin/orders/:id/reset-downloads', requireAdmin, (req: AuthedRequest, res) => {
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.downloads.forEach((d) => {
    d.downloadsUsed = 0;
  });
  pushActivity(req.session!.email, `Reset download counters for ${order.orderNumber}`);
  saveStore(store);
  res.json({ order });
});

// ---------------------------------------------------------------------------
// Admin Analytics & Insights Engine (live server-computed metrics)
// ---------------------------------------------------------------------------
function computeAdminAnalytics(period: 'week' | 'month' | 'quarter' = 'month') {
  const paidOrders = store.orders.filter((o) => o.status === 'paid');
  const refundedOrders = store.orders.filter((o) => o.status === 'refunded');
  const totalRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
  const avgOrderValue = paidOrders.length > 0 ? Math.round(totalRevenue / paidOrders.length) : 0;
  const refundBase = paidOrders.length + refundedOrders.length;
  const refundRate = refundBase > 0 ? Math.round((refundedOrders.length / refundBase) * 100) : 0;

  let totalGrants = 0;
  let totalDownloadsUsed = 0;
  store.orders.forEach((o) => {
    totalGrants += o.downloads.length;
    o.downloads.forEach((d) => {
      totalDownloadsUsed += d.downloadsUsed;
    });
  });

  const allApprovedReviews = store.products.flatMap((p) => p.reviews.filter((r) => r.approved));
  const avgRating =
    allApprovedReviews.length > 0
      ? Number((allApprovedReviews.reduce((s, r) => s + r.rating, 0) / allApprovedReviews.length).toFixed(1))
      : 0;

  const categoryLabels: Record<string, string> = {
    'kids-learning': 'Kids Learning',
    'calendars-2027': '2027 Calendars',
    planners: 'Planners',
    ebooks: 'E-books',
    printables: 'Printables',
    bundles: 'Bundles',
  };

  const categoryMap: Record<string, { label: string; revenue: number; units: number; productsCount: number; pdfCount: number }> = {};
  Object.entries(categoryLabels).forEach(([slug, label]) => {
    categoryMap[slug] = { label, revenue: 0, units: 0, productsCount: 0, pdfCount: 0 };
  });

  store.products.forEach((p) => {
    if (p.publishStatus !== 'published' || !p.active || p.isFree) return;
    const bucket = categoryMap[p.category];
    if (!bucket) return;
    bucket.productsCount += 1;
    if (p.isBundle || mapProductToPdfFile(p.slug)) {
      bucket.pdfCount += 1;
    }
  });

  const productSales: Record<
    string,
    { productId: string; slug: string; title: string; category: string; units: number; revenue: number; price: number; thumbnailUrl?: string }
  > = {};
  paidOrders.forEach((o) => {
    o.items.forEach((it) => {
      const prod = store.products.find((p) => p.id === it.productId);
      const catSlug = prod?.category || 'ebooks';
      if (categoryMap[catSlug]) {
        categoryMap[catSlug].revenue += it.price * it.quantity;
        categoryMap[catSlug].units += it.quantity;
      }
      if (!productSales[it.productId]) {
        const hasPreview = prod && fs.existsSync(path.join(PREVIEW_DIR, prod.slug, '1.jpg'));
        productSales[it.productId] = {
          productId: it.productId,
          slug: prod?.slug || it.productId,
          title: it.title,
          category: categoryLabels[catSlug] || catSlug,
          units: 0,
          revenue: 0,
          price: prod?.price ?? it.price,
          thumbnailUrl: hasPreview && prod ? `/api/previews/${encodeURIComponent(prod.slug)}/1` : undefined,
        };
      }
      productSales[it.productId].units += it.quantity;
      productSales[it.productId].revenue += it.price * it.quantity;
    });
  });

  const topProducts = Object.values(productSales)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const orderStatusCounts = {
    paid: paidOrders.length,
    pending: store.orders.filter((o) => o.status === 'pending').length,
    refunded: refundedOrders.length,
    failed: store.orders.filter((o) => o.status === 'failed').length,
  };

  const couponMap: Record<string, { code: string; uses: number; discountTotal: number }> = {};
  store.coupons.forEach((c) => {
    couponMap[c.code.toUpperCase()] = { code: c.code.toUpperCase(), uses: 0, discountTotal: 0 };
  });
  paidOrders.forEach((o) => {
    if (!o.couponCode) return;
    const key = o.couponCode.toUpperCase();
    if (!couponMap[key]) couponMap[key] = { code: key, uses: 0, discountTotal: 0 };
    couponMap[key].uses += 1;
    couponMap[key].discountTotal += o.discount;
  });

  const leadSources = {
    newsletter: store.leads.filter((l) => l.source === 'Footer Newsletter').length,
    freebieUnlock: store.leads.filter((l) => l.source === 'Free Download Unlock').length,
  };

  // Period-based series for capsule-bar + connected-line Revenue Analytics chart (IST timezone)
  const now = new Date();
  const series: Array<{ key: string; label: string; revenue: number; orders: number }> = [];
  if (period === 'week') {
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 86400000);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
      const dayOrders = paidOrders.filter((o) => o.createdAt.slice(0, 10) === isoDay);
      series.push({
        key: isoDay,
        label,
        revenue: dayOrders.reduce((s, o) => s + o.total, 0),
        orders: dayOrders.length,
      });
    }
  } else if (period === 'quarter') {
    for (let i = 3; i >= 0; i -= 1) {
      const qYear = now.getUTCFullYear() - Math.floor((now.getUTCMonth() - i * 3 < 0 ? Math.abs(now.getUTCMonth() - i * 3) + 11 : 0) / 12);
      const qStartMonth = (now.getUTCMonth() - i * 3 + 12) % 12;
      const qNum = Math.floor(qStartMonth / 3) + 1;
      const label = `Q${qNum} ${String(qYear).slice(2)}`;
      const qOrders = paidOrders.filter((o) => {
        const od = new Date(o.createdAt);
        return Math.floor(od.getUTCMonth() / 3) + 1 === qNum && od.getUTCFullYear() === qYear;
      });
      series.push({
        key: `${qYear}-Q${qNum}`,
        label,
        revenue: qOrders.reduce((s, o) => s + o.total, 0),
        orders: qOrders.length,
      });
    }
  } else {
    // 9-month view matching the dashboard screenshot
    for (let i = 8; i >= 0; i -= 1) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const ym = d.toISOString().slice(0, 7);
      const label = d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' });
      const mOrders = paidOrders.filter((o) => o.createdAt.slice(0, 7) === ym);
      series.push({
        key: ym,
        label,
        revenue: mOrders.reduce((s, o) => s + o.total, 0),
        orders: mOrders.length,
      });
    }
  }

  // Rolling 7-day trend kept for backwards compatibility
  const dailyTrend: Array<{ date: string; label: string; revenue: number; orders: number }> = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86400000);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
    const dayOrders = paidOrders.filter((o) => o.createdAt.slice(0, 10) === isoDay);
    dailyTrend.push({
      date: isoDay,
      label,
      revenue: dayOrders.reduce((s, o) => s + o.total, 0),
      orders: dayOrders.length,
    });
  }

  // Period-over-period delta calculation (real orders only)
  const windowDays = period === 'week' ? 7 : period === 'quarter' ? 90 : 30;
  const nowMs = Date.now();
  const currStart = nowMs - windowDays * 86400000;
  const prevStart = currStart - windowDays * 86400000;
  const currPaid = paidOrders.filter((o) => Date.parse(o.createdAt) >= currStart);
  const prevPaid = paidOrders.filter((o) => {
    const ts = Date.parse(o.createdAt);
    return ts >= prevStart && ts < currStart;
  });
  const calcDelta = (curr: number, prev: number): number | null => {
    if (prev === 0) return curr > 0 ? 100 : null;
    return Math.round(((curr - prev) / prev) * 100);
  };
  const currRev = currPaid.reduce((s, o) => s + o.total, 0);
  const prevRev = prevPaid.reduce((s, o) => s + o.total, 0);

  return {
    period,
    timezone: 'Asia/Kolkata',
    summary: {
      totalRevenue,
      paidOrdersCount: paidOrders.length,
      avgOrderValue,
      refundRate,
      revenueDeltaPct: calcDelta(currRev, prevRev),
      ordersDeltaPct: calcDelta(currPaid.length, prevPaid.length),
      customersDeltaPct: null as number | null,
      publishedProductsCount: store.products.filter((p) => p.publishStatus === 'published' && p.active).length,
      totalProductsCount: store.products.length,
      realPdfProductsCount: store.products.filter((p) => !p.isFree && (p.isBundle || mapProductToPdfFile(p.slug))).length,
      totalGrants,
      totalDownloadsUsed,
      approvedReviewsCount: allApprovedReviews.length,
      pendingReviewsCount: store.products.flatMap((p) => p.reviews).filter((r) => !r.approved || r.reported).length,
      avgRating,
      crmCustomersCount: store.crmCustomers.length,
      leadsCount: store.leads.length,
      openTicketsCount: store.tickets.filter((t) => t.status === 'open').length,
      registeredUsersCount: store.users.length,
    },
    byCategory: Object.entries(categoryMap).map(([slug, data]) => ({ slug, ...data })),
    topProducts,
    orderStatusCounts,
    couponPerformance: Object.values(couponMap),
    leadSources,
    dailyTrend,
    series,
  };
}

app.get('/api/admin/analytics', requireAdmin, (req, res) => {
  const rawPeriod = String(req.query.period || 'month');
  const period: 'week' | 'month' | 'quarter' =
    rawPeriod === 'week' || rawPeriod === 'quarter' ? rawPeriod : 'month';
  res.json(computeAdminAnalytics(period));
});

// ---------------------------------------------------------------------------
// Admin AI Product & Support Assistant (server-side @google/genai only)
// ---------------------------------------------------------------------------
const AI_SYSTEM_INSTRUCTION =
  'You are the in-house editorial and growth assistant for Haru (하루), a calm Korean-inspired pastel digital stationery store for India selling printable 2027 calendars, planners, e-books, colouring books, and parent-guided kids learning PDFs. Write in warm, concise, plain English (British spelling like "colouring", "favourite", "licence"). Buyers and account holders are 18+. Never invent fake reviews, fake discounts, or unverifiable sales numbers. Return strictly valid JSON matching the requested schema.';

app.post('/api/admin/ai/generate', requireAdmin, async (req: AuthedRequest, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'AI Assistant is not connected yet. Add or select a GEMINI_API_KEY in Settings > Secrets to enable live generation.',
      code: 'GEMINI_KEY_MISSING',
    });
    return;
  }

  const task = typeof req.body?.task === 'string' ? req.body.task : '';
  const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
  const ticketId = typeof req.body?.ticketId === 'string' ? req.body.ticketId : '';
  const customBrief = typeof req.body?.brief === 'string' ? req.body.brief.trim().slice(0, 600) : '';

  const product = productId ? store.products.find((p) => p.id === productId) : undefined;
  const ticket = ticketId ? store.tickets.find((t) => t.id === ticketId) : undefined;

  let prompt = '';
  let schema: Record<string, unknown> = {};

  if (task === 'product_copy') {
    if (!product && !customBrief) {
      res.status(400).json({ error: 'Select a product or enter a brief for copywriting.' });
      return;
    }
    prompt = product
      ? `Write refreshed storefront copy for this Haru digital product:\nTitle: ${product.title}\nCategory: ${product.category}\nFormat: ${product.format}\nPages: ${product.pages}\nLanguage: ${product.language}\nPrice: INR ${product.price}\nCurrent subtitle: ${product.subtitle}\nExtra admin notes: ${customBrief || 'None'}`
      : `Write storefront copy for a new Haru digital stationery product based on this brief:\n${customBrief}`;
    schema = {
      type: 'object',
      properties: {
        subtitle: { type: 'string', description: 'Short inviting 1-sentence subtitle under 140 characters.' },
        description: { type: 'string', description: 'Warm 2-3 sentence product description.' },
        whatsIncluded: { type: 'array', items: { type: 'string' }, description: '3 to 5 concise bullet items.' },
        tags: { type: 'array', items: { type: 'string' }, description: '4 to 6 short discovery tags.' },
        faqs: {
          type: 'array',
          items: {
            type: 'object',
            properties: { q: { type: 'string' }, a: { type: 'string' } },
            required: ['q', 'a'],
          },
          description: '3 helpful buyer FAQs about printing, delivery, or age fit.',
        },
      },
      required: ['subtitle', 'description', 'whatsIncluded', 'tags', 'faqs'],
    };
  } else if (task === 'seo_pack') {
    if (!product && !customBrief) {
      res.status(400).json({ error: 'Select a product or enter a page topic for SEO.' });
      return;
    }
    prompt = product
      ? `Create an SEO metadata pack for Haru (India digital stationery store):\nTitle: ${product.title}\nCategory: ${product.category}\nPages: ${product.pages}\nFormat: ${product.format}\nLanguage: ${product.language}\nNotes: ${customBrief || 'None'}`
      : `Create an SEO metadata pack for this Haru page or product:\n${customBrief}`;
    schema = {
      type: 'object',
      properties: {
        metaTitle: { type: 'string', description: 'SEO title under 60 characters including Haru.' },
        metaDescription: { type: 'string', description: 'Clear meta description under 155 characters.' },
        suggestedSlug: { type: 'string', description: 'Lowercase hyphenated URL slug.' },
        keywords: { type: 'array', items: { type: 'string' }, description: '5 Indian search keywords.' },
      },
      required: ['metaTitle', 'metaDescription', 'suggestedSlug', 'keywords'],
    };
  } else if (task === 'support_reply') {
    if (!ticket && !customBrief) {
      res.status(400).json({ error: 'Select a support ticket or paste a customer question.' });
      return;
    }
    prompt = ticket
      ? `Draft a polite, reassuring support reply from Haru Digital Stationery Studio for this ticket:\nSubject: ${ticket.subject}\nCustomer message: ${ticket.message}\nOrder Ref: ${ticket.orderRef || 'None'}\nStore context: Digital PDF downloads expire in 30 days (5 downloads each), admins can reset counters anytime, buyers are 18+, refunds follow the digital delivery policy.\nExtra guidance: ${customBrief || 'None'}`
      : `Draft a polite support reply from Haru Digital Stationery Studio to:\n${customBrief}`;
    schema = {
      type: 'object',
      properties: {
        reply: { type: 'string', description: 'Polite, helpful email/ticket reply in 2 to 4 short sentences.' },
        suggestedStatus: { type: 'string', enum: ['replied', 'resolved'] },
      },
      required: ['reply', 'suggestedStatus'],
    };
  } else if (task === 'store_insights') {
    const analytics = computeAdminAnalytics();
    prompt = `Analyse this live, anonymised Haru store snapshot (zero PII) and give 3 practical, high-impact recommendations:\n${JSON.stringify({
      summary: analytics.summary,
      byCategory: analytics.byCategory,
      leadSources: analytics.leadSources,
      topProducts: analytics.topProducts,
    })}\nOwner question: ${customBrief || 'What should we focus on next week?'}`;
    schema = {
      type: 'object',
      properties: {
        headline: { type: 'string', description: 'One calm sentence summarising current store health.' },
        recommendations: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              action: { type: 'string' },
              priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
            },
            required: ['title', 'action', 'priority'],
          },
          description: '3 concrete actions based only on the real snapshot above.',
        },
      },
      required: ['headline', 'recommendations'],
    };
  } else {
    res.status(400).json({ error: 'Unknown assistant task.' });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: AI_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'No output returned from the AI assistant. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    pushActivity(req.session!.email, `Used AI Assistant (${task})`);
    saveStore(store);
    res.json({ task, result: parsed, model: 'gemini-helium' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upstream AI request failed.';
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
      res.status(403).json({
        error: 'The configured Gemini API key was rejected. Please check it in Settings > Secrets.',
      });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({
        error: 'AI quota reached for the current key. Try again shortly or review your key in Settings > Secrets.',
      });
      return;
    }
    console.error('AI Assistant error:', message);
    res.status(502).json({ error: 'Could not generate AI suggestion right now. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Mount Vite in dev / serve dist in production
// ---------------------------------------------------------------------------
function injectThemeIntoHtml(html: string): string {
  const styleTag = buildThemeHeadStyleTag(store.settings.theme);
  const cleaned = html.replace(/<style id="haru-ssr-theme">[\s\S]*?<\/style>/i, '');
  const previewPill = `<div id="haru-laravel-switch" style="position:fixed;right:14px;bottom:14px;z-index:9999;display:flex;gap:6px;align-items:center;background:#3D3028;color:#FAF5F1;padding:6px 8px 6px 12px;border-radius:9999px;font-family:system-ui,-apple-system,sans-serif;font-size:12px;box-shadow:0 12px 28px -8px rgba(61,48,40,0.45);border:1px solid rgba(250,245,241,0.18);">
    <span style="opacity:.82;font-weight:500;">Laravel:</span>
    <a href="/laravel-preview/" style="background:#FAF5F1;color:#3D3028;padding:4px 10px;border-radius:9999px;text-decoration:none;font-weight:600;">Store</a>
    <a href="/laravel-preview/admin" style="background:#A9543F;color:#FFFFFF;padding:4px 10px;border-radius:9999px;text-decoration:none;font-weight:600;">Admin</a>
    <button type="button" onclick="this.parentElement.remove()" aria-label="Hide switcher" style="background:transparent;border:0;color:rgba(250,245,241,0.7);padding:2px 4px;cursor:pointer;font-size:13px;line-height:1;">×</button>
  </div>`;
  return cleaned
    .replace('</head>', `${styleTag}</head>`)
    .replace('</body>', `${previewPill}</body>`);
}

async function startServer() {
  const externalBackend = (process.env.VITE_API_BASE_URL || '').trim();
  const targetApp = externalBackend ? express() : app;

  if (!externalBackend) {
    // Static HTML preview of Haru's Laravel 13 Blade templates (PHP/MySQL unavailable in this Node container)
    targetApp.use('/laravel-preview', createLaravelPreviewRouter(ROOT));
  }

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT, 'dist');
    targetApp.use(express.static(distDir, { index: false }));
    targetApp.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api/') ||
        req.path.startsWith('/sanctum/') ||
        req.path.startsWith('/storage/') ||
        req.path.startsWith('/laravel-preview')
      ) {
        return next();
      }
      try {
        const rawHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        const html = externalBackend ? rawHtml : injectThemeIntoHtml(rawHtml);
        res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    targetApp.use(vite.middlewares);
    targetApp.use('*', async (req, res, next) => {
      if (
        req.originalUrl.startsWith('/api/') ||
        req.originalUrl.startsWith('/sanctum/') ||
        req.originalUrl.startsWith('/storage/') ||
        req.originalUrl.startsWith('/uploads/') ||
        req.originalUrl.startsWith('/laravel-preview')
      ) {
        return next();
      }
      try {
        const templatePath = path.resolve(ROOT, 'index.html');
        let html = fs.readFileSync(templatePath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        if (!externalBackend) {
          html = injectThemeIntoHtml(html);
        }
        res.status(200).set('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  }

  targetApp.listen(PORT, '0.0.0.0', () => {
    const modeLabel = externalBackend ? ` (proxying API to ${externalBackend})` : '';
    console.log(`Haru secure server running on http://localhost:${PORT}${modeLabel}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
