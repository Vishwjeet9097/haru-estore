import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  CornerDownLeft,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { JournalPost, Product, RouteView } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';
import { getSoftBgForIndex } from '../utils/theme';
import { CuteSticker, WashiTapeStrip } from './CuteStickers';
import { StationeryArt } from './StationeryArt';

const RECENT_KEY = 'haru_recent_searches_v1';

const POPULAR_TERMS = [
  '2027 calendar',
  'Hangul',
  'Colouring',
  'Tracing',
  'Planner',
];

type SearchScope = 'all' | 'shop' | 'kids' | 'journal';

interface SearchItem {
  id: string;
  kind: 'product' | 'post';
  product?: Product;
  post?: JournalPost;
  title: string;
  subtitle: string;
  colorIndex: number;
}

interface SearchModalProps {
  open: boolean;
  query: string;
  products: Product[];
  posts: JournalPost[];
  cartProductIds: string[];
  onQueryChange: (value: string) => void;
  onClose: () => void;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string; postSlug?: string }) => void;
  onAddToCart: (productId: string) => void;
}

function readRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const cleaned = term.trim();
  const prev = readRecentSearches();
  if (!cleaned) return prev;
  const next = [cleaned, ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase())].slice(0, 5);
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/privacy restrictions
  }
  return next;
}

function highlightMatch(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'ig');
  const parts = text.split(regex);
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="bg-soft-3 text-text rounded-[4px] px-0.5 font-semibold">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

