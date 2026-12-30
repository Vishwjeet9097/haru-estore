import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AdminInboxPanel } from './AdminInboxPanel';
import { AdminPaymentModeToggle } from './AdminPaymentModeToggle';
import { AdminSeoMetricsPanel } from './AdminSeoMetricsPanel';
import { AdminStoreChatBubble } from './AdminStoreChatBubble';
import {
  Bell,
  BookOpenCheck,
  Check,
  Copy,
  Download,
  FileCode2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  CategorySlug,
  CrmCustomer,
  JournalPost,
  LogoMode,
  NavigationMenusConfig,
  Order,
  Product,
  RedirectRule,
  SiteSettings,
  SupportTicket,
  ThemeTokens,
  TrashEntityType,
  UiConfigSettings,
} from '../types';
import { LARAVEL_PHASES } from '../data/laravelBlueprint';
import { formatINR, formatShortDate } from '../utils/storage';
import { exportCsv } from '../utils/csv';
import { adminRegenerateSitemap } from '../utils/api';
import { showAppToast } from '../utils/toast';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminAiAssistantPanel } from './AdminAiAssistantPanel';
import { AdminBlogPanel } from './AdminBlogPanel';
import { AdminSidebar } from './AdminSidebar';
import { AdminPagination } from './AdminPagination';
import { AdminProductsList } from './AdminProductsList';
import { AdminProductEditor } from './AdminProductEditor';
import { AdminProductSuggestionsPanel } from './AdminProductSuggestionsPanel';
import { AdminThemePanel } from './AdminThemePanel';
import { AdminTrashPanel } from './AdminTrashPanel';
import { AdminUiMenuPanel } from './AdminUiMenuPanel';
import { CuteSticker } from './CuteStickers';

type AdminTab =
  | 'dashboard'
  | 'assistant'
  | 'suggestions'
  | 'products'
  | 'blog'
  | 'ui-menus'
  | 'orders'
  | 'reviews'
  | 'crm'
  | 'support'
  | 'emails'
  | 'branding'
  | 'theme'
  | 'seo'
  | 'staff'
  | 'trash'
  | 'blueprint';

interface AdminCrmViewProps {
  state: AppState;
  adminName?: string;
  adminEmail?: string;
  onLogout?: () => void;
  onExitAdmin: () => void;
  onUpdateSettings: (updates: Partial<SiteSettings>) => void;
  onPublishSettingsAsync: (updates: Partial<SiteSettings> & { resetThemeToDefault?: boolean }) => Promise<void>;
  onUpdateTheme: (updates: Partial<ThemeTokens>) => void;
  onUpdateProduct: (productId: string, updates: Partial<Product>) => void;
  onSaveProductFull: (
    productId: string | null,
    payload: Partial<Product> & { title: string; category: CategorySlug; price: number }
  ) => Promise<Product>;
  onDuplicateProduct: (productId: string) => void;
  onBulkProducts: (ids: string[], action: 'publish' | 'archive' | 'draft' | 'delete') => void;
  onPreviewProduct: (slug: string) => void;
  onDeleteProduct: (productId: string) => void;
  onAddCoupon: (
    code: string,
    percent: number,
    minOrder: number,
    desc: string,
    rules?: {
      isWelcome?: boolean;
      startsAt?: string | null;
      endsAt?: string | null;
      usageLimit?: number | null;
      perUserLimit?: number | null;
    }
  ) => Promise<boolean>;
  onToggleCoupon: (code: string, active: boolean) => void;
  onSetWelcomeCoupon?: (code: string, isWelcome: boolean) => void;
  onDeleteCoupon: (code: string) => void;
  onRefundOrder: (orderId: string) => void;
  onSyncRazorpayOrders?: () => Promise<void>;
  onResetDownloads: (orderId: string) => void;
  onViewInvoice: (order: Order) => void;
  onApproveReview: (productId: string, reviewId: string, approved: boolean) => void;
  onDeleteReview: (productId: string, reviewId: string) => void;
  onAddCustomer: (input: {
    name: string;
    email: string;
    segment: CrmCustomer['segment'];
    tags: string[];
    notes: string;
  }) => Promise<boolean>;
  onUpdateCustomer: (custId: string, updates: Partial<CrmCustomer>) => void;
  onDeleteCustomer: (custId: string) => void;
  onDeleteLead: (leadId: string) => void;
  onReplyTicket: (ticketId: string, reply: string, status?: SupportTicket['status'], followUpDate?: string) => Promise<boolean>;
  onUpdateTicketStatus: (ticketId: string, status: SupportTicket['status']) => void;
  onDeleteTicket: (ticketId: string) => void;
  onAddRedirect: (fromPath: string, toPath: string) => Promise<boolean>;
  onRemoveRedirect: (id: string) => void;
  onUpdateSeo: (id: string, metaTitle: string, metaDescription: string, canonicalUrl: string) => void;
  onSaveUiConfig: (payload: Partial<UiConfigSettings> & { resetToDefault?: boolean }) => Promise<UiConfigSettings | null>;
  onSaveMenus: (payload: Partial<NavigationMenusConfig> & { resetToDefault?: boolean }) => Promise<NavigationMenusConfig | null>;
  onCreatePost: (payload: Omit<JournalPost, 'id' | 'slug'> & { slug?: string }) => Promise<boolean>;
  onUpdatePost: (postId: string, payload: Partial<JournalPost>) => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<boolean>;
  onRestorePost: (postId: string) => Promise<boolean>;
  onPreviewArticle: (slug: string) => void;
  onRestoreTrashItem: (type: TrashEntityType, id: string) => Promise<boolean>;
  onPurgeDemoData: () => void;
  onResetDemoData: () => void;
}

const CATEGORY_OPTIONS: Array<{ value: CategorySlug; label: string }> = [
  { value: 'kids-learning', label: 'Kids Learning' },
  { value: 'calendars-2027', label: '2027 Calendars' },
  { value: 'planners', label: 'Planners' },
  { value: 'ebooks', label: 'E-books' },
  { value: 'printables', label: 'Printables' },
  { value: 'bundles', label: 'Bundles' },
];

const SEGMENT_OPTIONS: CrmCustomer['segment'][] = [
  'New Customer',
  'Repeat Buyer',
  'Bundle Fan',
  'Freebie Lead',
];

