import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  LayoutTemplate,
  ListTree,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  NavigationMenusConfig,
  NavMenuItem,
  Product,
  RouteView,
  UiConfigSettings,
} from '../types';
import {
  DEFAULT_NAVIGATION_MENUS,
  DEFAULT_UI_CONFIG,
} from '../data/uiDefaults';
import { AdminFileDropzone } from './AdminFileDropzone';
import { CalendarWideBanner } from './CalendarProductKit';
import { showAppToast } from '../utils/toast';

interface AdminUiMenuPanelProps {
  uiConfig?: UiConfigSettings;
  menus?: NavigationMenusConfig;
  products: Product[];
  posts: Array<{ slug: string; title: string }>;
  brandName: string;
  koreanName: string;
  onSaveUiConfig: (payload: Partial<UiConfigSettings> & { resetToDefault?: boolean }) => Promise<UiConfigSettings | null>;
  onSaveMenus: (payload: Partial<NavigationMenusConfig> & { resetToDefault?: boolean }) => Promise<NavigationMenusConfig | null>;
}

type MenuGroupKey = 'header' | 'footerShop' | 'footerHelpful';

const ROUTE_OPTIONS: Array<{ value: RouteView; label: string }> = [
  { value: 'shop', label: 'Shop / Category' },
  { value: 'kids-learning', label: 'Kids Learning' },
  { value: 'freebies', label: 'Freebies' },
  { value: 'journal', label: 'Blog / Journal' },
  { value: 'article', label: 'Blog Article' },
  { value: 'product', label: 'Single Product' },
  { value: 'about', label: 'About Page' },
  { value: 'faq', label: 'FAQ Page' },
  { value: 'contact', label: 'Contact Page' },
  { value: 'account', label: 'Account Page' },
  { value: 'home', label: 'Home Page' },
];

const CATEGORY_CHOICES = [
  { value: 'all', label: 'All products' },
  { value: 'kids-learning', label: 'Kids Learning' },
  { value: 'calendars-2027', label: '2027 Calendars' },
  { value: 'planners', label: 'Planners' },
  { value: 'ebooks', label: 'E-books' },
  { value: 'printables', label: 'Printables' },
  { value: 'bundles', label: 'Bundles' },
];

