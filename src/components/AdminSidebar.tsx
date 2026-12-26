import { FocusEvent, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Globe,
  Headphones,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  MessageSquareWarning,
  Package,
  Pin,
  PinOff,
  Settings,
  Shield,
  ShoppingCart,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  Users,
  X,
} from 'lucide-react';

export type AdminSidebarTab =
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
  | 'seo'
  | 'staff'
  | 'trash'
  | 'blueprint';

interface SidebarItem {
  key: string;
  id: AdminSidebarTab;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  accent?: 'rose';
  scrollTo?: string;
}

interface SidebarGroup {
  heading: string;
  items: SidebarItem[];
}

interface AdminSidebarProps {
  brandName: string;
  koreanName: string;
  adminName: string;
  adminEmail: string;
  activeTab: AdminSidebarTab;
  activeCoupons: boolean;
  pageTitle: string;
  pendingReviewsCount: number;
  openTicketsCount: number;
  emailLogsCount: number;
  showLaravelFiles: boolean;
  onSelect: (tab: AdminSidebarTab, scrollTo?: string) => void;
  onExitAdmin: () => void;
  onLogout?: () => void;
}

const PIN_STORAGE_KEY = 'haru_admin_sidebar_pinned';
const COLLAPSE_DELAY_MS = 180;

