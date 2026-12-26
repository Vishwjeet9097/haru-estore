const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

/**
 * In Vite dev mode, keep API/Sanctum/storage requests relative so Vite's proxy forwards
 * them to VITE_API_BASE_URL without cross-origin CORS/cookie failures (unless
 * VITE_API_DIRECT=true is set). In production builds, use VITE_API_BASE_URL directly
 * (or '' when frontend and backend share an origin).
 */
export const API_BASE_URL =
  import.meta.env.DEV && import.meta.env.VITE_API_DIRECT !== 'true' ? '' : RAW_BASE;

export function resolveBackendUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return pathOrUrl;
  if (/^(?:https?:|data:|blob:)/i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

export function normalizePreviewPath(url: string): string {
  return url.startsWith('/api/previews/')
    ? `/api/v1/previews/${url.slice('/api/previews/'.length)}`
    : url;
}

export function resolveMediaUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  const normalized = normalizePreviewPath(url);
  if (/^\/(?:api|storage|uploads)\//.test(normalized)) {
    return resolveBackendUrl(normalized);
  }
  return normalized;
}
