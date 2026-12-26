import { ThemePresetId, ThemeTokens } from '../types';

export type SemanticThemeKey =
  | 'background'
  | 'surface'
  | 'primary'
  | 'primaryText'
  | 'accent'
  | 'soft1'
  | 'soft2'
  | 'soft3'
  | 'soft4'
  | 'text'
  | 'muted'
  | 'border'
  | 'sidebar'
  | 'sidebarText';

export interface SemanticTheme {
  background: string;
  surface: string;
  primary: string;
  primaryText: string;
  accent: string;
  soft1: string;
  soft2: string;
  soft3: string;
  soft4: string;
  text: string;
  muted: string;
  border: string;
  sidebar: string;
  sidebarText: string;
}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, 'custom'>;
  name: string;
  description: string;
  locked?: boolean;
  tokens: SemanticTheme;
}

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function darkenHex(hex: string, ratio = 0.14): string {
  if (!isValidHexColor(hex)) return '#8F4432';
  const clean = hex.slice(1);
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - ratio)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - ratio)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - ratio)));
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'haru-default',
    name: 'Haru Default',
    description: 'Warm cream, terracotta, blush, sage & espresso ink (original store colours).',
    locked: true,
    tokens: {
      background: '#FAF5F1',
      surface: '#FFFDFB',
      primary: '#A9543F',
      primaryText: '#FFFFFF',
      accent: '#D58873',
      soft1: '#F3DFD6',
      soft2: '#D9D6C8',
      soft3: '#F6E3B8',
      soft4: '#EFE7E0',
      text: '#3D3028',
      muted: '#6F625A',
      border: '#E5DDD6',
      sidebar: '#3D3028',
      sidebarText: '#FAF5F1',
    },
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream',
    description: 'Soft lilac paper, plum buttons, pastel lavender, blush & sage tints.',
    tokens: {
      background: '#FBF5FD',
      surface: '#FFFFFF',
      primary: '#6F55A8',
      primaryText: '#FFFFFF',
      accent: '#B79BE0',
      soft1: '#EBDDF7',
      soft2: '#FBDDE8',
      soft3: '#DDEBCB',
      soft4: '#E7E4F8',
      text: '#3F3266',
      muted: '#5E5180',
      border: '#E3D7EE',
      sidebar: '#3F3266',
      sidebarText: '#FBF5FD',
    },
  },
  {
    id: 'cute-neutrals',
    name: 'Cute Neutrals',
    description: 'Honey oat cream, warm cocoa buttons, butter, latte, blush & peach.',
    tokens: {
      background: '#FFFBF6',
      surface: '#FFFFFF',
      primary: '#8F5A3C',
      primaryText: '#FFFFFF',
      accent: '#DDBEA9',
      soft1: '#FFF3D6',
      soft2: '#EDE0D4',
      soft3: '#FFE5EC',
      soft4: '#FCD5CE',
      text: '#4A3228',
      muted: '#6B5247',
      border: '#E8DDD2',
      sidebar: '#4A3228',
      sidebarText: '#FFFBF6',
    },
  },
];

export const DEFAULT_SEMANTIC_THEME: SemanticTheme = THEME_PRESETS[0].tokens;

export function getPresetById(id?: string): ThemePresetDefinition {
  return THEME_PRESETS.find((p) => p.id === id) || THEME_PRESETS[0];
}

export function semanticToThemeTokens(sem: SemanticTheme): ThemeTokens {
  return {
    // New 13 semantic tokens (+ soft4)
    background: sem.background,
    surface: sem.surface,
    primary: sem.primary,
    primaryText: sem.primaryText,
    accent: sem.accent,
    soft1: sem.soft1,
    soft2: sem.soft2,
    soft3: sem.soft3,
    soft4: sem.soft4,
    text: sem.text,
    muted: sem.muted,
    border: sem.border,
    sidebar: sem.sidebar,
    sidebarText: sem.sidebarText,
    // Legacy aliases kept in sync for older components
    cream: sem.background,
    card: sem.surface,
    rose: sem.accent,
    terracotta: sem.primary,
    blush: sem.soft1,
    sage: sem.soft2,
    olive: '#5F5C3F',
    ink: sem.text,
  };
}

