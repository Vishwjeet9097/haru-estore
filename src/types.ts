export type CategorySlug =
  | 'kids-learning'
  | 'calendars-2027'
  | 'planners'
  | 'ebooks'
  | 'printables'
  | 'bundles'
  | 'stickers';

export type AgeGroup = '3-5' | '6-8' | '9-12' | '13-17' | 'all-ages';

export type KidsSkill =
  | 'alphabet'
  | 'numbers'
  | 'writing'
  | 'reading'
  | 'maths'
  | 'colouring'
  | 'activities'
  | 'habits';

export type PublishStatus = 'published' | 'draft' | 'scheduled' | 'archived';

export type ArtVariant =
  | 'calendar-desk'
  | 'calendar-wall'
  | 'planner-daily'
  | 'planner-weekly'
  | 'planner-study'
  | 'ebook-stories'
  | 'ebook-recipes'
  | 'printable-habits'
  | 'printable-stickers'
  | 'printable-gratitude'
  | 'bundle-2027'
  | 'freebie-checklist';

export type LogoMode = 'horizontal' | 'stacked' | 'icon' | 'mono' | 'wordmark';

export type RouteView =
  | 'home'
  | 'shop'
  | 'kids-learning'
  | 'product'
  | 'freebies'
  | 'journal'
  | 'article'
  | 'checkout'
  | 'order-success'
  | 'order-failed'
  | 'account'
  | 'admin'
  | 'about'
  | 'contact'
  | 'faq'
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'digital-delivery'
  | 'licence'
  | 'cookies'
  | 'disclaimer'
  | 'copyright'
  | 'grievance'
  | 'childrens-privacy'
  | 'not-found';

export interface ProductReview {
  id: string;
  author: string;
  authorEmail?: string;
  rating: number;
  date: string;
  comment: string;
  verifiedBuyer: boolean;
  approved: boolean;
  reported?: boolean;
  reportReason?: string;
  isDemo?: boolean;
}

export interface ProductPreviewPage {
  label: string;
  imageUrl?: string;
  caption: string;
  art?: ArtVariant;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: CategorySlug;
  price: number; // INR
  compareAtPrice?: number;
  format: string;
  fileSize: string;
  pages: number;
  language: string;
  ageGroup?: AgeGroup;
  skills?: KidsSkill[];
  learningOutcomes?: string[];
  howToUse?: string;
  productFaqs?: Array<{ q: string; a: string }>;
  licence: 'Personal Use' | 'Family & Classroom Print' | 'Commercial Light';
  ageNote: string;
  productKey?: 'A' | 'B' | 'C' | 'D';
  imageUrl?: string;
  squareThumbUrl?: string;
  bannerUrl?: string;
  portraitBannerUrl?: string;
  socialPosterUrl?: string;
  galleryUrls?: string[];
  pdfA4DataUrl?: string;
  pdfLetterDataUrl?: string;
  pdfFilename?: string;
  pdfStoragePath?: string;
  pdfSizeBytes?: number;
  pdfMimeType?: string;
  monthIllustrations?: Record<number, string>;
  hasRealPdf?: boolean;
  pdfSizes?: string[];
  previewPages?: ProductPreviewPage[];
  salePrice?: number;
  shortDescription?: string;
  metaTitle?: string;
  metaDescription?: string;
  imageAlt?: string;
  updatedAt?: string;
  isNew?: boolean;
  isBestSeller?: boolean;
  isBundle?: boolean;
  isFree?: boolean;
  isFreeNow?: boolean;
  effectivePrice?: number;
  freeStartsAt?: string | null;
  freeEndsAt?: string | null;
  freeCountries?: string[];
  freeClaimsCount?: number;
  isDemo?: boolean;
  publishStatus: PublishStatus;
  scheduledAt?: string;
  art: ArtVariant;
  accentBg: string;
  description: string;
  whatsIncluded: string[];
  tags: string[];
  reviews: ProductReview[];
  active: boolean;
}

