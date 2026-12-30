/**
 * Multi-currency display helper for USA (USD), Canada (CAD), Germany/EU (EUR), and India (INR).
 * - Strictly manual selection stored in localStorage (no IP auto-redirect).
 * - Razorpay checkout processes in INR unless multi-currency is enabled on your Razorpay account.
 */

export type StoreCurrency = 'INR' | 'USD' | 'CAD' | 'EUR';

const STORAGE_KEY = 'vishu_store_currency';

// Reference rates relative to 1 INR — update in one place whenever needed.
const INR_TO_RATE: Record<StoreCurrency, { rate: number; locale: string; symbol: string; label: string }> = {
  INR: { rate: 1, locale: 'en-IN', symbol: '₹', label: 'INR (₹)' },
  USD: { rate: 0.012, locale: 'en-US', symbol: '$', label: 'USD ($)' },
  CAD: { rate: 0.016, locale: 'en-CA', symbol: 'CA$', label: 'CAD (CA$)' },
  EUR: { rate: 0.011, locale: 'de-DE', symbol: '€', label: 'EUR (€)' },
};

export function getSelectedCurrency(): StoreCurrency {
  if (typeof window === 'undefined') return 'INR';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) as StoreCurrency | null;
    if (raw && raw in INR_TO_RATE) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'INR';
}

export function setSelectedCurrency(currency: StoreCurrency): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, currency);
  } catch {
    // Ignore storage errors
  }
}

export function formatCurrencyPrice(amountInr: number, currency: StoreCurrency = getSelectedCurrency()): string {
  const cfg = INR_TO_RATE[currency] || INR_TO_RATE.INR;
  const converted = currency === 'INR' ? amountInr : Math.max(0, amountInr * cfg.rate);
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'INR' ? 0 : 2,
  }).format(converted);
}

export const CURRENCY_OPTIONS: Array<{ code: StoreCurrency; label: string }> = (
  Object.keys(INR_TO_RATE) as StoreCurrency[]
).map((code) => ({ code, label: INR_TO_RATE[code].label }));
