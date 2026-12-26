import type { CuteStickerKind } from '../components/CuteStickers';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastOptions {
  tone?: ToastTone;
  sticker?: CuteStickerKind;
  title?: string;
  durationMs?: number;
}

export interface ToastPayload {
  id: number;
  message: string;
  title: string;
  tone: ToastTone;
  sticker: CuteStickerKind;
  softTone: 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4';
  durationMs: number;
}

type ToastListener = (toast: ToastPayload | null) => void;

const listeners = new Set<ToastListener>();
let nextToastId = 1;

function inferToastMeta(message: string, options?: ToastOptions): Omit<ToastPayload, 'id' | 'message'> {
  const lower = message.toLowerCase();

  const looksLikeError =
    options?.tone === 'error' ||
    (!options?.tone &&
      /(failed|could not|blocked|invalid|unable|expired|limit reached|missing|error|unavailable|rejected|denied)/i.test(
        lower
      ));

  const looksLikeWarning =
    options?.tone === 'warning' ||
    (!options?.tone &&
      !looksLikeError &&
      /(warning|skipped|already exists|confirm|cannot |must be|please |before publishing|before saving|contrast|enter both)/i.test(
        lower
      ));

  const tone: ToastTone =
    options?.tone || (looksLikeError ? 'error' : looksLikeWarning ? 'warning' : 'success');
  const durationMs = options?.durationMs ?? (tone === 'error' || tone === 'warning' ? 4200 : 3200);

  let sticker: CuteStickerKind = options?.sticker || 'bear';
  let title = options?.title || '';
  let softTone: ToastPayload['softTone'] = 'soft-1';

  if (tone === 'error') {
    if (!options?.sticker) sticker = 'fox';
    if (!title) title = 'Something went wrong';
    softTone = 'soft-1';
  } else if (tone === 'warning') {
    if (!options?.sticker) sticker = 'fox';
    if (!title) title = 'Check this';
    softTone = 'soft-3';
  } else if (/order|paid|checkout|confirmed|coupon|discount/i.test(lower)) {
    if (!options?.sticker) sticker = 'butterfly';
    if (!title) title = /coupon|discount/i.test(lower) ? 'Coupon applied' : 'Order confirmed';
    softTone = 'soft-3';
  } else if (/welcome|signed in|signed out|admin|password|account|deletion/i.test(lower)) {
    if (!options?.sticker) sticker = /signed out/i.test(lower) ? 'cat' : 'bear';
    if (!title) title = /signed out/i.test(lower) ? 'See you soon' : /password/i.test(lower) ? 'Security updated' : 'Welcome';
    softTone = 'soft-1';
  } else if (/cart|bag|wishlist/i.test(lower)) {
    if (!options?.sticker) sticker = /wishlist/i.test(lower) ? 'dog' : 'cat';
    if (!title) title = /removed/i.test(lower) ? 'Updated' : /wishlist/i.test(lower) ? 'Saved to wishlist' : 'In your bag';
    softTone = 'soft-3';
  } else if (/download|sampler|unlocked|preparing|pdf|upload|banner|cover|gallery/i.test(lower)) {
    if (!options?.sticker) sticker = 'panda';
    if (!title) title = /upload|saved/i.test(lower) ? 'Saved on server' : 'Ready for you';
    softTone = 'soft-2';
  } else if (/copied|share|link|note/i.test(lower)) {
    if (!options?.sticker) sticker = 'dog';
    if (!title) title = /note/i.test(lower) ? 'Note saved' : 'Copied';
    softTone = 'soft-4';
  } else if (/subscribed|review|ticket|setting|theme|seo|product|duplicated|redirect|customer|lead/i.test(lower)) {
    if (!options?.sticker) sticker = /subscribed|ticket/i.test(lower) ? 'fox' : 'butterfly';
    if (!title) title = /subscribed/i.test(lower) ? 'Subscribed' : 'Saved';
    softTone = 'soft-2';
  } else {
    if (!title) title = tone === 'info' ? 'Notice' : 'Done';
    softTone = 'soft-1';
  }

  return { tone, sticker, title, softTone, durationMs };
}

export function showAppToast(message: string, options?: ToastOptions): void {
  const meta = inferToastMeta(message, options);
  const payload: ToastPayload = {
    id: nextToastId++,
    message,
    ...meta,
  };
  listeners.forEach((fn) => fn(payload));
}

export function dismissAppToast(): void {
  listeners.forEach((fn) => fn(null));
}

export function subscribeToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
