import React, { useEffect, useState } from 'react';
import { Check, Copy, Gift, Mail, Sparkles, X } from 'lucide-react';
import { CuteSticker } from './CuteStickers';
import { WelcomeCouponInfo, claimWelcomeCoupon, fetchWelcomeCoupon } from '../utils/api';
import { showAppToast } from '../utils/toast';
import { formatINR } from '../utils/storage';

const DISMISS_KEY = 'haru_welcome_popup_dismissed_v1';
const CLAIMED_KEY = 'haru_welcome_popup_claimed_v1';

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)', tz: ['Asia/Kolkata', 'Asia/Calcutta'] },
  { code: '+1', label: 'USA / Canada (+1)', tz: ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Toronto'] },
  { code: '+44', label: 'UK (+44)', tz: ['Europe/London'] },
  { code: '+61', label: 'Australia (+61)', tz: ['Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth'] },
  { code: '+65', label: 'Singapore (+65)', tz: ['Asia/Singapore'] },
  { code: '+81', label: 'Japan (+81)', tz: ['Asia/Tokyo'] },
  { code: '+82', label: 'South Korea (+82)', tz: ['Asia/Seoul'] },
  { code: '+49', label: 'Germany (+49)', tz: ['Europe/Berlin'] },
  { code: '+33', label: 'France (+33)', tz: ['Europe/Paris'] },
  { code: '+971', label: 'UAE (+971)', tz: ['Asia/Dubai'] },
  { code: '+64', label: 'New Zealand (+64)', tz: ['Pacific/Auckland'] },
  { code: '+60', label: 'Malaysia (+60)', tz: ['Asia/Kuala_Lumpur'] },
];

function detectCountryCode(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const match = COUNTRY_CODES.find((c) => c.tz.includes(tz));
    if (match) return match.code;
    const lang = (navigator.language || '').toUpperCase();
    if (lang.includes('US') || lang.includes('CA')) return '+1';
    if (lang.includes('GB')) return '+44';
    if (lang.includes('AU')) return '+61';
    if (lang.includes('SG')) return '+65';
    if (lang.includes('JP')) return '+81';
    if (lang.includes('KR')) return '+82';
    if (lang.includes('DE')) return '+49';
    if (lang.includes('FR')) return '+33';
  } catch {
    // Default safely
  }
  return '+91';
}

interface WelcomeCouponModalProps {
  disabled?: boolean;
}

