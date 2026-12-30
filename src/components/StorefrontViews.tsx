import { FormEvent, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Flag,
  Heart,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Tablet,
} from 'lucide-react';
import {
  AgeGroup,
  AppState,
  KidsSkill,
  Product,
  ProductPreviewPage,
  RouteView,
} from '../types';
import { CATEGORIES, IMG_JOURNAL_BANNER, KIDS_SKILLS } from '../data/seed';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';
import { showAppToast } from '../utils/toast';
import { getSoftBgForIndex } from '../utils/theme';
import { ProductCard } from './ProductCard';
import { HomeHeroBanner } from './HomeHeroBanner';
import { CuteHowItWorks } from './CuteHowItWorks';
import { BookFlipPreviewModal } from './BookFlipPreviewModal';
import {
  BotanicalLeaf,
  HandSparkle,
  StationeryArt,
} from './StationeryArt';
import { CalendarWideBanner } from './CalendarProductKit';
import { PortraitProductBanner } from './PortraitProductBanner';
import { ProductCardSkeleton, SkeletonImage, useDelayedVisible } from './Skeletons';

interface StorefrontProps {
  state: AppState;
  route: RouteView;
  activeCategory: string;
  activeProductSlug: string | null;
  activePostSlug: string | null;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string; postSlug?: string }) => void;
  onAddToCart: (productId: string) => void;
  onOpenCart: () => void;
  onToggleWishlist: (productId: string) => void;
  onAddReview: (productId: string, author: string, rating: number, comment: string) => void;
  onReportReview: (productId: string, reviewId: string) => void;
  onUnlockFreebie: (productId: string, name: string, email: string, consent18: boolean) => void;
  onDownloadFreebie: (product: Product) => void;
}