export function AdminSidebar({
  brandName,
  koreanName,
  adminName,
  adminEmail,
  activeTab,
  activeCoupons,
  pageTitle,
  pendingReviewsCount,
  openTicketsCount,
  emailLogsCount,
  showLaravelFiles,
  onSelect,
  onExitAdmin,
  onLogout,
}: AdminSidebarProps) {
  const [pinned, setPinned] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PIN_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const collapseTimerRef = useRef<number | null>(null);

  const expanded = pinned || hovered || focused;
  const adminInitial = adminName.slice(0, 1).toUpperCase() || 'H';

  const groups: SidebarGroup[] = [
    {
      heading: 'Main',
      items: [
        { key: 'analytics', id: 'dashboard', label: 'Analytics', icon: LayoutDashboard },
        { key: 'products', id: 'products', label: 'Products', icon: Package },
        { key: 'coupons', id: 'products', label: 'Coupons', icon: Ticket, scrollTo: 'admin-coupons-section' },
        { key: 'blog', id: 'blog', label: 'Blog Posts', icon: BookOpen },
      ],
    },
    {
      heading: 'Sales',
      items: [
        { key: 'orders', id: 'orders', label: 'Orders & Refunds', icon: ShoppingCart },
        { key: 'reviews', id: 'reviews', label: 'Reviews', icon: MessageSquareWarning, badge: pendingReviewsCount },
        { key: 'crm', id: 'crm', label: 'Customers CRM', icon: Users },
        { key: 'support', id: 'support', label: 'Leads & Tickets', icon: Headphones, badge: openTicketsCount },
      ],
    },
    {
      heading: 'System',
      items: [
        { key: 'ui-menus', id: 'ui-menus', label: 'UI & Menus', icon: LayoutTemplate },
        { key: 'emails', id: 'emails', label: 'Email Log', icon: Mail, badge: emailLogsCount },
        { key: 'seo', id: 'seo', label: 'SEO & Redirects', icon: Globe },
        { key: 'staff', id: 'staff', label: 'Staff & Deletions', icon: Shield },
        { key: 'trash', id: 'trash', label: 'Trash & Restore', icon: Trash2 },
        { key: 'branding', id: 'branding', label: 'Settings & Theme', icon: Settings },
      ],
    },
    {
      heading: 'Tools',
      items: [
        { key: 'suggestions', id: 'suggestions', label: 'Product Suggestions', icon: Sparkles, accent: 'rose' },
        { key: 'assistant', id: 'assistant', label: 'AI Assistant', icon: Sparkles, accent: 'rose' },
        ...(showLaravelFiles
          ? [{ key: 'blueprint', id: 'blueprint' as AdminSidebarTab, label: 'Laravel Files', icon: Code2, accent: 'rose' as const }]
          : []),
      ],
    },
  ];

  const clearCollapseTimer = () => {
    if (collapseTimerRef.current !== null) {
      window.clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearCollapseTimer();
    setHovered(true);
  };

  const handleMouseLeave = () => {
    clearCollapseTimer();
    collapseTimerRef.current = window.setTimeout(() => {
      setHovered(false);
    }, COLLAPSE_DELAY_MS);
  };

  const handleFocusCapture = () => {
    clearCollapseTimer();
    setFocused(true);
  };

  const handleBlurCapture = (e: FocusEvent<HTMLElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (nextTarget && e.currentTarget.contains(nextTarget)) return;
    clearCollapseTimer();
    collapseTimerRef.current = window.setTimeout(() => {
      setFocused(false);
    }, COLLAPSE_DELAY_MS);
  };

  const togglePin = () => {
    setPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelect = (tab: AdminSidebarTab, scrollTo?: string) => {
    onSelect(tab, scrollTo);
    setMobileOpen(false);
  };

  useEffect(() => {
    return () => clearCollapseTimer();
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const isActive = (item: SidebarItem) => {
    if (item.key === 'coupons') return activeTab === 'products' && activeCoupons;
    if (item.key === 'products') return activeTab === 'products' && !activeCoupons;
    return activeTab === item.id;
  };

  const renderBrandHeader = (isExpanded: boolean, showPin: boolean, onClose?: () => void) => (
    <div
      className={`shrink-0 flex items-center pt-5 pb-4 border-b border-cream/10 ${
        isExpanded ? 'justify-between px-4' : 'justify-center px-2'
      }`}
    >
      <button
        type="button"
        onClick={() => handleSelect('dashboard')}
        aria-label={`${brandName} Analytics Home`}
        className={`inline-flex items-center gap-2.5 min-w-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
          isExpanded ? '' : 'justify-center'
        }`}
      >
        {isExpanded ? (
          <span className="flex flex-col items-start min-w-0">
            <img
              src="/assets/brand/haru-logo-light.png"
              alt={`${brandName} ${koreanName}`}
              className="h-12 w-auto max-w-[172px] object-contain select-none"
            />
            <span className="pl-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-sidebar-text/60">
              Admin Studio
            </span>
          </span>
        ) : (
          <img
            src="/assets/brand/haru-icon.png"
            alt={brandName}
            className="w-11 h-11 rounded-2xl object-cover shadow-sm ring-1 ring-cream/20 shrink-0 select-none"
          />
        )}
      </button>

      {showPin && isExpanded && (
        <button
          type="button"
          onClick={togglePin}
          aria-pressed={pinned}
          aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar open'}
          className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
            pinned ? 'bg-cream text-ink' : 'text-cream/65 hover:text-cream hover:bg-white/10'
          }`}
        >
          {pinned ? (
            <Pin className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
          ) : (
            <PinOff className="w-4 h-4" strokeWidth={1.9} aria-hidden="true" />
          )}
        </button>
      )}

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close admin menu"
          className="w-9 h-9 rounded-full text-cream/80 hover:text-cream hover:bg-white/10 inline-flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const renderGroupedNav = (isExpanded: boolean) => (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 py-4 space-y-5 [scrollbar-width:thin] [scrollbar-color:rgba(250,245,241,0.22)_transparent]">
      {groups.map((group, groupIdx) => (
        <div key={group.heading} role="group" aria-label={group.heading} className="space-y-1">
          {isExpanded ? (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream/45 whitespace-nowrap">
              {group.heading}
            </div>
          ) : (
            groupIdx > 0 && <div className="w-8 h-px bg-cream/15 mx-auto mb-2.5" aria-hidden="true" />
          )}

          {group.items.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            const showBadge = typeof item.badge === 'number' && (item.key === 'emails' || item.badge > 0);
            const srLabel = showBadge ? `${item.label} (${item.badge})` : item.label;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.id, item.scrollTo)}
                aria-label={srLabel}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center rounded-full transition-colors duration-150 motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
                  isExpanded ? 'w-full gap-3 px-3.5 py-2.5 justify-start' : 'w-12 h-12 mx-auto justify-center'
                } ${
                  active
                    ? 'bg-cream text-ink shadow-sm'
                    : item.accent === 'rose'
                    ? 'text-rose hover:text-cream hover:bg-white/10'
                    : 'text-cream/75 hover:text-cream hover:bg-white/10'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.85} aria-hidden="true" />
                {isExpanded ? (
                  <>
                    <span className="flex-1 text-left text-[13px] font-medium whitespace-nowrap">
                      {item.label}
                    </span>
                    {showBadge && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold leading-none whitespace-nowrap ${
                          active ? 'bg-ink text-cream' : 'bg-cream/15 text-cream'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                ) : (
                  showBadge && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-2 right-2 w-2 h-2 rounded-full ${
                        active ? 'bg-terracotta' : 'bg-rose'
                      }`}
                    />
                  )
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );

  const renderProfileFooter = (isExpanded: boolean) => (
    <div className="shrink-0 border-t border-cream/10 p-3 space-y-2">
      <div className={`flex items-center ${isExpanded ? 'gap-3 px-2 py-1.5' : 'justify-center py-1'}`}>
        <span
          className="w-10 h-10 rounded-full bg-blush text-ink font-semibold text-sm inline-flex items-center justify-center border-2 border-cream/25 shrink-0"
          aria-hidden="true"
        >
          {adminInitial}
        </span>
        {isExpanded && (
          <div className="min-w-0">
            <div className="text-xs font-semibold text-cream truncate">{adminName}</div>
            <div className="text-[11px] text-cream/60 truncate">{adminEmail}</div>
          </div>
        )}
      </div>

      <div className={`flex ${isExpanded ? 'gap-2' : 'flex-col items-center gap-1.5'}`}>
        <button
          type="button"
          onClick={onExitAdmin}
          aria-label="Back to Store"
          className={`inline-flex items-center justify-center gap-2 rounded-full bg-white/10 text-cream/85 hover:text-cream hover:bg-white/15 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
            isExpanded ? 'flex-1 px-3 py-2 text-xs font-medium whitespace-nowrap' : 'w-10 h-10'
          }`}
        >
          <Store className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
          {isExpanded && <span>Store</span>}
        </button>

        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            className={`inline-flex items-center justify-center gap-2 rounded-full bg-terracotta/90 text-white hover:bg-terracotta transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream ${
              isExpanded ? 'flex-1 px-3 py-2 text-xs font-medium whitespace-nowrap' : 'w-10 h-10'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            {isExpanded && <span>Log out</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop expand-on-hover / keyboard focus / pinnable sidebar */}
      <div
        className={`hidden lg:block shrink-0 sticky top-5 self-start h-[calc(100vh-2.5rem)] z-40 transition-[width] duration-[250ms] ease-out motion-reduce:transition-none ${
          pinned ? 'w-[260px]' : 'w-[90px]'
        }`}
      >
        <aside
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onFocusCapture={handleFocusCapture}
          onBlurCapture={handleBlurCapture}
          aria-label="Admin sidebar"
          className={`absolute left-0 top-0 h-full rounded-[28px] bg-sidebar text-sidebar-text flex flex-col overflow-hidden transition-[width,box-shadow] duration-[250ms] ease-out motion-reduce:transition-none ${
            expanded ? 'w-[260px]' : 'w-[90px]'
          } ${
            expanded && !pinned
              ? 'shadow-[0_24px_60px_-14px_rgba(61,48,40,0.55)] ring-1 ring-sidebar-text/15'
              : 'shadow-[0_18px_40px_-14px_rgba(61,48,40,0.4)]'
          }`}
        >
          {renderBrandHeader(expanded, true)}
          <nav aria-label="Admin navigation" className="flex-1 min-h-0 flex flex-col">
            {renderGroupedNav(expanded)}
          </nav>
          {renderProfileFooter(expanded)}
        </aside>
      </div>

      {/* Mobile / tablet header bar */}
      <div className="lg:hidden sticky top-2 z-30 flex items-center justify-between gap-3 bg-card/95 backdrop-blur-sm rounded-full border border-line px-3 py-2 mb-3 shadow-[var(--shadow-soft)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            aria-label={`${brandName} Analytics Home`}
            className="w-9 h-9 rounded-xl overflow-hidden inline-flex items-center justify-center shrink-0 cursor-pointer ring-1 ring-line shadow-sm"
          >
            <img src="/assets/brand/haru-icon.png" alt={brandName} className="w-full h-full object-cover select-none" />
          </button>
          <span className="font-display font-semibold text-sm text-ink truncate">{pageTitle}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExitAdmin}
            aria-label="Back to Store"
            className="px-3 py-1.5 rounded-full bg-cream border border-line text-[11px] font-medium text-ink cursor-pointer"
          >
            Store
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open admin menu"
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-drawer"
            className="w-9 h-9 rounded-full bg-ink text-cream inline-flex items-center justify-center cursor-pointer"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile / touch slide-in drawer */}
      <div
        className={`lg:hidden fixed inset-0 z-50 transition-opacity duration-200 motion-reduce:transition-none ${
          mobileOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <div
          className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
        <aside
          id="admin-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
          className={`absolute inset-y-0 left-0 w-[280px] max-w-[85vw] bg-sidebar text-sidebar-text flex flex-col rounded-r-[28px] shadow-2xl overflow-hidden transition-transform duration-[250ms] ease-out motion-reduce:transition-none ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderBrandHeader(true, false, () => setMobileOpen(false))}
          <nav aria-label="Mobile admin navigation" className="flex-1 min-h-0 flex flex-col">
            {renderGroupedNav(true)}
          </nav>
          {renderProfileFooter(true)}
        </aside>
      </div>
    </>
  );
}
