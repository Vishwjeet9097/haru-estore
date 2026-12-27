import { ChangeEvent, useState } from 'react';
import { MousePointer2, RotateCcw, Save, Upload } from 'lucide-react';
import { CursorSettings, SiteSettings } from '../types';
import { uploadAdminFile } from '../utils/api';
import { resolveMediaUrl } from '../utils/apiBase';
import { showAppToast } from '../utils/toast';
import {
  buildCursorCssValue,
  CURSOR_PRESETS,
  DEFAULT_CURSOR_SETTINGS,
} from './CustomCursor';
import { ButtonSpinner } from './Skeletons';

interface AdminCursorPanelProps {
  settings: SiteSettings;
  onPublishSettings: (partial: Partial<SiteSettings>) => Promise<void>;
}

const MAX_CURSOR_BYTES = 100 * 1024; // 100 KB

export function AdminCursorPanel({
  settings,
  onPublishSettings,
}: AdminCursorPanelProps) {
  const [draft, setDraft] = useState<CursorSettings>({
    ...DEFAULT_CURSOR_SETTINGS,
    ...(settings.cursorSettings || {}),
  });
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'normal' | 'hover' | null>(null);

  const themeAccent = settings.theme?.primary || '#A9543F';

  const handleUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    field: 'normal' | 'hover'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/png', 'image/webp'].includes(file.type)) {
      showAppToast('Please upload a PNG or WebP cursor image.', {
        tone: 'warning',
        title: 'Invalid file type',
      });
      return;
    }
    if (file.size > MAX_CURSOR_BYTES) {
      showAppToast('Cursor image must be under 100 KB.', {
        tone: 'warning',
        title: 'File too large',
      });
      return;
    }

    setUploadingField(field);
    try {
      const res = await uploadAdminFile(file, 'image', `cursor-${field}`);
      setDraft((prev) => ({
        ...prev,
        [field === 'normal' ? 'customUrl' : 'customHoverUrl']: res.url,
      }));
      showAppToast('Custom cursor uploaded! Click Save to apply.', {
        title: 'Uploaded',
        sticker: 'flower',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Upload failed.', {
        tone: 'error',
        title: 'Upload failed',
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onPublishSettings({ cursorSettings: draft });
      showAppToast('Cursor settings saved!', { title: 'Appearance updated' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not save cursor settings.', {
        tone: 'error',
        title: 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setDraft({ ...DEFAULT_CURSOR_SETTINGS });
  };

  const previewNormalCursor = draft.enabled
    ? buildCursorCssValue(draft, false, themeAccent)
    : 'auto';
  const previewHoverCursor = draft.enabled
    ? buildCursorCssValue(draft, true, themeAccent)
    : 'pointer';

  return (
    <section className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-soft-1 flex items-center justify-center text-primary">
            <MousePointer2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-display text-xl font-semibold text-text">Custom Cursor</h2>
            <p className="text-xs text-muted">
              Desktop mouse only — automatically off on touch devices, inputs, admin, and payment windows.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-primary text-primary-text text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
          >
            {saving ? <ButtonSpinner /> : <Save className="w-3.5 h-3.5" />}
            {saving ? 'Saving…' : 'Save cursor'}
          </button>
        </div>
      </div>

      {/* Enable + Scope */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-background border border-border-token px-4 py-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold text-text">Enable custom cursor</div>
            <div className="text-[11px] text-muted">Show cute sticker cursor on desktop</div>
          </div>
          <input
            type="checkbox"
            checked={draft.enabled}
            onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
            className="w-4 h-4 accent-primary"
          />
        </label>

        <div className="rounded-2xl bg-background border border-border-token px-4 py-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-text">Apply to</span>
          <div className="inline-flex rounded-full bg-surface border border-border-token p-0.5 text-[11px] font-medium">
            {(['store', 'banner'] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                onClick={() => setDraft((p) => ({ ...p, scope }))}
                className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                  draft.scope === scope
                    ? 'bg-primary text-primary-text'
                    : 'text-muted hover:text-text'
                }`}
              >
                {scope === 'store' ? 'Whole store' : 'Banner only'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Preset grid */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-text">Ready-made cursor style</div>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
          {CURSOR_PRESETS.map((preset) => {
            const active = draft.preset === preset.id && !draft.customUrl;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    preset: preset.id,
                    customUrl: undefined,
                    customHoverUrl: undefined,
                  }))
                }
                className={`rounded-2xl p-2.5 border text-center space-y-1.5 cursor-pointer transition-all ${
                  active
                    ? 'bg-soft-1 border-primary ring-2 ring-primary/25'
                    : 'bg-background border-border-token hover:border-primary/50'
                }`}
              >
                <img
                  src={`/cursors/${preset.id}@2x.png`}
                  alt={preset.label}
                  className="w-8 h-8 mx-auto object-contain"
                />
                <div className="text-[10px] font-medium text-text truncate">{preset.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hover / Clickable Pointer Style + Dynamic Color */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-muted">
            Hover / Clickable CTA cursor style
          </span>
          <select
            value={draft.hoverPreset || 'theme-pointer'}
            onChange={(e) =>
              setDraft((p) => ({
                ...p,
                hoverPreset: e.target.value as CursorSettings['hoverPreset'],
              }))
            }
            className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2.5 text-xs text-text focus:outline-none focus:border-primary"
          >
            <option value="theme-pointer">Theme Pointer (Cute Hand — follows theme)</option>
            <option value="same">Same preset (hover version)</option>
            {CURSOR_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} (hover)
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1">
          <span className="text-[11px] font-semibold text-muted">
            Pointer / Arrow color (optional override)
          </span>
          <div className="flex items-center gap-2 rounded-xl bg-background border border-border-token px-3 py-1.5">
            <input
              type="color"
              value={draft.colorOverride || themeAccent}
              onChange={(e) => setDraft((p) => ({ ...p, colorOverride: e.target.value }))}
              className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer"
              aria-label="Cursor accent color"
            />
            <span className="text-xs text-text tabular-nums flex-1">
              {draft.colorOverride ? draft.colorOverride : `Following theme (${themeAccent})`}
            </span>
            {draft.colorOverride && (
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, colorOverride: '' }))}
                className="text-[11px] text-primary hover:underline cursor-pointer"
              >
                Use theme
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bubble Label + Hotspot */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="flex items-center justify-between gap-2 rounded-2xl bg-background border border-border-token px-4 py-3 cursor-pointer">
          <div>
            <div className="text-xs font-semibold text-text">Speech bubble label</div>
            <div className="text-[11px] text-muted">Cute sticker pill beside cursor</div>
          </div>
          <input
            type="checkbox"
            checked={draft.labelEnabled}
            onChange={(e) => setDraft((p) => ({ ...p, labelEnabled: e.target.checked }))}
            className="w-4 h-4 accent-primary"
          />
        </label>

        <label className="space-y-1">
          <span className="text-[11px] font-semibold text-muted">Bubble text (optional, max 18)</span>
          <input
            type="text"
            maxLength={18}
            value={draft.labelText}
            onChange={(e) => setDraft((p) => ({ ...p, labelText: e.target.value }))}
            placeholder="Hi!"
            className="w-full rounded-xl bg-background border border-border-token px-3.5 py-2.5 text-xs text-text focus:outline-none focus:border-primary"
          />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Click X (0–31)</span>
            <input
              type="number"
              min={0}
              max={31}
              value={draft.hotspotX}
              onChange={(e) => setDraft((p) => ({ ...p, hotspotX: Number(e.target.value) || 0 }))}
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2.5 text-xs text-text tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-semibold text-muted">Click Y (0–31)</span>
            <input
              type="number"
              min={0}
              max={31}
              value={draft.hotspotY}
              onChange={(e) => setDraft((p) => ({ ...p, hotspotY: Number(e.target.value) || 0 }))}
              className="w-full rounded-xl bg-background border border-border-token px-3 py-2.5 text-xs text-text tabular-nums focus:outline-none focus:border-primary"
            />
          </label>
        </div>
      </div>

      {/* Optional Custom PNG/WebP upload */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(['normal', 'hover'] as const).map((kind) => {
          const url = kind === 'normal' ? draft.customUrl : draft.customHoverUrl;
          return (
            <div key={kind} className="rounded-2xl bg-background border border-dashed border-border-token p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-surface border border-border-token flex items-center justify-center shrink-0">
                  {url ? (
                    <img src={resolveMediaUrl(url)} alt={`Custom ${kind} cursor`} className="w-7 h-7 object-contain" />
                  ) : (
                    <Upload className="w-4 h-4 text-muted" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-text">
                    Custom {kind === 'normal' ? 'default' : 'pointer/hover'} PNG/WebP
                  </div>
                  <div className="text-[11px] text-muted truncate">Max 100 KB · 32×32 recommended</div>
                </div>
              </div>
              <label className="px-3 py-1.5 rounded-full bg-surface border border-border-token text-[11px] font-semibold text-text hover:border-primary cursor-pointer shrink-0">
                {uploadingField === kind ? 'Uploading…' : 'Upload'}
                <input
                  type="file"
                  accept="image/png,image/webp"
                  onChange={(e) => void handleUpload(e, kind)}
                  className="hidden"
                />
              </label>
            </div>
          );
        })}
      </div>

      {/* Live preview box */}
      <div
        style={{ cursor: previewNormalCursor }}
        className="rounded-2xl bg-soft-1/60 border border-border-token p-6 flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="text-xs font-semibold text-text">Hover here to preview your cursor</div>
          <div className="text-[11px] text-muted">
            Bubble label: {draft.labelEnabled && draft.labelText.trim() ? `"${draft.labelText.trim()}"` : 'Hidden'}
          </div>
        </div>
        <button
          type="button"
          style={{ cursor: previewHoverCursor }}
          className="px-5 py-2.5 rounded-full bg-primary text-primary-text text-xs font-semibold shadow-sm"
        >
          Hover clickable button
        </button>
      </div>
    </section>
  );
}