export function HomeView({
  state,
  loading = false,
  onNavigate,
  onAddToCart,
  onOpenCart,
  onToggleWishlist,
}: Pick<StorefrontProps, 'state' | 'onNavigate' | 'onAddToCart' | 'onOpenCart' | 'onToggleWishlist'> & { loading?: boolean }) {
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const showDelayedSkeleton = useDelayedVisible(loading, 200);

  const activeProducts = state.products.filter((p) => p.active && p.publishStatus === 'published' && !p.isFree);
  const favouritesPool = activeProducts.filter((p) => p.isBestSeller);
  const favourites = (favouritesPool.length >= 3 ? favouritesPool : activeProducts).slice(0, 8);
  const newArrivalsPool = activeProducts.filter((p) => p.isNew);
  const newArrivals = (newArrivalsPool.length >= 5 ? newArrivalsPool : activeProducts).slice(0, 5);
  const bundleProduct = activeProducts.find((p) => p.isBundle);
  const freebieProduct = state.products.find((p) => p.isFree && p.publishStatus === 'published');
  const activeCoupon = state.coupons.find((c) => c.active);
  const uiConfig = state.uiConfig;
  const sections = uiConfig?.sections;
  const headings = uiConfig?.headings;
  const featuredRelease = uiConfig?.featuredRelease;
  const featuredSlug = featuredRelease?.productSlug;
  const calendarB =
    (featuredSlug ? state.products.find((p) => p.slug === featuredSlug && p.publishStatus === 'published') : undefined) ||
    state.products.find((p) => p.productKey === 'B' && p.publishStatus === 'published') ||
    activeProducts[0];
  const visiblePosts = state.posts.filter((p) => p.published !== false);

  // Hide verified reviews completely until genuine, approved, non-demo verified buyer reviews exist
  const verifiedReviews = useMemo(
    () =>
      state.products.flatMap((p) =>
        p.reviews
          .filter((r) => r.approved && r.verifiedBuyer && !r.isDemo)
          .map((r) => ({ ...r, productTitle: p.title, productSlug: p.slug }))
      ),
    [state.products]
  );

  const scrollFavourites = (direction: 'prev' | 'next') => {
    const el = carouselRef.current;
    if (!el) return;
    const distance = Math.max(280, el.clientWidth * 0.72);
    el.scrollBy({ left: direction === 'next' ? distance : -distance, behavior: 'smooth' });
  };

  const membershipBox = state.settings.membershipBox;
  const showMembership = Boolean(
    membershipBox?.enabled &&
      Array.isArray(membershipBox.benefits) &&
      membershipBox.benefits.filter((b) => b.trim()).length > 0
  );
  const socialLinks = state.settings.socialLinks;
  const validSocialLinks =
    socialLinks?.enabled && Array.isArray(socialLinks.links)
      ? socialLinks.links.filter((l) => l.label.trim() && /^https?:\/\//i.test(l.url.trim()))
      : [];
  const showSocial = validSocialLinks.length > 0;
  const showRightCol = showMembership || showSocial;

  const featuredFive = favourites.slice(0, 5);
  void carouselRef;
  void scrollFavourites;

  return (
    <div className="space-y-16 sm:space-y-20 animate-fade-soft">
      {/* 1 & 2. HOME HERO BANNER + TRUST STRIP */}
      {sections?.showHeroBanner !== false && (
        <HomeHeroBanner
          banner={state.settings.heroBanner}
          products={state.products}
          heroTitle={state.settings.heroTitle}
          heroSubtitle={state.settings.heroSubtitle}
          tagline={state.settings.tagline}
          loading={loading}
          onNavigate={onNavigate}
        />
      )}

      {/* 3. PRODUCT SECTION (Desktop: 5 cards + ~270px optional right column; 3 tablet; 2 mobile) */}
      {sections?.showFavourites !== false && (
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs text-primary font-medium mb-1">{headings?.favouritesEyebrow || 'Reader picks'}</p>
            <h2 className="font-display text-2xl sm:text-3xl text-text font-semibold">{headings?.favouritesTitle || 'Favourites'}</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View all</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className={`flex flex-col ${showRightCol ? 'lg:flex-row lg:items-start gap-5' : ''}`}>
          <div
            className="flex-1 min-w-0 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
            aria-busy={showDelayedSkeleton || (loading && featuredFive.length === 0) ? 'true' : undefined}
            aria-label={showDelayedSkeleton || (loading && featuredFive.length === 0) ? 'Loading favourites' : undefined}
          >
            {showDelayedSkeleton || (loading && featuredFive.length === 0)
              ? Array.from({ length: 5 }).map((_, idx) => (
                  <ProductCardSkeleton key={`fav-skel-${idx}`} />
                ))
              : featuredFive.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    colorIndex={idx}
                    isWishlisted={state.wishlist.includes(product.id)}
                    inCart={state.cart.some((c) => c.productId === product.id)}
                    onOpenProduct={(slug) => onNavigate('product', { productSlug: slug })}
                    onAddToCart={onAddToCart}
                    onOpenCart={onOpenCart}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
          </div>

          {showRightCol && (
            <aside className="w-full lg:w-[270px] shrink-0 space-y-4">
              {showMembership && membershipBox && (
                <div className="rounded-[18px] bg-soft-1 border border-border-token p-5 space-y-3 shadow-[var(--shadow-soft)]">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">Membership</p>
                    <h3 className="font-display text-lg font-semibold text-text leading-snug">
                      {membershipBox.title || 'Haru Club'}
                    </h3>
                    {membershipBox.description && (
                      <p className="text-xs text-muted leading-relaxed">{membershipBox.description}</p>
                    )}
                  </div>
                  <ul className="space-y-1.5 text-xs text-text">
                    {membershipBox.benefits
                      .filter((b) => b.trim())
                      .map((benefit, i) => (
                        <li key={`${benefit}-${i}`} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{benefit}</span>
                        </li>
                      ))}
                  </ul>
                  {membershipBox.ctaLabel && membershipBox.ctaUrl && (
                    <a
                      href={membershipBox.ctaUrl}
                      rel={membershipBox.ctaUrl.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-full bg-primary text-primary-text text-xs font-medium hover:bg-terracotta-dark transition-colors"
                    >
                      <span>{membershipBox.ctaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}

              {showSocial && socialLinks && (
                <div className="rounded-[18px] bg-surface border border-border-token p-5 space-y-3 shadow-[var(--shadow-soft)]">
                  <h3 className="font-display text-base font-semibold text-text">
                    {socialLinks.heading || 'Follow along'}
                  </h3>
                  <div className="flex flex-col gap-2">
                    {validSocialLinks.map((item) => (
                      <a
                        key={`${item.label}-${item.url}`}
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-full bg-background border border-border-token text-xs font-medium text-text hover:border-primary hover:text-primary transition-colors"
                      >
                        <span className="truncate">{item.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          )}
        </div>
      </section>
      )}

      {/* 4. SHOP BY CATEGORY (matches Hero & ProductCard rhythm, pastel glow, uncropped images) */}
      {sections?.showCategories !== false && (
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs text-primary font-medium mb-1">{headings?.categoriesEyebrow || 'Browse the paper shelves'}</p>
            <h2 className="font-display text-2xl sm:text-3xl text-text font-semibold">{headings?.categoriesTitle || 'Shop by category'}</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>View all</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {CATEGORIES.map((cat, idx) => {
            const count = activeProducts.filter((p) => p.category === cat.slug).length;
            const pastelBg = getSoftBgForIndex(idx);
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() =>
                  cat.slug === 'kids-learning'
                    ? onNavigate('kids-learning')
                    : onNavigate('shop', { category: cat.slug })
                }
                className="group text-left bg-surface rounded-[16px] border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-[transform,box-shadow] duration-200 motion-reduce:transition-none overflow-hidden flex flex-col h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div
                  className="relative aspect-[7/8] w-full p-3 flex items-center justify-center overflow-hidden"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, var(--theme-surface) 0%, ${pastelBg} 72%)`,
                  }}
                >
                  <SkeletonImage
                    src={cat.imageUrl ? resolveMediaUrl(cat.imageUrl) : undefined}
                    alt={cat.name}
                    sticker={idx % 2 === 0 ? 'bow' : 'flower'}
                    stickerSize={38}
                    className="w-full h-full object-contain rounded-[10px] select-none transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none drop-shadow-[0_10px_18px_rgba(61,48,40,0.14)]"
                  />

                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-surface/90 border border-border-token/70 text-[10px] font-medium text-muted shadow-xs">
                    {cat.korean}
                  </span>
                </div>

                <div className="px-3 py-2.5 flex flex-col gap-1 border-t border-border-token/70 flex-1 w-full">
                  <h3 className="text-[13px] font-semibold text-text truncate leading-snug group-hover:text-primary transition-colors">
                    {cat.name}
                  </h3>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] font-medium text-muted tabular-nums truncate">
                      {count} {count === 1 ? 'edition' : 'editions'}
                    </span>
                    <span
                      aria-hidden="true"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 bg-background text-muted group-hover:bg-primary group-hover:text-primary-text transition-colors"
                    >
                      <ArrowRight className="w-3 h-3" strokeWidth={2} />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
      )}

      {/* 5. OFFER BANNER & FEATURED RELEASE SHOWCASE */}
      {(sections?.showOfferBanner !== false || (sections?.showFeaturedRelease !== false && featuredRelease?.enabled !== false && Boolean(calendarB))) && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        {sections?.showOfferBanner !== false && (
        <div className="rounded-[28px] bg-soft-1 border border-border-token p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative overflow-hidden">
          <BotanicalLeaf className="hidden sm:block absolute -top-4 -right-4 w-32 h-32 text-terracotta/15 pointer-events-none" />
          <div className="lg:col-span-8 space-y-3 relative z-10">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-terracotta">
              {activeCoupon ? `Code ${activeCoupon.code}` : 'Curated Bundles'}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold text-ink leading-tight">
              {activeCoupon
                ? `Save ${activeCoupon.discountPercent}% on orders of ${formatINR(activeCoupon.minOrder)}+`
                : bundleProduct
                ? bundleProduct.title
                : 'Pair planners, calendars & printables'}
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
              {activeCoupon
                ? `${activeCoupon.description} Apply code ${activeCoupon.code} in your bag at checkout.`
                : bundleProduct
                ? bundleProduct.subtitle
                : 'Explore matching digital stationery sets created to keep home routines calm and consistent.'}
            </p>
          </div>
          <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3 relative z-10">
            <button
              type="button"
              onClick={() =>
                bundleProduct
                  ? onNavigate('product', { productSlug: bundleProduct.slug })
                  : onNavigate('shop', { category: 'bundles' })
              }
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer"
            >
              <span>Shop bundles</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {freebieProduct && (
              <button
                type="button"
                onClick={() => onNavigate('freebies')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-card border border-line text-sm font-medium text-ink hover:border-terracotta transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Free sampler</span>
              </button>
            )}
          </div>
        </div>
        )}

        {sections?.showFeaturedRelease !== false && featuredRelease?.enabled !== false && calendarB && (
          <CalendarWideBanner
            product={calendarB}
            config={featuredRelease}
            brandName={state.settings.brandName}
            koreanName={state.settings.koreanName}
            ctaLabel={featuredRelease?.ctaLabel || 'View Calendar & PDF'}
            onCtaClick={() => onNavigate('product', { productSlug: calendarB.slug })}
          />
        )}
      </section>
      )}

      {/* 6. 4 STEPS: BROWSE, CHOOSE, PAY, DOWNLOAD */}
      {sections?.showHowItWorks !== false && <CuteHowItWorks products={state.products} onNavigate={onNavigate} />}

      {/* 7. NEW ARRIVALS */}
      {sections?.showNewArrivals !== false && (
      <section className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs text-primary font-medium mb-1">{headings?.newArrivalsEyebrow || 'Fresh off the studio desk'}</p>
            <h2 className="font-display text-2xl sm:text-3xl text-text font-semibold">{headings?.newArrivalsTitle || 'New arrivals'}</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Browse all editions</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4"
          aria-busy={showDelayedSkeleton || (loading && newArrivals.length === 0) ? 'true' : undefined}
          aria-label={showDelayedSkeleton || (loading && newArrivals.length === 0) ? 'Loading new arrivals' : undefined}
        >
          {showDelayedSkeleton || (loading && newArrivals.length === 0)
            ? Array.from({ length: 5 }).map((_, idx) => (
                <ProductCardSkeleton key={`new-skel-${idx}`} />
              ))
            : newArrivals.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  colorIndex={idx + 1}
                  isWishlisted={state.wishlist.includes(product.id)}
                  inCart={state.cart.some((c) => c.productId === product.id)}
                  onOpenProduct={(slug) => onNavigate('product', { productSlug: slug })}
                  onAddToCart={onAddToCart}
                  onOpenCart={onOpenCart}
                  onToggleWishlist={onToggleWishlist}
                />
              ))}
        </div>
      </section>
      )}

      {/* 8. PARENT & PLANNING TIPS */}
      {sections?.showJournal !== false && visiblePosts.length > 0 && (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs text-terracotta font-medium mb-1">{headings?.journalEyebrow || 'From the Haru journal'}</p>
            <h2 className="font-display text-3xl sm:text-4xl text-ink font-semibold">{headings?.journalTitle || 'Parent & planning tips'}</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('journal')}
            className="text-sm font-medium text-terracotta hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Read all posts</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {(() => {
          const featuredPost =
            visiblePosts.find((p) => p.featured) ||
            visiblePosts.find((p) => p.slug === 'notes-on-slow-paper-living') ||
            visiblePosts[0];
          return (
            <div className="relative rounded-[28px] overflow-hidden border border-line shadow-[var(--shadow-soft)] min-h-[260px] sm:min-h-[320px] flex items-end">
              <div className="absolute inset-0">
                <SkeletonImage
                  src={resolveMediaUrl(featuredPost?.imageUrl) || IMG_JOURNAL_BANNER}
                  alt="Warm wooden desk with open pastel paper journal, botanical leaves, and morning tea"
                  sticker="planner"
                  stickerSize={52}
                  wrapperClassName="relative w-full h-full"
                  className="w-full h-full object-cover"
                />
              </div>
              <div
                className="absolute inset-0 bg-gradient-to-r from-[#3D3028]/82 via-[#3D3028]/52 to-[#3D3028]/12"
                aria-hidden="true"
              />
              <div className="relative z-10 p-7 sm:p-11 max-w-xl space-y-3.5 text-[#FFFDFB]">
                <p className="font-script text-2xl sm:text-3xl text-[#F3DFD6] leading-none">
                  featured journal note
                </p>
                <h3 className="font-display text-2xl sm:text-4xl font-semibold leading-[1.15]">
                  {featuredPost ? featuredPost.title : 'Notes on slow paper living'}
                </h3>
                <p className="text-sm sm:text-[15px] text-[#FAF5F1]/90 leading-relaxed">
                  {featuredPost
                    ? featuredPost.excerpt
                    : 'Quiet Sunday planning rituals, home printing tips for Indian A4 paper, and screen-free moments for families.'}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      featuredPost
                        ? onNavigate('article', { postSlug: featuredPost.slug })
                        : onNavigate('journal')
                    }
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer shadow-sm"
                  >
                    <span>Read featured essay</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  {featuredPost && (
                    <span className="text-xs text-[#FAF5F1]/80">
                      {featuredPost.category} · {featuredPost.readTime}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visiblePosts.slice(0, 3).map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => onNavigate('article', { postSlug: post.slug })}
              className="group text-left bg-card rounded-[22px] border border-line overflow-hidden shadow-[var(--shadow-soft)] haru-card-hover cursor-pointer flex flex-col"
            >
              <div className="aspect-[16/10] bg-cream overflow-hidden flex items-center justify-center">
                <SkeletonImage
                  src={post.imageUrl ? resolveMediaUrl(post.imageUrl) : undefined}
                  alt={post.title}
                  sticker="sticky-note"
                  stickerSize={42}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="text-xs text-muted flex items-center gap-1.5">
                  <span>{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.readTime}</span>
                </div>
                <h3 className="font-display text-lg font-semibold text-ink group-hover:text-terracotta transition-colors leading-snug">
                  {post.title}
                </h3>
                <p className="text-sm text-muted leading-relaxed line-clamp-2">{post.excerpt}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
      )}

      {/* 9. VERIFIED REVIEWS (hidden completely until real approved non-demo verified buyer reviews exist) */}
      {verifiedReviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs text-terracotta font-medium mb-1">From verified buyers</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink">Verified reviews</h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {verifiedReviews.slice(0, 6).map((rev) => (
              <article
                key={rev.id}
                className="rounded-[22px] bg-card border border-line p-6 space-y-3 shadow-[var(--shadow-soft)] flex flex-col"
              >
                <div className="flex items-center gap-1 text-terracotta" aria-label={`${rev.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < rev.rating ? 'fill-current' : 'text-line'}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <p className="text-sm text-ink leading-relaxed flex-1">“{rev.comment}”</p>
                <div className="pt-3 border-t border-line/70 text-xs text-muted flex items-center justify-between gap-2">
                  <span className="font-medium text-ink">{rev.author}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('product', { productSlug: rev.productSlug })}
                    className="text-terracotta hover:underline truncate cursor-pointer"
                  >
                    {rev.productTitle}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 10. CLOSING BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-[28px] bg-[#ECEAE0] border border-line p-8 sm:p-12 text-center space-y-5 relative overflow-hidden">
          <BotanicalLeaf className="hidden sm:block absolute -bottom-6 -left-6 w-32 h-32 text-olive/20 pointer-events-none" />
          <Sparkles className="w-6 h-6 text-olive mx-auto" aria-hidden="true" />
          <p className="font-script text-3xl text-rose leading-none">make room for calm</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-ink max-w-2xl mx-auto leading-tight">
            Ready to print a calmer year for your home & desk?
          </h2>
          <p className="text-sm sm:text-base text-muted max-w-xl mx-auto leading-relaxed">
            Every edition is designed for home A4 and US Letter printing or digital tablet planning, with clear previews before you buy.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('shop', { category: 'all' })}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer"
            >
              <span>Browse all downloads</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('freebies')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-card border border-line text-sm font-medium text-ink hover:border-terracotta transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Try a free printable</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export function KidsLearningView({
  state,
  onNavigate,
  onAddToCart,
  onOpenCart,
  onToggleWishlist,
}: Pick<StorefrontProps, 'state' | 'onNavigate' | 'onAddToCart' | 'onOpenCart' | 'onToggleWishlist'>) {
  const [age, setAge] = useState<'all' | AgeGroup>('all');
  const [skill, setSkill] = useState<'all' | KidsSkill>('all');
  const [language, setLanguage] = useState<string>('all');
  const [formatFilter, setFormatFilter] = useState<string>('all');

  const kidsPool = state.products.filter(
    (p) =>
      p.active &&
      p.publishStatus === 'published' &&
      !p.isFree &&
      (p.category === 'kids-learning' || (p.skills && p.skills.length > 0))
  );

  const languages = Array.from(new Set(kidsPool.map((p) => p.language)));

  const filtered = useMemo(() => {
    return kidsPool
      .filter((p) => age === 'all' || p.ageGroup === age)
      .filter((p) => skill === 'all' || (p.skills && p.skills.includes(skill)))
      .filter((p) => language === 'all' || p.language === language)
      .filter((p) => formatFilter === 'all' || p.format.toLowerCase().includes(formatFilter));
  }, [kidsPool, age, skill, language, formatFilter]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-10 animate-fade-soft">
      {/* Warm Parent-Focused Header */}
      <div className="rounded-[28px] bg-[#FBEAEF] border border-line p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-3">
          <p className="font-script text-3xl text-rose leading-none">screen-free & gentle</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            Kids Learning (for Parents & Educators)
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed max-w-2xl">
            Every printable workbook, bilingual Hangul colouring book, and study sheet is designed for offline family learning. Parents and adults (18+) purchase and print; children enjoy zero ads, zero accounts, and zero tracking.
          </p>
        </div>
        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <img
            src="/src/assets/images/haru_korean_coloring_cover_1798214030602.jpg"
            alt="Original Korean words colouring book cover"
            referrerPolicy="no-referrer"
            className="w-full aspect-[4/3] object-cover rounded-2xl border border-line shadow-sm"
          />
          <img
            src="/src/assets/images/haru_kawaii_colouring_flatlay_1798214030473.jpg"
            alt="Original kawaii colouring book flat-lay"
            referrerPolicy="no-referrer"
            className="w-full aspect-[4/3] object-cover rounded-2xl border border-line shadow-sm"
          />
        </div>
      </div>

      {/* Filters — sleek single-line scrollable rows on mobile */}
      <div className="rounded-[24px] bg-surface border border-border-token p-4 sm:p-6 space-y-4 shadow-[var(--shadow-soft)]">
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted px-0.5">
            Age group
          </div>
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="inline-flex flex-nowrap sm:flex-wrap items-center gap-2 min-w-max sm:min-w-0">
              {(['all', '3-5', '6-8', '9-12', '13-17'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAge(a)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    age === a
                      ? 'bg-primary text-primary-text border-primary shadow-sm'
                      : 'bg-background text-text border-border-token hover:border-primary'
                  }`}
                >
                  {a === 'all' ? 'All ages' : `Ages ${a}`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted px-0.5">
            Skill
          </div>
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="inline-flex flex-nowrap sm:flex-wrap items-center gap-2 min-w-max sm:min-w-0">
              <button
                type="button"
                onClick={() => setSkill('all')}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  skill === 'all'
                    ? 'bg-olive text-white border-olive shadow-sm'
                    : 'bg-background text-muted border-border-token hover:text-text'
                }`}
              >
                All skills
              </button>
              {KIDS_SKILLS.map((sk) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => setSkill(sk.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    skill === sk.id
                      ? 'bg-olive text-white border-olive shadow-sm'
                      : 'bg-background text-muted border-border-token hover:text-text'
                  }`}
                >
                  {sk.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-border-token/70 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
            <select
              aria-label="Filter by language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full sm:w-auto rounded-xl bg-background border border-border-token px-3.5 py-2.5 text-xs font-medium text-text focus:outline-none focus:border-primary"
            >
              <option value="all">All languages</option>
              {languages.map((lang) => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>

            <select
              aria-label="Filter by format"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className="w-full sm:w-auto rounded-xl bg-background border border-border-token px-3.5 py-2.5 text-xs font-medium text-text focus:outline-none focus:border-primary"
            >
              <option value="all">All formats</option>
              <option value="pdf">PDF</option>
              <option value="epub">EPUB</option>
              <option value="zip">ZIP</option>
            </select>
          </div>

          <span className="inline-flex self-start sm:self-center sm:ml-auto items-center px-3 py-1 rounded-full bg-soft-1/70 text-[11px] font-semibold text-primary tabular-nums">
            Showing {filtered.length} learning {filtered.length === 1 ? 'pack' : 'packs'}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-card border border-line p-10 text-center space-y-3">
          <p className="font-display text-2xl text-ink">No packs match that combination yet</p>
          <button
            type="button"
            onClick={() => {
              setAge('all');
              setSkill('all');
              setLanguage('all');
              setFormatFilter('all');
            }}
            className="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer"
          >
            Show all Kids Learning
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {filtered.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              colorIndex={idx}
              isWishlisted={state.wishlist.includes(product.id)}
              inCart={state.cart.some((c) => c.productId === product.id)}
              onOpenProduct={(slug) => onNavigate('product', { productSlug: slug })}
              onAddToCart={onAddToCart}
              onOpenCart={onOpenCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ShopView({
  state,
  activeCategory,
  onNavigate,
  onAddToCart,
  onOpenCart,
  onToggleWishlist,
}: Pick<StorefrontProps, 'state' | 'activeCategory' | 'onNavigate' | 'onAddToCart' | 'onOpenCart' | 'onToggleWishlist'>) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');
  const [priceCap, setPriceCap] = useState<'all' | 'under-250' | 'under-400'>('all');

  const filtered = useMemo(() => {
    return state.products
      .filter((p) => p.active && p.publishStatus === 'published' && !p.isFree)
      .filter((p) => activeCategory === 'all' || p.category === activeCategory)
      .filter((p) => {
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.format.toLowerCase().includes(q) ||
          p.language.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .filter((p) => {
        if (priceCap === 'under-250') return p.price <= 250;
        if (priceCap === 'under-400') return p.price <= 400;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        if (sortBy === 'newest') return Number(Boolean(b.isNew)) - Number(Boolean(a.isNew));
        return Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller));
      });
  }, [state.products, activeCategory, query, sortBy, priceCap]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-8 animate-fade-soft">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-1.5">
          <p className="text-xs text-terracotta font-medium">Digital stationery shop</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            {activeCategory === 'all'
              ? 'All Editions'
              : CATEGORIES.find((c) => c.slug === activeCategory)?.name || 'Shop'}
          </h1>
          <p className="text-sm text-muted">
            Instant signed downloads after payment · {filtered.length} {filtered.length === 1 ? 'edition' : 'editions'} shown
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Hangul, bunny, planner…"
            className="w-full rounded-full bg-card border border-line pl-10 pr-4 py-2.5 text-sm text-ink focus:outline-none focus:border-terracotta"
          />
        </div>
      </div>

      {/* Wide Featured Release Banner inside 2027 Calendars category */}
      {activeCategory === 'calendars-2027' && state.uiConfig?.featuredRelease?.enabled !== false && (() => {
        const featured = state.uiConfig?.featuredRelease;
        const calendarB =
          (featured?.productSlug
            ? state.products.find((p) => p.slug === featured.productSlug && p.publishStatus === 'published')
            : undefined) ||
          state.products.find((p) => p.productKey === 'B' && p.publishStatus === 'published');
        if (!calendarB) return null;
        return (
          <CalendarWideBanner
            product={calendarB}
            config={featured}
            brandName={state.settings.brandName}
            koreanName={state.settings.koreanName}
            ctaLabel={featured?.ctaLabel || 'Preview & view details'}
            onCtaClick={() => onNavigate('product', { productSlug: calendarB.slug })}
          />
        );
      })()}

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="inline-flex flex-nowrap sm:flex-wrap items-center gap-1.5 p-1.5 bg-soft-4 border border-border-token/70 rounded-2xl min-w-max sm:min-w-0">
            {[{ slug: 'all', label: 'All' }, ...CATEGORIES.map((c) => ({ slug: c.slug, label: c.name }))].map((tab) => (
              <button
                key={tab.slug}
                type="button"
                onClick={() =>
                  tab.slug === 'kids-learning'
                    ? onNavigate('kids-learning')
                    : onNavigate('shop', { category: tab.slug })
                }
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === tab.slug
                    ? 'bg-primary text-primary-text shadow-sm'
                    : 'text-muted hover:text-text hover:bg-surface/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3 text-sm shrink-0">
          <select
            aria-label="Filter by price"
            value={priceCap}
            onChange={(e) => setPriceCap(e.target.value as typeof priceCap)}
            className="w-full sm:w-auto rounded-xl bg-surface border border-border-token px-3.5 py-2.5 text-xs font-medium text-text focus:outline-none focus:border-primary"
          >
            <option value="all">Any price</option>
            <option value="under-250">Under ₹250</option>
            <option value="under-400">Under ₹400</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-full sm:w-auto rounded-xl bg-surface border border-border-token px-3.5 py-2.5 text-xs font-medium text-text focus:outline-none focus:border-primary"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to high</option>
            <option value="price-desc">Price: High to low</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[24px] bg-card border border-line p-12 text-center space-y-4">
          <p className="font-display text-2xl text-ink">No stationery matches that search yet</p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setPriceCap('all');
              onNavigate('shop', { category: 'all' });
            }}
            className="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {filtered.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              colorIndex={idx}
              isWishlisted={state.wishlist.includes(product.id)}
              inCart={state.cart.some((c) => c.productId === product.id)}
              onOpenProduct={(slug) => onNavigate('product', { productSlug: slug })}
              onAddToCart={onAddToCart}
              onOpenCart={onOpenCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetailView({
  state,
  productSlug,
  onNavigate,
  onAddToCart,
  onOpenCart,
  onToggleWishlist,
  onAddReview,
  onReportReview,
}: Pick<
  StorefrontProps,
  'state' | 'onNavigate' | 'onAddToCart' | 'onOpenCart' | 'onToggleWishlist' | 'onAddReview' | 'onReportReview'
> & { productSlug: string | null }) {
  const product = state.products.find((p) => p.slug === productSlug) || state.products[0];
  const pages: ProductPreviewPage[] = useMemo(() => {
    if (!product) return [];
    const seen = new Set<string>();
    const list: ProductPreviewPage[] = [];
    const pushPage = (page: ProductPreviewPage) => {
      const key = (page.imageUrl || '').trim();
      if (key && seen.has(key)) return;
      if (key) seen.add(key);
      list.push(page);
    };

    // 1. Existing explicit previewPages
    if (product.previewPages && product.previewPages.length > 0) {
      product.previewPages.forEach(pushPage);
    } else if (product.imageUrl) {
      pushPage({
        label: 'Cover',
        imageUrl: product.imageUrl,
        art: product.art,
        caption: product.subtitle || `${product.title} — Cover preview`,
      });
    }

    // 2. Always append any uploaded Gallery Images (so all 3 inside-page previews render in UI & modal!)
    if (product.galleryUrls && product.galleryUrls.length > 0) {
      product.galleryUrls.forEach((url, idx) => {
        if (!url || !url.trim()) return;
        pushPage({
          label: `Page ${idx + 1}`,
          imageUrl: url,
          art: product.art,
          caption: `${product.title} — Inside preview ${idx + 1}`,
        });
      });
    }

    if (list.length === 0) {
      list.push({
        label: 'Cover',
        imageUrl: product.imageUrl,
        art: product.art,
        caption: product.subtitle,
      });
    }
    return list;
  }, [product]);

  const [galleryMode, setGalleryMode] = useState<'banner' | 'cover' | 'pages' | 'tablet'>('banner');
  const [pageIndex, setPageIndex] = useState(0);
  const [galleryFlipDir, setGalleryFlipDir] = useState<'next' | 'prev'>('next');
  const [showLookInside, setShowLookInside] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState(state.account?.name || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);

  if (!product) {
    return null;
  }

  const isCalendarB = product.productKey === 'B';
  const inCart = state.cart.some((c) => c.productId === product.id);

  const safeIdx = Math.min(pageIndex, pages.length - 1);
  const activePage = pages[safeIdx];
  const isWishlisted = state.wishlist.includes(product.id);
  const related = state.products
    .filter((p) => p.id !== product.id && p.active && p.publishStatus === 'published' && !p.isFree)
    .slice(0, 5);

  const approvedReviews = product.reviews.filter((r) => r.approved);
  const avgRating =
    approvedReviews.length > 0
      ? (approvedReviews.reduce((s, r) => s + r.rating, 0) / approvedReviews.length).toFixed(1)
      : null;

  const hasPurchased = state.orders.some(
    (o) =>
      o.status === 'paid' &&
      o.customerEmail.toLowerCase() === (state.account?.email || '').toLowerCase() &&
      o.items.some((i) => i.productId === product.id)
  );

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) return;
    onAddReview(product.id, reviewAuthor.trim(), reviewRating, reviewComment.trim());
    setReviewComment('');
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${product.title} — ${formatINR(product.price)} at Haru`).catch(() => {});
    }
    setCopiedShare(true);
    showAppToast(`Copied "${product.title}" share details.`, { sticker: 'dog', title: 'Copied' });
    window.setTimeout(() => setCopiedShare(false), 2400);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 pb-20 sm:pb-8 space-y-14 animate-fade-soft">
      {/* Breadcrumb */}
      <nav className="text-xs text-muted flex items-center gap-2" aria-label="Breadcrumb">
        <button type="button" onClick={() => onNavigate('home')} className="hover:text-ink cursor-pointer">Home</button>
        <span aria-hidden="true">/</span>
        <button
          type="button"
          onClick={() =>
            product.category === 'kids-learning'
              ? onNavigate('kids-learning')
              : onNavigate('shop', { category: product.category })
          }
          className="hover:text-ink cursor-pointer"
        >
          {CATEGORIES.find((c) => c.slug === product.category)?.name || 'Shop'}
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-ink truncate">{product.title}</span>
      </nav>

      {/* Main PDP Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* 4-Mode Product Gallery: Banner, Cover, Inside Pages, Tablet View */}
        <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
          {/* Gallery Mode Switcher */}
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Product gallery views">
            {([
              ['banner', 'Banner'],
              ['cover', 'Cover'],
              ['pages', `Inside (${pages.length})`],
              ['tablet', 'Tablet view'],
            ] as Array<['banner' | 'cover' | 'pages' | 'tablet', string]>).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={galleryMode === mode}
                onClick={() => {
                  setGalleryMode(mode);
                  if (mode === 'cover') setPageIndex(0);
                  if (mode === 'pages' && pageIndex === 0 && pages.length > 1) setPageIndex(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  galleryMode === mode
                    ? 'bg-ink text-cream border-ink'
                    : 'bg-card border-line text-muted hover:text-ink hover:border-terracotta/50'
                }`}
              >
                {mode === 'tablet' && <Tablet className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{label}</span>
              </button>
            ))}
          </div>

          {galleryMode === 'banner' ? (
            <div
              onClick={() => setShowLookInside(true)}
              title="Click to flip through pages"
              className="max-w-[460px] mx-auto cursor-zoom-in group/banner relative"
            >
              <PortraitProductBanner product={product} brandName={state.settings.brandName} />
              <span className="pointer-events-none opacity-0 group-hover/banner:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Flip preview</span>
              </span>
            </div>
          ) : galleryMode === 'tablet' ? (
            <div className="rounded-[26px] bg-cream border border-line p-5 sm:p-8 flex flex-col items-center justify-center shadow-[var(--shadow-soft)]">
              <div className="w-full max-w-[440px] rounded-[28px] bg-[#2D2520] p-3.5 sm:p-4 shadow-[0_24px_50px_-16px_rgba(61,48,40,0.45)] border border-[#4A3D34]">
                <div className="flex justify-center mb-2">
                  <span className="w-2 h-2 rounded-full bg-[#4A3D34]" aria-hidden="true" />
                </div>
                <div
                  key={`tab-${safeIdx}`}
                  onClick={() => setShowLookInside(true)}
                  title="Click to open interactive book preview"
                  className={`aspect-[4/3] rounded-[16px] bg-white overflow-hidden flex items-center justify-center cursor-zoom-in ${
                    galleryFlipDir === 'next' ? 'book-single-next' : 'book-single-prev'
                  }`}
                >
                  {activePage.imageUrl ? (
                    <img
                      src={resolveMediaUrl(activePage.imageUrl)}
                      alt={`${product.title} preview on tablet`}
                      className="w-full h-full object-contain select-none"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <StationeryArt variant={activePage.art || product.art} angleClass="rotate-0" />
                  )}
                </div>
                <div className="mt-2.5 flex items-center justify-between text-[10px] text-cream/65 px-1">
                  <span>{activePage.label}</span>
                  <span>PDF · Goodnotes &amp; Notability ready</span>
                </div>
              </div>
              {pages.length > 1 && (
                <div className="flex items-center gap-2 mt-4">
                  <button
                    type="button"
                    aria-label="Previous tablet page"
                    onClick={() => {
                      setGalleryFlipDir('prev');
                      setPageIndex((i) => (i - 1 + pages.length) % pages.length);
                    }}
                    className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink hover:border-terracotta cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-muted tabular-nums">
                    Page {safeIdx + 1} of {pages.length}
                  </span>
                  <button
                    type="button"
                    aria-label="Next tablet page"
                    onClick={() => {
                      setGalleryFlipDir('next');
                      setPageIndex((i) => (i + 1) % pages.length);
                    }}
                    className="w-8 h-8 rounded-full bg-card border border-line flex items-center justify-center text-ink hover:border-terracotta cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div
              onClick={() => setShowLookInside(true)}
              title="Click to open interactive book preview"
              className={`group/stage relative ${
                galleryMode === 'cover' || isCalendarB ? 'aspect-[4/5] max-w-[440px] mx-auto' : 'aspect-[4/3]'
              } rounded-[26px] ${product.accentBg} border border-line overflow-hidden shadow-[var(--shadow-soft)] flex items-center justify-center p-3 cursor-zoom-in`}
            >
              <div
                key={`gal-${galleryMode}-${safeIdx}`}
                className={`w-full h-full flex items-center justify-center ${
                  galleryFlipDir === 'next' ? 'book-single-next' : 'book-single-prev'
                }`}
              >
                {(galleryMode === 'cover' ? pages[0] : activePage).imageUrl ? (
                  <img
                    src={resolveMediaUrl((galleryMode === 'cover' ? pages[0] : activePage).imageUrl)}
                    alt={(galleryMode === 'cover' ? pages[0] : activePage).caption}
                    className="w-full h-full object-contain select-none rounded-lg"
                    draggable={false}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <StationeryArt variant={(galleryMode === 'cover' ? pages[0] : activePage).art || product.art} angleClass="rotate-0" />
                )}
              </div>

              <span className="pointer-events-none opacity-0 group-hover/stage:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Open book view</span>
              </span>

              {galleryMode === 'pages' && pages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous preview page"
                    onClick={(e) => {
                      e.stopPropagation();
                      setGalleryFlipDir('prev');
                      setPageIndex((i) => (i - 1 + pages.length) % pages.length);
                    }}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/90 border border-line flex items-center justify-center text-ink hover:bg-card cursor-pointer shadow-sm z-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next preview page"
                    onClick={(e) => {
                      e.stopPropagation();
                      setGalleryFlipDir('next');
                      setPageIndex((i) => (i + 1) % pages.length);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-card/90 border border-line flex items-center justify-center text-ink hover:bg-card cursor-pointer shadow-sm z-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 text-xs text-muted px-1">
            <span>{galleryMode === 'banner' ? 'Portrait showcase · Light watermark on previews only' : activePage.caption}</span>
            <button
              type="button"
              onClick={() => setShowLookInside(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-card border border-line text-terracotta font-medium hover:border-terracotta shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Look inside ({pages.length})</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {pages.map((pg, idx) => (
              <button
                key={pg.label}
                type="button"
                onClick={() => {
                  setGalleryFlipDir(idx >= safeIdx ? 'next' : 'prev');
                  setPageIndex(idx);
                  setGalleryMode(idx === 0 ? 'cover' : 'pages');
                  setShowLookInside(true);
                }}
                className={`px-2 py-2 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer truncate ${
                  galleryMode !== 'banner' && safeIdx === idx
                    ? 'bg-card border-terracotta text-terracotta shadow-sm'
                    : 'bg-cream border-line text-muted hover:text-ink'
                }`}
              >
                {`${idx + 1}. ${pg.label}`}
              </button>
            ))}
          </div>
        </div>

        {/* Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="text-xs text-muted flex flex-wrap items-center gap-2">
              <span>{CATEGORIES.find((c) => c.slug === product.category)?.name}</span>
              <span aria-hidden="true">·</span>
              <span>{product.language}</span>
              {avgRating && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-ink tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-rose text-rose" />
                    {avgRating} ({approvedReviews.length})
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink leading-tight">
              {product.title}
            </h1>
            <p className="text-base text-muted leading-relaxed">{product.subtitle}</p>
            {isCalendarB && (
              <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] font-semibold">
                <span className="px-3 py-1 rounded-full bg-blush/80 text-terracotta border border-rose/40">14 Pages</span>
                <span className="px-3 py-1 rounded-full bg-card text-ink border border-line">A4 + US Letter</span>
                <span className="px-3 py-1 rounded-full bg-card text-ink border border-line">Sunday Start</span>
                <span className="px-3 py-1 rounded-full bg-[#E9F1EA] text-olive border border-sage">Hangul Embedded</span>
              </div>
            )}
          </div>

          <div className="flex items-baseline gap-3 pb-4 border-b border-line">
            <span className="text-3xl font-semibold text-ink tabular-nums">{formatINR(product.price)}</span>
            {product.compareAtPrice && (
              <span className="text-base text-muted line-through tabular-nums">{formatINR(product.compareAtPrice)}</span>
            )}
            <span className="text-xs text-muted ml-auto">Instant digital download</span>
          </div>

          <p className="text-xs text-olive bg-[#F2F6F1] border border-sage/70 rounded-2xl px-4 py-3 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Full high-resolution files unlock in your Account after checkout via expiring links (30 days · 5 downloads). Every paid copy includes your order number footer.
            </span>
          </p>

          <p className="text-sm text-ink/85 leading-relaxed">{product.description}</p>

          <div className="flex flex-wrap items-center gap-3">
            {product.isFree ? (
              <button
                type="button"
                onClick={() => onNavigate('freebies')}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Claim free sampler (18+)</span>
              </button>
            ) : inCart ? (
              <button
                type="button"
                aria-pressed="true"
                onClick={onOpenCart}
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-olive text-white text-sm font-medium hover:bg-olive/90 transition-colors cursor-pointer shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Added · View bag</span>
              </button>
            ) : (
              <button
                type="button"
                aria-pressed="false"
                onClick={() => onAddToCart(product.id)}
                className="flex-1 min-w-[200px] px-7 py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer shadow-sm"
              >
                Add to cart — {formatINR(product.price)}
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className={`w-12 h-12 rounded-full border flex items-center justify-center cursor-pointer ${
                isWishlisted ? 'bg-blush border-rose text-terracotta' : 'bg-card border-line text-muted hover:text-terracotta'
              }`}
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 h-12 px-4 rounded-full bg-card border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>{copiedShare ? 'Copied' : 'Share'}</span>
            </button>
          </div>

          {/* Learning Outcomes (Kids) */}
          {product.learningOutcomes && product.learningOutcomes.length > 0 && (
            <div className="rounded-[20px] bg-[#FBEAEF]/65 border border-line p-5 space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-ink">Learning outcomes for kids</h2>
              <ul className="space-y-1.5 text-sm text-ink/85">
                {product.learningOutcomes.map((lo) => (
                  <li key={lo} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
                    <span>{lo}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Specs */}
          <div className="rounded-[20px] bg-card border border-line p-5 space-y-3 text-xs">
            <h2 className="font-display text-lg font-semibold text-ink">Product details</h2>
            <div className="grid grid-cols-2 gap-y-2.5">
              <span className="text-muted">Page count</span><span className="font-medium text-ink tabular-nums">{product.pages}</span>
              <span className="text-muted">Format & size</span><span className="font-medium text-ink">{product.format} · {product.fileSize}</span>
              <span className="text-muted">Language</span><span className="font-medium text-ink">{product.language}</span>
              <span className="text-muted">Age suitability</span><span className="font-medium text-ink">{product.ageGroup || 'All ages'} (Buy 18+)</span>
              <span className="text-muted">Licence</span><span className="font-medium text-ink">{product.licence}</span>
            </div>
            {product.howToUse && (
              <div className="pt-2 border-t border-line text-muted leading-relaxed">
                <strong className="text-ink">How to print / use:</strong> {product.howToUse}
              </div>
            )}
            <div className="pt-2 border-t border-line flex items-start gap-2 text-muted">
              <ShieldCheck className="w-4 h-4 text-olive shrink-0 mt-0.5" />
              <span>Refund note: Digital files are refundable within 7 days if corrupted, duplicated, or not yet downloaded.</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-semibold text-ink">What’s included</h2>
            <ul className="space-y-1.5 text-sm text-ink/85">
              {product.whatsIncluded.map((w) => (
                <li key={w} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-olive shrink-0 mt-0.5" />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </div>

          {product.productFaqs && product.productFaqs.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-line">
              <h2 className="font-display text-lg font-semibold text-ink">Product FAQs</h2>
              {product.productFaqs.map((f) => (
                <div key={f.q} className="rounded-xl bg-card border border-line p-4 text-xs space-y-1">
                  <div className="font-semibold text-ink">{f.q}</div>
                  <div className="text-muted leading-relaxed">{f.a}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Verified Buyer Reviews */}
      <section className="pt-8 border-t border-line grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-ink">
            Verified buyer reviews ({approvedReviews.length})
          </h2>
          {approvedReviews.length === 0 ? (
            <p className="text-sm text-muted">No approved reviews yet. Only verified buyers may post one review per purchase.</p>
          ) : (
            approvedReviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl bg-card border border-line p-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="font-medium text-ink">{rev.author}</span>
                  <span>{rev.date}</span>
                </div>
                <div className="flex items-center gap-0.5 text-rose">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                  ))}
                  {rev.verifiedBuyer && <span className="ml-2 text-xs text-olive">Verified buyer</span>}
                </div>
                <p className="text-sm text-ink/85 leading-relaxed">{rev.comment}</p>
                <button
                  type="button"
                  onClick={() => onReportReview(product.id, rev.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-terracotta cursor-pointer pt-1"
                >
                  <Flag className="w-3 h-3" />
                  <span>{rev.reported ? 'Reported for review' : 'Report review'}</span>
                </button>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleReviewSubmit} className="lg:col-span-5 rounded-2xl bg-card border border-line p-6 space-y-4 h-fit">
          <h3 className="font-display text-xl text-ink">Write a review</h3>
          <p className="text-xs text-muted">
            {hasPurchased
              ? 'Verified purchase detected! New reviews enter Admin approval before appearing.'
              : 'One review per verified purchase. Submissions go to Admin moderation.'}
          </p>
          <input
            type="text"
            required
            value={reviewAuthor}
            onChange={(e) => setReviewAuthor(e.target.value)}
            placeholder="Your name"
            className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
          />
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Rating:</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setReviewRating(n)} className="cursor-pointer" aria-label={`Rate ${n}`}>
                <Star className={`w-4 h-4 ${n <= reviewRating ? 'fill-rose text-rose' : 'text-sage'}`} />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            required
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
            placeholder="Share print quality or how your family uses it…"
            className="w-full rounded-xl bg-cream border border-line px-3.5 py-2.5 text-sm text-ink"
          />
          <button type="submit" className="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">
            Submit for moderation
          </button>
        </form>
      </section>

      {/* Product FAQs */}
      {(() => {
        const faqs =
          product.productFaqs && product.productFaqs.length > 0
            ? product.productFaqs
            : [
                {
                  q: 'How do I receive my files after paying?',
                  a: 'Your private PDF download links unlock immediately inside your Account after checkout and stay active for 30 days (up to 5 downloads).',
                },
                {
                  q: 'Are previews watermarked?',
                  a: 'Yes, preview images carry a light Haru watermark. Your paid copy is clean and high-resolution with a small order-number footer.',
                },
                {
                  q: 'Can I print at home in India or use this on a tablet?',
                  a: `This edition comes as ${product.format} so you can print on standard A4 paper at home or import it into tablet note apps.`,
                },
              ];
        return (
          <section className="space-y-4 pt-6 border-t border-line">
            <h2 className="font-display text-2xl font-semibold text-ink">Frequently asked questions</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {faqs.map((item) => (
                <div key={item.q} className="rounded-2xl bg-card border border-line p-5 space-y-2 shadow-[var(--shadow-soft)]">
                  <h3 className="text-sm font-semibold text-ink">{item.q}</h3>
                  <p className="text-xs text-muted leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* Related */}
      <section className="space-y-5 pt-6 border-t border-line">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text">Related editions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          {related.map((p, idx) => (
            <ProductCard
              key={p.id}
              product={p}
              colorIndex={idx}
              isWishlisted={state.wishlist.includes(p.id)}
              inCart={state.cart.some((c) => c.productId === p.id)}
              onOpenProduct={(slug) => onNavigate('product', { productSlug: slug })}
              onAddToCart={onAddToCart}
              onOpenCart={onOpenCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      </section>

      {/* Mobile Sticky Buy Bar */}
      {!product.isFree && (
        <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-card/95 backdrop-blur border-t border-line px-4 py-3 flex items-center justify-between gap-4 shadow-lg">
          <div className="min-w-0">
            <div className="text-xs text-muted truncate max-w-[170px]">{product.title}</div>
            <div className="text-base font-semibold text-ink tabular-nums">{formatINR(product.price)}</div>
          </div>
          {inCart ? (
            <button
              type="button"
              aria-pressed="true"
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-olive text-white text-sm font-medium hover:bg-olive/90 transition-colors cursor-pointer shrink-0"
            >
              <Check className="w-4 h-4" />
              <span>Added · View bag</span>
            </button>
          ) : (
            <button
              type="button"
              aria-pressed="false"
              onClick={() => onAddToCart(product.id)}
              className="px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer shrink-0"
            >
              Add to cart
            </button>
          )}
        </div>
      )}

      {/* Viewport-Locked 3D Book-Flip "Look Inside" Modal */}
      <BookFlipPreviewModal
        open={showLookInside}
        product={product}
        pages={pages}
        initialIndex={safeIdx}
        onClose={() => setShowLookInside(false)}
      />
    </div>
  );
}

export function FreebiesView({
  state,
  onUnlockFreebie,
  onDownloadFreebie,
}: Pick<StorefrontProps, 'state' | 'onUnlockFreebie' | 'onDownloadFreebie'>) {
  const freebies = state.products.filter((p) => p.isFree);
  const [name, setName] = useState(state.account?.name || '');
  const [email, setEmail] = useState(state.account?.email || '');
  const [consent18, setConsent18] = useState(false);
  const [previewFreebie, setPreviewFreebie] = useState<Product | null>(null);

  const handleSubmit = (e: FormEvent, productId: string) => {
    e.preventDefault();
    if (!email.trim() || !consent18) return;
    onUnlockFreebie(productId, name.trim() || 'Reader', email.trim(), consent18);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-10 space-y-10 animate-fade-soft">
      <div className="max-w-2xl space-y-3">
        <p className="font-script text-3xl text-rose leading-none">little gifts from our desk</p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">Free Downloads</h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          Try Haru print quality free before you buy. Email unlocks are strictly for adults aged 18+.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {freebies.map((item, idx) => {
          const unlocked = state.unlockedFreebies.includes(item.id);
          return (
            <div key={item.id} className="rounded-[26px] bg-card border border-line p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-[var(--shadow-soft)]">
              <button
                type="button"
                onClick={() => setPreviewFreebie(item)}
                className="group/freebie relative md:col-span-5 aspect-[7/8] max-h-[380px] mx-auto w-full rounded-2xl border border-border-token/70 overflow-hidden flex items-center justify-center p-4 cursor-zoom-in"
                style={{
                  background: `radial-gradient(circle at 50% 50%, var(--theme-surface) 0%, ${getSoftBgForIndex(idx)} 74%)`,
                }}
              >
                {item.imageUrl ? (
                  <img src={resolveMediaUrl(item.imageUrl)} alt={item.title} className="w-full h-full object-contain rounded-lg drop-shadow-[0_10px_18px_rgba(61,48,40,0.14)] transition-transform duration-200 group-hover/freebie:scale-[1.03]" referrerPolicy="no-referrer" />
                ) : (
                  <StationeryArt variant={item.art} />
                )}
                <span className="pointer-events-none opacity-0 group-hover/freebie:opacity-100 transition-opacity absolute bottom-3 right-3 px-3 py-1 rounded-full bg-sidebar/85 text-sidebar-text text-[11px] font-medium inline-flex items-center gap-1.5 shadow-sm">
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Flip preview</span>
                </span>
              </button>
              <div className="md:col-span-7 space-y-4">
                <div className="text-xs text-muted">{item.format} · {item.fileSize} · {item.pages} pages</div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-ink">{item.title}</h2>
                <p className="text-sm text-muted leading-relaxed">{item.description}</p>

                {unlocked ? (
                  <div className="rounded-2xl bg-cream border border-line p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-sm text-olive font-medium">Unlocked — ready to download!</div>
                    <button
                      type="button"
                      onClick={() => onDownloadFreebie(item)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download PDF sheet</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={(e) => handleSubmit(e, item.id)} className="space-y-3 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="First name" className="rounded-full bg-cream border border-line px-4 py-2.5 text-sm" />
                      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Adult email (18+)" className="rounded-full bg-cream border border-line px-4 py-2.5 text-sm" />
                    </div>
                    <label className="flex items-start gap-2 text-xs text-muted cursor-pointer">
                      <input type="checkbox" required checked={consent18} onChange={(e) => setConsent18(e.target.checked)} className="mt-0.5 accent-terracotta" />
                      <span>I confirm I am 18 or older and consent to receive this printable and occasional Haru emails.</span>
                    </label>
                    <button type="submit" className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">
                      <Download className="w-4 h-4" />
                      <span>Unlock free sampler</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {previewFreebie && (
        <BookFlipPreviewModal
          open={Boolean(previewFreebie)}
          product={previewFreebie}
          pages={
            previewFreebie.previewPages && previewFreebie.previewPages.length > 0
              ? previewFreebie.previewPages
              : [{ label: 'Cover', imageUrl: previewFreebie.imageUrl, art: previewFreebie.art, caption: previewFreebie.subtitle }]
          }
          initialIndex={0}
          onClose={() => setPreviewFreebie(null)}
        />
      )}
    </div>
  );
}

export { JournalView, ArticleView } from './JournalViews';
