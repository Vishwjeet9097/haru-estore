import { FormEvent, useState } from 'react';
import { Check, Copy, Loader2, Sparkles } from 'lucide-react';
import { SkeletonFrame, SkeletonText } from './Skeletons';
import { Product, SupportTicket } from '../types';
import {
  AiProductCopyResult,
  AiSeoPackResult,
  AiStoreInsightsResult,
  AiSupportReplyResult,
  AiTask,
  generateAdminAi,
} from '../utils/api';
import { showAppToast } from '../utils/toast';

interface AdminAiAssistantPanelProps {
  products: Product[];
  tickets: SupportTicket[];
  onApplyProductCopy: (productId: string, updates: Partial<Product>) => void;
  onApplyTicketReply: (ticketId: string, reply: string, status: SupportTicket['status']) => void;
}

const TASKS: Array<{ id: AiTask; label: string; desc: string }> = [
  { id: 'product_copy', label: 'Product Copy & FAQs', desc: 'Draft subtitle, description, included bullets, tags & FAQs.' },
  { id: 'seo_pack', label: 'SEO Metadata Pack', desc: 'Generate meta title, description, slug & search keywords.' },
  { id: 'support_reply', label: 'Support Reply Draft', desc: 'Compose a warm, policy-safe reply to a customer ticket.' },
  { id: 'store_insights', label: 'Store Growth Insights', desc: 'Review anonymised live metrics for 3 practical next steps.' },
];

