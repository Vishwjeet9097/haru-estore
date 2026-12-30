import { useMemo, useState } from 'react';
import { AdminCursorPanel } from './AdminCursorPanel';
import { AdminHeroSlidesPanel } from './AdminHeroSlidesPanel';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Image as ImageIcon,
  LayoutGrid,
  Lock,
  MousePointerClick,
  Palette,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HeroBannerSettings,
  MembershipBoxSettings,
  Product,
  SiteSettings,
  SocialLinksSettings,
  ThemePresetId,
} from '../types';
import {
  evaluateThemeContrast,
  getPresetById,
  normalizeSemanticTheme,
  SemanticTheme,
  SemanticThemeKey,
  semanticToThemeTokens,
  THEME_PRESETS,
} from '../utils/theme';
import { showAppToast } from '../utils/toast';
import { resolveMediaUrl } from '../utils/apiBase';

const TOKEN_FIELDS: Array<{ key: SemanticThemeKey; label: string; group: 'Base' | 'Brand' | 'Soft' | 'Sidebar' }> = [
  { key: 'background', label: 'Background', group: 'Base' },
  { key: 'surface', label: 'Surface', group: 'Base' },
  { key: 'text', label: 'Text', group: 'Base' },
  { key: 'muted', label: 'Muted text', group: 'Base' },
  { key: 'border', label: 'Border', group: 'Base' },
  { key: 'primary', label: 'Primary', group: 'Brand' },
  { key: 'primaryText', label: 'Primary text', group: 'Brand' },
  { key: 'accent', label: 'Accent', group: 'Brand' },
  { key: 'soft1', label: 'Soft 1', group: 'Soft' },
  { key: 'soft2', label: 'Soft 2', group: 'Soft' },
  { key: 'soft3', label: 'Soft 3', group: 'Soft' },
  { key: 'soft4', label: 'Soft 4', group: 'Soft' },
  { key: 'sidebar', label: 'Sidebar', group: 'Sidebar' },
  { key: 'sidebarText', label: 'Sidebar text', group: 'Sidebar' },
];

interface AdminThemePanelProps {
  settings: SiteSettings;
  products: Product[];
  onPublishSettings: (payload: Partial<SiteSettings> & { resetThemeToDefault?: boolean }) => Promise<void>;
}

type ThemeSubTab = 'theme' | 'banner' | 'cursor' | 'sections';

const APPEARANCE_TABS: Array<{ id: ThemeSubTab; label: string; icon: typeof Palette }> = [
  { id: 'theme', label: 'Theme & Colors', icon: Palette },
  { id: 'banner', label: 'Home Banner', icon: ImageIcon },
  { id: 'cursor', label: 'Custom Cursor', icon: MousePointerClick },
  { id: 'sections', label: 'Storefront Sections', icon: LayoutGrid },
];

