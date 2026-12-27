import { FormEvent, useState } from 'react';
import { Lock } from 'lucide-react';
import { NavigationMenusConfig, NavMenuItem, RouteView, SiteSettings } from '../types';
import { DEFAULT_NAVIGATION_MENUS } from '../data/uiDefaults';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  settings: SiteSettings;
  menus?: NavigationMenusConfig;
  onNavigate: (view: RouteView, extra?: { category?: string; productSlug?: string; postSlug?: string }) => void;
  onSubscribe: (name: string, email: string, consent18: boolean) => void;
}

export function Footer({ settings, menus, onNavigate, onSubscribe }: FooterProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const shopLinks: NavMenuItem[] = (menus?.footerShop?.length ? menus.footerShop : DEFAULT_NAVIGATION_MENUS.footerShop).filter(
    (item) => item.enabled !== false
  );
  const helpfulLinks: NavMenuItem[] = (
    menus?.footerHelpful?.length ? menus.footerHelpful : DEFAULT_NAVIGATION_MENUS.footerHelpful
  ).filter((item) => item.enabled !== false);

  const openMenuItem = (item: NavMenuItem) => {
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !consent) return;
    onSubscribe(name.trim() || 'Reader', email.trim(), consent);
    setSubmitted(true);
    setName('');
    setEmail('');
    setConsent(false);
  };

  const legalLinks: Array<{ label: string; view: RouteView }> = [
    { label: 'Terms and Conditions', view: 'terms' },
    { label: 'Privacy Policy', view: 'privacy' },
    { label: 'Shipping Policy', view: 'digital-delivery' },
    { label: 'Cancellation and Refunds', view: 'refund' },
    { label: 'Contact Us', view: 'contact' },
    { label: 'Licence & Usage', view: 'licence' },
    { label: 'Cookies', view: 'cookies' },
    { label: 'Disclaimer', view: 'disclaimer' },
    { label: 'Copyright', view: 'copyright' },
    { label: 'Grievance', view: 'grievance' },
    { label: 'Children’s Privacy', view: 'childrens-privacy' },
  ];

  return (
    <footer className="bg-[#F4ECE6] border-t border-line mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <button type="button" onClick={() => onNavigate('home')} className="cursor-pointer">
              <BrandLogo settings={settings} mode="horizontal" heightClass="h-12" />
            </button>
            <p className="font-script text-2xl text-rose leading-tight">{settings.tagline}</p>
            <p className="text-sm text-muted leading-relaxed max-w-xs">
              Original 2027 calendars, planners, e-books & parent-guided kids’ learning printables crafted for India. Buyers and account holders are 18+.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-ink">Shop</h3>
            <ul className="space-y-2 text-sm text-muted">
              {shopLinks.map((item) => {
                const href = item.view === 'home' ? '/' : item.productSlug ? `/product/${item.productSlug}` : item.postSlug ? `/journal/${item.postSlug}` : `/${item.view}`;
                return (
                  <li key={item.id || item.label}>
                    <a
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          openMenuItem(item);
                        }
                      }}
                      className="hover:text-terracotta cursor-pointer"
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="text-sm font-semibold text-ink">Helpful</h3>
            <ul className="space-y-2 text-sm text-muted">
              {helpfulLinks.map((item) => {
                const href = item.view === 'home' ? '/' : item.productSlug ? `/product/${item.productSlug}` : item.postSlug ? `/journal/${item.postSlug}` : `/${item.view}`;
                return (
                  <li key={item.id || item.label}>
                    <a
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          openMenuItem(item);
                        }
                      }}
                      className="hover:text-terracotta cursor-pointer"
                    >
                      {item.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink">Slow mail letters (18+)</h3>
            <p className="text-sm text-muted leading-relaxed">
              Occasional notes when a new seasonal printable or learning pack arrives.
            </p>
            {submitted ? (
              <div className="rounded-2xl bg-card border border-line px-4 py-3 text-sm text-olive">
                Thank you for subscribing to Haru letters.
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-2.5">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="First name (optional)"
                  className="w-full rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-terracotta"
                />
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 min-w-0 rounded-full bg-card border border-line px-4 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-terracotta"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors shrink-0 cursor-pointer"
                  >
                    Join
                  </button>
                </div>
                <label className="flex items-start gap-2 text-xs text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 accent-terracotta"
                  />
                  <span>I am 18 or older and consent to receive Haru email updates.</span>
                </label>
              </form>
            )}
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-line flex flex-col gap-4 text-xs text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {legalLinks.map((link, idx) => (
              <span key={link.view} className="inline-flex items-center gap-3">
                <a
                  href={link.view === 'home' ? '/' : `/${link.view}`}
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      onNavigate(link.view);
                    }
                  }}
                  className="hover:text-ink cursor-pointer"
                >
                  {link.label}
                </a>
                {idx < legalLinks.length - 1 && <span aria-hidden="true">·</span>}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>
              © {new Date().getFullYear()} {settings.businessLegalName} · {settings.supportEmail}
            </p>
            {settings.showAdminFooterLink !== false && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card/80 px-3.5 py-1.5 text-[11px] font-medium text-muted hover:text-terracotta hover:border-terracotta/40 transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Admin Panel</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
