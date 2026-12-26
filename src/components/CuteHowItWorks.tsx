import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  MousePointerClick,
  Search,
} from 'lucide-react';
import { Product, ProductPreviewPage, RouteView } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';
import { CuteSticker, CuteStickerKind, WashiTapeStrip } from './CuteStickers';
import { BookFlipPreviewModal } from './BookFlipPreviewModal';
import { StationeryArt } from './StationeryArt';

interface CuteHowItWorksProps {
  products: Product[];
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string }) => void;
}

interface StepDef {
  step: string;
  title: string;
  desc: string;
  noteTone: 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4';
  tapeTone: 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4';
  tapePattern: 'striped' | 'dotted';
  tiltClass: string;
  companionSticker: CuteStickerKind;
  exampleTag: string;
  exampleBody: string;
  Icon: typeof Search;
}

const STEPS: StepDef[] = [
  {
    step: '01',
    title: 'Browse',
    desc: 'Explore planners, calendars & kids’ books.',
    noteTone: 'soft-1',
    tapeTone: 'soft-2',
    tapePattern: 'dotted',
    tiltClass: '-rotate-[1.6deg]',
    companionSticker: 'panda',
    exampleTag: 'Studio shelf pick',
    exampleBody: 'Filter by calendars, planners, ebooks, or kids’ learning sheets to find calm digital stationery made to match your week.',
    Icon: Search,
  },
  {
    step: '02',
    title: 'Choose',
    desc: 'Flip real preview pages before buying.',
    noteTone: 'soft-3',
    tapeTone: 'soft-3',
    tapePattern: 'striped',
    tiltClass: 'rotate-[1.3deg]',
    companionSticker: 'cat',
    exampleTag: 'Inside the pages',
    exampleBody: 'Tap any cover to open the 3D book-flip reader and inspect watermarked sample spreads before deciding.',
    Icon: MousePointerClick,
  },
  {
    step: '03',
    title: 'Pay',
    desc: 'Check out safely in INR with zero fuss.',
    noteTone: 'soft-2',
    tapeTone: 'soft-1',
    tapePattern: 'dotted',
    tiltClass: '-rotate-[1.3deg]',
    companionSticker: 'fox',
    exampleTag: 'Simple INR checkout',
    exampleBody: 'Prices are verified server-side in INR, with clean receipts and instant confirmation tied to your order.',
    Icon: CreditCard,
  },
  {
    step: '04',
    title: 'Download',
    desc: 'Save your PDF to print or use on tablet.',
    noteTone: 'soft-4',
    tapeTone: 'soft-1',
    tapePattern: 'striped',
    tiltClass: 'rotate-[1.2deg]',
    companionSticker: 'dog',
    exampleTag: 'Ready to print & enjoy',
    exampleBody: 'Open your private PDF link immediately after checkout — print on standard A4/US Letter paper or annotate on tablet.',
    Icon: Download,
  },
];

// Gentle winding cubic curve inside a 1000x64 viewBox for desktop mascot glide
function sampleWavePoint(t: number): { xPct: number; yPx: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const xPct = 6 + clamped * 88;
  // Matches the visual SVG path crest/trough wave
  const yPx = 28 - Math.sin(clamped * Math.PI * 2.55) * 14;
  return { xPct, yPx };
}

