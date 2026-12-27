import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Copy,
  HelpCircle,
  Mail,
  MapPin,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { AppState, RouteView } from '../types';
import { BrandLogo } from './BrandLogo';
import { CuteSticker, WashiTapeStrip } from './CuteStickers';
import { ButtonSpinner } from './Skeletons';

interface InfoViewsProps {
  state: AppState;
  view: RouteView;
  onNavigate: (view: RouteView) => void;
  onSubmitTicket: (name: string, email: string, subject: string, message: string, orderRef?: string) => void;
}

const LEGAL_DOCS: Record<string, { title: string; sections: Array<[string, string]> }> = {
  terms: {
    title: 'Terms and Conditions',
    sections: [
      ['Acceptance of Terms', 'By accessing or purchasing from Vishu eStore (vishuestore.com), you agree to be bound by these Terms and Conditions, our Privacy Policy, Shipping Policy, and Cancellation and Refunds Policy.'],
      ['Eligibility', 'Buyers and registered account holders must be 18 years or older. Parents or legal guardians may purchase family-friendly printable resources for supervised use by children.'],
      ['Products & Pricing', 'All products sold on Vishu eStore are digital downloadable files (PDF / printable stationery). Prices are displayed in Indian Rupees (INR) and are authoritative at checkout. Applicable taxes (such as GST when an invoice is requested) are shown transparently before payment.'],
      ['Payments', 'All online payments are processed securely via Razorpay using UPI, Credit/Debit Cards, Netbanking, or Wallets. We do not store your card details or UPI PIN on our servers.'],
      ['Licence & Restrictions', 'Purchases grant a personal, non-exclusive, non-transferable licence for home printing or personal tablet use. Reselling, redistributing, or sharing source files publicly is strictly prohibited.'],
      ['Governing Law', 'These terms are governed by the laws of India. Any disputes are subject to the jurisdiction of competent courts in India.'],
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    sections: [
      ['Information We Collect', 'We collect your name, email address, phone number (optional), billing details (optional GSTIN/company/state for tax invoices), and order history necessary to deliver your purchased digital files and provide support.'],
      ['How We Use Your Information', 'Your data is used strictly to fulfil orders, send download links and order receipts, provide customer support, send optional welcome offers you explicitly claim, and comply with legal/tax obligations. We never sell or rent your personal data.'],
      ['Payment Security', 'Payments are handled securely by Razorpay (PCI-DSS compliant). Sensitive payment credentials such as card numbers, CVV, or banking passwords are never stored on Vishu eStore servers.'],
      ['Data Storage & File Protection', 'Purchased digital files are stored outside the public web root and served only through expiring signed download links tied to verified paid orders.'],
      ['Your Rights & Deletion', 'You may request access, correction, or deletion of your account and personal data at any time from your Account page or by emailing support. Essential order/invoice records may be retained as required under Indian tax law.'],
      ['Contact for Privacy', 'For privacy questions or data requests, email support@vishuestore.com.'],
    ],
  },
  refund: {
    title: 'Cancellation and Refunds Policy',
    sections: [
      ['Nature of Digital Products', 'Vishu eStore sells instant-access digital downloadable products (PDF planners, 2027 calendars, workbooks, and e-books). Because digital files are delivered immediately upon successful payment, orders generally cannot be cancelled once download links have been issued or accessed.'],
      ['Order Cancellation', 'Before payment is completed, you may abandon or cancel checkout at any time with zero charge. If an online payment is debited but fails to verify, any captured amount will be automatically reconciled or refunded.'],
      ['Eligible Refund Cases', 'You are eligible for a full refund or replacement within 7 days of purchase if: (1) you were charged more than once (duplicate payment), (2) a purchased file is corrupted or materially unusable and our team cannot supply a working copy, or (3) your order has not been downloaded at all and you request cancellation within 24 hours.'],
      ['Refund Processing Timeline', 'Approved refunds are initiated within 2 business days back to the original payment method via Razorpay. Depending on your bank or card issuer, funds typically reflect in 5–7 business days.'],
      ['How to Request a Refund', 'Email support@vishuestore.com with your order number (e.g. VISHU-YYYYMMDD-XXXX), registered email address, and the reason for your request.'],
    ],
  },
  'digital-delivery': {
    title: 'Shipping Policy (Digital Delivery)',
    sections: [
      ['100% Digital Products — No Physical Shipping', 'Vishu eStore sells only digital downloadable files (PDFs, printables, calendars, planners, and e-books). No physical items are shipped by courier, and shipping charges are always ₹0.'],
      ['Delivery Timeline', 'Immediately after successful payment confirmation via Razorpay (typically within seconds), your signed download links appear on the order confirmation screen, inside your Account → Downloads page, and in your order confirmation email.'],
      ['Download Access & Validity', 'Each paid order provides secure signed download links valid for 30 days with up to 5 downloads per file.'],
      ['Delivery Issues & Link Extensions', 'If you do not receive your order email within 10 minutes (check your spam/promotions folder first) or need a fresh download link after changing devices, contact support@vishuestore.com with your order number and we will restore access promptly.'],
    ],
  },
  licence: {
    title: 'Licence and Usage Policy',
    sections: [
      ['Personal Use', 'Print at home or annotate on your personal tablet. No sharing, reselling, or uploading source PDFs/PNGs.'],
      ['Family & Classroom Print', 'Up to 30 printed copies inside one household or single school classroom.'],
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    sections: [
      ['Essential Only', 'We use essential session/local storage for your cart, wishlist, and account login—zero third-party advertising trackers.'],
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    sections: [
      ['Educational & Stationery Content', 'Kids’ learning sheets and planners are supportive creative resources and do not replace formal educational, medical, or psychological advice.'],
    ],
  },
  copyright: {
    title: 'Copyright Complaints',
    sections: [
      ['Original Artwork Notice', 'All Vishu eStore designs and layouts are protected copyright works. To report suspected infringement, email support@vishuestore.com with URLs and ownership details.'],
    ],
  },
  grievance: {
    title: 'Grievance Contact (India)',
    sections: [
      ['Grievance Officer', 'Vishu eStore · support@vishuestore.com · Response acknowledgement within 48 hours and resolution target within 15 days.'],
    ],
  },
  'childrens-privacy': {
    title: 'Children’s Privacy Statement',
    sections: [
      ['Zero Child Accounts & Tracking', 'Vishu eStore never creates accounts for children under 18, never collects personal details from minors, and runs no behavioural profiling on visitors.'],
    ],
  },
};

export function InfoViews({ state, view, onNavigate, onSubmitTicket }: InfoViewsProps) {
  const [openFaq, setOpenFaq] = useState<string>(state.faqs[0]?.id || '');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactOrder, setContactOrder] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [ticketSent, setTicketSent] = useState(false);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopySupport = () => {
    const mail = state.settings.supportEmail || 'support@vishuestore.com';
    navigator.clipboard?.writeText(mail).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const handleContact = (e: FormEvent) => {
    e.preventDefault();
    if (submittingTicket || !contactName.trim() || !contactEmail.trim() || !contactMsg.trim()) return;
    setSubmittingTicket(true);
    onSubmitTicket(contactName.trim(), contactEmail.trim(), contactSubject.trim() || 'General enquiry', contactMsg.trim(), contactOrder.trim() || undefined);
    setTicketSent(true);
    setContactName('');
    setContactEmail('');
    setContactSubject('');
    setContactOrder('');
    setContactMsg('');
    setSubmittingTicket(false);
  };

  if (view === 'about') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-12 space-y-10 animate-fade-soft">
        <div className="text-center space-y-4">
          <BrandLogo settings={state.settings} mode="stacked" heightClass="h-28 mx-auto" />
          <p className="font-script text-3xl text-rose">{state.settings.tagline}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">
            About {state.settings.brandName} ({state.settings.koreanName})
          </h1>
          <p className="text-base text-muted leading-relaxed max-w-2xl mx-auto">
            In Korean, 하루 (haru) means a single day. We design warm, pastel digital stationery—2027 calendars, planners, e-books, and bilingual kids’ learning books—tailored for Indian homes.
          </p>
        </div>
      </div>
    );
  }

  if (view === 'contact') {
    const supportEmail = state.settings.supportEmail || 'support@vishuestore.com';
    const grievanceEmail = state.settings.grievanceEmail || supportEmail;
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-16 space-y-10 animate-fade-soft">
        {/* Hero header */}
        <div className="relative text-center max-w-2xl mx-auto space-y-3">
          <div className="hidden sm:block absolute -left-8 top-0 pointer-events-none select-none banner-sticker-float" style={{ ['--sticker-rot' as string]: '-10deg' }}>
            <CuteSticker kind="bunny" size={48} />
          </div>
          <div className="hidden sm:block absolute -right-6 bottom-0 pointer-events-none select-none banner-sticker-float" style={{ ['--sticker-rot' as string]: '10deg', animationDelay: '0.6s' }}>
            <CuteSticker kind="sparkle" size={38} />
          </div>

          <p className="font-script text-3xl sm:text-4xl text-primary leading-none">say hello</p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-text leading-tight">
            We&apos;d love to hear from you
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Questions about a 2027 calendar, instant PDF downloads, refunds, or a custom request? Drop us a note and our team will reply warmly within 1 business day.
          </p>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left column: Contact info cards */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-[24px] bg-surface border border-border-token p-5 sm:p-6 space-y-4 shadow-[var(--shadow-soft)] relative overflow-hidden">
              <WashiTapeStrip pattern="striped" tone="soft-1" className="w-24 absolute -top-2 right-6 rotate-[3deg]" />

              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-soft-1 flex items-center justify-center text-primary shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">Support &amp; Grievance</div>
                  <a href={`mailto:${supportEmail}`} className="block text-sm font-semibold text-text hover:text-primary break-all">
                    {supportEmail}
                  </a>
                  {grievanceEmail !== supportEmail && (
                    <a href={`mailto:${grievanceEmail}`} className="block text-xs text-muted hover:text-primary break-all">
                      Grievance: {grievanceEmail}
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCopySupport}
                    className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-background border border-border-token text-[11px] font-medium text-text hover:border-primary cursor-pointer"
                  >
                    {copiedEmail ? <Check className="w-3 h-3 text-olive" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedEmail ? 'Copied!' : 'Copy email'}</span>
                  </button>
                </div>
              </div>

              <div className="border-t border-border-token/70 pt-4 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-soft-3 flex items-center justify-center text-text shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">Operating Hours</div>
                  <div className="text-sm font-medium text-text">Mon – Sat · 10:00 AM – 6:00 PM IST</div>
                  <div className="text-xs text-muted">Replies typically within 1 business day</div>
                </div>
              </div>

              <div className="border-t border-border-token/70 pt-4 flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-soft-2 flex items-center justify-center text-text shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">Studio</div>
                  <div className="text-sm font-medium text-text">{state.settings.brandName} eStore</div>
                  <div className="text-xs text-muted">{state.settings.studioCity || 'India'} · 100% Digital Downloads</div>
                </div>
              </div>
            </div>

            {/* Quick help links */}
            <div className="rounded-[24px] bg-soft-1/55 border border-border-token p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-text">
                <HelpCircle className="w-4 h-4 text-primary" />
                <span>Looking for quick answers?</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {([
                  ['faq', 'FAQs'],
                  ['digital-delivery', 'Download Help'],
                  ['refund', 'Refund Policy'],
                  ['privacy', 'Privacy Policy'],
                ] as Array<[RouteView, string]>).map(([target, label]) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() => onNavigate(target)}
                    className="inline-flex items-center justify-between px-3.5 py-2 rounded-xl bg-surface border border-border-token text-xs font-medium text-text hover:border-primary hover:text-primary transition-colors cursor-pointer"
                  >
                    <span>{label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Cute form card */}
          <div className="lg:col-span-7 relative">
            {ticketSent ? (
              <div className="rounded-[28px] bg-surface border border-border-token p-8 sm:p-12 text-center space-y-4 shadow-[var(--shadow-soft)] relative overflow-hidden">
                <WashiTapeStrip pattern="dotted" tone="soft-3" className="w-28 mx-auto -mt-3 mb-2" />
                <div className="flex justify-center">
                  <CuteSticker kind="bear" size={72} />
                </div>
                <p className="font-script text-3xl text-primary leading-none">thank you!</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-text">
                  Your message is on its way
                </h2>
                <p className="text-sm text-muted max-w-md mx-auto leading-relaxed">
                  We&apos;ve logged your note and notified our team at <strong>{supportEmail}</strong>. You&apos;ll hear back soon!
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setTicketSent(false)}
                    className="px-6 py-2.5 rounded-full bg-background border border-border-token text-sm font-medium text-text hover:border-primary cursor-pointer"
                  >
                    Send another message
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop')}
                    className="px-6 py-2.5 rounded-full bg-primary text-primary-text text-sm font-semibold hover:bg-terracotta-dark cursor-pointer"
                  >
                    Browse products
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleContact}
                className="rounded-[28px] bg-surface border border-border-token p-6 sm:p-8 space-y-5 shadow-[var(--shadow-soft)] relative"
              >
                <WashiTapeStrip pattern="dotted" tone="soft-3" className="w-24 absolute -top-2 left-8 -rotate-[2deg]" />
                <div className="hidden sm:block absolute -top-4 -right-4 pointer-events-none select-none">
                  <CuteSticker kind="flower" size={40} />
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-1 text-primary text-[11px] font-semibold">
                    <Sparkles className="w-3 h-3" />
                    <span>Write to us</span>
                  </div>
                  <h2 className="font-display text-2xl font-semibold text-text">Send a message</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs font-medium text-muted">
                    <span>Your name *</span>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Ananya Sharma"
                      className="w-full rounded-xl bg-background border border-border-token px-4 py-3 text-sm text-text focus:outline-none focus:border-primary transition-colors"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-muted">
                    <span>Email address *</span>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl bg-background border border-border-token px-4 py-3 text-sm text-text focus:outline-none focus:border-primary transition-colors"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="space-y-1.5 text-xs font-medium text-muted">
                    <span>Subject *</span>
                    <input
                      type="text"
                      required
                      value={contactSubject}
                      onChange={(e) => setContactSubject(e.target.value)}
                      placeholder="Download help, refund, custom order…"
                      className="w-full rounded-xl bg-background border border-border-token px-4 py-3 text-sm text-text focus:outline-none focus:border-primary transition-colors"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-medium text-muted">
                    <span>Order number (optional)</span>
                    <input
                      type="text"
                      value={contactOrder}
                      onChange={(e) => setContactOrder(e.target.value)}
                      placeholder="VISHU-20261227-XXXX"
                      className="w-full rounded-xl bg-background border border-border-token px-4 py-3 text-sm text-text focus:outline-none focus:border-primary transition-colors"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs font-medium text-muted">
                  <span>Message *</span>
                  <textarea
                    rows={5}
                    required
                    value={contactMsg}
                    onChange={(e) => setContactMsg(e.target.value)}
                    placeholder="Tell us how we can make your day a little lovelier…"
                    className="w-full rounded-xl bg-background border border-border-token px-4 py-3 text-sm text-text focus:outline-none focus:border-primary transition-colors"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-muted">
                    Your note is sent securely to our support team.
                  </p>
                  <button
                    type="submit"
                    disabled={submittingTicket}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-primary text-primary-text text-sm font-semibold shadow-[0_10px_24px_rgba(61,48,40,0.16)] hover:bg-terracotta-dark hover:-translate-y-0.5 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {submittingTicket ? <ButtonSpinner className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                    <span>{submittingTicket ? 'Sending…' : 'Send message'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'faq') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink">Frequently Asked Questions</h1>
        <div className="divide-y divide-line rounded-[24px] bg-card border border-line overflow-hidden shadow-[var(--shadow-soft)]">
          {state.faqs.map((item) => {
            const isOpen = openFaq === item.id;
            return (
              <div key={item.id}>
                <button type="button" onClick={() => setOpenFaq(isOpen ? '' : item.id)} className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 hover:bg-cream/60 cursor-pointer">
                  <div>
                    <div className="text-xs text-muted">{item.category}</div>
                    <div className="font-display text-lg font-medium text-ink">{item.question}</div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <div className="px-6 pb-5 text-sm text-muted leading-relaxed">{item.answer}</div>}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (LEGAL_DOCS[view]) {
    const doc = LEGAL_DOCS[view];
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 space-y-8 animate-fade-soft">
        <div className="rounded-2xl bg-blush/55 border border-line px-4 py-3 text-xs text-ink flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-terracotta shrink-0" />
          <span><strong>Editable Draft — Marked for Owner Legal Review.</strong> Edit in Laravel Admin Pages before publishing live.</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-ink border-b border-line pb-4">{doc.title}</h1>
        <div className="space-y-6">
          {doc.sections.map(([heading, body]) => (
            <section key={heading} className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-ink">{heading}</h2>
              <p className="text-sm sm:text-[15px] text-muted leading-relaxed">{body}</p>
            </section>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5 animate-fade-soft">
      <BrandLogo settings={state.settings} mode="icon" heightClass="h-20 mx-auto" />
      <p className="font-script text-3xl text-rose">oh, a wandering page</p>
      <h1 className="font-display text-4xl font-semibold text-ink">Page not found (404)</h1>
      <button type="button" onClick={() => onNavigate('home')} className="px-6 py-3 rounded-full bg-terracotta text-white text-sm font-medium cursor-pointer">Back to Home</button>
    </div>
  );
}
