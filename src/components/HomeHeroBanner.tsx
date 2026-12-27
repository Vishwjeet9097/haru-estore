import { TouchEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
import {
  HeroBannerSettings,
  HeroSlide,
  HeroStickerKey,
  Product,
  RouteView,
} from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { CuteSticker, WashiTapeStrip } from './CuteStickers';
import { useDelayedVisible } from './Skeletons';

interface HomeHeroBannerProps {
  banner?: HeroBannerSettings;
  products: Product[];
  heroTitle: string;
  heroSubtitle: string;
  tagline: string;
  loading?: boolean;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string }) => void;
}

interface DynamicPolaroidFrameProps {
  src: string;
  alt: string;
  eager?: boolean;
  highPriority?: boolean;
  catalogLoading?: boolean;
  tiltDeg: number;
  positionClass: string;
  maxWidthClass: string;
  maxHeightClass: string;
  stickerKind: 'bow' | 'sparkle';
  tapeTone: 'soft-1' | 'soft-3';
}

/**
 * Tilted white photo frame that adapts its width & height strictly to the image's natural ratio
 * within clean max bounds. Shows a cute pastel skeleton + washi tape + sticker when loading or missing.
 */
function DynamicPolaroidFrame({
  src,
  alt,
  eager = false,
  highPriority = false,
  catalogLoading = false,
  tiltDeg,
  positionClass,
  maxWidthClass,
  maxHeightClass,
  stickerKind,
  tapeTone,
}: DynamicPolaroidFrameProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setErrored(false);
  }, [src]);

  const showPlaceholder = catalogLoading || !src || errored || !loaded;

  return (
    <div
      className={`absolute ${positionClass} ${maxWidthClass} bg-white p-2.5 sm:p-3 rounded-[16px] border border-border-token/80 shadow-[0_20px_42px_-12px_rgba(61,48,40,0.2)] transition-transform duration-300 hover:scale-[1.03] motion-reduce:transition-none`}
      style={{ transform: `rotate(${tiltDeg}deg)` }}
    >
      {/* Cute washi tape accent holding the polaroid frame */}
      <WashiTapeStrip
        pattern={stickerKind === 'bow' ? 'striped' : 'dotted'}
        tone={tapeTone}
        className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 sm:w-20 rotate-[-2deg] z-20"
      />

      {/* Tiny corner sticker */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute -bottom-3 -right-3 z-20 drop-shadow-sm"
      >
        <CuteSticker kind={stickerKind} size={28} />
      </div>

      {/* Dynamic aspect-ratio image stage */}
      <div className="relative rounded-[10px] overflow-hidden bg-background/60 flex items-center justify-center">
        {src && !errored && (
          <img
            src={resolveMediaUrl(src)}
            alt={alt}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={highPriority ? 'high' : 'auto'}
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setErrored(true)}
            className={`block w-auto h-auto max-w-full ${maxHeightClass} rounded-[10px] transition-opacity duration-300 ${
              loaded && !catalogLoading ? 'opacity-100' : 'opacity-0 absolute inset-0 m-auto'
            }`}
          />
        )}

        {showPlaceholder && (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading featured image"
            className="w-[180px] sm:w-[220px] h-[220px] sm:h-[260px] rounded-[10px] vishu-skeleton flex flex-col items-center justify-center gap-2.5 p-4"
          >
            <span className="sr-only">Loading featured image</span>
            <CuteSticker kind={stickerKind === 'bow' ? 'bunny' : 'planner'} size={52} className="opacity-85" />
            <div aria-hidden="true" className="w-20 h-2.5 rounded-full bg-white/75" />
            <div aria-hidden="true" className="w-14 h-2 rounded-full bg-white/60" />
          </div>
        )}
      </div>
    </div>
  );
}

const STICKER_SLOTS: Array<{
  className: string;
  size: number;
  rot: string;
  mobileShow?: boolean;
}> = [
  { className: 'top-6 left-5 sm:top-8 sm:left-8', size: 46, rot: '-10deg', mobileShow: true },
  { className: 'bottom-10 left-8 hidden sm:block', size: 42, rot: '8deg' },
  { className: 'top-10 right-[44%] hidden md:block', size: 38, rot: '12deg' },
  { className: 'bottom-8 right-6 sm:right-10', size: 44, rot: '-8deg', mobileShow: true },
  { className: 'top-7 right-6 hidden sm:block', size: 36, rot: '14deg' },
  { className: 'bottom-16 left-[40%] hidden lg:block', size: 34, rot: '-12deg' },
];

function isSlideActiveNow(slide: HeroSlide): boolean {
  if (!slide.enabled || slide.status !== 'published') return false;
  const now = Date.now();
  if (slide.startAt) {
    const start = Date.parse(slide.startAt);
    if (!Number.isNaN(start) && now < start) return false;
  }
  if (slide.endAt) {
    const end = Date.parse(slide.endAt);
    if (!Number.isNaN(end) && now > end) return false;
  }
  return true;
}

