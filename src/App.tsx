/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import {
  AppState,
  CustomerAccount,
  DownloadGrant,
  Order,
  Product,
  RouteView,
  SiteSettings,
  ThemeTokens,
} from './types';
import { loadAppState, resetAppState, saveAppState } from './utils/storage';
import { applyThemeToDocument } from './utils/theme';
import { dismissAppToast, showAppToast, subscribeToast, ToastOptions, ToastPayload } from './utils/toast';
import { HaruToast } from './components/HaruToast';
import {
  adminBulkProducts,
  adminCreateCoupon,
  adminCreateCustomer,
  adminCreatePost,
  adminCreateProduct,
  adminCreateRedirect,
  adminDeleteCoupon,
  adminDeleteCustomer,
  adminDeleteLead,
  adminDeletePost,
  adminDeleteProduct,
  adminDeleteRedirect,
  adminDeleteReview,
  adminDeleteTicket,
  adminDuplicateProduct,
  adminPurgeDemo,
  adminRefundOrder,
  adminSyncRazorpayOrders,
  adminResetOrderDownloads,
  adminRestorePost,
  adminRestoreTrashItem,
  adminUpdateCoupon,
  adminUpdateCustomer,
  adminUpdateMenus,
  adminUpdatePost,
  adminUpdateProduct,
  adminUpdateReview,
  adminUpdateSeo,
  adminUpdateSettings,
  adminUpdateTicket,
  adminUpdateUiConfig,
  apiLogout,
  ApiUser,
  downloadFreebiePdf,
  downloadProtectedFile,
  fetchAdminOverview,
  fetchCurrentUser,
  fetchMyOrders,
  fetchPublicCatalog,
  recordPageViewHit,
  reportProductReview,
  requestAccountDeletion,
  submitProductReview,
  submitPublicLead,
  submitPublicTicket,
  unlockFreebieApi,
  updateAccountProfile,
} from './utils/api';
import { initGa4WithConsentDefault } from './utils/analytics';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HaruLoader } from './components/HaruLoader';
import { CustomCursor } from './components/CustomCursor';
import { WelcomeCouponModal } from './components/WelcomeCouponModal';
import {
  ArticleView,
  FreebiesView,
  HomeView,
  JournalView,
  KidsLearningView,
  ProductDetailView,
  ShopView,
} from './components/StorefrontViews';
import { InfoViews } from './components/InfoViews';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView, OrderFailedView, OrderSuccessView } from './components/CheckoutView';
import { InvoiceModal } from './components/InvoiceModal';
import { AccountView } from './components/AccountView';
import { updateDocumentSeo } from './utils/seo';
const AdminCrmView = lazy(() =>
  import('./components/AdminCrmView').then((m) => ({ default: m.AdminCrmView }))
);
const AdminGate = lazy(() =>
  import('./components/AdminGate').then((m) => ({ default: m.AdminGate }))
);
import { AmbientPaperBuddies } from './components/AmbientPaperBuddies';
import { SearchModal } from './components/SearchModal';

function detectInitialState(): {
  route: RouteView;
  category: string;
  productSlug: string | null;
  postSlug: string | null;
} {
  if (typeof window === 'undefined') {
    return { route: 'home', category: 'all', productSlug: null, postSlug: null };
  }
  const p = window.location.pathname;
  if (p.startsWith('/admin') || p.startsWith('/dashboard')) return { route: 'admin', category: 'all', productSlug: null, postSlug: null };
  if (p.startsWith('/product/')) return { route: 'product', category: 'all', productSlug: p.slice('/product/'.length), postSlug: null };
  if (p.startsWith('/journal/')) return { route: 'article', category: 'all', productSlug: null, postSlug: p.slice('/journal/'.length) };
  if (p.startsWith('/category/')) {
    const slug = p.slice('/category/'.length).replace(/\/+$/, '');
    if (slug === 'kids-learning') return { route: 'kids-learning', category: 'kids-learning', productSlug: null, postSlug: null };
    return { route: 'shop', category: slug || 'all', productSlug: null, postSlug: null };
  }
  const map: Record<string, RouteView> = {
    '/': 'home',
    '/shop': 'shop',
    '/kids-learning': 'kids-learning',
    '/freebies': 'freebies',
    '/journal': 'journal',
    '/checkout': 'checkout',
    '/account': 'account',
    '/about': 'about',
    '/contact': 'contact',
    '/faq': 'faq',
    '/terms': 'terms',
    '/terms-and-conditions': 'terms',
    '/privacy': 'privacy',
    '/privacy-policy': 'privacy',
    '/refund': 'refund',
    '/cancellation-and-refunds': 'refund',
    '/digital-delivery': 'digital-delivery',
    '/shipping-policy': 'digital-delivery',
    '/licence': 'licence',
    '/cookies': 'cookies',
    '/disclaimer': 'disclaimer',
    '/copyright': 'copyright',
    '/grievance': 'grievance',
    '/childrens-privacy': 'childrens-privacy',
  };
  return { route: map[p] || 'home', category: 'all', productSlug: null, postSlug: null };
}

function routeToPath(view: RouteView, extra?: { productSlug?: string; postSlug?: string }): string {
  if (view === 'home') return '/';
  if (view === 'admin') return '/dashboard';
  if (view === 'product' && extra?.productSlug) return `/product/${extra.productSlug}`;
  if (view === 'article' && extra?.postSlug) return `/journal/${extra.postSlug}`;
  return `/${view}`;
}

