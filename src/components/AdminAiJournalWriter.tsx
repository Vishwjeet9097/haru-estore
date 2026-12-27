import React, { useMemo, useState } from 'react';
import { SkeletonFrame, SkeletonText } from './Skeletons';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import { JournalPost, Product } from '../types';
import {
  JournalTopicIdea,
  adminCreatePost,
  adminGenerateJournalDraft,
  adminRegenerateJournalField,
  adminSuggestJournalTopics,
} from '../utils/api';
import { showAppToast } from '../utils/toast';

const CATEGORIES: Array<{ value: 'calendar' | 'planner' | 'e-book' | 'printable' | 'kids-learning'; label: string }> = [
  { value: 'calendar', label: 'Calendar' },
  { value: 'planner', label: 'Planner' },
  { value: 'e-book', label: 'E-book' },
  { value: 'printable', label: 'Printable' },
  { value: 'kids-learning', label: 'Kids Learning' },
];

const COUNTRIES = ['WORLDWIDE', 'India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Singapore'];

interface AdminAiJournalWriterProps {
  products: Product[];
  onSaved: (post: JournalPost) => void;
}

export function AdminAiJournalWriter({ products, onSaved }: AdminAiJournalWriterProps) {
  const [category, setCategory] = useState<'calendar' | 'planner' | 'e-book' | 'printable' | 'kids-learning'>('planner');
  const [country, setCountry] = useState('WORLDWIDE');
  const [productId, setProductId] = useState('');

  const [topics, setTopics] = useState<JournalTopicIdea[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regenField, setRegenField] = useState<string | null>(null);

  const [draft, setDraft] = useState<Record<string, any> | null>(null);
  const [scheduledAt, setScheduledAt] = useState('');

  const publishedProducts = useMemo(
    () => products.filter((p) => p.active && p.publishStatus !== 'draft'),
    [products]
  );

  const bodyText = useMemo(
    () => (Array.isArray(draft?.body) ? draft.body.join('\n\n') : ''),
    [draft]
  );

  const wordCount = useMemo(
    () => (bodyText.trim() ? bodyText.trim().split(/\s+/).length : 0),
    [bodyText]
  );

  const handleFindTopics = async () => {
    setLoadingTopics(true);
    setTopics([]);
    try {
      const res = await adminSuggestJournalTopics({
        category,
        country,
        productId: productId || undefined,
      });
      setTopics(res.topics || []);
      showAppToast(`Found ${res.topics.length} topic ideas — pick one to write.`, {
        sticker: 'butterfly',
        title: 'Topics ready',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not fetch topics.', {
        tone: 'error',
        title: 'Topic research failed',
      });
    } finally {
      setLoadingTopics(false);
    }
  };

  const handleGenerate = async (topic: JournalTopicIdea) => {
    setGenerating(true);
    setDraft(null);
    try {
      const res = await adminGenerateJournalDraft({
        topic: topic.title,
        category,
        country,
        productId: productId || undefined,
        targetKeyword: topic.targetKeyword || undefined,
      });
      setDraft(res.draft);
      showAppToast('Draft ready — preview, edit, or regenerate any field before publishing.', {
        sticker: 'panda',
        title: 'Article draft ready',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not generate article.', {
        tone: 'error',
        title: 'Generation failed',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleRegen = async (
    field: 'title' | 'excerpt' | 'metaTitle' | 'metaDescription' | 'coverSuggestion' | 'imageAlt' | 'faqs'
  ) => {
    if (!draft) return;
    setRegenField(field);
    try {
      const res = await adminRegenerateJournalField({
        field,
        title: String(draft.title || ''),
        category,
        excerpt: String(draft.excerpt || ''),
      });
      setDraft((prev) => (prev ? { ...prev, [field]: res.value } : prev));
      showAppToast(`Regenerated ${field}.`, { title: 'Updated' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not regenerate field.', {
        tone: 'error',
        title: 'Regenerate failed',
      });
    } finally {
      setRegenField(null);
    }
  };

  const handleSave = async (mode: 'draft' | 'publish' | 'schedule') => {
    if (!draft) return;
    setSaving(true);
    try {
      const paragraphs = (Array.isArray(draft.body) ? draft.body : [])
        .map((p: string) => String(p).trim())
        .filter(Boolean);
      const res = await adminCreatePost({
        title: String(draft.title || '').trim(),
        slug: String(draft.slug || '').trim(),
        excerpt: String(draft.excerpt || '').trim(),
        category: String(draft.category || category),
        readTime: `${Math.max(1, Math.ceil(wordCount / 220))} min read`,
        publishedAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        author: String(draft.author || 'Vishu eStore Studio'),
        art: 'planner-weekly',
        body: paragraphs,
        metaTitle: String(draft.metaTitle || ''),
        metaDescription: String(draft.metaDescription || ''),
        coverSuggestion: String(draft.coverSuggestion || ''),
        imageAlt: String(draft.imageAlt || ''),
        keywordsUsed: Array.isArray(draft.keywordsUsed) ? draft.keywordsUsed : [],
        faqs: Array.isArray(draft.faqs) ? draft.faqs : [],
        internalLinks: Array.isArray(draft.internalLinks) ? draft.internalLinks : [],
        linkedProductIds: Array.isArray(draft.linkedProductIds) ? draft.linkedProductIds : [],
        targetCountry: country,
        published: mode === 'publish',
        status: mode === 'publish' ? 'published' : mode === 'schedule' ? 'scheduled' : 'draft',
        scheduledAt: mode === 'schedule' && scheduledAt ? new Date(scheduledAt).toISOString() : null,
      });
      onSaved(res.post);
      showAppToast(
        mode === 'publish'
          ? 'Article published & sitemap.xml updated!'
          : mode === 'schedule'
          ? 'Article scheduled!'
          : 'Saved as draft for review.',
        { sticker: 'bear', title: mode === 'publish' ? 'Published' : 'Saved' }
      );
      setDraft(null);
      setTopics([]);
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not save article.', {
        tone: 'error',
        title: 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-[24px] bg-[#FFF8F1] border border-olive/30 p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-semibold text-ink inline-flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-terracotta" />
            <span>AI Journal Writer</span>
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Choose category, country &amp; optional product. Never auto-publishes — every draft opens for review first.
          </p>
        </div>
      </div>

      {/* Step 1: Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <label className="sm:col-span-3 space-y-1 text-xs">
          <span className="text-muted font-medium">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as any)}
            className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-3 space-y-1 text-xs">
          <span className="text-muted font-medium">Target country</span>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c === 'WORLDWIDE' ? 'Worldwide' : c}</option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-4 space-y-1 text-xs">
          <span className="text-muted font-medium">Optional linked product</span>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
          >
            <option value="">None (general topic)</option>
            {publishedProducts.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={loadingTopics || generating}
          onClick={() => void handleFindTopics()}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
        >
          {loadingTopics ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          <span>Topics</span>
        </button>
      </div>

      {/* Step 2: Topic Picker */}
      {topics.length > 0 && !draft && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {topics.map((t, i) => (
            <div key={i} className="rounded-2xl bg-card border border-line p-4 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <h4 className="font-semibold text-ink text-sm">{t.title}</h4>
                {t.duplicateWarning && (
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDF2F0] border border-terracotta/30 text-[10px] font-semibold text-terracotta">
                    <AlertTriangle className="w-3 h-3" />
                    Similar exists
                  </span>
                )}
              </div>
              <p className="text-muted">{t.angle}</p>
              <p className="text-[11px] text-muted">
                <strong>For:</strong> {t.whoFor} · <strong>Keyword:</strong> {t.targetKeyword || '—'} · <strong>Vol:</strong> No data ({t.checkedAt})
              </p>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleGenerate(t)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-olive text-white text-[11px] font-medium hover:opacity-90 cursor-pointer disabled:opacity-60"
              >
                {generating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                <span>Write article (5+ min)</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Step 3: Generating indicator */}
      {generating && (
        <SkeletonFrame label="Writing article draft" className="rounded-2xl bg-card border border-line p-6 space-y-4">
          <div className="flex items-center justify-center gap-2.5 text-xs text-muted">
            <Loader2 className="w-4 h-4 animate-spin text-terracotta" aria-hidden="true" />
            <span>Writing a 1,100–1,450 word grounded article for review…</span>
          </div>
          <SkeletonText lines={5} />
        </SkeletonFrame>
      )}

      {/* Step 4: Full Preview, Edit & Per-field Regenerate */}
      {draft && (
        <div className="rounded-2xl bg-card border border-line p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-olive" />
              <span className="font-semibold text-sm text-ink">Draft Review</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${wordCount >= 1100 ? 'bg-sage/60 text-olive' : 'bg-[#FDF2F0] text-terracotta'}`}>
                {wordCount} words · {Math.max(1, Math.ceil(wordCount / 220))} min read
              </span>
            </div>
            <span className="text-[11px] text-muted">Status: Draft (not published)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted font-medium">Title</span>
                <button type="button" onClick={() => void handleRegen('title')} className="text-[10px] text-terracotta hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  <RefreshCw className={`w-2.5 h-2.5 ${regenField === 'title' ? 'animate-spin' : ''}`} /> Regenerate
                </button>
              </div>
              <input value={draft.title || ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink" />
            </label>
            <label className="space-y-1">
              <span className="text-muted font-medium">Slug</span>
              <input value={draft.slug || ''} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink" />
            </label>
          </div>

          <label className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-muted font-medium">Excerpt</span>
              <button type="button" onClick={() => void handleRegen('excerpt')} className="text-[10px] text-terracotta hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                <RefreshCw className={`w-2.5 h-2.5 ${regenField === 'excerpt' ? 'animate-spin' : ''}`} /> Regenerate
              </button>
            </div>
            <textarea rows={2} value={draft.excerpt || ''} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink" />
          </label>

          <label className="block space-y-1">
            <span className="text-muted font-medium">Body paragraphs (blank line between paragraphs)</span>
            <textarea
              rows={10}
              value={bodyText}
              onChange={(e) => setDraft({ ...draft, body: e.target.value.split(/\n{2,}/).filter(Boolean) })}
              className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink leading-relaxed"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted font-medium">Meta title</span>
                <button type="button" onClick={() => void handleRegen('metaTitle')} className="text-[10px] text-terracotta hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  <RefreshCw className={`w-2.5 h-2.5 ${regenField === 'metaTitle' ? 'animate-spin' : ''}`} /> Regenerate
                </button>
              </div>
              <input value={draft.metaTitle || ''} onChange={(e) => setDraft({ ...draft, metaTitle: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink" />
            </label>
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-muted font-medium">Meta description</span>
                <button type="button" onClick={() => void handleRegen('metaDescription')} className="text-[10px] text-terracotta hover:underline inline-flex items-center gap-0.5 cursor-pointer">
                  <RefreshCw className={`w-2.5 h-2.5 ${regenField === 'metaDescription' ? 'animate-spin' : ''}`} /> Regenerate
                </button>
              </div>
              <input value={draft.metaDescription || ''} onChange={(e) => setDraft({ ...draft, metaDescription: e.target.value })} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink" />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
            <label className="inline-flex items-center gap-2 text-[11px] text-muted">
              <span>Schedule:</span>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="rounded-full bg-cream border border-line px-3 py-1.5 text-[11px] text-ink"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('draft')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-cream border border-line text-ink font-medium cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save draft</span>
              </button>
              {scheduledAt && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave('schedule')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-olive text-white font-medium cursor-pointer"
                >
                  <span>Schedule</span>
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave('publish')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta text-white font-semibold hover:bg-terracotta-dark cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
