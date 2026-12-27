import { useEffect, useMemo, useRef, useState } from 'react';
import { CursorPresetId, CursorSettings, RouteView } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';

export const DEFAULT_CURSOR_SETTINGS: CursorSettings = {
  enabled: true,
  preset: 'sun',
  hoverPreset: 'theme-pointer',
  colorOverride: '',
  scope: 'store',
  labelEnabled: true,
  labelText: 'Hi!',
  hotspotX: 2,
  hotspotY: 2,
};

export const CURSOR_PRESETS: Array<{ id: CursorPresetId; label: string }> = [
  { id: 'sun', label: 'Vishu Sun' },
  { id: 'arrow', label: 'Theme Arrow' },
  { id: 'bunny', label: 'Bunny' },
  { id: 'cat', label: 'Cat' },
  { id: 'bear', label: 'Bear' },
  { id: 'paw', label: 'Paw' },
  { id: 'bow', label: 'Hair Bow' },
  { id: 'flower', label: 'Flower' },
  { id: 'butterfly', label: 'Butterfly' },
];

function buildThemeArrowDataUri(accentHex: string, hover: boolean): string {
  const fill = accentHex.trim() || '#A9543F';
  const sparkle = hover
    ? '<circle cx="24" cy="9" r="3" fill="#F6E3B8" stroke="#FFFFFF" stroke-width="1.4"/>'
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 3.5L23.5 14.2C24.8 14.9 24.4 16.9 22.9 17.2L15.4 18.6L11.6 25.4C10.9 26.7 8.9 26.4 8.6 24.9L4.2 5.4C3.9 4.1 4.1 3 5 3.5Z" fill="${fill}" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round"/>${sparkle}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Cute rounded pointing-hand cursor tinted dynamically with the active theme primary color.
 * Hotspot is (10, 2) right at the fingertip for accurate clicking on CTA buttons & links.
 */
function buildThemePointerDataUri(accentHex: string): string {
  const fill = accentHex.trim() || '#A9543F';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M12.5 3.5C14.2 3.5 15.5 4.8 15.5 6.5V12.2C16.2 11.7 17.1 11.6 17.9 11.9C18.6 12.1 19.2 12.6 19.5 13.3C20.2 12.9 21.1 12.8 21.9 13.1C22.7 13.4 23.3 14.1 23.5 14.9C24.4 14.8 25.3 15.1 25.9 15.8C26.5 16.5 26.7 17.4 26.5 18.3L25.4 23.6C24.8 26.5 22.2 28.5 19.2 28.5H15.2C12.7 28.5 10.4 27.3 9 25.2L5.2 19.6C4.3 18.3 4.6 16.5 5.9 15.6C7.2 14.7 8.9 15 9.8 16.2V6.5C9.8 4.8 11 3.5 12.5 3.5Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round"/><path d="M12.5 4.8C13.5 4.8 14.2 5.6 14.2 6.6V14.5M14.2 14.5V13.8C14.2 12.9 14.9 12.2 15.8 12.2C16.7 12.2 17.4 12.9 17.4 13.8V15M17.4 15V14.4C17.4 13.5 18.1 12.8 19 12.8C19.9 12.8 20.6 13.5 20.6 14.4V15.6M20.6 15.6C20.6 14.8 21.3 14.1 22.1 14.1C22.9 14.1 23.6 14.8 23.6 15.6L22.8 22.2C22.4 24.9 20.1 26.9 17.3 26.9H14.5C12.5 26.9 10.7 25.9 9.6 24.2L6.6 19.4C6 18.5 6.3 17.3 7.2 16.7C8.1 16.1 9.3 16.4 9.9 17.3L10.8 18.7V6.6C10.8 5.6 11.6 4.8 12.5 4.8Z" fill="${fill}" stroke="#5A4032" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="7.5" r="2.6" fill="#F6E3B8" stroke="#FFFFFF" stroke-width="1.2"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function buildCursorCssValue(
  settings: CursorSettings,
  hover: boolean,
  themeAccent: string
): string {
  const accent = (settings.colorOverride || '').trim() || themeAccent || '#A9543F';
  const hx = Math.max(0, Math.min(31, Number(settings.hotspotX ?? 2) || 0));
  const hy = Math.max(0, Math.min(31, Number(settings.hotspotY ?? 2) || 0));
  const fallback = hover ? 'pointer' : 'auto';

  const customSrc = hover ? settings.customHoverUrl || settings.customUrl : settings.customUrl;
  if (customSrc) {
    return `url("${resolveMediaUrl(customSrc)}") ${hx} ${hy}, ${fallback}`;
  }

  if (hover) {
    const hoverMode = settings.hoverPreset || 'theme-pointer';
    if (hoverMode === 'theme-pointer') {
      return `${buildThemePointerDataUri(accent)} 12 4, pointer`;
    }
    if (hoverMode === 'arrow') {
      return `${buildThemeArrowDataUri(accent, true)} ${hx} ${hy}, pointer`;
    }
    if (hoverMode !== 'same') {
      const base = `/cursors/${hoverMode}-hover`;
      return `image-set(url("${base}.png") 1x, url("${base}@2x.png") 2x) ${hx} ${hy}, pointer`;
    }
  }

  if (settings.preset === 'arrow') {
    return `${buildThemeArrowDataUri(accent, hover)} ${hx} ${hy}, ${fallback}`;
  }

  const base = `/cursors/${settings.preset}${hover ? '-hover' : ''}`;
  return `image-set(url("${base}.png") 1x, url("${base}@2x.png") 2x) ${hx} ${hy}, ${fallback}`;
}

interface CustomCursorProps {
  settings?: CursorSettings;
  route: RouteView;
  themeAccent?: string;
}

/**
 * Cute desktop-only custom cursor with optional sticker speech-bubble label.
 * - Off on touch devices, admin routes, and payment/checkout modals.
 * - Keeps normal text cursor in inputs/textareas/selects.
 * - Zero scroll impact (passive pointermove + transform: translate3d).
 */
export function CustomCursor({
  settings,
  route,
  themeAccent = '#A9543F',
}: CustomCursorProps) {
  const cfg: CursorSettings = useMemo(
    () => ({ ...DEFAULT_CURSOR_SETTINGS, ...(settings || {}) }),
    [settings]
  );

  const disabledRoute = route === 'admin';
  const [canUsePointer, setCanUsePointer] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const posRef = useRef({ x: -100, y: -100 });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pointerMq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setCanUsePointer(pointerMq.matches);
      setReducedMotion(motionMq.matches);
    };
    sync();
    pointerMq.addEventListener('change', sync);
    motionMq.addEventListener('change', sync);
    return () => {
      pointerMq.removeEventListener('change', sync);
      motionMq.removeEventListener('change', sync);
    };
  }, []);

  // Apply CSS cursor variables to documentElement & toggle body class
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;

    if (!cfg.enabled || !canUsePointer || disabledRoute) {
      body.classList.remove('vishu-cursor-active');
      root.style.removeProperty('--vishu-cursor-normal');
      root.style.removeProperty('--vishu-cursor-hover');
      return;
    }

    const accent =
      getComputedStyle(root).getPropertyValue('--theme-primary').trim() || themeAccent;
    root.style.setProperty('--vishu-cursor-normal', buildCursorCssValue(cfg, false, accent));
    root.style.setProperty('--vishu-cursor-hover', buildCursorCssValue(cfg, true, accent));

    if (cfg.scope === 'store') {
      body.classList.add('vishu-cursor-active');
    } else {
      body.classList.remove('vishu-cursor-active');
    }

    return () => {
      body.classList.remove('vishu-cursor-active');
    };
  }, [cfg, canUsePointer, disabledRoute, themeAccent]);

  const showBubble =
    cfg.enabled &&
    cfg.labelEnabled &&
    cfg.labelText.trim().length > 0 &&
    canUsePointer &&
    !disabledRoute &&
    !reducedMotion;

  useEffect(() => {
    if (!showBubble) {
      setBubbleVisible(false);
      return;
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        setBubbleVisible(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput = target?.closest('input, textarea, select, [contenteditable="true"]');
      const inBannerScope =
        cfg.scope === 'store' || Boolean(target?.closest('.vishu-cursor-scope-banner'));
      if (inInput || !inBannerScope) {
        setBubbleVisible(false);
        return;
      }
      posRef.current = { x: e.clientX, y: e.clientY };
      setBubbleVisible(true);
      if (rafRef.current == null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          if (bubbleRef.current) {
            bubbleRef.current.style.transform = `translate3d(${posRef.current.x + 24}px, ${posRef.current.y + 18}px, 0)`;
          }
        });
      }
    };

    const onLeave = () => setBubbleVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      if (rafRef.current != null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [showBubble, cfg.scope]);

  if (!showBubble) return null;

  return (
    <div
      ref={bubbleRef}
      aria-hidden="true"
      className={`vishu-cursor-bubble ${bubbleVisible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="relative inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface text-text text-[11px] font-semibold border-2 border-primary/80 shadow-[0_6px_16px_rgba(61,48,40,0.16)] whitespace-nowrap">
        {/* Cute tiny speech bubble tail pointing toward the cursor */}
        <span
          className="absolute -top-1.5 left-2 w-2.5 h-2.5 bg-surface border-t-2 border-l-2 border-primary/80 rotate-45"
          aria-hidden="true"
        />
        <span className="relative z-10">{cfg.labelText.trim().slice(0, 18)}</span>
      </div>
    </div>
  );
}
