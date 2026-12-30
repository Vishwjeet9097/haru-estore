import { ChangeEvent, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  HeroSlide,
  HeroSlideTopic,
  HeroStickerKey,
  Product,
  SiteSettings,
} from '../types';
import { uploadAdminFile } from '../utils/api';
import { resolveMediaUrl } from '../utils/apiBase';
import { showAppToast } from '../utils/toast';
import { CuteSticker } from './CuteStickers';
import { buildDefaultHeroSlide } from './HomeHeroBanner';
import { ButtonSpinner } from './Skeletons';

interface AdminHeroSlidesPanelProps {
  settings: SiteSettings;
  products: Product[];
  onPublishSettings: (partial: Partial<SiteSettings>) => Promise<void>;
}

const TOPICS: HeroSlideTopic[] = [
  'collection',
  'product',
  'offer',
  'freebie',
  'blog',
  'festival',
  'message',
];

const ALL_STICKERS: HeroStickerKey[] = [
  'flower',
  'bow',
  'sticky-note',
  'bear',
  'bunny',
  'cat',
  'butterfly',
  'sparkle',
  'planner',
  'pencil',
];

const BG_OPTIONS: Array<{ value: NonNullable<HeroSlide['backgroundToken']>; label: string }> = [
  { value: 'soft-1', label: 'Soft Blush' },
  { value: 'soft-2', label: 'Soft Sage' },
  { value: 'soft-3', label: 'Soft Butter' },
  { value: 'soft-4', label: 'Soft Cream' },
  { value: 'background', label: 'Theme BG' },
  { value: 'surface', label: 'Clean White' },
];