export function AdminCrmView({
  state,
  adminName,
  adminEmail,
  onLogout,
  onExitAdmin,
  onUpdateSettings,
  onPublishSettingsAsync,
  onUpdateTheme,
  onUpdateProduct,
  onSaveProductFull,
  onDuplicateProduct,
  onBulkProducts,
  onPreviewProduct,
  onDeleteProduct,
  onAddCoupon,
  onToggleCoupon,
  onSetWelcomeCoupon,
  onDeleteCoupon,
  onRefundOrder,
  onSyncRazorpayOrders,
  onResetDownloads,
  onViewInvoice,
  onApproveReview,
  onDeleteReview,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onDeleteLead,
  onReplyTicket,
  onUpdateTicketStatus,
  onDeleteTicket,
  onAddRedirect,
  onRemoveRedirect,
  onUpdateSeo,
  onSaveUiConfig,
  onSaveMenus,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
  onRestorePost,
  onPreviewArticle,
  onRestoreTrashItem,
  onPurgeDemoData,
  onResetDemoData,
}: AdminCrmViewProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [activeCoupons, setActiveCoupons] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [freebieConfirmProduct, setFreebieConfirmProduct] = useState<Product | null>(null);

  const showLaravelFiles = import.meta.env.DEV;

  useEffect(() => {
    if (tab === 'blueprint' && !showLaravelFiles) {
      setTab('dashboard');
    }
  }, [tab, showLaravelFiles]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  // Products & Editor state
  const [blueprintPhaseFilter, setBlueprintPhaseFilter] = useState<'all' | number>('all');
  const [editorTarget, setEditorTarget] = useState<{ mode: 'new' } | { mode: 'edit'; productId: string } | null>(null);

  // Pagination state across long admin lists (10 / 25 / 50)
  const [couponsPage, setCouponsPage] = useState(1);
  const [couponsPageSize, setCouponsPageSize] = useState(10);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPageSize, setOrdersPageSize] = useState(10);
  const [reviewsPage, setReviewsPage] = useState(1);
  const [reviewsPageSize, setReviewsPageSize] = useState(10);
  const [crmPage, setCrmPage] = useState(1);
  const [crmPageSize, setCrmPageSize] = useState(10);
  const [ticketsPage, setTicketsPage] = useState(1);
  const [ticketsPageSize, setTicketsPageSize] = useState(10);
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadsPageSize, setLeadsPageSize] = useState(10);
  const [emailsPage, setEmailsPage] = useState(1);
  const [emailsPageSize, setEmailsPageSize] = useState(10);
  const [seoPage, setSeoPage] = useState(1);
  const [seoPageSize, setSeoPageSize] = useState(10);
  const [regeneratingSitemap, setRegeneratingSitemap] = useState(false);
  const [customSitemapXml, setCustomSitemapXml] = useState<string | null>(null);
  const [sitemapLastRefreshed, setSitemapLastRefreshed] = useState<string>('');
  const [deletionsPage, setDeletionsPage] = useState(1);
  const [deletionsPageSize, setDeletionsPageSize] = useState(10);

  // Coupons state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState('12');
  const [newCouponMin, setNewCouponMin] = useState('200');
  const [newCouponDesc, setNewCouponDesc] = useState('');
  const [newCouponIsWelcome, setNewCouponIsWelcome] = useState(false);
  const [couponError, setCouponError] = useState('');

  // Orders state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [syncingRazorpay, setSyncingRazorpay] = useState(false);

  // Reviews state
  const [reviewFilter, setReviewFilter] = useState<'all' | 'pending' | 'approved' | 'reported'>('all');

  // CRM state
  const [crmSearch, setCrmSearch] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [crmSegmentFilter, setCrmSegmentFilter] = useState<string>('all');
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustSegment, setNewCustSegment] = useState<CrmCustomer['segment']>('New Customer');
  const [newCustTags, setNewCustTags] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});

  // Support & Leads state
  const [supportSearch, setSupportSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});

  // Settings local draft for text inputs so server isn't hammered per keystroke
  const [brandNameDraft, setBrandNameDraft] = useState(state.settings.brandName);
  const [koreanNameDraft, setKoreanNameDraft] = useState(state.settings.koreanName);
  const [taglineDraft, setTaglineDraft] = useState(state.settings.tagline);
  const [supportEmailDraft, setSupportEmailDraft] = useState(state.settings.supportEmail);
  const [studioCityDraft, setStudioCityDraft] = useState(state.settings.studioCity);
  const [announcementDraft, setAnnouncementDraft] = useState(state.settings.announcementText);
  const [settingsSavedNote, setSettingsSavedNote] = useState('');

  // Redirects & SEO drafts state
  const [redFrom, setRedFrom] = useState('');
  const [redTo, setRedTo] = useState('');
  const [seoDrafts, setSeoDrafts] = useState<
    Record<string, { metaTitle: string; metaDescription: string; canonicalUrl: string }>
  >({});

  const askOrConfirm = (key: string, action: () => void) => {
    if (confirmDeleteKey === key) {
      setConfirmDeleteKey(null);
      action();
    } else {
      setConfirmDeleteKey(key);
      showAppToast('Click Confirm again within 4 seconds to remove.', {
        tone: 'warning',
        title: 'Confirm removal',
      });
      window.setTimeout(() => {
        setConfirmDeleteKey((prev) => (prev === key ? null : prev));
      }, 4000);
    }
  };

  const paidOrders = state.orders.filter((o) => o.status === 'paid');
  const totalRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
  const allReviews = state.products.flatMap((p) => p.reviews.map((r) => ({ product: p, review: r })));
  const pendingReviewsCount = allReviews.filter((x) => !x.review.approved || x.review.reported).length;
  const openTicketsCount = state.tickets.filter((t) => t.status === 'open').length;

  const filteredProducts = state.products;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.paymentMethod ?? '').toLowerCase().includes(q) ||
        (o.razorpayPaymentId ?? '').toLowerCase().includes(q) ||
        (o.razorpayOrderId ?? '').toLowerCase().includes(q)
      );
    });
  }, [state.orders, orderSearch, orderStatusFilter]);

  const filteredReviews = useMemo(() => {
    return allReviews.filter(({ review }) => {
      if (reviewFilter === 'pending') return !review.approved && !review.reported;
      if (reviewFilter === 'approved') return review.approved;
      if (reviewFilter === 'reported') return Boolean(review.reported);
      return true;
    });
  }, [allReviews, reviewFilter]);

  const filteredCustomers = useMemo(() => {
    const q = crmSearch.trim().toLowerCase();
    return state.crmCustomers.filter((c) => {
      if (crmSegmentFilter !== 'all' && c.segment !== crmSegmentFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q)) ||
        c.notes.toLowerCase().includes(q)
      );
    });
  }, [state.crmCustomers, crmSearch, crmSegmentFilter]);

  const filteredTickets = useMemo(() => {
    const q = supportSearch.trim().toLowerCase();
    return state.tickets.filter((t) => {
      if (ticketStatusFilter !== 'all' && t.status !== ticketStatusFilter) return false;
      if (!q) return true;
      return (
        t.subject.toLowerCase().includes(q) ||
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.message.toLowerCase().includes(q)
      );
    });
  }, [state.tickets, supportSearch, ticketStatusFilter]);

  const filteredLeads = useMemo(() => {
    const q = supportSearch.trim().toLowerCase();
    return state.leads.filter((l) => {
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.source.toLowerCase().includes(q)
      );
    });
  }, [state.leads, supportSearch]);

  const categoryRevenue = useMemo(() => {
    const map: Record<string, number> = {
      'Kids Learning': 0,
      '2027 Calendars': 0,
      Planners: 0,
      'E-books': 0,
      Printables: 0,
      Bundles: 0,
    };
    paidOrders.forEach((o) => {
      o.items.forEach((it) => {
        const prod = state.products.find((p) => p.id === it.productId);
        const key =
          prod?.category === 'kids-learning'
            ? 'Kids Learning'
            : prod?.category === 'calendars-2027'
              ? '2027 Calendars'
              : prod?.category === 'planners'
                ? 'Planners'
                : prod?.category === 'printables'
                  ? 'Printables'
                  : prod?.category === 'bundles'
                    ? 'Bundles'
                    : 'E-books';
        map[key] += it.price * it.quantity;
      });
    });
    const maxVal = Math.max(100, ...Object.values(map));
    return Object.entries(map).map(([label, amount]) => ({ label, amount, pct: Math.round((amount / maxVal) * 100) }));
  }, [paidOrders, state.products]);

  const handleExportProductsList = (rows: Product[]) => {
    if (rows.length === 0) {
      showAppToast('No matching products to export.', { tone: 'warning', title: 'Nothing to export' });
      return;
    }
    exportCsv(
      'vishu-products',
      ['ID', 'Title', 'Slug', 'Category', 'Price INR', 'Sale Price INR', 'Pages', 'Format', 'Language', 'Status', 'Updated'],
      rows.map((p) => [
        p.id,
        p.title,
        p.slug,
        p.category,
        p.price,
        p.salePrice ?? '',
        p.pages,
        p.format,
        p.language,
        p.publishStatus,
        p.updatedAt ?? '',
      ])
    );
    showAppToast(`Exported ${rows.length} product${rows.length === 1 ? '' : 's'} to CSV.`, {
      sticker: 'bear',
      title: 'CSV exported',
    });
  };

  const handleCreateCustomer = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = newCustName.trim();
    const trimmedEmail = newCustEmail.trim();
    if (!trimmedName || !trimmedEmail) {
      showAppToast('Enter both a customer name and email address.', {
        tone: 'warning',
        title: 'Missing details',
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      showAppToast('Enter a valid email address for the contact.', {
        tone: 'warning',
        title: 'Invalid email',
      });
      return;
    }
    const ok = await onAddCustomer({
      name: trimmedName,
      email: trimmedEmail,
      segment: newCustSegment,
      tags: newCustTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      notes: '',
    });
    if (ok) {
      setNewCustName('');
      setNewCustEmail('');
      setNewCustTags('');
      setCrmSegmentFilter('all');
      setCrmSearch('');
      setCrmPage(1);
      document.getElementById('admin-crm-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopy = (id: string, text: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => { });
    setCopiedId(id);
    showAppToast('Copied to clipboard.', { sticker: 'dog', title: 'Copied' });
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  // handleExportProducts replaced by handleExportProductsList

  const handleExportOrders = () => {
    if (filteredOrders.length === 0) {
      showAppToast('No matching orders to export.', { tone: 'warning', title: 'Nothing to export' });
      return;
    }
    exportCsv(
      'vishu-payment-logs',
      ['Order #', 'Date & Time (IST)', 'Customer', 'Email', 'Status', 'Payment Method', 'Razorpay Order ID', 'Razorpay Payment ID', 'Items', 'Subtotal', 'Discount', 'GST', 'Total INR', 'Coupon'],
      filteredOrders.map((o) => [
        o.orderNumber,
        new Date(o.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
        o.customerName,
        o.customerEmail,
        o.status,
        o.paymentMethod.toUpperCase(),
        o.razorpayOrderId || '',
        o.razorpayPaymentId || '',
        o.items.map((i) => i.title).join('; '),
        o.subtotal,
        o.discount,
        o.gstAmount,
        o.total,
        o.couponCode || '',
      ])
    );
    showAppToast(`Exported ${filteredOrders.length} payment log${filteredOrders.length === 1 ? '' : 's'} to CSV.`, {
      sticker: 'bear',
      title: 'CSV exported',
    });
  };

  const handleExportCustomers = () => {
    if (filteredCustomers.length === 0) {
      showAppToast('No matching contacts to export.', { tone: 'warning', title: 'Nothing to export' });
      return;
    }
    exportCsv(
      'vishu-crm-customers',
      ['ID', 'Name', 'Email', 'Segment', 'Tags', 'Orders', 'Lifetime Spend INR', 'Last Active', 'Newsletter Consent', 'Notes'],
      filteredCustomers.map((c) => [
        c.id,
        c.name,
        c.email,
        c.segment,
        c.tags.join('; '),
        c.ordersCount,
        c.lifetimeSpend,
        c.lastActive,
        c.newsletterConsent ? 'Yes' : 'No',
        c.notes,
      ])
    );
    showAppToast(`Exported ${filteredCustomers.length} contact${filteredCustomers.length === 1 ? '' : 's'} to CSV.`, {
      sticker: 'bear',
      title: 'CSV exported',
    });
  };

  const handleExportTickets = () => {
    if (filteredTickets.length === 0) {
      showAppToast('No matching tickets to export.', { tone: 'warning', title: 'Nothing to export' });
      return;
    }
    exportCsv(
      'vishu-support-tickets',
      ['ID', 'Date', 'Status', 'Name', 'Email', 'Order Ref', 'Subject', 'Message', 'Reply', 'Follow-up'],
      filteredTickets.map((t) => [
        t.id,
        t.createdAt,
        t.status,
        t.name,
        t.email,
        t.orderRef || '',
        t.subject,
        t.message,
        t.reply || '',
        t.followUpDate || '',
      ])
    );
    showAppToast(`Exported ${filteredTickets.length} ticket${filteredTickets.length === 1 ? '' : 's'} to CSV.`, {
      sticker: 'bear',
      title: 'CSV exported',
    });
  };

  const handleExportLeads = () => {
    if (filteredLeads.length === 0) {
      showAppToast('No matching leads to export.', { tone: 'warning', title: 'Nothing to export' });
      return;
    }
    exportCsv(
      'vishu-leads',
      ['ID', 'Name', 'Email', 'Source', '18+ Confirmed', 'Unlocked Product', 'Date'],
      filteredLeads.map((l) => [
        l.id,
        l.name,
        l.email,
        l.source,
        l.consent18Plus ? 'Yes' : 'No',
        l.unlockedProduct || '',
        l.createdAt,
      ])
    );
    showAppToast(`Exported ${filteredLeads.length} lead${filteredLeads.length === 1 ? '' : 's'} to CSV.`, {
      sticker: 'bear',
      title: 'CSV exported',
    });
  };

  const allTabTitles: Record<AdminTab, string> = {
    dashboard: 'Store Dashboard',
    products: activeCoupons ? 'Coupons & Offers' : 'Products & Coupons',
    blog: 'Blog & Journal Notes',
    'ui-menus': 'Storefront UI & Menus',
    orders: 'Orders & Refunds',
    reviews: 'Reviews Moderation',
    crm: 'Customers CRM',
    support: 'Leads & Tickets',
    emails: 'Email Log',
    branding: 'Store Settings',
    theme: 'Theme & Appearance',
    suggestions: 'Product Suggestions',
    seo: 'SEO & Redirects',
    staff: 'Staff & Deletions',
    trash: 'Trash & Soft-Delete Restore',
    assistant: 'AI Assistant',
    blueprint: 'Laravel Files',
  };

  const navigateRail = (itemId: AdminTab, scrollTo?: string) => {
    setTab(itemId);
    setActiveCoupons(scrollTo === 'admin-coupons-section');
    setEditorTarget(null);
    if (scrollTo) {
      window.setTimeout(() => {
        document.getElementById(scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  const displayAdminName = adminName?.trim() || `${state.settings.brandName} Admin`;
  const displayAdminEmail = adminEmail?.trim() || state.settings.supportEmail;

  const alertsCount = openTicketsCount + pendingReviewsCount;

  const baseDomain = (() => {
    const first = state.seoEntries.find((s) => s.canonicalUrl)?.canonicalUrl || '';
    try {
      return first ? new URL(first).origin : 'https://vishuestore.com';
    } catch {
      return 'https://vishuestore.com';
    }
  })();
  const publishedProductsForSitemap = state.products.filter(
    (p) => p.active && p.publishStatus === 'published'
  );
  const publishedPostsForSitemap = state.posts.filter((p) => p.published !== false);

  const sitemapPreview =
    customSitemapXml ||
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${state.seoEntries.filter((s) => !s.noindex).map((s) => `  <url><loc>${s.canonicalUrl}</loc></url>`).join('\n')}
${publishedProductsForSitemap.map((p) => `  <url><loc>${baseDomain}/product/${p.slug}</loc></url>`).join('\n')}
${publishedPostsForSitemap.map((p) => `  <url><loc>${baseDomain}/journal/${p.slug}</loc></url>`).join('\n')}
</urlset>`;

  const handleRegenerateSitemap = async () => {
    setRegeneratingSitemap(true);
    try {
      const res = await adminRegenerateSitemap();
      setCustomSitemapXml(res.xml);
      setSitemapLastRefreshed(new Date(res.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      showAppToast(
        `sitemap.xml updated (${res.productCount} products, ${res.postCount} blog posts).`,
        { tone: 'success', title: 'Sitemap regenerated' }
      );
    } catch (err) {
      showAppToast(
        err instanceof Error ? err.message : 'Could not regenerate sitemap.xml.',
        { tone: 'error', title: 'Regeneration failed' }
      );
    } finally {
      setRegeneratingSitemap(false);
    }
  };

  const footerAdminVisible = state.settings.showAdminFooterLink !== false;

  const handleGlobalSearchChange = (value: string) => {
    setGlobalSearch(value);
    setSearchOpen(true);
    if (tab === 'orders') { setOrderSearch(value); setOrdersPage(1); }
    if (tab === 'crm') { setCrmSearch(value); setCrmPage(1); }
    if (tab === 'support') { setSupportSearch(value); setTicketsPage(1); setLeadsPage(1); }
  };

  const globalSearchGroups = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];

    type Hit = { id: string; title: string; subtitle: string; badge: string; onSelect: () => void };
    const groups: Array<{ label: string; items: Hit[] }> = [];

    const navTargets: Array<{ label: string; keywords: string; run: () => void }> = [
      { label: 'Dashboard / Analytics', keywords: 'dashboard analytics revenue graph stats home', run: () => navigateRail('dashboard') },
      { label: 'Products', keywords: 'products catalog pdf edit create', run: () => navigateRail('products') },
      { label: 'Coupons & Offers', keywords: 'coupons offers discount welcome popup code', run: () => navigateRail('products', 'admin-coupons-section') },
      { label: 'Blog Posts', keywords: 'blog journal article posts cms', run: () => navigateRail('blog') },
      { label: 'Orders & Payment Log', keywords: 'orders payments razorpay refund log failed paid', run: () => navigateRail('orders') },
      { label: 'Reviews Moderation', keywords: 'reviews ratings reported approve', run: () => navigateRail('reviews') },
      { label: 'Customers CRM', keywords: 'customers crm buyers segment', run: () => navigateRail('crm') },
      { label: 'Leads & Tickets', keywords: 'leads tickets support contact', run: () => navigateRail('support') },
      { label: 'Email Log', keywords: 'email mail log verification smtp', run: () => navigateRail('emails') },
      { label: 'UI & Menus', keywords: 'ui menus header footer banner navigation', run: () => navigateRail('ui-menus') },
      { label: 'SEO & Redirects', keywords: 'seo redirects sitemap meta', run: () => navigateRail('seo') },
      { label: 'Trash & Restore', keywords: 'trash restore deleted soft delete', run: () => navigateRail('trash') },
      { label: 'Theme & Appearance', keywords: 'theme colors banner cursor appearance logo', run: () => navigateRail('theme') },
      { label: 'Store Settings', keywords: 'settings branding email support store', run: () => navigateRail('branding') },
    ];

    const navHits = navTargets
      .filter((t) => t.label.toLowerCase().includes(q) || t.keywords.includes(q))
      .slice(0, 5)
      .map((t, i) => ({
        id: `nav-${i}`,
        title: t.label,
        subtitle: 'Jump to section',
        badge: 'Page',
        onSelect: () => { t.run(); setSearchOpen(false); },
      }));
    if (navHits.length) groups.push({ label: 'Pages', items: navHits });

    const prodHits = state.products
      .filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 5)
      .map((p) => ({
        id: `prod-${p.id}`,
        title: p.title,
        subtitle: `${p.category} · ₹${p.price} · ${p.publishStatus || 'published'}`,
        badge: 'Product',
        onSelect: () => {
          setTab('products');
          setActiveCoupons(false);
          setEditorTarget({ mode: 'edit', productId: p.id });
          setSearchOpen(false);
        },
      }));
    if (prodHits.length) groups.push({ label: 'Products', items: prodHits });

    const couponHits = state.coupons
      .filter((c) => c.code.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
      .slice(0, 5)
      .map((c) => ({
        id: `cpn-${c.code}`,
        title: `${c.code} · ${c.discountPercent}% off`,
        subtitle: `Min ₹${c.minOrder}${c.isWelcome ? ' · Welcome Popup' : ''} · ${c.active ? 'Active' : 'Paused'}`,
        badge: 'Coupon',
        onSelect: () => { navigateRail('products', 'admin-coupons-section'); setSearchOpen(false); },
      }));
    if (couponHits.length) groups.push({ label: 'Coupons', items: couponHits });

    const orderHits = state.orders
      .filter((o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        (o.paymentMethod ?? '').toLowerCase().includes(q) ||
        (o.razorpayPaymentId ?? '').toLowerCase().includes(q) ||
        (o.razorpayOrderId ?? '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((o) => ({
        id: `ord-${o.id}`,
        title: `${o.orderNumber} · ${o.customerName}`,
        subtitle: `₹${o.total} · ${o.status.toUpperCase()} · ${o.paymentMethod || 'online'}`,
        badge: 'Order',
        onSelect: () => {
          setOrderSearch(o.orderNumber);
          setOrderStatusFilter('all');
          setOrdersPage(1);
          navigateRail('orders');
          setSearchOpen(false);
        },
      }));
    if (orderHits.length) groups.push({ label: 'Orders & Payments', items: orderHits });

    const custHits = state.crmCustomers
      .filter((c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.segment.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 4)
      .map((c) => ({
        id: `cust-${c.id}`,
        title: c.name,
        subtitle: `${c.email} · ${c.segment}`,
        badge: 'Customer',
        onSelect: () => {
          setCrmSearch(c.email);
          setCrmSegmentFilter('all');
          setCrmPage(1);
          navigateRail('crm');
          setSearchOpen(false);
        },
      }));
    if (custHits.length) groups.push({ label: 'Customers', items: custHits });

    const ticketHits = state.tickets
      .filter((t) =>
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((t) => ({
        id: `tkt-${t.id}`,
        title: t.subject,
        subtitle: `${t.name} · ${t.email} · ${t.status}`,
        badge: 'Ticket',
        onSelect: () => {
          setSupportSearch(t.email);
          setTicketStatusFilter('all');
          setTicketsPage(1);
          navigateRail('support');
          setSearchOpen(false);
        },
      }));
    if (ticketHits.length) groups.push({ label: 'Support Tickets', items: ticketHits });

    const postHits = state.posts
      .filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((p) => ({
        id: `post-${p.id}`,
        title: p.title,
        subtitle: p.category || 'Blog post',
        badge: 'Blog',
        onSelect: () => { navigateRail('blog'); setSearchOpen(false); },
      }));
    if (postHits.length) groups.push({ label: 'Blog Posts', items: postHits });

    const emailHits = state.emailLogs
      .filter((e) =>
        e.to.toLowerCase().includes(q) ||
        e.subject.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      )
      .slice(0, 4)
      .map((e) => ({
        id: `eml-${e.id}`,
        title: e.subject,
        subtitle: `${e.to} · ${e.category}`,
        badge: 'Email',
        onSelect: () => { navigateRail('emails'); setSearchOpen(false); },
      }));
    if (emailHits.length) groups.push({ label: 'Email Log', items: emailHits });

    return groups;
  }, [globalSearch, state.products, state.coupons, state.orders, state.crmCustomers, state.tickets, state.posts, state.emailLogs]);

  const totalSearchHits = globalSearchGroups.reduce((sum, g) => sum + g.items.length, 0);

  return (
    <div
      className="min-h-screen bg-cream flex flex-col lg:flex-row gap-0 lg:gap-5 p-3 sm:p-5 lg:p-6"
      style={{ fontFamily: 'var(--font-admin)' }}
    >
      <AdminSidebar
        brandName={state.settings.brandName}
        koreanName={state.settings.koreanName}
        adminName={displayAdminName}
        adminEmail={displayAdminEmail}
        activeTab={tab}
        activeCoupons={activeCoupons}
        pageTitle={allTabTitles[tab]}
        pendingReviewsCount={pendingReviewsCount}
        openTicketsCount={openTicketsCount}
        emailLogsCount={state.emailLogs.length}
        showLaravelFiles={showLaravelFiles}
        onSelect={navigateRail}
        onExitAdmin={onExitAdmin}
        onLogout={onLogout}
      />

      {/* MAIN WORKSPACE */}
      <main className="flex-1 min-w-0 space-y-5 animate-fade-soft">
        {/* TOP HEADER */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-ink tracking-tight leading-tight">
              {allTabTitles[tab]}
            </h1>
            <p className="text-xs text-muted mt-0.5 flex flex-wrap items-center gap-2">
              <span>Welcome back to {state.settings.brandName} eStore!</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Global Search Pill */}
            <div ref={searchBoxRef} className="relative flex-1 sm:flex-none sm:w-72">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={globalSearch}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => handleGlobalSearchChange(e.target.value)}
                placeholder="Search anything..."
                aria-label="Search store dashboard"
                className="w-full rounded-full bg-card border border-line/80 pl-10 pr-12 py-2.5 text-xs text-ink placeholder:text-muted/70 shadow-[var(--shadow-soft)] focus:outline-none focus:border-terracotta"
              />
              {globalSearch ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    handleGlobalSearchChange('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-muted hover:text-ink cursor-pointer"
                >
                  ×
                </button>
              ) : (
                <span className="hidden sm:inline-block absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-medium text-muted pointer-events-none">
                  ⌘K
                </span>
              )}

              {searchOpen && globalSearch.trim().length > 0 && (
                <div className="fixed inset-x-3 top-[195px] sm:inset-x-auto sm:top-full sm:absolute sm:right-0 sm:mt-2 sm:w-[420px] max-h-[60vh] sm:max-h-[65vh] overflow-y-auto rounded-2xl bg-card border border-line shadow-[0_18px_50px_rgba(61,48,40,0.22)] z-[90] p-2 space-y-2">
                  {totalSearchHits === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-muted">
                      No results for &ldquo;{globalSearch.trim()}&rdquo; across products, orders, coupons, customers, blog, or emails.
                    </div>
                  ) : (
                    globalSearchGroups.map((group) => (
                      <div key={group.label} className="space-y-1">
                        <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                          {group.label}
                        </div>
                        {group.items.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={item.onSelect}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-cream transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-ink truncate">{item.title}</div>
                              <div className="text-[11px] text-muted truncate">{item.subtitle}</div>
                            </div>
                            <span className="shrink-0 px-2 py-0.5 rounded-full bg-cream border border-line text-[10px] font-medium text-muted">
                              {item.badge}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => navigateRail(openTicketsCount > 0 ? 'support' : 'reviews')}
              aria-label={`Notifications: ${alertsCount} pending`}
              title={`${openTicketsCount} open tickets · ${pendingReviewsCount} pending reviews`}
              className="relative w-10 h-10 rounded-full bg-card border border-line/80 shadow-[var(--shadow-soft)] inline-flex items-center justify-center text-ink hover:border-terracotta cursor-pointer shrink-0"
            >
              <Bell className="w-4 h-4" strokeWidth={1.9} />
              {alertsCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-terracotta" aria-hidden="true" />
              )}
            </button>

            <AdminPaymentModeToggle />

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => {
                setTab('products');
                setActiveCoupons(false);
                setEditorTarget({ mode: 'new' });
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark transition-colors shadow-[0_10px_20px_-8px_rgba(169,84,63,0.45)] cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add product</span>
            </button>
          </div>
        </header>

        {/* STORE DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-8">
            <AdminAnalyticsPanel
              orders={state.orders}
              products={state.products}
              searchQuery={globalSearch}
              onQuickAction={(action) => {
                if (action === 'upload-pdf') {
                  setTab('products');
                  setActiveCoupons(false);
                  setEditorTarget({ mode: 'new' });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                else if (action === 'create-coupon') navigateRail('products', 'admin-coupons-section');
                else if (action === 'edit-banner') setTab('branding');
                else if (action === 'reply-reviews') setTab('reviews');
                else if (action === 'view-orders') setTab('orders');
                else if (action === 'open-ai') setTab('assistant');
              }}
              onViewOrder={onViewInvoice}
            />
            <AdminSeoMetricsPanel posts={state.posts} />
          </div>
        )}

        {/* AI EDITORIAL & SUPPORT ASSISTANT */}
        {tab === 'suggestions' && <AdminProductSuggestionsPanel />}

        {tab === 'assistant' && (
          <AdminAiAssistantPanel
            products={state.products}
            tickets={state.tickets}
            onApplyProductCopy={(productId, updates) => {
              onUpdateProduct(productId, updates);
            }}
            onApplyTicketReply={(ticketId, reply, status) => {
              onReplyTicket(ticketId, reply, status);
            }}
          />
        )}

        {/* PRODUCTS & COUPONS */}
        {tab === 'products' && (
          <div className="space-y-6">
            {editorTarget ? (
              <AdminProductEditor
                product={
                  editorTarget.mode === 'edit'
                    ? state.products.find((p) => p.id === editorTarget.productId) || null
                    : null
                }
                onBack={() => setEditorTarget(null)}
                onSave={async (payload, mode) => {
                  const targetId = editorTarget.mode === 'edit' ? editorTarget.productId : null;
                  const saved = await onSaveProductFull(targetId, {
                    ...payload,
                    publishStatus: mode === 'publish' ? 'published' : payload.publishStatus === 'archived' ? 'archived' : 'draft',
                    active: mode === 'publish',
                  });
                  setEditorTarget(null);
                  setActiveCoupons(false);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return saved;
                }}
                onPreviewProduct={onPreviewProduct}
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCoupons(false)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${!activeCoupons
                      ? 'bg-ink text-white border-ink'
                      : 'bg-card border-line text-muted hover:text-ink'
                      }`}
                  >
                    Products ({state.products.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCoupons(true)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-colors ${activeCoupons
                      ? 'bg-ink text-white border-ink'
                      : 'bg-card border-line text-muted hover:text-ink'
                      }`}
                  >
                    Coupons ({state.coupons.length})
                  </button>
                </div>

                {!activeCoupons ? (
                  <AdminProductsList
                    products={state.products}
                    orders={state.orders}
                    onAddNew={() => {
                      setEditorTarget({ mode: 'new' });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onEdit={(product) => {
                      setEditorTarget({ mode: 'edit', productId: product.id });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onDuplicate={onDuplicateProduct}
                    onToggleFree={(product) => {
                      const nextFree = !product.isFree;
                      if (nextFree) {
                        setFreebieConfirmProduct(product);
                        return;
                      }
                      onUpdateProduct(product.id, { isFree: false });
                    }}
                    onDelete={onDeleteProduct}
                    onBulkAction={onBulkProducts}
                    onExportCsv={handleExportProductsList}
                  />
                ) : (
                  <div id="admin-coupons-section" className="rounded-[24px] bg-card border border-line p-5 sm:p-6 space-y-5 shadow-[var(--shadow-soft)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-xl font-semibold text-ink">Coupons &amp; Offers</h2>
                        <p className="text-xs text-muted mt-0.5">Manage percentage discount codes and minimum order rules.</p>
                      </div>
                      <span className="text-xs text-muted tabular-nums">
                        {state.coupons.filter((c) => c.active).length} active · {state.coupons.length} total
                      </span>
                    </div>

                    <form
                      noValidate
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setCouponError('');
                        const code = newCouponCode.trim().toUpperCase();
                        const pct = Number(newCouponPct);
                        const min = Number(newCouponMin);
                        if (!code || !/^[A-Z0-9_-]{3,24}$/.test(code)) {
                          const msg = 'Use 3–24 letters, numbers, dashes or underscores for the coupon code.';
                          setCouponError(msg);
                          showAppToast(msg, { tone: 'warning', title: 'Check coupon code' });
                          return;
                        }
                        if (!Number.isFinite(pct) || pct < 1 || pct > 90) {
                          const msg = 'Discount percentage must be between 1% and 90%.';
                          setCouponError(msg);
                          showAppToast(msg, { tone: 'warning', title: 'Check discount' });
                          return;
                        }
                        if (!Number.isFinite(min) || min < 0) {
                          const msg = 'Minimum order must be ₹0 or more.';
                          setCouponError(msg);
                          showAppToast(msg, { tone: 'warning', title: 'Check minimum order' });
                          return;
                        }
                        if (state.coupons.some((c) => c.code.toUpperCase() === code)) {
                          const msg = `Coupon "${code}" already exists.`;
                          setCouponError(msg);
                          showAppToast(msg, { tone: 'warning', title: 'Duplicate coupon' });
                          return;
                        }
                        const ok = await onAddCoupon(
                          code,
                          Math.round(pct),
                          Math.round(min),
                          newCouponDesc.trim() || (newCouponIsWelcome ? 'First-time welcome gift' : 'Store coupon'),
                          {
                            isWelcome: newCouponIsWelcome,
                            perUserLimit: newCouponIsWelcome ? 1 : null,
                          }
                        );
                        if (ok) {
                          setNewCouponCode('');
                          setNewCouponDesc('');
                          setNewCouponIsWelcome(false);
                          setCouponsPage(1);
                          document.getElementById('admin-coupons-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }
                      }}
                      className="rounded-2xl bg-cream/70 border border-line p-5 space-y-4"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <label className="sm:col-span-4 space-y-1 text-xs">
                          <span className="text-muted font-medium">Coupon code</span>
                          <input
                            value={newCouponCode}
                            onChange={(e) => setNewCouponCode(e.target.value)}
                            placeholder="WELCOME10"
                            className="w-full rounded-full bg-card border border-line px-4 py-2.5 text-xs uppercase text-ink focus:outline-none focus:border-terracotta"
                          />
                        </label>
                        <label className="sm:col-span-2 space-y-1 text-xs">
                          <span className="text-muted font-medium">% off</span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={newCouponPct}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => setNewCouponPct(e.target.value)}
                            className="w-full rounded-full bg-card border border-line px-3.5 py-2.5 text-xs tabular-nums text-ink focus:outline-none focus:border-terracotta"
                          />
                        </label>
                        <label className="sm:col-span-2 space-y-1 text-xs">
                          <span className="text-muted font-medium">Min order (₹)</span>
                          <input
                            type="number"
                            min={0}
                            value={newCouponMin}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={(e) => setNewCouponMin(e.target.value)}
                            className="w-full rounded-full bg-card border border-line px-3.5 py-2.5 text-xs tabular-nums text-ink focus:outline-none focus:border-terracotta"
                          />
                        </label>
                        <label className="sm:col-span-4 space-y-1 text-xs">
                          <span className="text-muted font-medium">Short note (optional)</span>
                          <input
                            value={newCouponDesc}
                            onChange={(e) => setNewCouponDesc(e.target.value)}
                            placeholder="Save on your first printable order"
                            className="w-full rounded-full bg-card border border-line px-4 py-2.5 text-xs text-ink focus:outline-none focus:border-terracotta"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line/60">
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-card border border-line cursor-pointer select-none hover:border-terracotta/50">
                          <input
                            type="checkbox"
                            checked={newCouponIsWelcome}
                            onChange={(e) => setNewCouponIsWelcome(e.target.checked)}
                            className="w-4 h-4 accent-[#A9543F]"
                          />
                          <div className="text-xs leading-snug">
                            <div className="font-semibold text-ink">First-time welcome coupon (Popup + Email)</div>
                            <div className="text-[11px] text-muted">
                              Shows the cute welcome modal to visitors &amp; sends the code once per email/phone
                            </div>
                          </div>
                        </label>

                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add coupon</span>
                        </button>
                      </div>
                      {couponError && (
                        <p className="w-full text-xs text-terracotta font-medium mt-1">{couponError}</p>
                      )}
                    </form>

                    {state.coupons.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-line p-8 text-center text-xs text-muted">
                        No coupons created yet. Add your first offer code above.
                      </div>
                    ) : (
                      <>
                        <div id="admin-coupons-list" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                          {state.coupons
                            .slice((couponsPage - 1) * couponsPageSize, couponsPage * couponsPageSize)
                            .map((c) => (
                              <div key={c.code} className={`rounded-2xl border px-4 py-3.5 flex flex-col gap-3 ${c.isWelcome ? 'bg-[#FFF8F1] border-terracotta/40' : 'bg-cream/80 border-line'}`}>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-sm text-ink">{c.code}</span>
                                      <span className="text-xs font-medium text-terracotta">{c.discountPercent}% off</span>
                                      {c.isWelcome && (
                                        <span className="px-2 py-0.5 rounded-full bg-blush/80 border border-terracotta/25 text-[10px] font-semibold text-terracotta">
                                          Welcome Popup
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-muted mt-1 tabular-nums">
                                      Min ₹{c.minOrder} ·{' '}
                                      {!c.active ? 'Paused' : c.isExpired ? 'Expired' : c.isScheduled ? 'Scheduled' : 'Active'}
                                      {c.usageLimit ? ` · Used ${c.usedCount ?? 0}/${c.usageLimit}` : (c.usedCount ? ` · Used ${c.usedCount}` : '')}
                                      {c.isWelcome ? ' · Once per user' : ''}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-line/60">
                                  {onSetWelcomeCoupon && (
                                    <button
                                      type="button"
                                      onClick={() => onSetWelcomeCoupon(c.code, !c.isWelcome)}
                                      className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${c.isWelcome
                                        ? 'bg-terracotta/15 border-terracotta/40 text-terracotta font-medium'
                                        : 'bg-card border-line text-muted hover:text-ink'
                                        }`}
                                    >
                                      {c.isWelcome ? 'Welcome ✓' : 'Set Welcome'}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onToggleCoupon(c.code, !c.active)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${c.active ? 'bg-sage/60 border-olive/30 text-olive' : 'bg-card border-line text-muted hover:text-ink'
                                      }`}
                                  >
                                    {c.active ? 'Pause' : 'Enable'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => askOrConfirm(`cpn-${c.code}`, () => onDeleteCoupon(c.code))}
                                    aria-label={`Delete coupon ${c.code}`}
                                    className={`ml-auto px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${confirmDeleteKey === `cpn-${c.code}`
                                      ? 'bg-terracotta text-white border-terracotta'
                                      : 'bg-card border-line text-terracotta hover:bg-blush/50'
                                      }`}
                                  >
                                    {confirmDeleteKey === `cpn-${c.code}` ? 'Confirm?' : 'Delete'}
                                  </button>
                                </div>
                              </div>
                            ))}
                        </div>
                        <AdminPagination
                          page={couponsPage}
                          pageSize={couponsPageSize}
                          totalItems={state.coupons.length}
                          onPageChange={setCouponsPage}
                          onPageSizeChange={(size) => {
                            setCouponsPageSize(size);
                            setCouponsPage(1);
                          }}
                        />
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* REVIEWS */}
        {tab === 'reviews' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending', 'approved', 'reported'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setReviewFilter(f)}
                  className={`px-3.5 py-1.5 rounded-full text-xs capitalize border cursor-pointer ${reviewFilter === f ? 'bg-terracotta text-white border-terracotta' : 'bg-card border-line text-muted hover:text-ink'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>
            {filteredReviews.length === 0 ? (
              <div className="rounded-2xl bg-card border border-line p-8 text-center text-sm text-muted">No reviews match this filter.</div>
            ) : (
              filteredReviews
                .slice((reviewsPage - 1) * reviewsPageSize, reviewsPage * reviewsPageSize)
                .map(({ product, review }) => (
                  <div key={review.id} className="rounded-2xl bg-card border border-line p-5 space-y-2 shadow-[var(--shadow-soft)]">
                    <div className="flex flex-wrap justify-between gap-2 text-xs">
                      <span className="font-semibold text-ink">{product.title} — {review.author} ({review.rating}★)</span>
                      <span className={review.reported ? 'text-terracotta font-semibold' : review.approved ? 'text-olive' : 'text-muted'}>
                        {review.reported ? 'Reported' : review.approved ? 'Approved' : 'Pending'}
                      </span>
                    </div>
                    <p className="text-sm text-muted">{review.comment}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button type="button" onClick={() => onApproveReview(product.id, review.id, true)} className="px-3.5 py-1 rounded-full bg-sage/60 text-olive text-xs font-medium cursor-pointer">Approve</button>
                      <button type="button" onClick={() => onApproveReview(product.id, review.id, false)} className="px-3.5 py-1 rounded-full bg-cream border border-line text-muted text-xs cursor-pointer">Hide</button>
                      <button
                        type="button"
                        onClick={() => askOrConfirm(`rev-${review.id}`, () => onDeleteReview(product.id, review.id))}
                        className={`px-3.5 py-1 rounded-full text-xs border cursor-pointer ${confirmDeleteKey === `rev-${review.id}` ? 'bg-terracotta text-white border-terracotta' : 'bg-card border-line text-terracotta'
                          }`}
                      >
                        {confirmDeleteKey === `rev-${review.id}` ? 'Confirm delete?' : 'Delete'}
                      </button>
                    </div>
                  </div>
                ))
            )}
            <AdminPagination
              totalItems={filteredReviews.length}
              page={reviewsPage}
              pageSize={reviewsPageSize}
              onPageChange={setReviewsPage}
              onPageSizeChange={setReviewsPageSize}
              label="reviews"
            />
          </div>
        )}

        {/* ORDERS & DETAILED PAYMENT LOG */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              {[
                { key: 'all', label: 'All Logs', count: state.orders.length, cls: 'bg-card border-line text-ink' },
                { key: 'paid', label: 'Paid', count: state.orders.filter((o) => o.status === 'paid').length, cls: 'bg-sage/45 border-olive/25 text-olive' },
                { key: 'failed', label: 'Failed', count: state.orders.filter((o) => o.status === 'failed').length, cls: 'bg-blush/60 border-terracotta/30 text-terracotta' },
                { key: 'pending', label: 'Pending', count: state.orders.filter((o) => (o.status as string) === 'pending').length, cls: 'bg-soft-yellow/60 border-[#D8BE7A] text-ink' },
                { key: 'refunded', label: 'Refunded', count: state.orders.filter((o) => o.status === 'refunded').length, cls: 'bg-cream border-line text-muted' },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setOrderStatusFilter(pill.key);
                    setOrdersPage(1);
                  }}
                  className={`rounded-2xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${pill.cls} ${orderStatusFilter === pill.key ? 'ring-2 ring-terracotta/30 shadow-xs' : 'opacity-85 hover:opacity-100'
                    }`}
                >
                  <div className="text-[11px] font-medium opacity-80">{pill.label}</div>
                  <div className="text-lg font-semibold tabular-nums mt-0.5">{pill.count}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => {
                    setOrderSearch(e.target.value);
                    setOrdersPage(1);
                  }}
                  placeholder="Search order #, buyer, email, payment ID, method…"
                  className="w-full rounded-full bg-card border border-line pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-terracotta"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => {
                  setOrderStatusFilter(e.target.value);
                  setOrdersPage(1);
                }}
                className="rounded-full bg-card border border-line px-3.5 py-2 text-xs"
              >
                <option value="all">All statuses</option>
                <option value="paid">Paid</option>
                <option value="failed">Failed</option>
                <option value="pending">Pending</option>
                <option value="refunded">Refunded</option>
              </select>
              {onSyncRazorpayOrders && (
                <button
                  type="button"
                  disabled={syncingRazorpay}
                  onClick={async () => {
                    setSyncingRazorpay(true);
                    try {
                      await onSyncRazorpayOrders();
                    } finally {
                      setSyncingRazorpay(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-olive text-white text-xs font-medium hover:opacity-90 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingRazorpay ? 'animate-spin' : ''}`} />
                  <span>{syncingRazorpay ? 'Syncing…' : 'Sync Razorpay'}</span>
                </button>
              )}
              <button type="button" onClick={handleExportOrders} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card border border-line text-xs font-medium hover:border-terracotta cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV ({filteredOrders.length})</span>
              </button>
            </div>

            <div className="rounded-2xl bg-card border border-line overflow-x-auto">
              <table className="w-full text-xs min-w-[900px]">
                <thead className="bg-cream/60 border-b border-line text-xs text-muted text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order / Date (IST)</th>
                    <th className="px-4 py-3 font-medium">Customer</th>
                    <th className="px-4 py-3 font-medium">Payment Method &amp; Ref</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Total</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {filteredOrders
                    .slice((ordersPage - 1) * ordersPageSize, ordersPage * ordersPageSize)
                    .map((ord) => {
                      const istTime = (() => {
                        try {
                          return new Date(ord.createdAt).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          });
                        } catch {
                          return formatShortDate(ord.createdAt);
                        }
                      })();
                      const badgeStyle =
                        ord.status === 'paid'
                          ? 'bg-sage/65 text-olive border-olive/25'
                          : ord.status === 'failed'
                            ? 'bg-blush/90 text-terracotta border-terracotta/30'
                            : ord.status === 'refunded'
                              ? 'bg-cream text-muted border-line'
                              : 'bg-soft-yellow/75 text-ink border-[#D8BE7A]';
                      return (
                        <tr key={ord.id} className="hover:bg-cream/35 transition-colors">
                          <td className="px-4 py-3.5 tabular-nums">
                            <div className="font-semibold text-ink">{ord.orderNumber}</div>
                            <div className="text-[11px] text-muted mt-0.5">{istTime}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="font-medium text-ink">{ord.customerName}</div>
                            <div className="text-[11px] text-muted">{ord.customerEmail}</div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-cream border border-line text-[10px] font-semibold uppercase tracking-wide text-ink">
                              {ord.paymentMethod || 'upi'}
                            </span>
                            <div className="text-[11px] text-muted mt-1 font-mono truncate max-w-[200px]">
                              {ord.razorpayPaymentId || ord.razorpayOrderId || '—'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${badgeStyle}`}>
                              {ord.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums font-semibold text-ink">{formatINR(ord.total)}</td>
                          <td className="px-4 py-3.5 text-right space-x-2 whitespace-nowrap">
                            <button type="button" onClick={() => onViewInvoice(ord)} className="text-xs text-terracotta hover:underline cursor-pointer">Invoice</button>
                            <button type="button" onClick={() => onResetDownloads(ord.id)} className="text-xs text-olive hover:underline cursor-pointer">Reset links</button>
                            {ord.status === 'paid' && <button type="button" onClick={() => onRefundOrder(ord.id)} className="text-xs text-muted hover:text-terracotta cursor-pointer">Refund</button>}
                          </td>
                        </tr>
                      );
                    })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-muted">No payment logs matching your filter yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <AdminPagination
              totalItems={filteredOrders.length}
              page={ordersPage}
              pageSize={ordersPageSize}
              onPageChange={setOrdersPage}
              onPageSizeChange={setOrdersPageSize}
              label="orders"
            />
          </div>
        )}

        {/* CUSTOMERS CRM */}
        {tab === 'crm' && (
          <div className="space-y-5">
            <form noValidate onSubmit={handleCreateCustomer} className="rounded-2xl bg-card border border-line p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label className="text-xs text-muted">Customer name</label>
                <input value={newCustName} onChange={(e) => setNewCustName(e.target.value)} placeholder="Ananya Rao" className="mt-1 w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs" />
              </div>
              <div className="sm:col-span-3">
                <label className="text-xs text-muted">Email</label>
                <input type="email" value={newCustEmail} onChange={(e) => setNewCustEmail(e.target.value)} placeholder="ananya@example.com" className="mt-1 w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-muted">Segment</label>
                <select value={newCustSegment} onChange={(e) => setNewCustSegment(e.target.value as CrmCustomer['segment'])} className="mt-1 w-full rounded-xl bg-cream border border-line px-2 py-2 text-xs">
                  {SEGMENT_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-muted">Tags (comma sep.)</label>
                <input value={newCustTags} onChange={(e) => setNewCustTags(e.target.value)} placeholder="Parent, VIP" className="mt-1 w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs" />
              </div>
              <button type="submit" className="sm:col-span-2 py-2 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer">Add contact</button>
            </form>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input type="search" value={crmSearch} onChange={(e) => setCrmSearch(e.target.value)} placeholder="Search name, email, tag, notes…" className="w-full rounded-full bg-card border border-line pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-terracotta" />
              </div>
              <select value={crmSegmentFilter} onChange={(e) => setCrmSegmentFilter(e.target.value)} className="rounded-full bg-card border border-line px-3.5 py-2 text-xs">
                <option value="all">All segments</option>
                {SEGMENT_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <button type="button" onClick={handleExportCustomers} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card border border-line text-xs font-medium hover:border-terracotta cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV ({filteredCustomers.length})</span>
              </button>
            </div>

            <div id="admin-crm-list" className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredCustomers
                .slice((crmPage - 1) * crmPageSize, crmPage * crmPageSize)
                .map((cust) => {
                  const noteVal = noteDrafts[cust.id] ?? cust.notes;
                  const tagVal = tagDrafts[cust.id] ?? cust.tags.join(', ');
                  return (
                    <div key={cust.id} className="rounded-2xl bg-card border border-line p-5 space-y-3 shadow-[var(--shadow-soft)]">
                      <div className="flex justify-between gap-2">
                        <div>
                          <div className="font-display text-xl font-semibold text-ink">{cust.name}</div>
                          <div className="text-xs text-muted">{cust.email} · Last active {cust.lastActive}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-semibold tabular-nums">{formatINR(cust.lifetimeSpend)}</div>
                          <div className="text-[11px] text-muted">{cust.ordersCount} orders</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          value={cust.segment}
                          onChange={(e) => onUpdateCustomer(cust.id, { segment: e.target.value as CrmCustomer['segment'] })}
                          className="rounded-full bg-cream border border-line px-3 py-1 text-xs"
                        >
                          {SEGMENT_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <input
                          value={tagVal}
                          onChange={(e) => setTagDrafts((prev) => ({ ...prev, [cust.id]: e.target.value }))}
                          placeholder="Tags (comma separated)"
                          className="flex-1 min-w-[140px] rounded-full bg-cream border border-line px-3 py-1 text-xs"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={noteVal}
                        onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [cust.id]: e.target.value }))}
                        placeholder="CRM notes…"
                        className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCustomer(cust.id, {
                              notes: noteVal,
                              tags: tagVal.split(',').map((t) => t.trim()).filter(Boolean),
                            });
                          }}
                          className="px-4 py-1.5 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer"
                        >
                          Save notes &amp; tags
                        </button>
                        <button
                          type="button"
                          onClick={() => askOrConfirm(`cust-${cust.id}`, () => onDeleteCustomer(cust.id))}
                          className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${confirmDeleteKey === `cust-${cust.id}` ? 'bg-terracotta text-white border-terracotta' : 'bg-card border-line text-muted hover:text-terracotta'
                            }`}
                        >
                          {confirmDeleteKey === `cust-${cust.id}` ? 'Confirm?' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              {filteredCustomers.length === 0 && (
                <p className="text-sm text-muted col-span-full">No customers match your filter.</p>
              )}
            </div>
            <AdminPagination
              totalItems={filteredCustomers.length}
              page={crmPage}
              pageSize={crmPageSize}
              onPageChange={setCrmPage}
              onPageSizeChange={setCrmPageSize}
              label="customers"
            />
          </div>
        )}

        {/* LEADS & SUPPORT TICKETS */}
        {tab === 'support' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input type="search" value={supportSearch} onChange={(e) => setSupportSearch(e.target.value)} placeholder="Search tickets or leads…" className="w-full rounded-full bg-card border border-line pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-terracotta" />
              </div>
              <select value={ticketStatusFilter} onChange={(e) => setTicketStatusFilter(e.target.value)} className="rounded-full bg-card border border-line px-3.5 py-2 text-xs">
                <option value="all">All ticket statuses</option>
                <option value="open">Open</option>
                <option value="replied">Replied</option>
                <option value="resolved">Resolved</option>
              </select>
              <button type="button" onClick={handleExportTickets} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-card border border-line text-xs hover:border-terracotta cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>Tickets CSV</span>
              </button>
              <button type="button" onClick={handleExportLeads} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-card border border-line text-xs hover:border-terracotta cursor-pointer">
                <Download className="w-3.5 h-3.5" />
                <span>Leads CSV</span>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">Support tickets ({filteredTickets.length})</h2>
              </div>
              {filteredTickets.length === 0 ? (
                <div className="rounded-2xl bg-card border border-line p-6 text-sm text-muted">No support tickets match your filter.</div>
              ) : (() => {
                const pageSlice = filteredTickets.slice((ticketsPage - 1) * ticketsPageSize, ticketsPage * ticketsPageSize);
                const activeTicket =
                  filteredTickets.find((t) => t.id === selectedTicketId) || pageSlice[0] || filteredTickets[0];
                const statusBadge = (s: SupportTicket['status']) =>
                  s === 'open'
                    ? 'bg-blush text-terracotta'
                    : s === 'resolved'
                    ? 'bg-sage/60 text-olive'
                    : 'bg-[#F6E3B8]/70 text-[#7A5616]';
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {/* Left compact ticket list */}
                    <div className="lg:col-span-5 rounded-2xl bg-card border border-line overflow-hidden shadow-[var(--shadow-soft)] divide-y divide-line/70">
                      {pageSlice.map((tkt) => {
                        const isSelected = activeTicket?.id === tkt.id;
                        return (
                          <button
                            key={tkt.id}
                            type="button"
                            onClick={() => setSelectedTicketId(tkt.id)}
                            className={`w-full text-left px-4 py-3 transition-colors cursor-pointer space-y-1 ${
                              isSelected ? 'bg-blush/45' : 'hover:bg-cream/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-xs text-ink truncate">{tkt.subject}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize shrink-0 ${statusBadge(tkt.status)}`}>
                                {tkt.status}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                              <span className="truncate">{tkt.name} · {tkt.email}</span>
                              <span className="shrink-0 tabular-nums">{tkt.createdAt}</span>
                            </div>
                            <p className="text-[11px] text-muted/90 truncate">{tkt.message}</p>
                          </button>
                        );
                      })}
                    </div>

                    {/* Right selected ticket detail & reply */}
                    {activeTicket && (
                      <div className="lg:col-span-7 rounded-2xl bg-card border border-line p-5 space-y-4 shadow-[var(--shadow-soft)]">
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
                          <div className="min-w-0 space-y-0.5">
                            <h3 className="font-display text-lg font-semibold text-ink">{activeTicket.subject}</h3>
                            <p className="text-xs text-muted">
                              <strong className="text-ink">{activeTicket.name}</strong> ({activeTicket.email})
                              {activeTicket.orderRef ? ` · Ref: ${activeTicket.orderRef}` : ''} · {activeTicket.createdAt}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={activeTicket.status}
                              onChange={(e) => onUpdateTicketStatus(activeTicket.id, e.target.value as SupportTicket['status'])}
                              className="rounded-full bg-cream border border-line px-3 py-1 text-xs capitalize"
                            >
                              <option value="open">Open</option>
                              <option value="replied">Replied</option>
                              <option value="resolved">Resolved</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => askOrConfirm(`tkt-${activeTicket.id}`, () => onDeleteTicket(activeTicket.id))}
                              className="px-2.5 py-1 rounded-full text-xs text-terracotta hover:bg-blush/50 cursor-pointer"
                            >
                              {confirmDeleteKey === `tkt-${activeTicket.id}` ? 'Confirm?' : 'Delete'}
                            </button>
                          </div>
                        </div>

                        <div className="rounded-xl bg-cream/60 border border-line/70 p-4 text-sm text-ink whitespace-pre-wrap leading-relaxed">
                          {activeTicket.message}
                        </div>

                        {activeTicket.reply && (
                          <div className="text-xs text-olive bg-sage/25 border border-olive/20 rounded-xl p-3 space-y-1">
                            <div><strong>Previous reply:</strong> {activeTicket.reply}</div>
                            {activeTicket.followUpDate && (
                              <span className="block text-muted">Follow-up: {activeTicket.followUpDate}</span>
                            )}
                          </div>
                        )}

                        <div className="space-y-2.5 pt-1">
                          <textarea
                            rows={3}
                            value={replyDrafts[activeTicket.id] || ''}
                            onChange={(e) => setReplyDrafts((p) => ({ ...p, [activeTicket.id]: e.target.value }))}
                            placeholder={`Write a reply to ${activeTicket.name}…`}
                            className="w-full rounded-xl bg-cream border border-line px-4 py-2.5 text-xs text-ink focus:outline-none focus:border-terracotta"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="date"
                              value={followUpDrafts[activeTicket.id] || activeTicket.followUpDate || ''}
                              onChange={(e) => setFollowUpDrafts((p) => ({ ...p, [activeTicket.id]: e.target.value }))}
                              className="rounded-full bg-cream border border-line px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const v = replyDrafts[activeTicket.id]?.trim();
                                if (!v) {
                                  showAppToast('Write a reply message before sending.', {
                                    tone: 'warning',
                                    title: 'Empty reply',
                                  });
                                  return;
                                }
                                const ok = await onReplyTicket(activeTicket.id, v, 'replied', followUpDrafts[activeTicket.id] || undefined);
                                if (ok) {
                                  setReplyDrafts((p) => ({ ...p, [activeTicket.id]: '' }));
                                }
                              }}
                              className="px-5 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark cursor-pointer"
                            >
                              Send reply
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              <AdminPagination
                totalItems={filteredTickets.length}
                page={ticketsPage}
                pageSize={ticketsPageSize}
                onPageChange={setTicketsPage}
                onPageSizeChange={setTicketsPageSize}
                label="tickets"
              />
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-ink">Newsletter &amp; freebie leads ({filteredLeads.length})</h2>
              <div className="rounded-2xl bg-card border border-line overflow-hidden">
                <div className="overflow-x-auto pb-1.5">
                  <table className="w-full text-xs min-w-[600px]">
                  <thead className="bg-cream/60 border-b border-line text-muted text-left">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Name / Email</th>
                      <th className="px-4 py-2.5 font-medium">Source</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {filteredLeads
                      .slice((leadsPage - 1) * leadsPageSize, leadsPage * leadsPageSize)
                      .map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2.5"><span className="font-medium text-ink">{l.name}</span> <span className="block text-muted">{l.email}</span></td>
                          <td className="px-4 py-2.5 text-muted">{l.source}{l.unlockedProduct ? ` · ${l.unlockedProduct}` : ''}</td>
                          <td className="px-4 py-2.5 text-muted tabular-nums">{l.createdAt}</td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => askOrConfirm(`lead-${l.id}`, () => onDeleteLead(l.id))}
                              className="text-terracotta hover:underline cursor-pointer"
                            >
                              {confirmDeleteKey === `lead-${l.id}` ? 'Confirm?' : 'Remove'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    {filteredLeads.length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-6 text-center text-muted">No leads yet.</td></tr>
                    )}
                  </tbody>
                </table>
                </div>
              </div>
              <AdminPagination
                totalItems={filteredLeads.length}
                page={leadsPage}
                pageSize={leadsPageSize}
                onPageChange={setLeadsPage}
                onPageSizeChange={setLeadsPageSize}
                label="leads"
              />
            </div>
          </div>
        )}

        {/* EMAILS */}
        {tab === 'emails' && (
          <div className="space-y-5">
            <AdminInboxPanel />
            <div className="space-y-3">
              <h3 className="font-display text-base font-semibold text-ink">System &amp; Automated Email Logs</h3>
              <p className="text-xs text-muted">Receipts, invoices, password resets, support replies, and inbound tickets are logged here for review.</p>
            {state.emailLogs.length === 0 ? (
              <div className="rounded-2xl bg-card border border-line p-8 text-center text-sm text-muted">No emails logged yet.</div>
            ) : (
              state.emailLogs
                .slice((emailsPage - 1) * emailsPageSize, emailsPage * emailsPageSize)
                .map((eml) => (
                  <div key={eml.id} className="rounded-2xl bg-card border border-line p-4 space-y-1 text-xs shadow-[var(--shadow-soft)]">
                    <div className="flex justify-between font-medium text-ink">
                      <span>{eml.subject}</span>
                      <span className="text-muted tabular-nums">{eml.sentAt}</span>
                    </div>
                    <div className="text-terracotta">To: {eml.to} · {eml.category}</div>
                    <p className="text-muted">{eml.bodyPreview}</p>
                  </div>
                ))
            )}
            <AdminPagination
              totalItems={state.emailLogs.length}
              page={emailsPage}
              pageSize={emailsPageSize}
              onPageChange={setEmailsPage}
              onPageSizeChange={setEmailsPageSize}
              label="emails"
            />
            </div>
          </div>
        )}

        {/* SETTINGS & THEME */}
        {tab === 'branding' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-12 rounded-2xl bg-card border border-line p-6 space-y-5">
              {/* Toggleable Footer Admin Panel CTA */}
              <div className="rounded-2xl bg-sage/35 border border-olive/20 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-ink inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-olive" />
                    <span>Show Admin Panel button in Footer</span>
                  </div>
                  <div className="text-xs text-muted">
                    Toggle whether the subtle Admin Panel link appears in the storefront footer. Clicking it still requires Admin login.
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ showAdminFooterLink: !footerAdminVisible })}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${footerAdminVisible ? 'bg-olive text-white' : 'bg-card border border-line text-muted'
                      }`}
                  >
                    {footerAdminVisible ? 'Visible in Footer' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={onResetDemoData}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-card border border-line text-xs text-muted hover:text-ink cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset UI</span>
                  </button>
                </div>
              </div>

              {/* Announcement Bar */}
              <div className="rounded-2xl bg-cream border border-line p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-ink">Top Announcement Bar</div>
                    <div className="text-xs text-muted">Display a seasonal message above the main menu.</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ announcementEnabled: !state.settings.announcementEnabled })}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer ${state.settings.announcementEnabled ? 'bg-terracotta text-white' : 'bg-card border border-line text-muted'
                      }`}
                  >
                    {state.settings.announcementEnabled ? 'Enabled' : 'Hidden'}
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    value={announcementDraft}
                    onChange={(e) => setAnnouncementDraft(e.target.value)}
                    className="flex-1 rounded-xl bg-card border border-line px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!announcementDraft.trim()) {
                        showAppToast('Enter announcement banner text before saving.', {
                          tone: 'warning',
                          title: 'Empty announcement',
                        });
                        return;
                      }
                      onUpdateSettings({ announcementText: announcementDraft.trim() });
                    }}
                    className="px-4 py-2 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>

              {/* Brand Identity */}
              <div className="space-y-3">
                <h2 className="font-display text-lg font-semibold text-ink">Store Identity</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-muted">Brand name</span>
                    <input value={brandNameDraft} onChange={(e) => setBrandNameDraft(e.target.value)} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-sm" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Korean name</span>
                    <input value={koreanNameDraft} onChange={(e) => setKoreanNameDraft(e.target.value)} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-sm" />
                  </label>
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-muted">Tagline</span>
                    <input value={taglineDraft} onChange={(e) => setTaglineDraft(e.target.value)} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-sm" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Support email</span>
                    <input value={supportEmailDraft} onChange={(e) => setSupportEmailDraft(e.target.value)} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted">Studio city</span>
                    <input value={studioCityDraft} onChange={(e) => setStudioCityDraft(e.target.value)} className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs" />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!brandNameDraft.trim() || !supportEmailDraft.trim()) {
                      showAppToast('Enter both a brand name and support email before saving.', {
                        tone: 'warning',
                        title: 'Missing brand details',
                      });
                      return;
                    }
                    onUpdateSettings({
                      brandName: brandNameDraft.trim(),
                      koreanName: koreanNameDraft.trim(),
                      tagline: taglineDraft.trim(),
                      supportEmail: supportEmailDraft.trim(),
                      studioCity: studioCityDraft.trim(),
                    });
                    setSettingsSavedNote('Brand settings saved.');
                    window.setTimeout(() => setSettingsSavedNote(''), 3000);
                  }}
                  className="px-5 py-2 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer"
                >
                  Save brand settings
                </button>
                {settingsSavedNote && <span className="ml-3 text-xs text-olive font-medium">{settingsSavedNote}</span>}
              </div>

              <div className="space-y-2">
                <span className="text-xs text-muted">Header logo style</span>
                <div className="flex flex-wrap gap-2">
                  {(['horizontal', 'stacked', 'icon', 'mono', 'wordmark'] as LogoMode[]).map((m) => (
                    <button key={m} type="button" onClick={() => onUpdateSettings({ logoMode: m })} className={`px-3 py-1 rounded-full text-xs capitalize border cursor-pointer ${state.settings.logoMode === m ? 'bg-blush border-terracotta text-terracotta' : 'bg-cream border-line text-muted'}`}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-muted">
                  Store data maintenance
                </div>
                <button
                  type="button"
                  onClick={onPurgeDemoData}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-cream border border-terracotta/40 text-terracotta text-xs font-medium cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear Sample Records</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* THEME & APPEARANCE (Separate dedicated section) */}
        {tab === 'theme' && (
          <AdminThemePanel
            settings={state.settings}
            products={state.products}
            onPublishSettings={onPublishSettingsAsync}
          />
        )}

        {/* SEO */}
        {tab === 'seo' && (
          <div className="space-y-6">
            {state.seoEntries
              .slice((seoPage - 1) * seoPageSize, seoPage * seoPageSize)
              .map((seo) => {
                const draft = seoDrafts[seo.id] ?? {
                  metaTitle: seo.metaTitle,
                  metaDescription: seo.metaDescription,
                  canonicalUrl: seo.canonicalUrl,
                };
                const isDirty =
                  draft.metaTitle !== seo.metaTitle ||
                  draft.metaDescription !== seo.metaDescription ||
                  draft.canonicalUrl !== seo.canonicalUrl;
                return (
                  <div key={seo.id} className="rounded-2xl bg-card border border-line p-5 space-y-2.5 shadow-[var(--shadow-soft)]">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-ink">{seo.pageKey}</span>
                      <span className={seo.noindex ? 'text-terracotta' : 'text-olive'}>{seo.noindex ? 'noindex, nofollow' : `Schema: ${seo.schemaType}`}</span>
                    </div>
                    <input
                      value={draft.metaTitle}
                      onChange={(e) =>
                        setSeoDrafts((prev) => ({ ...prev, [seo.id]: { ...draft, metaTitle: e.target.value } }))
                      }
                      placeholder="Meta title"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-1.5 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={draft.metaDescription}
                      onChange={(e) =>
                        setSeoDrafts((prev) => ({ ...prev, [seo.id]: { ...draft, metaDescription: e.target.value } }))
                      }
                      placeholder="Meta description"
                      className="w-full rounded-xl bg-cream border border-line px-3 py-1.5 text-xs"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!draft.metaTitle.trim()) {
                            showAppToast('Enter a meta title before saving SEO settings.', {
                              tone: 'warning',
                              title: 'Meta title required',
                            });
                            return;
                          }
                          onUpdateSeo(
                            seo.id,
                            draft.metaTitle.trim(),
                            draft.metaDescription.trim(),
                            draft.canonicalUrl.trim()
                          );
                        }}
                        className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${isDirty ? 'bg-terracotta text-white hover:bg-terracotta-dark' : 'bg-cream border border-line text-ink hover:border-terracotta'
                          }`}
                      >
                        Save metadata
                      </button>
                    </div>
                  </div>
                );
              })}
            <AdminPagination
              totalItems={state.seoEntries.length}
              page={seoPage}
              pageSize={seoPageSize}
              onPageChange={setSeoPage}
              onPageSizeChange={setSeoPageSize}
              label="SEO entries"
            />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div id="admin-redirects-list" className="rounded-2xl bg-card border border-line p-5 space-y-3">
                <h3 className="font-display text-lg">Redirects</h3>
                {state.redirects.length === 0 && <p className="text-xs text-muted">No redirect rules yet.</p>}
                {state.redirects.map((r: RedirectRule) => (
                  <div key={r.id} className="flex justify-between rounded-xl bg-cream px-3 py-2 text-xs border border-line">
                    <span>{r.fromPath} → {r.toPath}</span>
                    <button type="button" onClick={() => onRemoveRedirect(r.id)} className="text-terracotta cursor-pointer">Remove</button>
                  </div>
                ))}
                <form
                  noValidate
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const from = redFrom.trim();
                    const to = redTo.trim();
                    if (!from || !to) {
                      showAppToast('Enter both the old path (/old) and destination (/new).', {
                        tone: 'warning',
                        title: 'Missing redirect path',
                      });
                      return;
                    }
                    const ok = await onAddRedirect(from, to);
                    if (ok) {
                      setRedFrom('');
                      setRedTo('');
                      document.getElementById('admin-redirects-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className="flex gap-2"
                >
                  <input value={redFrom} onChange={(e) => setRedFrom(e.target.value)} placeholder="/old" className="flex-1 rounded-full bg-cream border border-line px-3 py-1.5 text-xs" />
                  <input value={redTo} onChange={(e) => setRedTo(e.target.value)} placeholder="/new" className="flex-1 rounded-full bg-cream border border-line px-3 py-1.5 text-xs" />
                  <button type="submit" className="px-4 py-1.5 rounded-full bg-terracotta text-white text-xs cursor-pointer">Add</button>
                </form>
              </div>
              <div className="rounded-2xl bg-card border border-line p-5 space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-muted" />
                    <h3 className="font-display text-lg">sitemap.xml</h3>
                  </div>
                  <button
                    type="button"
                    disabled={regeneratingSitemap}
                    onClick={() => void handleRegenerateSitemap()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${regeneratingSitemap ? 'animate-spin' : ''}`} />
                    <span>{regeneratingSitemap ? 'Regenerating…' : 'Regenerate sitemap'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-muted">
                  Includes {publishedProductsForSitemap.length} product{publishedProductsForSitemap.length === 1 ? '' : 's'} &amp; {publishedPostsForSitemap.length} blog post{publishedPostsForSitemap.length === 1 ? '' : 's'} alongside static pages.
                  {sitemapLastRefreshed ? ` · Last regenerated at ${sitemapLastRefreshed}` : ''}
                </p>
                <pre className="text-[11px] bg-cream border border-line rounded-xl p-3 overflow-x-auto max-h-64">{sitemapPreview}</pre>
              </div>
            </div>
          </div>
        )}

        {/* STAFF */}
        {tab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-card border border-line p-5 space-y-3">
              <h2 className="font-display text-xl font-semibold">Staff roles</h2>
              {state.staff.map((m) => (
                <div key={m.id} className="rounded-xl bg-cream border border-line p-3 text-xs">
                  <div className="flex justify-between font-medium"><span>{m.name}</span><span className="text-terracotta">{m.role}</span></div>
                  <div className="text-muted">{m.permissions}</div>
                </div>
              ))}
            </div>
            <div className="rounded-2xl bg-card border border-line p-5 space-y-3">
              <h2 className="font-display text-xl font-semibold">Account deletion requests ({state.deletionRequests.length})</h2>
              {state.deletionRequests.length === 0 ? (
                <p className="text-xs text-muted">No pending deletion requests.</p>
              ) : (
                state.deletionRequests
                  .slice((deletionsPage - 1) * deletionsPageSize, deletionsPage * deletionsPageSize)
                  .map((d) => (
                    <div key={d.id} className="rounded-xl bg-cream border border-line p-3 text-xs space-y-1">
                      <div className="font-medium text-ink">{d.name} ({d.email})</div>
                      <div className="text-muted">{d.reason} · {d.requestedAt}</div>
                    </div>
                  ))
              )}
              <AdminPagination
                totalItems={state.deletionRequests.length}
                page={deletionsPage}
                pageSize={deletionsPageSize}
                onPageChange={setDeletionsPage}
                onPageSizeChange={setDeletionsPageSize}
                label="requests"
              />
            </div>
          </div>
        )}

        {/* UI CONFIG & MENUS */}
        {tab === 'ui-menus' && (
          <AdminUiMenuPanel
            uiConfig={state.uiConfig}
            menus={state.menus}
            products={state.products}
            posts={state.posts}
            brandName={state.settings.brandName}
            koreanName={state.settings.koreanName}
            onSaveUiConfig={onSaveUiConfig}
            onSaveMenus={onSaveMenus}
          />
        )}

        {/* BLOG MANAGEMENT */}
        {tab === 'blog' && (
          <AdminBlogPanel
            posts={state.posts}
            products={state.products}
            onCreatePost={onCreatePost}
            onUpdatePost={onUpdatePost}
            onDeletePost={onDeletePost}
            onRestorePost={onRestorePost}
            onPreviewArticle={onPreviewArticle}
          />
        )}

        {/* SOFT-DELETE TRASH & RESTORE */}
        {tab === 'trash' && (
          <AdminTrashPanel onRestoreItem={onRestoreTrashItem} />
        )}

        {/* BLUEPRINT */}
        {tab === 'blueprint' && (
          <div className="space-y-6">
            <div className="rounded-2xl bg-blush/50 border border-line p-5 flex items-start gap-3">
              <BookOpenCheck className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
              <div className="text-sm text-ink/90">
                Complete copyable <strong>Laravel + Blade + Tailwind + Alpine.js + Filament + MySQL</strong> files built for PHP shared hosting.
              </div>
            </div>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter Laravel phases">
              {(['all', 1, 2, 3, 4, 5] as const).map((p) => {
                const active = blueprintPhaseFilter === p;
                const count = p === 'all' ? LARAVEL_PHASES.length : LARAVEL_PHASES.filter((item) => item.phase === p).length;
                return (
                  <button
                    key={String(p)}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setBlueprintPhaseFilter(p)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${active
                      ? 'bg-terracotta text-white border-terracotta'
                      : 'bg-card text-muted border-line hover:text-ink'
                      }`}
                  >
                    {p === 'all' ? `All (${count})` : `Phase ${p} (${count})`}
                  </button>
                );
              })}
            </div>
            {LARAVEL_PHASES.filter((item) => blueprintPhaseFilter === 'all' || item.phase === blueprintPhaseFilter).map((phase, idx) => {
              const uniqueKey = `${phase.phase}-${phase.filePath}-${idx}`;
              return (
                <div key={uniqueKey} className="rounded-2xl bg-card border border-line overflow-hidden shadow-[var(--shadow-soft)]">
                  <div className="px-5 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2 bg-cream/60">
                    <div>
                      <div className="text-xs text-terracotta font-medium">Phase {phase.phase} · {phase.filePath}</div>
                      <h3 className="font-display text-lg font-semibold text-ink">{phase.title}</h3>
                    </div>
                    <button type="button" onClick={() => handleCopy(uniqueKey, phase.code)} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-card border border-line text-xs cursor-pointer">
                      {copiedId === uniqueKey ? <Check className="w-3.5 h-3.5 text-olive" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === uniqueKey ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="p-5 space-y-3">
                    <p className="text-xs text-muted">{phase.summary}</p>
                    <pre className="text-[11px] leading-relaxed bg-[#2B231E] text-[#FAF5F1] rounded-xl p-4 overflow-x-auto"><code>{phase.code}</code></pre>
                    <p className="text-xs text-olive"><strong>Test:</strong> {phase.howToTest}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Cute Theme-Based Freebie Confirmation Modal */}
      {freebieConfirmProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm make product freebie"
          className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[3px] animate-fade-soft"
          onClick={() => setFreebieConfirmProduct(null)}
        >
          <div
            className="relative w-full max-w-md rounded-[30px] bg-card border border-line shadow-[0_24px_70px_rgba(61,48,40,0.22)] p-6 sm:p-7 text-center space-y-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute -top-10 -left-10 w-28 h-28 rounded-full bg-blush/60 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-10 -right-10 w-28 h-28 rounded-full bg-sage/60 blur-2xl" />

            <div className="relative flex items-end justify-center gap-1">
              <CuteSticker kind="butterfly" size={30} fluttering className="-rotate-12 mb-3" />
              <CuteSticker kind="panda" size={72} className="drop-shadow-sm" />
              <CuteSticker kind="cat" size={30} className="rotate-12 mb-3" />
            </div>

            <div className="relative space-y-1.5">
              <p className="font-script text-2xl text-rose leading-none">a sweet little gift</p>
              <h3 className="font-display text-2xl font-semibold text-ink">Make this a Freebie?</h3>
            </div>

            <div className="relative rounded-2xl bg-cream/80 border border-dashed border-line p-4 text-xs space-y-1.5 text-left">
              <div className="font-semibold text-ink text-sm">{freebieConfirmProduct.title}</div>
              <p className="text-muted leading-relaxed">
                Its normal price (<strong className="text-ink tabular-nums">₹{freebieConfirmProduct.price}</strong>) stays safely saved and returns automatically whenever you switch Freebie off.
              </p>
            </div>

            <div className="relative flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setFreebieConfirmProduct(null)}
                className="flex-1 py-2.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
              >
                Keep Paid
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateProduct(freebieConfirmProduct.id, { isFree: true });
                  setFreebieConfirmProduct(null);
                }}
                className="flex-1 py-2.5 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark transition-colors shadow-sm cursor-pointer"
              >
                Yes, make it Free!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Vishu Brand Logo Store Assistant Bubble */}
      <AdminStoreChatBubble state={state} />
    </div>
  );
}