export function SearchModal({
  open,
  query,
  products,
  posts,
  cartProductIds,
  onQueryChange,
  onClose,
  onNavigate,
  onAddToCart,
}: SearchModalProps) {
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recent, setRecent] = useState<string[]>(readRecentSearches);
  const [stickerPopKey, setStickerPopKey] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    setRecent(readRecentSearches());
    setActiveIndex(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const liveProducts = useMemo(
    () => products.filter((p) => p.active && p.publishStatus === 'published'),
    [products]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const matchingProducts = useMemo(() => {
    if (!normalizedQuery) return liveProducts;
    return liveProducts.filter((p) =>
      [
        p.title,
        p.subtitle,
        p.category.replace(/-/g, ' '),
        p.format,
        p.language,
        ...(p.tags || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [liveProducts, normalizedQuery]);

  const matchingKids = useMemo(
    () => matchingProducts.filter((p) => p.category === 'kids-learning'),
    [matchingProducts]
  );

  const matchingPosts = useMemo(() => {
    if (!normalizedQuery) return posts;
    return posts.filter((post) =>
      [post.title, post.excerpt, post.category]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery)
    );
  }, [posts, normalizedQuery]);

  const results: SearchItem[] = useMemo(() => {
    const productItems = (source: Product[]): SearchItem[] =>
      source.map((p, idx) => ({
        id: `prod-${p.id}`,
        kind: 'product',
        product: p,
        title: p.title,
        subtitle: [p.format, p.pages > 0 ? `${p.pages} pages` : '', p.language]
          .filter(Boolean)
          .join(' · '),
        colorIndex: idx,
      }));

    const postItems: SearchItem[] = matchingPosts.map((post, idx) => ({
      id: `post-${post.id}`,
      kind: 'post',
      post,
      title: post.title,
      subtitle: `${post.category} · ${post.readTime}`,
      colorIndex: idx + 2,
    }));

    if (scope === 'shop') return productItems(matchingProducts);
    if (scope === 'kids') return productItems(matchingKids);
    if (scope === 'journal') return postItems;
    // "All" shows rich products first plus matching journal notes
    const capProducts = normalizedQuery ? matchingProducts : matchingProducts.slice(0, 5);
    const capPosts = normalizedQuery ? postItems : postItems.slice(0, 2);
    return [...productItems(capProducts), ...capPosts];
  }, [scope, matchingProducts, matchingKids, matchingPosts, normalizedQuery]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (results.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % results.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      } else if (e.key === 'Enter' && document.activeElement === inputRef.current) {
        e.preventDefault();
        const chosen = results[activeIndex];
        if (chosen) handleSelect(chosen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    const activeEl = itemRefs.current[activeIndex];
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleSelect = (item: SearchItem) => {
    if (query.trim()) {
      setRecent(saveRecentSearch(query));
    }
    onClose();
    if (item.kind === 'product' && item.product) {
      onNavigate('product', { productSlug: item.product.slug });
    } else if (item.kind === 'post' && item.post) {
      onNavigate('article', { postSlug: item.post.slug });
    }
  };

  const applySuggestion = (term: string) => {
    onQueryChange(term);
    setStickerPopKey((k) => k + 1);
    inputRef.current?.focus();
  };

  const removeRecent = (term: string) => {
    const next = recent.filter((r) => r !== term);
    setRecent(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  if (!open || typeof document === 'undefined') return null;

  const tabs: Array<{ id: SearchScope; label: string; count: number }> = [
    { id: 'all', label: 'All', count: matchingProducts.length + matchingPosts.length },
    { id: 'shop', label: 'Shop', count: matchingProducts.length },
    { id: 'kids', label: 'Kids Learning', count: matchingKids.length },
    { id: 'journal', label: 'Journal', count: matchingPosts.length },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 pt-12 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label="Search Haru eStore"
    >
      {/* Calm warm blurred backdrop */}
      <div
        className="fixed inset-0 bg-ink/38 backdrop-blur-[4px] transition-opacity"
        onClick={onClose}
      />

      {/* Stationery Command Search Card */}
      <div className="relative z-10 w-full max-w-2xl rounded-[26px] bg-surface border border-border-token shadow-[0_24px_64px_-16px_rgba(61,48,40,0.28)] animate-fade-soft flex flex-col max-h-[82dvh]">
        {/* Translucent washi tape strip */}
        <WashiTapeStrip
          pattern="striped"
          tone="soft-3"
          className="w-24 absolute -top-2.5 left-10 -rotate-[2deg] z-20"
        />

        {/* Peeking interactive fox buddy reacting as you search */}
        <button
          type="button"
          onClick={() => setStickerPopKey((k) => k + 1)}
          aria-label="Say hello to the search fox sticker"
          className="hidden sm:block absolute -top-8 right-10 z-20 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-primary transition-transform duration-200 hover:-translate-y-1"
        >
          <div key={`search-fox-${stickerPopKey}-${normalizedQuery.length}`} className="animate-sticker-pop">
            <CuteSticker kind={normalizedQuery ? 'panda' : 'fox'} size={50} />
          </div>
        </button>

        {/* Smart Search Input Header */}
        <div className="p-4 sm:p-5 pb-3.5 border-b border-border-token/80 space-y-3.5 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-soft-1 text-primary inline-flex items-center justify-center shrink-0">
              <Search className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            </span>

            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search 2027 calendars, Hangul words, planners, notes…"
              aria-label="Search store editions and journal notes"
              className="flex-1 min-w-0 bg-transparent text-[15px] sm:text-base font-medium text-text placeholder:text-muted/85 focus:outline-none"
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  onQueryChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="w-8 h-8 rounded-full hover:bg-background text-muted hover:text-text inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close search"
              className="px-2.5 h-8 rounded-full bg-background border border-border-token text-[11px] font-medium text-muted hover:text-text hover:border-primary/50 cursor-pointer transition-colors shrink-0"
            >
              Esc
            </button>
          </div>

          {/* Interactive Scope Filter Tabs */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] pb-0.5"
            role="tablist"
            aria-label="Filter search results"
          >
            {tabs.map((tab) => {
              const active = scope === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setScope(tab.id);
                    setStickerPopKey((k) => k + 1);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] ${
                    active
                      ? 'bg-primary text-primary-text shadow-xs'
                      : 'bg-background border border-border-token text-muted hover:text-text hover:border-primary/40'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-primary-text/85' : 'text-muted/80'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Smart Results Body */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-4">
          {/* Quick Picks & Recent Searches when query is empty */}
          {!normalizedQuery && (
            <div className="px-1.5 space-y-3">
              {recent.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted flex items-center gap-1.5">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>Recent searches</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((term) => (
                      <span
                        key={term}
                        className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-background border border-border-token text-xs text-text"
                      >
                        <button
                          type="button"
                          onClick={() => applySuggestion(term)}
                          className="hover:text-primary cursor-pointer"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeRecent(term)}
                          aria-label={`Remove ${term} from recent searches`}
                          className="w-4 h-4 rounded-full hover:bg-soft-1 inline-flex items-center justify-center text-muted hover:text-text cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-muted flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-primary" aria-hidden="true" />
                  <span>Popular picks</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => applySuggestion(term)}
                      className="px-3 py-1.5 rounded-full bg-soft-1/65 hover:bg-soft-1 border border-border-token/70 text-xs font-medium text-text hover:text-primary cursor-pointer transition-colors"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Rich Result Cards */}
          {results.length > 0 ? (
            <div className="space-y-1.5" role="listbox" aria-label="Search results">
              <p className="px-2 text-[11px] font-semibold text-muted">
                {normalizedQuery
                  ? `${results.length} ${results.length === 1 ? 'match' : 'matches'} for “${query.trim()}”`
                  : scope === 'journal'
                  ? 'Latest studio notes'
                  : 'Featured editions'}
              </p>

              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                const pastelBg = getSoftBgForIndex(item.colorIndex);
                const inCart = item.product ? cartProductIds.includes(item.product.id) : false;

                return (
                  <div
                    key={item.id}
                    className={`group flex items-center gap-3 p-2.5 rounded-[18px] transition-all duration-150 ${
                      isActive
                        ? 'bg-soft-1/55 ring-1 ring-primary/35 shadow-xs'
                        : 'hover:bg-background/90'
                    }`}
                  >
                    <button
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className="flex-1 min-w-0 flex items-center gap-3.5 text-left cursor-pointer focus:outline-none"
                    >
                      {/* Pastel-backed uncropped thumbnail */}
                      <div
                        className="w-12 h-14 sm:w-[54px] sm:h-[62px] rounded-[12px] border border-surface shadow-xs p-1 flex items-center justify-center shrink-0 overflow-hidden"
                        style={{ backgroundColor: pastelBg }}
                      >
                        {item.kind === 'product' && item.product ? (
                          item.product.imageUrl ? (
                            <img
                              src={resolveMediaUrl(item.product.imageUrl)}
                              alt={item.product.imageAlt || item.product.title}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-contain rounded-[8px]"
                            />
                          ) : (
                            <StationeryArt variant={item.product.art} compact />
                          )
                        ) : (
                          <BookOpen className="w-5 h-5 text-primary" strokeWidth={1.85} aria-hidden="true" />
                        )}
                      </div>

                      {/* Text & highlighted match */}
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[14px] font-semibold text-text truncate group-hover:text-primary transition-colors">
                            {highlightMatch(item.title, query)}
                          </span>
                        </div>
                        <p className="text-xs text-muted truncate">
                          {item.kind === 'post' ? 'Journal · ' : ''}
                          {highlightMatch(item.subtitle, query)}
                        </p>
                      </div>
                    </button>

                    {/* Right: Price + quick Add button (products) or Read chevron (posts) */}
                    {item.kind === 'product' && item.product ? (
                      <div className="flex items-center gap-2 shrink-0 pr-0.5">
                        <div className="text-right tabular-nums">
                          {item.product.salePrice ? (
                            <>
                              <p className="text-xs font-semibold text-primary leading-tight">
                                {formatINR(item.product.salePrice)}
                              </p>
                              <p className="text-[10px] text-muted line-through leading-tight">
                                {formatINR(item.product.price)}
                              </p>
                            </>
                          ) : (
                            <p className="text-xs sm:text-[13px] font-semibold text-primary">
                              {item.product.isFree ? 'Free' : formatINR(item.product.price)}
                            </p>
                          )}
                        </div>

                        {!item.product.isFree && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!inCart) onAddToCart(item.product!.id);
                            }}
                            disabled={inCart}
                            aria-label={
                              inCart
                                ? `${item.product.title} is in your bag`
                                : `Add ${item.product.title} to bag`
                            }
                            title={inCart ? 'In bag' : 'Quick add to bag'}
                            className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                              inCart
                                ? 'bg-soft-2 text-text cursor-default'
                                : 'bg-background border border-border-token text-text hover:bg-primary hover:text-primary-text hover:border-primary'
                            }`}
                          >
                            {inCart ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="pr-1.5 text-primary/80 shrink-0" aria-hidden="true">
                        <ArrowRight className="w-4 h-4" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            /* Adorable empty state with cat sticker */
            <div className="py-8 px-4 text-center space-y-3">
              <div className="flex justify-center">
                <CuteSticker kind="cat" size={58} />
              </div>
              <div className="space-y-1">
                <p className="font-display text-xl font-semibold text-text">
                  No matches for “{query.trim()}”
                </p>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Try searching for 2027 calendar, Hangul, colouring, or browse our full paper shelf.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange('');
                    setScope('all');
                  }}
                  className="px-4 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary cursor-pointer"
                >
                  Clear search
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate('shop', { category: 'all' });
                  }}
                  className="px-4 py-2 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark cursor-pointer"
                >
                  Browse all editions
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Clean Keyboard & Shop Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-border-token/80 bg-background/60 rounded-b-[26px] flex items-center justify-between gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text">
                ↑↓
              </span>
              Move
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text inline-flex items-center">
                <CornerDownLeft className="w-2.5 h-2.5" />
              </span>
              Open
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="px-1.5 py-0.5 rounded bg-surface border border-border-token font-medium text-text">
                Esc
              </span>
              Close
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (query.trim()) setRecent(saveRecentSearch(query));
              onClose();
              onNavigate(scope === 'journal' ? 'journal' : scope === 'kids' ? 'kids-learning' : 'shop', {
                category: 'all',
              });
            }}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>
              {scope === 'journal'
                ? 'Open full Journal'
                : scope === 'kids'
                ? 'Explore Kids Learning'
                : 'Browse all editions'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
