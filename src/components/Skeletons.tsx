import { ReactNode, useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { CuteSticker, CuteStickerKind } from './CuteStickers';

/**
 * Delays showing a skeleton/loader until `active` stays true past `delayMs` (default 200ms),
 * preventing jarring flashes on fast connections or cached loads.
 */
export function useDelayedVisible(active: boolean, delayMs = 200): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);

  return visible;
}

/**
 * Small Vishu sun mascot (used ONLY on full-page loading states).
 * Pure inline SVG matching the brand mark, respecting theme colors & reduced motion.
 */
export function VishuSunMascot({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Rays */}
      <g stroke="var(--theme-primary)" strokeWidth="3.2" strokeLinecap="round">
        <line x1="32" y1="7" x2="32" y2="12" />
        <line x1="16" y1="14" x2="20" y2="18" />
        <line x1="48" y1="14" x2="44" y2="18" />
        <line x1="9" y1="29" x2="14" y2="29" />
        <line x1="55" y1="29" x2="50" y2="29" />
      </g>
      {/* Sun dome */}
      <path
        d="M17 34C17 24.6112 23.7157 17 32 17C40.2843 17 47 24.6112 47 34V37H17V34Z"
        fill="var(--theme-soft-3)"
        stroke="var(--theme-primary)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Happy eyes */}
      <path
        d="M25.5 29C26.3 27.3 28.2 27.3 29 29"
        stroke="var(--theme-text)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M35 29C35.8 27.3 37.7 27.3 38.5 29"
        stroke="var(--theme-text)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Smile */}
      <path
        d="M29.5 32.5C30.8 34.1 33.2 34.1 34.5 32.5"
        stroke="var(--theme-text)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Rosy cheeks */}
      <circle cx="22.8" cy="31.5" r="2.1" fill="var(--theme-accent)" opacity="0.7" />
      <circle cx="41.2" cy="31.5" r="2.1" fill="var(--theme-accent)" opacity="0.7" />
      {/* Mini calendar base */}
      <rect
        x="14"
        y="35"
        width="36"
        height="21"
        rx="6"
        fill="var(--theme-surface)"
        stroke="var(--theme-primary)"
        strokeWidth="3"
      />
      <path
        d="M14 41C14 37.6863 16.6863 35 20 35H44C47.3137 35 50 37.6863 50 41V42H14V41Z"
        fill="var(--theme-primary)"
      />
      {/* Cute calendar dots */}
      <rect x="20" y="46" width="5" height="4" rx="1.2" fill="var(--theme-soft-1)" />
      <rect x="29.5" y="46" width="5" height="4" rx="1.2" fill="var(--theme-soft-1)" />
      <rect x="39" y="46" width="5" height="4" rx="1.2" fill="var(--theme-soft-1)" />
      {/* Little paws */}
      <circle cx="20.5" cy="35" r="3" fill="var(--theme-soft-3)" stroke="var(--theme-primary)" strokeWidth="2.2" />
      <circle cx="43.5" cy="35" r="3" fill="var(--theme-soft-3)" stroke="var(--theme-primary)" strokeWidth="2.2" />
    </svg>
  );
}

/**
 * Decorative shimmer block (always hidden from screen readers).
 */
export function SkeletonBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`vishu-skeleton ${className}`} />;
}

/**
 * Multi-line decorative skeleton text block.
 */
export function SkeletonText({
  lines = 3,
  className = '',
  lineClassName = 'h-3.5 rounded-full',
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  const widths = ['w-full', 'w-11/12', 'w-4/5', 'w-3/4', 'w-2/3'];
  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <SkeletonBlock
          key={idx}
          className={`${lineClassName} ${idx === lines - 1 && lines > 1 ? 'w-3/5' : widths[idx % widths.length]}`}
        />
      ))}
    </div>
  );
}

/**
 * Accessible wrapper for any skeleton group (`aria-busy="true"`, screen-reader "Loading" label).
 */
