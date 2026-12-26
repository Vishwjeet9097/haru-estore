import { ArtVariant } from '../types';

export function HandSparkle({ className = 'w-5 h-5 text-rose' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2c.3 4.8 1.6 7.5 6.4 9.7 1.1.5 1.1 2.1 0 2.6-4.8 2.2-6.1 4.9-6.4 9.7-.1.9-1.4.9-1.5 0-.3-4.8-1.6-7.5-6.4-9.7-1.1-.5-1.1-2.1 0-2.6C8.9 9.5 10.2 6.8 10.5 2c.1-.9 1.4-.9 1.5 0z" />
    </svg>
  );
}

export function BotanicalLeaf({ className = 'w-12 h-12 text-olive/40' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M12 52C20 34 34 20 52 12" />
      <path d="M22 38C18 30 22 22 30 22C30 30 26 36 22 38Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M36 24C36 16 44 12 50 14C48 22 42 26 36 24Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M30 42C38 40 44 34 44 26C36 28 30 34 30 42Z" fill="currentColor" fillOpacity="0.12" />
    </svg>
  );
}

interface StationeryArtProps {
  variant: ArtVariant;
  compact?: boolean;
  angleClass?: string;
}

export function StationeryArt({ variant, compact = false, angleClass = '' }: StationeryArtProps) {
  const scale = compact ? 'scale-[0.88]' : '';

  switch (variant) {
    case 'calendar-desk':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`relative w-44 sm:w-48 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line overflow-hidden transition-transform duration-300 ${angleClass || '-rotate-2'}`}>
            <div className="bg-terracotta text-card px-4 py-2.5 flex items-center justify-between">
              <span className="font-display text-sm tracking-wide">January</span>
              <span className="text-[11px] opacity-90 tabular-nums">2027</span>
            </div>
            <div className="p-3.5 bg-card">
              <div className="flex justify-center gap-6 -mt-6 mb-2">
                <span className="w-2.5 h-5 rounded-full bg-cream border border-ink/20 shadow-sm" />
                <span className="w-2.5 h-5 rounded-full bg-cream border border-ink/20 shadow-sm" />
              </div>
              <div className="grid grid-cols-7 gap-1 text-[8px] text-center text-muted mb-1.5">
                {['M','T','W','T','F','S','S'].map((d, idx) => (
                  <span key={idx}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 text-[9px] text-center tabular-nums text-ink/80">
                {Array.from({ length: 28 }, (_, i) => (
                  <span
                    key={i}
                    className={`h-4 flex items-center justify-center rounded ${
                      i === 4 || i === 17 ? 'bg-blush text-terracotta font-semibold' : ''
                    }`}
                  >
                    {i + 1}
                  </span>
                ))}
              </div>
              <div className="mt-3 pt-2 border-t border-line flex items-center justify-between">
                <span className="font-script text-base text-rose leading-none">lovely days</span>
                <HandSparkle className="w-3.5 h-3.5 text-sage" />
              </div>
            </div>
          </div>
          <div className="absolute top-3 right-5 w-10 h-3 washi-tape rotate-12 rounded-[2px]" aria-hidden="true" />
        </div>
      );

    case 'calendar-wall':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`relative w-40 sm:w-44 bg-card rounded-xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 ${angleClass || 'rotate-2'}`}>
            <div className="w-2 h-2 rounded-full bg-sage mx-auto mb-2 border border-ink/15" />
            <div className="h-14 rounded-lg bg-sage/45 flex flex-col items-center justify-center mb-3 relative overflow-hidden">
              <BotanicalLeaf className="w-14 h-14 text-olive/50" />
            </div>
            <div className="flex items-baseline justify-between mb-2">
              <span className="font-display text-sm font-semibold text-ink">April</span>
              <span className="text-[10px] text-muted tabular-nums">2027</span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 21 }, (_, i) => (
                <div key={i} className={`h-3 rounded-[2px] border border-line/70 ${i === 9 ? 'bg-blush' : 'bg-cream/60'}`} />
              ))}
            </div>
          </div>
        </div>
      );

    case 'planner-daily':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`relative w-48 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 grid grid-cols-2 gap-2.5 ${angleClass || '-rotate-1'}`}>
            <div className="space-y-1.5 border-r border-line pr-2">
              <div className="font-display text-[11px] text-terracotta font-semibold">Today</div>
              <div className="text-[8px] text-muted">Top 3 priorities</div>
              {[0, 1, 2].map((r) => (
                <div key={r} className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full border border-rose ${r === 0 ? 'bg-blush' : ''}`} />
                  <span className="h-1 flex-1 rounded bg-sage/70" />
                </div>
              ))}
              <div className="pt-2 text-[8px] text-muted">Evening note</div>
              <div className="h-8 rounded-md bg-cream/80 paper-dots border border-line/60" />
            </div>
            <div className="space-y-1.5">
              <div className="font-script text-sm text-rose leading-none">haru 하루</div>
              <div className="space-y-1.5 pt-1">
                {['08:00', '10:00', '13:00', '16:00', '19:00'].map((t, i) => (
                  <div key={t} className="flex items-center gap-1">
                    <span className="text-[7px] text-muted tabular-nums">{t}</span>
                    <span className={`h-2 flex-1 rounded-[3px] ${i === 1 ? 'bg-blush/80' : i === 3 ? 'bg-sage/60' : 'bg-cream'}`} />
                  </div>
                ))}
              </div>
              <div className="pt-1 flex gap-1 justify-end">
                {[0, 1, 2, 3].map((d) => (
                  <span key={d} className={`w-2 h-2 rounded-full ${d < 2 ? 'bg-rose/70' : 'border border-sage'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      );

    case 'planner-weekly':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-52 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 ${angleClass || 'rotate-1'}`}>
            <div className="flex items-center justify-between border-b border-line pb-1.5 mb-2.5">
              <span className="font-display text-xs text-ink">Slow Week</span>
              <span className="text-[9px] text-muted">Mon — Sun</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Note'].map((day, idx) => (
                <div
                  key={day}
                  className={`p-1.5 rounded-lg border border-line/70 h-11 ${
                    idx === 7 ? 'bg-blush/45' : 'bg-cream/60'
                  }`}
                >
                  <div className="text-[7px] font-medium text-terracotta">{day}</div>
                  <div className="mt-1 space-y-1">
                    <div className="h-[2px] w-4/5 bg-sage rounded" />
                    <div className="h-[2px] w-3/5 bg-sage/60 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case 'planner-study':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-44 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 ${angleClass || '-rotate-2'}`}>
            <div className="flex items-center gap-2 mb-2.5">
              <span className="w-6 h-6 rounded-full bg-blush flex items-center justify-center text-[11px] font-display text-terracotta">S</span>
              <div>
                <div className="font-display text-xs text-ink leading-tight">Study Pad</div>
                <div className="text-[8px] text-muted">Focus blocks</div>
              </div>
            </div>
            <div className="space-y-1.5">
              {[0.75, 0.5, 0.9, 0.4].map((w, i) => (
                <div key={i} className="space-y-0.5">
                  <div className="flex justify-between text-[7px] text-muted">
                    <span>Chapter {i + 1}</span>
                    <span className="tabular-nums">{Math.round(w * 100)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-cream overflow-hidden">
                    <div className="h-full rounded-full bg-rose/80" style={{ width: `${w * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 pt-2 border-t border-line flex justify-between text-[8px] text-olive">
              <span>25 min focus</span>
              <span>5 min tea</span>
            </div>
          </div>
        </div>
      );

    case 'ebook-stories':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`relative w-36 h-48 bg-[#EED6CA] rounded-r-xl rounded-l-[4px] shadow-[var(--shadow-polaroid)] border border-ink/10 flex flex-col justify-between p-4 ${angleClass || '-rotate-3'}`}>
            <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-terracotta/85 rounded-l-[4px]" />
            <div className="pl-2 text-[8px] text-ink/70 tracking-wide">Haru Stories</div>
            <div className="pl-2 text-center">
              <div className="w-12 h-12 rounded-full bg-card/80 mx-auto mb-2.5 flex items-center justify-center shadow-sm">
                <img src="/assets/brand/haru-icon.png" alt="" className="w-9 h-9 rounded-lg object-cover" />
              </div>
              <div className="font-display text-sm font-semibold text-ink leading-snug">
                Tales from the Paper Window
              </div>
            </div>
            <div className="pl-2 text-center font-script text-sm text-terracotta">12 bedtime tales</div>
          </div>
        </div>
      );

    case 'ebook-recipes':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`relative w-36 h-48 bg-[#E4E1D3] rounded-r-xl rounded-l-[4px] shadow-[var(--shadow-polaroid)] border border-ink/10 flex flex-col justify-between p-4 ${angleClass || 'rotate-2'}`}>
            <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-olive/80 rounded-l-[4px]" />
            <div className="pl-2 text-[8px] text-olive">Kitchen Notes</div>
            <div className="pl-2 bg-card/85 rounded-lg p-2.5 border border-line/60 text-center">
              <BotanicalLeaf className="w-9 h-9 mx-auto text-olive/60 -mb-1" />
              <div className="font-display text-xs font-semibold text-ink leading-snug">
                Warm Kitchen Sunday Notes
              </div>
            </div>
            <div className="pl-2 text-[8px] text-center text-muted">28 comforting recipes</div>
          </div>
        </div>
      );

    case 'printable-habits':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-44 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 paper-dots ${angleClass || 'rotate-1'}`}>
            <div className="font-display text-xs text-ink mb-0.5">Habit Garden</div>
            <div className="text-[8px] text-muted mb-2.5">Tiny daily checks</div>
            {['Read 15 min', 'Drink water', 'Evening stretch', 'Fresh air'].map((label, r) => (
              <div key={label} className="flex items-center justify-between gap-2 py-1 border-b border-line/50 last:border-0">
                <span className="text-[8px] text-ink/80 truncate">{label}</span>
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((c) => (
                    <span
                      key={c}
                      className={`w-2.5 h-2.5 rounded-full ${
                        (r + c) % 3 === 0 ? 'bg-olive/70' : c < 3 ? 'bg-rose/60' : 'bg-cream border border-sage'
                      }`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'printable-stickers':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-44 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3 grid grid-cols-3 gap-2 ${angleClass || '-rotate-2'}`}>
            <div className="h-11 rounded-xl bg-blush/80 flex items-center justify-center text-terracotta font-script text-sm shadow-sm">tea</div>
            <div className="h-11 rounded-full bg-sage/75 flex items-center justify-center"><HandSparkle className="w-5 h-5 text-olive" /></div>
            <div className="h-11 rounded-xl bg-cream border border-line flex items-center justify-center text-[9px] font-display text-ink">2027</div>
            <div className="h-11 rounded-full bg-[#F5E0D3] flex items-center justify-center"><img src="/assets/brand/haru-icon.png" alt="" className="w-8 h-8 rounded-lg" /></div>
            <div className="h-11 rounded-xl bg-[#E7E4D8] flex items-center justify-center"><BotanicalLeaf className="w-7 h-7 text-olive" /></div>
            <div className="h-11 rounded-full bg-rose/25 flex items-center justify-center text-[9px] text-terracotta font-medium">rest</div>
            <div className="col-span-3 pt-1 flex items-center justify-between text-[8px] text-muted px-1">
              <span>64 cut-ready PNGs</span>
              <span>300 DPI</span>
            </div>
          </div>
        </div>
      );

    case 'printable-gratitude':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-44 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-4 ${angleClass || 'rotate-2'}`}>
            <div className="font-script text-lg text-rose leading-none mb-1">gentle morning</div>
            <div className="font-display text-xs text-ink mb-3">Today I am grateful for…</div>
            <div className="space-y-2.5">
              <div className="h-[1px] bg-sage" />
              <div className="h-[1px] bg-sage" />
              <div className="h-[1px] bg-sage" />
            </div>
            <div className="mt-4 pt-2 border-t border-line text-[8px] text-muted flex justify-between">
              <span>Mood: warm</span>
              <span>하루</span>
            </div>
          </div>
        </div>
      );

    case 'bundle-2027':
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className="relative w-56 h-44">
            <div className="absolute left-0 top-5 w-32 h-36 bg-[#ECE9DD] rounded-xl border border-line shadow-md -rotate-6 p-2.5 flex flex-col justify-between">
              <span className="font-display text-[10px] text-olive">Wall 2027</span>
              <div className="grid grid-cols-4 gap-1">
                {Array.from({ length: 12 }, (_, i) => (
                  <span key={i} className="h-2.5 rounded-[2px] bg-card" />
                ))}
              </div>
            </div>
            <div className="absolute right-0 top-3 w-32 h-36 bg-blush rounded-xl border border-line shadow-md rotate-6 p-2.5 flex flex-col justify-between">
              <span className="text-[9px] text-terracotta font-medium">64 Stickers</span>
              <div className="grid grid-cols-2 gap-1.5">
                <span className="h-6 rounded-full bg-card/90" />
                <span className="h-6 rounded-lg bg-sage/80" />
              </div>
            </div>
            <div className="absolute left-1/2 -translate-x-1/2 top-0 w-36 h-40 bg-card rounded-2xl border border-line shadow-[var(--shadow-polaroid)] p-3 flex flex-col justify-between z-10">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs text-terracotta font-semibold">Haru 2027</span>
                <HandSparkle className="w-3.5 h-3.5 text-rose" />
              </div>
              <div className="text-center">
                <img src="/assets/brand/haru-icon.png" alt="" className="w-11 h-11 rounded-xl mx-auto mb-1.5" />
                <div className="font-display text-[11px] text-ink">Complete Set</div>
                <div className="text-[8px] text-muted">5 Digital Packs</div>
              </div>
              <div className="text-center text-[8px] text-olive font-medium border-t border-line pt-1.5">
                Save 35% together
              </div>
            </div>
          </div>
        </div>
      );

    case 'freebie-checklist':
    default:
      return (
        <div className={`relative w-full h-full flex items-center justify-center p-4 ${scale}`}>
          <div className={`w-44 bg-card rounded-2xl shadow-[var(--shadow-polaroid)] border border-line p-3.5 ${angleClass || '-rotate-1'}`}>
            <div className="w-9 h-3 washi-tape mx-auto -mt-5 mb-2 rounded-[2px]" />
            <div className="font-display text-xs text-terracotta mb-0.5">2027 Gentle Start</div>
            <div className="text-[8px] text-muted mb-2.5">Free printable sheet</div>
            {['Pick 3 soft goals', 'Print January card', 'Make a cozy corner', 'Rest on Sunday'].map((t, i) => (
              <div key={t} className="flex items-center gap-2 py-1">
                <span className={`w-2.5 h-2.5 rounded-[3px] border border-terracotta/60 ${i === 0 ? 'bg-blush' : ''}`} />
                <span className="text-[9px] text-ink/85">{t}</span>
              </div>
            ))}
          </div>
        </div>
      );
  }
}

export function HeroStationeryCollage() {
  return (
    <div className="relative w-full min-h-[380px] sm:min-h-[450px] rounded-[28px] bg-[#F4E6DD] paper-dots border border-line p-6 sm:p-8 flex items-center justify-center overflow-hidden">
      <BotanicalLeaf className="absolute -bottom-4 -left-4 w-32 h-32 text-olive/25 rotate-12 pointer-events-none" />
      <HandSparkle className="absolute top-6 right-8 w-6 h-6 text-rose/70 pointer-events-none" />
      <HandSparkle className="absolute bottom-12 right-12 w-4 h-4 text-sage pointer-events-none" />

      {/* Left Polaroid: Korean Words Coloring Book */}
      <div className="hidden sm:block absolute left-5 top-8 w-44 bg-card p-2 pb-5 rounded-xl shadow-[var(--shadow-polaroid)] -rotate-6 border border-line">
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-12 h-4 washi-tape rotate-2 rounded-[2px]" />
        <img
          src="/src/assets/images/haru_korean_coloring_cover_1798214030602.jpg"
          alt="Original Haru Hangul colouring book cover illustration"
          className="w-full h-32 object-cover rounded-lg"
          referrerPolicy="no-referrer"
        />
        <div className="pt-2 text-center font-script text-lg text-muted leading-none">kids hangul</div>
      </div>

      {/* Center Hero Polaroid: 2027 Animal Friends Calendar */}
      <div className="relative z-10 w-60 sm:w-64 bg-card p-3 pb-6 rounded-2xl shadow-[var(--shadow-polaroid)] border border-line rotate-1 haru-card-hover">
        <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 washi-tape -rotate-3 rounded-[2px]" />
        <img
          src="/src/assets/images/haru_2027_animal_calendar_1798214032812.jpg"
          alt="Original 2027 pastel woodland animal calendar preview"
          className="w-full h-64 object-cover rounded-xl"
          referrerPolicy="no-referrer"
        />
        <div className="pt-3 px-1 flex items-center justify-between">
          <span className="font-display text-sm text-ink">2027 Calendar</span>
          <span className="font-script text-lg text-rose leading-none">haru</span>
        </div>
      </div>

      {/* Right Polaroid: Kawaii Colouring Book */}
      <div className="hidden sm:block absolute right-5 bottom-7 w-40 bg-card p-2 pb-5 rounded-xl shadow-[var(--shadow-polaroid)] rotate-6 border border-line z-20">
        <img
          src="/src/assets/images/haru_kawaii_colouring_flatlay_1798214030473.jpg"
          alt="Original pastel kawaii colouring book flat-lay"
          className="w-full h-32 object-cover rounded-lg"
          referrerPolicy="no-referrer"
        />
        <div className="pt-2 text-center font-script text-base text-olive leading-none">kawaii art</div>
      </div>
    </div>
  );
}
