import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, ChevronLeft, ChevronRight, FileText, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Product, ProductPreviewPage } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { StationeryArt } from './StationeryArt';

interface BookFlipPreviewModalProps {
  open: boolean;
  product: Product;
  pages: ProductPreviewPage[];
  initialIndex: number;
  onClose: () => void;
}

export function BookFlipPreviewModal({
  open,
  product,
  pages,
  initialIndex,
  onClose,
}: BookFlipPreviewModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [spreadMode, setSpreadMode] = useState<'single' | 'spread'>('spread');
  const [isFlipping, setIsFlipping] = useState(false);
  const [flipDir, setFlipDir] = useState<'next' | 'prev'>('next');
  const [turningPage, setTurningPage] = useState<ProductPreviewPage | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const flipTimerRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!open) return;
    setCurrentIndex(Math.min(Math.max(0, initialIndex), Math.max(0, pages.length - 1)));
    setZoomed(false);
    setIsFlipping(false);
    setTurningPage(null);
  }, [open, initialIndex, pages.length]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const clearFlipTimer = useCallback(() => {
    if (flipTimerRef.current !== null) {
      window.clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearFlipTimer(), [clearFlipTimer]);

  const effectiveSpread = isDesktop && spreadMode === 'spread' && pages.length > 1;
  const safeIdx = Math.min(Math.max(0, currentIndex), Math.max(0, pages.length - 1));

  // In spread mode on desktop, align spreads nicely: [0,1], [2,3], etc.
  const leftIdx = effectiveSpread ? Math.floor(safeIdx / 2) * 2 : safeIdx;
  const rightIdx = effectiveSpread && leftIdx + 1 < pages.length ? leftIdx + 1 : null;
  const leftPage = pages[leftIdx];
  const rightPage = rightIdx !== null ? pages[rightIdx] : null;

  const canGoPrev = effectiveSpread ? leftIdx > 0 : safeIdx > 0;
  const canGoNext = effectiveSpread
    ? leftIdx + 2 < pages.length
    : safeIdx + 1 < pages.length;

  const triggerFlip = useCallback(
    (targetIdx: number, dir: 'next' | 'prev') => {
      if (isFlipping || pages.length <= 1) return;
      const clamped = Math.min(Math.max(0, targetIdx), pages.length - 1);
      if (clamped === safeIdx && !effectiveSpread) return;
      if (effectiveSpread && Math.floor(clamped / 2) * 2 === leftIdx) return;

      const departingPage = effectiveSpread
        ? dir === 'next'
          ? pages[rightIdx ?? leftIdx]
          : pages[leftIdx]
        : pages[safeIdx];

      setZoomed(false);
      setFlipDir(dir);
      setTurningPage(departingPage || null);
      setIsFlipping(true);
      setCurrentIndex(clamped);

      clearFlipTimer();
      flipTimerRef.current = window.setTimeout(() => {
        setIsFlipping(false);
        setTurningPage(null);
      }, 540);
    },
    [isFlipping, pages, safeIdx, effectiveSpread, leftIdx, rightIdx, clearFlipTimer]
  );

  const handleNext = useCallback(() => {
    if (!canGoNext) return;
    const nextIdx = effectiveSpread ? Math.min(leftIdx + 2, pages.length - 1) : safeIdx + 1;
    triggerFlip(nextIdx, 'next');
  }, [canGoNext, effectiveSpread, leftIdx, pages.length, safeIdx, triggerFlip]);

  const handlePrev = useCallback(() => {
    if (!canGoPrev) return;
    const prevIdx = effectiveSpread ? Math.max(leftIdx - 2, 0) : safeIdx - 1;
    triggerFlip(prevIdx, 'prev');
  }, [canGoPrev, effectiveSpread, leftIdx, safeIdx, triggerFlip]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, handleNext, handlePrev]);

  if (!open || pages.length === 0) return null;

  const renderPageFace = (page: ProductPreviewPage, idx: number, side: 'left' | 'right' | 'single') => (
    <div
      className={`relative h-full w-full flex items-center justify-center bg-surface overflow-hidden select-none ${
        side === 'left'
          ? 'rounded-l-[10px] border-r border-border-token/80'
          : side === 'right'
            ? 'rounded-r-[10px]'
            : 'rounded-[12px] border border-border-token/90'
      }`}
      style={{
        boxShadow:
          side === 'left'
            ? 'inset -18px 0 28px -20px rgba(61,48,40,0.28)'
            : side === 'right'
              ? 'inset 18px 0 28px -20px rgba(61,48,40,0.28)'
              : '0 22px 48px -20px rgba(61,48,40,0.34), 0 2px 8px rgba(61,48,40,0.08)',
      }}
    >
      <div className={`w-full h-full flex items-center justify-center p-2 sm:p-3 ${zoomed ? 'overflow-auto' : 'overflow-hidden'}`}>
        {page.imageUrl ? (
          <img
            src={resolveMediaUrl(page.imageUrl)}
            alt={page.caption || `${product.title} page ${idx + 1}`}
            draggable={false}
            referrerPolicy="no-referrer"
            className={`${
              zoomed
                ? 'max-w-none w-[155%] h-auto cursor-zoom-out'
                : 'max-w-full max-h-full w-auto h-auto object-contain cursor-pointer'
            } select-none rounded-[4px] transition-transform duration-200`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <StationeryArt variant={page.art || product.art} angleClass="rotate-0" />
          </div>
        )}
      </div>

      {/* Subtle printed page corner number */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-2 ${
          side === 'left' ? 'left-3' : 'right-3'
        } px-1.5 py-0.5 rounded bg-surface/85 text-[10px] font-medium text-muted tabular-nums border border-border-token/50`}
      >
        {idx + 1}
      </span>
    </div>
  );

  const modalContent = (
    <div
      className="fixed inset-0 z-[90] h-dvh w-screen overflow-hidden flex flex-col bg-sidebar/88 backdrop-blur-md text-sidebar-text"
      role="dialog"
      aria-modal="true"
      aria-label={`Look inside preview for ${product.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Bar — compact so almost the entire screen height belongs to the book */}
      <header className="shrink-0 h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-sidebar-text/15 bg-sidebar/95">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-semibold text-sidebar-text truncate leading-tight">
            {product.title}
          </h2>
          <p className="text-[11px] text-sidebar-text/75 tabular-nums truncate">
            Watermarked sample preview ·{' '}
            {effectiveSpread && rightIdx !== null
              ? `Pages ${leftIdx + 1}–${rightIdx + 1} of ${pages.length}`
              : `Page ${safeIdx + 1} of ${pages.length}`}
            {' · '}Click page edges or press arrows to flip
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDesktop && pages.length > 1 && (
            <div className="hidden sm:inline-flex items-center rounded-full border border-sidebar-text/20 bg-sidebar-text/10 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setSpreadMode('spread');
                  setZoomed(false);
                }}
                aria-pressed={spreadMode === 'spread'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                  spreadMode === 'spread'
                    ? 'bg-sidebar-text text-sidebar'
                    : 'text-sidebar-text/80 hover:text-sidebar-text'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Book</span>
              </button>
              <button
                type="button"
                onClick={() => setSpreadMode('single')}
                aria-pressed={spreadMode === 'single'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                  spreadMode === 'single'
                    ? 'bg-sidebar-text text-sidebar'
                    : 'text-sidebar-text/80 hover:text-sidebar-text'
                }`}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Single</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Fit preview to screen' : 'Zoom in preview'}
            aria-pressed={zoomed}
            className="w-9 h-9 rounded-full border border-sidebar-text/25 bg-sidebar-text/10 hover:bg-sidebar-text/20 text-sidebar-text inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            style={{ color: '#3D3028', backgroundColor: '#FFFFFF' }}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-line/80 hover:bg-soft-1 text-xs font-semibold transition-colors cursor-pointer shadow-sm shrink-0"
          >
            <X className="w-4 h-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>
      </header>

      {/* Main Book Stage — consumes remaining viewport height with zero outer scrolling */}
      <div
        className="flex-1 min-h-0 w-full relative flex items-center justify-center px-3 sm:px-14 py-3 sm:py-4 overflow-hidden"
        onPointerDown={(e) => {
          pointerStartXRef.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (pointerStartXRef.current === null || zoomed) return;
          const dx = e.clientX - pointerStartXRef.current;
          pointerStartXRef.current = null;
          if (Math.abs(dx) > 55) {
            if (dx < 0) handleNext();
            else handlePrev();
          }
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* Previous Arrow */}
        {pages.length > 1 && (
          <button
            type="button"
            onClick={handlePrev}
            disabled={!canGoPrev || isFlipping}
            aria-label="Previous page"
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 text-text border border-border-token shadow-lg inline-flex items-center justify-center hover:bg-soft-1 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Next Arrow */}
        {pages.length > 1 && (
          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext || isFlipping}
            aria-label="Next page"
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 text-text border border-border-token shadow-lg inline-flex items-center justify-center hover:bg-soft-1 disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* 3D Book Container — strictly constrained to available height & width */}
        <div
          className={`book-stage relative h-full w-full flex items-center justify-center ${
            zoomed ? 'overflow-auto' : 'overflow-hidden'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          {effectiveSpread ? (
            <div
              className="relative h-full max-h-[calc(100dvh-165px)] w-full max-w-[1180px] flex items-stretch justify-center rounded-[14px] p-1.5 sm:p-2 bg-border-token/35 border border-sidebar-text/15"
              style={{
                boxShadow:
                  '0 30px 70px -24px rgba(0,0,0,0.55), 0 8px 20px -8px rgba(0,0,0,0.35)',
              }}
            >
              {/* Decorative stacked paper edges on left & right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1.5 left-4 right-4 h-2 rounded-b-[10px] bg-soft-4/90 border border-border-token/60"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2.5 left-7 right-7 h-2 rounded-b-[10px] bg-soft-4/65"
              />

              {/* Left page (click to flip backward) */}
              <div
                className="relative w-1/2 h-full min-h-0 cursor-pointer"
                title={canGoPrev ? 'Click to flip to previous page' : undefined}
                onClick={() => {
                  if (zoomed) {
                    setZoomed(false);
                    return;
                  }
                  if (canGoPrev) handlePrev();
                }}
              >
                {leftPage && renderPageFace(leftPage, leftIdx, 'left')}
              </div>

              {/* Spine shadow seam */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-2 bottom-2 left-1/2 -translate-x-1/2 w-8 z-20"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(61,48,40,0) 0%, rgba(61,48,40,0.18) 46%, rgba(61,48,40,0.28) 50%, rgba(61,48,40,0.16) 54%, rgba(61,48,40,0) 100%)',
                }}
              />

              {/* Right page (click to flip forward) */}
              <div
                className="relative w-1/2 h-full min-h-0 cursor-pointer"
                title={canGoNext ? 'Click to flip to next page' : undefined}
                onClick={() => {
                  if (zoomed) {
                    setZoomed(false);
                    return;
                  }
                  if (canGoNext) handleNext();
                }}
              >
                {rightPage ? (
                  renderPageFace(rightPage, rightIdx!, 'right')
                ) : (
                  <div className="h-full w-full rounded-r-[10px] bg-soft-1/70 flex flex-col items-center justify-center p-6 text-center text-muted border border-border-token/50">
                    <BookOpen className="w-8 h-8 mb-2 text-primary/60" aria-hidden="true" />
                    <p className="font-display text-base font-semibold text-text">End of preview</p>
                    <p className="text-xs mt-1 max-w-[200px]">
                      Purchase this edition for the full {product.pages}-page printable PDF.
                    </p>
                  </div>
                )}
              </div>

              {/* Animated Turning Leaf Overlay */}
              {isFlipping && turningPage && (
                <div
                  key={`${leftIdx}-${flipDir}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-2 bottom-2 w-[calc(50%-8px)] z-30 ${
                    flipDir === 'next' ? 'right-2 book-leaf-next' : 'left-2 book-leaf-prev'
                  }`}
                >
                  {renderPageFace(turningPage, flipDir === 'next' ? rightIdx ?? leftIdx : leftIdx, flipDir === 'next' ? 'right' : 'left')}
                  <div
                    className="book-sheen pointer-events-none absolute inset-0 rounded-[10px]"
                    style={{
                      background:
                        'linear-gradient(105deg, rgba(255,255,255,0) 20%, rgba(255,255,255,0.48) 50%, rgba(61,48,40,0.16) 80%)',
                    }}
                  />
                </div>
              )}
            </div>
          ) : (
            /* Single-page responsive mode (fits 100% inside current viewport height, no scrolling) */
            <div
              key={`${safeIdx}-${flipDir}`}
              className={`relative h-full max-h-[calc(100dvh-165px)] flex items-center justify-center ${
                isFlipping ? (flipDir === 'next' ? 'book-single-next' : 'book-single-prev') : ''
              }`}
              style={{
                aspectRatio: 'auto',
                maxWidth: 'min(92vw, 760px)',
                width: '100%',
              }}
              onClick={(e) => {
                if (zoomed) {
                  setZoomed(false);
                  return;
                }
                if (pages.length <= 1) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                if (clickX < rect.width * 0.35) handlePrev();
                else handleNext();
              }}
            >
              <div className="relative h-full w-full flex items-center justify-center">
                {pages[safeIdx] && renderPageFace(pages[safeIdx], safeIdx, 'single')}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Bar — compact thumbnail strip & caption */}
      <footer className="shrink-0 h-16 px-4 sm:px-6 border-t border-sidebar-text/15 bg-sidebar/95 flex items-center justify-between gap-4">
        <p className="hidden md:block text-xs text-sidebar-text/80 truncate max-w-[260px]">
          {pages[safeIdx]?.caption || `Sample page ${safeIdx + 1}`}
        </p>

        <div className="flex-1 flex items-center justify-center gap-2 overflow-x-auto py-1">
          {pages.map((pg, idx) => {
            const isActive = effectiveSpread
              ? idx === leftIdx || idx === rightIdx
              : idx === safeIdx;
            return (
              <button
                key={`${pg.label}-${idx}`}
                type="button"
                onClick={() => triggerFlip(idx, idx >= safeIdx ? 'next' : 'prev')}
                aria-label={`Jump to preview page ${idx + 1}: ${pg.label}`}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 h-11 px-2 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-surface text-text border-primary ring-2 ring-primary/40 shadow-sm'
                    : 'bg-sidebar-text/10 text-sidebar-text/80 border-sidebar-text/20 hover:bg-sidebar-text/20'
                }`}
              >
                {pg.imageUrl ? (
                  <img
                    src={resolveMediaUrl(pg.imageUrl)}
                    alt=""
                    aria-hidden="true"
                    className="h-8 w-6 object-contain rounded-[2px] bg-surface"
                  />
                ) : null}
                <span className="tabular-nums">{idx + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-sidebar-text/70 shrink-0 tabular-nums">
          <span>{product.pages} pages total</span>
        </div>
      </footer>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
}