export function SkeletonFrame({
  label = 'Loading',
  className = '',
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/**
 * Reusable image wrapper that renders a cute pastel sticker skeleton while loading
 * or whenever the image URL is missing/broken — keeping exact layout dimensions & zero CLS.
 */
export function SkeletonImage({
  src,
  alt,
  className = '',
  wrapperClassName = 'relative w-full h-full flex items-center justify-center',
  loading = 'lazy',
  draggable = false,
  referrerPolicy = 'no-referrer',
  sticker = 'sparkle',
  stickerSize = 36,
}: {
  src?: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  loading?: 'lazy' | 'eager';
  draggable?: boolean;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  sticker?: CuteStickerKind;
  stickerSize?: number;
}) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [src]);

  const showSkeleton = !src || errored || !loaded;

  return (
    <div className={wrapperClassName}>
      {src && !errored && (
        <img
          src={src}
          alt={alt}
          loading={loading}
          draggable={draggable}
          referrerPolicy={referrerPolicy}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={`${className} transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
      {showSkeleton && (
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-[inherit] vishu-skeleton flex flex-col items-center justify-center gap-1.5"
        >
          <CuteSticker kind={sticker} size={stickerSize} className="opacity-75" />
          <div className="w-12 h-2 rounded-full bg-white/70" />
        </div>
      )}
    </div>
  );
}

/**
 * Reusable inline button spinner that keeps layout steady.
 */
export function ButtonSpinner({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return <Loader2 aria-hidden="true" className={`animate-spin shrink-0 ${className}`} />;
}

/**
 * Standard error state with a cute Retry action so loading never gets stuck.
 */
export function SectionErrorState({
  message = 'Something went wrong while loading this section.',
  onRetry,
  className = '',
}: {
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const friendly =
    /NetworkError when attempting to fetch resource|Failed to fetch|Load failed/i.test(message)
      ? "We couldn't reach Vishu eStore right now. Please check your internet connection and tap Retry."
      : message;

  return (
    <div
      role="alert"
      className={`rounded-[24px] bg-soft-1/45 border border-dashed border-primary/35 p-7 text-center space-y-3 shadow-[var(--shadow-soft)] ${className}`}
    >
      <div className="flex justify-center">
        <CuteSticker kind="bear" size={50} />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <p className="font-display text-lg font-semibold text-text">Oops, a tiny connection hiccup</p>
        <p className="text-xs sm:text-sm text-muted leading-relaxed">{friendly}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark transition-colors cursor-pointer shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          Try again
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Storefront Skeleton Presets (matched to real dimensions & border radii)    */
/* -------------------------------------------------------------------------- */

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-surface rounded-[16px] border border-border-token shadow-[var(--shadow-soft)] overflow-hidden flex flex-col h-full"
    >
      <div className="relative aspect-[7/8] w-full p-3 bg-soft-4/50">
        <SkeletonBlock className="w-full h-full rounded-[10px]" />
      </div>
      <div className="px-3 py-2.5 flex flex-col gap-2 border-t border-border-token/70 flex-1">
        <SkeletonBlock className="h-3.5 w-4/5 rounded-full" />
        <div className="mt-auto flex items-center justify-between gap-2 pt-0.5">
          <SkeletonBlock className="h-3.5 w-16 rounded-full" />
          <SkeletonBlock className="w-7 h-7 rounded-full shrink-0" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({
  count = 8,
  className = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5',
  label = 'Loading products',
}: {
  count?: number;
  className?: string;
  label?: string;
}) {
  return (
    <SkeletonFrame label={label} className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </SkeletonFrame>
  );
}

export function HomeHeroSkeleton() {
  return (
    <SkeletonFrame label="Loading featured collection" className="w-full py-10 sm:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-5">
          <SkeletonBlock className="h-6 w-36 rounded-full" />
          <div className="space-y-3">
            <SkeletonBlock className="h-10 sm:h-12 w-11/12 rounded-2xl" />
            <SkeletonBlock className="h-10 sm:h-12 w-4/5 rounded-2xl" />
            <SkeletonBlock className="h-10 sm:h-12 w-2/3 rounded-2xl" />
          </div>
          <SkeletonText lines={2} />
          <div className="flex flex-wrap gap-3 pt-2">
            <SkeletonBlock className="h-12 w-48 rounded-full" />
            <SkeletonBlock className="h-12 w-40 rounded-full" />
          </div>
        </div>
        <div className="lg:col-span-6">
          <div className="grid grid-cols-3 gap-3 sm:gap-4 items-end">
            <SkeletonBlock className="aspect-[7/9] rounded-[20px]" />
            <SkeletonBlock className="aspect-[7/9] rounded-[20px] -translate-y-4" />
            <SkeletonBlock className="aspect-[7/9] rounded-[20px]" />
          </div>
        </div>
      </div>
    </SkeletonFrame>
  );
}

export function ProductDetailSkeleton() {
  return (
    <SkeletonFrame label="Loading product details" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <SkeletonBlock className="h-4 w-56 rounded-full" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-6 space-y-3">
          <SkeletonBlock className="aspect-[7/8] w-full rounded-[24px]" />
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBlock key={i} className="aspect-square rounded-[14px]" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-6 space-y-5">
          <SkeletonBlock className="h-6 w-28 rounded-full" />
          <SkeletonBlock className="h-9 w-11/12 rounded-xl" />
          <SkeletonBlock className="h-5 w-2/3 rounded-full" />
          <SkeletonBlock className="h-10 w-36 rounded-xl" />
          <SkeletonText lines={4} />
          <div className="flex flex-wrap gap-3 pt-2">
            <SkeletonBlock className="h-12 flex-1 min-w-[160px] rounded-full" />
            <SkeletonBlock className="h-12 w-32 rounded-full" />
          </div>
          <SkeletonBlock className="h-28 w-full rounded-[20px]" />
        </div>
      </div>
    </SkeletonFrame>
  );
}

export function ArticleCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-surface rounded-[24px] border border-border-token shadow-[var(--shadow-soft)] overflow-hidden flex flex-col h-full"
    >
      <SkeletonBlock className="aspect-[16/10] w-full" />
      <div className="p-5 space-y-3 flex-1 flex flex-col">
        <div className="flex items-center gap-2">
          <SkeletonBlock className="h-5 w-20 rounded-full" />
          <SkeletonBlock className="h-4 w-16 rounded-full" />
        </div>
        <SkeletonBlock className="h-6 w-11/12 rounded-lg" />
        <SkeletonText lines={2} />
        <SkeletonBlock className="h-4 w-24 rounded-full mt-auto" />
      </div>
    </div>
  );
}

export function ProductAdSkeleton({ variant = 'inline' }: { variant?: 'sticky' | 'inline' | 'mobile-bar' }) {
  if (variant === 'mobile-bar') {
    return (
      <SkeletonFrame
        label="Loading featured product"
        className="fixed inset-x-3 bottom-3 z-40 lg:hidden rounded-2xl bg-card/95 border border-line p-3 flex items-center gap-3 shadow-[0_14px_40px_rgba(61,48,40,0.14)]"
      >
        <SkeletonBlock className="w-11 h-11 rounded-xl shrink-0" />
        <div className="flex-1 space-y-1.5 min-w-0">
          <SkeletonBlock className="h-2.5 w-20 rounded-full" />
          <SkeletonBlock className="h-3.5 w-3/4 rounded-full" />
        </div>
        <SkeletonBlock className="h-8 w-20 rounded-full shrink-0" />
      </SkeletonFrame>
    );
  }
  return (
    <SkeletonFrame
      label="Loading featured product"
      className={`rounded-[24px] bg-surface border border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)] ${
        variant === 'sticky' ? 'sticky top-24' : 'my-8'
      }`}
    >
      <div className="flex items-center justify-between">
        <SkeletonBlock className="h-5 w-28 rounded-full" />
        <SkeletonBlock className="h-7 w-7 rounded-full" />
      </div>
      <div className={`grid gap-4 ${variant === 'inline' ? 'sm:grid-cols-12 items-center' : 'grid-cols-1'}`}>
        <SkeletonBlock className={`${variant === 'inline' ? 'sm:col-span-4' : ''} aspect-[4/3] rounded-2xl`} />
        <div className={`${variant === 'inline' ? 'sm:col-span-8' : ''} space-y-3`}>
          <SkeletonBlock className="h-5 w-4/5 rounded-lg" />
          <SkeletonText lines={2} lineClassName="h-3 rounded-full" />
          <SkeletonBlock className="h-9 w-full rounded-full" />
        </div>
      </div>
    </SkeletonFrame>
  );
}

export function ArticlePageSkeleton() {
  return (
    <SkeletonFrame label="Loading article" className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-5">
          <SkeletonBlock className="h-5 w-28 rounded-full" />
          <SkeletonBlock className="h-10 w-11/12 rounded-2xl" />
          <SkeletonBlock className="h-4 w-56 rounded-full" />
          <SkeletonBlock className="aspect-[16/10] w-full rounded-[24px]" />
          <SkeletonText lines={6} />
          <SkeletonText lines={4} />
        </div>
        <div className="lg:col-span-4 space-y-5">
          <SkeletonBlock className="h-40 rounded-[24px]" />
          <ProductAdSkeleton variant="sticky" />
        </div>
      </div>
    </SkeletonFrame>
  );
}

export function SearchResultsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonFrame label="Loading search results" className="space-y-2.5 p-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 p-2 rounded-2xl bg-background/60">
          <SkeletonBlock className="w-12 h-12 rounded-xl shrink-0" />
          <div className="flex-1 space-y-1.5 min-w-0">
            <SkeletonBlock className="h-3.5 w-3/4 rounded-full" />
            <SkeletonBlock className="h-3 w-1/3 rounded-full" />
          </div>
          <SkeletonBlock className="h-7 w-16 rounded-full shrink-0" />
        </div>
      ))}
    </SkeletonFrame>
  );
}

export function CartDrawerSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <SkeletonFrame label="Loading cart items" className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 pb-4 border-b border-line/70 last:border-0">
          <SkeletonBlock className="w-20 h-20 rounded-2xl shrink-0" />
          <div className="flex-1 space-y-2 pt-1">
            <SkeletonBlock className="h-4 w-4/5 rounded-full" />
            <SkeletonBlock className="h-3 w-1/3 rounded-full" />
            <div className="flex justify-between pt-2">
              <SkeletonBlock className="h-3 w-24 rounded-full" />
              <SkeletonBlock className="h-4 w-14 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </SkeletonFrame>
  );
}

export function CheckoutSummarySkeleton() {
  return (
    <SkeletonFrame label="Loading checkout summary" className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
      <SkeletonBlock className="h-6 w-40 rounded-lg" />
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <SkeletonBlock className="w-14 h-14 rounded-xl shrink-0" />
            <div className="flex-1 space-y-1.5">
              <SkeletonBlock className="h-3.5 w-3/4 rounded-full" />
              <SkeletonBlock className="h-3 w-1/3 rounded-full" />
            </div>
            <SkeletonBlock className="h-4 w-12 rounded-full" />
          </div>
        ))}
      </div>
      <SkeletonBlock className="h-11 w-full rounded-xl" />
      <div className="space-y-2 pt-2 border-t border-line">
        <div className="flex justify-between">
          <SkeletonBlock className="h-3.5 w-20 rounded-full" />
          <SkeletonBlock className="h-3.5 w-16 rounded-full" />
        </div>
        <div className="flex justify-between">
          <SkeletonBlock className="h-5 w-16 rounded-full" />
          <SkeletonBlock className="h-5 w-20 rounded-full" />
        </div>
      </div>
      <SkeletonBlock className="h-12 w-full rounded-full" />
    </SkeletonFrame>
  );
}

export function LibrarySkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <SkeletonFrame label="Loading your library" className="space-y-4">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="rounded-[20px] bg-card border border-line p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
          <SkeletonBlock className="w-16 h-20 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2 w-full">
            <SkeletonBlock className="h-4 w-2/3 rounded-full" />
            <SkeletonBlock className="h-3 w-1/3 rounded-full" />
            <SkeletonBlock className="h-3 w-1/2 rounded-full" />
          </div>
          <SkeletonBlock className="h-10 w-32 rounded-full shrink-0" />
        </div>
      ))}
    </SkeletonFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Admin Skeleton Presets                                                     */
/* -------------------------------------------------------------------------- */

export function StatsSkeleton() {
  return (
    <SkeletonFrame label="Loading dashboard statistics" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-[24px] bg-card border border-line p-5 space-y-4 shadow-[var(--shadow-soft)]">
              <div className="flex items-center justify-between">
                <SkeletonBlock className="w-10 h-10 rounded-2xl" />
                <SkeletonBlock className="w-5 h-5 rounded-full" />
              </div>
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-24 rounded-full" />
                <SkeletonBlock className="h-8 w-28 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-[24px] bg-card border border-line p-6 space-y-4 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-5 w-40 rounded-lg" />
            <SkeletonBlock className="h-8 w-28 rounded-full" />
          </div>
          <SkeletonBlock className="h-56 w-full rounded-2xl" />
        </div>
      </div>
      <div className="lg:col-span-4 rounded-[24px] bg-card border border-line p-6 space-y-5 shadow-[var(--shadow-soft)] flex flex-col items-center">
        <div className="w-full space-y-2">
          <SkeletonBlock className="h-5 w-36 rounded-lg" />
          <SkeletonBlock className="h-3 w-48 rounded-full" />
        </div>
        <SkeletonBlock className="w-40 h-40 rounded-full" />
        <div className="w-full grid grid-cols-2 gap-3 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonBlock key={i} className="h-9 rounded-xl" />
          ))}
        </div>
      </div>
    </SkeletonFrame>
  );
}

export function AdminTableSkeleton({
  rows = 5,
  columns = 5,
  label = 'Loading table',
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  return (
    <SkeletonFrame label={label} className="rounded-[20px] bg-card border border-line overflow-hidden">
      <div className="px-4 py-3 border-b border-line bg-cream/50 grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, c) => (
          <SkeletonBlock key={c} className="h-3 w-20 rounded-full" />
        ))}
      </div>
      <div className="divide-y divide-line/70">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="px-4 py-3.5 grid gap-3 items-center"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, c) => (
              <div key={c} className="flex items-center gap-2.5 min-w-0">
                {c === 0 && <SkeletonBlock className="w-9 h-9 rounded-xl shrink-0" />}
                <SkeletonBlock className={`h-3.5 rounded-full ${c === 0 ? 'w-3/4' : c === columns - 1 ? 'w-16 ml-auto' : 'w-2/3'}`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </SkeletonFrame>
  );
}

export function AdminCardListSkeleton({
  cards = 3,
  label = 'Loading reports',
}: {
  cards?: number;
  label?: string;
}) {
  return (
    <SkeletonFrame label={label} className="space-y-3">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="rounded-2xl bg-card border border-line p-4 flex items-center justify-between gap-4">
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="h-4 w-2/5 rounded-full" />
            <SkeletonBlock className="h-3 w-3/5 rounded-full" />
          </div>
          <SkeletonBlock className="h-8 w-20 rounded-full shrink-0" />
        </div>
      ))}
    </SkeletonFrame>
  );
}

export function AdminFormSkeleton({
  fields = 3,
  label = 'Loading form',
}: {
  fields?: number;
  label?: string;
}) {
  return (
    <SkeletonFrame label={label} className="space-y-3.5 py-2">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-1.5">
          <SkeletonBlock className="h-3 w-24 rounded-full" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
        </div>
      ))}
      <SkeletonBlock className="h-11 w-full rounded-full mt-2" />
    </SkeletonFrame>
  );
}
