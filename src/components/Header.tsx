import { useState } from 'react';
import { Heart, Menu, Search, ShoppingCart, User, X } from 'lucide-react';
import { NavigationMenusConfig, NavMenuItem, RouteView, SiteSettings } from '../types';
import { DEFAULT_NAVIGATION_MENUS } from '../data/uiDefaults';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  settings: SiteSettings;
  menus?: NavigationMenusConfig;
  route: RouteView;
  cartCount: number;
  wishlistCount: number;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string; postSlug?: string }) => void;
  onOpenCart: () => void;
  onOpenSearch: () => void;
  onDismissAnnouncement: () => void;
}

export function Header({
  settings,
  menus,
  route,
  cartCount,
  wishlistCount,
  onNavigate,
  onOpenCart,
  onOpenSearch,
  onDismissAnnouncement,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavMenuItem[] = (menus?.header?.length ? menus.header : DEFAULT_NAVIGATION_MENUS.header).filter(
    (item) => item.enabled !== false
  );

  const handleNavItem = (item: NavMenuItem) => {
    setMobileOpen(false);
    if (item.externalUrl && /^https?:\/\//i.test(item.externalUrl)) {
      window.open(item.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    onNavigate(item.view, {
      ...(item.category ? { category: item.category } : {}),
      ...(item.productSlug ? { productSlug: item.productSlug } : {}),
      ...(item.postSlug ? { postSlug: item.postSlug } : {}),
    });
  };

  const handleNav = (view: RouteView, category?: string) => {
    onNavigate(view, category ? { category } : undefined);
    setMobileOpen(false);
  };

  return (
    <div className="sticky top-0 z-40">
      {settings.announcementEnabled && (
        <div className="bg-blush/95 text-ink border-b border-line px-4 py-1.5 text-xs flex items-center justify-center relative">
          <p className="text-center truncate pr-6">
            {settings.announcementText && !settings.announcementText.toLowerCase().includes('demo') && !settings.announcementText.toLowerCase().includes('noindex')
              ? settings.announcementText
              : '2027 calendars, planners & kids’ learning printables are live · Instant PDF delivery'}
          </p>
          <button
            type="button"
            onClick={onDismissAnnouncement}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-muted hover:text-ink transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="bg-cream/95 backdrop-blur-md border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <a
            href="/"
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                e.preventDefault();
                handleNav('home');
              }
            }}
            className="flex items-center focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terracotta rounded-xl cursor-pointer shrink-0"
            aria-label={`${settings.brandName} Home`}
          >
            <BrandLogo settings={settings} heightClass="h-10 sm:h-12" />
          </a>

          {/* Primary Menu (single-line clean typography, real crawlable <a> links) */}
          <nav className="hidden xl:flex items-center gap-5 text-[13px] font-medium text-muted" aria-label="Primary">
            {navItems.map((item) => {
              const isActive =
                (item.view === route && !item.category) ||
                (item.view === 'shop' && route === 'shop' && item.category === 'all');
              const href = item.view === 'home' ? '/' : item.productSlug ? `/product/${item.productSlug}` : item.postSlug ? `/journal/${item.postSlug}` : `/${item.view}`;
              return (
                <a
                  key={item.id || item.label}
                  href={href}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      handleNavItem(item);
                    }
                  }}
                  className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer border-b ${
                    isActive
                      ? 'text-ink border-terracotta'
                      : 'border-transparent hover:text-ink hover:border-sage'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Utility + Primary Bag Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search store"
              className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('account')}
              aria-label="Wishlist and Account"
              className="relative w-9 h-9 rounded-full hidden sm:flex items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4" />
              {wishlistCount > 0 && (
                <span className="absolute top-1 right-1 text-[9px] font-semibold bg-rose text-white rounded-full w-3.5 h-3.5 flex items-center justify-center tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNav('account')}
              aria-label="Account"
              className="hidden sm:flex w-9 h-9 rounded-full items-center justify-center text-muted hover:text-ink hover:bg-blush/50 transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[38px] rounded-full bg-terracotta text-white text-xs sm:text-sm font-medium hover:bg-terracotta-dark transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="tabular-nums">({cartCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-ink hover:bg-blush/60 transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Menu Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-line bg-card px-4 py-3 space-y-1 shadow-[var(--shadow-soft)]">
            <div className="grid grid-cols-2 gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id || item.label}
                  type="button"
                  onClick={() => handleNavItem(item)}
                  className="text-left px-3 py-2.5 rounded-xl text-sm font-medium text-ink hover:bg-cream transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNav('contact')}
                className="text-left px-3 py-2.5 rounded-xl text-sm text-muted hover:bg-cream transition-colors cursor-pointer"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => handleNav('account')}
                className="text-left px-3 py-2.5 rounded-xl text-sm text-muted hover:bg-cream transition-colors cursor-pointer"
              >
                Account & Wishlist
              </button>
            </div>
          </div>
        )}
      </header>
    </div>
  );
}
