const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

/**
 * Backend origin prepended to API, Sanctum, and storage requests in both dev and
 * production builds when VITE_API_BASE_URL is set. Leave VITE_API_BASE_URL empty
 * to use relative same-origin paths.
 */
export const API_BASE_URL = RAW_BASE;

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
