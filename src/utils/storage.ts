import { AppState, Product } from '../types';
import { INITIAL_STATE } from '../data/seed';
import { normalizePreviewPath } from './apiBase';

const STORAGE_KEY = 'haru_store_state_v3';

function migrateProductUrls(product: Product): Product {
  return {
    ...product,
    imageUrl: product.imageUrl ? normalizePreviewPath(product.imageUrl) : product.imageUrl,
    squareThumbUrl: product.squareThumbUrl ? normalizePreviewPath(product.squareThumbUrl) : product.squareThumbUrl,
    bannerUrl: product.bannerUrl ? normalizePreviewPath(product.bannerUrl) : product.bannerUrl,
    portraitBannerUrl: product.portraitBannerUrl ? normalizePreviewPath(product.portraitBannerUrl) : product.portraitBannerUrl,
    socialPosterUrl: product.socialPosterUrl ? normalizePreviewPath(product.socialPosterUrl) : product.socialPosterUrl,
    galleryUrls: Array.isArray(product.galleryUrls) ? product.galleryUrls.map(normalizePreviewPath) : product.galleryUrls,
    previewPages: Array.isArray(product.previewPages)
      ? product.previewPages.map((pg) => ({
          ...pg,
          imageUrl: pg.imageUrl ? normalizePreviewPath(pg.imageUrl) : pg.imageUrl,
        }))
      : product.previewPages,
  };
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const products = Array.isArray(parsed.products)
      ? parsed.products.map(migrateProductUrls)
      : INITIAL_STATE.products;
    return {
      ...INITIAL_STATE,
      ...parsed,
      products,
      settings: {
        ...INITIAL_STATE.settings,
        ...(parsed.settings || {}),
        theme: {
          ...INITIAL_STATE.settings.theme,
          ...(parsed.settings?.theme || {}),
        },
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function resetAppState(): AppState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return INITIAL_STATE;
}

export function formatINR(amount: number): string {
  if (amount === 0) return 'Free';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}
