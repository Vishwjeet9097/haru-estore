import { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { adminFetchPaymentMode, adminSwitchPaymentMode } from '../utils/api';
import { showAppToast } from '../utils/toast';
import { CuteSticker } from './CuteStickers';
import { ButtonSpinner } from './Skeletons';

/**
 * Compact header toggle to switch Razorpay between TEST and LIVE mode,
 * protected by a cute theme-styled confirmation modal.
 */
export function AdminPaymentModeToggle() {
  const [mode, setMode] = useState<'test' | 'live'>('test');
  const [testConfigured, setTestConfigured] = useState(true);
  const [liveConfigured, setLiveConfigured] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<'test' | 'live' | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    adminFetchPaymentMode()
      .then((res) => {
        setMode(res.mode);
        setTestConfigured(res.testConfigured);
        setLiveConfigured(res.liveConfigured);
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(false);
      });
  }, []);

  if (!loaded) return null;

  const isLive = mode === 'live';
  const nextMode: 'test' | 'live' = isLive ? 'test' : 'live';

  const handleConfirm = async () => {
    if (!pendingTarget || switching) return;
    setSwitching(true);
    try {
      const res = await adminSwitchPaymentMode(pendingTarget);
      setMode(res.mode);
      setTestConfigured(res.testConfigured);
      setLiveConfigured(res.liveConfigured);
      setPendingTarget(null);
      showAppToast(
        res.mode === 'live'
          ? 'Razorpay is now in LIVE mode. Real payments are active!'
          : 'Razorpay switched safely to TEST mode.',
        {
          title: res.mode === 'live' ? 'Live mode active' : 'Test mode active',
          tone: res.mode === 'live' ? 'warning' : 'success',
        }
      );
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not switch payment mode.', {
        tone: 'error',
        title: 'Switch blocked',
      });
    } finally {
      setSwitching(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setPendingTarget(nextMode)}
        title={`Switch Razorpay from ${mode.toUpperCase()} to ${nextMode.toUpperCase()}`}
        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-[11px] font-semibold transition-all cursor-pointer shrink-0 shadow-[var(--shadow-soft)] ${
          isLive
            ? 'bg-[#EAF6ED] border-[#5B8E66]/40 text-[#2E5D38] hover:bg-[#DCF0E1]'
            : 'bg-[#FFF5E2] border-[#C69749]/45 text-[#7A5616] hover:bg-[#FCECC9]'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${isLive ? 'bg-[#3D8B50]' : 'bg-[#C69749]'}`}
          aria-hidden="true"
        />
        <span className="uppercase tracking-wider">{isLive ? 'Live Pay' : 'Test Pay'}</span>
      </button>

      {pendingTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm payment mode switch"
          className="fixed inset-0 z-[140] bg-ink/45 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-soft"
          onClick={() => !switching && setPendingTarget(null)}
        >
          <div
            className="relative w-full max-w-md rounded-[28px] bg-surface border border-border-token p-6 sm:p-7 text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={switching}
              onClick={() => setPendingTarget(null)}
              aria-label="Close modal"
              className="absolute top-4 right-4 p-1.5 rounded-full text-muted hover:bg-background cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex justify-center">
              <CuteSticker kind={pendingTarget === 'live' ? 'bear' : 'bunny'} size={62} />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-1 text-primary text-[11px] font-semibold">
              {pendingTarget === 'live' ? (
                <ShieldAlert className="w-3.5 h-3.5" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>Razorpay Mode Switch</span>
            </div>

            <h3 className="font-display text-2xl font-semibold text-text">
              {pendingTarget === 'live'
                ? 'Switch to LIVE payments?'
                : 'Switch back to TEST mode?'}
            </h3>

            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              {pendingTarget === 'live'
                ? 'Customers will be charged REAL money via Razorpay live keys. Make sure your checkout and emails are tested first!'
                : 'Checkout will use Razorpay test keys only — no real cards or UPI accounts will be charged.'}
            </p>

            {pendingTarget === 'live' && !liveConfigured && (
              <div className="rounded-xl bg-[#FDF2F0] border border-primary/40 px-3.5 py-2.5 text-xs text-primary">
                Add <strong>RAZORPAY_LIVE_KEY_ID</strong> and <strong>RAZORPAY_LIVE_KEY_SECRET</strong> to backend <code>.env</code> before switching live.
              </div>
            )}
            {pendingTarget === 'test' && !testConfigured && (
              <div className="rounded-xl bg-[#FDF2F0] border border-primary/40 px-3.5 py-2.5 text-xs text-primary">
                Add <strong>RAZORPAY_TEST_KEY_ID</strong> and <strong>RAZORPAY_TEST_KEY_SECRET</strong> to backend <code>.env</code> first.
              </div>
            )}

            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => setPendingTarget(null)}
                className="px-5 py-2.5 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  switching ||
                  (pendingTarget === 'live' && !liveConfigured) ||
                  (pendingTarget === 'test' && !testConfigured)
                }
                onClick={() => void handleConfirm()}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark transition-colors cursor-pointer disabled:opacity-50"
              >
                {switching && <ButtonSpinner />}
                <span>
                  {switching
                    ? 'Switching…'
                    : pendingTarget === 'live'
                    ? 'Yes, Go Live'
                    : 'Switch to Test'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
