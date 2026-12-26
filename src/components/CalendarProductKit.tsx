import { Check } from 'lucide-react';
import { FeaturedReleaseConfig, Product } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';

/**
 * Wide Featured Release Showcase Banner (configurable via Admin -> UI & Menus).
 * Uses watermarked preview images so clean unwatermarked originals never reach the browser.
 */
export function CalendarWideBanner({
  product,
  config,
  brandName = 'Haru',
  koreanName = '하루',
  ctaLabel,
  onCtaClick,
}: {
  product: Product;
  config?: FeaturedReleaseConfig;
  brandName?: string;
  koreanName?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
}) {
  const customBanner = config?.customBannerUrl?.trim();
  const effectiveCta = (ctaLabel ?? config?.ctaLabel) || 'View Calendar & PDF';

  if (customBanner || (!config && product.bannerUrl)) {
    const bannerSrc = customBanner || product.bannerUrl || '';
    return (
      <div className="relative w-full rounded-[28px] overflow-hidden border border-line shadow-[var(--shadow-soft)] aspect-[16/9]">
        <img
          src={resolveMediaUrl(bannerSrc)}
          alt={`${config?.headlineMain || product.title} banner`}
          className="w-full h-full object-cover select-none"
          draggable={false}
          referrerPolicy="no-referrer"
        />
        {effectiveCta && onCtaClick && (
          <button
            type="button"
            onClick={onCtaClick}
            className="absolute bottom-5 left-5 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-md cursor-pointer"
          >
            {effectiveCta}
          </button>
        )}
      </div>
    );
  }

  const eyebrow = config?.eyebrow || 'Featured release';
  const formatLabel = config?.formatLabel || product.format.replace(/^PDF\s*\((.+)\)$/i, '$1') || 'A4 + US Letter';
  const headlineTop = config?.headlineTop ?? '2027';
  const headlineMain = config?.headlineMain || product.title;
  const highlights =
    config?.highlights && config.highlights.length > 0
      ? config.highlights
      : [
          '14 print-ready pages — Cover, Year at a Glance & 12 months',
          'Notes & Goals room on every monthly spread',
          'Exact calculated 2027 dates with embedded Hangul font',
        ];
  const footnote = config?.footnote || 'Print at 100% actual size · Sunday start';

  const fallbackLeft =
    product.hasRealPdf
      ? `/api/v1/previews/${product.slug}/2`
      : product.previewPages?.[1]?.imageUrl || product.imageUrl || '';
  const fallbackRight =
    product.hasRealPdf
      ? `/api/v1/previews/${product.slug}/3`
      : product.previewPages?.[2]?.imageUrl || product.previewPages?.[0]?.imageUrl || product.imageUrl || '';

  const leftSrc = resolveMediaUrl(config?.leftPreviewUrl?.trim() || fallbackLeft);
  const rightSrc = resolveMediaUrl(config?.rightPreviewUrl?.trim() || fallbackRight);

  return (
    <div className="relative w-full rounded-[28px] bg-[#FCF7F2] border border-line shadow-[var(--shadow-soft)] overflow-hidden p-7 sm:p-10 lg:p-12">
      {/* Soft Pastel Background Blobs */}
      <div className="pointer-events-none absolute -top-24 -right-14 w-80 h-80 rounded-full bg-[#F5DCE0]/70" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#DCECE3]/75" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-20 left-[34%] w-60 h-60 rounded-full bg-[#F9EED1]/70" aria-hidden="true" />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        {/* Left Editorial Column */}
        <div className="lg:col-span-6 space-y-5">
          <div className="text-xs font-medium text-terracotta flex flex-wrap items-center gap-1.5">
            <span>{eyebrow}</span>
            <span aria-hidden="true">·</span>
            <span>{brandName} ({koreanName})</span>
            {formatLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{formatLabel}</span>
              </>
            )}
          </div>

          <div className="space-y-1.5">
            {headlineTop && (
              <div className="font-sans font-extrabold text-[clamp(3rem,5.8vw,4.75rem)] leading-[0.94] text-ink tracking-tight tabular-nums">
                {headlineTop}
              </div>
            )}
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold text-terracotta leading-[1.12] [text-wrap:balance]">
              {headlineMain}
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm text-ink/90">
            {highlights.map((item, idx) => (
              <li key={`${item}-${idx}`} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-olive mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {effectiveCta && onCtaClick && (
              <button
                type="button"
                onClick={onCtaClick}
                className="px-7 py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                {effectiveCta}
              </button>
            )}
            {footnote && <span className="text-xs text-muted">{footnote}</span>}
          </div>
        </div>

        {/* Right Overlapping Watermarked Server Preview Sheets */}
        <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end min-h-[300px] sm:min-h-[370px]">
          {leftSrc && (
            <div className="absolute left-2 sm:left-8 lg:left-4 top-4 w-[54%] max-w-[235px] aspect-[210/297] rounded-2xl overflow-hidden shadow-[0_18px_40px_-14px_rgba(61,48,40,0.22)] border border-[#E5D8CF] -rotate-3 bg-[#FAF5F1]">
              <img
                src={leftSrc}
                alt={`${headlineMain} preview sheet 1`}
                draggable={false}
                className="w-full h-full object-cover select-none"
              />
            </div>
          )}

          {rightSrc && (
            <div className="relative z-10 ml-auto mr-0 sm:mr-4 w-[60%] max-w-[265px] aspect-[210/297] rounded-2xl overflow-hidden shadow-[0_24px_50px_-16px_rgba(61,48,40,0.28)] border border-[#E5D8CF] rotate-2 bg-[#FAF5F1]">
              <img
                src={rightSrc}
                alt={`${headlineMain} preview sheet 2`}
                draggable={false}
                className="w-full h-full object-cover select-none"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