export function AdminAiAssistantPanel({
  products,
  tickets,
  onApplyProductCopy,
  onApplyTicketReply,
}: AdminAiAssistantPanelProps) {
  const [task, setTask] = useState<AiTask>('product_copy');
  const [productId, setProductId] = useState<string>(products[0]?.id || '');
  const [ticketId, setTicketId] = useState<string>(tickets[0]?.id || '');
  const [brief, setBrief] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<
    AiProductCopyResult | AiSeoPackResult | AiSupportReplyResult | AiStoreInsightsResult | null
  >(null);
  const [resultTask, setResultTask] = useState<AiTask | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    showAppToast('Copied AI draft to clipboard.', { sticker: 'dog', title: 'Copied' });
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await generateAdminAi({
        task,
        productId: task === 'product_copy' || task === 'seo_pack' ? productId : undefined,
        ticketId: task === 'support_reply' ? ticketId : undefined,
        brief: brief.trim() || undefined,
      });
      setResult(res.result);
      setResultTask(res.task);
      showAppToast('AI draft generated cleanly!', { sticker: 'butterfly', title: 'AI ready' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not generate suggestion.';
      setError(msg);
      showAppToast(msg, { tone: 'error', title: 'AI generation failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl bg-blush/50 border border-line p-5 space-y-2">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles className="w-4 h-4 text-terracotta" />
            <span>Haru Editorial Assistant</span>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            Available strictly inside Admin Studio. Calls run through the server with zero buyer personal details sent for analytics insights.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="rounded-2xl bg-card border border-line p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
            {TASKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTask(item.id);
                  setError(null);
                }}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  task === item.id ? 'bg-blush/60 border-terracotta text-ink' : 'bg-cream border-line text-muted hover:text-ink'
                }`}
              >
                <div className="text-xs font-semibold">{item.label}</div>
                <div className="text-[11px] text-muted">{item.desc}</div>
              </button>
            ))}
          </div>

          {(task === 'product_copy' || task === 'seo_pack') && (
            <label className="block space-y-1 text-xs">
              <span className="text-muted">Target product (optional if writing from brief)</span>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink"
              >
                <option value="">Use brief only</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.category})
                  </option>
                ))}
              </select>
            </label>
          )}

          {task === 'support_reply' && (
            <label className="block space-y-1 text-xs">
              <span className="text-muted">Select ticket (or paste message below)</span>
              <select
                value={ticketId}
                onChange={(e) => setTicketId(e.target.value)}
                className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink"
              >
                <option value="">Use custom message below</option>
                {tickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.subject} — {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1 text-xs">
            <span className="text-muted">
              {task === 'store_insights' ? 'Optional question' : 'Optional brief / tone note'}
            </span>
            <textarea
              rows={3}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder={
                task === 'store_insights'
                  ? 'e.g. Which category should we bundle for back-to-school?'
                  : 'e.g. Emphasise gentle printing at home on A4 paper for parents in India.'
              }
              className="w-full rounded-xl bg-cream border border-line px-3 py-2 text-xs text-ink"
            />
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark disabled:opacity-60 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{loading ? 'Generating…' : 'Generate Suggestion'}</span>
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-4">
        {error && (
          <div className="rounded-2xl bg-[#FFF6F2] border border-terracotta/40 p-5 space-y-1.5">
            <div className="text-sm font-semibold text-terracotta">Assistant unavailable</div>
            <p className="text-xs text-ink/80 leading-relaxed">{error}</p>
          </div>
        )}

        {loading && (
          <SkeletonFrame label="Generating AI suggestion" className="rounded-2xl bg-card border border-line p-6 space-y-4">
            <SkeletonText lines={5} />
          </SkeletonFrame>
        )}

        {!result && !error && !loading && (
          <div className="rounded-2xl bg-card border border-dashed border-line p-10 text-center space-y-2">
            <Sparkles className="w-6 h-6 text-rose mx-auto" />
            <p className="text-sm font-medium text-ink">Choose a tool and click Generate</p>
            <p className="text-xs text-muted max-w-sm mx-auto">
              Suggestions appear here ready to copy or apply directly to your catalog and support tickets.
            </p>
          </div>
        )}

        {result && resultTask === 'product_copy' && (() => {
          const r = result as AiProductCopyResult;
          return (
            <div className="rounded-2xl bg-card border border-line p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <h3 className="font-display text-lg font-semibold text-ink">Drafted Product Copy</h3>
                {productId && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyProductCopy(productId, {
                        subtitle: r.subtitle,
                        description: r.description,
                        whatsIncluded: r.whatsIncluded,
                        tags: r.tags,
                        productFaqs: r.faqs,
                      })
                    }
                    className="px-4 py-1.5 rounded-full bg-olive text-white text-xs font-medium cursor-pointer"
                  >
                    Apply to Product
                  </button>
                )}
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-muted block mb-0.5">Subtitle</span>
                  <p className="text-sm font-medium text-ink">{r.subtitle}</p>
                </div>
                <div>
                  <span className="text-muted block mb-0.5">Description</span>
                  <p className="text-sm text-ink/90 leading-relaxed">{r.description}</p>
                </div>
                <div>
                  <span className="text-muted block mb-1">What&apos;s Included</span>
                  <ul className="list-disc pl-4 space-y-0.5 text-ink/90">
                    {r.whatsIncluded.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </div>
                <div>
                  <span className="text-muted block mb-1">Tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {r.tags.map((t) => <span key={t} className="rounded-full bg-cream border border-line px-2.5 py-0.5">{t}</span>)}
                  </div>
                </div>
                <div>
                  <span className="text-muted block mb-1">FAQs</span>
                  <div className="space-y-2">
                    {r.faqs.map((f) => (
                      <div key={f.q} className="rounded-xl bg-cream p-3 border border-line">
                        <div className="font-semibold text-ink">{f.q}</div>
                        <div className="text-muted mt-0.5">{f.a}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {result && resultTask === 'seo_pack' && (() => {
          const r = result as AiSeoPackResult;
          const packText = `Title: ${r.metaTitle}\nSlug: /product/${r.suggestedSlug}\nDescription: ${r.metaDescription}\nKeywords: ${r.keywords.join(', ')}`;
          return (
            <div className="rounded-2xl bg-card border border-line p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="font-display text-lg font-semibold text-ink">SEO Metadata Pack</h3>
                <button
                  type="button"
                  onClick={() => handleCopy('seo', packText)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-cream border border-line text-xs cursor-pointer"
                >
                  {copiedKey === 'seo' ? <Check className="w-3.5 h-3.5 text-olive" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'seo' ? 'Copied' : 'Copy all'}</span>
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div><span className="text-muted block">Meta Title</span><p className="text-sm font-semibold text-ink">{r.metaTitle}</p></div>
                <div><span className="text-muted block">Suggested Slug</span><p className="text-terracotta">/product/{r.suggestedSlug}</p></div>
                <div><span className="text-muted block">Meta Description</span><p className="text-sm text-ink/90">{r.metaDescription}</p></div>
                <div>
                  <span className="text-muted block mb-1">Search Keywords</span>
                  <div className="flex flex-wrap gap-1.5">
                    {r.keywords.map((kw) => <span key={kw} className="rounded-full bg-cream border border-line px-2.5 py-0.5">{kw}</span>)}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {result && resultTask === 'support_reply' && (() => {
          const r = result as AiSupportReplyResult;
          return (
            <div className="rounded-2xl bg-card border border-line p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <h3 className="font-display text-lg font-semibold text-ink">Drafted Support Reply</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy('reply', r.reply)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-cream border border-line text-xs cursor-pointer"
                  >
                    {copiedKey === 'reply' ? <Check className="w-3.5 h-3.5 text-olive" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'reply' ? 'Copied' : 'Copy'}</span>
                  </button>
                  {ticketId && (
                    <button
                      type="button"
                      onClick={() => onApplyTicketReply(ticketId, r.reply, r.suggestedStatus)}
                      className="px-4 py-1.5 rounded-full bg-olive text-white text-xs font-medium cursor-pointer"
                    >
                      Save as Ticket Reply
                    </button>
                  )}
                </div>
              </div>
              <p className="text-sm text-ink/90 leading-relaxed whitespace-pre-line">{r.reply}</p>
              <div className="text-xs text-muted">Suggested status: <strong className="capitalize text-ink">{r.suggestedStatus}</strong></div>
            </div>
          );
        })()}

        {result && resultTask === 'store_insights' && (() => {
          const r = result as AiStoreInsightsResult;
          return (
            <div className="rounded-2xl bg-card border border-line p-6 space-y-4">
              <div className="border-b border-line pb-3">
                <h3 className="font-display text-lg font-semibold text-ink">Store Health &amp; Next Steps</h3>
                <p className="text-sm text-muted mt-1">{r.headline}</p>
              </div>
              <div className="space-y-3">
                {r.recommendations.map((rec) => (
                  <div key={rec.title} className="rounded-xl bg-cream border border-line p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{rec.title}</span>
                      <span className={`text-[11px] font-medium ${rec.priority === 'High' ? 'text-terracotta' : rec.priority === 'Medium' ? 'text-olive' : 'text-muted'}`}>
                        {rec.priority} priority
                      </span>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">{rec.action}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