export function normalizeSemanticTheme(raw?: Partial<ThemeTokens> | null): SemanticTheme {
  const base = DEFAULT_SEMANTIC_THEME;
  const pick = (candidate: unknown, fallback: string) =>
    isValidHexColor(candidate) ? candidate.trim().toUpperCase() : fallback;

  return {
    background: pick(raw?.background ?? raw?.cream, base.background),
    surface: pick(raw?.surface ?? raw?.card, base.surface),
    primary: pick(raw?.primary ?? raw?.terracotta, base.primary),
    primaryText: pick(raw?.primaryText, base.primaryText),
    accent: pick(raw?.accent ?? raw?.rose, base.accent),
    soft1: pick(raw?.soft1 ?? raw?.blush, base.soft1),
    soft2: pick(raw?.soft2 ?? raw?.sage, base.soft2),
    soft3: pick(raw?.soft3, base.soft3),
    soft4: pick(raw?.soft4, base.soft4),
    text: pick(raw?.text ?? raw?.ink, base.text),
    muted: pick(raw?.muted, base.muted),
    border: pick(raw?.border, base.border),
    sidebar: pick(raw?.sidebar ?? raw?.ink, base.sidebar),
    sidebarText: pick(raw?.sidebarText ?? raw?.cream, base.sidebarText),
  };
}

function relativeLuminance(hex: string): number {
  const clean = hex.slice(1);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  if (!isValidHexColor(hexA) || !isValidHexColor(hexB)) return 1;
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export interface ContrastCheckResult {
  id: string;
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  passes: boolean;
}

export function evaluateThemeContrast(theme: SemanticTheme, minRatio = 4.5): {
  checks: ContrastCheckResult[];
  allPass: boolean;
  failures: ContrastCheckResult[];
} {
  const pairs: Array<{ id: string; label: string; fg: string; bg: string }> = [
    { id: 'text-bg', label: 'Body text on Background', fg: theme.text, bg: theme.background },
    { id: 'text-surface', label: 'Body text on Surface', fg: theme.text, bg: theme.surface },
    { id: 'muted-surface', label: 'Muted text on Surface', fg: theme.muted, bg: theme.surface },
    { id: 'muted-bg', label: 'Muted text on Background', fg: theme.muted, bg: theme.background },
    { id: 'btn', label: 'Button text on Primary', fg: theme.primaryText, bg: theme.primary },
    { id: 'sidebar', label: 'Sidebar text on Sidebar', fg: theme.sidebarText, bg: theme.sidebar },
  ];

  const checks: ContrastCheckResult[] = pairs.map((p) => {
    const ratio = contrastRatio(p.fg, p.bg);
    return { ...p, ratio, passes: ratio >= minRatio };
  });

  const failures = checks.filter((c) => !c.passes);
  return { checks, allPass: failures.length === 0, failures };
}

export function buildThemeCssVarMap(raw?: Partial<ThemeTokens> | null): Record<string, string> {
  const s = normalizeSemanticTheme(raw);
  const primaryDark = darkenHex(s.primary, 0.15);
  return {
    '--theme-background': s.background,
    '--theme-surface': s.surface,
    '--theme-primary': s.primary,
    '--theme-primary-dark': primaryDark,
    '--theme-primary-text': s.primaryText,
    '--theme-accent': s.accent,
    '--theme-soft-1': s.soft1,
    '--theme-soft-2': s.soft2,
    '--theme-soft-3': s.soft3,
    '--theme-soft-4': s.soft4,
    '--theme-text': s.text,
    '--theme-muted': s.muted,
    '--theme-border': s.border,
    '--theme-sidebar': s.sidebar,
    '--theme-sidebar-text': s.sidebarText,
    // Keep legacy CSS vars in lockstep
    '--haru-cream': s.background,
    '--haru-card': s.surface,
    '--haru-terracotta': s.primary,
    '--haru-terracotta-dark': primaryDark,
    '--haru-rose': s.accent,
    '--haru-blush': s.soft1,
    '--haru-sage': s.soft2,
    '--haru-yellow': s.soft3,
    '--haru-ink': s.text,
    '--haru-muted': s.muted,
    '--haru-line': s.border,
  };
}

export function applyThemeToDocument(raw?: Partial<ThemeTokens> | null): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const vars = buildThemeCssVarMap(raw);
  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }
}

export function buildThemeHeadStyleTag(raw?: Partial<ThemeTokens> | null): string {
  const vars = buildThemeCssVarMap(raw);
  const decls = Object.entries(vars)
    .filter(([k, v]) => /^--[a-z0-9-]+$/.test(k) && isValidHexColor(v))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  return `<style id="haru-ssr-theme">:root{${decls}}</style>`;
}

export function getSoftBgForIndex(index: number): string {
  const vars = [
    'var(--theme-soft-1)',
    'var(--theme-soft-2)',
    'var(--theme-soft-3)',
    'var(--theme-soft-4)',
  ];
  return vars[((index % vars.length) + vars.length) % vars.length];
}
