import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  Heart,
  Maximize2,
  Minimize2,
  PenLine,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { JournalPost, Product, ProductPreviewPage, RouteView } from '../types';
import { IMG_JOURNAL_BANNER } from '../data/seed';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';
import { showAppToast } from '../utils/toast';
import { CuteSticker, CuteStickerKind, WashiTapeStrip } from './CuteStickers';
import { StationeryArt } from './StationeryArt';
import { BookFlipPreviewModal } from './BookFlipPreviewModal';

const BOOKMARKS_KEY = 'haru_blog_bookmarks_v1';
const REACTIONS_KEY = 'haru_blog_reactions_v1';
const NOTES_KEY = 'haru_blog_margin_notes_v1';
const READER_PREFS_KEY = 'haru_blog_reader_prefs_v1';

type PaperTone = 'cream' | 'paper' | 'sage';
type FontScale = 'sm' | 'md' | 'lg';
type ReactionKey = 'loved' | 'helpful' | 'saved';

interface ReaderPrefs {
  fontScale: FontScale;
  paperTone: PaperTone;
  guideLine: boolean;
}

const DEFAULT_PREFS: ReaderPrefs = {
  fontScale: 'md',
  paperTone: 'cream',
  guideLine: false,
};

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/privacy storage errors cleanly
  }
}

function getStickerForCategory(category: string, index = 0): CuteStickerKind {
  const c = category.toLowerCase();
  if (c.includes('kid') || c.includes('hangul') || c.includes('learn')) return 'panda';
  if (c.includes('paper') || c.includes('print') || c.includes('tip')) return 'fox';
  if (c.includes('slow') || c.includes('ritual') || c.includes('living')) return 'bear';
  const cycle: CuteStickerKind[] = ['bear', 'panda', 'fox', 'cat', 'dog'];
  return cycle[index % cycle.length];
}

function getSoftToneForIndex(index: number): 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4' {
  const tones: Array<'soft-1' | 'soft-2' | 'soft-3' | 'soft-4'> = [
    'soft-1',
    'soft-3',
    'soft-2',
    'soft-4',
  ];
  return tones[index % tones.length];
}

