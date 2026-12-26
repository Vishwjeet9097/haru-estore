import { Check } from 'lucide-react';
import { Product } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';

const PREVIEW_BASE = '/api/v1/previews/2027-pastel-friends-calendar';

/**
 * Wide 16:9 Featured Product Banner for 2027 Pastel Friends Calendar.
 * Uses exclusively server-burned low-resolution watermarked preview JPEGs
 * so clean unwatermarked originals never reach the browser.
 */
export function CalendarWideBanner({
  product,
  brandName = 'Haru',
  koreanName = '하루',
  ctaLabel,
  onCtaClick,
}: {
  product: Product;
  brandName?: string;
  koreanName?: string;
  ctaLabel?: string;
  onCtaClick?: () => void;
}) {
  if (product.bannerUrl) {
    return (
      <div className="relative w-full rounded-[28px] overflow-hidden border border-line shadow-[var(--shadow-soft)] aspect-[16/9]">
        <img
          src={resolveMediaUrl(product.bannerUrl)}
          alt={`${product.title} banner`}
          className="w-full h-full object-cover select-none"
          draggable={false}
          referrerPolicy="no-referrer"
        />
        {ctaLabel && onCtaClick && (
          <button
            type="button"
            onClick={onCtaClick}
            className="absolute bottom-5 left-5 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-md cursor-pointer"
          >
            {ctaLabel}
          </button>
        )}
      </div>
    );
  }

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
            <span>Featured release</span>
            <span aria-hidden="true">·</span>
            <span>{brandName} ({koreanName})</span>
            <span aria-hidden="true">·</span>
            <span>A4 + US Letter</span>
          </div>

          <div className="space-y-1.5">
            <div className="font-sans font-extrabold text-[clamp(3rem,5.8vw,4.75rem)] leading-[0.94] text-ink tracking-tight tabular-nums">
              2027
            </div>
            <h2 className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-semibold text-terracotta leading-[1.12] [text-wrap:balance]">
              Pastel Friends Calendar
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm text-ink/90">
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-olive mt-0.5 shrink-0" />
              <span><strong>14 print-ready pages</strong> — Cover, Year at a Glance &amp; 12 months</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-olive mt-0.5 shrink-0" />
              <span><strong>Notes &amp; Goals</strong> room on every monthly spread</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-olive mt-0.5 shrink-0" />
              <span>Exact calculated 2027 dates with embedded Hangul font</span>
            </li>
          </ul>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {ctaLabel && onCtaClick && (
              <button
                type="button"
                onClick={onCtaClick}
                className="px-7 py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer whitespace-nowrap"
              >
                {ctaLabel}
              </button>
            )}
            <span className="text-xs text-muted">
              Print at 100% actual size · Sunday start
            </span>
          </div>
        </div>

        {/* Right Overlapping Watermarked Server Preview Sheets */}
        <div className="lg:col-span-6 relative flex items-center justify-center lg:justify-end min-h-[300px] sm:min-h-[370px]">
          <div className="absolute left-2 sm:left-8 lg:left-4 top-4 w-[54%] max-w-[235px] aspect-[210/297] rounded-2xl overflow-hidden shadow-[0_18px_40px_-14px_rgba(61,48,40,0.22)] border border-[#E5D8CF] -rotate-3 bg-[#FAF5F1]">
            <img
              src={resolveMediaUrl(`${PREVIEW_BASE}/2`)}
              alt="2027 Year at a Glance watermarked preview"
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          </div>

          <div className="relative z-10 ml-auto mr-0 sm:mr-4 w-[60%] max-w-[265px] aspect-[210/297] rounded-2xl overflow-hidden shadow-[0_24px_50px_-16px_rgba(61,48,40,0.28)] border border-[#E5D8CF] rotate-2 bg-[#FAF5F1]">
            <img
              src={resolveMediaUrl(`${PREVIEW_BASE}/3`)}
              alt="January 2027 watermarked preview"
              draggable={false}
              className="w-full h-full object-cover select-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
