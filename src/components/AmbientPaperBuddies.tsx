import { useEffect, useRef, useState } from 'react';
import { Pause, Sparkles } from 'lucide-react';
import { CuteSticker } from './CuteStickers';

const STORAGE_KEY = 'haru_ambient_butterfly_v1';

interface FlightState {
  x: number; // vw (6..92)
  y: number; // vh (8..88)
  angle: number; // deg subtle tilt into flight direction
  scale: number; // 0.78..1.06 subtle depth illusion
  durationMs: number;
  hovering: boolean;
}

function readEnabledPref(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

function randBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Picks a natural next butterfly waypoint across the full viewport height & width,
 * avoiding tiny twitchy hops so every glide looks graceful and lifelike.
 */
function pickNextFlight(prev: FlightState): FlightState {
  // Occasionally pause gently in mid-air like a real butterfly hovering near a flower
  const shouldHover = !prev.hovering && Math.random() < 0.24;
  if (shouldHover) {
    return {
      x: Math.max(6, Math.min(92, prev.x + randBetween(-3, 3))),
      y: Math.max(8, Math.min(88, prev.y + randBetween(-3, 3))),
      angle: randBetween(-10, 10),
      scale: prev.scale,
      durationMs: Math.round(randBetween(1400, 2400)),
      hovering: true,
    };
  }

  let nextX = prev.x;
  let nextY = prev.y;
  let dist = 0;

  // Ensure meaningful natural sweeps across width and height of the screen
  for (let tries = 0; tries < 6; tries++) {
    nextX = randBetween(6, 92);
    nextY = randBetween(8, 88);
    dist = Math.hypot(nextX - prev.x, nextY - prev.y);
    if (dist >= 22) break;
  }

  const dx = nextX - prev.x;
  const dy = nextY - prev.y;
  // Subtle natural bank toward the flight vector (clamped so butterfly stays upright & cute)
  const rawAngle = (Math.atan2(dy, dx) * 180) / Math.PI * 0.28;
  const angle = Math.max(-24, Math.min(24, rawAngle));
  const durationMs = Math.round(Math.max(3200, Math.min(6800, dist * 78 + randBetween(-400, 700))));

  return {
    x: nextX,
    y: nextY,
    angle,
    scale: Number(randBetween(0.82, 1.06).toFixed(2)),
    durationMs,
    hovering: false,
  };
}

/**
 * Calm single butterfly floating naturally across the full viewport height & width.
 * Strictly pointer-events-none so it never blocks text, buttons, or forms.
 * Includes a tiny unobtrusive bottom-right pause/play toggle and respects prefers-reduced-motion.
 */
export function AmbientPaperBuddies({ routeKey }: { routeKey: string }) {
  const [enabled, setEnabled] = useState<boolean>(readEnabledPref);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [flight, setFlight] = useState<FlightState>(() => ({
    x: randBetween(12, 78),
    y: randBetween(14, 72),
    angle: randBetween(-12, 12),
    scale: 0.94,
    durationMs: 900,
    hovering: false,
  }));
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Kick off natural randomized flight loop across the entire screen (StrictMode-safe)
  useEffect(() => {
    if (!enabled || reducedMotion) return;

    const wait = Math.max(700, flight.durationMs - 140);
    timerRef.current = window.setTimeout(() => {
      setFlight((prev) => pickNextFlight(prev));
    }, wait);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [flight, enabled, reducedMotion, routeKey]);

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const showButterfly = enabled && !reducedMotion;

  return (
    <>
      {showButterfly && (
        <div
          className="fixed inset-0 z-30 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          <div
            className={`absolute top-0 left-0 will-change-transform ${
              flight.hovering ? 'ambient-bfly-rest' : 'ambient-bfly-glide'
            }`}
            style={{
              transform: `translate3d(${flight.x}vw, ${flight.y}vh, 0) translate(-50%, -50%) rotate(${flight.angle}deg) scale(${flight.scale})`,
              transition: `transform ${flight.durationMs}ms cubic-bezier(0.37, 0.04, 0.63, 0.96)`,
              opacity: 0.86,
            }}
          >
            <CuteSticker kind="butterfly" size={38} />
          </div>
        </div>
      )}

      {/* Calm, unobtrusive pause/resume butterfly toggle */}
      {!reducedMotion && (
        <button
          type="button"
          onClick={toggleEnabled}
          aria-pressed={enabled}
          aria-label={enabled ? 'Pause floating butterfly' : 'Show floating butterfly'}
          title={enabled ? 'Pause butterfly' : 'Show butterfly'}
          className="fixed bottom-4 right-4 z-[35] w-9 h-9 rounded-full bg-surface/92 backdrop-blur-sm border border-border-token shadow-[var(--shadow-soft)] inline-flex items-center justify-center text-muted hover:text-primary hover:border-primary/60 transition-colors cursor-pointer"
        >
          {enabled ? (
            <Sparkles className="w-4 h-4 text-primary" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Pause className="w-3.5 h-3.5" strokeWidth={1.85} aria-hidden="true" />
          )}
        </button>
      )}
    </>
  );
}
