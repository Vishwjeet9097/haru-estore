import {
  BookOpen,
  Calendar,
  Check,
  Heart,
  Layers,
  Palette,
  Sparkles,
  Target,
  Clock,
} from 'lucide-react';
import { Product } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { StationeryArt } from './StationeryArt';

interface PortraitProductBannerProps {
  product: Product;
  brandName?: string;
  compact?: boolean;
}

interface BannerFeature {
  label: string;
  subLabel: string;
  Icon: typeof Target;
}

function splitTitleLines(title: string): [string, string] {
  const cleaned = title.replace(/\s*2027(?:[-–]28)?\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length <= 1) return [cleaned.toUpperCase(), 'EDITION'];
  if (words.length === 2) return [words[0].toUpperCase(), words[1].toUpperCase()];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' ').toUpperCase(), words.slice(mid).join(' ').toUpperCase()];
}

function getBannerMeta(product: Product): {
  yearPill: string;
  rhythmPill: string;
  tagline: string;
  features: BannerFeature[];
} {
  if (product.category === 'planners') {
    return {
      yearPill: product.title.includes('2027') ? '2027' : 'PRINTABLE',
      rhythmPill: 'PLAN · ORGANIZE · ACHIEVE',
      tagline: 'Your Year, Your Plan',
      features: [
        { label: 'Yearly', subLabel: 'Goals', Icon: Target },
        { label: 'Monthly', subLabel: 'Planning', Icon: Calendar },
        { label: 'Habit', subLabel: 'Trackers', Icon: Check },
        { label: 'Weekly', subLabel: 'Plans', Icon: Layers },
        { label: 'Daily', subLabel: 'Plans', Icon: Clock },
      ],
    };
  }
  if (product.category === 'calendars-2027') {
    return {
      yearPill: product.title.includes('2027-28') || product.title.includes('2027–28') ? '2027–28' : '2027',
      rhythmPill: 'DATED · VERIFIED · PRINTABLE',
      tagline: 'Calm Days All Year',
      features: [
        { label: 'Exact 2027', subLabel: 'Dates', Icon: Calendar },
        { label: 'Monday', subLabel: 'Grid Start', Icon: Layers },
        { label: 'A4 & US', subLabel: 'Letter PDF', Icon: BookOpen },
        { label: 'Original', subLabel: 'Art Style', Icon: Palette },
        { label: 'Instant', subLabel: 'Download', Icon: Sparkles },
      ],
    };
  }
  if (product.category === 'kids-learning') {
    return {
      yearPill: `AGES ${product.ageGroup || '3–8'}`,
      rhythmPill: 'LEARN · TRACE · PRACTICE',
      tagline: 'Gentle First Steps',
      features: [
        { label: 'Kid-Safe', subLabel: 'Layouts', Icon: Heart },
        { label: 'Guided', subLabel: 'Practice', Icon: Target },
        { label: 'Easy to', subLabel: 'Print', Icon: BookOpen },
        { label: 'Calm', subLabel: 'Colours', Icon: Palette },
        { label: 'Skill', subLabel: 'Builders', Icon: Check },
      ],
    };
  }
  return {
    yearPill: product.pages > 1 ? `${product.pages} PAGES` : 'DIGITAL',
    rhythmPill: 'READ · CREATE · UNWIND',
    tagline: 'Little Things for Lovely Days',
    features: [
      { label: 'Original', subLabel: 'Edition', Icon: Sparkles },
      { label: 'Crisp PDF', subLabel: 'Ready', Icon: BookOpen },
      { label: 'Calm', subLabel: 'Design', Icon: Palette },
      { label: 'Easy', subLabel: 'Printing', Icon: Layers },
      { label: 'Instant', subLabel: 'Access', Icon: Check },
    ],
  };
}

/**
 * Original Haru Portrait Product Banner built in pure HTML/CSS/SVG
 * following the user's layout reference (title + accent dashes, year pill,
 * central cover, 5 fanned real preview pages, 5 feature icons, script tagline).
 * Never embeds any reference image. Uses an admin-uploaded portrait banner when set.
 */