export function WelcomeCouponModal({ disabled = false }: WelcomeCouponModalProps) {
  const [coupon, setCoupon] = useState<WelcomeCouponInfo | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'offer' | 'form' | 'done'>('offer');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState(() => detectCountryCode());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneMessage, setDoneMessage] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (disabled) return;
    if (typeof window === 'undefined') return;
    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || 0);
    const alreadyClaimed = window.localStorage.getItem(CLAIMED_KEY) === '1';
    if (alreadyClaimed) return;
    // Wait 24h before showing again if dismissed
    if (dismissedAt && Date.now() - dismissedAt < 24 * 60 * 60 * 1000) return;

    let cancelled = false;
    let timer: number | undefined;

    fetchWelcomeCoupon()
      .then(({ coupon: c }) => {
        if (cancelled || !c) return;
        setCoupon(c);
        timer = window.setTimeout(() => {
          if (!cancelled) setOpen(true);
        }, 3200);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [disabled]);

  if (!open || !coupon || disabled) return null;

  const handleClose = () => {
    setOpen(false);
    if (step !== 'done') {
      try {
        window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {}
    }
  };

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() && phone.replace(/[^0-9]/g, '').length < 6) {
      setError('Please enter your email address or phone number so we can unlock your welcome gift.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await claimWelcomeCoupon({
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        countryCode,
      });
      setDoneMessage(res.message);
      setStep('done');
      try {
        window.localStorage.setItem(CLAIMED_KEY, '1');
      } catch {}
      showAppToast(res.message, { sticker: 'bear', title: 'Welcome gift unlocked!' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim coupon. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(coupon.code).catch(() => {});
    setCopied(true);
    showAppToast(`Copied ${coupon.code} to clipboard!`, { sticker: 'butterfly', title: 'Code copied' });
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[3px] animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-coupon-title"
    >
      <div className="relative w-full max-w-md rounded-[32px] bg-[#FFFBF7] border border-line shadow-[0_24px_70px_rgba(61,48,40,0.22)] overflow-hidden">
        {/* Soft pastel corner accents */}
        <div className="pointer-events-none absolute -top-12 -left-12 w-36 h-36 rounded-full bg-blush/60 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -right-12 w-36 h-36 rounded-full bg-sage/50 blur-2xl" />

        <button
          type="button"
          onClick={handleClose}
          aria-label="Close welcome gift popup"
          className="absolute top-4 right-4 z-10 p-2 rounded-full bg-card/80 border border-line text-muted hover:text-ink cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative p-7 sm:p-8 text-center space-y-5">
          {/* Cute floating sticker pair */}
          <div className="flex items-end justify-center gap-1 pt-1">
            <CuteSticker kind="butterfly" size={36} fluttering className="-rotate-12 mb-3" />
            <CuteSticker kind={step === 'done' ? 'panda' : 'bear'} size={82} className="drop-shadow-sm" />
            <CuteSticker kind="cat" size={36} className="rotate-12 mb-3" />
          </div>

          {step === 'offer' && (
            <>
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blush/70 border border-terracotta/25 text-[11px] font-semibold text-terracotta">
                  <Gift className="w-3.5 h-3.5" />
                  First-time welcome gift
                </span>
                <h2 id="welcome-coupon-title" className="font-display text-3xl font-semibold text-ink leading-tight">
                  Take {coupon.discountPercent}% off your first order!
                </h2>
                <p className="text-xs sm:text-sm text-muted leading-relaxed">
                  {coupon.description}
                  {coupon.minOrder > 0 ? ` Valid on orders of ${formatINR(coupon.minOrder)}+.` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep('form')}
                className="w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-semibold hover:bg-terracotta-dark transition-colors shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Claim my {coupon.discountPercent}% coupon</span>
              </button>

              <button
                type="button"
                onClick={handleClose}
                className="text-xs text-muted hover:text-ink underline underline-offset-4 cursor-pointer"
              >
                Maybe later
              </button>
            </>
          )}

          {step === 'form' && (
            <form onSubmit={(e) => void handleClaim(e)} className="space-y-4 text-left">
              <div className="text-center space-y-1">
                <h2 id="welcome-coupon-title" className="font-display text-2xl font-semibold text-ink">
                  Where should we send it?
                </h2>
                <p className="text-xs text-muted">
                  Enter your email (we&apos;ll send a lovely coupon card) or your phone number. One-time gift per visitor.
                </p>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-ink font-medium flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-terracotta" />
                  Email address
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                />
              </label>

              <div className="space-y-1 text-xs">
                <span className="text-ink font-medium">Phone / WhatsApp (optional)</span>
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country code"
                    className="w-[125px] shrink-0 rounded-full bg-card border border-line px-3 py-2.5 text-xs text-ink focus:outline-none focus:border-terracotta"
                  >
                    {COUNTRY_CODES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98765 43210"
                    className="flex-1 min-w-0 rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
                  />
                </div>
              </div>

              {error && (
                <p className="text-xs text-terracotta bg-[#FDF2F0] border border-terracotta/30 rounded-2xl px-3.5 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-semibold hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Unlocking your gift…' : 'Send me my coupon'}
              </button>
            </form>
          )}

          {step === 'done' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h2 id="welcome-coupon-title" className="font-display text-2xl font-semibold text-ink">
                  Yay, your gift is ready!
                </h2>
                <p className="text-xs text-muted leading-relaxed">{doneMessage}</p>
              </div>

              <div className="rounded-2xl bg-card border-2 border-dashed border-terracotta/50 p-4 space-y-2">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                  One-time welcome code
                </div>
                <div className="font-mono text-2xl font-bold tracking-[0.18em] text-terracotta">
                  {coupon.code}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-olive" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy code'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full py-3 rounded-full bg-olive text-white text-sm font-semibold hover:opacity-90 cursor-pointer"
              >
                Start browsing Vishu eStore
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
