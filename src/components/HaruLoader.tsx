import { useDelayedVisible, VishuSunMascot } from './Skeletons';
import { CuteSticker, CuteStickerKind } from './CuteStickers';

interface HaruLoaderProps {
  /** Whether the underlying async load or render is currently in progress */
  active: boolean;
  /** Delay (ms) before showing so fast loads (<200ms) never flash a loader */
  delayMs?: number;
  /** Short warm message shown beneath the mascot (hidden when minimal=true) */
  message?: string;
  /** Optional subtitle (hidden when minimal=true) */
  submessage?: string;
  /** Sticker mascot override (defaults to the Vishu sun mascot for full-page loading) */
  sticker?: CuteStickerKind | 'sun';
  /** Full-screen frosted overlay (default) or compact inline block */
  variant?: 'overlay' | 'inline';
  /** Compact spinner-only mode with no text (ideal for storefront) */
  minimal?: boolean;
}

/**
 * Smart, anti-flash, Vishu-themed loader shared across Storefront & Admin.
 * Uses the Vishu sun mascot only on full-page loading and respects reduced motion.
 */
export function HaruLoader({
  active,
  delayMs = 200,
  message = 'Opening your dashboard…',
  submessage = 'Vishu eStore',
  sticker = 'sun',
  variant = 'overlay',
  minimal = false,
}: HaruLoaderProps) {
  const visible = useDelayedVisible(active, delayMs);

  if (!visible) return null;

  const mascot =
    sticker === 'sun' ? (
      <VishuSunMascot size={minimal ? 32 : 54} />
    ) : (
      <CuteSticker kind={sticker} size={minimal ? 30 : 54} />
    );

  if (minimal) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className="fixed inset-0 z-[130] pointer-events-none flex items-center justify-center bg-cream/25 backdrop-blur-[1px] animate-fade-soft"
      >
        <div className="relative flex items-center justify-center w-16 h-16 rounded-full bg-card/95 border border-line/80 shadow-[0_14px_36px_rgba(61,48,40,0.12)]">
          <div
            className="absolute inset-1 rounded-full border-[3px] border-blush border-t-terracotta border-r-rose animate-spin motion-reduce:animate-none"
            style={{ animationDuration: '900ms' }}
            aria-hidden="true"
          />
          {mascot}
        </div>
      </div>
    );
  }

  const content = (
    <div className="flex flex-col items-center text-center gap-4 px-6 py-7">
      <div className="relative flex items-center justify-center">
        <div
          className="absolute w-24 h-24 rounded-full bg-blush/60 animate-ping motion-reduce:animate-none"
          style={{ animationDuration: '2.4s' }}
          aria-hidden="true"
        />
        <div className="relative w-20 h-20 rounded-full bg-card border border-line/80 shadow-[0_12px_32px_rgba(61,48,40,0.12)] flex items-center justify-center">
          {mascot}
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-script text-2xl text-rose leading-none">{submessage}</p>
        <p className="font-display text-lg font-semibold text-ink">{message}</p>
      </div>

      <div className="w-48 h-1.5 rounded-full bg-line/70 overflow-hidden relative" aria-hidden="true">
        <div className="absolute inset-0 rounded-full vishu-skeleton" />
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-live="polite"
        aria-label={message}
        className="w-full rounded-[24px] bg-card/80 border border-line shadow-[var(--shadow-soft)] flex items-center justify-center min-h-[220px] animate-fade-soft"
      >
        {content}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={message}
      className="fixed inset-0 z-[130] bg-cream/85 backdrop-blur-sm flex items-center justify-center animate-fade-soft"
    >
      <div className="rounded-[32px] bg-[#FFFBF7]/95 border border-line/80 shadow-[0_24px_60px_rgba(61,48,40,0.14)] px-8 py-4">
        {content}
      </div>
    </div>
  );
}