function estimateWordCount(post: JournalPost): number {
  const text = [post.title, post.excerpt, ...post.body].join(' ');
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function parseReadMinutes(post: JournalPost): number {
  const match = post.readTime.match(/(\d+)/);
  if (match) return Math.max(1, parseInt(match[1], 10));
  const words = estimateWordCount(post);
  return Math.max(1, Math.round(words / 180));
}

function findMatchingProduct(post: JournalPost, products: Product[]): Product | undefined {
  const live = products.filter((p) => p.active && p.publishStatus === 'published' && !p.isFree);
  if (live.length === 0) return products[0];
  const cat = post.category.toLowerCase();
  const title = post.title.toLowerCase();
  if (cat.includes('kid') || title.includes('hangul')) {
    return live.find((p) => p.category === 'kids-learning') || live[0];
  }
  if (cat.includes('paper') || title.includes('calendar') || title.includes('2027')) {
    return live.find((p) => p.category === 'calendars-2027') || live[0];
  }
  return live.find((p) => p.category === 'planners') || live[0];
}

function isCoverArtwork(url?: string): boolean {
  if (!url) return false;
  return !url.includes('journal') && !url.includes('banner');
}

/* ──────────────────────────────────────────────────────────
   BLOG LIST PAGE (JournalView)
   Cute Korean stationery diary shelf with interactive filters,
   search, bookmarks, stickers & featured story spread
   ────────────────────────────────────────────────────────── */
export function JournalView({
  posts,
  onOpenPost,
}: {
  posts: JournalPost[];
  onOpenPost: (slug: string) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    readStorage<string[]>(BOOKMARKS_KEY, [])
  );
  const [stickerPopKey, setStickerPopKey] = useState(0);
  const [butterflyFlutter, setButterflyFlutter] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));
    return unique;
  }, [posts]);

  const toggleBookmark = (slug: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setBookmarks((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      writeStorage(BOOKMARKS_KEY, next);
      return next;
    });
    setStickerPopKey((k) => k + 1);
    setButterflyFlutter(false);
    window.requestAnimationFrame(() => setButterflyFlutter(true));
  };

  const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    setStickerPopKey((k) => k + 1);
    setButterflyFlutter(false);
    window.requestAnimationFrame(() => setButterflyFlutter(true));
  };

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (selectedCategory === 'saved' && !bookmarks.includes(post.slug)) return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'saved' &&
        post.category !== selectedCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q)
      );
    });
  }, [posts, selectedCategory, searchQuery, bookmarks]);

  const showFeaturedSpread =
    selectedCategory === 'all' && searchQuery.trim() === '' && filteredPosts.length > 0;
  const featuredPost = showFeaturedSpread ? filteredPosts[0] : null;
  const gridPosts = showFeaturedSpread ? filteredPosts.slice(1) : filteredPosts;
  const activeFilterSticker: CuteStickerKind =
    selectedCategory === 'saved'
      ? 'cat'
      : selectedCategory === 'all'
      ? 'bear'
      : getStickerForCategory(selectedCategory);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10 pb-8 space-y-10 sm:space-y-12 animate-fade-soft overflow-x-clip">
      {/* Taped Studio Desk Hero */}
      <section
        className="relative rounded-[28px] border border-border-token shadow-[var(--shadow-soft)] overflow-hidden"
        style={{
          background:
            'linear-gradient(125deg, var(--theme-soft-1) 0%, var(--theme-background) 52%, var(--theme-soft-3) 100%)',
        }}
      >
        {/* Subtle paper dots layer */}
        <div className="pointer-events-none absolute inset-0 paper-dots opacity-50" aria-hidden="true" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-center px-6 sm:px-10 lg:px-12 py-8 sm:py-10">
          {/* Left editorial copy */}
          <div className="lg:col-span-7 space-y-4 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 text-primary">
              <span className="font-script text-[28px] sm:text-[34px] leading-none">
                slow paper thoughts
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-text leading-[1.08] tracking-tight text-balance">
              Journal & Studio Notes
            </h1>

            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-xl mx-auto lg:mx-0">
              Calm morning rituals, practical home-printing guides, and gentle ways to learn Korean Hangul together on paper.
            </p>

            {/* Clean unboxed metadata */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 text-xs sm:text-[13px] text-muted pt-1 tabular-nums">
              <span>
                {posts.length} {posts.length === 1 ? 'note' : 'notes'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {categories.length} {categories.length === 1 ? 'topic' : 'topics'}
              </span>
              {bookmarks.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-primary font-medium">
                    {bookmarks.length} saved
                  </span>
                </>
              )}
            </div>

            {/* Cute sticker companion row */}
            <div className="flex items-center justify-center lg:justify-start gap-2 pt-2">
              {(['bear', 'panda', 'fox', 'cat', 'dog'] as CuteStickerKind[]).map((kind, i) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    setStickerPopKey((k) => k + 1);
                    setButterflyFlutter(false);
                    window.requestAnimationFrame(() => setButterflyFlutter(true));
                  }}
                  aria-label={`Say hello to the ${kind} sticker`}
                  className="cursor-pointer transition-transform duration-200 hover:-translate-y-1 hover:rotate-3 focus-visible:outline-2 focus-visible:outline-primary rounded-full"
                >
                  <div
                    key={`${kind}-${stickerPopKey}`}
                    className={stickerPopKey > 0 && i === stickerPopKey % 5 ? 'animate-sticker-pop' : ''}
                  >
                    <CuteSticker kind={kind} size={38} />
                  </div>
                </button>
              ))}
              <div className="pl-1 pointer-events-none" aria-hidden="true">
                <CuteSticker
                  key={`journal-bfly-${stickerPopKey}`}
                  kind="butterfly"
                  size={38}
                  fluttering={butterflyFlutter}
                />
              </div>
            </div>
          </div>

          {/* Right taped polaroid preview of featured post / desk scene */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <button
              type="button"
              onClick={() => posts[0] && onOpenPost(posts[0].slug)}
              className="group relative w-full max-w-[380px] bg-surface border border-border-token rounded-[22px] p-3 pb-4 shadow-[var(--shadow-polaroid)] rotate-[1.8deg] hover:rotate-0 hover:-translate-y-1 transition-[transform,box-shadow] duration-200 cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <WashiTapeStrip
                pattern="striped"
                tone="soft-3"
                className="w-24 absolute -top-2.5 left-1/2 -translate-x-1/2 -rotate-[2deg] z-20"
              />
              <div className="aspect-[16/10] w-full rounded-[14px] overflow-hidden bg-soft-4 flex items-center justify-center">
                <img
                  src={resolveMediaUrl(posts[0]?.imageUrl) || IMG_JOURNAL_BANNER}
                  alt={posts[0]?.title || 'Haru slow paper living desk scene'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="pt-3 px-1 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-primary">Latest studio note</p>
                  <p className="font-display text-[15px] font-semibold text-text truncate">
                    {posts[0]?.title || 'Notes on slow paper living'}
                  </p>
                </div>
                <span className="w-8 h-8 rounded-full bg-soft-1 text-primary inline-flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-text transition-colors">
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Filter Tabs + Clean Search */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Filter journal notes by topic"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => handleCategorySelect('all')}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap min-h-[40px] ${
              selectedCategory === 'all'
                ? 'bg-primary text-primary-text shadow-xs'
                : 'bg-surface border border-border-token text-text hover:border-primary/60'
            }`}
          >
            All notes
          </button>

          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              onClick={() => handleCategorySelect(cat)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap min-h-[40px] ${
                selectedCategory === cat
                  ? 'bg-primary text-primary-text shadow-xs'
                  : 'bg-surface border border-border-token text-text hover:border-primary/60'
              }`}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'saved'}
            onClick={() => handleCategorySelect('saved')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap min-h-[40px] ${
              selectedCategory === 'saved'
                ? 'bg-primary text-primary-text shadow-xs'
                : 'bg-surface border border-border-token text-text hover:border-primary/60'
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${selectedCategory === 'saved' ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span>Saved ({bookmarks.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes…"
              aria-label="Search journal notes"
              className="w-full h-10 pl-10 pr-9 rounded-full bg-surface border border-border-token text-sm text-text placeholder:text-muted focus:outline-none focus:border-primary transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 rounded-full hover:bg-background inline-flex items-center justify-center text-muted hover:text-text absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            key={`filter-sticker-${selectedCategory}-${stickerPopKey}`}
            className="hidden sm:inline-flex shrink-0 animate-sticker-pop"
            aria-hidden="true"
          >
            <CuteSticker kind={activeFilterSticker} size={40} />
          </div>
        </div>
      </section>

      {/* Featured Lead Diary Spread */}
      {featuredPost && (
        <section>
          <article
            onClick={() => onOpenPost(featuredPost.slug)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenPost(featuredPost.slug);
              }
            }}
            role="button"
            tabIndex={0}
            className="group relative rounded-[28px] bg-surface border border-dashed border-border-token p-5 sm:p-8 shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <WashiTapeStrip
              pattern="dotted"
              tone="soft-1"
              className="w-24 absolute -top-2.5 left-8 -rotate-[2deg] z-20"
            />

            <div className="hidden sm:block absolute -top-6 right-8 pointer-events-none transition-transform duration-200 group-hover:-translate-y-1 group-hover:rotate-6 z-20">
              <CuteSticker kind={getStickerForCategory(featuredPost.category, 0)} size={54} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-9 items-center">
              <div
                className="lg:col-span-6 aspect-[16/10] rounded-[20px] overflow-hidden border border-border-token/70 flex items-center justify-center p-2"
                style={{ backgroundColor: 'var(--theme-soft-1)' }}
              >
                {featuredPost.imageUrl ? (
                  <img
                    src={resolveMediaUrl(featuredPost.imageUrl)}
                    alt={featuredPost.title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full rounded-[14px] transition-transform duration-300 group-hover:scale-[1.02] ${
                      isCoverArtwork(featuredPost.imageUrl) ? 'object-contain' : 'object-cover'
                    }`}
                  />
                ) : (
                  <StationeryArt variant={featuredPost.art} />
                )}
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-muted flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-primary">{featuredPost.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredPost.publishedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {featuredPost.readTime}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => toggleBookmark(featuredPost.slug, e)}
                    aria-label={
                      bookmarks.includes(featuredPost.slug)
                        ? `Remove ${featuredPost.title} from saved notes`
                        : `Save ${featuredPost.title} for later`
                    }
                    className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      bookmarks.includes(featuredPost.slug)
                        ? 'bg-soft-1 border-primary text-primary'
                        : 'bg-background border-border-token text-muted hover:text-primary hover:border-primary'
                    }`}
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        bookmarks.includes(featuredPost.slug) ? 'fill-current' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <h2 className="font-display text-2xl sm:text-4xl font-semibold text-text group-hover:text-primary transition-colors leading-[1.16] text-balance">
                  {featuredPost.title}
                </h2>

                <p className="text-sm sm:text-base text-muted leading-relaxed max-w-xl">
                  {featuredPost.excerpt}
                </p>

                <div className="flex items-center gap-4 pt-2">
                  <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-text text-sm font-medium group-hover:bg-terracotta-dark transition-colors shadow-xs">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Read this note</span>
                  </span>
                  <span className="text-xs text-muted">By {featuredPost.author}</span>
                </div>
              </div>
            </div>
          </article>
        </section>
      )}

      {/* Taped Stationery Story Grid */}
      {gridPosts.length > 0 ? (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {gridPosts.map((post, idx) => {
            const tone = getSoftToneForIndex(idx + 1);
            const sticker = getStickerForCategory(post.category, idx + 1);
            const isSaved = bookmarks.includes(post.slug);
            return (
              <article
                key={post.id}
                onClick={() => onOpenPost(post.slug)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenPost(post.slug);
                  }
                }}
                role="button"
                tabIndex={0}
                className="group relative rounded-[24px] bg-surface border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-[transform,box-shadow] duration-200 cursor-pointer flex flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {/* Cute translucent washi tape strip */}
                <WashiTapeStrip
                  pattern={idx % 2 === 0 ? 'striped' : 'dotted'}
                  tone={tone}
                  className={`w-20 absolute -top-2 left-1/2 -translate-x-1/2 z-20 ${
                    idx % 2 === 0 ? 'rotate-[2deg]' : '-rotate-[2deg]'
                  }`}
                />

                {/* Tinted paper frame for image */}
                <div
                  className="aspect-[16/10] m-3 mb-0 rounded-[16px] overflow-hidden flex items-center justify-center p-2"
                  style={{ backgroundColor: `var(--theme-${tone})` }}
                >
                  {post.imageUrl ? (
                    <img
                      src={resolveMediaUrl(post.imageUrl)}
                      alt={post.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className={`w-full h-full rounded-[12px] transition-transform duration-300 group-hover:scale-[1.03] ${
                        isCoverArtwork(post.imageUrl) ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  ) : (
                    <StationeryArt variant={post.art} compact />
                  )}
                </div>

                {/* Card content */}
                <div className="p-5 pt-4 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-muted flex items-center gap-1.5 min-w-0 truncate">
                      <span className="font-semibold text-primary truncate">{post.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">{post.readTime}</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleBookmark(post.slug, e)}
                      aria-label={isSaved ? `Remove ${post.title} from saved` : `Save ${post.title}`}
                      className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        isSaved
                          ? 'bg-soft-1 text-primary'
                          : 'text-muted hover:bg-background hover:text-primary'
                      }`}
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <h2 className="font-display text-xl font-semibold text-text group-hover:text-primary transition-colors leading-snug text-balance">
                    {post.title}
                  </h2>

                  <p className="text-sm text-muted leading-relaxed line-clamp-3">
                    {post.excerpt}
                  </p>

                  <div className="mt-auto pt-3 border-t border-dashed border-border-token/80 flex items-center justify-between gap-2">
                    <span className="text-xs text-muted">{post.publishedAt}</span>
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-flex transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:rotate-6"
                        aria-hidden="true"
                      >
                        <CuteSticker kind={sticker} size={30} />
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                        <span>Read</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        filteredPosts.length === 0 && (
          <div className="rounded-[24px] bg-surface border border-dashed border-border-token p-10 text-center space-y-4">
            <div className="flex justify-center">
              <CuteSticker kind="cat" size={64} />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-semibold text-text">
                {selectedCategory === 'saved'
                  ? 'No saved notes yet'
                  : 'No matching notes found'}
              </h2>
              <p className="text-sm text-muted max-w-md mx-auto">
                {selectedCategory === 'saved'
                  ? 'Tap the little bookmark icon on any journal note to keep it cozy right here for later reading.'
                  : 'Try a softer keyword or browse every topic from the studio desk.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-primary text-primary-text text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer"
            >
              <span>Show all notes</span>
            </button>
          </div>
        )
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
   BLOG DETAIL READING PAGE (ArticleView)
   Cozy, ultra-focused Korean stationery reading sanctuary:
   - Slim sticky reading progress bar & compact controls
   - True Focus Mode (distraction-free calm layout)
   - Paper tone (Warm Cream / Crisp Paper / Soft Matcha)
   - Adjustable font size (A- / A / A+) & focus guide-line toggle
   - Tap-to-highlight current paragraph
   - Live reading buddy sticker reacting to progress + butterfly at 100%
   - Local stamp reactions & personal margin takeaway note
   - Matching real product card with 3D Book-Flip preview modal
   - Prev / Next post navigation & related notes
   ────────────────────────────────────────────────────────── */
export function ArticleView({
  post,
  allPosts = [],
  products = [],
  onBack,
  onOpenPost,
  onNavigate,
}: {
  post: JournalPost;
  allPosts?: JournalPost[];
  products?: Product[];
  onBack: () => void;
  onOpenPost?: (slug: string) => void;
  onNavigate?: (view: RouteView, extra?: { category?: string; productSlug?: string }) => void;
}) {
  const articleRef = useRef<HTMLDivElement | null>(null);
  const focusScrollRef = useRef<HTMLDivElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [prefs, setPrefs] = useState<ReaderPrefs>(() =>
    readStorage<ReaderPrefs>(READER_PREFS_KEY, DEFAULT_PREFS)
  );
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    readStorage<string[]>(BOOKMARKS_KEY, [])
  );
  const [reactionsMap, setReactionsMap] = useState<Record<string, ReactionKey[]>>(() =>
    readStorage<Record<string, ReactionKey[]>>(REACTIONS_KEY, {})
  );
  const [notesMap, setNotesMap] = useState<Record<string, string>>(() =>
    readStorage<Record<string, string>>(NOTES_KEY, {})
  );
  const [marginNoteDraft, setMarginNoteDraft] = useState('');
  const [noteSavedToast, setNoteSavedToast] = useState(false);
  const [activeParaIdx, setActiveParaIdx] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [buddyPopKey, setBuddyPopKey] = useState(0);
  const [finishedFlutter, setFinishedFlutter] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Sync draft note & reset scroll/focus when switching articles
  useEffect(() => {
    setMarginNoteDraft(notesMap[post.slug] || '');
    setActiveParaIdx(null);
    setProgress(0);
    setFinishedFlutter(false);
  }, [post.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track real reading progress inside the active scroll container (window or Focus Mode overlay)
  useEffect(() => {
    let rafId: number | null = null;
    const scroller = focusMode ? focusScrollRef.current : null;

    const updateProgress = () => {
      rafId = null;
      const el = articleRef.current;
      if (!el) return;
      if (scroller) {
        const maxScroll = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
        const pct = Math.max(0, Math.min(100, Math.round((scroller.scrollTop / maxScroll) * 100)));
        setProgress(pct);
        if (pct >= 96 && !finishedFlutter) setFinishedFlutter(true);
        return;
      }
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const totalScrollable = Math.max(1, el.offsetHeight - vh * 0.45);
      const readPx = Math.max(0, vh * 0.25 - rect.top);
      const pct = Math.max(0, Math.min(100, Math.round((readPx / totalScrollable) * 100)));
      setProgress(pct);
      if (pct >= 96 && !finishedFlutter) {
        setFinishedFlutter(true);
      }
    };

    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    const target: EventTarget = scroller || window;
    target.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      target.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [post.slug, focusMode, finishedFlutter]);

  // Escape exits Focus Mode nicely & lock background page scrolling
  useEffect(() => {
    if (!focusMode) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [focusMode]);

  const updatePrefs = (patch: Partial<ReaderPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      writeStorage(READER_PREFS_KEY, next);
      return next;
    });
  };

  const isSaved = bookmarks.includes(post.slug);
  const toggleBookmark = () => {
    setBookmarks((prev) => {
      const next = prev.includes(post.slug)
        ? prev.filter((s) => s !== post.slug)
        : [...prev, post.slug];
      writeStorage(BOOKMARKS_KEY, next);
      return next;
    });
    setBuddyPopKey((k) => k + 1);
  };

  const postReactions = reactionsMap[post.slug] || [];
  const toggleReaction = (key: ReactionKey) => {
    setReactionsMap((prev) => {
      const existing = prev[post.slug] || [];
      const updated = existing.includes(key)
        ? existing.filter((k) => k !== key)
        : [...existing, key];
      const next = { ...prev, [post.slug]: updated };
      writeStorage(REACTIONS_KEY, next);
      return next;
    });
    setBuddyPopKey((k) => k + 1);
  };

  const handleSaveMarginNote = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = marginNoteDraft.trim();
    setNotesMap((prev) => {
      const next = { ...prev };
      if (cleaned) next[post.slug] = cleaned;
      else delete next[post.slug];
      writeStorage(NOTES_KEY, next);
      return next;
    });
    setNoteSavedToast(true);
    setBuddyPopKey((k) => k + 1);
    showAppToast(cleaned ? 'Margin note saved to your device.' : 'Margin note cleared.', {
      sticker: 'dog',
      title: 'Note saved',
    });
    window.setTimeout(() => setNoteSavedToast(false), 1800);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      showAppToast('Article link copied to clipboard.', { sticker: 'dog', title: 'Link copied' });
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setCopiedLink(false);
    }
  };

  const buddySticker = getStickerForCategory(post.category);
  const totalMinutes = parseReadMinutes(post);
  const minutesLeft = Math.max(0, Math.ceil(totalMinutes * (1 - progress / 100)));

  const buddyNote =
    progress >= 96
      ? 'All done — lovely reading!'
      : progress >= 55
      ? 'Past halfway — enjoy the pace.'
      : progress >= 15
      ? 'Cozy reading in progress.'
      : 'Take a slow breath and read.';

  const paperSurfaceStyle =
    prefs.paperTone === 'paper'
      ? { backgroundColor: 'var(--theme-surface)' }
      : prefs.paperTone === 'sage'
      ? { backgroundColor: 'color-mix(in srgb, var(--theme-soft-2) 32%, var(--theme-surface))' }
      : { backgroundColor: 'var(--theme-background)' };

  const proseSizeClass =
    prefs.fontScale === 'sm'
      ? 'text-[15px] sm:text-[16px] leading-[1.82]'
      : prefs.fontScale === 'lg'
      ? 'text-[18px] sm:text-[20px] leading-[1.95]'
      : 'text-[16.5px] sm:text-[18px] leading-[1.9]';

  // Prev / Next posts & other notes
  const postIdx = allPosts.findIndex((p) => p.id === post.id);
  const prevPost = postIdx > 0 ? allPosts[postIdx - 1] : null;
  const nextPost = postIdx >= 0 && postIdx < allPosts.length - 1 ? allPosts[postIdx + 1] : null;
  const relatedPosts = allPosts.filter((p) => p.id !== post.id).slice(0, 2);

  // Matching real product for book-flip preview
  const matchingProduct = useMemo(() => findMatchingProduct(post, products), [post, products]);
  const previewPages: ProductPreviewPage[] = useMemo(() => {
    if (!matchingProduct) return [];
    if (matchingProduct.previewPages && matchingProduct.previewPages.length > 0) {
      return matchingProduct.previewPages;
    }
    return [
      {
        label: 'Cover',
        imageUrl: matchingProduct.imageUrl,
        art: matchingProduct.art,
        caption: matchingProduct.subtitle,
      },
    ];
  }, [matchingProduct]);

  // SVG progress ring values
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progress / 100);

  return (
    <div
      ref={focusScrollRef}
      className={`min-h-[75vh] transition-colors duration-300 ${
        focusMode ? 'fixed inset-0 z-50 overflow-y-auto' : 'relative'
      }`}
      style={paperSurfaceStyle}
    >
      {/* Top hairline reading progress indicator */}
      <div
        className="fixed top-0 inset-x-0 h-[3px] bg-border-token/40 z-[60] pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full w-full bg-primary origin-left transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      {/* Compact Sticky Reading Toolbar (slim <= 52px so mobile sticky stays airy) */}
      <div className="sticky top-0 z-40 backdrop-blur-md bg-surface/88 border-b border-border-token/70">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-12 sm:h-[52px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => (focusMode ? setFocusMode(false) : onBack())}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted hover:text-text transition-colors cursor-pointer shrink-0 min-h-[36px]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="whitespace-nowrap">{focusMode ? 'Exit focus' : 'Journal'}</span>
            </button>

            <span className="hidden md:inline text-border-token" aria-hidden="true">
              |
            </span>
            <span className="hidden md:inline text-xs text-muted truncate max-w-[260px]">
              {post.title}
            </span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <span className="hidden sm:inline text-[11px] font-medium text-muted tabular-nums pr-1.5">
              {progress}%
            </span>

            {/* Font size quick stepper */}
            <div
              className="inline-flex items-center rounded-full bg-background border border-border-token p-0.5"
              role="group"
              aria-label="Text size"
            >
              {(['sm', 'md', 'lg'] as FontScale[]).map((scale, i) => (
                <button
                  key={scale}
                  type="button"
                  onClick={() => updatePrefs({ fontScale: scale })}
                  aria-pressed={prefs.fontScale === scale}
                  aria-label={
                    scale === 'sm' ? 'Smaller text' : scale === 'md' ? 'Medium text' : 'Larger text'
                  }
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center font-serif cursor-pointer transition-colors ${
                    i === 0 ? 'text-[11px]' : i === 1 ? 'text-[13px]' : 'text-[15px]'
                  } ${
                    prefs.fontScale === scale
                      ? 'bg-primary text-primary-text'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  A
                </button>
              ))}
            </div>

            {/* Paper tone dots */}
            <div
              className="hidden sm:inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-background border border-border-token"
              role="group"
              aria-label="Paper tone"
            >
              {(
                [
                  { id: 'cream', label: 'Warm cream paper', color: 'var(--theme-background)' },
                  { id: 'paper', label: 'Crisp white paper', color: 'var(--theme-surface)' },
                  { id: 'sage', label: 'Soft calm tint', color: 'var(--theme-soft-2)' },
                ] as const
              ).map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => updatePrefs({ paperTone: tone.id })}
                  aria-label={tone.label}
                  aria-pressed={prefs.paperTone === tone.id}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    prefs.paperTone === tone.id
                      ? 'ring-2 ring-primary scale-105'
                      : 'border border-border-token hover:scale-105'
                  }`}
                  style={{ backgroundColor: tone.color }}
                />
              ))}
            </div>

            {/* Focus Mode toggle */}
            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              aria-pressed={focusMode}
              title={focusMode ? 'Exit focus mode (Esc)' : 'Distraction-free focus mode'}
              className={`inline-flex items-center gap-1 px-2.5 sm:px-3 h-8 rounded-full border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                focusMode
                  ? 'bg-primary text-primary-text border-primary'
                  : 'bg-background text-text border-border-token hover:border-primary'
              }`}
            >
              {focusMode ? (
                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{focusMode ? 'Focused' : 'Focus'}</span>
            </button>

            {/* Bookmark */}
            <button
              type="button"
              onClick={toggleBookmark}
              aria-label={isSaved ? 'Remove bookmark' : 'Save note for later'}
              aria-pressed={isSaved}
              className={`w-8 h-8 rounded-full border inline-flex items-center justify-center cursor-pointer transition-colors ${
                isSaved
                  ? 'bg-soft-1 border-primary text-primary'
                  : 'bg-background border-border-token text-muted hover:text-primary hover:border-primary'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>

            {/* Copy link */}
            <button
              type="button"
              onClick={handleCopyShareLink}
              aria-label={copiedLink ? 'Link copied' : 'Copy link'}
              className="hidden sm:inline-flex w-8 h-8 rounded-full border bg-background border-border-token text-muted hover:text-primary hover:border-primary items-center justify-center cursor-pointer transition-colors"
            >
              {copiedLink ? (
                <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div
        ref={articleRef}
        className={`mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-16 sm:pb-20 animate-fade-soft ${
          focusMode
            ? 'max-w-[740px]'
            : 'max-w-[1160px] grid grid-cols-1 xl:grid-cols-12 gap-10 xl:gap-12 items-start'
        }`}
      >
        {/* Main Reading Column */}
        <article className={focusMode ? 'space-y-8' : 'xl:col-span-8 space-y-8 max-w-[740px] mx-auto w-full'}>
          {/* Serene Editorial Header */}
          <header className="text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-xs sm:text-[13px] text-muted">
              <span className="font-semibold text-primary">{post.category}</span>
              <span aria-hidden="true">·</span>
              <span>{post.publishedAt}</span>
              <span aria-hidden="true">·</span>
              <span>{post.readTime}</span>
              <span aria-hidden="true">·</span>
              <span>{post.author}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-[42px] lg:text-[46px] font-semibold text-text leading-[1.14] tracking-tight text-balance">
              {post.title}
            </h1>

            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-2xl mx-auto">
              {post.excerpt}
            </p>
          </header>

          {/* Taped Polaroid Cover Spread */}
          <figure className="relative">
            <WashiTapeStrip
              pattern="striped"
              tone="soft-3"
              className="w-24 sm:w-28 absolute -top-2.5 left-1/2 -translate-x-1/2 rotate-[1deg] z-20"
            />
            {!focusMode && (
              <button
                type="button"
                onClick={() => setBuddyPopKey((k) => k + 1)}
                aria-label="Tap reading buddy sticker"
                className="hidden sm:block absolute -bottom-5 -right-4 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-primary rounded-full"
              >
                <div key={`cover-buddy-${buddyPopKey}`} className="animate-sticker-pop">
                  <CuteSticker kind={buddySticker} size={58} />
                </div>
              </button>
            )}

            <div
              className="rounded-[24px] bg-surface border border-border-token p-3 sm:p-4 shadow-[var(--shadow-polaroid)]"
            >
              <div
                className="aspect-[16/9] rounded-[16px] overflow-hidden flex items-center justify-center p-2"
                style={{ backgroundColor: 'var(--theme-soft-1)' }}
              >
                {post.imageUrl ? (
                  <img
                    src={resolveMediaUrl(post.imageUrl)}
                    alt={post.title}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full rounded-[12px] ${
                      isCoverArtwork(post.imageUrl) ? 'object-contain' : 'object-cover'
                    }`}
                  />
                ) : (
                  <StationeryArt variant={post.art} />
                )}
              </div>
            </div>
          </figure>

          {/* Cute Reading Buddy Mood Bar (mobile & tablet, compact on desktop too) */}
          {!focusMode && (
            <div className="rounded-[20px] bg-surface/90 border border-dashed border-border-token px-4 sm:px-5 py-3 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setBuddyPopKey((k) => k + 1)}
                  className="shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-primary"
                  aria-label="Cheer with reading buddy"
                >
                  <div key={`bar-buddy-${buddyPopKey}`} className="animate-sticker-pop">
                    <CuteSticker kind={buddySticker} size={38} />
                  </div>
                </button>
                <div className="min-w-0">
                  <p className="text-xs sm:text-[13px] font-medium text-text truncate">
                    {buddyNote}
                  </p>
                  <p className="text-[11px] text-muted tabular-nums">
                    {progress >= 96
                      ? 'Finished reading'
                      : `${minutesLeft || 1} min left · ${progress}% read`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {/* Optional calm reading guide-line toggle */}
                <button
                  type="button"
                  onClick={() => updatePrefs({ guideLine: !prefs.guideLine })}
                  aria-pressed={prefs.guideLine}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap ${
                    prefs.guideLine
                      ? 'bg-soft-3 border-primary/50 text-text'
                      : 'bg-background border-border-token text-muted hover:text-text'
                  }`}
                >
                  <Eye className="w-3 h-3" aria-hidden="true" />
                  <span>Highlight line</span>
                </button>
                {progress >= 96 && (
                  <CuteSticker kind="butterfly" size={32} fluttering />
                )}
              </div>
            </div>
          )}

          {/* Focused Reading Body (65ch measure, drop cap, tap-to-focus paragraph) */}
          <div className={`space-y-6 text-text/92 font-sans ${proseSizeClass}`}>
            {post.body.map((para, idx) => {
              const isHeading = /^#{1,3}\s+/.test(para);
              const cleanText = para.replace(/^#{1,3}\s+/, '');
              const isHighlighted = prefs.guideLine && activeParaIdx === idx;
              const showDropCap = idx === 0 && !isHeading && cleanText.length > 40;

              if (isHeading) {
                return (
                  <h2
                    key={idx}
                    className="font-display text-2xl sm:text-[28px] font-semibold text-text pt-4 leading-snug text-balance"
                  >
                    {cleanText}
                  </h2>
                );
              }

              return (
                <div key={idx}>
                  <p
                    onClick={() =>
                      prefs.guideLine
                        ? setActiveParaIdx((prev) => (prev === idx ? null : idx))
                        : undefined
                    }
                    className={`rounded-2xl transition-colors duration-200 ${
                      prefs.guideLine ? 'px-4 py-2.5 -mx-4 cursor-pointer' : ''
                    } ${
                      isHighlighted
                        ? 'bg-soft-3/45 text-text'
                        : prefs.guideLine && activeParaIdx !== null
                        ? 'opacity-55 hover:opacity-90'
                        : ''
                    } ${
                      showDropCap
                        ? 'first-letter:float-left first-letter:font-display first-letter:text-[3.4rem] first-letter:leading-[0.82] first-letter:pr-3 first-letter:pt-1 first-letter:font-semibold first-letter:text-primary'
                        : ''
                    }`}
                  >
                    {cleanText}
                  </p>
                  {idx < post.body.length - 1 && (
                    <div
                      className="flex items-center justify-center gap-2 pt-5 text-primary/40 select-none"
                      aria-hidden="true"
                    >
                      <span className="w-6 h-px bg-border-token" />
                      <Sparkles className="w-3 h-3" />
                      <span className="w-6 h-px bg-border-token" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Cute Completion Divider */}
          <div className="pt-4 flex flex-col items-center gap-2 text-center">
            <div className="flex items-center gap-2">
              <CuteSticker
                kind="butterfly"
                size={36}
                fluttering={progress >= 90 || finishedFlutter}
              />
              <span className="font-script text-2xl sm:text-3xl text-primary leading-none">
                thank you for reading slowly
              </span>
            </div>
            <p className="text-xs text-muted">
              Written by {post.author} · {post.publishedAt}
            </p>
          </div>

          {/* Interactive Reader Stamp Reactions (user's own local saved state) */}
          <section className="rounded-[24px] bg-surface border border-dashed border-border-token p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-primary">How did this note feel?</p>
                <p className="text-xs text-muted mt-0.5">
                  Stamp your favourite reaction — saved privately on this device.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: 'loved', label: 'Loved it', sticker: 'bear' as CuteStickerKind },
                    { key: 'helpful', label: 'Helpful', sticker: 'fox' as CuteStickerKind },
                    { key: 'saved', label: 'Try soon', sticker: 'panda' as CuteStickerKind },
                  ] as const
                ).map((item) => {
                  const active = postReactions.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleReaction(item.key)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-all duration-200 min-h-[40px] ${
                        active
                          ? 'bg-soft-1 border-primary text-text shadow-xs -translate-y-0.5'
                          : 'bg-background border-border-token text-muted hover:border-primary/60 hover:text-text'
                      }`}
                    >
                      <span className={active ? 'animate-sticker-pop inline-flex' : 'inline-flex'}>
                        <CuteSticker kind={item.sticker} size={24} />
                      </span>
                      <span>{item.label}</span>
                      {active && (
                        <Heart className="w-3 h-3 text-primary fill-primary" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Diary Margin Note */}
            <form
              onSubmit={handleSaveMarginNote}
              className="pt-4 border-t border-dashed border-border-token/80 space-y-2.5"
            >
              <label
                htmlFor="haru-margin-note"
                className="flex items-center gap-1.5 text-xs font-semibold text-text"
              >
                <PenLine className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                <span>Personal margin note</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="haru-margin-note"
                  type="text"
                  value={marginNoteDraft}
                  onChange={(e) => setMarginNoteDraft(e.target.value)}
                  maxLength={180}
                  placeholder="Jot a tiny takeaway to remember later…"
                  className="flex-1 h-10 px-4 rounded-full bg-background border border-border-token text-sm text-text placeholder:text-muted focus:outline-none focus:border-primary"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-5 h-10 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {noteSavedToast ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <span>Save note</span>
                  )}
                </button>
              </div>
              {notesMap[post.slug] && !noteSavedToast && (
                <p className="text-xs text-muted italic pl-1">
                  Kept in your margin: “{notesMap[post.slug]}”
                </p>
              )}
            </form>
          </section>

          {/* Matching Real Studio Product Card (with Book-Flip Preview!) */}
          {matchingProduct && (
            <section className="relative rounded-[24px] bg-soft-1/75 border border-border-token p-5 sm:p-6 shadow-[var(--shadow-soft)]">
              <WashiTapeStrip
                pattern="dotted"
                tone="soft-3"
                className="w-20 absolute -top-2 right-8 rotate-[2deg] z-10"
              />
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="shrink-0 w-[112px] h-[148px] rounded-[14px] bg-surface border border-border-token p-1.5 shadow-sm cursor-pointer transition-transform duration-200 hover:-translate-y-0.5 flex items-center justify-center"
                  aria-label={`Flip preview pages of ${matchingProduct.title}`}
                >
                  {matchingProduct.imageUrl ? (
                    <img
                      src={resolveMediaUrl(matchingProduct.imageUrl)}
                      alt={matchingProduct.imageAlt || matchingProduct.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-[8px]"
                    />
                  ) : (
                    <StationeryArt variant={matchingProduct.art} compact />
                  )}
                </button>

                <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                  <p className="text-[11px] font-semibold text-primary">
                    From the studio desk
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-text leading-snug">
                    {matchingProduct.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed line-clamp-2">
                    {matchingProduct.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
                    <span className="text-sm font-semibold text-text tabular-nums mr-1">
                      {formatINR(matchingProduct.salePrice ?? matchingProduct.price)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border-token text-xs font-medium text-text hover:border-primary hover:text-primary transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Flip preview</span>
                    </button>
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => {
                          setFocusMode(false);
                          onNavigate('product', { productSlug: matchingProduct.slug });
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark transition-colors cursor-pointer"
                      >
                        <span>View edition</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Prev / Next Article Navigation */}
          {(prevPost || nextPost) && (
            <nav
              aria-label="Adjacent journal notes"
              className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2"
            >
              {prevPost ? (
                <button
                  type="button"
                  onClick={() => {
                    setFocusMode(false);
                    onOpenPost?.(prevPost.slug);
                  }}
                  className="text-left rounded-[18px] bg-surface border border-border-token p-4 hover:border-primary transition-colors cursor-pointer flex items-center gap-3 shadow-xs"
                >
                  <ChevronLeft className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">Previous note</p>
                    <p className="font-display text-sm font-semibold text-text truncate">
                      {prevPost.title}
                    </p>
                  </div>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextPost && (
                <button
                  type="button"
                  onClick={() => {
                    setFocusMode(false);
                    onOpenPost?.(nextPost.slug);
                  }}
                  className="text-right rounded-[18px] bg-surface border border-border-token p-4 hover:border-primary transition-colors cursor-pointer flex items-center justify-end gap-3 shadow-xs"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">Next note</p>
                    <p className="font-display text-sm font-semibold text-text truncate">
                      {nextPost.title}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                </button>
              )}
            </nav>
          )}

          {/* Keep Reading (mobile & when focused off) */}
          {relatedPosts.length > 0 && !focusMode && (
            <section className="pt-4 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-text">Keep reading</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {relatedPosts.map((rp, i) => (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onOpenPost?.(rp.slug)}
                    className="group text-left rounded-[20px] bg-surface border border-border-token p-4 hover:border-primary hover:-translate-y-0.5 transition-[transform,border-color] duration-200 cursor-pointer flex items-center gap-4 shadow-xs"
                  >
                    <div
                      className="w-16 h-16 rounded-[12px] shrink-0 overflow-hidden flex items-center justify-center p-1"
                      style={{ backgroundColor: `var(--theme-${getSoftToneForIndex(i)})` }}
                    >
                      {rp.imageUrl ? (
                        <img
                          src={resolveMediaUrl(rp.imageUrl)}
                          alt={rp.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className={`w-full h-full rounded-[8px] ${
                            isCoverArtwork(rp.imageUrl) ? 'object-contain' : 'object-cover'
                          }`}
                        />
                      ) : (
                        <CuteSticker kind={getStickerForCategory(rp.category, i)} size={40} />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-[11px] font-medium text-primary">
                        {rp.category} · {rp.readTime}
                      </p>
                      <p className="font-display text-sm font-semibold text-text group-hover:text-primary transition-colors line-clamp-2 leading-snug">
                        {rp.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </article>

        {/* Calm Sticky Desktop Reading Companion Rail (hidden in Focus Mode) */}
        {!focusMode && (
          <aside className="hidden xl:flex xl:col-span-4 flex-col gap-5 sticky top-20">
            {/* Live Progress & Buddy Sticker Card */}
            <div className="relative rounded-[22px] bg-surface border border-dashed border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)]">
              <WashiTapeStrip
                pattern="striped"
                tone="soft-2"
                className="w-16 absolute -top-2 right-6 rotate-[2deg]"
              />

              <div className="flex items-center gap-4">
                <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                  <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--theme-border)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--theme-primary)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringDashOffset}
                      className="transition-[stroke-dashoffset] duration-150 ease-out"
                    />
                  </svg>
                  <span className="absolute text-[11px] font-semibold text-text tabular-nums">
                    {progress}%
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text leading-tight">Reading buddy</p>
                  <p className="text-xs text-muted mt-0.5 leading-snug">{buddyNote}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-dashed border-border-token/80">
                <button
                  type="button"
                  onClick={() => setBuddyPopKey((k) => k + 1)}
                  className="inline-flex items-center gap-2 cursor-pointer group focus-visible:outline-2 focus-visible:outline-primary rounded-full"
                >
                  <div key={`rail-buddy-${buddyPopKey}`} className="animate-sticker-pop">
                    <CuteSticker kind={buddySticker} size={44} />
                  </div>
                  <span className="text-xs text-muted group-hover:text-primary transition-colors">
                    {minutesLeft === 0 ? 'Lovely finish!' : `${minutesLeft} min left`}
                  </span>
                </button>
                <CuteSticker
                  kind="butterfly"
                  size={34}
                  fluttering={progress >= 90 || finishedFlutter}
                />
              </div>

              {/* Comfort quick controls */}
              <div className="pt-2 border-t border-dashed border-border-token/80 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setFocusMode(true)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enter focus mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => updatePrefs({ guideLine: !prefs.guideLine })}
                  aria-pressed={prefs.guideLine}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                    prefs.guideLine
                      ? 'bg-soft-3 border-primary/50 text-text'
                      : 'bg-background border-border-token text-text hover:border-primary'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{prefs.guideLine ? 'Line highlight on' : 'Tap to highlight lines'}</span>
                </button>
              </div>
            </div>

            {/* Quiet Matching Studio Edition Card */}
            {matchingProduct && (
              <div className="rounded-[22px] bg-surface border border-border-token p-5 space-y-3 shadow-[var(--shadow-soft)]">
                <p className="text-[11px] font-semibold text-primary">Pairs nicely with this note</p>
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="w-16 h-20 rounded-[12px] bg-soft-1/70 border border-border-token p-1 shrink-0 cursor-pointer flex items-center justify-center"
                    aria-label={`Preview ${matchingProduct.title}`}
                  >
                    {matchingProduct.imageUrl ? (
                      <img
                        src={resolveMediaUrl(matchingProduct.imageUrl)}
                        alt={matchingProduct.title}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain rounded-[8px]"
                      />
                    ) : (
                      <StationeryArt variant={matchingProduct.art} compact />
                    )}
                  </button>
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-display text-sm font-semibold text-text leading-snug line-clamp-2">
                      {matchingProduct.title}
                    </h3>
                    <p className="text-xs font-semibold text-muted tabular-nums">
                      {formatINR(matchingProduct.salePrice ?? matchingProduct.price)}
                    </p>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Flip preview →
                    </button>
                  </div>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {matchingProduct && (
        <BookFlipPreviewModal
          open={previewOpen}
          product={matchingProduct}
          pages={previewPages}
          initialIndex={0}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
