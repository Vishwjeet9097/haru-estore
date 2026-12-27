import { useEffect, useState } from 'react';
import { CuteSticker, CuteStickerKind } from './CuteStickers';

interface HaruLoaderProps {
  /** Whether the underlying async load or render is currently in progress */
  active: boolean;
  /** Delay (ms) before showing so fast loads (<220ms) never flash a loader */
  delayMs?: number;
  /** Short warm message shown beneath the spinner (hidden when minimal=true) */
  message?: string;
  /** Optional subtitle (hidden when minimal=true) */
  submessage?: string;
  /** Sticker mascot to display */
  sticker?: CuteStickerKind;
  /** Full-screen frosted overlay (default) or compact inline block */
  variant?: 'overlay' | 'inline';
  /** Compact spinner-only mode with no text (ideal for storefront) */
  minimal?: boolean;
}

/**
 * Smart, anti-flash, Haru-themed loader shared across Storefront & Admin.
 * Only fades in if loading exceeds `delayMs` so fast navigations feel instant.
 */
export function HaruLoader({
  active,
  delayMs = 220,
  message = 'Opening your dashboard…',
  submessage = 'Vishu eStore',
  sticker = 'bear',
  variant = 'overlay',
  minimal = false,
}: HaruLoaderProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  if (!visible) return null;

  if (minimal) {
    return (
      <div
        role="status"
        aria-label="Loading"
        className="fixed inset-0 z-[130] pointer-events-none flex items-center justify-center bg-cream/35 backdrop-blur-[1.5px] animate-fade-soft"
      >
        <div className="relative flex items-center justify-center w-16 h-16 rounded-full bg-card/90 border border-line/80 shadow-[0_14px_36px_rgba(61,48,40,0.12)]">
          <div
            className="absolute inset-1 rounded-full border-[3px] border-blush border-t-terracotta border-r-rose animate-spin"
            style={{ animationDuration: '900ms' }}
            aria-hidden="true"
          />
          <CuteSticker kind={sticker} size={30} />
        </div>
      </div>
    );
  }

  const content = (
    <div className="flex flex-col items-center text-center gap-4 px-6 py-7">
      <div className="relative flex items-center justify-center">
        {/* Soft pastel pulsing halo */}
        <div
          className="absolute w-24 h-24 rounded-full bg-blush/70 animate-ping"
          style={{ animationDuration: '2.2s' }}
          aria-hidden="true"
        />
        <div className="relative w-20 h-20 rounded-full bg-card border border-line/80 shadow-[0_12px_32px_rgba(61,48,40,0.12)] flex items-center justify-center animate-bounce" style={{ animationDuration: '1.8s' }}>
          <CuteSticker kind={sticker} size={56} />
        </div>
        <div className="absolute -top-2 -right-3">
          <CuteSticker kind="butterfly" size={26} fluttering />
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-script text-2xl text-rose leading-none">{submessage}</p>
        <p className="font-display text-lg font-semibold text-ink">{message}</p>
      </div>

      {/* Smooth warm progress bar */}
      <div className="w-48 h-1.5 rounded-full bg-line/70 overflow-hidden relative">
        <div
          className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-blush via-terracotta to-rose animate-[haru-shimmer_1.4s_ease-in-out_infinite]"
        />
      </div>
    </div>
  );

  if (variant === 'inline') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full rounded-[24px] bg-card/80 border border-line shadow-[var(--shadow-soft)] flex items-center justify-center min-h-[220px] animate-fade-soft"
      >
        {content}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[130] bg-cream/85 backdrop-blur-sm flex items-center justify-center animate-fade-soft"
    >
      <div className="rounded-[32px] bg-[#FFFBF7]/95 border border-line/80 shadow-[0_24px_60px_rgba(61,48,40,0.14)] px-8 py-4">
        {content}
      </div>
    </div>
  );
}
