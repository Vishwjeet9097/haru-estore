import {
  ActivityEntry,
  AdminTrashItem,
  CategoryInfo,
  Coupon,
  CrmCustomer,
  DeletionRequest,
  EmailLogEntry,
  FaqItem,
  JournalPost,
  NavigationMenusConfig,
  NewsletterLead,
  Order,
  PaymentMethod,
  Product,
  ProductReview,
  RedirectRule,
  SeoEntry,
  SiteSettings,
  StaffMember,
  SupportTicket,
  TrashEntityType,
  UiConfigSettings,
} from '../types';
import {
  createEphemeralSession,
  decryptWithSession,
  encryptWithSession,
  EphemeralSession,
} from './crypto';
import { resolveBackendUrl } from './apiBase';
import { API_BASE_URL } from './apiBase';

const AUTH_TOKEN_STORAGE_KEY = 'haru_bearer_token_v1';
const AUTH_TOKEN_COOKIE_NAME = 'haru_auth_token';
const AUTH_TOKEN_MAX_AGE_SEC = 12 * 60 * 60; // 12 hours (matches backend token TTL)

function readTokenCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${AUTH_TOKEN_COOKIE_NAME}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function writeTokenCookie(token: string | null) {
  if (typeof document === 'undefined') return;
  const secureAttr = typeof window !== 'undefined' && window.location.protocol === 'https:' ? '; Secure' : '';
  if (token) {
    document.cookie = `${AUTH_TOKEN_COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=${AUTH_TOKEN_MAX_AGE_SEC}; SameSite=Lax${secureAttr}`;
  } else {
    document.cookie = `${AUTH_TOKEN_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${secureAttr}`;
  }
}

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return (
      readTokenCookie() ||
      window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY) ||
      window.sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
    );
  } catch {
    return readTokenCookie();
  }
}

// Keep Bearer token in memory + cookie/localStorage/sessionStorage so hard refresh and new tabs stay authenticated
let inMemoryToken: string | null = readStoredToken();
let csrfFetched = false;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
  writeTokenCookie(token);
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      window.sessionStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore private mode storage errors
  }
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

function getXsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function canShareCookieOrigin(): boolean {
  if (typeof window === 'undefined' || !API_BASE_URL) return true;
  try {
    const apiHost = new URL(API_BASE_URL).hostname;
    const pageHost = window.location.hostname;
    if (apiHost === pageHost) return true;
    // IP addresses (e.g. 127.0.0.1 vs localhost) never share cookies
    if (/^\d+\.\d+\.\d+\.\d+$/.test(apiHost) || /^\d+\.\d+\.\d+\.\d+$/.test(pageHost)) {
      return false;
    }
    return apiHost.endsWith(`.${pageHost}`) || pageHost.endsWith(`.${apiHost}`);
  } catch {
    return false;
  }
}

async function ensureCsrfCookie(): Promise<void> {
  if (!canShareCookieOrigin()) return;
  if (csrfFetched && getXsrfToken()) return;
  await fetch(resolveBackendUrl('/sanctum/csrf-cookie'), { credentials: 'include' }).catch(() => {});
  csrfFetched = true;
}

/**
 * Converts raw browser network/fetch errors into warm, human-friendly messages
 * across both Storefront and Admin.
 */
export function formatFriendlyError(err: unknown, status?: number): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return "You seem to be offline right now. Check your internet connection and try again.";
  }
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (
    /NetworkError when attempting to fetch resource|Failed to fetch|Load failed|Network request failed|ERR_NETWORK/i.test(
      msg
    )
  ) {
    return "We couldn't reach Vishu eStore right now. Please check your internet connection and try again in a moment.";
  }
  if (/AbortError|timed out|timeout/i.test(msg)) {
    return 'That took a little too long to respond. Please try again.';
  }
  if (status && status >= 500 && !msg) {
    return 'Our studio desk hit a tiny hiccup. Please try again in a moment.';
  }
  return msg || 'Something went wrong. Please try again.';
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    await ensureCsrfCookie();
  }

  const headers = new Headers(init.headers || {});
  headers.set('Accept', 'application/json');
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const shareCookies = canShareCookieOrigin();
  if (shareCookies) {
    const xsrf = getXsrfToken();
    if (xsrf) {
      headers.set('X-XSRF-TOKEN', xsrf);
    }
  }

  let bodyToSend = init.body;
  let session: EphemeralSession | null = null;
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;

  if (!isFormData && typeof window !== 'undefined' && window.crypto?.subtle) {
    session = await createEphemeralSession();
    headers.set('X-Haru-Session-Key', session.encryptedKeyB64);

    if (typeof init.body === 'string' && init.body.length > 0) {
      const envelope = await encryptWithSession(session, init.body);
      bodyToSend = JSON.stringify(envelope);
      headers.set('Content-Type', 'application/json');
    } else if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  } else if (init.body && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  try {
    res = await fetch(resolveBackendUrl(url), {
      ...init,
      body: bodyToSend,
      headers,
      credentials: shareCookies ? 'include' : 'omit',
    });
  } catch (err) {
    throw new Error(formatFriendlyError(err));
  }
  let data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (session && data && typeof data.encryptedResponse === 'object' && data.encryptedResponse !== null) {
    data = (await decryptWithSession(
      session,
      data.encryptedResponse as { iv: string; ciphertext: string }
    )) as Record<string, unknown>;
  }

  if (!res.ok) {
    const serverMsg = (data && (data.error as string)) || (data && (data.message as string)) || '';
    throw new Error(formatFriendlyError(serverMsg || `Something went wrong (${res.status})`, res.status));
  }
  return data as T;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  phone?: string;
  city?: string;
  state?: string;
  ageConfirmed18Plus?: boolean;
  emailVerified?: boolean;
  joinedAt?: string;
  authProvider?: 'email' | 'google' | 'google_demo';
}

