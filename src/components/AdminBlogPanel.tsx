import { FormEvent, useEffect, useMemo, useState } from 'react';
import { AdminTableSkeleton } from './Skeletons';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CuteSticker } from './CuteStickers';
import { ArtVariant, JournalPost, Product } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { adminListPosts } from '../utils/api';
import { showAppToast } from '../utils/toast';
import { AdminAiJournalWriter } from './AdminAiJournalWriter';
import { AdminFileDropzone } from './AdminFileDropzone';
import { AdminPagination } from './AdminPagination';

interface AdminBlogPanelProps {
  posts: JournalPost[];
  products?: Product[];
  onCreatePost: (payload: Omit<JournalPost, 'id' | 'slug'> & { slug?: string }) => Promise<boolean>;
  onUpdatePost: (postId: string, payload: Partial<JournalPost>) => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<boolean>;
  onRestorePost: (postId: string) => Promise<boolean>;
  onPreviewArticle: (slug: string) => void;
}

const ART_OPTIONS: Array<{ value: ArtVariant; label: string }> = [
  { value: 'planner-weekly', label: 'Weekly Planner Sketch' },
  { value: 'planner-daily', label: 'Daily Planner Desk' },
  { value: 'calendar-desk', label: '2027 Desk Calendar' },
  { value: 'ebook-stories', label: 'Illustrated Storybook' },
  { value: 'printable-habits', label: 'Printable Habit Tracker' },
  { value: 'bundle-2027', label: '2027 Pastel Bundle' },
];

interface BlogFormDraft {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  author: string;
  art: ArtVariant;
  imageUrl: string;
  bodyText: string;
  metaTitle: string;
  metaDescription: string;
  published: boolean;
  featured: boolean;
}

function emptyDraft(): BlogFormDraft {
  const today = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return {
    title: '',
    slug: '',
    excerpt: '',
    category: 'Planning Rituals',
    readTime: '',
    publishedAt: today,
    author: 'Vishu eStore Studio',
    art: 'planner-weekly',
    imageUrl: '',
    bodyText: '',
    metaTitle: '',
    metaDescription: '',
    published: false,
    featured: false,
  };
}

function postToDraft(p: JournalPost): BlogFormDraft {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    category: p.category,
    readTime: p.readTime,
    publishedAt: p.publishedAt,
    author: p.author,
    art: p.art,
    imageUrl: p.imageUrl || '',
    bodyText: (p.body || []).join('\n\n'),
    metaTitle: p.metaTitle || '',
    metaDescription: p.metaDescription || '',
    published: p.published !== false,
    featured: Boolean(p.featured),
  };
}