export function PortraitProductBanner({
  product,
  brandName = 'Haru',
  compact = false,
}: PortraitProductBannerProps) {
  if (product.portraitBannerUrl) {
    return (
      <div className="relative w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-line bg-cream shadow-[var(--shadow-soft)]">
        <img
          src={resolveMediaUrl(product.portraitBannerUrl)}
          alt={`${product.title} portrait showcase banner`}
          loading="lazy"
          draggable={false}
          className="w-full h-full object-contain bg-cream select-none"
        />
      </div>
    );
  }

  const [line1, line2] = splitTitleLines(product.title);
  const meta = getBannerMeta(product);
  const coverUrl = product.imageUrl || product.previewPages?.[0]?.imageUrl;
  const pageThumbs = (product.previewPages || [])
    .slice(1, 6)
    .map((p) => ({ label: p.label, url: p.imageUrl }));

  // Ensure exactly 5 fanned slots around the cover
  const slots = [0, 1, 2, 3, 4].map((idx) => pageThumbs[idx] || { label: `Page ${idx + 2}`, url: undefined });

  return (
    <div
      className={`relative w-full aspect-[4/5] rounded-[24px] overflow-hidden border border-line bg-[#FAF5F1] text-ink flex flex-col justify-between shadow-[var(--shadow-soft)] select-none ${
        compact ? 'p-4 sm:p-5' : 'p-6 sm:p-8'
      }`}
      aria-label={`${product.title} — ${meta.tagline}`}
    >
      {/* Subtle organic blush corner blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-12 w-40 h-40 rounded-full bg-blush/55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/4 -right-16 w-48 h-64 rounded-full bg-blush/45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-14 w-44 h-44 rounded-full bg-sage/35"
      />

      {/* Top Title + Radial Accent Dashes + Year Pill + Rhythm Pill */}
      <div className="relative z-10 text-center space-y-2.5">
        <div className="inline-flex items-center justify-center gap-2.5 sm:gap-4 max-w-full">
          {/* Left radial accent lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 28 56"
            className="w-5 h-10 sm:w-7 sm:h-12 shrink-0 text-rose"
          >
            <line x1="6" y1="6" x2="24" y2="16" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="2" y1="28" x2="22" y2="28" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="6" y1="50" x2="24" y2="40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          </svg>

          <div className="min-w-0 leading-[0.95]">
            <div
              className={`font-display font-bold tracking-tight text-ink truncate ${
                compact ? 'text-xl sm:text-2xl' : 'text-[28px] sm:text-[38px]'
              }`}
            >
              {line1}
            </div>
            <div
              className={`font-display font-bold tracking-tight text-rose truncate ${
                compact ? 'text-lg sm:text-xl' : 'text-[24px] sm:text-[34px]'
              }`}
            >
              {line2}
            </div>
          </div>

          {/* Right radial accent lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 28 56"
            className="w-5 h-10 sm:w-7 sm:h-12 shrink-0 text-rose"
          >
            <line x1="22" y1="6" x2="4" y2="16" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="26" y1="28" x2="6" y2="28" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="22" y1="50" x2="4" y2="40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
          </svg>
        </div>

        {/* Year pill with horizontal hairlines */}
        <div className="flex items-center justify-center gap-3 px-2">
          <span aria-hidden="true" className="h-[1.5px] flex-1 max-w-[80px] bg-ink/70" />
          <span className="rounded-full bg-blush px-5 py-1 text-xs sm:text-sm font-semibold tracking-[0.18em] text-ink tabular-nums">
            {meta.yearPill}
          </span>
          <span aria-hidden="true" className="h-[1.5px] flex-1 max-w-[80px] bg-ink/70" />
        </div>

        {/* Subtitle blush pill */}
        <div className="inline-block rounded-full bg-blush/85 px-4 sm:px-6 py-1 text-[9px] sm:text-[10px] font-semibold tracking-[0.18em] text-ink/90 uppercase">
          {meta.rhythmPill}
        </div>
      </div>

      {/* Center Collage: 5 real preview pages fanned behind the central front cover */}
      <div className="relative z-10 flex-1 my-3 sm:my-4 flex items-center justify-center min-h-[210px]">
        {/* Top-left page */}
        <div className="absolute left-0 sm:left-1 top-2 w-[31%] aspect-[3/4] -rotate-6 rounded-lg bg-card border border-line/80 shadow-md overflow-hidden">
          {slots[0].url ? (
            <img src={resolveMediaUrl(slots[0].url)} alt={slots[0].label} loading="lazy" draggable={false} className="w-full h-full object-contain bg-white" />
          ) : (
            <div className="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted">
              <span className="font-semibold text-ink truncate">{slots[0].label}</span>
              <div className="space-y-1">
                <div className="h-1.5 rounded bg-blush/70 w-full" />
                <div className="h-1 rounded bg-cream w-4/5" />
                <div className="h-1 rounded bg-cream w-3/4" />
              </div>
              <span className="text-[7px] text-rose">{brandName}</span>
            </div>
          )}
        </div>

        {/* Top-center page tucked behind cover */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[30%] aspect-[3/4] rounded-lg bg-card border border-line/80 shadow-md overflow-hidden">
          {slots[1].url ? (
            <img src={resolveMediaUrl(slots[1].url)} alt={slots[1].label} loading="lazy" draggable={false} className="w-full h-full object-contain bg-white" />
          ) : (
            <div className="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted">
              <span className="font-semibold text-ink truncate">{slots[1].label}</span>
              <div className="grid grid-cols-2 gap-1">
                <div className="h-5 rounded bg-blush/50" />
                <div className="h-5 rounded bg-sage/45" />
              </div>
              <span className="text-[7px] text-rose">{brandName}</span>
            </div>
          )}
        </div>

        {/* Top-right page */}
        <div className="absolute right-0 sm:right-1 top-2 w-[31%] aspect-[3/4] rotate-6 rounded-lg bg-card border border-line/80 shadow-md overflow-hidden">
          {slots[2].url ? (
            <img src={resolveMediaUrl(slots[2].url)} alt={slots[2].label} loading="lazy" draggable={false} className="w-full h-full object-contain bg-white" />
          ) : (
            <div className="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted">
              <span className="font-semibold text-ink truncate">{slots[2].label}</span>
              <div className="grid grid-cols-4 gap-0.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="h-2.5 rounded-[2px] bg-cream border border-line/50" />
                ))}
              </div>
              <span className="text-[7px] text-rose">{brandName}</span>
            </div>
          )}
        </div>

        {/* Bottom-left page */}
        <div className="absolute left-0 sm:left-2 bottom-0 w-[30%] aspect-[3/4] -rotate-3 rounded-lg bg-card border border-line/80 shadow-md overflow-hidden">
          {slots[3].url ? (
            <img src={resolveMediaUrl(slots[3].url)} alt={slots[3].label} loading="lazy" draggable={false} className="w-full h-full object-contain bg-white" />
          ) : (
            <div className="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted">
              <span className="font-semibold text-ink truncate">{slots[3].label}</span>
              <div className="space-y-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-1.5 rounded bg-sage/40" />
                ))}
              </div>
              <span className="text-[7px] text-rose">{brandName}</span>
            </div>
          )}
        </div>

        {/* Bottom-right page */}
        <div className="absolute right-0 sm:right-2 bottom-0 w-[30%] aspect-[3/4] rotate-3 rounded-lg bg-card border border-line/80 shadow-md overflow-hidden">
          {slots[4].url ? (
            <img src={resolveMediaUrl(slots[4].url)} alt={slots[4].label} loading="lazy" draggable={false} className="w-full h-full object-contain bg-white" />
          ) : (
            <div className="w-full h-full p-2 flex flex-col justify-between bg-card text-[8px] text-muted">
              <span className="font-semibold text-ink truncate">{slots[4].label}</span>
              <div className="space-y-1">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-1.5 rounded bg-blush/55" />
                ))}
              </div>
              <span className="text-[7px] text-rose">{brandName}</span>
            </div>
          )}
        </div>

        {/* Front central cover */}
        <div className="relative z-10 w-[44%] aspect-[3/4] mt-6 rounded-xl bg-white border border-line shadow-[0_20px_42px_-14px_rgba(61,48,40,0.34)] overflow-hidden flex items-center justify-center">
          {coverUrl ? (
            <img
              src={resolveMediaUrl(coverUrl)}
              alt={`${product.title} cover`}
              loading="lazy"
              draggable={false}
              className="w-full h-full object-contain bg-white"
            />
          ) : (
            <div className={`w-full h-full flex items-center justify-center ${product.accentBg}`}>
              <StationeryArt variant={product.art} />
            </div>
          )}
        </div>
      </div>

      {/* Bottom 5 Feature Icons + Script Tagline */}
      <div className="relative z-10 space-y-2 pt-1">
        <div className="grid grid-cols-5 divide-x divide-ink/15 items-start">
          {meta.features.map(({ label, subLabel, Icon }) => (
            <div key={`${label}-${subLabel}`} className="px-1 flex flex-col items-center text-center gap-1">
              <span
                className={`rounded-full bg-blush text-ink inline-flex items-center justify-center ${
                  compact ? 'w-7 h-7' : 'w-9 h-9 sm:w-10 sm:h-10'
                }`}
              >
                <Icon className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-[18px] sm:h-[18px]'} strokeWidth={1.9} aria-hidden="true" />
              </span>
              <span className="text-[9px] sm:text-[10px] font-medium text-ink leading-tight">
                {label}
                <br />
                {subLabel}
              </span>
            </div>
          ))}
        </div>

        <p className={`text-center font-script text-ink leading-none pt-0.5 ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>
          {meta.tagline}
        </p>
      </div>
    </div>
  );
}