export function AdminThemePanel({ settings, products, onPublishSettings }: AdminThemePanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<ThemeSubTab>('theme');
  const initialSem = useMemo(() => normalizeSemanticTheme(settings.theme), [settings.theme]);
  const [preset, setPreset] = useState<ThemePresetId>(settings.activeThemePreset || 'haru-default');
  const [draft, setDraft] = useState<SemanticTheme>(initialSem);
  const [showCustomColors, setShowCustomColors] = useState<boolean>(settings.activeThemePreset === 'custom');
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeMsg, setThemeMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Hero Banner state
  const [bannerDraft, setBannerDraft] = useState<HeroBannerSettings>({
    badgeText: settings.heroBanner?.badgeText || '',
    line1: settings.heroBanner?.line1 || '',
    line2Accent: settings.heroBanner?.line2Accent || '',
    line3: settings.heroBanner?.line3 || '',
    subtitle: settings.heroBanner?.subtitle || '',
    ctaLabel: settings.heroBanner?.ctaLabel || '',
    linkLabel: settings.heroBanner?.linkLabel || '',
    stickerText: settings.heroBanner?.stickerText || '',
    productIds: settings.heroBanner?.productIds || [],
  });
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerSaved, setBannerSaved] = useState('');

  // Right Column (Membership + Social) state — hidden until enabled with real values
  const [membershipDraft, setMembershipDraft] = useState<MembershipBoxSettings>({
    enabled: Boolean(settings.membershipBox?.enabled),
    title: settings.membershipBox?.title || '',
    description: settings.membershipBox?.description || '',
    benefits: settings.membershipBox?.benefits || [],
    ctaLabel: settings.membershipBox?.ctaLabel || '',
    ctaUrl: settings.membershipBox?.ctaUrl || '',
  });
  const [newBenefit, setNewBenefit] = useState('');
  const [socialDraft, setSocialDraft] = useState<SocialLinksSettings>({
    enabled: Boolean(settings.socialLinks?.enabled),
    heading: settings.socialLinks?.heading || '',
    links: settings.socialLinks?.links || [],
  });
  const [newSocialLabel, setNewSocialLabel] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [savingCols, setSavingCols] = useState(false);
  const [colsSaved, setColsSaved] = useState('');

  const contrast = useMemo(() => evaluateThemeContrast(draft, 4.5), [draft]);
  const sampleProduct = products.find((p) => p.imageUrl) || products[0];

  const handleSelectPreset = (id: Exclude<ThemePresetId, 'custom'>) => {
    const p = getPresetById(id);
    setPreset(id);
    setDraft({ ...p.tokens });
    setThemeMsg(null);
  };

  const handleColorChange = (key: SemanticThemeKey, value: string) => {
    setPreset('custom');
    setDraft((prev) => ({ ...prev, [key]: value.toUpperCase() }));
    setThemeMsg(null);
  };

  const handlePublishTheme = async () => {
    if (!contrast.allPass) {
      const msg = 'Fix failing contrast pairs below (minimum 4.5:1) before publishing.';
      setThemeMsg({ kind: 'err', text: msg });
      showAppToast(msg, { tone: 'warning', title: 'Contrast check' });
      return;
    }
    setSavingTheme(true);
    setThemeMsg(null);
    try {
      await onPublishSettings({
        activeThemePreset: preset,
        theme: semanticToThemeTokens(draft),
      });
      setThemeMsg({ kind: 'ok', text: 'Theme published and saved to server.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not publish theme.';
      setThemeMsg({ kind: 'err', text: msg });
      showAppToast(msg, { tone: 'error', title: 'Publish failed' });
    } finally {
      setSavingTheme(false);
    }
  };

  const handleResetDefault = async () => {
    const def = getPresetById('haru-default');
    setPreset('haru-default');
    setDraft({ ...def.tokens });
    setSavingTheme(true);
    setThemeMsg(null);
    try {
      await onPublishSettings({ resetThemeToDefault: true });
      setThemeMsg({ kind: 'ok', text: 'Reset to locked Haru Default theme.' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reset failed.';
      setThemeMsg({ kind: 'err', text: msg });
      showAppToast(msg, { tone: 'error', title: 'Reset failed' });
    } finally {
      setSavingTheme(false);
    }
  };

  const toggleBannerProduct = (id: string) => {
    if (!bannerDraft.productIds.includes(id) && bannerDraft.productIds.length >= 5) {
      showAppToast('Up to 5 products can be featured in the hero banner podium.', {
        tone: 'warning',
        title: 'Maximum 5 products',
      });
      return;
    }
    setBannerDraft((prev) => {
      if (prev.productIds.includes(id)) {
        return { ...prev, productIds: prev.productIds.filter((x) => x !== id) };
      }
      if (prev.productIds.length >= 5) return prev;
      return { ...prev, productIds: [...prev.productIds, id] };
    });
  };

  const moveBannerProduct = (idx: number, dir: -1 | 1) => {
    setBannerDraft((prev) => {
      const next = [...prev.productIds];
      const swapIdx = idx + dir;
      if (swapIdx < 0 || swapIdx >= next.length) return prev;
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return { ...prev, productIds: next };
    });
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation pill bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-surface border border-border-token p-2 shadow-[var(--shadow-soft)]">
        {APPEARANCE_TABS.map((t) => {
          const Icon = t.icon;
          const active = activeSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-primary text-primary-text shadow-xs'
                  : 'text-muted hover:text-text hover:bg-background'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. THEME PRESETS + PICKERS + CONTRAST GATE + LIVE PREVIEW */}
      {activeSubTab === 'theme' && (
      <section className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-6 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-token pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-text">Theme Control</h2>
            <p className="text-xs text-muted mt-0.5">
              Choose a preset or customise tokens. Server injects active CSS variables into page head to prevent colour flash.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCustomColors((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-medium cursor-pointer transition-colors ${
                showCustomColors
                  ? 'bg-soft-1 border-primary text-text'
                  : 'bg-background border-border-token text-text hover:border-primary'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showCustomColors ? 'Hide custom colors' : 'Custom theme'}</span>
            </button>
            <button
              type="button"
              disabled={savingTheme}
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to default</span>
            </button>
            <button
              type="button"
              disabled={savingTheme || !contrast.allPass}
              onClick={handlePublishTheme}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingTheme ? 'Publishing…' : 'Publish theme'}</span>
            </button>
          </div>
        </div>

        {themeMsg && (
          <div
            role="status"
            className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 border ${themeMsg.kind === 'ok'
                ? 'bg-soft-2/50 border-border-token text-text'
                : 'bg-soft-1/70 border-primary/40 text-primary'
              }`}
          >
            {themeMsg.kind === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{themeMsg.text}</span>
          </div>
        )}

        {/* Preset cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {THEME_PRESETS.map((p) => {
            const active = preset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`text-left rounded-2xl p-4 border transition-all cursor-pointer space-y-2.5 ${active
                    ? 'border-primary ring-2 ring-primary/20 bg-background'
                    : 'border-border-token bg-surface hover:border-primary/50'
                  }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-text">{p.name}</span>
                  {p.locked && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-soft-2 text-[10px] font-semibold text-text">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                      <span>Locked</span>
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-muted leading-snug">{p.description}</p>
                <div className="flex items-center gap-1.5 pt-1">
                  {[
                    p.tokens.background,
                    p.tokens.primary,
                    p.tokens.accent,
                    p.tokens.soft1,
                    p.tokens.soft2,
                    p.tokens.soft3,
                    p.tokens.text,
                  ].map((hex, i) => (
                    <span
                      key={`${p.id}-${i}`}
                      className="w-5 h-5 rounded-full border border-border-token shadow-xs"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Colour pickers (hidden behind Custom theme CTA) + Live Preview */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {showCustomColors && (
          <div className="xl:col-span-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {TOKEN_FIELDS.map((f) => (
                <div
                  key={f.key}
                  className="flex items-center justify-between gap-2 rounded-xl bg-background border border-border-token px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="block font-medium text-text truncate">{f.label}</span>
                    <span className="block text-[10px] text-muted">{f.group}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="text"
                      aria-label={`${f.label} hex colour`}
                      value={draft[f.key]}
                      onChange={(e) => handleColorChange(f.key, e.target.value)}
                      className="w-[74px] rounded-lg bg-surface border border-border-token px-1.5 py-1 text-[11px] font-mono text-text"
                    />
                    <input
                      type="color"
                      aria-label={`Pick ${f.label} colour`}
                      value={/^#[0-9a-fA-F]{6}$/.test(draft[f.key]) ? draft[f.key] : '#000000'}
                      onChange={(e) => handleColorChange(f.key, e.target.value)}
                      className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Contrast checker */}
            <div className="rounded-2xl bg-background border border-border-token p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text">WCAG Contrast Gate (≥ 4.5:1)</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${contrast.allPass ? 'bg-soft-2 text-text' : 'bg-soft-1 text-primary'
                    }`}
                >
                  {contrast.allPass ? 'All checks pass' : `${contrast.failures.length} failing`}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                {contrast.checks.map((c) => (
                  <div
                    key={c.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border ${c.passes
                        ? 'bg-surface border-border-token text-text'
                        : 'bg-soft-1/60 border-primary/40 text-primary font-semibold'
                      }`}
                  >
                    <span className="truncate">{c.label}</span>
                    <span className="tabular-nums shrink-0">{c.ratio}:1</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          )}

          {/* LIVE PREVIEW (uses draft tokens locally so changes preview before Publish) */}
          <div
            className={`${showCustomColors ? 'xl:col-span-6' : 'xl:col-span-12'} rounded-2xl border p-4 space-y-4 overflow-hidden`}
            style={{
              backgroundColor: draft.background,
              borderColor: draft.border,
              color: draft.text,
            }}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
              <span>Live Theme Preview</span>
              <span className="opacity-70">{preset === 'custom' ? 'Custom draft' : getPresetById(preset).name}</span>
            </div>

            {/* Mini banner preview */}
            <div
              className="rounded-xl border p-4 flex flex-col sm:flex-row items-center justify-between gap-3"
              style={{
                borderColor: draft.border,
                background: `linear-gradient(125deg, ${draft.soft1} 0%, ${draft.background} 52%, ${draft.soft2} 100%)`,
              }}
            >
              <div className="space-y-1.5">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                  style={{ backgroundColor: draft.surface, color: draft.primary }}
                >
                  <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>{bannerDraft.badgeText || settings.tagline}</span>
                </span>
                <p className="font-display text-lg leading-tight font-semibold" style={{ color: draft.text }}>
                  {bannerDraft.line1 || 'Little paper'}<br />
                  <span style={{ color: draft.primary, textShadow: `0 0 14px ${draft.accent}` }}>
                    {bannerDraft.line2Accent || 'joys for'}
                  </span>{' '}
                  {bannerDraft.line3 || 'lovely days'}
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <span
                    className="px-3 py-1 rounded-full text-[11px] font-medium"
                    style={{ backgroundColor: draft.primary, color: draft.primaryText }}
                  >
                    Shop now
                  </span>
                  <span className="text-[11px] font-medium" style={{ color: draft.text }}>
                    Browse →
                  </span>
                </div>
              </div>

              {/* Mini 7:8 product card preview (never recolours image) */}
              <div
                className="w-[126px] rounded-[12px] border overflow-hidden shrink-0"
                style={{ backgroundColor: draft.surface, borderColor: draft.border }}
              >
                <div
                  className="aspect-[7/8] p-2 flex items-center justify-center relative"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, ${draft.surface} 0%, ${draft.soft3} 75%)`,
                  }}
                >
                  {sampleProduct?.imageUrl ? (
                    <img
                      src={resolveMediaUrl(sampleProduct.imageUrl)}
                      alt={sampleProduct.title}
                      className="w-full h-full object-contain rounded"
                    />
                  ) : (
                    <span className="text-[10px]" style={{ color: draft.muted }}>Cover</span>
                  )}
                  <span
                    className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full text-[8px] font-semibold"
                    style={{ backgroundColor: draft.primary, color: draft.primaryText }}
                  >
                    NEW
                  </span>
                </div>
                <div className="px-2 py-1.5 text-[10px] font-semibold truncate" style={{ color: draft.text }}>
                  {sampleProduct?.title || 'Sample Product'}
                </div>
              </div>
            </div>

            {/* Form + sidebar swatch row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className="rounded-xl border p-3 space-y-2"
                style={{ backgroundColor: draft.surface, borderColor: draft.border }}
              >
                <p className="text-[10px] font-medium" style={{ color: draft.muted }}>Form preview</p>
                <input
                  type="text"
                  readOnly
                  value="support@vishuestore.com"
                  className="w-full rounded-lg border px-2.5 py-1.5 text-[11px]"
                  style={{ backgroundColor: draft.background, borderColor: draft.border, color: draft.text }}
                />
              </div>
              <div
                className="rounded-xl p-3 flex flex-col justify-between"
                style={{ backgroundColor: draft.sidebar, color: draft.sidebarText }}
              >
                <span className="text-[10px] uppercase tracking-wider opacity-75">Admin sidebar</span>
                <span className="text-xs font-semibold">Vishu Studio Navigation</span>
              </div>
            </div>
          </div>
        </div>
        {/* WCAG Contrast Gate shown cleanly below preview when custom colors are collapsed */}
        {!showCustomColors && (
          <div className="rounded-2xl bg-background border border-border-token p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-text">WCAG Contrast Gate (≥ 4.5:1)</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${contrast.allPass ? 'bg-soft-2 text-text' : 'bg-soft-1 text-primary'
                  }`}
              >
                {contrast.allPass ? 'All checks pass' : `${contrast.failures.length} failing`}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[11px]">
              {contrast.checks.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border ${c.passes
                      ? 'bg-surface border-border-token text-text'
                      : 'bg-soft-1/60 border-primary/40 text-primary font-semibold'
                    }`}
                >
                  <span className="truncate">{c.label}</span>
                  <span className="tabular-nums shrink-0">{c.ratio}:1</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
      )}

      {/* 1B. HOME BANNER SLIDES CAROUSEL (New dynamic banner manager) */}
      {activeSubTab === 'banner' && (
      <div className="space-y-6">
      <AdminHeroSlidesPanel
        settings={settings}
        products={products}
        onPublishSettings={onPublishSettings}
      />

      {/* 2. HOME BANNER CURATION (Pick up to 5 existing products + order) */}
      <section className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-token pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-text">Home Hero Banner</h2>
            <p className="text-xs text-muted mt-0.5">
              Choose up to 5 existing products for the banner podium and order them left to right.
            </p>
          </div>
          <button
            type="button"
            disabled={savingBanner}
            onClick={async () => {
              setSavingBanner(true);
              setBannerSaved('');
              try {
                await onPublishSettings({ heroBanner: bannerDraft });
                setBannerSaved('Banner saved.');
                window.setTimeout(() => setBannerSaved(''), 3000);
              } catch (err) {
                showAppToast(err instanceof Error ? err.message : 'Could not save hero banner.', {
                  tone: 'error',
                  title: 'Banner save failed',
                });
              } finally {
                setSavingBanner(false);
              }
            }}
            className="px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
          >
            {savingBanner ? 'Saving…' : 'Save banner'}
          </button>
        </div>

        {bannerSaved && <p className="text-xs font-medium text-text">{bannerSaved}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-muted">Pill badge</span>
            <input
              value={bannerDraft.badgeText || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, badgeText: e.target.value }))}
              placeholder={settings.tagline}
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">Heading line 1</span>
            <input
              value={bannerDraft.line1 || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, line1: e.target.value }))}
              placeholder="Leave blank to use Hero Title"
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">Heading line 2 (accent glow)</span>
            <input
              value={bannerDraft.line2Accent || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, line2Accent: e.target.value }))}
              placeholder="Accent line"
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">Heading line 3</span>
            <input
              value={bannerDraft.line3 || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, line3: e.target.value }))}
              placeholder="Third line"
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-muted">Short subtitle (2 lines)</span>
            <input
              value={bannerDraft.subtitle || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder={settings.heroSubtitle}
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">Primary button label</span>
            <input
              value={bannerDraft.ctaLabel || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
              placeholder="Shop 2027 Collection"
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
          <label className="space-y-1">
            <span className="text-muted">Tilted sticker note (optional)</span>
            <input
              value={bannerDraft.stickerText || ''}
              onChange={(e) => setBannerDraft((p) => ({ ...p, stickerText: e.target.value }))}
              placeholder="Leave blank to hide"
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
            />
          </label>
        </div>

        {/* Selected order */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-text">
            Selected podium products ({bannerDraft.productIds.length}/5)
          </p>
          {bannerDraft.productIds.length === 0 ? (
            <p className="text-xs text-muted">None pinned — home banner automatically shows the first 5 published products.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {bannerDraft.productIds.map((id, idx) => {
                const prod = products.find((p) => p.id === id);
                if (!prod) return null;
                return (
                  <div
                    key={id}
                    className="inline-flex items-center gap-2 rounded-full bg-background border border-border-token px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-primary tabular-nums">{idx + 1}.</span>
                    <span className="text-text max-w-[160px] truncate">{prod.title}</span>
                    <button
                      type="button"
                      onClick={() => moveBannerProduct(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move left"
                      className="text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveBannerProduct(idx, 1)}
                      disabled={idx === bannerDraft.productIds.length - 1}
                      aria-label="Move right"
                      className="text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3 -rotate-90" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBannerProduct(id)}
                      aria-label={`Remove ${prod.title}`}
                      className="text-primary hover:underline cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-2 max-h-56 overflow-y-auto pr-1">
            {products.map((p) => {
              const selected = bannerDraft.productIds.includes(p.id);
              const disabled = !selected && bannerDraft.productIds.length >= 5;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleBannerProduct(p.id)}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-left text-xs cursor-pointer disabled:opacity-45 ${selected
                      ? 'bg-soft-1/70 border-primary text-text font-medium'
                      : 'bg-background border-border-token text-muted hover:text-text'
                    }`}
                >
                  {p.imageUrl && (
                    <img src={resolveMediaUrl(p.imageUrl)} alt="" className="w-7 h-9 object-contain rounded shrink-0" />
                  )}
                  <span className="truncate">{p.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
      </div>
      )}

      {/* 1C. CUSTOM CURSOR (Appearance > Cursor) */}
      {activeSubTab === 'cursor' && (
      <AdminCursorPanel
        settings={settings}
        onPublishSettings={onPublishSettings}
      />
      )}

      {/* 3. OPTIONAL RIGHT COLUMN: MEMBERSHIP BOX & SOCIAL LINKS */}
      {activeSubTab === 'sections' && (
      <section className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-token pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-text">Product Section Right Column</h2>
            <p className="text-xs text-muted mt-0.5">
              Each box stays hidden on the storefront until enabled AND populated with your real benefits or links.
            </p>
          </div>
          <button
            type="button"
            disabled={savingCols}
            onClick={async () => {
              setSavingCols(true);
              setColsSaved('');
              try {
                await onPublishSettings({
                  membershipBox: membershipDraft,
                  socialLinks: socialDraft,
                });
                setColsSaved('Right column saved.');
                window.setTimeout(() => setColsSaved(''), 3000);
              } catch (err) {
                showAppToast(err instanceof Error ? err.message : 'Could not save right column.', {
                  tone: 'error',
                  title: 'Save failed',
                });
              } finally {
                setSavingCols(false);
              }
            }}
            className="px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
          >
            {savingCols ? 'Saving…' : 'Save right column'}
          </button>
        </div>

        {colsSaved && <p className="text-xs font-medium text-text">{colsSaved}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* Membership box */}
          <div className="rounded-2xl bg-background border border-border-token p-4 space-y-3">
            <label className="flex items-center justify-between gap-2">
              <span className="font-semibold text-text">Membership box</span>
              <input
                type="checkbox"
                checked={membershipDraft.enabled}
                onChange={(e) => setMembershipDraft((m) => ({ ...m, enabled: e.target.checked }))}
                className="accent-primary w-4 h-4 cursor-pointer"
              />
            </label>
            <input
              value={membershipDraft.title || ''}
              onChange={(e) => setMembershipDraft((m) => ({ ...m, title: e.target.value }))}
              placeholder="Membership title"
              className="w-full rounded-xl bg-surface border border-border-token px-3 py-2 text-text"
            />
            <input
              value={membershipDraft.description || ''}
              onChange={(e) => setMembershipDraft((m) => ({ ...m, description: e.target.value }))}
              placeholder="Short description"
              className="w-full rounded-xl bg-surface border border-border-token px-3 py-2 text-text"
            />
            <div className="space-y-1.5">
              {membershipDraft.benefits.map((b, idx) => (
                <div key={`${b}-${idx}`} className="flex items-center justify-between gap-2 bg-surface border border-border-token rounded-lg px-2.5 py-1.5">
                  <span className="truncate text-text">{b}</span>
                  <button
                    type="button"
                    onClick={() => setMembershipDraft((m) => ({ ...m, benefits: m.benefits.filter((_, i) => i !== idx) }))}
                    className="text-primary cursor-pointer"
                    aria-label="Remove benefit"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  value={newBenefit}
                  onChange={(e) => setNewBenefit(e.target.value)}
                  placeholder="Add real benefit…"
                  className="flex-1 rounded-xl bg-surface border border-border-token px-3 py-1.5 text-text"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBenefit.trim()) {
                      showAppToast('Enter a membership benefit before clicking Add.', {
                        tone: 'warning',
                        title: 'Empty benefit',
                      });
                      return;
                    }
                    setMembershipDraft((m) => ({ ...m, benefits: [...m.benefits, newBenefit.trim()] }));
                    setNewBenefit('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface border border-border-token text-text hover:border-primary cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={membershipDraft.ctaLabel || ''}
                onChange={(e) => setMembershipDraft((m) => ({ ...m, ctaLabel: e.target.value }))}
                placeholder="CTA label"
                className="rounded-xl bg-surface border border-border-token px-3 py-1.5 text-text"
              />
              <input
                value={membershipDraft.ctaUrl || ''}
                onChange={(e) => setMembershipDraft((m) => ({ ...m, ctaUrl: e.target.value }))}
                placeholder="https:// or /path"
                className="rounded-xl bg-surface border border-border-token px-3 py-1.5 text-text"
              />
            </div>
          </div>

          {/* Social links box */}
          <div className="rounded-2xl bg-background border border-border-token p-4 space-y-3">
            <label className="flex items-center justify-between gap-2">
              <span className="font-semibold text-text">Social links box</span>
              <input
                type="checkbox"
                checked={socialDraft.enabled}
                onChange={(e) => setSocialDraft((s) => ({ ...s, enabled: e.target.checked }))}
                className="accent-primary w-4 h-4 cursor-pointer"
              />
            </label>
            <input
              value={socialDraft.heading || ''}
              onChange={(e) => setSocialDraft((s) => ({ ...s, heading: e.target.value }))}
              placeholder="Heading (e.g. Follow along)"
              className="w-full rounded-xl bg-surface border border-border-token px-3 py-2 text-text"
            />
            <div className="space-y-1.5">
              {socialDraft.links.map((l, idx) => (
                <div key={`${l.label}-${idx}`} className="flex items-center justify-between gap-2 bg-surface border border-border-token rounded-lg px-2.5 py-1.5">
                  <span className="truncate text-text">
                    <strong>{l.label}</strong> · {l.url}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSocialDraft((s) => ({ ...s, links: s.links.filter((_, i) => i !== idx) }))}
                    className="text-primary cursor-pointer"
                    aria-label="Remove social link"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <input
                  value={newSocialLabel}
                  onChange={(e) => setNewSocialLabel(e.target.value)}
                  placeholder="Instagram"
                  className="w-28 rounded-xl bg-surface border border-border-token px-3 py-1.5 text-text"
                />
                <input
                  value={newSocialUrl}
                  onChange={(e) => setNewSocialUrl(e.target.value)}
                  placeholder="https://instagram.com/..."
                  className="flex-1 min-w-[140px] rounded-xl bg-surface border border-border-token px-3 py-1.5 text-text"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newSocialLabel.trim()) {
                      showAppToast('Enter a platform label (e.g. Instagram) before clicking Add.', {
                        tone: 'warning',
                        title: 'Label required',
                      });
                      return;
                    }
                    if (!/^https?:\/\//i.test(newSocialUrl.trim())) {
                      showAppToast('Social URL must start with https:// or http://.', {
                        tone: 'warning',
                        title: 'Invalid URL',
                      });
                      return;
                    }
                    setSocialDraft((s) => ({
                      ...s,
                      links: [...s.links, { label: newSocialLabel.trim(), url: newSocialUrl.trim() }],
                    }));
                    setNewSocialLabel('');
                    setNewSocialUrl('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface border border-border-token text-text hover:border-primary cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}
    </div>
  );
}