export async function fetchAuthStatus() {
  return apiFetch<{ adminConfigured: boolean; demoMode: boolean; googleConfigured?: boolean }>('/api/v1/auth/status');
}

export async function fetchCurrentUser() {
  const res = await apiFetch<{ user: ApiUser | null }>('/api/v1/auth/me');
  if (!res.user && inMemoryToken) {
    setAuthToken(null);
  }
  return res;
}

export async function adminSetup(email: string, password: string) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/admin/setup', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function adminLogin(email: string, password: string) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function customerRegister(input: {
  name: string;
  email: string;
  password: string;
  ageConfirmed18Plus: boolean;
}) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function customerLogin(email: string, password: string) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function resendVerificationEmail() {
  return apiFetch<{ ok: boolean; message: string }>('/api/v1/auth/resend-verification', {
    method: 'POST',
  });
}

export async function forgotPassword(email: string) {
  return apiFetch<{ ok: boolean; message: string; cooldownSeconds?: number }>('/api/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPasswordWithToken(payload: {
  email: string;
  token: string;
  password: string;
  passwordConfirmation: string;
}) {
  return apiFetch<{ ok: boolean; message: string }>('/api/v1/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAccountProfile(updates: { name?: string; phone?: string; city?: string; state?: string }) {
  return apiFetch<{ user: ApiUser }>('/api/v1/account/profile', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function updateAccountPassword(currentPassword: string, newPassword: string) {
  return apiFetch<{ ok: boolean; message: string }>('/api/v1/account/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function requestAccountDeletion(reason: string) {
  return apiFetch<{ deletionRequest: DeletionRequest }>('/api/v1/account/deletion-request', {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export interface PaymentConfig {
  mode: 'razorpay' | 'demo_bypass';
  keyId: string;
  demoBypassAllowed: boolean;
  demoEmail: string | null;
}

export async function fetchPaymentConfig() {
  return apiFetch<PaymentConfig>('/api/v1/payments/config');
}

export interface WelcomeCouponInfo {
  code: string;
  discountPercent: number;
  minOrder: number;
  description: string;
  endsAt?: string | null;
}

export async function fetchWelcomeCoupon() {
  return apiFetch<{ coupon: WelcomeCouponInfo | null }>('/api/v1/coupons/welcome');
}

export async function claimWelcomeCoupon(payload: {
  email?: string;
  phone?: string;
  countryCode?: string;
}) {
  return apiFetch<{
    coupon: { code: string; discountPercent: number; minOrder: number };
    sentEmail: boolean;
    message: string;
  }>('/api/v1/coupons/welcome/claim', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function validateCouponCode(code: string, subtotal: number, productIds?: string[]) {
  return apiFetch<{ coupon: Coupon; discount: number; subtotal?: number; eligibleSubtotal?: number }>(
    '/api/v1/coupons/validate',
    {
      method: 'POST',
      body: JSON.stringify({ code, subtotal, productIds }),
    }
  );
}

export async function demoCustomerLogin() {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/demo-login', {
    method: 'POST',
  });
  setAuthToken(res.token);
  return res.user;
}

export async function demoGoogleLogin(ageConfirmed18Plus: boolean) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/demo-google', {
    method: 'POST',
    body: JSON.stringify({ ageConfirmed18Plus }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function fetchGoogleAuthUrl(ageConfirmed18Plus: boolean) {
  const frontendOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  return apiFetch<{ url: string }>(
    `/api/v1/auth/google/url?ageConfirmed18Plus=${encodeURIComponent(String(ageConfirmed18Plus))}&frontendOrigin=${encodeURIComponent(frontendOrigin)}`
  );
}

export async function exchangeGoogleOAuthCode(code: string) {
  const res = await apiFetch<{ token: string; user: ApiUser }>('/api/v1/auth/google/exchange', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function syncGoogleOAuthSession() {
  const res = await fetchCurrentUser();
  if (!res.user) throw new Error('No active session');
  return res.user;
}

export async function apiLogout() {
  await apiFetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => {});
  setAuthToken(null);
}

export async function fetchPublicCatalog() {
  return apiFetch<{
    products: Product[];
    categories: CategoryInfo[];
    posts: JournalPost[];
    faqs: FaqItem[];
    coupons: Coupon[];
    settings: SiteSettings;
    uiConfig?: UiConfigSettings;
    menus?: NavigationMenusConfig;
  }>('/api/v1/catalog');
}

export async function fetchUiConfig() {
  return apiFetch<{ uiConfig: UiConfigSettings }>('/api/v1/ui-config');
}

export async function fetchNavigationMenus() {
  return apiFetch<{ menus: NavigationMenusConfig }>('/api/v1/menus');
}

export async function submitProductReview(
  productId: string,
  input: { author: string; rating: number; comment: string }
) {
  return apiFetch<{ review: ProductReview }>(`/api/v1/products/${encodeURIComponent(productId)}/reviews`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function reportProductReview(productId: string, reviewId: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}/report`,
    { method: 'POST' }
  );
}

export async function unlockFreebieApi(
  slug: string,
  input: { name: string; email: string; consent18Plus: boolean }
) {
  return apiFetch<{ lead: NewsletterLead; downloadUrl: string }>(
    `/api/v1/freebies/${encodeURIComponent(slug)}/unlock`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    }
  );
}

export async function createServerOrder(payload: {
  items: Array<{ productId: string }>;
  couponCode?: string;
  wantGst: boolean;
  gstin?: string;
  companyName?: string;
  billingState?: string;
  customerName: string;
  ageConfirmed18Plus: boolean;
  paymentMethod: PaymentMethod;
}) {
  return apiFetch<{ order: Order }>('/api/v1/orders/checkout', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function verifyServerPayment(
  orderId: string,
  outcome: 'success' | 'fail' | 'cancel',
  razorpayPayload?: { razorpay_payment_id?: string; razorpay_signature?: string; reason?: string }
) {
  return apiFetch<{ order: Order & { paymentMode?: 'demo_bypass' | 'razorpay' } }>(
    `/api/v1/orders/${encodeURIComponent(orderId)}/verify-payment`,
    {
      method: 'POST',
      body: JSON.stringify({ outcome, ...(razorpayPayload || {}) }),
    }
  );
}

export async function fetchMyOrders() {
  return apiFetch<{ orders: Order[] }>('/api/v1/orders/mine');
}

export async function downloadProtectedFile(downloadToken: string, filename: string): Promise<void> {
  const session = typeof window !== 'undefined' && window.crypto?.subtle ? await createEphemeralSession() : null;
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (session) {
    headers.set('X-Haru-Session-Key', session.encryptedKeyB64);
  }
  const res = await fetch(resolveBackendUrl(`/api/v1/downloads/${encodeURIComponent(downloadToken)}`), {
    headers,
    credentials: canShareCookieOrigin() ? 'include' : 'omit',
  });
  if (!res.ok) {
    let err = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (session && err && typeof err.encryptedResponse === 'object' && err.encryptedResponse !== null) {
      err = (await decryptWithSession(session, err.encryptedResponse as { iv: string; ciphertext: string })) as Record<string, unknown>;
    }
    throw new Error((err && (err.error as string)) || `Download blocked (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadFreebiePdf(slugOrUrl: string): void {
  const href = slugOrUrl.startsWith('http') || slugOrUrl.startsWith('/')
    ? resolveBackendUrl(slugOrUrl)
    : resolveBackendUrl(`/api/v1/freebies/${encodeURIComponent(slugOrUrl)}/download`);
  const a = document.createElement('a');
  a.href = href;
  a.download = 'haru-free-sampler.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export async function fetchAdminOverview() {
  return apiFetch<{
    products: Product[];
    orders: Order[];
    coupons: Coupon[];
    crmCustomers: CrmCustomer[];
    leads: NewsletterLead[];
    tickets: SupportTicket[];
    emailLogs: EmailLogEntry[];
    deletionRequests: DeletionRequest[];
    activityLog: ActivityEntry[];
    seoEntries: SeoEntry[];
    redirects: RedirectRule[];
    staff: StaffMember[];
    settings: SiteSettings;
    uiConfig?: UiConfigSettings;
    menus?: NavigationMenusConfig;
    posts?: JournalPost[];
    usersCount: number;
    trashCounts?: Record<string, number>;
  }>('/api/v1/admin/overview');
}

export async function adminCreateProduct(product: Partial<Product> & { title: string; category: Product['category']; price: number }) {
  return apiFetch<{ product: Product }>('/api/v1/admin/products', {
    method: 'POST',
    body: JSON.stringify(product),
  });
}

export async function adminUpdateProduct(productId: string, updates: Partial<Product>) {
  return apiFetch<{ product: Product }>(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminDeleteProduct(productId: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/products/${encodeURIComponent(productId)}`, {
    method: 'DELETE',
  });
}

export interface UploadedAsset {
  kind: 'pdf' | 'image';
  slot: string;
  filename: string;
  originalName: string;
  url: string;
  sizeBytes: number;
  sizeLabel: string;
  mimeType: string;
  pageCount?: number;
  storage: 'private' | 'public';
  uploadedAt: string;
}

export async function uploadAdminFile(
  file: File,
  kind: 'pdf' | 'image',
  slot: string,
  onProgress?: (pct: number) => void
): Promise<UploadedAsset> {
  const shareCookies = canShareCookieOrigin();
  if (shareCookies) {
    await ensureCsrfCookie();
  }
  const session = typeof window !== 'undefined' && window.crypto?.subtle ? await createEphemeralSession() : null;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveBackendUrl('/api/v1/admin/uploads'));
    xhr.withCredentials = shareCookies;
    xhr.setRequestHeader('Accept', 'application/json');
    if (inMemoryToken) {
      xhr.setRequestHeader('Authorization', `Bearer ${inMemoryToken}`);
    }
    if (session) {
      xhr.setRequestHeader('X-Haru-Session-Key', session.encryptedKeyB64);
    }
    if (shareCookies) {
      const xsrf = getXsrfToken();
      if (xsrf) {
        xhr.setRequestHeader('X-XSRF-TOKEN', xsrf);
      }
    }
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading file. Please try again.'));
    xhr.onload = async () => {
      let data: { file?: UploadedAsset; error?: string; encryptedResponse?: { iv: string; ciphertext: string } } = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
        if (session && data.encryptedResponse) {
          data = (await decryptWithSession(session, data.encryptedResponse)) as typeof data;
        }
      } catch {
        // Leave empty
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.file) {
        onProgress?.(100);
        resolve(data.file);
      } else {
        reject(new Error(data.error || `Upload failed (${xhr.status})`));
      }
    };
    const form = new FormData();
    form.append('kind', kind);
    form.append('slot', slot);
    form.append('file', file);
    xhr.send(form);
  });
}

export async function deleteAdminUploadedFile(kind: 'pdf' | 'image', filename: string) {
  return apiFetch<{ ok: boolean }>('/api/v1/admin/uploads', {
    method: 'DELETE',
    body: JSON.stringify({ kind, filename }),
  });
}

export async function previewAdminPrivatePdf(filename: string): Promise<string> {
  const headers = new Headers({ Accept: 'application/pdf' });
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(resolveBackendUrl(`/api/v1/admin/uploads/private/${encodeURIComponent(filename)}`), {
    headers,
    credentials: canShareCookieOrigin() ? 'include' : 'omit',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err && err.error) || `Preview unavailable (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function adminDuplicateProduct(productId: string) {
  return apiFetch<{ product: Product }>(`/api/v1/admin/products/${encodeURIComponent(productId)}/duplicate`, {
    method: 'POST',
  });
}

export async function adminBulkProducts(
  ids: string[],
  action: 'publish' | 'archive' | 'draft' | 'delete'
) {
  return apiFetch<{ ok: boolean; affected: number; skipped: string[]; products: Product[] }>(
    '/api/v1/admin/products/bulk',
    {
      method: 'POST',
      body: JSON.stringify({ ids, action }),
    }
  );
}

export interface PdfAiSuggestionsResponse {
  source: 'gemini' | 'demo_pdf_text';
  model: string;
  notice: string;
  extracted: {
    pageCount: number;
    textLength: number;
    sizeLabel: string;
  };
  suggestions: {
    title?: string;
    slug?: string;
    category?: Product['category'];
    shortDescription?: string;
    longDescription?: string;
    whatsIncluded?: string[];
    pages?: number;
    format?: string;
    language?: string;
    ageGroup?: Product['ageGroup'];
    tags?: string[];
    metaTitle?: string;
    metaDescription?: string;
    imageAlt?: string;
    suggestedPrice?: number;
    priceRationale?: string;
  };
}

export async function adminAiSuggestFromPdf(input: {
  pdfFilename?: string;
  productId?: string;
  currentTitle?: string;
}) {
  return apiFetch<PdfAiSuggestionsResponse>('/api/v1/admin/ai/suggest-from-pdf', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function adminCreateCoupon(input: {
  code: string;
  discountPercent: number;
  minOrder: number;
  description: string;
  isWelcome?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  perUserLimit?: number | null;
}) {
  return apiFetch<{ coupon: Coupon }>('/api/v1/admin/coupons', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function adminUpdateCoupon(code: string, updates: Partial<Coupon>) {
  return apiFetch<{ coupon: Coupon }>(`/api/v1/admin/coupons/${encodeURIComponent(code)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminDeleteCoupon(code: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/coupons/${encodeURIComponent(code)}`, {
    method: 'DELETE',
  });
}

export async function adminCreateCustomer(input: {
  name: string;
  email: string;
  segment: CrmCustomer['segment'];
  tags?: string[];
  notes?: string;
  newsletterConsent?: boolean;
}) {
  return apiFetch<{ customer: CrmCustomer }>('/api/v1/admin/customers', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function adminUpdateCustomer(id: string, updates: Partial<CrmCustomer>) {
  return apiFetch<{ customer: CrmCustomer }>(`/api/v1/admin/customers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminDeleteCustomer(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/customers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function adminDeleteLead(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/leads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function adminUpdateTicket(
  id: string,
  updates: { reply?: string; status?: SupportTicket['status']; followUpDate?: string }
) {
  return apiFetch<{ ticket: SupportTicket }>(`/api/v1/admin/tickets/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminDeleteTicket(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/tickets/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function adminUpdateReview(productId: string, reviewId: string, updates: { approved?: boolean; reported?: boolean }) {
  return apiFetch<{ product: Product }>(
    `/api/v1/admin/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(updates),
    }
  );
}

export async function adminDeleteReview(productId: string, reviewId: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}`,
    { method: 'DELETE' }
  );
}

export async function adminSyncRazorpayOrders(orderId?: string) {
  return apiFetch<{ ok: boolean; checked: number; updated: number; orders: Order[] }>(
    '/api/v1/admin/orders/sync-razorpay',
    {
      method: 'POST',
      body: JSON.stringify(orderId ? { orderId } : {}),
    }
  );
}

export async function adminRefundOrder(orderId: string) {
  return apiFetch<{ order: Order }>(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/refund`, {
    method: 'POST',
  });
}

export async function adminResetOrderDownloads(orderId: string) {
  return apiFetch<{ order: Order }>(`/api/v1/admin/orders/${encodeURIComponent(orderId)}/reset-downloads`, {
    method: 'POST',
  });
}

export async function adminUpdateSettings(updates: Partial<SiteSettings>) {
  return apiFetch<{ settings: SiteSettings }>('/api/v1/admin/settings', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminUpdateSeo(id: string, updates: { metaTitle: string; metaDescription: string; canonicalUrl: string }) {
  return apiFetch<{ seoEntry: SeoEntry }>(`/api/v1/admin/seo/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function adminCreateRedirect(fromPath: string, toPath: string) {
  return apiFetch<{ redirect: RedirectRule }>('/api/v1/admin/redirects', {
    method: 'POST',
    body: JSON.stringify({ fromPath, toPath, statusCode: 301 }),
  });
}

export async function adminDeleteRedirect(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/redirects/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function adminPurgeDemo() {
  return apiFetch<{ ok: boolean }>('/api/v1/admin/maintenance/purge-demo', {
    method: 'POST',
  });
}

export async function submitPublicLead(input: {
  name: string;
  email: string;
  source: NewsletterLead['source'];
  consent18Plus: boolean;
  unlockedProduct?: string;
}) {
  return apiFetch<{ lead: NewsletterLead }>('/api/v1/leads', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function submitPublicTicket(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
  orderRef?: string;
}) {
  return apiFetch<{ ticket: SupportTicket }>('/api/v1/tickets', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type AnalyticsPeriod = 'week' | 'month' | 'quarter';

export interface AdminAnalytics {
  period?: AnalyticsPeriod;
  timezone?: string;
  summary: {
    totalRevenue: number;
    paidOrdersCount: number;
    avgOrderValue: number;
    refundRate: number;
    revenueDeltaPct?: number | null;
    ordersDeltaPct?: number | null;
    customersDeltaPct?: number | null;
    publishedProductsCount: number;
    totalProductsCount: number;
    realPdfProductsCount: number;
    totalGrants: number;
    totalDownloadsUsed: number;
    approvedReviewsCount: number;
    pendingReviewsCount: number;
    avgRating: number;
    crmCustomersCount: number;
    leadsCount: number;
    openTicketsCount: number;
    registeredUsersCount: number;
  };
  byCategory: Array<{
    slug: string;
    label: string;
    revenue: number;
    units: number;
    productsCount: number;
    pdfCount: number;
  }>;
  topProducts: Array<{
    productId: string;
    slug?: string;
    title: string;
    category: string;
    units: number;
    revenue: number;
    price?: number;
    thumbnailUrl?: string;
  }>;
  orderStatusCounts: {
    paid: number;
    pending: number;
    refunded: number;
    failed: number;
  };
  couponPerformance: Array<{
    code: string;
    uses: number;
    discountTotal: number;
  }>;
  leadSources: {
    newsletter: number;
    freebieUnlock: number;
  };
  dailyTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
  series?: Array<{
    key: string;
    label: string;
    revenue: number;
    orders: number;
  }>;
}

export async function fetchAdminAnalytics(period: AnalyticsPeriod = 'month') {
  return apiFetch<AdminAnalytics>(`/api/v1/admin/analytics?period=${encodeURIComponent(period)}`);
}

export type AiTask = 'product_copy' | 'seo_pack' | 'support_reply' | 'store_insights';

export interface AiProductCopyResult {
  subtitle: string;
  description: string;
  whatsIncluded: string[];
  tags: string[];
  faqs: Array<{ q: string; a: string }>;
}

export interface AiSeoPackResult {
  metaTitle: string;
  metaDescription: string;
  suggestedSlug: string;
  keywords: string[];
}

export interface AiSupportReplyResult {
  reply: string;
  suggestedStatus: 'replied' | 'resolved';
}

export interface AiStoreInsightsResult {
  headline: string;
  recommendations: Array<{
    title: string;
    action: string;
    priority: 'High' | 'Medium' | 'Low';
  }>;
}

export async function generateAdminAi(input: {
  task: AiTask;
  productId?: string;
  ticketId?: string;
  brief?: string;
}) {
  return apiFetch<{
    task: AiTask;
    model: string;
    result: AiProductCopyResult | AiSeoPackResult | AiSupportReplyResult | AiStoreInsightsResult;
  }>('/api/v1/admin/ai/generate', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// Separate Admin APIs: Storefront UI Config, Navigation Menus, Blog CMS, Soft-Delete Trash
export async function adminFetchUiConfig() {
  return apiFetch<{ uiConfig: UiConfigSettings }>('/api/v1/admin/ui-config');
}

export async function adminUpdateUiConfig(
  payload: Partial<UiConfigSettings> & { resetToDefault?: boolean }
) {
  return apiFetch<{ uiConfig: UiConfigSettings }>('/api/v1/admin/ui-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function adminFetchMenus() {
  return apiFetch<{ menus: NavigationMenusConfig }>('/api/v1/admin/menus');
}

export async function adminUpdateMenus(
  payload: Partial<NavigationMenusConfig> & { resetToDefault?: boolean }
) {
  return apiFetch<{ menus: NavigationMenusConfig }>('/api/v1/admin/menus', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function adminListPosts(mode: 'active' | 'trashed' | 'all' = 'active') {
  const qs = mode === 'trashed' ? '?trashed=1' : mode === 'all' ? '?withTrashed=1' : '';
  return apiFetch<{ posts: JournalPost[] }>(`/api/v1/admin/posts${qs}`);
}

export async function adminCreatePost(
  payload: Omit<JournalPost, 'id' | 'slug'> & { slug?: string }
) {
  return apiFetch<{ post: JournalPost }>('/api/v1/admin/posts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminUpdatePost(postId: string, payload: Partial<JournalPost>) {
  return apiFetch<{ post: JournalPost }>(`/api/v1/admin/posts/${encodeURIComponent(postId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function adminDeletePost(postId: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/posts/${encodeURIComponent(postId)}`, {
    method: 'DELETE',
  });
}

export async function adminRestorePost(postId: string) {
  return apiFetch<{ post: JournalPost }>(`/api/v1/admin/posts/${encodeURIComponent(postId)}/restore`, {
    method: 'POST',
  });
}

export async function adminFetchTrash(type: TrashEntityType | 'all' = 'all') {
  return apiFetch<{ items: AdminTrashItem[] }>(
    `/api/v1/admin/trash?type=${encodeURIComponent(type)}`
  );
}

export async function adminRestoreTrashItem(type: TrashEntityType, id: string) {
  return apiFetch<{ ok: boolean }>(
    `/api/v1/admin/trash/${encodeURIComponent(type)}/${encodeURIComponent(id)}/restore`,
    { method: 'POST' }
  );
}

// ---------- Resumable AI Research Jobs & Product Suggestions (no cron required) ----------

export interface ManualCompetitorInput {
  title?: string;
  url?: string;
  price: number;
  currency?: string;
}

export interface AiProviderInfo {
  name: string;
  configured: boolean;
  model?: string;
  purpose: string;
}

export interface AiResearchSettings {
  monthlyLimitInr: number;
  spentThisMonthInr: number;
  remainingInr: number;
  callsThisMonth: number;
  minPriceInr: number;
  providers: Record<string, AiProviderInfo>;
  referenceMarketplaces: string[];
  pdftoppmAvailable: boolean;
}

export interface AiResearchJob {
  jobUuid: string;
  type: 'pdf_suggest' | 'product_ideas';
  productId?: string | null;
  pdfFilename?: string | null;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  currentStep: number;
  totalSteps: number;
  stepLabel: string;
  progressPercent: number;
  country: string;
  language: string;
  season?: string | null;
  minPriceInr: number;
  manualCompetitors?: ManualCompetitorInput[];
  result?: Record<string, any> | null;
  errorMessage?: string | null;
  attempts: number;
  estimatedCostInr: number;
  completedAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface ProductIdeaItem {
  name: string;
  whoBuys: string;
  keywords?: Array<{ keyword: string; volume: number | null; source: string }>;
  trend12m?: string;
  competition?: string;
  priceRange?: string;
  exampleLinks?: Array<{ title: string; url: string; marketplace: string }>;
  whatToDoBetter?: string;
  scoreFormula?: string;
  confidence?: 'Low' | 'Medium' | 'High';
}

export interface ProductIdeaReport {
  reportUuid: string;
  jobUuid?: string | null;
  country: string;
  language: string;
  season?: string | null;
  ideas: ProductIdeaItem[];
  sourcesSummary?: Record<string, any>;
  confidenceNote?: string | null;
  createdAt?: string | null;
}

export async function adminFetchAiSettings() {
  return apiFetch<AiResearchSettings>('/api/v1/admin/ai/settings');
}

export async function adminUpdateAiSettings(payload: { monthlyLimitInr: number; minPriceInr: number }) {
  return apiFetch<AiResearchSettings>('/api/v1/admin/ai/settings', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function adminListAiJobs() {
  return apiFetch<{ jobs: AiResearchJob[] }>('/api/v1/admin/ai/jobs');
}

export async function adminGetAiJob(uuid: string) {
  return apiFetch<{ job: AiResearchJob }>(`/api/v1/admin/ai/jobs/${encodeURIComponent(uuid)}`);
}

export async function adminStartPdfSuggestJob(payload: {
  pdfFilename?: string;
  productId?: string;
  country?: string;
  language?: string;
  minPriceInr?: number;
  manualCompetitors?: ManualCompetitorInput[];
}) {
  return apiFetch<{ job: AiResearchJob }>('/api/v1/admin/ai/jobs/pdf-suggest', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminStartProductIdeasJob(payload: {
  country?: string;
  language?: string;
  season?: string;
}) {
  return apiFetch<{ job: AiResearchJob }>('/api/v1/admin/ai/jobs/product-ideas', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminAdvanceAiJob(uuid: string) {
  return apiFetch<{ job: AiResearchJob }>(`/api/v1/admin/ai/jobs/${encodeURIComponent(uuid)}/advance`, {
    method: 'POST',
  });
}

export async function adminRetryAiJob(uuid: string) {
  return apiFetch<{ job: AiResearchJob }>(`/api/v1/admin/ai/jobs/${encodeURIComponent(uuid)}/retry`, {
    method: 'POST',
  });
}

export async function adminCancelAiJob(uuid: string) {
  return apiFetch<{ job: AiResearchJob }>(`/api/v1/admin/ai/jobs/${encodeURIComponent(uuid)}/cancel`, {
    method: 'POST',
  });
}

export async function adminListProductIdeaReports() {
  return apiFetch<{ reports: ProductIdeaReport[] }>('/api/v1/admin/ai/reports');
}

export async function adminDeleteProductIdeaReport(uuid: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/admin/ai/reports/${encodeURIComponent(uuid)}`, {
    method: 'DELETE',
  });
}

// ---------- AI Journal Writer & Analytics ----------

export interface JournalTopicIdea {
  title: string;
  angle: string;
  whoFor: string;
  targetKeyword: string;
  searchVolume: number | null;
  source: string;
  checkedAt: string;
  duplicateWarning: boolean;
}

export async function adminSuggestJournalTopics(payload: {
  category: 'calendar' | 'planner' | 'e-book' | 'printable' | 'kids-learning';
  country?: string;
  productId?: string;
}) {
  return apiFetch<{ topics: JournalTopicIdea[]; checkedAt: string; country: string; category: string }>(
    '/api/v1/admin/journal-ai/topics',
    { method: 'POST', body: JSON.stringify(payload) }
  );
}

export async function adminGenerateJournalDraft(payload: {
  topic: string;
  category: 'calendar' | 'planner' | 'e-book' | 'printable' | 'kids-learning';
  country?: string;
  productId?: string;
  targetKeyword?: string;
}) {
  return apiFetch<{ draft: Record<string, any> }>('/api/v1/admin/journal-ai/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminRegenerateJournalField(payload: {
  field: 'title' | 'excerpt' | 'metaTitle' | 'metaDescription' | 'coverSuggestion' | 'imageAlt' | 'faqs';
  title: string;
  category?: string;
  excerpt?: string;
}) {
  return apiFetch<{ field: string; value: any }>('/api/v1/admin/journal-ai/regenerate-field', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function adminListJournalVersions(postId: string) {
  return apiFetch<{ versions: Array<{ id: number; note: string; createdAt: string; snapshot: JournalPost }> }>(
    `/api/v1/admin/posts/${encodeURIComponent(postId)}/versions`
  );
}

export async function adminRestoreJournalVersion(postId: string, versionId: number) {
  return apiFetch<{ post: JournalPost }>(
    `/api/v1/admin/posts/${encodeURIComponent(postId)}/versions/${versionId}/restore`,
    { method: 'POST' }
  );
}

export async function trackJournalEvent(slug: string, event: 'view' | 'read_complete' | 'ad_click') {
  return apiFetch<{ ok: boolean }>(`/api/v1/blog/${encodeURIComponent(slug)}/event`, {
    method: 'POST',
    body: JSON.stringify({ event }),
  }).catch(() => ({ ok: false }));
}

export interface InboxMessageSummary {
  uid: number;
  fromName: string;
  fromEmail: string;
  replyToName?: string;
  replyToEmail?: string;
  subject: string;
  date: string;
  messageId?: string;
  seen: boolean;
}

export interface InboxMessageDetail extends InboxMessageSummary {
  body: string;
}

export async function adminFetchInbox(limit = 25) {
  return apiFetch<{
    configured: boolean;
    mailbox?: string;
    total?: number;
    messages: InboxMessageSummary[];
    error?: string;
  }>(`/api/v1/admin/inbox?limit=${limit}`);
}

export async function adminFetchInboxMessage(uid: number) {
  return apiFetch<{ message: InboxMessageDetail }>(`/api/v1/admin/inbox/${uid}`);
}

export async function adminSendSupportEmail(payload: {
  to: string;
  cc?: string;
  subject: string;
  body: string;
  inReplyTo?: string;
  attachments?: File[];
}) {
  if (payload.attachments && payload.attachments.length > 0) {
    const fd = new FormData();
    fd.append('to', payload.to);
    if (payload.cc) fd.append('cc', payload.cc);
    fd.append('subject', payload.subject);
    fd.append('body', payload.body);
    if (payload.inReplyTo) fd.append('inReplyTo', payload.inReplyTo);
    payload.attachments.forEach((file) => fd.append('attachments[]', file));
    return apiFetch<{ ok: boolean; message: string }>('/api/v1/admin/inbox/send', {
      method: 'POST',
      body: fd,
    });
  }
  return apiFetch<{ ok: boolean; message: string }>('/api/v1/admin/inbox/send', {
    method: 'POST',
    body: JSON.stringify({
      to: payload.to,
      cc: payload.cc || undefined,
      subject: payload.subject,
      body: payload.body,
      inReplyTo: payload.inReplyTo || undefined,
    }),
  });
}

export async function adminFetchPaymentMode() {
  return apiFetch<{ mode: 'test' | 'live'; testConfigured: boolean; liveConfigured: boolean }>(
    '/api/v1/admin/payment-mode'
  );
}

export async function adminSwitchPaymentMode(mode: 'test' | 'live') {
  return apiFetch<{
    ok: boolean;
    mode: 'test' | 'live';
    testConfigured: boolean;
    liveConfigured: boolean;
    message: string;
  }>('/api/v1/admin/payment-mode', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export interface SeoPerformanceSummary {
  tableReady: boolean;
  days: number;
  totalViews: number;
  todayViews: number;
  productViews: number;
  avgLcpMs: number | null;
  devices: { mobile: number; tablet: number; desktop: number };
  dailyTrend: Array<{ date: string; views: number }>;
  topProducts: Array<{
    slug: string;
    title: string;
    views: number;
    seoScore: number;
    galleryCount: number;
    missing: string[];
  }>;
  topPosts?: Array<{
    slug: string;
    title: string;
    views: number;
    seoScore: number;
    missing: string[];
  }>;
  topReferrers: Array<{ source: string; views: number }>;
  seoAudit: {
    totalProducts: number;
    withMetaTitle: number;
    withMetaDesc: number;
    withCoverImage: number;
    withGallery: number;
    withAltText: number;
    totalPosts: number;
  };
}

export function recordPageViewHit(payload: {
  path: string;
  pageType: 'home' | 'product' | 'journal' | 'shop' | 'other';
  slug?: string | null;
  lcpMs?: number | null;
}) {
  if (typeof window === 'undefined') return;
  const w = window.innerWidth;
  const device: 'mobile' | 'tablet' | 'desktop' = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
  void apiFetch('/api/v1/metrics/hit', {
    method: 'POST',
    body: JSON.stringify({
      path: payload.path,
      pageType: payload.pageType,
      slug: payload.slug || undefined,
      referrer: document.referrer || undefined,
      device,
      lcpMs: payload.lcpMs || undefined,
    }),
  }).catch(() => {});
}

export async function adminFetchSeoPerformance(days = 30) {
  return apiFetch<SeoPerformanceSummary>(`/api/v1/admin/metrics/seo-performance?days=${days}`);
}

export async function adminRegenerateSitemap() {
  return apiFetch<{
    ok: boolean;
    xml: string;
    productCount: number;
    postCount: number;
    updatedAt: string;
  }>('/api/v1/admin/sitemap/regenerate', {
    method: 'POST',
  });
}
