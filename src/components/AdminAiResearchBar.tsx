import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  AiResearchJob,
  ManualCompetitorInput,
  PdfAiSuggestionsResponse,
  adminAdvanceAiJob,
  adminCancelAiJob,
  adminGetAiJob,
  adminRetryAiJob,
  adminStartPdfSuggestJob,
} from '../utils/api';
import { CuteSticker } from './CuteStickers';
import { showAppToast } from '../utils/toast';

const JOB_STORAGE_KEY = 'vishu_active_pdf_job_v1';

interface AdminAiResearchBarProps {
  pdfFilename?: string;
  productId?: string;
  onJobCompleted: (data: PdfAiSuggestionsResponse, rawResult: Record<string, any>) => void;
}

export function AdminAiResearchBar({
  pdfFilename,
  productId,
  onJobCompleted,
}: AdminAiResearchBarProps) {
  const [openOptions, setOpenOptions] = useState(false);
  const [country, setCountry] = useState('WORLDWIDE');
  const [language, setLanguage] = useState('en');
  const [manualRows, setManualRows] = useState<ManualCompetitorInput[]>([]);
  const [job, setJob] = useState<AiResearchJob | null>(null);
  const [starting, setStarting] = useState(false);
  const advancingRef = useRef(false);

  // Resume active job after leaving page / refreshing
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(JOB_STORAGE_KEY) : null;
    if (!saved) return;
    adminGetAiJob(saved)
      .then(({ job: fetched }) => {
        if (fetched.type !== 'pdf_suggest') return;
        if (fetched.status === 'queued' || fetched.status === 'running' || fetched.status === 'failed') {
          setJob(fetched);
        } else if (fetched.status === 'completed' && fetched.result) {
          window.localStorage.removeItem(JOB_STORAGE_KEY);
        }
      })
      .catch(() => {
        window.localStorage.removeItem(JOB_STORAGE_KEY);
      });
  }, []);

  // Client-driven step runner (no server cron required)
  useEffect(() => {
    if (!job || (job.status !== 'queued' && job.status !== 'running')) return;
    const timer = window.setTimeout(async () => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      try {
        const { job: updated } = await adminAdvanceAiJob(job.jobUuid);
        setJob(updated);
        if (updated.status === 'completed' && updated.result) {
          window.localStorage.removeItem(JOB_STORAGE_KEY);
          const r = updated.result;
          onJobCompleted(
            {
              source: r.source === 'gemini' ? 'gemini' : 'demo_pdf_text',
              model: r.model || 'gemini-2.5-flash',
              notice: r.notice || 'AI suggestions ready — review each field below.',
              extracted: {
                pageCount: r.extracted?.pageCount || 1,
                textLength: r.extracted?.textLength || 0,
                sizeLabel: r.extracted?.sizeLabel || 'PDF',
              },
              suggestions: r.suggestions || {},
            },
            r
          );
          showAppToast('AI Suggest complete — review each field & evidence.', {
            sticker: 'butterfly',
            title: 'AI Suggest ready',
          });
        } else if (updated.status === 'failed') {
          showAppToast(updated.errorMessage || 'Step failed. Click Retry to resume.', {
            tone: 'error',
            title: 'AI Suggest paused',
          });
        }
      } catch (err) {
        showAppToast(err instanceof Error ? err.message : 'Could not advance AI job.', {
          tone: 'error',
          title: 'Runner error',
        });
      } finally {
        advancingRef.current = false;
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [job, onJobCompleted]);

  const handleStart = async () => {
    if (!pdfFilename && !productId) {
      showAppToast('Upload a PDF file in Section 1 first so AI Suggest can read its pages and text.', {
        tone: 'warning',
        title: 'PDF required',
      });
      return;
    }
    setStarting(true);
    try {
      const cleanManuals = manualRows.filter((r) => Number(r.price) > 0);
      const { job: created } = await adminStartPdfSuggestJob({
        pdfFilename,
        productId,
        country,
        language,
        manualCompetitors: cleanManuals,
      });
      window.localStorage.setItem(JOB_STORAGE_KEY, created.jobUuid);
      setJob(created);
      setOpenOptions(false);
      showAppToast('AI Suggest started — safe to leave this page while it runs.', {
        sticker: 'panda',
        title: 'Job queued',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not start AI Suggest job.', {
        tone: 'error',
        title: 'Start failed',
      });
    } finally {
      setStarting(false);
    }
  };

  const addManualRow = () => {
    setManualRows((prev) => [...prev, { title: '', url: '', price: 0, currency: 'USD' }]);
  };

  const isRunning = job?.status === 'queued' || job?.status === 'running';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenOptions((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
        >
          <span>Research options{manualRows.length > 0 ? ` (${manualRows.length} prices)` : ''}</span>
        </button>
        <button
          type="button"
          disabled={starting || isRunning}
          onClick={() => void handleStart()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-olive text-white text-xs font-medium hover:opacity-90 cursor-pointer disabled:opacity-60"
        >
          {starting || isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isRunning ? `Step ${job?.currentStep}/${job?.totalSteps}…` : 'AI Suggest from PDF'}</span>
        </button>
      </div>

      {openOptions && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="AI Research Options"
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[3px] animate-fade-soft"
          onClick={() => setOpenOptions(false)}
        >
          <div
            className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[28px] bg-[#FFFBF7] border border-line shadow-[0_24px_70px_rgba(61,48,40,0.22)] p-6 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-3">
                <CuteSticker kind="panda" size={44} />
                <div>
                  <h3 className="font-display text-lg font-semibold text-ink">AI Research Options</h3>
                  <p className="text-[11px] text-muted">Pick target country/language and optional comparable prices.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpenOptions(false)}
                aria-label="Close research options"
                className="p-2 rounded-full bg-card border border-line text-muted hover:text-ink cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
            <label className="space-y-1 flex-1 min-w-[160px]">
              <span className="text-muted">Target country</span>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-full bg-card border border-line px-3 py-1.5 text-xs text-ink"
              >
                <option value="WORLDWIDE">Worldwide</option>
                <option value="India">India</option>
                <option value="United States">United States</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
              </select>
            </label>
            <label className="space-y-1 flex-1 min-w-[120px]">
              <span className="text-muted">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-full bg-card border border-line px-3 py-1.5 text-xs text-ink"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="ko">Korean</option>
                <option value="ja">Japanese</option>
                <option value="es">Spanish</option>
                <option value="fr">French</option>
                <option value="de">German</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t border-line/60">
            <div className="flex items-center justify-between">
              <span className="font-medium text-ink">
                Manual comparable links &amp; prices (Notionland, Gumroad, Etsy, Amazon KDP, Payhip) — min 5 for price suggestion
              </span>
              <button
                type="button"
                onClick={addManualRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-card border border-line text-[11px] text-ink hover:border-terracotta cursor-pointer"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                Add price
              </button>
            </div>
            {manualRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  value={row.title || ''}
                  onChange={(e) =>
                    setManualRows((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                  }
                  placeholder="Listing title"
                  className="sm:col-span-3 rounded-full bg-card border border-line px-3 py-1.5 text-[11px]"
                />
                <input
                  value={row.url || ''}
                  onChange={(e) =>
                    setManualRows((prev) => prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x)))
                  }
                  placeholder="https://..."
                  className="sm:col-span-4 rounded-full bg-card border border-line px-3 py-1.5 text-[11px]"
                />
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={row.price || ''}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) =>
                    setManualRows((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, price: Number(e.target.value) } : x))
                    )
                  }
                  placeholder="Price"
                  className="sm:col-span-2 rounded-full bg-card border border-line px-3 py-1.5 text-[11px] tabular-nums"
                />
                <select
                  value={row.currency || 'USD'}
                  onChange={(e) =>
                    setManualRows((prev) => prev.map((x, i) => (i === idx ? { ...x, currency: e.target.value } : x)))
                  }
                  className="sm:col-span-2 rounded-full bg-card border border-line px-2 py-1.5 text-[11px]"
                >
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                  <option value="AUD">AUD</option>
                  <option value="CAD">CAD</option>
                </select>
                <button
                  type="button"
                  aria-label="Remove comparable"
                  onClick={() => setManualRows((prev) => prev.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 p-1.5 text-terracotta hover:bg-blush/60 rounded-full cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-line">
            <button
              type="button"
              onClick={() => setOpenOptions(false)}
              className="px-4 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink cursor-pointer"
            >
              Done
            </button>
            <button
              type="button"
              disabled={starting || isRunning}
              onClick={() => void handleStart()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-olive text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Run AI Suggest</span>
            </button>
          </div>
        </div>
        </div>
      )}

      {job && (
        <div className="rounded-2xl border border-olive/30 bg-[#FFF8F1] p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-medium text-ink">
              {job.status === 'completed' ? (
                <CheckCircle2 className="w-4 h-4 text-olive" aria-hidden="true" />
              ) : job.status === 'failed' ? (
                <AlertCircle className="w-4 h-4 text-terracotta" aria-hidden="true" />
              ) : (
                <Loader2 className="w-4 h-4 animate-spin text-olive" aria-hidden="true" />
              )}
              <span>{job.stepLabel}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {job.status === 'failed' && (
                <button
                  type="button"
                  onClick={() =>
                    void adminRetryAiJob(job.jobUuid).then(({ job: updated }) => setJob(updated))
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-olive text-white text-[11px] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Retry
                </button>
              )}
              {job.status !== 'completed' && job.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => {
                    window.localStorage.removeItem(JOB_STORAGE_KEY);
                    void adminCancelAiJob(job.jobUuid).then(({ job: updated }) => setJob(updated));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-card border border-line text-terracotta text-[11px] cursor-pointer"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                  Cancel
                </button>
              )}
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-line/60 overflow-hidden">
            <div className="h-full bg-olive transition-all duration-300" style={{ width: `${job.progressPercent}%` }} />
          </div>
          {job.errorMessage && <p className="text-terracotta">{job.errorMessage}</p>}
        </div>
      )}
    </div>
  );
}