export function CuteHowItWorks({ products, onNavigate }: CuteHowItWorksProps) {
  // Default to 3 (04 Download) so initial render matches the reference screenshot outline
  const [activeIdx, setActiveIdx] = useState(3);
  const [scrollProgress, setScrollProgress] = useState(0.42);
  const [hasUserSelected, setHasUserSelected] = useState(false);
  const [mascotPopKey, setMascotPopKey] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.active && p.publishStatus === 'published' && !p.isFree),
    [products]
  );

  // Pick a distinct real product per step when available so tapping feels fresh
  const exampleProduct: Product | undefined = useMemo(() => {
    if (publishedProducts.length === 0) return products[0];
    return publishedProducts[activeIdx % publishedProducts.length];
  }, [publishedProducts, products, activeIdx]);

  const previewPages: ProductPreviewPage[] = useMemo(() => {
    if (!exampleProduct) return [];
    if (exampleProduct.previewPages && exampleProduct.previewPages.length > 0) {
      return exampleProduct.previewPages;
    }
    return [
      {
        label: 'Cover',
        imageUrl: exampleProduct.imageUrl,
        art: exampleProduct.art,
        caption: exampleProduct.subtitle,
      },
    ];
  }, [exampleProduct]);

  // Subtle scroll-linked bear movement along the desktop dashed wave path
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;

    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const raw = (vh * 0.85 - rect.top) / (vh * 0.9 + rect.height * 0.45);
      const clamped = Math.max(0.08, Math.min(0.92, raw));
      setScrollProgress(clamped);
    };

    const onScroll = () => {
      if (hasUserSelected) return;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [hasUserSelected]);

  const selectStep = (idx: number) => {
    const wrapped = (idx + STEPS.length) % STEPS.length;
    setActiveIdx(wrapped);
    setHasUserSelected(true);
    setMascotPopKey((k) => k + 1);
  };

  // Mascot position: glides over the active sticky note once user clicks, otherwise responds gently to scroll
  const targetT = hasUserSelected ? (activeIdx + 0.5) / STEPS.length : scrollProgress;
  const wavePos = sampleWavePoint(targetT);
  const currentStep = STEPS[activeIdx];
  const priceDisplay = exampleProduct
    ? formatINR(exampleProduct.salePrice ?? exampleProduct.price)
    : null;
  const pageCountLabel =
    exampleProduct?.pages && exampleProduct.pages > 0
      ? `${exampleProduct.pages} pages`
      : previewPages.length > 0
      ? `${previewPages.length} preview ${previewPages.length === 1 ? 'page' : 'pages'}`
      : 'Digital PDF';

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) > 48) {
      selectStep(delta < 0 ? activeIdx + 1 : activeIdx - 1);
    }
  };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="how-it-works-heading"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-8 sm:space-y-10 overflow-x-clip"
    >
      {/* Taped memo-note centred heading card (matches reference screenshot) */}
      <div className="flex justify-center pt-3">
        <div className="relative bg-surface border border-dashed border-border-token rounded-[22px] px-7 sm:px-12 py-6 sm:py-7 text-center shadow-[var(--shadow-soft)] -rotate-[1deg] max-w-[440px] w-full sm:w-auto">
          <WashiTapeStrip
            pattern="striped"
            tone="soft-3"
            className="w-20 sm:w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-[1deg]"
          />
          <p className="font-script text-[26px] sm:text-[32px] text-primary leading-none mb-1">
            easy as 1, 2, 3, 4
          </p>
          <h2
            id="how-it-works-heading"
            className="font-display text-3xl sm:text-[42px] font-semibold text-text leading-[1.08] tracking-tight"
          >
            How It Works
          </h2>
          <p className="text-xs sm:text-[13px] text-muted mt-2 leading-snug">
            Tap any sticky note to see a real studio example
          </p>
        </div>
      </div>

      {/* Desktop winding dashed SVG path + gliding bear sticker mascot */}
      <div className="relative space-y-0">
        <div className="hidden lg:block relative h-14 -mb-3 select-none" aria-hidden="true">
          <svg
            viewBox="0 0 1000 64"
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
          >
            <path
              d="M 40 34 C 190 4, 320 56, 480 34 C 650 10, 810 12, 960 36"
              fill="none"
              stroke="var(--theme-border)"
              strokeWidth="2.5"
              strokeDasharray="10 9"
              strokeLinecap="round"
            />
          </svg>
          <div
            className="absolute top-0 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-[left,top] duration-300 ease-out motion-reduce:transition-none"
            style={{
              left: `${wavePos.xPct}%`,
              top: `${wavePos.yPx + 4}px`,
            }}
          >
            <div key={`bear-desk-${mascotPopKey}`} className="animate-sticker-pop">
              <CuteSticker kind="bear" size={50} />
            </div>
          </div>
        </div>

        {/* Sticky-note grid: 4 tilted cards on desktop, vertical cute timeline on small devices */}
        <div className="relative pl-12 sm:pl-14 lg:pl-0">
          {/* Small-device vertical dashed timeline + hopping bear mascot */}
          <div
            className="lg:hidden absolute left-[18px] sm:left-[22px] top-6 bottom-6 w-0.5 border-l-2 border-dashed border-border-token pointer-events-none"
            aria-hidden="true"
          >
            <div
              className="absolute -left-[22px] sm:-left-[23px] transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{
                top: `${(activeIdx / (STEPS.length - 1)) * 100}%`,
                transform: 'translateY(-50%)',
              }}
            >
              <div key={`bear-mob-${mascotPopKey}`} className="animate-sticker-pop">
                <CuteSticker kind="bear" size={44} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-5 pt-2 sm:pt-3">
            {STEPS.map((item, idx) => {
              const isSelected = idx === activeIdx;
              const StepIcon = item.Icon;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => selectStep(idx)}
                  aria-pressed={isSelected}
                  className={`group relative text-left rounded-[22px] p-5 sm:p-6 min-h-[168px] flex flex-col justify-between cursor-pointer transition-[transform,box-shadow,border-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    isSelected
                      ? 'rotate-0 border-[1.5px] border-primary ring-2 ring-primary/15 shadow-[var(--shadow-hover)] lg:-translate-y-1 z-10'
                      : `${item.tiltClass} border border-border-token/80 shadow-[var(--shadow-soft)] hover:rotate-0 hover:-translate-y-1 hover:shadow-[var(--shadow-hover)]`
                  }`}
                  style={{ backgroundColor: `var(--theme-${item.noteTone})` }}
                >
                  {/* Top-right translucent washi tape strip */}
                  <WashiTapeStrip
                    pattern={item.tapePattern}
                    tone={item.tapeTone}
                    className={`w-16 sm:w-[74px] absolute -top-2 right-5 sm:right-6 ${
                      idx % 2 === 0 ? 'rotate-[2deg]' : '-rotate-[2deg]'
                    }`}
                  />

                  {/* Subtle active dot cue on small screens */}
                  <span
                    className={`lg:hidden absolute -left-[37px] sm:-left-[41px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-surface transition-colors ${
                      isSelected ? 'bg-primary scale-110' : 'bg-border-token'
                    }`}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface text-primary inline-flex items-center justify-center shadow-xs transition-transform duration-200 ${
                        isSelected ? 'scale-105' : 'group-hover:scale-105'
                      }`}
                    >
                      <StepIcon className="w-[18px] h-[18px]" strokeWidth={1.85} aria-hidden="true" />
                    </span>
                    <span className="font-display text-xl sm:text-[22px] font-semibold text-primary/70 tabular-nums">
                      {item.step}
                    </span>
                  </div>

                  <div className="mt-5 space-y-1.5">
                    <h3 className="font-display text-[21px] sm:text-[23px] font-semibold text-text leading-tight">
                      {item.title}
                    </h3>
                    <p className="text-[13px] text-text/80 leading-relaxed">{item.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Real Studio Example Card (interactive on tap/swipe/click) */}
      {exampleProduct && (
        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative max-w-[920px] mx-auto bg-surface border border-dashed border-border-token rounded-[24px] p-5 sm:p-7 shadow-[var(--shadow-soft)]"
        >
          {/* Peeking companion Korean animal sticker matching the active step */}
          <div
            key={`companion-${activeIdx}-${mascotPopKey}`}
            className="hidden sm:block absolute -top-6 -right-4 z-10 pointer-events-none animate-sticker-pop"
            aria-hidden="true"
          >
            <CuteSticker kind={currentStep.companionSticker} size={56} />
          </div>

          <div
            key={`example-body-${activeIdx}`}
            className="animate-note-bounce flex flex-col sm:flex-row items-center gap-5 sm:gap-7"
          >
            {/* Uncropped product cover thumbnail with live flip trigger */}
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="group relative shrink-0 w-[132px] sm:w-[152px] h-[176px] sm:h-[200px] rounded-[16px] border border-border-token p-2 flex items-center justify-center shadow-sm cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              style={{ backgroundColor: `var(--theme-${currentStep.noteTone})` }}
              aria-label={`Flip preview pages of ${exampleProduct.title}`}
            >
              {exampleProduct.imageUrl ? (
                <img
                  src={resolveMediaUrl(exampleProduct.imageUrl)}
                  alt={exampleProduct.imageAlt || exampleProduct.title}
                  loading="lazy"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-[10px] select-none transition-transform duration-200 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <StationeryArt variant={exampleProduct.art} />
                </div>
              )}
              <span className="sr-only">Open book-flip preview</span>
            </button>

            {/* Right: real step details & action */}
            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-xs text-muted">
                <span className="font-semibold text-primary">
                  Step {currentStep.step} · {currentStep.title}
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentStep.exampleTag}</span>
              </div>

              <h3 className="font-display text-xl sm:text-2xl font-semibold text-text leading-snug">
                {exampleProduct.title}
              </h3>

              <p className="text-sm text-muted leading-relaxed max-w-xl">
                {currentStep.exampleBody}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs font-medium text-text/80 tabular-nums pt-0.5">
                {priceDisplay && <span className="font-semibold text-text">{priceDisplay}</span>}
                <span aria-hidden="true" className="text-muted">·</span>
                <span>{pageCountLabel}</span>
                {exampleProduct.format && (
                  <>
                    <span aria-hidden="true" className="text-muted">·</span>
                    <span>{exampleProduct.format}</span>
                  </>
                )}
                {exampleProduct.fileSize && (
                  <>
                    <span aria-hidden="true" className="text-muted">·</span>
                    <span>{exampleProduct.fileSize}</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-text text-xs sm:text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-xs cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>Flip preview pages</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    activeIdx === 0
                      ? onNavigate('shop', { category: 'all' })
                      : onNavigate('product', { productSlug: exampleProduct.slug })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-background border border-border-token text-xs sm:text-sm font-medium text-text hover:border-primary hover:text-primary transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{activeIdx === 0 ? 'Browse shop' : 'View edition'}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile/desktop quick step pager dots & companion sticker on small screens */}
          <div className="mt-5 pt-4 border-t border-dashed border-border-token/80 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => selectStep(activeIdx - 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer min-h-[36px]"
              aria-label="Previous step"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Prev</span>
            </button>

            <div className="flex items-center gap-2" role="tablist" aria-label="How it works steps">
              {STEPS.map((s, idx) => (
                <button
                  key={s.step}
                  type="button"
                  role="tab"
                  aria-selected={idx === activeIdx}
                  aria-label={`Step ${s.step}: ${s.title}`}
                  onClick={() => selectStep(idx)}
                  className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                    idx === activeIdx
                      ? 'w-7 bg-primary'
                      : 'w-2.5 bg-border-token hover:bg-primary/50'
                  }`}
                />
              ))}
              <span className="sm:hidden ml-1.5 inline-flex items-center" aria-hidden="true">
                <CuteSticker kind={currentStep.companionSticker} size={28} />
              </span>
            </div>

            <button
              type="button"
              onClick={() => selectStep(activeIdx + 1)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer min-h-[36px]"
              aria-label="Next step"
            >
              <span className="hidden sm:inline">Next</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {exampleProduct && (
        <BookFlipPreviewModal
          open={previewOpen}
          product={exampleProduct}
          pages={previewPages}
          initialIndex={0}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </section>
  );
}