export function AdminUiMenuPanel({
  uiConfig,
  menus,
  products,
  posts,
  brandName,
  koreanName,
  onSaveUiConfig,
  onSaveMenus,
}: AdminUiMenuPanelProps) {
  const [subTab, setSubTab] = useState<'ui' | 'menus'>('ui');
  const [draftUi, setDraftUi] = useState<UiConfigSettings>(() => uiConfig || DEFAULT_UI_CONFIG);
  const [draftMenus, setDraftMenus] = useState<NavigationMenusConfig>(() => menus || DEFAULT_NAVIGATION_MENUS);
  const [activeMenuGroup, setActiveMenuGroup] = useState<MenuGroupKey>('header');
  const [newHighlight, setNewHighlight] = useState('');
  const [newMenuLabel, setNewMenuLabel] = useState('');
  const [newMenuView, setNewMenuView] = useState<RouteView>('shop');
  const [newMenuCategory, setNewMenuCategory] = useState('all');
  const [newMenuExternalUrl, setNewMenuExternalUrl] = useState('');
  const [savingUi, setSavingUi] = useState(false);
  const [savingMenus, setSavingMenus] = useState(false);

  useEffect(() => {
    if (uiConfig) setDraftUi(uiConfig);
  }, [uiConfig]);

  useEffect(() => {
    if (menus) setDraftMenus(menus);
  }, [menus]);

  const featured = draftUi.featuredRelease;
  const linkedProduct =
    products.find((p) => p.slug === featured.productSlug) ||
    products.find((p) => p.productKey === 'B') ||
    products[0];

  const updateFeatured = <K extends keyof UiConfigSettings['featuredRelease']>(
    key: K,
    value: UiConfigSettings['featuredRelease'][K]
  ) => {
    setDraftUi((prev) => ({
      ...prev,
      featuredRelease: { ...prev.featuredRelease, [key]: value },
    }));
  };

  const handleLinkedProductChange = (slug: string) => {
    const prod = products.find((p) => p.slug === slug);
    setDraftUi((prev) => ({
      ...prev,
      featuredRelease: {
        ...prev.featuredRelease,
        productSlug: slug,
        leftPreviewUrl: prod?.hasRealPdf ? `/api/v1/previews/${prod.slug}/2` : prod?.previewPages?.[1]?.imageUrl || prod?.imageUrl || prev.featuredRelease.leftPreviewUrl,
        rightPreviewUrl: prod?.hasRealPdf ? `/api/v1/previews/${prod.slug}/3` : prod?.previewPages?.[2]?.imageUrl || prod?.previewPages?.[0]?.imageUrl || prod?.imageUrl || prev.featuredRelease.rightPreviewUrl,
      },
    }));
  };

  const handleSaveUi = async () => {
    if (!featured.headlineMain.trim() && !featured.customBannerUrl?.trim()) {
      showAppToast('Enter a featured release headline before saving UI config.', {
        tone: 'warning',
        title: 'Headline required',
      });
      return;
    }
    setSavingUi(true);
    try {
      const saved = await onSaveUiConfig(draftUi);
      if (saved) setDraftUi(saved);
    } finally {
      setSavingUi(false);
    }
  };

  const handleResetUi = async () => {
    setSavingUi(true);
    try {
      const saved = await onSaveUiConfig({ resetToDefault: true });
      if (saved) setDraftUi(saved);
    } finally {
      setSavingUi(false);
    }
  };

  const currentMenuItems = draftMenus[activeMenuGroup] || [];

  const updateMenuGroup = (items: NavMenuItem[]) => {
    setDraftMenus((prev) => ({
      ...prev,
      [activeMenuGroup]: items.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
    }));
  };

  const moveMenuItem = (idx: number, dir: -1 | 1) => {
    const next = [...currentMenuItems];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    updateMenuGroup(next);
  };

  const handleAddMenuItem = () => {
    const label = newMenuLabel.trim();
    if (!label) {
      showAppToast('Enter a menu label before clicking Add link.', {
        tone: 'warning',
        title: 'Label required',
      });
      return;
    }
    if (newMenuExternalUrl.trim() && !/^https?:\/\//i.test(newMenuExternalUrl.trim())) {
      showAppToast('External URLs must start with https:// or http://.', {
        tone: 'warning',
        title: 'Invalid URL',
      });
      return;
    }
    const nextItem: NavMenuItem = {
      id: `menu-${Date.now().toString(36)}`,
      label,
      view: newMenuView,
      category: newMenuView === 'shop' ? newMenuCategory : undefined,
      externalUrl: newMenuExternalUrl.trim() || undefined,
      enabled: true,
      sortOrder: currentMenuItems.length + 1,
    };
    updateMenuGroup([...currentMenuItems, nextItem]);
    setNewMenuLabel('');
    setNewMenuExternalUrl('');
    showAppToast(`Added "${label}" to draft menu. Click Save menus to publish.`, {
      sticker: 'panda',
      title: 'Menu link added',
    });
  };

  const handleSaveMenus = async () => {
    if (currentMenuItems.some((m) => !m.label.trim())) {
      showAppToast('Every menu link needs a non-empty label.', {
        tone: 'warning',
        title: 'Check menu labels',
      });
      return;
    }
    setSavingMenus(true);
    try {
      const saved = await onSaveMenus(draftMenus);
      if (saved) setDraftMenus(saved);
    } finally {
      setSavingMenus(false);
    }
  };

  const handleResetMenus = async () => {
    setSavingMenus(true);
    try {
      const saved = await onSaveMenus({ resetToDefault: true });
      if (saved) setDraftMenus(saved);
    } finally {
      setSavingMenus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation between Dedicated UI Config & Menu Builder */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full bg-card border border-line p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('ui')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              subTab === 'ui' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Featured Release &amp; Home UI Config</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('menus')}
            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              subTab === 'menus' ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}
          >
            <ListTree className="w-3.5 h-3.5" />
            <span>Navigation Menus</span>
          </button>
        </div>
        <span className="text-[11px] text-muted">
          Backed by dedicated <code className="text-ink">/api/v1/admin/ui-config</code> &amp; <code className="text-ink">/api/v1/admin/menus</code> APIs
        </span>
      </div>

      {subTab === 'ui' && (
        <div className="space-y-6">
          {/* 1. FEATURED RELEASE BANNER CONFIG */}
          <section className="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">Featured Release Showcase Banner</h2>
                <p className="text-xs text-muted mt-0.5">
                  Controls the wide featured showcase card (e.g. 2027 Pastel Friends Calendar) shown on the storefront home page.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetUi}
                  disabled={savingUi}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-line text-xs text-muted hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset defaults</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveUi}
                  disabled={savingUi}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingUi ? 'Saving…' : 'Save UI config'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream border border-line px-4 py-3">
                  <div>
                    <div className="font-semibold text-ink">Show Featured Release card on Home</div>
                    <div className="text-[11px] text-muted">Hide cleanly when not running a featured launch.</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateFeatured('enabled', !featured.enabled)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer ${
                      featured.enabled ? 'bg-olive text-white' : 'bg-card border border-line text-muted'
                    }`}
                  >
                    {featured.enabled ? 'Visible' : 'Hidden'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-muted font-medium">Linked Product</span>
                    <select
                      value={featured.productSlug}
                      onChange={(e) => handleLinkedProductChange(e.target.value)}
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.slug}>
                          {p.title} ({p.publishStatus})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Eyebrow label</span>
                    <input
                      value={featured.eyebrow}
                      onChange={(e) => updateFeatured('eyebrow', e.target.value)}
                      placeholder="Featured release"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Format badge</span>
                    <input
                      value={featured.formatLabel}
                      onChange={(e) => updateFeatured('formatLabel', e.target.value)}
                      placeholder="A4 + US Letter"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Big top accent (e.g. 2027)</span>
                    <input
                      value={featured.headlineTop}
                      onChange={(e) => updateFeatured('headlineTop', e.target.value)}
                      placeholder="2027"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Main title</span>
                    <input
                      value={featured.headlineMain}
                      onChange={(e) => updateFeatured('headlineMain', e.target.value)}
                      placeholder="Pastel Friends Calendar"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">CTA button label</span>
                    <input
                      value={featured.ctaLabel}
                      onChange={(e) => updateFeatured('ctaLabel', e.target.value)}
                      placeholder="View Calendar & PDF"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Footnote next to button</span>
                    <input
                      value={featured.footnote}
                      onChange={(e) => updateFeatured('footnote', e.target.value)}
                      placeholder="Print at 100% actual size · Sunday start"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                    />
                  </label>
                </div>

                {/* Highlights / Bullet Points */}
                <div className="space-y-2 rounded-2xl bg-cream/70 border border-line p-4">
                  <span className="font-semibold text-ink">Checkmark bullet points</span>
                  <div className="space-y-2">
                    {featured.highlights.map((bullet, idx) => (
                      <div key={`hl-${idx}`} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-olive shrink-0" />
                        <input
                          value={bullet}
                          onChange={(e) => {
                            const next = [...featured.highlights];
                            next[idx] = e.target.value;
                            updateFeatured('highlights', next);
                          }}
                          className="flex-1 rounded-xl bg-card border border-line px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateFeatured(
                              'highlights',
                              featured.highlights.filter((_, i) => i !== idx)
                            )
                          }
                          className="p-1.5 text-terracotta hover:bg-blush/50 rounded-full cursor-pointer"
                          aria-label="Remove highlight"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      value={newHighlight}
                      onChange={(e) => setNewHighlight(e.target.value)}
                      placeholder="Add highlight bullet…"
                      className="flex-1 rounded-xl bg-card border border-line px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHighlight.trim()) {
                          showAppToast('Enter a highlight point before adding.', {
                            tone: 'warning',
                            title: 'Empty bullet',
                          });
                          return;
                        }
                        updateFeatured('highlights', [...featured.highlights, newHighlight.trim()]);
                        setNewHighlight('');
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-card border border-line text-xs font-medium hover:border-terracotta cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add bullet</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <AdminFileDropzone
                    label="Left Preview Sheet"
                    kind="image"
                    slot="ui-preview-left"
                    aspectClass="aspect-[3/4]"
                    helperText="Optional image override"
                    currentUrl={featured.leftPreviewUrl}
                    onUploaded={(asset) => {
                      updateFeatured('leftPreviewUrl', asset.url);
                      showAppToast('Left preview uploaded.', { sticker: 'panda', title: 'Preview updated' });
                    }}
                    onRemove={() => updateFeatured('leftPreviewUrl', '')}
                  />
                  <AdminFileDropzone
                    label="Right Preview Sheet"
                    kind="image"
                    slot="ui-preview-right"
                    aspectClass="aspect-[3/4]"
                    helperText="Optional image override"
                    currentUrl={featured.rightPreviewUrl}
                    onUploaded={(asset) => {
                      updateFeatured('rightPreviewUrl', asset.url);
                      showAppToast('Right preview uploaded.', { sticker: 'panda', title: 'Preview updated' });
                    }}
                    onRemove={() => updateFeatured('rightPreviewUrl', '')}
                  />
                </div>
                <AdminFileDropzone
                  label="Full Custom 16:9 Banner Override (Optional)"
                  kind="image"
                  slot="ui-featured-banner"
                  aspectClass="aspect-[16/9]"
                  helperText="Leave blank to render the interactive pastel showcase spread"
                  currentUrl={featured.customBannerUrl}
                  onUploaded={(asset) => {
                    updateFeatured('customBannerUrl', asset.url);
                    showAppToast('Custom banner image uploaded.', { sticker: 'panda', title: 'Banner uploaded' });
                  }}
                  onRemove={() => updateFeatured('customBannerUrl', '')}
                />
              </div>
            </div>

            {/* Live Miniature Preview */}
            {linkedProduct && (
              <div className="pt-2 space-y-2 border-t border-line">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Live Showcase Preview
                </div>
                <div className="rounded-2xl overflow-hidden border border-line bg-cream/60 p-2">
                  <CalendarWideBanner
                    product={linkedProduct}
                    config={featured}
                    brandName={brandName}
                    koreanName={koreanName}
                    ctaLabel={featured.ctaLabel}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 2. HOME SECTION VISIBILITY & HEADINGS */}
          <section className="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">Home Sections &amp; Headings</h2>
                <p className="text-xs text-muted mt-0.5">
                  Toggle individual storefront blocks and edit section headings dynamically.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveUi}
                disabled={savingUi}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingUi ? 'Saving…' : 'Save UI config'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              {(
                [
                  ['showHeroBanner', 'Top Hero Banner'],
                  ['showFavourites', 'Favourites Grid'],
                  ['showCategories', 'Shop by Category'],
                  ['showOfferBanner', 'Promo / Bundle Banner'],
                  ['showFeaturedRelease', 'Featured Release Card'],
                  ['showHowItWorks', 'How It Works (4 Steps)'],
                  ['showNewArrivals', 'New Arrivals Grid'],
                  ['showJournal', 'Blog / Journal Notes'],
                ] as const
              ).map(([key, label]) => {
                const enabled = draftUi.sections[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setDraftUi((prev) => ({
                        ...prev,
                        sections: { ...prev.sections, [key]: !enabled },
                      }))
                    }
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                      enabled
                        ? 'bg-sage/40 border-olive/30 text-ink font-medium'
                        : 'bg-cream border-line text-muted'
                    }`}
                  >
                    <span className="truncate">{label}</span>
                    {enabled ? <Eye className="w-3.5 h-3.5 text-olive shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {(
                [
                  ['favouritesEyebrow', 'Favourites eyebrow'],
                  ['favouritesTitle', 'Favourites heading'],
                  ['categoriesEyebrow', 'Categories eyebrow'],
                  ['categoriesTitle', 'Categories heading'],
                  ['newArrivalsEyebrow', 'New arrivals eyebrow'],
                  ['newArrivalsTitle', 'New arrivals heading'],
                  ['journalEyebrow', 'Journal eyebrow'],
                  ['journalTitle', 'Journal heading'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="space-y-1">
                  <span className="text-muted">{label}</span>
                  <input
                    value={draftUi.headings[key] || ''}
                    onChange={(e) =>
                      setDraftUi((prev) => ({
                        ...prev,
                        headings: { ...prev.headings, [key]: e.target.value },
                      }))
                    }
                    className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                  />
                </label>
              ))}
            </div>
          </section>
        </div>
      )}

      {subTab === 'menus' && (
        <section className="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Navigation Menu Builder</h2>
              <p className="text-xs text-muted mt-0.5">
                Reorder, rename, disable, or add links to the Header bar and Footer columns.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleResetMenus}
                disabled={savingMenus}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-line text-xs text-muted hover:text-ink cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset defaults</span>
              </button>
              <button
                type="button"
                onClick={handleSaveMenus}
                disabled={savingMenus}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingMenus ? 'Saving…' : 'Save menus'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['header', `Header Menu (${draftMenus.header.length})`],
                ['footerShop', `Footer Shop (${draftMenus.footerShop.length})`],
                ['footerHelpful', `Footer Helpful (${draftMenus.footerHelpful.length})`],
              ] as Array<[MenuGroupKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveMenuGroup(key)}
                className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                  activeMenuGroup === key
                    ? 'bg-ink text-white border-ink'
                    : 'bg-cream border-line text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 text-xs">
            {currentMenuItems.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-2xl bg-cream/80 border border-line p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
              >
                <input
                  value={item.label}
                  onChange={(e) => {
                    const next = [...currentMenuItems];
                    next[idx] = { ...item, label: e.target.value };
                    updateMenuGroup(next);
                  }}
                  placeholder="Label"
                  className="md:col-span-3 rounded-xl bg-card border border-line px-3 py-1.5 text-xs font-medium"
                />
                <select
                  value={item.view}
                  onChange={(e) => {
                    const next = [...currentMenuItems];
                    const nextView = e.target.value as RouteView;
                    next[idx] = {
                      ...item,
                      view: nextView,
                      category: nextView === 'shop' ? item.category || 'all' : undefined,
                      productSlug: nextView === 'product' ? item.productSlug || products[0]?.slug : undefined,
                      postSlug: nextView === 'article' ? item.postSlug || posts[0]?.slug : undefined,
                    };
                    updateMenuGroup(next);
                  }}
                  className="md:col-span-3 rounded-xl bg-card border border-line px-2.5 py-1.5 text-xs"
                >
                  {ROUTE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <div className="md:col-span-3">
                  {item.view === 'shop' ? (
                    <select
                      value={item.category || 'all'}
                      onChange={(e) => {
                        const next = [...currentMenuItems];
                        next[idx] = { ...item, category: e.target.value };
                        updateMenuGroup(next);
                      }}
                      className="w-full rounded-xl bg-card border border-line px-2.5 py-1.5 text-xs"
                    >
                      {CATEGORY_CHOICES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  ) : item.view === 'product' ? (
                    <select
                      value={item.productSlug || ''}
                      onChange={(e) => {
                        const next = [...currentMenuItems];
                        next[idx] = { ...item, productSlug: e.target.value };
                        updateMenuGroup(next);
                      }}
                      className="w-full rounded-xl bg-card border border-line px-2.5 py-1.5 text-xs"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.slug}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  ) : item.view === 'article' ? (
                    <select
                      value={item.postSlug || ''}
                      onChange={(e) => {
                        const next = [...currentMenuItems];
                        next[idx] = { ...item, postSlug: e.target.value };
                        updateMenuGroup(next);
                      }}
                      className="w-full rounded-xl bg-card border border-line px-2.5 py-1.5 text-xs"
                    >
                      {posts.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={item.externalUrl || ''}
                      onChange={(e) => {
                        const next = [...currentMenuItems];
                        next[idx] = { ...item, externalUrl: e.target.value || undefined };
                        updateMenuGroup(next);
                      }}
                      placeholder="Optional https:// external URL"
                      className="w-full rounded-xl bg-card border border-line px-3 py-1.5 text-xs"
                    />
                  )}
                </div>

                <div className="md:col-span-3 flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...currentMenuItems];
                      next[idx] = { ...item, enabled: !item.enabled };
                      updateMenuGroup(next);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                      item.enabled
                        ? 'bg-sage/50 border-olive/30 text-olive'
                        : 'bg-card border-line text-muted'
                    }`}
                  >
                    {item.enabled ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveMenuItem(idx, -1)}
                    className="p-1.5 rounded-full bg-card border border-line text-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === currentMenuItems.length - 1}
                    onClick={() => moveMenuItem(idx, 1)}
                    className="p-1.5 rounded-full bg-card border border-line text-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateMenuGroup(currentMenuItems.filter((_, i) => i !== idx))}
                    className="p-1.5 rounded-full bg-card border border-line text-terracotta hover:bg-blush/50 cursor-pointer"
                    aria-label="Remove menu item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-cream/60 border border-dashed border-line p-4 flex flex-wrap gap-2.5 items-end text-xs">
            <label className="flex-1 min-w-[150px] space-y-1">
              <span className="text-muted">New link label</span>
              <input
                value={newMenuLabel}
                onChange={(e) => setNewMenuLabel(e.target.value)}
                placeholder="e.g. Bundles"
                className="w-full rounded-xl bg-card border border-line px-3 py-2 text-xs"
              />
            </label>
            <label className="w-44 space-y-1">
              <span className="text-muted">Target page</span>
              <select
                value={newMenuView}
                onChange={(e) => setNewMenuView(e.target.value as RouteView)}
                className="w-full rounded-xl bg-card border border-line px-2.5 py-2 text-xs"
              >
                {ROUTE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            {newMenuView === 'shop' ? (
              <label className="w-40 space-y-1">
                <span className="text-muted">Shop category</span>
                <select
                  value={newMenuCategory}
                  onChange={(e) => setNewMenuCategory(e.target.value)}
                  className="w-full rounded-xl bg-card border border-line px-2.5 py-2 text-xs"
                >
                  {CATEGORY_CHOICES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex-1 min-w-[180px] space-y-1">
                <span className="text-muted">Optional external URL</span>
                <input
                  value={newMenuExternalUrl}
                  onChange={(e) => setNewMenuExternalUrl(e.target.value)}
                  placeholder="https://…"
                  className="w-full rounded-xl bg-card border border-line px-3 py-2 text-xs"
                />
              </label>
            )}
            <button
              type="button"
              onClick={handleAddMenuItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ink text-white text-xs font-medium hover:bg-terracotta transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add link</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