function bgStyleForToken(token?: HeroSlide['backgroundToken']): string {
  switch (token) {
    case 'soft-1':
      return 'var(--theme-soft-1)';
    case 'soft-2':
      return 'var(--theme-soft-2)';
    case 'soft-3':
      return 'var(--theme-soft-3)';
    case 'soft-4':
      return 'var(--theme-soft-4)';
    case 'surface':
      return 'var(--theme-surface)';
    default:
      return 'var(--theme-background)';
  }
}

export function buildDefaultHeroSlide(
  banner: HeroBannerSettings | undefined,
  products: Product[],
  heroTitle: string,
  heroSubtitle: string,
  tagline: string
): HeroSlide {
  const published = products.filter((p) => p.active && p.publishStatus === 'published');
  const pinned = (banner?.productIds || [])
    .map((id) => published.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));
  const front = pinned[0] || published[0];
  const back = pinned[1] || published[1] || front;

  const combinedHeadline = [banner?.line1, banner?.line2Accent, banner?.line3]
    .filter(Boolean)
    .join(' ')
    .trim();

  return {
    id: 'default-slide-1',
    topic: 'collection',
    status: 'published',
    enabled: true,
    eyebrow: banner?.badgeText || tagline || 'Digital Stationery',
    headline: combinedHeadline || heroTitle || 'Little paper joys for calmer, lovelier days.',
    subtitle:
      banner?.subtitle ||
      heroSubtitle ||
      "Cute digital planners, 2027 calendars, kids' learning printables and e-books. Instant PDF download.",
    ctaLabel: banner?.ctaLabel || 'Shop 2027 Collection',
    ctaUrl: '/shop',
    linkedProductId: front?.id,
    frontImage: {
      url: front?.imageUrl || '',
      alt: front?.imageAlt || front?.title || 'Featured Vishu eStore printable',
    },
    backImage: {
      url: back?.imageUrl || '',
      alt: back?.imageAlt || back?.title || 'Vishu eStore collection preview',
    },
    backgroundToken: 'soft-1',
    textToken: 'text',
    stickerSet: ['flower', 'sparkle', 'bow', 'bunny', 'pencil', 'sticky-note'],
  };
}

