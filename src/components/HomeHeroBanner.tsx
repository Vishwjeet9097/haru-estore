import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Download,
  Eye,
  Heart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { HeroBannerSettings, Product, ProductPreviewPage, RouteView } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { getSoftBgForIndex } from '../utils/theme';
import { StationeryArt } from './StationeryArt';
import { CuteSticker, CuteStickerKind, WashiTapeStrip } from './CuteStickers';
import { BookFlipPreviewModal } from './BookFlipPreviewModal';

interface HomeHeroBannerProps {
  banner?: HeroBannerSettings;
  products: Product[];
  heroTitle: string;
  heroSubtitle: string;
  tagline: string;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string }) => void;
}

export function HomeHeroBanner({
  banner,
  products,
  heroTitle,
  heroSubtitle,
  tagline,
  onNavigate,
}: HomeHeroBannerProps) {
  // Resolve up to 5 admin-chosen products in exact order; fall back cleanly to published products
  const published = products.filter((p) => p.active && p.publishStatus === 'published' && !p.isFree);
  const chosenIds = banner?.productIds || [];
  const chosenProducts = chosenIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 5);
  const showcaseProducts = chosenProducts.length > 0 ? chosenProducts : published.slice(0, 5);

  // Split existing heroTitle cleanly into 3 lines if admin hasn't overridden individual lines
  const words = (heroTitle || 'Little paper joys for calmer, lovelier days.').trim().split(/\s+/);
  const defaultLine1 = words.slice(0, 2).join(' ');
  const defaultLine2 = words.slice(2, Math.max(4, Math.ceil(words.length * 0.65))).join(' ');
  const defaultLine3 = words.slice(Math.max(4, Math.ceil(words.length * 0.65))).join(' ');

  const line1 = banner?.line1 || defaultLine1;
  const line2 = banner?.line2Accent || defaultLine2;
  const line3 = banner?.line3 || defaultLine3;
  const badge = banner?.badgeText || tagline || 'Digital Stationery';
  const subtitle = banner?.subtitle || heroSubtitle;
  const ctaLabel = banner?.ctaLabel || 'Shop 2027 Collection';
  const linkLabel = banner?.linkLabel || 'Explore Kids Learning';
  const stickerText = banner?.stickerText || '';

  // Interactive Trust Strip state
  const [activeTrustIdx, setActiveTrustIdx] = useState<number | null>(null);
  const [hoveredTrustIdx, setHoveredTrustIdx] = useState<number | null>(null);
  const [trustPopKey, setTrustPopKey] = useState(0);
  const [butterflyFlutter, setButterflyFlutter] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const previewProduct = showcaseProducts[0] || products[0];
  const previewPages: ProductPreviewPage[] = useMemo(() => {
    if (!previewProduct) return [];
    if (previewProduct.previewPages && previewProduct.previewPages.length > 0) {
      return previewProduct.previewPages;
    }
    return [
      {
        label: 'Cover',
        imageUrl: previewProduct.imageUrl,
        art: previewProduct.art,
        caption: previewProduct.subtitle,
      },
    ];
  }, [previewProduct]);

  const trustItems: Array<{
    key: string;
    title: string;
    subtitle: string;
    detail: string;
    actionLabel: string;
    tone: 'soft-1' | 'soft-2' | 'soft-3';
    sticker: CuteStickerKind;
    Icon: typeof Download;
    onAction: () => void;
  }> = [
    {
      key: 'instant',
      title: 'Instant download',
      subtitle: 'PDF links open right after payment',
      detail:
        'As soon as your order clears, private PDF download links appear in your account orders so you can print on A4/US Letter or import into your tablet.',
      actionLabel: 'Open My Orders',
      tone: 'soft-1',
      sticker: 'panda',
      Icon: Download,
      onAction: () => onNavigate('account'),
    },
    {
      key: 'secure',
      title: 'Secure payment',
      subtitle: 'Server-verified INR checkout',
      detail:
        'Every order total is verified on the server in INR before payment completes, with clean downloadable invoices kept safely with your purchase.',
      actionLabel: 'Browse Editions',
      tone: 'soft-2',
      sticker: 'cat',
      Icon: ShieldCheck,
      onAction: () => onNavigate('shop', { category: 'all' }),
    },
    {
      key: 'preview',
      title: 'Preview before buying',
      subtitle: 'Inspect watermarked pages first',
      detail:
        'Tap any cover across the shop to flip through real sample spreads inside our 3D book-flip reader before adding an edition to your bag.',
      actionLabel: 'Try Live Preview',
      tone: 'soft-3',
      sticker: 'fox',
      Icon: Eye,
      onAction: () => {
        if (previewProduct) setPreviewOpen(true);
        else onNavigate('shop', { category: 'all' });
      },
    },
  ];

  const triggerButterfly = () => {
    setButterflyFlutter(false);
    window.requestAnimationFrame(() => setButterflyFlutter(true));
  };

  const handleTrustClick = (idx: number) => {
    setActiveTrustIdx((prev) => (prev === idx ? null : idx));
    setTrustPopKey((k) => k + 1);
    triggerButterfly();
  };

  const butterflyTargetIdx = hoveredTrustIdx ?? activeTrustIdx ?? 2;
  const activeTrustItem = activeTrustIdx !== null ? trustItems[activeTrustIdx] : null;

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5 overflow-x-clip">
      {/* BANNER STAGE (~450px desktop height, max 1360px content) */}
      <div
        className="relative rounded-[28px] border border-border-token overflow-hidden shadow-[var(--shadow-soft)] lg:min-h-[450px] flex items-center"
        style={{
          background:
            'linear-gradient(128deg, var(--theme-soft-1) 0%, var(--theme-background) 48%, var(--theme-soft-2) 100%)',
        }}
      >
        {/* Subtle decorative sparkle layer */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <Sparkles className="absolute top-7 left-[31%] w-5 h-5 text-accent/70" strokeWidth={1.6} />
          <Sparkles className="absolute bottom-10 left-[8%] w-4 h-4 text-primary/40" strokeWidth={1.6} />
          <Sparkles className="hidden lg:block absolute top-14 right-[18%] w-5 h-5 text-primary/45" strokeWidth={1.6} />
          <span
            className="absolute -top-24 -left-24 w-72 h-72 rounded-full blur-3xl opacity-55"
            style={{ background: 'var(--theme-soft-3)' }}
          />
          <span
            className="absolute -bottom-24 right-8 w-80 h-80 rounded-full blur-3xl opacity-50"
            style={{ background: 'var(--theme-soft-1)' }}
          />
        </div>

        {/* Tilted sticker note top-right (shown only when sticker text exists) */}
        {stickerText && (
          <div
            className="hidden sm:flex absolute top-5 right-6 z-20 px-4 py-1.5 rounded-full bg-soft-3 border border-surface text-text text-xs font-semibold shadow-sm rotate-[5deg]"
          >
            {stickerText}
          </div>
        )}

        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 py-8 lg:py-10 flex flex-col lg:flex-row items-center gap-8 lg:gap-6">
          {/* LEFT 30%: Real HTML copy */}
          <div className="w-full lg:w-[30%] shrink-0 space-y-4 text-center lg:text-left">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface/90 border border-border-token text-[11px] font-semibold text-primary shadow-sm">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>{badge}</span>
            </span>

            <h1 className="font-display text-[clamp(2rem,3.1vw,2.85rem)] leading-[1.08] font-semibold text-text tracking-tight">
              <span className="block">{line1}</span>
              <span
                className="block text-primary"
                style={{ textShadow: '0 0 22px var(--theme-accent)' }}
              >
                {line2}
              </span>
              {line3 && <span className="block">{line3}</span>}
            </h1>

            <p className="text-sm text-muted leading-relaxed line-clamp-2 max-w-sm mx-auto lg:mx-0">
              {subtitle}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'all' })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-primary-text text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer"
              >
                <span>{ctaLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('kids-learning')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-text hover:text-primary transition-colors cursor-pointer"
              >
                <span>{linkLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* RIGHT 70%: Oval podium + 5 uncropped products on one baseline */}
          <div className="relative w-full lg:w-[70%] min-w-0 pt-6 pb-4">
            {/* Soft oval podium behind baseline */}
            <div
              className="hidden sm:block pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-1 w-[94%] h-[58px] rounded-[999px] opacity-85"
              style={{
                background:
                  'radial-gradient(ellipse at center, var(--theme-surface) 0%, var(--theme-soft-1) 68%, transparent 100%)',
                boxShadow: '0 16px 32px -18px rgba(61, 48, 40, 0.25)',
              }}
              aria-hidden="true"
            />

            {/* Swipeable row on mobile, centred baseline row on desktop */}
            <div className="relative z-10 flex items-end lg:justify-center gap-3 sm:gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory px-1 pb-2 [scrollbar-width:none]">
              {showcaseProducts.map((product, idx) => {
                const labelBg = getSoftBgForIndex(idx);
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => onNavigate('product', { productSlug: product.slug })}
                    className="group snap-center shrink-0 flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-2xl cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 motion-reduce:transition-none"
                  >
                    {/* Product name & small heart above frame in its own pastel pill */}
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold text-text border border-surface shadow-sm max-w-[148px]"
                      style={{ backgroundColor: labelBg }}
                    >
                      <Heart className="w-2.5 h-2.5 text-primary fill-primary shrink-0" aria-hidden="true" />
                      <span className="truncate">{product.title}</span>
                    </span>

                    {/* White thin frame, rounded corners, equal max height, natural aspect ratio */}
                    <div
                      className="h-[190px] sm:h-[225px] lg:h-[248px] bg-surface border-[3px] border-surface rounded-[16px] shadow-[var(--shadow-polaroid)] group-hover:shadow-[var(--shadow-hover)] p-1.5 flex items-center justify-center overflow-hidden"
                      style={{ backgroundColor: labelBg }}
                    >
                      {product.imageUrl ? (
                        <img
                          src={resolveMediaUrl(product.imageUrl)}
                          alt={product.imageAlt || product.title}
                          loading={idx < 3 ? 'eager' : 'lazy'}
                          draggable={false}
                          className="h-full w-auto max-w-[156px] sm:max-w-[172px] object-contain rounded-[10px] select-none"
                        />
                      ) : (
                        <div className="w-[132px] h-full flex items-center justify-center">
                          <StationeryArt variant={product.art} />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* TRUST STRIP (interactive Korean stationery stickers: panda, cat, fox, dog & fluttering butterfly) */}
      <div className="max-w-[1360px] mx-auto pt-4 sm:pt-5">
        <div className="relative">
          {/* Cheerful peeking puppy sticker on outer top-left edge */}
          <button
            type="button"
            onClick={() => handleTrustClick(0)}
            aria-label="Say hi to our puppy sticker and view instant download info"
            className="hidden sm:block absolute -top-7 left-5 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary rounded-full transition-transform duration-200 hover:-translate-y-1 hover:-rotate-6"
          >
            <div key={`dog-${trustPopKey}`} className={activeTrustIdx === 0 ? 'animate-sticker-pop' : ''}>
              <CuteSticker kind="dog" size={46} />
            </div>
          </button>

          {/* Gliding animated butterfly hovering along the top edge (GPU transform only) */}
          <div
            className="hidden sm:flex pointer-events-none absolute -top-6 inset-x-0 z-20"
            aria-hidden="true"
          >
            <div
              className="w-1/3 flex justify-end pr-6 transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: `translateX(${butterflyTargetIdx * 100}%)` }}
            >
              <CuteSticker
                key={`bfly-${trustPopKey}-${hoveredTrustIdx ?? 'idle'}`}
                kind="butterfly"
                size={42}
                fluttering={butterflyFlutter}
              />
            </div>
          </div>

          {/* Mobile fluttering butterfly perched cleanly on top-right corner */}
          <div className="sm:hidden pointer-events-none absolute -top-5 right-3 z-20" aria-hidden="true">
            <CuteSticker
              key={`bfly-mob-${trustPopKey}`}
              kind="butterfly"
              size={38}
              fluttering={butterflyFlutter}
            />
          </div>

          {/* Main rounded Trust Strip card */}
          <div className="relative z-10 rounded-[22px] bg-surface border border-border-token shadow-[var(--shadow-soft)] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-token overflow-hidden">
            {trustItems.map((item, idx) => {
              const Icon = item.Icon;
              const isSelected = activeTrustIdx === idx;
              const isHovered = hoveredTrustIdx === idx;
              const shouldPop = isSelected || isHovered;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleTrustClick(idx)}
                  onMouseEnter={() => {
                    setHoveredTrustIdx(idx);
                    triggerButterfly();
                  }}
                  onMouseLeave={() => setHoveredTrustIdx(null)}
                  onFocus={() => setHoveredTrustIdx(idx)}
                  onBlur={() => setHoveredTrustIdx(null)}
                  aria-expanded={isSelected}
                  className={`group relative px-4 sm:px-5 py-4 text-left flex items-center gap-3.5 cursor-pointer transition-colors duration-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                    isSelected ? 'bg-background/90' : 'hover:bg-background/60'
                  }`}
                >
                  {/* Pastel icon circle */}
                  <span
                    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      isSelected || isHovered ? 'scale-110 -rotate-3' : ''
                    } ${idx === 0 ? 'text-primary' : 'text-text'}`}
                    style={{ backgroundColor: `var(--theme-${item.tone})` }}
                  >
                    <Icon className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />
                  </span>

                  {/* Clean readable copy (never overlapped by stickers) */}
                  <div className="min-w-0 flex-1 pr-1">
                    <p className="text-sm font-semibold text-text leading-tight flex items-center gap-1.5">
                      <span className="truncate">{item.title}</span>
                      {isSelected && (
                        <Heart className="w-3 h-3 text-primary fill-primary shrink-0" aria-hidden="true" />
                      )}
                    </p>
                    <p className="text-xs text-muted mt-0.5 leading-snug">{item.subtitle}</p>
                  </div>

                  {/* Interactive die-cut animal sticker safely in its own right-hand slot */}
                  <div className="shrink-0 flex items-center gap-1">
                    <span
                      key={`${item.key}-${isSelected ? trustPopKey : 0}`}
                      className={`inline-flex transition-transform duration-200 ${
                        shouldPop ? 'animate-sticker-pop scale-105' : 'group-hover:-translate-y-0.5'
                      }`}
                      aria-hidden="true"
                    >
                      <CuteSticker kind={item.sticker} size={40} />
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-muted/70 transition-transform duration-200 shrink-0 ${
                        isSelected ? 'rotate-180 text-primary' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Expandable tactile memo tip when a trust item is tapped/clicked */}
          {activeTrustItem && (
            <div
              key={`trust-drawer-${activeTrustItem.key}`}
              className="relative mt-3 max-w-3xl mx-auto animate-fade-soft"
            >
              <WashiTapeStrip
                pattern="dotted"
                tone={activeTrustItem.tone}
                className="w-16 absolute -top-2 left-8 -rotate-[2deg] z-20"
              />
              <div className="rounded-[18px] bg-surface border border-dashed border-border-token px-5 py-4 shadow-[var(--shadow-soft)] flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-5">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <CuteSticker kind={activeTrustItem.sticker} size={42} className="shrink-0" />
                  <p className="text-xs sm:text-[13px] text-text/85 leading-relaxed">
                    {activeTrustItem.detail}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={activeTrustItem.onAction}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {activeTrustItem.key === 'preview' ? (
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{activeTrustItem.actionLabel}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {previewProduct && (
        <BookFlipPreviewModal
          open={previewOpen}
          product={previewProduct}
          pages={previewPages}
          initialIndex={0}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}
