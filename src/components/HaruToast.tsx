import { useEffect, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Sparkles, X } from 'lucide-react';
import { CuteSticker, WashiTapeStrip } from './CuteStickers';
import type { ToastPayload } from '../utils/toast';

interface HaruToastProps {
  toast: ToastPayload | null;
  onDismiss: () => void;
}

export function HaruToast({ toast, onDismiss }: HaruToastProps) {
  const [popKey, setPopKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(0);
  const startedAtRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!toast) return;
    setPaused(false);
    setPopKey((k) => k + 1);
    remainingRef.current = toast.durationMs;
  }, [toast]);

  useEffect(() => {
    if (!toast) return;
    if (paused) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(400, remainingRef.current - elapsed);
      }
      return;
    }

    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      onDismiss();
    }, remainingRef.current);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [toast, paused, onDismiss]);

  if (!toast) return null;

  const isError = toast.tone === 'error';
  const isWarning = toast.tone === 'warning';
  const isSuccess = toast.tone === 'success';
  const badgeBg = `var(--theme-${toast.softTone})`;

  const cardBorder = isError
    ? 'border-primary/55'
    : isWarning
      ? 'border-[#C98A2C]/55'
      : 'border-border-token';

  const progressClass = isError
    ? 'bg-primary'
    : isWarning
      ? 'bg-[#C98A2C]'
      : 'bg-olive';

  return (
    <div
      className="fixed top-4 sm:top-5 inset-x-0 z-[120] flex justify-center px-3 pointer-events-none"
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div
        key={toast.id}
        role={isError ? 'alert' : 'status'}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className={`pointer-events-auto relative w-fit max-w-[min(92vw,440px)] min-w-[270px] rounded-[22px] bg-surface/96 backdrop-blur-md text-text border shadow-[var(--shadow-polaroid)] animate-toast-in pt-3 pb-2.5 pl-3 pr-2.5 ${cardBorder}`}
      >
        <WashiTapeStrip
          pattern={isError || isWarning ? 'dotted' : 'striped'}
          tone={toast.softTone}
          className="w-16 absolute -top-2 left-8 -rotate-[2deg] z-20"
        />

        {isSuccess && toast.sticker !== 'butterfly' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-3.5 right-7 z-20"
          >
            <CuteSticker kind="butterfly" size={24} fluttering />
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPopKey((k) => k + 1)}
            title="Tap sticker"
            aria-label="Replay sticker bounce"
            className="relative shrink-0 w-11 h-11 rounded-2xl border border-border-token/80 flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-105 focus-visible:outline-2 focus-visible:outline-primary"
            style={{ backgroundColor: badgeBg }}
          >
            <span key={`toast-pop-${popKey}`} className="animate-sticker-pop inline-flex items-center justify-center">
              <CuteSticker
                kind={toast.sticker}
                size={38}
                fluttering={toast.sticker === 'butterfly'}
              />
            </span>
          </button>

          <div className="min-w-0 flex-1 pr-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold leading-none mb-1">
              {isError ? (
                <AlertCircle className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              ) : isWarning ? (
                <AlertTriangle className="w-3.5 h-3.5 text-[#9B6316] shrink-0" aria-hidden="true" />
              ) : isSuccess ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-olive shrink-0" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              )}
              <span
                className={
                  isError
                    ? 'text-primary'
                    : isWarning
                      ? 'text-[#9B6316]'
                      : 'text-olive'
                }
              >
                {toast.title}
              </span>
            </div>
            <p className="text-[13px] font-medium text-text leading-snug break-words">
              {toast.message}
            </p>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="shrink-0 self-start w-7 h-7 rounded-full inline-flex items-center justify-center text-muted hover:text-primary hover:bg-soft-1/70 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          aria-hidden="true"
          className="mt-2 h-[2.5px] w-full rounded-full bg-border-token/55 overflow-hidden"
        >
          <div
            className={`h-full rounded-full animate-toast-progress ${progressClass}`}
            style={{
              animationDuration: `${toast.durationMs}ms`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          />
        </div>
      </div>
    </div>
  );
}