export function HomeHeroBanner({
  banner,
  products,
  heroTitle,
  heroSubtitle,
  tagline,
  loading = false,
  onNavigate,
}: HomeHeroBannerProps) {
  const showDelayedLoading = useDelayedVisible(loading, 200);
  const slides = useMemo<HeroSlide[]>(() => {
    const configured = (banner?.slides || []).filter(isSlideActiveNow);
    if (configured.length > 0) return configured;
    return [buildDefaultHeroSlide(banner, products, heroTitle, heroSubtitle, tagline)];
  }, [banner, products, heroTitle, heroSubtitle, tagline]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [hiddenPaused, setHiddenPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = activeIndex % Math.max(1, slides.length);
  const slide = slides[safeIndex];
  const hasMultiple = slides.length > 1;

  // Resolve optional linked product (published only)
  const linkedProduct = slide?.linkedProductId
    ? products.find((p) => p.id === slide.linkedProductId && p.active && p.publishStatus === 'published')
    : undefined;

  const frontUrl = slide?.frontImage?.url || linkedProduct?.imageUrl || '';
  const frontAlt = slide?.frontImage?.alt || linkedProduct?.imageAlt || linkedProduct?.title || slide?.headline || 'Featured product';
  const backUrl = slide?.backImage?.url || '';
  const backAlt = slide?.backImage?.alt || slide?.headline || 'Collection preview';

  // Pause autoplay when tab is hidden
  useEffect(() => {
    const onVis = () => setHiddenPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // 6s autoplay
  useEffect(() => {
    if (!hasMultiple || paused || hoverPaused || hiddenPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [hasMultiple, paused, hoverPaused, hiddenPaused, slides.length]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current == null || !hasMultiple) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta > 0) goPrev();
      else goNext();
    }
  };

  const handleCta = () => {
    if (linkedProduct) {
      onNavigate('product', { productSlug: linkedProduct.slug });
      return;
    }
    const raw = (slide?.ctaUrl || '/shop').trim();
    if (/^https?:\/\//i.test(raw)) {
      window.open(raw, '_blank', 'noopener,noreferrer');
      return;
    }
    if (raw.startsWith('/product/')) {
      onNavigate('product', { productSlug: raw.replace('/product/', '') });
      return;
    }
    if (raw.startsWith('/journal')) {
      onNavigate('journal');
      return;
    }
    if (raw.startsWith('/kids-learning')) {
      onNavigate('kids-learning');
      return;
    }
    if (raw.startsWith('/freebies')) {
      onNavigate('freebies');
      return;
    }
    onNavigate('shop', { category: 'all' });
  };

  if (!slide) return null;

  const stickers: HeroStickerKey[] =
    slide.stickerSet && slide.stickerSet.length > 0
      ? slide.stickerSet
      : ['flower', 'sparkle', 'bow', 'bunny'];

  const textColor = slide.textToken === 'primary' ? 'var(--theme-primary)' : 'var(--theme-text)';

  return (
    <section
      aria-label="Featured collections"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={(e) => {
        if (!hasMultiple) return;
        if (e.key === 'ArrowLeft') goPrev();
        if (e.key === 'ArrowRight') goNext();
      }}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={() => setHoverPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="vishu-cursor-scope-banner relative w-full overflow-hidden border-b border-border-token focus-visible:outline-2 focus-visible:outline-primary"
      style={{
        background: `radial-gradient(circle at 75% 42%, var(--theme-surface) 0%, ${bgStyleForToken(slide.backgroundToken)} 78%)`,
      }}
    >
      {/* Scattered die-cut sticker decorations (never cover text/buttons) */}
      {stickers.slice(0, STICKER_SLOTS.length).map((kind, i) => {
        const slot = STICKER_SLOTS[i];
        return (
          <div
            key={`${slide.id}-${kind}-${i}`}
            aria-hidden="true"
            className={`pointer-events-none select-none absolute z-0 banner-sticker-float transition-transform duration-300 ${slot.className}`}
            style={{
              ['--sticker-rot' as string]: slot.rot,
              animationDelay: `${i * 0.45}s`,
            }}
          >
            <CuteSticker kind={kind} size={slot.size} />
          </div>
        );
      })}

      {/* Slide Content */}
      <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-10 lg:px-16 py-12 sm:py-16 lg:py-0 lg:min-h-[620px] flex items-center">
        <div
          key={slide.id}
          className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center animate-fade-soft"
        >
          {/* Left 55% (centered): eyebrow, large headline (single H1), subtitle, CTA */}
          <div className="lg:col-span-7 flex flex-col items-center text-center space-y-4 sm:space-y-5 max-w-2xl mx-auto">
            {slide.eyebrow && (
              <p className="font-script text-3xl sm:text-4xl text-primary leading-none">
                {slide.eyebrow}
              </p>
            )}

            <h1
              className="font-display text-4xl sm:text-5xl lg:text-[58px] font-semibold leading-[1.08] tracking-tight"
              style={{ color: textColor }}
            >
              {slide.headline}
            </h1>

            {slide.subtitle && (
              <p className="text-sm sm:text-base text-muted leading-relaxed max-w-lg">
                {slide.subtitle}
              </p>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={handleCta}
                className="inline-flex items-center gap-2.5 px-7 sm:px-9 py-3.5 sm:py-4 rounded-full bg-primary text-primary-text text-sm sm:text-base font-semibold shadow-[0_12px_28px_rgba(61,48,40,0.18)] hover:bg-terracotta-dark hover:-translate-y-0.5 transition-all motion-reduce:transition-none cursor-pointer"
              >
                <span>{slide.ctaLabel || 'Explore now'}</span>
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right 45%: two overlapping tilted white photo frames sized dynamically by image aspect ratio */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="relative w-full max-w-[380px] sm:max-w-[460px] min-h-[300px] sm:min-h-[380px] lg:min-h-[440px]">
              {/* Back frame (higher right, tilted +10deg) */}
              <DynamicPolaroidFrame
                src={backUrl}
                alt={backAlt}
                eager={safeIndex === 0}
                catalogLoading={showDelayedLoading}
                tiltDeg={10}
                positionClass="top-3 right-0 sm:right-2 z-10"
                maxWidthClass="max-w-[58%] sm:max-w-[230px]"
                maxHeightClass="max-h-[260px] sm:max-h-[300px]"
                stickerKind="sparkle"
                tapeTone="soft-3"
              />

              {/* Front frame (lower left, tilted -9deg) */}
              <DynamicPolaroidFrame
                src={frontUrl}
                alt={frontAlt}
                eager={safeIndex === 0}
                highPriority={safeIndex === 0}
                catalogLoading={showDelayedLoading}
                tiltDeg={-9}
                positionClass="bottom-3 left-0 sm:left-2 z-20"
                maxWidthClass="max-w-[64%] sm:max-w-[260px]"
                maxHeightClass="max-h-[290px] sm:max-h-[340px]"
                stickerKind="bow"
                tapeTone="soft-1"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Round white left/right edge arrows (only when >1 slide) */}
      {hasMultiple && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="hidden sm:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/95 border border-border-token text-text shadow-md hover:scale-105 transition-transform cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="hidden sm:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white/95 border border-border-token text-text shadow-md hover:scale-105 transition-transform cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Bottom center dots + pause button (only when >1 slide) */}
      {hasMultiple && (
        <div className="relative z-20 pb-5 lg:pb-0 lg:absolute lg:bottom-5 lg:left-1/2 lg:-translate-x-1/2 flex items-center justify-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 backdrop-blur border border-border-token shadow-sm">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={idx === safeIndex ? 'true' : undefined}
                className={`h-2.5 rounded-full transition-all cursor-pointer ${
                  idx === safeIndex ? 'w-7 bg-primary' : 'w-2.5 bg-border-token hover:bg-primary/50'
                }`}
              />
            ))}
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
              className="ml-1 w-6 h-6 rounded-full inline-flex items-center justify-center text-muted hover:text-primary cursor-pointer"
            >
              {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
