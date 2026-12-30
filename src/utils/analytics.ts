/**
 * Privacy-safe GA4 e-commerce analytics hook with EU Consent Mode defaults.
 * - Loads ZERO third-party scripts unless VITE_GA4_MEASUREMENT_ID is explicitly set.
 * - Defaults ad/analytics consent to 'denied' until a visitor accepts (safe for EU/Germany).
 */

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const MEASUREMENT_ID = (import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined)?.trim() || '';
let initialized = false;

export function initGa4WithConsentDefault(): void {
  if (typeof window === 'undefined' || !MEASUREMENT_ID || initialized) return;
  initialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };

  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  window.gtag('js', new Date());
  window.gtag('config', MEASUREMENT_ID, { anonymize_ip: true });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
  document.head.appendChild(script);
}

export function grantAnalyticsConsent(): void {
  if (typeof window === 'undefined' || !window.gtag) return;
  window.gtag('consent', 'update', { analytics_storage: 'granted' });
}

export function trackEcommerceEvent(
  event: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase',
  params: Record<string, unknown>
): void {
  if (typeof window === 'undefined' || !MEASUREMENT_ID || !window.gtag) return;
  window.gtag('event', event, params);
}
