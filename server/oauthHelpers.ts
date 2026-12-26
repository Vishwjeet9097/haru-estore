import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_COOKIE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_OAUTH_SESSIONS = 5000;

export interface PendingOAuthState {
  nonceHash: string;
  codeVerifier: string;
  ageConfirmed18Plus: boolean;
  expiresAt: number;
}

export interface OAuthSessionBinding {
  appToken: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __haruOAuthPendingStates?: Map<string, PendingOAuthState>;
  __haruOAuthSessions?: Map<string, OAuthSessionBinding>;
};

const pendingStates = (globalStore.__haruOAuthPendingStates ??= new Map());
const oauthSessions = (globalStore.__haruOAuthSessions ??= new Map());

export const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';
export const OAUTH_SESSION_COOKIE_NAME = 'haru_oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getGoogleRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function sha256Base64Url(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('base64url');
}

export function createOAuthState(ageConfirmed18Plus: boolean): {
  state: string;
  nonce: string;
  codeVerifier: string;
  codeChallenge: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = sha256Base64Url(codeVerifier);

  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    ageConfirmed18Plus,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeVerifier, codeChallenge };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): PendingOAuthState | null {
  if (!incomingState || !cookieNonce) return null;
  const entry = pendingStates.get(incomingState);
  if (!entry) return null;
  pendingStates.delete(incomingState); // Single-use CSRF protection
  if (entry.expiresAt <= Date.now()) return null;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, actualBuf)) return null;
  return entry;
}

export function saveOAuthSessionBinding(sessionId: string, appToken: string): void {
  const now = Date.now();
  for (const [key, entry] of oauthSessions.entries()) {
    if (entry.expiresAt <= now) oauthSessions.delete(key);
  }
  while (oauthSessions.size >= MAX_OAUTH_SESSIONS) {
    const oldestKey = oauthSessions.keys().next().value;
    if (!oldestKey) break;
    oauthSessions.delete(oldestKey);
  }
  oauthSessions.set(sessionId, { appToken, expiresAt: now + SESSION_COOKIE_TTL_MS });
}

export function getOAuthSessionToken(sessionId: string | undefined): string | null {
  if (!sessionId) return null;
  const entry = oauthSessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    oauthSessions.delete(sessionId);
    return null;
  }
  return entry.appToken;
}

export function deleteOAuthSessionBinding(sessionId: string | undefined): void {
  if (sessionId) oauthSessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Sign-in complete. This window will close automatically.'
    : 'Sign-in could not be completed. You can close this window and try again.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Google Sign-In · Haru eStore</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #FAF5F1; color: #3D3028; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
      p { max-width: 340px; font-size: 14px; line-height: 1.5; }
    </style>
  </head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/#/account';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