function normalizeStoreEmail(value: string | undefined): string {
  const email = (value || '').trim();
  if (
    !email ||
    /^(hello|grievance)@(harupaper|vishuestore)\.in$/i.test(email) ||
    /^(hello|grievance)@vishuestore\.com$/i.test(email)
  ) {
    return 'support@vishuestore.com';
  }
  return email;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => {
    const loaded = loadAppState();
    // Auth sessions & paid orders are strictly server-verified (never trusted from localStorage).
    return {
      ...loaded,
      settings: {
        ...loaded.settings,
        supportEmail: normalizeStoreEmail(loaded.settings?.supportEmail),
        grievanceEmail: normalizeStoreEmail(loaded.settings?.grievanceEmail),
      },
      account: null,
      orders: [],
    };
  });
  const initial = detectInitialState();
  const [route, setRoute] = useState<RouteView>(initial.route);
  const [adminUser, setAdminUser] = useState<ApiUser | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>(initial.category);
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(initial.productSlug);
  const [activePostSlug, setActivePostSlug] = useState<string | null>(initial.postSlug);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [authRestoring, setAuthRestoring] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    initGa4WithConsentDefault();
  }, []);

  useEffect(() => subscribeToast(setToast), []);

  // Persist only non-sensitive UI preferences (cart, wishlist, etc.) — never auth tokens or paid orders.
  useEffect(() => {
    saveAppState({
      ...state,
      account: null,
      orders: [],
    });
  }, [state]);

  // Fetch authoritative published catalog & active Sanctum session on mount
  useEffect(() => {
    fetchPublicCatalog()
      .then(({ products, posts, faqs, coupons, settings, uiConfig, menus }) => {
        setState((prev) => ({
          ...prev,
          products,
          posts: posts?.length ? posts : prev.posts,
          faqs: faqs?.length ? faqs : prev.faqs,
          coupons: coupons?.length ? coupons : prev.coupons,
          settings: {
            ...prev.settings,
            ...settings,
            supportEmail: normalizeStoreEmail(settings?.supportEmail ?? prev.settings.supportEmail),
            grievanceEmail: normalizeStoreEmail(settings?.grievanceEmail ?? prev.settings.grievanceEmail),
          },
          uiConfig: uiConfig ?? prev.uiConfig,
          menus: menus ?? prev.menus,
        }));
      })
      .catch(() => {
        // Keep sanitized seed view if server temporarily unreachable
      })
      .finally(() => {
        setCatalogLoading(false);
      });

    fetchCurrentUser()
      .then(async ({ user }) => {
        if (!user) return;
        if (user.role === 'admin') {
          await handleAdminAuthenticated(user);
        }
        setState((prev) => ({
          ...prev,
          account: {
            name: user.name,
            email: user.email,
            phone: user.phone || '',
            city: user.city || '',
            state: user.state || 'Karnataka',
            ageConfirmed18Plus: Boolean(user.ageConfirmed18Plus),
            emailVerified: user.emailVerified !== false,
            joinedAt: user.joinedAt || new Date().toISOString().slice(0, 10),
            authProvider: user.authProvider || 'email',
          },
        }));
        const { orders } = await fetchMyOrders().catch(() => ({ orders: [] }));
        setState((prev) => ({ ...prev, orders }));
      })
      .catch(() => {})
      .finally(() => {
        setAuthRestoring(false);
      });
  }, []);

  // Support real browser URL navigation & Back/Forward buttons
  useEffect(() => {
    const onPopState = () => {
      const next = detectInitialState();
      setRoute(next.route);
      if (next.productSlug) setActiveProductSlug(next.productSlug);
      if (next.postSlug) setActivePostSlug(next.postSlug);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Apply semantic theme CSS variables + full dynamic SEO (title, canonical, OG, Twitter, robots, JSON-LD)
  useEffect(() => {
    applyThemeToDocument(state.settings.theme);
    const currentProduct =
      route === 'product' && activeProductSlug
        ? state.products.find((p) => p.slug === activeProductSlug) || null
        : null;
    const currentPost =
      route === 'article' && activePostSlug
        ? state.posts.find((p) => p.slug === activePostSlug) || null
        : null;
    updateDocumentSeo({
      route,
      settings: state.settings,
      product: currentProduct,
      post: currentPost,
    });
  }, [
    state.settings,
    state.products,
    state.posts,
    route,
    activeProductSlug,
    activePostSlug,
  ]);

  const showToast = (msg: string, options?: ToastOptions) => {
    showAppToast(msg, options);
  };

  const nowShort = () =>
    new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  const logActivity = (actor: string, action: string) => ({
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actor,
    action,
    timestamp: nowShort(),
  });

  const handleNavigate = (
    view: RouteView,
    extra?: { category?: string; productSlug?: string; postSlug?: string }
  ) => {
    setRoute(view);
    if (typeof window !== 'undefined') {
      const targetPath = routeToPath(view, extra);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
    if (extra?.category) setActiveCategory(extra.category);
    if (extra?.productSlug) {
      setActiveProductSlug(extra.productSlug);
      const found = state.products.find((p) => p.slug === extra.productSlug);
      if (found) {
        setState((prev) => ({
          ...prev,
          recentlyViewed: [found.id, ...prev.recentlyViewed.filter((id) => id !== found.id)].slice(0, 6),
        }));
      }
    }
    if (extra?.postSlug) setActivePostSlug(extra.postSlug);
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Always start every page/product/article/category at the top (covers clicks + back/forward)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;

    // Lightweight anonymous page-view & real LCP hit (skips admin/private routes, zero IP/cookies)
    if (route === 'admin' || route === 'account' || route === 'checkout') return;
    const pageType: 'home' | 'product' | 'journal' | 'shop' | 'other' =
      route === 'home'
        ? 'home'
        : route === 'product'
        ? 'product'
        : route === 'article' || route === 'journal'
        ? 'journal'
        : route === 'shop'
        ? 'shop'
        : 'other';
    const slug = route === 'product' ? activeProductSlug : route === 'article' ? activePostSlug : null;

    let lcpMs: number | null = null;
    try {
      const entries = performance.getEntriesByType?.('largest-contentful-paint') || [];
      const last = entries[entries.length - 1];
      if (last && typeof last.startTime === 'number' && last.startTime > 0) {
        lcpMs = Math.round(last.startTime);
      }
    } catch {
      // Ignore unsupported Performance API
    }

    recordPageViewHit({
      path: window.location.pathname || '/',
      pageType,
      slug,
      lcpMs,
    });
  }, [route, activeProductSlug, activePostSlug, activeCategory]);

  const handleAddToCart = (productId: string) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    const already = state.cart.some((c) => c.productId === productId);
    if (already) {
      showToast(`"${product.title}" is already in your cart`);
      return;
    }
    setState((prev) => ({
      ...prev,
      cart: [...prev.cart, { productId, quantity: 1 }],
    }));
    showToast(`Added "${product.title}" to cart`);
  };

  const handleRemoveCart = (productId: string) => {
    const product = state.products.find((p) => p.id === productId);
    setState((prev) => ({ ...prev, cart: prev.cart.filter((c) => c.productId !== productId) }));
    if (product) {
      showToast(`Removed "${product.title}" from cart`, { tone: 'info', sticker: 'cat', title: 'Bag updated' });
    }
  };

  const handleToggleWishlist = (productId: string) => {
    const product = state.products.find((p) => p.id === productId);
    const alreadySaved = state.wishlist.includes(productId);
    setState((prev) => {
      const has = prev.wishlist.includes(productId);
      return {
        ...prev,
        wishlist: has ? prev.wishlist.filter((id) => id !== productId) : [productId, ...prev.wishlist],
      };
    });
    if (product) {
      showToast(
        alreadySaved ? `Removed "${product.title}" from wishlist` : `Saved "${product.title}" to wishlist`,
        { tone: alreadySaved ? 'info' : 'success', sticker: 'dog', title: alreadySaved ? 'Updated' : 'Saved' }
      );
    }
  };

  const handleAddReview = (productId: string, author: string, rating: number, comment: string) => {
    submitProductReview(productId, { author, rating, comment })
      .then(({ review }) => {
        setState((prev) => ({
          ...prev,
          products: prev.products.map((p) => (p.id === productId ? { ...p, reviews: [review, ...p.reviews] } : p)),
        }));
        showToast('Review submitted for approval.');
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Could not submit review.'));
  };

  const handleReportReview = (productId: string, reviewId: string) => {
    reportProductReview(productId, reviewId)
      .then(() => {
        setState((prev) => ({
          ...prev,
          products: prev.products.map((p) =>
            p.id === productId
              ? { ...p, reviews: p.reviews.map((r) => (r.id === reviewId ? { ...r, reported: true } : r)) }
              : p
          ),
        }));
        showToast('Thank you — review flagged for moderation.');
      })
      .catch(() => showToast('Could not flag review right now.'));
  };

  const handleSubscribe = (name: string, email: string, consent18: boolean) => {
    submitPublicLead({ name, email, source: 'Footer Newsletter', consent18Plus: consent18 })
      .then(({ lead }) => {
        setState((prev) => ({
          ...prev,
          leads: [lead, ...prev.leads],
          activityLog: [logActivity('Storefront', `New 18+ subscriber: ${email}`), ...prev.activityLog],
        }));
      })
      .catch(() => {
        setState((prev) => ({
          ...prev,
          leads: [
            {
              id: `lead-${Date.now()}`,
              name,
              email,
              source: 'Footer Newsletter',
              consent18Plus: consent18,
              marketingConsent: true,
              createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
            },
            ...prev.leads,
          ],
        }));
      });
    showToast('Subscribed to Haru slow mail letters.');
  };

  const [freebieDownloadUrls, setFreebieDownloadUrls] = useState<Record<string, string>>({});

  const handleUnlockFreebie = (productId: string, name: string, email: string, consent18: boolean) => {
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) return;
    unlockFreebieApi(prod.slug, { name, email, consent18Plus: consent18 })
      .then(({ lead, downloadUrl }) => {
        setFreebieDownloadUrls((prev) => ({ ...prev, [productId]: downloadUrl }));
        setState((prev) => ({
          ...prev,
          unlockedFreebies: Array.from(new Set([...prev.unlockedFreebies, productId])),
          leads: [lead, ...prev.leads],
        }));
        showToast('Sampler unlocked! Click Download PDF sheet.');
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Could not unlock sampler.'));
  };

  const handleDownloadFreebie = (product: Product) => {
    const signedUrl = freebieDownloadUrls[product.id];
    if (!signedUrl) {
      showToast('Please unlock this sampler with your email first.');
      return;
    }
    downloadFreebiePdf(signedUrl);
    showToast(`Downloading ${product.title}`);
  };

  const handleOrderPaid = (order: Order) => {
    setState((prev) => ({
      ...prev,
      cart: [],
      orders: [order, ...prev.orders.filter((o) => o.id !== order.id)],
    }));
    setLastOrder(order);
    setRoute('order-success');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Order ${order.orderNumber} confirmed! Downloads unlocked.`, {
      sticker: 'butterfly',
      title: 'Order confirmed',
    });
  };

  const handleDownloadGrant = async (orderId: string, grant: DownloadGrant) => {
    if (grant.maxDownloads - grant.downloadsUsed <= 0) {
      showToast('Download limit reached.');
      return;
    }
    try {
      showToast(`Preparing ${grant.productTitle}…`);
      const safeName = `${grant.productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`;
      await downloadProtectedFile(grant.token, safeName);
      // Sync updated download counts directly from server
      const { orders } = await fetchMyOrders();
      setState((prev) => ({ ...prev, orders }));
      const refreshed = orders.find((o) => o.id === orderId);
      if (refreshed && lastOrder?.id === orderId) {
        setLastOrder(refreshed);
      }
      showToast(`Downloaded ${grant.productTitle}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Download blocked. Please sign in.');
    }
  };

  const handleCustomerLogin = async (account: CustomerAccount) => {
    setState((prev) => ({ ...prev, account }));
    try {
      const { orders } = await fetchMyOrders();
      setState((prev) => ({ ...prev, orders }));
    } catch {
      // Keep empty order list on error
    }
    showToast(`Welcome back, ${account.name}`);
  };

  const handleLogout = async () => {
    await apiLogout();
    setAdminUser(null);
    setState((prev) => ({ ...prev, account: null, orders: [] }));
    showToast('Signed out');
  };

  const handleAdminAuthenticated = async (user: ApiUser) => {
    setAdminUser(user);
    try {
      const overview = await fetchAdminOverview();
      setState((prev) => ({
        ...prev,
        products: overview.products,
        orders: overview.orders,
        coupons: overview.coupons,
        crmCustomers: overview.crmCustomers,
        leads: overview.leads,
        tickets: overview.tickets,
        emailLogs: overview.emailLogs,
        deletionRequests: overview.deletionRequests,
        activityLog: overview.activityLog,
        seoEntries: overview.seoEntries || prev.seoEntries,
        redirects: overview.redirects || prev.redirects,
        posts: overview.posts?.length ? overview.posts : prev.posts,
        staff: overview.staff?.length ? overview.staff : prev.staff,
        settings: { ...prev.settings, ...overview.settings },
        uiConfig: overview.uiConfig ?? prev.uiConfig,
        menus: overview.menus ?? prev.menus,
      }));
    } catch {
      // Admin view will still render with current state
    }
  };

  const handleSubmitTicket = (name: string, email: string, subject: string, message: string, orderRef?: string) => {
    submitPublicTicket({ name, email, subject, message, orderRef })
      .then(({ ticket }) => {
        setState((prev) => ({ ...prev, tickets: [ticket, ...prev.tickets] }));
        showToast('Support ticket received.');
      })
      .catch(() => {
        setState((prev) => ({
          ...prev,
          tickets: [
            { id: `tkt-${Date.now()}`, name, email, subject, message, orderRef, status: 'open', createdAt: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
            ...prev.tickets,
          ],
        }));
        showToast('Support ticket saved.');
      });
  };

  const handleRequestDeletion = (reason: string) => {
    if (!state.account) return;
    requestAccountDeletion(reason)
      .then(({ deletionRequest }) => {
        setState((prev) => ({
          ...prev,
          deletionRequests: [deletionRequest, ...prev.deletionRequests],
        }));
        showToast('Account deletion request submitted.');
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Could not submit deletion request.'));
  };

  const handlePurgeDemoData = () => {
    adminPurgeDemo()
      .then(() => {
        setState((prev) => ({
          ...prev,
          products: prev.products.filter((p) => !p.isDemo).map((p) => ({ ...p, reviews: p.reviews.filter((r) => !r.isDemo) })),
          orders: prev.orders.filter((o) => !o.isDemo),
        }));
        showToast('Sample records cleared.');
      })
      .catch((err) =>
        showToast(err instanceof Error ? err.message : 'Could not clear sample records.', {
          tone: 'error',
          title: 'Clear failed',
        })
      );
  };

  const cartCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);

  // Separate protected /admin route — never renders AdminCrmView until server confirms role === 'admin'
  if (route === 'admin') {
    if (authRestoring && (!adminUser || adminUser.role !== 'admin')) {
      return (
        <div className="min-h-screen bg-cream flex items-center justify-center p-6">
          <HaruLoader
            active
            delayMs={200}
            sticker="sun"
            submessage="Vishu eStore"
            message="Opening your dashboard…"
          />
          <HaruToast toast={toast} onDismiss={dismissAppToast} />
        </div>
      );
    }
    if (!adminUser || adminUser.role !== 'admin') {
      return (
        <Suspense
          fallback={
            <HaruLoader
              active
              delayMs={200}
              sticker="sun"
              submessage="Vishu eStore"
              message="Opening your dashboard…"
            />
          }
        >
          <AdminGate
            settings={state.settings}
            onAuthenticated={(user) => {
              void handleAdminAuthenticated(user);
              if (typeof window !== 'undefined' && window.location.pathname !== '/dashboard') {
                window.history.replaceState({}, '', '/dashboard');
              }
              showToast(`Welcome to Admin, ${user.name}`, { sticker: 'bear', title: 'Admin signed in' });
            }}
            onBackToStore={() => handleNavigate('home')}
          />
          <HaruToast toast={toast} onDismiss={dismissAppToast} />
        </Suspense>
      );
    }

    if (typeof window !== 'undefined' && window.location.pathname === '/admin') {
      window.history.replaceState({}, '', '/dashboard');
    }

    return (
      <Suspense
        fallback={
          <HaruLoader
            active
            delayMs={200}
            sticker="sun"
            submessage="Vishu eStore"
            message="Opening your dashboard…"
          />
        }
      >
        <AdminCrmView
          state={state}
          adminName={adminUser.name}
          adminEmail={adminUser.email}
          onLogout={async () => {
            await handleLogout();
            handleNavigate('home');
          }}
          onExitAdmin={async () => {
            try {
              const { products, settings } = await fetchPublicCatalog();
              setState((prev) => ({
                ...prev,
                products,
                settings: {
            ...prev.settings,
            ...settings,
            supportEmail: normalizeStoreEmail(settings?.supportEmail ?? prev.settings.supportEmail),
            grievanceEmail: normalizeStoreEmail(settings?.grievanceEmail ?? prev.settings.grievanceEmail),
          },
              }));
            } catch {
              // Keep current state
            }
            handleNavigate('home');
          }}
          onUpdateSettings={(updates: Partial<SiteSettings>) => {
            setState((prev) => ({ ...prev, settings: { ...prev.settings, ...updates } }));
            adminUpdateSettings(updates)
              .then(({ settings }) => {
                setState((prev) => ({ ...prev, settings: { ...prev.settings, ...settings } }));
                showToast(
                  typeof updates.showAdminFooterLink === 'boolean'
                    ? updates.showAdminFooterLink
                      ? 'Footer Admin Panel link shown.'
                      : 'Footer Admin Panel link hidden.'
                    : 'Settings saved.'
                );
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Failed to save settings', {
                  tone: 'error',
                  title: 'Save failed',
                })
              );
          }}
          onPublishSettingsAsync={async (updates) => {
            const { settings } = await adminUpdateSettings(updates as Partial<SiteSettings>);
            setState((prev) => ({
              ...prev,
              settings: {
            ...prev.settings,
            ...settings,
            supportEmail: normalizeStoreEmail(settings?.supportEmail ?? prev.settings.supportEmail),
            grievanceEmail: normalizeStoreEmail(settings?.grievanceEmail ?? prev.settings.grievanceEmail),
          },
            }));
            applyThemeToDocument(settings.theme);
            showToast('Settings saved.');
          }}
          onUpdateTheme={(updates: Partial<ThemeTokens>) => {
            const nextTheme = { ...state.settings.theme, ...updates };
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, theme: nextTheme },
            }));
            adminUpdateSettings({ theme: nextTheme }).catch((err) =>
              showToast(err instanceof Error ? err.message : 'Could not update theme', {
                tone: 'error',
                title: 'Theme save failed',
              })
            );
          }}
          onUpdateProduct={(productId, updates) => {
            const snapshot = state.products;
            setState((prev) => ({
              ...prev,
              products: prev.products.map((p) => (p.id === productId ? { ...p, ...updates } : p)),
            }));
            adminUpdateProduct(productId, updates)
              .then(({ product }) => {
                setState((prev) => ({
                  ...prev,
                  products: prev.products.map((p) => (p.id === product.id ? product : p)),
                }));
                showToast(`Updated "${product.title}".`, { sticker: 'bear', title: 'Product updated' });
              })
              .catch((err) => {
                setState((prev) => ({ ...prev, products: snapshot }));
                showToast(err instanceof Error ? err.message : 'Product update failed', {
                  tone: 'error',
                  title: 'Update failed',
                });
              });
          }}
          onSaveProductFull={async (productId, payload) => {
            if (productId) {
              const { product } = await adminUpdateProduct(productId, payload);
              setState((prev) => ({
                ...prev,
                products: prev.products.map((p) => (p.id === product.id ? product : p)),
                activityLog: [logActivity('Admin', `Updated edition: ${product.title}`), ...prev.activityLog],
              }));
              showToast(`Saved "${product.title}".`);
              return product;
            }
            const { product } = await adminCreateProduct(payload);
            setState((prev) => ({
              ...prev,
              products: [product, ...prev.products],
              activityLog: [logActivity('Admin', `Created edition: ${product.title}`), ...prev.activityLog],
            }));
            showToast(`Created "${product.title}".`);
            return product;
          }}
          onDuplicateProduct={(productId) => {
            adminDuplicateProduct(productId)
              .then(({ product }) => {
                setState((prev) => ({
                  ...prev,
                  products: [product, ...prev.products],
                  activityLog: [logActivity('Admin', `Duplicated edition: ${product.title}`), ...prev.activityLog],
                }));
                showToast(`Duplicated as "${product.title}".`);
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Duplicate failed', {
                  tone: 'error',
                  title: 'Duplicate failed',
                })
              );
          }}
          onBulkProducts={(ids, action) => {
            adminBulkProducts(ids, action)
              .then(({ affected, skipped, products }) => {
                setState((prev) => ({
                  ...prev,
                  products,
                  activityLog: [logActivity('Admin', `Bulk ${action}: ${affected} products`), ...prev.activityLog],
                }));
                if (skipped.length > 0) {
                  showToast(`Updated ${affected}. Skipped ${skipped.length} (missing PDF, cover or price).`, {
                    tone: 'warning',
                    title: 'Some items skipped',
                  });
                } else {
                  showToast(`Bulk ${action} applied to ${affected} product${affected === 1 ? '' : 's'}.`);
                }
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Bulk action failed', {
                  tone: 'error',
                  title: 'Bulk action failed',
                })
              );
          }}
          onPreviewProduct={(slug) => {
            handleNavigate('product', { productSlug: slug });
          }}
          onDeleteProduct={(productId) => {
            adminDeleteProduct(productId)
              .then(() => {
                setState((prev) => ({
                  ...prev,
                  products: prev.products.filter((p) => p.id !== productId),
                }));
                showToast('Product deleted.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onAddCoupon={async (code, discountPercent, minOrder, description, rules) => {
            try {
              const { coupon } = await adminCreateCoupon({
                code,
                discountPercent,
                minOrder,
                description,
                ...(rules || {}),
              });
              setState((prev) => ({
                ...prev,
                coupons: [
                  coupon,
                  ...prev.coupons.map((c) =>
                    coupon.isWelcome ? { ...c, isWelcome: false } : c
                  ),
                ],
              }));
              showToast(`Coupon ${coupon.code} created.`, { sticker: 'panda', title: 'Coupon created' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not create coupon', {
                tone: 'error',
                title: 'Coupon failed',
              });
              return false;
            }
          }}
          onSetWelcomeCoupon={(code, isWelcome) => {
            adminUpdateCoupon(code, { isWelcome })
              .then(({ coupon }) => {
                setState((prev) => ({
                  ...prev,
                  coupons: prev.coupons.map((c) =>
                    c.code === coupon.code
                      ? coupon
                      : isWelcome
                        ? { ...c, isWelcome: false }
                        : c
                  ),
                }));
                showToast(
                  isWelcome
                    ? `${coupon.code} is now the active Welcome Popup coupon!`
                    : `${coupon.code} removed from Welcome Popup.`,
                  { sticker: 'bear', title: 'Welcome coupon updated' }
                );
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Update failed', {
                  tone: 'error',
                  title: 'Update failed',
                })
              );
          }}
          onToggleCoupon={(code, active) => {
            adminUpdateCoupon(code, { active })
              .then(({ coupon }) => {
                setState((prev) => ({
                  ...prev,
                  coupons: prev.coupons.map((c) => (c.code === coupon.code ? coupon : c)),
                }));
                showToast(`${coupon.code} ${active ? 'enabled' : 'paused'}.`);
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Update failed', {
                  tone: 'error',
                  title: 'Update failed',
                })
              );
          }}
          onDeleteCoupon={(code) => {
            adminDeleteCoupon(code)
              .then(() => {
                setState((prev) => ({
                  ...prev,
                  coupons: prev.coupons.filter((c) => c.code !== code),
                }));
                showToast(`Coupon ${code} removed.`);
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onSyncRazorpayOrders={async () => {
            try {
              const res = await adminSyncRazorpayOrders();
              setState((prev) => ({ ...prev, orders: res.orders }));
              showToast(
                res.updated > 0
                  ? `Synced ${res.updated} order${res.updated === 1 ? '' : 's'} from Razorpay (checked ${res.checked}).`
                  : `All ${res.checked} Razorpay order${res.checked === 1 ? '' : 's'} are already up to date.`,
                { sticker: 'bear', title: 'Razorpay synced' }
              );
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not sync Razorpay orders.', {
                tone: 'error',
                title: 'Sync failed',
              });
            }
          }}
          onRefundOrder={(orderId) => {
            adminRefundOrder(orderId)
              .then(({ order }) => {
                setState((prev) => ({ ...prev, orders: prev.orders.map((o) => (o.id === order.id ? order : o)) }));
                showToast('Order refunded & links locked.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Refund failed', {
                  tone: 'error',
                  title: 'Refund failed',
                })
              );
          }}
          onResetDownloads={(orderId) => {
            adminResetOrderDownloads(orderId)
              .then(({ order }) => {
                setState((prev) => ({ ...prev, orders: prev.orders.map((o) => (o.id === order.id ? order : o)) }));
                showToast('Download counters reset.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Reset failed', {
                  tone: 'error',
                  title: 'Reset failed',
                })
              );
          }}
          onViewInvoice={(order) => setInvoiceOrder(order)}
          onApproveReview={(productId, reviewId, approved) => {
            adminUpdateReview(productId, reviewId, { approved, reported: false })
              .then(({ product }) => {
                setState((prev) => ({
                  ...prev,
                  products: prev.products.map((p) => (p.id === product.id ? product : p)),
                }));
                showToast(approved ? 'Review published.' : 'Review hidden.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Review update failed', {
                  tone: 'error',
                  title: 'Review update failed',
                })
              );
          }}
          onDeleteReview={(productId, reviewId) => {
            adminDeleteReview(productId, reviewId)
              .then(() => {
                setState((prev) => ({
                  ...prev,
                  products: prev.products.map((p) =>
                    p.id === productId ? { ...p, reviews: p.reviews.filter((r) => r.id !== reviewId) } : p
                  ),
                }));
                showToast('Review deleted.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onAddCustomer={async (input) => {
            try {
              const { customer } = await adminCreateCustomer(input);
              setState((prev) => ({ ...prev, crmCustomers: [customer, ...prev.crmCustomers] }));
              showToast(`Added ${customer.name} to CRM.`, { sticker: 'fox', title: 'Contact added' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not add contact', {
                tone: 'error',
                title: 'Could not add contact',
              });
              return false;
            }
          }}
          onUpdateCustomer={(custId, updates) => {
            adminUpdateCustomer(custId, updates)
              .then(({ customer }) => {
                setState((prev) => ({
                  ...prev,
                  crmCustomers: prev.crmCustomers.map((c) => (c.id === customer.id ? customer : c)),
                }));
                showToast('Customer updated.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Update failed', {
                  tone: 'error',
                  title: 'Update failed',
                })
              );
          }}
          onDeleteCustomer={(custId) => {
            adminDeleteCustomer(custId)
              .then(() => {
                setState((prev) => ({ ...prev, crmCustomers: prev.crmCustomers.filter((c) => c.id !== custId) }));
                showToast('Customer removed.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onDeleteLead={(leadId) => {
            adminDeleteLead(leadId)
              .then(() => {
                setState((prev) => ({ ...prev, leads: prev.leads.filter((l) => l.id !== leadId) }));
                showToast('Lead removed.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onReplyTicket={async (ticketId, reply, status, followUpDate) => {
            try {
              const { ticket } = await adminUpdateTicket(ticketId, { reply, status: status || 'replied', followUpDate });
              setState((prev) => ({
                ...prev,
                tickets: prev.tickets.map((t) => (t.id === ticket.id ? ticket : t)),
              }));
              showToast('Reply saved.', { sticker: 'dog', title: 'Reply sent' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Reply failed', {
                tone: 'error',
                title: 'Reply failed',
              });
              return false;
            }
          }}
          onUpdateTicketStatus={(ticketId, status) => {
            adminUpdateTicket(ticketId, { status })
              .then(({ ticket }) => {
                setState((prev) => ({
                  ...prev,
                  tickets: prev.tickets.map((t) => (t.id === ticket.id ? ticket : t)),
                }));
                showToast(`Ticket marked ${status}.`);
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Update failed', {
                  tone: 'error',
                  title: 'Update failed',
                })
              );
          }}
          onDeleteTicket={(ticketId) => {
            adminDeleteTicket(ticketId)
              .then(() => {
                setState((prev) => ({ ...prev, tickets: prev.tickets.filter((t) => t.id !== ticketId) }));
                showToast('Ticket deleted.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Delete failed', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onAddRedirect={async (fromPath, toPath) => {
            try {
              const { redirect } = await adminCreateRedirect(fromPath, toPath);
              setState((prev) => ({ ...prev, redirects: [redirect, ...prev.redirects] }));
              showToast('Redirect saved.', { sticker: 'butterfly', title: 'Redirect created' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Redirect failed', {
                tone: 'error',
                title: 'Redirect failed',
              });
              return false;
            }
          }}
          onRemoveRedirect={(id) => {
            adminDeleteRedirect(id)
              .then(() => {
                setState((prev) => ({ ...prev, redirects: prev.redirects.filter((r) => r.id !== id) }));
                showToast('Redirect removed.');
              })
              .catch((err) =>
                showToast(err instanceof Error ? err.message : 'Could not remove redirect', {
                  tone: 'error',
                  title: 'Delete failed',
                })
              );
          }}
          onUpdateSeo={(id, metaTitle, metaDescription, canonicalUrl) => {
            const snapshot = state.seoEntries;
            setState((prev) => ({
              ...prev,
              seoEntries: prev.seoEntries.map((s) => (s.id === id ? { ...s, metaTitle, metaDescription, canonicalUrl } : s)),
            }));
            adminUpdateSeo(id, { metaTitle, metaDescription, canonicalUrl })
              .then(() => showToast('SEO metadata saved.', { sticker: 'butterfly', title: 'SEO saved' }))
              .catch((err) => {
                setState((prev) => ({ ...prev, seoEntries: snapshot }));
                showToast(err instanceof Error ? err.message : 'Could not save SEO settings.', {
                  tone: 'error',
                  title: 'SEO save failed',
                });
              });
          }}
          onSaveUiConfig={async (payload) => {
            try {
              const { uiConfig } = await adminUpdateUiConfig(payload);
              setState((prev) => ({ ...prev, uiConfig }));
              showToast(payload.resetToDefault ? 'Storefront UI config reset to defaults.' : 'Storefront UI config saved.', {
                sticker: 'butterfly',
                title: 'UI config saved',
              });
              return uiConfig;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not save UI config.', {
                tone: 'error',
                title: 'UI config failed',
              });
              return null;
            }
          }}
          onSaveMenus={async (payload) => {
            try {
              const { menus } = await adminUpdateMenus(payload);
              setState((prev) => ({ ...prev, menus }));
              showToast(payload.resetToDefault ? 'Navigation menus reset to defaults.' : 'Navigation menus saved.', {
                sticker: 'panda',
                title: 'Menus saved',
              });
              return menus;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not save menus.', {
                tone: 'error',
                title: 'Menus save failed',
              });
              return null;
            }
          }}
          onCreatePost={async (payload) => {
            try {
              const { post } = await adminCreatePost(payload);
              setState((prev) => {
                const rest = post.featured ? prev.posts.map((p) => ({ ...p, featured: false })) : prev.posts;
                return { ...prev, posts: [post, ...rest] };
              });
              showToast(`Saved journal post "${post.title}".`, { sticker: 'bear', title: 'Post saved' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not save post.', {
                tone: 'error',
                title: 'Post save failed',
              });
              return false;
            }
          }}
          onUpdatePost={async (postId, payload) => {
            try {
              const { post } = await adminUpdatePost(postId, payload);
              setState((prev) => ({
                ...prev,
                posts: prev.posts.map((p) => {
                  if (p.id === post.id) return post;
                  return post.featured ? { ...p, featured: false } : p;
                }),
              }));
              showToast(`Updated "${post.title}".`, { sticker: 'bear', title: 'Post updated' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not update post.', {
                tone: 'error',
                title: 'Update failed',
              });
              return false;
            }
          }}
          onDeletePost={async (postId) => {
            try {
              await adminDeletePost(postId);
              setState((prev) => ({ ...prev, posts: prev.posts.filter((p) => p.id !== postId) }));
              showToast('Post moved to Trash.', { sticker: 'panda', title: 'Post moved to Trash' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not delete post.', {
                tone: 'error',
                title: 'Delete failed',
              });
              return false;
            }
          }}
          onRestorePost={async (postId) => {
            try {
              const { post } = await adminRestorePost(postId);
              setState((prev) => ({
                ...prev,
                posts: [post, ...prev.posts.filter((p) => p.id !== post.id)],
              }));
              showToast(`Restored "${post.title}".`, { sticker: 'butterfly', title: 'Post restored' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not restore post.', {
                tone: 'error',
                title: 'Restore failed',
              });
              return false;
            }
          }}
          onPreviewArticle={(slug) => {
            handleNavigate('article', { postSlug: slug });
          }}
          onRestoreTrashItem={async (type, id) => {
            try {
              await adminRestoreTrashItem(type, id);
              const overview = await fetchAdminOverview();
              setState((prev) => ({
                ...prev,
                products: overview.products,
                coupons: overview.coupons,
                crmCustomers: overview.crmCustomers,
                leads: overview.leads,
                tickets: overview.tickets,
                redirects: overview.redirects || prev.redirects,
                posts: overview.posts?.length ? overview.posts : prev.posts,
              }));
              showToast('Record restored from Trash.', { sticker: 'butterfly', title: 'Restored' });
              return true;
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Could not restore record.', {
                tone: 'error',
                title: 'Restore failed',
              });
              return false;
            }
          }}
          onPurgeDemoData={handlePurgeDemoData}
          onResetDemoData={() => {
            setState(resetAppState());
            showToast('Local UI seed restored.');
          }}
        />
        <InvoiceModal order={invoiceOrder} settings={state.settings} onClose={() => setInvoiceOrder(null)} />
        <HaruToast toast={toast} onDismiss={dismissAppToast} />
      </Suspense>
    );
  }

  const publishedPosts = state.posts.filter((p) => p.published !== false);
  const activePost = publishedPosts.find((p) => p.slug === activePostSlug) || publishedPosts[0] || state.posts[0];
  const infoRoutes: RouteView[] = [
    'about', 'contact', 'faq', 'terms', 'privacy', 'refund', 'digital-delivery',
    'licence', 'cookies', 'disclaimer', 'copyright', 'grievance', 'childrens-privacy', 'not-found',
  ];

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <Header
        settings={state.settings}
        menus={state.menus}
        route={route}
        cartCount={cartCount}
        wishlistCount={state.wishlist.length}
        onNavigate={handleNavigate}
        onOpenCart={() => setCartOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        onDismissAnnouncement={() =>
          setState((prev) => ({ ...prev, settings: { ...prev.settings, announcementEnabled: false } }))
        }
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomeView state={state} loading={catalogLoading} onNavigate={handleNavigate} onAddToCart={handleAddToCart} onOpenCart={() => setCartOpen(true)} onToggleWishlist={handleToggleWishlist} />
        )}
        {route === 'kids-learning' && (
          <KidsLearningView state={state} onNavigate={handleNavigate} onAddToCart={handleAddToCart} onOpenCart={() => setCartOpen(true)} onToggleWishlist={handleToggleWishlist} />
        )}
        {route === 'shop' && (
          <ShopView state={state} activeCategory={activeCategory} onNavigate={handleNavigate} onAddToCart={handleAddToCart} onOpenCart={() => setCartOpen(true)} onToggleWishlist={handleToggleWishlist} />
        )}
        {route === 'product' && (
          <ProductDetailView
            state={state}
            productSlug={activeProductSlug}
            onNavigate={handleNavigate}
            onAddToCart={handleAddToCart}
            onOpenCart={() => setCartOpen(true)}
            onToggleWishlist={handleToggleWishlist}
            onAddReview={handleAddReview}
            onReportReview={handleReportReview}
          />
        )}
        {route === 'freebies' && (
          <FreebiesView state={state} onUnlockFreebie={handleUnlockFreebie} onDownloadFreebie={handleDownloadFreebie} />
        )}
        {route === 'journal' && (
          <JournalView posts={publishedPosts} onOpenPost={(slug) => handleNavigate('article', { postSlug: slug })} />
        )}
        {route === 'article' && activePost && (
          <ArticleView
            post={activePost}
            allPosts={publishedPosts}
            products={state.products}
            onBack={() => handleNavigate('journal')}
            onOpenPost={(slug) => handleNavigate('article', { postSlug: slug })}
            onNavigate={handleNavigate}
          />
        )}
        {route === 'checkout' && (
          <CheckoutView
            state={state}
            onOrderPaid={handleOrderPaid}
            onPaymentFailed={() => handleNavigate('order-failed')}
            onBackToShop={() => handleNavigate('shop', { category: 'all' })}
            onGoAccount={() => handleNavigate('account')}
          />
        )}
        {route === 'order-failed' && (
          <OrderFailedView onRetry={() => handleNavigate('checkout')} onBackShop={() => handleNavigate('shop', { category: 'all' })} />
        )}
        {route === 'order-success' && lastOrder && (
          <OrderSuccessView order={lastOrder} onDownload={handleDownloadGrant} onViewInvoice={(o) => setInvoiceOrder(o)} onGoAccount={() => handleNavigate('account')} />
        )}
        {route === 'account' && (
          <AccountView
            state={state}
            onLogin={handleCustomerLogin}
            onLogout={handleLogout}
            onUpdateProfile={(updates) => {
              setState((prev) => ({ ...prev, account: prev.account ? { ...prev.account, ...updates } : null }));
              updateAccountProfile(updates).catch(() => {});
            }}
            onDownload={handleDownloadGrant}
            onViewInvoice={(o) => setInvoiceOrder(o)}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(slug) => handleNavigate('product', { productSlug: slug })}
            onAddToCart={handleAddToCart}
            onSubmitTicket={handleSubmitTicket}
            onRequestDeletion={handleRequestDeletion}
            onNavigate={handleNavigate}
          />
        )}
        {infoRoutes.includes(route) && (
          <InfoViews state={state} view={route} onNavigate={handleNavigate} onSubmitTicket={handleSubmitTicket} />
        )}
      </main>

      <Footer settings={state.settings} menus={state.menus} onNavigate={handleNavigate} onSubscribe={handleSubscribe} />

      <AmbientPaperBuddies routeKey={route} />

      <CartDrawer
        open={cartOpen}
        loading={catalogLoading}
        state={state}
        onClose={() => setCartOpen(false)}
        onRemoveItem={handleRemoveCart}
        onProceedCheckout={() => { setCartOpen(false); handleNavigate('checkout'); }}
      />

      <InvoiceModal order={invoiceOrder} settings={state.settings} onClose={() => setInvoiceOrder(null)} />

      <SearchModal
        open={searchOpen}
        query={searchQuery}
        products={state.products}
        posts={state.posts}
        cartProductIds={state.cart.map((c) => c.productId)}
        onQueryChange={setSearchQuery}
        onClose={() => setSearchOpen(false)}
        onNavigate={handleNavigate}
        onAddToCart={handleAddToCart}
      />

      <HaruLoader
        active={catalogLoading && state.products.length === 0}
        delayMs={200}
        sticker="sun"
        minimal
      />

      <WelcomeCouponModal disabled={route === 'checkout' || route === 'account'} />

      <CustomCursor
        settings={state.settings.cursorSettings}
        route={route}
        themeAccent={state.settings.theme?.primary}
      />

      <HaruToast toast={toast} onDismiss={dismissAppToast} />
    </div>
  );
}