export interface CategoryInfo {
  slug: CategorySlug;
  name: string;
  korean: string;
  description: string;
  bgClass: string;
  art: ArtVariant;
  imageUrl?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface Coupon {
  code: string;
  discountPercent: number;
  minOrder: number;
  description: string;
  active: boolean;
  isWelcome?: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  usedCount?: number;
  perUserLimit?: number | null;
  applicableProductIds?: string[];
  isExpired?: boolean;
  isScheduled?: boolean;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'wallet';

export interface DownloadGrant {
  token: string;
  productId: string;
  productTitle: string;
  format: string;
  fileSize: string;
  expiresAt: string;
  maxDownloads: number;
  downloadsUsed: number;
  art: ArtVariant;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  isGuest: boolean;
  isDemo?: boolean;
  items: Array<{
    productId: string;
    title: string;
    price: number;
    quantity: number;
    format: string;
  }>;
  subtotal: number;
  discount: number;
  couponCode?: string;
  gstAmount: number;
  total: number;
  gstin?: string;
  companyName?: string;
  billingState?: string;
  paymentMethod: PaymentMethod;
  razorpayPaymentId: string;
  razorpayOrderId: string;
  status: 'paid' | 'refunded' | 'failed';
  downloads: DownloadGrant[];
}

export interface CustomerAccount {
  name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  ageConfirmed18Plus: boolean;
  emailVerified?: boolean;
  joinedAt: string;
  authProvider?: 'email' | 'google' | 'google_demo';
}

export interface CrmCustomer {
  id: string;
  name: string;
  email: string;
  segment: 'Repeat Buyer' | 'New Customer' | 'Freebie Lead' | 'Bundle Fan';
  tags: string[];
  notes: string;
  ordersCount: number;
  lifetimeSpend: number;
  lastActive: string;
  newsletterConsent: boolean;
}

export interface NewsletterLead {
  id: string;
  email: string;
  name: string;
  source: 'Footer Newsletter' | 'Free Download Unlock';
  consent18Plus: boolean;
  marketingConsent: boolean;
  createdAt: string;
  unlockedProduct?: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  name: string;
  email: string;
  orderRef?: string;
  message: string;
  status: 'open' | 'replied' | 'resolved';
  createdAt: string;
  reply?: string;
  followUpDate?: string;
}

export interface EmailLogEntry {
  id: string;
  to: string;
  subject: string;
  category: 'Order Receipt' | 'Payment Failed' | 'Invoice' | 'Freebie Unlock' | 'Verification' | 'Password Reset' | 'Support' | 'Account Deletion';
  bodyPreview: string;
  sentAt: string;
}

export interface DeletionRequest {
  id: string;
  name: string;
  email: string;
  reason: string;
  status: 'pending' | 'reviewed';
  requestedAt: string;
}

export interface JournalPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedAt: string;
  author: string;
  art: ArtVariant;
  imageUrl?: string;
  body: string[];
  metaTitle?: string;
  metaDescription?: string;
  published?: boolean;
  featured?: boolean;
  status?: 'draft' | 'scheduled' | 'published';
  scheduledAt?: string | null;
  linkedProductIds?: string[];
  coverSuggestion?: string | null;
  imageAlt?: string | null;
  keywordsUsed?: string[];
  faqs?: Array<{ q: string; a: string }>;
  internalLinks?: Array<{ label: string; path: string }>;
  targetCountry?: string;
  viewsCount?: number;
  readsCompletedCount?: number;
  adClicksCount?: number;
  updatedAt?: string;
  deletedAt?: string;
}

export interface FeaturedReleaseConfig {
  enabled: boolean;
  productSlug: string;
  eyebrow: string;
  formatLabel: string;
  headlineTop: string;
  headlineMain: string;
  highlights: string[];
  ctaLabel: string;
  footnote: string;
  customBannerUrl?: string;
  leftPreviewUrl?: string;
  rightPreviewUrl?: string;
}

export interface UiSectionsConfig {
  showHeroBanner: boolean;
  showFavourites: boolean;
  showCategories: boolean;
  showOfferBanner: boolean;
  showFeaturedRelease: boolean;
  showHowItWorks: boolean;
  showNewArrivals: boolean;
  showJournal: boolean;
}

export interface UiHeadingsConfig {
  favouritesEyebrow: string;
  favouritesTitle: string;
  categoriesEyebrow: string;
  categoriesTitle: string;
  newArrivalsEyebrow: string;
  newArrivalsTitle: string;
  journalEyebrow: string;
  journalTitle: string;
}

export interface UiConfigSettings {
  featuredRelease: FeaturedReleaseConfig;
  sections: UiSectionsConfig;
  headings: UiHeadingsConfig;
}

export interface NavMenuItem {
  id: string;
  label: string;
  view: RouteView;
  category?: string;
  productSlug?: string;
  postSlug?: string;
  externalUrl?: string;
  enabled: boolean;
  sortOrder?: number;
}

export interface NavigationMenusConfig {
  header: NavMenuItem[];
  footerShop: NavMenuItem[];
  footerHelpful: NavMenuItem[];
}

export type TrashEntityType =
  | 'products'
  | 'coupons'
  | 'posts'
  | 'customers'
  | 'tickets'
  | 'leads'
  | 'redirects';

export interface AdminTrashItem {
  type: TrashEntityType;
  id: string;
  title: string;
  subtitle: string;
  deletedAt?: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'Downloads' | 'Payments & GST' | 'Licences & Safety' | '2027 Editions' | 'Kids Learning';
}

export interface SeoEntry {
  id: string;
  pageKey: string;
  slug: string;
  metaTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogImage: string;
  schemaType: 'Organization' | 'Product' | 'Article' | 'BreadcrumbList' | 'FAQPage' | 'Review';
  noindex?: boolean;
}

export interface RedirectRule {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: 301 | 302;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Store Manager' | 'Support Specialist' | 'Content Editor';
  permissions: string;
}

export interface ActivityEntry {
  id: string;
  actor: string;
  action: string;
  timestamp: string;
}

export type ThemePresetId =
  | 'haru-default'
  | 'lavender-dream'
  | 'cute-neutrals'
  | 'seoul-matcha'
  | 'sakura-milk'
  | 'kyoto-yuzu'
  | 'busan-sky'
  | 'custom';

export interface ThemeTokens {
  // 13 semantic theme tokens (+ optional 4th soft pastel for Cute Neutrals)
  background?: string;
  surface?: string;
  primary?: string;
  primaryText?: string;
  accent?: string;
  soft1?: string;
  soft2?: string;
  soft3?: string;
  soft4?: string;
  text?: string;
  muted: string;
  border?: string;
  sidebar?: string;
  sidebarText?: string;
  // Backward-compatible Haru token aliases
  cream: string;
  card: string;
  rose: string;
  terracotta: string;
  blush: string;
  sage: string;
  olive: string;
  ink: string;
}

export type HeroSlideTopic =
  | 'collection'
  | 'product'
  | 'offer'
  | 'freebie'
  | 'blog'
  | 'festival'
  | 'message';

export type HeroStickerKey =
  | 'bear'
  | 'bunny'
  | 'cat'
  | 'butterfly'
  | 'flower'
  | 'bow'
  | 'sticky-note'
  | 'planner'
  | 'pencil'
  | 'sparkle';

export interface HeroSlideImage {
  url: string;
  alt: string;
}

export interface HeroSlide {
  id: string;
  topic: HeroSlideTopic;
  status: 'draft' | 'published';
  enabled: boolean;
  startAt?: string;
  endAt?: string;
  eyebrow: string;
  headline: string;
  subtitle: string;
  ctaLabel: string;
  ctaUrl: string;
  linkedProductId?: string;
  frontImage: HeroSlideImage;
  backImage: HeroSlideImage;
  backgroundToken?: 'background' | 'soft-1' | 'soft-2' | 'soft-3' | 'soft-4' | 'surface';
  textToken?: 'text' | 'primary';
  stickerSet: HeroStickerKey[];
}

export interface HeroBannerSettings {
  badgeText?: string;
  line1?: string;
  line2Accent?: string;
  line3?: string;
  subtitle?: string;
  ctaLabel?: string;
  linkLabel?: string;
  stickerText?: string;
  productIds: string[];
  slides?: HeroSlide[];
}

export type CursorPresetId =
  | 'sun'
  | 'arrow'
  | 'bunny'
  | 'cat'
  | 'bear'
  | 'paw'
  | 'bow'
  | 'flower'
  | 'butterfly';

export interface CursorSettings {
  enabled: boolean;
  preset: CursorPresetId;
  hoverPreset?: CursorPresetId | 'theme-pointer' | 'same';
  colorOverride?: string;
  scope: 'store' | 'banner';
  labelEnabled: boolean;
  labelText: string;
  hotspotX: number;
  hotspotY: number;
  customUrl?: string;
  customHoverUrl?: string;
}

export interface MembershipBoxSettings {
  enabled: boolean;
  title?: string;
  description?: string;
  benefits: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}

export interface SocialLinkItem {
  label: string;
  url: string;
}

export interface SocialLinksSettings {
  enabled: boolean;
  heading?: string;
  links: SocialLinkItem[];
}

export interface SiteSettings {
  brandName: string;
  koreanName: string;
  tagline: string;
  logoMode: LogoMode;
  demoMode: boolean;
  showAdminFooterLink?: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  heroTitle: string;
  heroSubtitle: string;
  supportEmail: string;
  grievanceEmail: string;
  whatsappNumber: string;
  studioCity: string;
  businessLegalName: string;
  gstNumber: string;
  activeThemePreset?: ThemePresetId;
  theme: ThemeTokens;
  heroBanner?: HeroBannerSettings;
  cursorSettings?: CursorSettings;
  membershipBox?: MembershipBoxSettings;
  socialLinks?: SocialLinksSettings;
}

export interface AppState {
  settings: SiteSettings;
  uiConfig?: UiConfigSettings;
  menus?: NavigationMenusConfig;
  products: Product[];
  coupons: Coupon[];
  cart: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  orders: Order[];
  account: CustomerAccount | null;
  crmCustomers: CrmCustomer[];
  leads: NewsletterLead[];
  tickets: SupportTicket[];
  emailLogs: EmailLogEntry[];
  deletionRequests: DeletionRequest[];
  posts: JournalPost[];
  faqs: FaqItem[];
  seoEntries: SeoEntry[];
  redirects: RedirectRule[];
  staff: StaffMember[];
  activityLog: ActivityEntry[];
  unlockedFreebies: string[];
}