export function AdminHeroSlidesPanel({
  settings,
  products,
  onPublishSettings,
}: AdminHeroSlidesPanelProps) {
  const publishedProducts = products.filter((p) => p.active && p.publishStatus === 'published');

  const initialSlides =
    settings.heroBanner?.slides && settings.heroBanner.slides.length > 0
      ? settings.heroBanner.slides
      : [
          buildDefaultHeroSlide(
            settings.heroBanner,
            products,
            settings.heroTitle,
            settings.heroSubtitle,
            settings.tagline
          ),
        ];

  const [slides, setSlides] = useState<HeroSlide[]>(initialSlides);
  const [selectedId, setSelectedId] = useState<string>(initialSlides[0]?.id || '');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<'front' | 'back' | null>(null);

  const selected = slides.find((s) => s.id === selectedId) || slides[0];

  const updateSelected = (patch: Partial<HeroSlide>) => {
    if (!selected) return;
    setSlides((prev) => prev.map((s) => (s.id === selected.id ? { ...s, ...patch } : s)));
  };

  const addSlide = () => {
    const newSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      topic: 'collection',
      status: 'draft',
      enabled: true,
      eyebrow: 'New release',
      headline: 'Lovely paper joys for every calm day.',
      subtitle: 'Add a short 1–2 line subtitle for this slide.',
      ctaLabel: 'Shop now',
      ctaUrl: '/shop',
      frontImage: { url: '', alt: '' },
      backImage: { url: '', alt: '' },
      backgroundToken: 'soft-1',
      textToken: 'text',
      stickerSet: ['flower', 'sparkle', 'bow', 'bunny'],
    };
    setSlides((prev) => [...prev, newSlide]);
    setSelectedId(newSlide.id);
  };

  const duplicateSlide = (slide: HeroSlide) => {
    const copy: HeroSlide = {
      ...slide,
      id: `slide-${Date.now()}`,
      status: 'draft',
      headline: `${slide.headline} (Copy)`,
    };
    setSlides((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const removeSlide = (id: string) => {
    setSlides((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (selectedId === id) setSelectedId(next[0]?.id || '');
      return next;
    });
  };

  const moveSlide = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSlides(next);
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    slot: 'front' | 'back'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selected) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
      showAppToast('Please upload JPG, PNG, WebP or AVIF.', { tone: 'warning' });
      return;
    }
    setUploading(slot);
    try {
      const res = await uploadAdminFile(file, 'image', `hero-${slot}`);
      if (slot === 'front') {
        updateSelected({ frontImage: { ...selected.frontImage, url: res.url } });
      } else {
        updateSelected({ backImage: { ...selected.backImage, url: res.url } });
      }
      showAppToast('Banner image uploaded!', { title: 'Ready to save' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Upload failed.', { tone: 'error' });
    } finally {
      setUploading(null);
    }
  };

  const handleLinkProduct = (productId: string) => {
    const prod = publishedProducts.find((p) => p.id === productId);
    if (!prod) {
      updateSelected({ linkedProductId: undefined });
      return;
    }
    updateSelected({
      linkedProductId: prod.id,
      ctaUrl: `/product/${prod.slug}`,
      frontImage: {
        url: prod.imageUrl || selected?.frontImage.url || '',
        alt: prod.imageAlt || prod.title,
      },
    });
  };

  const toggleSticker = (key: HeroStickerKey) => {
    if (!selected) return;
    const has = selected.stickerSet.includes(key);
    updateSelected({
      stickerSet: has
        ? selected.stickerSet.filter((k) => k !== key)
        : [...selected.stickerSet, key].slice(0, 6),
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onPublishSettings({
        heroBanner: {
          ...(settings.heroBanner || { productIds: [] }),
          slides,
        },
      });
      showAppToast('Home Banner slides saved!', { title: 'Banner updated' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not save slides.', {
        tone: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-text">Home Banner Slides</h2>
          <p className="text-xs text-muted">
            Add, reorder, schedule, draft & publish slides with two tilted photo frames and cute stickers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addSlide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-background border border-border-token text-xs font-semibold text-text hover:border-primary cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add slide
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
          >
            {saving ? <ButtonSpinner /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving…' : 'Save slides'}
          </button>
        </div>
      </div>

      {/* Slide list */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2">
          {slides.map((s, idx) => (
            <div
              key={s.id}
              onClick={() => setSelectedId(s.id)}
              className={`rounded-2xl p-3 border cursor-pointer transition-all space-y-2 ${
                s.id === selected?.id
                  ? 'bg-soft-1/70 border-primary'
                  : 'bg-background border-border-token hover:border-primary/40'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text truncate">
                    {s.headline || 'Untitled slide'}
                  </div>
                  <div className="text-[10px] text-muted capitalize">
                    {s.topic} · {s.status} {s.enabled ? '' : '· disabled'}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                    s.status === 'published' && s.enabled
                      ? 'bg-soft-2 text-text'
                      : 'bg-soft-4 text-muted'
                  }`}
                >
                  {s.status === 'published' && s.enabled ? 'Live' : 'Draft'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveSlide(idx, -1);
                  }}
                  aria-label="Move up"
                  className="p-1 rounded-lg bg-surface border border-border-token text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === slides.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    moveSlide(idx, 1);
                  }}
                  aria-label="Move down"
                  className="p-1 rounded-lg bg-surface border border-border-token text-muted hover:text-text disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicateSlide(s);
                  }}
                  aria-label="Duplicate"
                  className="p-1 rounded-lg bg-surface border border-border-token text-muted hover:text-text cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeSlide(s.id);
                  }}
                  aria-label="Delete"
                  className="p-1 rounded-lg bg-surface border border-border-token text-primary hover:bg-soft-1 cursor-pointer ml-auto"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Selected slide editor + live preview */}
        {selected && (
          <div className="lg:col-span-8 space-y-4">
            {/* Live Preview */}
            <div className="rounded-2xl border border-border-token overflow-hidden bg-background">
              <div className="px-3.5 py-2 border-b border-border-token flex items-center justify-between bg-surface">
                <span className="text-[11px] font-semibold text-muted">Live preview</span>
                <div className="inline-flex rounded-full bg-background border border-border-token p-0.5">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('desktop')}
                    className={`p-1 rounded-full cursor-pointer ${previewMode === 'desktop' ? 'bg-primary text-primary-text' : 'text-muted'}`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('mobile')}
                    className={`p-1 rounded-full cursor-pointer ${previewMode === 'mobile' ? 'bg-primary text-primary-text' : 'text-muted'}`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div
                className={`p-5 mx-auto transition-all ${
                  previewMode === 'mobile' ? 'max-w-[340px]' : 'w-full'
                }`}
                style={{
                  background: `var(--theme-${selected.backgroundToken || 'soft-1'})`,
                }}
              >
                <div className={`grid gap-4 items-center ${previewMode === 'mobile' ? 'grid-cols-1 text-center' : 'grid-cols-12'}`}>
                  <div className={`${previewMode === 'mobile' ? '' : 'col-span-7 text-center'} space-y-1.5`}>
                    <p className="font-script text-xl text-primary">{selected.eyebrow}</p>
                    <h3 className="font-display text-xl sm:text-2xl font-semibold text-text leading-tight">
                      {selected.headline}
                    </h3>
                    <p className="text-[11px] text-muted line-clamp-2">{selected.subtitle}</p>
                    <span className="inline-block mt-1 px-4 py-1.5 rounded-full bg-primary text-primary-text text-[11px] font-semibold">
                      {selected.ctaLabel || 'Explore'}
                    </span>
                  </div>
                  <div className={`${previewMode === 'mobile' ? 'h-32' : 'col-span-5 h-36'} relative flex items-center justify-center`}>
                    <div className="w-20 h-24 bg-white p-1 rounded-lg shadow border border-border-token rotate-[10deg] translate-x-5 -translate-y-2 overflow-hidden">
                      {selected.backImage.url && (
                        <img src={resolveMediaUrl(selected.backImage.url)} alt="" className="w-full h-full object-contain" />
                      )}
                    </div>
                    <div className="absolute w-24 h-28 bg-white p-1 rounded-lg shadow-md border border-border-token -rotate-[9deg] -translate-x-4 translate-y-2 overflow-hidden">
                      {selected.frontImage.url && (
                        <img src={resolveMediaUrl(selected.frontImage.url)} alt="" className="w-full h-full object-contain" />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Form fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Topic</span>
                <select
                  value={selected.topic}
                  onChange={(e) => updateSelected({ topic: e.target.value as HeroSlideTopic })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text capitalize"
                >
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Status</span>
                <select
                  value={selected.status}
                  onChange={(e) => updateSelected({ status: e.target.value as 'draft' | 'published' })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Background</span>
                <select
                  value={selected.backgroundToken || 'soft-1'}
                  onChange={(e) =>
                    updateSelected({
                      backgroundToken: e.target.value as HeroSlide['backgroundToken'],
                    })
                  }
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                >
                  {BG_OPTIONS.map((b) => (
                    <option key={b.value} value={b.value}>{b.label}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Eyebrow</span>
                <input
                  value={selected.eyebrow}
                  onChange={(e) => updateSelected({ eyebrow: e.target.value })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Linked product (optional)</span>
                <select
                  value={selected.linkedProductId || ''}
                  onChange={(e) => handleLinkProduct(e.target.value)}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                >
                  <option value="">None (custom link)</option>
                  {publishedProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.title}</option>
                  ))}
                </select>
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="text-[11px] font-semibold text-muted">Headline</span>
                <input
                  value={selected.headline}
                  onChange={(e) => updateSelected({ headline: e.target.value })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="text-[11px] font-semibold text-muted">Subtitle (1–2 lines)</span>
                <textarea
                  rows={2}
                  value={selected.subtitle}
                  onChange={(e) => updateSelected({ subtitle: e.target.value })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Button text</span>
                <input
                  value={selected.ctaLabel}
                  onChange={(e) => updateSelected({ ctaLabel: e.target.value })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Button link</span>
                <input
                  value={selected.ctaUrl}
                  onChange={(e) => updateSelected({ ctaUrl: e.target.value })}
                  placeholder="/shop"
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Schedule start (optional)</span>
                <input
                  type="datetime-local"
                  value={selected.startAt || ''}
                  onChange={(e) => updateSelected({ startAt: e.target.value || undefined })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-semibold text-muted">Schedule end (optional)</span>
                <input
                  type="datetime-local"
                  value={selected.endAt || ''}
                  onChange={(e) => updateSelected({ endAt: e.target.value || undefined })}
                  className="w-full rounded-xl bg-background border border-border-token px-3 py-2 text-text"
                />
              </label>
            </div>

            {/* Two photo frame uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(['front', 'back'] as const).map((slot) => {
                const img = slot === 'front' ? selected.frontImage : selected.backImage;
                return (
                  <div key={slot} className="rounded-2xl bg-background border border-border-token p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-text capitalize">
                        {slot} tilted frame (1080 × 1350 px)
                      </span>
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface border border-border-token text-[11px] font-semibold cursor-pointer hover:border-primary">
                        <Upload className="w-3 h-3" />
                        {uploading === slot ? 'Uploading…' : 'Upload'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/avif"
                          onChange={(e) => void handleImageUpload(e, slot)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      value={img.alt}
                      onChange={(e) =>
                        slot === 'front'
                          ? updateSelected({ frontImage: { ...img, alt: e.target.value } })
                          : updateSelected({ backImage: { ...img, alt: e.target.value } })
                      }
                      placeholder="Image alt text"
                      className="w-full rounded-lg bg-surface border border-border-token px-2.5 py-1.5 text-[11px] text-text"
                    />
                  </div>
                );
              })}
            </div>

            {/* Sticker picker */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-muted">
                Cute sticker decorations (pick up to 6)
              </div>
              <div className="flex flex-wrap gap-2">
                {ALL_STICKERS.map((kind) => {
                  const active = selected.stickerSet.includes(kind);
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => toggleSticker(kind)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-[11px] font-medium capitalize cursor-pointer transition-all ${
                        active
                          ? 'bg-soft-1 border-primary text-text'
                          : 'bg-background border-border-token text-muted hover:text-text'
                      }`}
                    >
                      <CuteSticker kind={kind} size={20} />
                      <span>{kind.replace('-', ' ')}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-text cursor-pointer">
              <input
                type="checkbox"
                checked={selected.enabled}
                onChange={(e) => updateSelected({ enabled: e.target.checked })}
                className="w-4 h-4 accent-primary"
              />
              Slide enabled
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
