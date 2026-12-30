import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Send, Sparkles, X } from 'lucide-react';
import { AppState } from '../types';
import { VishuSunMascot } from './Skeletons';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  time: string;
}

interface AdminStoreChatBubbleProps {
  state: AppState;
}

const QUICK_PROMPTS = [
  'Sales summary',
  'Top products',
  'SEO health',
  'Active coupons',
  'Open tickets',
  'Journal posts',
];

function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatRevenueINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

/** Renders **bold** spans safely as React nodes (never uses dangerouslySetInnerHTML). */
function renderRichText(text: string): ReactNode {
  const lines = text.split('\n');
  return lines.map((line, li) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={li} className="block">
        {parts.map((part, pi) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pi} className="font-semibold text-text">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={pi}>{part}</span>;
        })}
      </span>
    );
  });
}

/**
 * Floating Vishu brand-logo chat assistant inside Admin Dashboard.
 * Answers strictly from real store data (products, sales, orders, coupons, tickets, SEO, journal) — never invents stats.
 */
export function AdminStoreChatBubble({ state }: AdminStoreChatBubbleProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: "Hi! I'm **Vishu**, your cute store buddy.\nAsk me anything about your **sales**, **products**, **SEO health**, **coupons**, **journal**, or **support tickets** — I only read your real live store data!",
      time: nowTime(),
    },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    }
  }, [open, messages, thinking]);

  const stats = useMemo(() => {
    const published = state.products.filter((p) => p.active && p.publishStatus === 'published');
    const paidOrders = state.orders.filter((o) => o.status === 'paid' && Number(o.total) > 0);
    const freeOrders = state.orders.filter((o) => Number(o.total) === 0);
    const revenue = paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const freebies = published.filter((p) => p.isFree);
    const activeCoupons = state.coupons.filter((c) => c.active);
    const openTickets = state.tickets.filter((t) => t.status === 'open');
    const missingAlt = published.filter((p) => !(p.imageAlt || '').trim());
    const missingMetaDesc = published.filter((p) => !(p.metaDescription || '').trim());
    const missingGallery = published.filter((p) => !p.galleryUrls || p.galleryUrls.length === 0);
    const pendingReviews = state.products.reduce(
      (sum, p) => sum + (p.reviews || []).filter((r) => !r.approved).length,
      0
    );
    const livePosts = state.posts.filter((p) => p.published !== false);
    const draftPosts = state.posts.length - livePosts.length;
    return {
      published,
      paidOrders,
      freeOrders,
      revenue,
      freebies,
      activeCoupons,
      openTickets,
      missingAlt,
      missingMetaDesc,
      missingGallery,
      pendingReviews,
      livePosts,
      draftPosts,
    };
  }, [state]);

  const answerQuestion = (raw: string): string => {
    const q = raw.toLowerCase();

    if (/^(hi|hello|hey|yo|namaste|good morning|good evening)/.test(q.trim())) {
      return `Hey there! Here's a quick peek at your store right now:\n• **${stats.published.length}** live products\n• **${stats.paidOrders.length}** paid orders (**${formatRevenueINR(stats.revenue)}**)\n• **${stats.openTickets.length}** open support ticket${stats.openTickets.length === 1 ? '' : 's'}\nWhat would you like to check next?`;
    }

    if (/sale|revenue|earning|income|order|money|paid/.test(q)) {
      const avgOrder =
        stats.paidOrders.length > 0 ? Math.round(stats.revenue / stats.paidOrders.length) : 0;
      const lines = [
        `**Sales Snapshot**`,
        `• Paid orders: **${stats.paidOrders.length}**`,
        `• Real revenue: **${formatRevenueINR(stats.revenue)}**`,
        stats.paidOrders.length > 0
          ? `• Avg order value: **${formatRevenueINR(avgOrder)}**`
          : `• Tip: share your freebies or **WELCOME50** coupon to spark the first paid order!`,
        `• Total order records: **${state.orders.length}** (${stats.freeOrders.length} free)`,
      ];
      if (stats.paidOrders.length > 0) {
        lines.push(
          `Latest: ${stats.paidOrders
            .slice(0, 3)
            .map((o) => `${o.orderNumber} (${formatRevenueINR(Number(o.total || 0))})`)
            .join(', ')}`
        );
      }
      return lines.join('\n');
    }

    if (/top|best|product|catalog|freebie|free|item/.test(q)) {
      const best = stats.published
        .slice(0, 5)
        .map(
          (p) =>
            `• ${p.title} — **${p.isFree ? 'Free' : formatRevenueINR(Number(p.salePrice ?? p.price ?? 0))}**`
        )
        .join('\n');
      return `**Catalog Overview**\nYou have **${stats.published.length}** published product${stats.published.length === 1 ? '' : 's'} (**${stats.freebies.length}** freebie${stats.freebies.length === 1 ? '' : 's'}).\n${best || 'No published products yet.'}`;
    }

    if (/seo|meta|alt|google|rank|search/.test(q)) {
      const total = Math.max(1, stats.published.length);
      const readyCount = stats.published.filter(
        (p) => (p.imageAlt || '').trim() && (p.metaDescription || '').trim()
      ).length;
      const pct = Math.round((readyCount / total) * 100);
      return `**SEO Health Check (${pct}% ready)**\n• Published products: **${stats.published.length}**\n• Missing cover alt text: **${stats.missingAlt.length}**\n• Missing meta description: **${stats.missingMetaDesc.length}**\n• Missing gallery previews: **${stats.missingGallery.length}**\nAuto schemas active: Product, BreadcrumbList, OfferShippingDetails (₹0) & MerchantReturnPolicy.`;
    }

    if (/coupon|discount|offer|code|welcome/.test(q)) {
      if (stats.activeCoupons.length === 0) {
        return '**Coupons**\nNo active coupons right now. Head to Products → Coupons to launch a promo!';
      }
      return `**Active Coupons (${stats.activeCoupons.length})**\n${stats.activeCoupons
        .map((c) => `• **${c.code}** — ${c.discountPercent}% off (min ${formatRevenueINR(Number(c.minOrder || 0))})`)
        .join('\n')}`;
    }

    if (/ticket|support|lead|customer|crm|message|review/.test(q)) {
      return `**Support & CRM Pulse**\n• Open tickets: **${stats.openTickets.length}**\n• Total customers: **${state.crmCustomers.length}**\n• Pending review approvals: **${stats.pendingReviews}**`;
    }

    if (/blog|journal|post|article/.test(q)) {
      const latest = stats.livePosts.slice(0, 3).map((p) => `• ${p.title}`).join('\n');
      return `**Journal Posts**\n• Published: **${stats.livePosts.length}** · Drafts: **${stats.draftPosts}**\n${latest || 'Write your first article with AI Journal Writer!'}`;
    }

    return "I keep things honest and only answer using your real **Vishu eStore** data.\nTry tapping one of the quick buttons below — **Sales summary**, **Top products**, **SEO health**, **Active coupons**, **Open tickets**, or **Journal posts**!";
  };

  const sendPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean || thinking) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      time: nowTime(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    const delay = 520 + Math.floor(Math.random() * 280);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const reply = answerQuestion(clean);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          time: nowTime(),
        },
      ]);
      setThinking(false);
    }, delay);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <div className="fixed right-4 bottom-4 sm:right-6 sm:bottom-6 z-[95] flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label="Vishu eStore Assistant"
          className="vishu-chat-pop mb-3 w-[calc(100vw-2rem)] sm:w-[368px] h-[min(540px,calc(100vh-7.5rem))] rounded-[28px] bg-surface border border-border-token shadow-[0_24px_60px_rgba(45,35,60,0.22)] flex flex-col overflow-hidden"
        >
          {/* Cute Header */}
          <div className="shrink-0 px-4 py-3.5 bg-gradient-to-r from-soft-1 via-soft-4 to-soft-2 border-b border-border-token flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-full bg-surface border border-border-token shadow-xs flex items-center justify-center shrink-0">
                <VishuSunMascot size={28} />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#3DA35D] border-2 border-surface"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-text flex items-center gap-1.5 truncate">
                  <span>Vishu Assistant</span>
                  <Sparkles className="w-3 h-3 text-primary shrink-0" aria-hidden="true" />
                </div>
                <div className="text-[10px] text-muted truncate">
                  {thinking ? 'Checking live store data…' : 'Online · Live products & sales'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="w-8 h-8 rounded-full bg-surface/70 border border-border-token/60 inline-flex items-center justify-center text-muted hover:bg-surface hover:text-text cursor-pointer transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-4 space-y-3 bg-background/70">
            {messages.map((m) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex flex-col items-end gap-0.5">
                  <div className="max-w-[82%] rounded-[20px] rounded-br-md px-3.5 py-2.5 text-xs leading-relaxed bg-primary text-primary-text shadow-xs">
                    {m.text}
                  </div>
                  <span className="text-[9px] text-muted pr-1">{m.time}</span>
                </div>
              ) : (
                <div key={m.id} className="flex items-end gap-2">
                  <div className="w-7 h-7 rounded-full bg-surface border border-border-token flex items-center justify-center shrink-0 shadow-xs mb-3.5">
                    <VishuSunMascot size={20} />
                  </div>
                  <div className="flex flex-col items-start gap-0.5 max-w-[82%]">
                    <div className="rounded-[20px] rounded-bl-md px-3.5 py-2.5 text-xs leading-relaxed bg-surface border border-border-token text-text shadow-xs space-y-0.5">
                      {renderRichText(m.text)}
                    </div>
                    <span className="text-[9px] text-muted pl-1">{m.time}</span>
                  </div>
                </div>
              )
            )}

            {/* Cute Animated Thinking AI Sticker */}
            {thinking && (
              <div className="flex items-end gap-2" role="status" aria-live="polite">
                <div className="w-9 h-9 rounded-full bg-soft-1 border border-primary/30 flex items-center justify-center shrink-0 shadow-xs relative">
                  <div className="vishu-sticker-wiggle">
                    <VishuSunMascot size={26} />
                  </div>
                  <Sparkles
                    className="w-3 h-3 text-primary absolute -top-1 -right-1"
                    aria-hidden="true"
                  />
                </div>
                <div className="rounded-[20px] rounded-bl-md px-3.5 py-2.5 bg-surface border border-border-token shadow-xs inline-flex items-center gap-2">
                  <span className="text-[11px] font-medium text-muted">Thinking</span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="vishu-typing-dot w-1.5 h-1.5 rounded-full bg-primary" style={{ animationDelay: '0ms' }} />
                    <span className="vishu-typing-dot w-1.5 h-1.5 rounded-full bg-primary" style={{ animationDelay: '160ms' }} />
                    <span className="vishu-typing-dot w-1.5 h-1.5 rounded-full bg-primary" style={{ animationDelay: '320ms' }} />
                  </span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Quick prompt pills — shrink-0 prevents vertical squishing! */}
          <div className="shrink-0 px-3 py-2.5 border-t border-border-token/60 bg-surface flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                disabled={thinking}
                onClick={() => sendPrompt(qp)}
                className="shrink-0 inline-flex items-center justify-center px-3 py-1.5 rounded-full bg-background border border-border-token text-[11px] leading-none font-medium text-text hover:bg-soft-1 hover:border-primary whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="shrink-0 p-3 pt-2 border-t border-border-token/50 bg-surface flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about sales, products, SEO…"
              className="flex-1 min-w-0 rounded-full bg-background border border-border-token px-4 py-2 text-xs text-text placeholder:text-muted/80 focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-primary text-primary-text inline-flex items-center justify-center shrink-0 hover:bg-terracotta-dark transition-transform active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Cute Floating Vishu Sun Brand Logo Bubble */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close Vishu Assistant' : 'Open Vishu Assistant'}
        className={`relative w-14 h-14 rounded-full bg-surface border-2 border-primary/45 shadow-[0_14px_34px_rgba(45,35,60,0.22)] flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer ${
          !open ? 'vishu-bubble-float' : ''
        }`}
      >
        {open ? (
          <X className="w-5 h-5 text-primary" />
        ) : (
          <VishuSunMascot size={36} />
        )}
        {!open && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-primary text-primary-text border-2 border-surface inline-flex items-center justify-center shadow-xs"
          >
            <Sparkles className="w-2.5 h-2.5" />
          </span>
        )}
      </button>
    </div>
  );
}