export function AdminBlogPanel({
  posts,
  products = [],
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onRestorePost,
  onPreviewArticle,
}: AdminBlogPanelProps) {
  const [showAiWriter, setShowAiWriter] = useState(false);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [draft, setDraft] = useState<BlogFormDraft>(emptyDraft);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'trashed'>('all');
  const [trashedPosts, setTrashedPosts] = useState<JournalPost[]>([]);
  const [loadingTrashed, setLoadingTrashed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadTrashed = async () => {
    setLoadingTrashed(true);
    try {
      const res = await adminListPosts('trashed');
      setTrashedPosts(res.posts);
    } catch {
      // ignore quietly unless switched
    } finally {
      setLoadingTrashed(false);
    }
  };

  useEffect(() => {
    if (statusFilter === 'trashed') {
      void loadTrashed();
    }
  }, [statusFilter]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const source = statusFilter === 'trashed' ? trashedPosts : posts;
    return source.filter((p) => {
      if (statusFilter === 'published' && p.published === false) return false;
      if (statusFilter === 'draft' && p.published !== false) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [posts, trashedPosts, search, statusFilter]);

  const askDelete = (id: string) => {
    if (confirmDeleteId === id) {
      setConfirmDeleteId(null);
      void onDeletePost(id).then((ok) => {
        if (ok) void loadTrashed();
      });
    } else {
      setConfirmDeleteId(id);
      showAppToast('Click Confirm again within 4 seconds to move post to Trash.', {
        tone: 'warning',
        title: 'Confirm soft delete',
      });
      window.setTimeout(() => {
        setConfirmDeleteId((prev) => (prev === id ? null : prev));
      }, 4000);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const title = draft.title.trim();
    const excerpt = draft.excerpt.trim();
    const category = draft.category.trim();
    const bodyParagraphs = draft.bodyText
      .split(/\n{2,}|\r\n\r\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (!title) {
      showAppToast('Enter a post title before saving.', { tone: 'warning', title: 'Title required' });
      return;
    }
    if (!category) {
      showAppToast('Select a category before saving.', { tone: 'warning', title: 'Category required' });
      return;
    }
    if (!excerpt) {
      showAppToast('Add a short summary excerpt before saving.', { tone: 'warning', title: 'Excerpt required' });
      return;
    }
    if (bodyParagraphs.length === 0) {
      showAppToast('Write at least one paragraph in the article body.', { tone: 'warning', title: 'Body required' });
      return;
    }
    if (draft.published && !draft.imageUrl.trim()) {
      showAppToast('Upload a 16:10 banner image before publishing (or save as Draft).', {
        tone: 'warning',
        title: 'Banner required to publish',
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        slug: draft.slug.trim() || undefined,
        excerpt,
        category: category || 'Planning Rituals',
        readTime: draft.readTime.trim(),
        publishedAt: draft.publishedAt.trim(),
        author: draft.author.trim() || 'Vishu eStore Studio',
        art: draft.art,
        imageUrl: draft.imageUrl.trim() || undefined,
        body: bodyParagraphs,
        metaTitle: draft.metaTitle.trim() || undefined,
        metaDescription: draft.metaDescription.trim() || undefined,
        published: draft.published,
        featured: draft.featured,
      };
      const ok = draft.id
        ? await onUpdatePost(draft.id, payload)
        : await onCreatePost(payload);
      if (ok) {
        setMode('list');
        setStatusFilter('all');
        setPage(1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'edit') {
    return (
      <form
        noValidate
        onSubmit={handleSubmit}
        className="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-6 shadow-[var(--shadow-soft)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream border border-line text-xs font-medium text-muted hover:text-ink cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Blog list</span>
            </button>
            <h2 className="font-display text-xl font-semibold text-ink">
              {draft.id ? 'Edit Journal Post' : 'Write New Journal Post'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAiWriter((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-olive text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{showAiWriter ? 'Hide AI Writer' : 'Write with AI'}</span>
            </button>
            <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream border border-line text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.featured}
                onChange={(e) => setDraft((d) => ({ ...d, featured: e.target.checked }))}
                className="accent-terracotta"
              />
              <span>Featured on Home</span>
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cream border border-line text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={draft.published}
                onChange={(e) => setDraft((d) => ({ ...d, published: e.target.checked }))}
                className="accent-olive"
              />
              <span>{draft.published ? 'Published' : 'Draft'}</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : draft.published ? 'Publish post' : 'Save draft'}</span>
            </button>
          </div>
        </div>

        {showAiWriter && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Write with AI"
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[3px] animate-fade-soft"
            onClick={() => setShowAiWriter(false)}
          >
            <div
              className="relative w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-[#FFFBF7] border border-line shadow-[0_24px_70px_rgba(61,48,40,0.25)] p-5 sm:p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
                <div className="flex items-center gap-3">
                  <CuteSticker kind="butterfly" size={38} fluttering />
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">AI Journal Writer</h3>
                    <p className="text-[11px] text-muted">Generate a grounded draft for review — never auto-publishes.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAiWriter(false)}
                  aria-label="Close AI Writer"
                  className="p-2 rounded-full bg-card border border-line text-muted hover:text-ink cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <AdminAiJournalWriter
                products={products}
                onSaved={() => {
                  setShowAiWriter(false);
                  setMode('list');
                  window.location.reload();
                }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-8 space-y-4">
            <label className="block space-y-1">
              <span className="text-muted font-medium">Article Title *</span>
              <input
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="Notes on slow paper living: Sunday planning rituals"
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm font-medium text-ink"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-muted">Category *</span>
                <input
                  value={draft.category}
                  onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
                  placeholder="Planning Rituals"
                  className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted">Slug (optional)</span>
                <input
                  value={draft.slug}
                  onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                  placeholder="auto-generated-from-title"
                  className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted">Author</span>
                <input
                  value={draft.author}
                  onChange={(e) => setDraft((d) => ({ ...d, author: e.target.value }))}
                  placeholder="Vishu eStore Studio"
                  className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-muted">Read time (blank = auto calculate)</span>
                <input
                  value={draft.readTime}
                  onChange={(e) => setDraft((d) => ({ ...d, readTime: e.target.value }))}
                  placeholder="4 min read"
                  className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="text-muted">Published date label</span>
                <input
                  value={draft.publishedAt}
                  onChange={(e) => setDraft((d) => ({ ...d, publishedAt: e.target.value }))}
                  placeholder="27 Dec 2026"
                  className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-muted font-medium">Excerpt / Summary *</span>
              <textarea
                rows={2}
                value={draft.excerpt}
                onChange={(e) => setDraft((d) => ({ ...d, excerpt: e.target.value }))}
                placeholder="1-2 warm sentences displayed on the Home card and Blog shelf…"
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-muted font-medium">Article Body * (separate paragraphs with a blank line)</span>
              <textarea
                rows={11}
                value={draft.bodyText}
                onChange={(e) => setDraft((d) => ({ ...d, bodyText: e.target.value }))}
                placeholder={'Paragraph 1...\n\nParagraph 2...\n\nParagraph 3...'}
                className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm leading-relaxed text-ink"
              />
            </label>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <AdminFileDropzone
              label="Cover Artwork (16:10)"
              kind="image"
              slot="blog"
              maxMb={15}
              aspectClass="aspect-[16/10]"
              helperText="PNG, JPG, WebP · Shown on Blog cards & Article header"
              currentUrl={draft.imageUrl || undefined}
              onUploaded={(asset) => {
                setDraft((d) => ({ ...d, imageUrl: asset.url }));
                showAppToast('Blog cover uploaded.', { sticker: 'panda', title: 'Cover uploaded' });
              }}
              onRemove={() => setDraft((d) => ({ ...d, imageUrl: '' }))}
            />

            <label className="block space-y-1">
              <span className="text-muted">Fallback illustration style</span>
              <select
                value={draft.art}
                onChange={(e) => setDraft((d) => ({ ...d, art: e.target.value as ArtVariant }))}
                className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
              >
                {ART_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-2xl bg-cream/70 border border-line p-4 space-y-3">
              <div className="font-semibold text-ink">SEO Metadata</div>
              <label className="block space-y-1">
                <span className="text-muted">Meta title</span>
                <input
                  value={draft.metaTitle}
                  onChange={(e) => setDraft((d) => ({ ...d, metaTitle: e.target.value }))}
                  placeholder="Title | Vishu eStore Journal"
                  className="w-full rounded-xl bg-card border border-line px-3 py-1.5 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-muted">Meta description</span>
                <textarea
                  rows={2}
                  value={draft.metaDescription}
                  onChange={(e) => setDraft((d) => ({ ...d, metaDescription: e.target.value }))}
                  placeholder="Search snippet description…"
                  className="w-full rounded-xl bg-card border border-line px-3 py-1.5 text-xs"
                />
              </label>
            </div>
          </div>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Blog &amp; Journal Notes ({posts.length})</h2>
          <p className="text-xs text-muted mt-0.5">
            Create articles, pick the Home featured journal note, toggle drafts, or restore soft-deleted posts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAiWriter((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-olive text-white text-xs font-semibold hover:opacity-90 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{showAiWriter ? 'Hide AI Writer' : 'AI Journal Writer'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(emptyDraft());
              setMode('edit');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New journal post</span>
          </button>
        </div>
      </div>

      {showAiWriter && (
        <AdminAiJournalWriter
          products={products}
          onSaved={() => {
            setShowAiWriter(false);
            window.location.reload();
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search post title, slug, category…"
            className="w-full rounded-full bg-card border border-line pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-terracotta"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All'],
              ['published', 'Published'],
              ['draft', 'Drafts'],
              ['trashed', 'Trash'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setStatusFilter(key);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
                statusFilter === key
                  ? 'bg-ink text-white border-ink'
                  : 'bg-card border-line text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusFilter === 'trashed' && loadingTrashed ? (
        <AdminTableSkeleton rows={4} columns={4} label="Loading soft-deleted posts" />
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-2xl bg-card border border-dashed border-line p-10 text-center text-xs text-muted">
          {statusFilter === 'trashed' ? 'No soft-deleted posts in Trash.' : 'No journal posts match your filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPosts.slice((page - 1) * pageSize, page * pageSize).map((post) => (
            <div
              key={post.id}
              className="rounded-2xl bg-card border border-line p-4 flex gap-4 shadow-[var(--shadow-soft)]"
            >
              <div className="w-24 h-24 rounded-xl bg-cream border border-line overflow-hidden shrink-0 flex items-center justify-center">
                {post.imageUrl ? (
                  <img
                    src={resolveMediaUrl(post.imageUrl)}
                    alt={post.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-6 h-6 text-muted/60" />
                )}
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                    <span className="px-2 py-0.5 rounded-full bg-cream border border-line text-muted">
                      {post.category}
                    </span>
                    {post.featured && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blush text-terracotta font-medium">
                        <Sparkles className="w-2.5 h-2.5" /> Featured
                      </span>
                    )}
                    {statusFilter !== 'trashed' && (
                      <span
                        className={`px-2 py-0.5 rounded-full font-medium ${
                          post.published !== false
                            ? 'bg-sage/60 text-olive'
                            : 'bg-cream text-muted border border-line'
                        }`}
                      >
                        {post.published !== false ? 'Published' : 'Draft'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-semibold text-ink truncate">{post.title}</h3>
                  <p className="text-xs text-muted line-clamp-2 mt-0.5">{post.excerpt}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="text-muted">
                    {post.publishedAt} · {post.readTime}
                  </span>
                  {statusFilter === 'trashed' ? (
                    <button
                      type="button"
                      onClick={() =>
                        void onRestorePost(post.id).then((ok) => {
                          if (ok) void loadTrashed();
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-olive text-white font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {post.published !== false && (
                        <button
                          type="button"
                          onClick={() => onPreviewArticle(post.slug)}
                          className="p-1.5 rounded-full bg-cream border border-line text-muted hover:text-ink cursor-pointer"
                          title="Preview post"
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onUpdatePost(post.id, { published: post.published === false })}
                        className="px-2.5 py-1 rounded-full bg-cream border border-line text-muted hover:text-ink cursor-pointer"
                      >
                        {post.published !== false ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDraft(postToDraft(post));
                          setMode('edit');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-2.5 py-1 rounded-full bg-cream border border-line text-ink hover:border-terracotta cursor-pointer font-medium"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => askDelete(post.id)}
                        className={`p-1.5 rounded-full border cursor-pointer ${
                          confirmDeleteId === post.id
                            ? 'bg-terracotta text-white border-terracotta'
                            : 'bg-cream border-line text-terracotta hover:bg-blush/50'
                        }`}
                        title={confirmDeleteId === post.id ? 'Click again to confirm soft delete' : 'Move to Trash'}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminPagination
        totalItems={filteredPosts.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        label="posts"
      />
    </div>
  );
}
