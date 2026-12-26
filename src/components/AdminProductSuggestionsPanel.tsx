import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  ExternalLink,
  Settings2,
  X,
} from 'lucide-react';
import {
  AiResearchJob,
  AiResearchSettings,
  ProductIdeaReport,
  adminAdvanceAiJob,
  adminCancelAiJob,
  adminDeleteProductIdeaReport,
  adminFetchAiSettings,
  adminListAiJobs,
  adminListProductIdeaReports,
  adminRetryAiJob,
  adminStartProductIdeasJob,
  adminUpdateAiSettings,
} from '../utils/api';
import { showAppToast } from '../utils/toast';

const COUNTRIES = [
  'WORLDWIDE',
  'India',
  'United States',
  'United Kingdom',
  'Canada',
  'Australia',
  'Germany',
  'South Korea',
  'Japan',
  'Singapore',
];

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ko', label: 'Korean' },
  { code: 'ja', label: 'Japanese' },
  { code: 'es', label: 'Spanish' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
];

const SEASONS = [
  'All Year / Evergreen',
  '2027 New Year & Planning',
  'Back to School',
  'Summer Kids Learning',
  'Festive / Holiday Gifting',
  'Spring Reset',
];

export function AdminProductSuggestionsPanel() {
  const [settings, setSettings] = useState<AiResearchSettings | null>(null);
  const [limitDraft, setLimitDraft] = useState('2000');
  const [minPriceDraft, setMinPriceDraft] = useState('49');
  const [savingSettings, setSavingSettings] = useState(false);

  const [country, setCountry] = useState('WORLDWIDE');
  const [language, setLanguage] = useState('en');
  const [season, setSeason] = useState('2027 New Year & Planning');

  const [activeJob, setActiveJob] = useState<AiResearchJob | null>(null);
  const [reports, setReports] = useState<ProductIdeaReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const advancingRef = useRef(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, r, j] = await Promise.all([
        adminFetchAiSettings(),
        adminListProductIdeaReports(),
        adminListAiJobs(),
      ]);
      setSettings(s);
      setLimitDraft(String(s.monthlyLimitInr));
      setMinPriceDraft(String(s.minPriceInr));
      setReports(r.reports || []);
      const pending = (j.jobs || []).find(
        (x) => x.type === 'product_ideas' && (x.status === 'queued' || x.status === 'running' || x.status === 'failed')
      );
      if (pending) setActiveJob(pending);
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not load AI research settings.', {
        tone: 'error',
        title: 'Load failed',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  // Client-driven step runner (no server cron needed)
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status !== 'queued' && activeJob.status !== 'running') return;

    const timer = window.setTimeout(async () => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      try {
        const { job } = await adminAdvanceAiJob(activeJob.jobUuid);
        setActiveJob(job);
        if (job.status === 'completed') {
          showAppToast('Product suggestions report ready!', {
            sticker: 'butterfly',
            title: 'Research complete',
          });
          const r = await adminListProductIdeaReports();
          setReports(r.reports || []);
          const s = await adminFetchAiSettings();
          setSettings(s);
        } else if (job.status === 'failed') {
          showAppToast(job.errorMessage || 'Step failed. Click Retry to resume.', {
            tone: 'error',
            title: 'Research paused',
          });
        }
      } catch (err) {
        showAppToast(err instanceof Error ? err.message : 'Could not advance job.', {
          tone: 'error',
          title: 'Runner error',
        });
      } finally {
        advancingRef.current = false;
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [activeJob]);

  const handleStartResearch = async () => {
    setStarting(true);
    try {
      const { job } = await adminStartProductIdeasJob({ country, language, season });
      setActiveJob(job);
      showAppToast('Research started — running step by step in background.', {
        sticker: 'panda',
        title: 'Research started',
      });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not start research.', {
        tone: 'error',
        title: 'Start failed',
      });
    } finally {
      setStarting(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await adminUpdateAiSettings({
        monthlyLimitInr: Math.max(0, Number(limitDraft) || 0),
        minPriceInr: Math.max(1, Math.round(Number(minPriceDraft) || 49)),
      });
      setSettings(updated);
      showAppToast('AI spend limit and price floor saved.', { title: 'Settings saved' });
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not save settings.', {
        tone: 'error',
        title: 'Save failed',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRetry = async () => {
    if (!activeJob) return;
    const { job } = await adminRetryAiJob(activeJob.jobUuid);
    setActiveJob(job);
  };

  const handleCancel = async () => {
    if (!activeJob) return;
    const { job } = await adminCancelAiJob(activeJob.jobUuid);
    setActiveJob(job);
  };

  const handleDeleteReport = async (uuid: string) => {
    await adminDeleteProductIdeaReport(uuid);
    setReports((prev) => prev.filter((r) => r.reportUuid !== uuid));
    showAppToast('Report moved to Trash.', { title: 'Report deleted' });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-[24px] bg-card border border-line p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Product Suggestions (Demand Signals)</h2>
            <p className="text-xs text-muted mt-1 max-w-2xl">
              Researches top digital product ideas across reference marketplaces (Notionland, Gumroad, Etsy, Amazon KDP, Payhip).
              Metrics are strictly labeled <strong>demand signals</strong>, never sales. Client-driven runner — no server cron needed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>API &amp; Budget Settings</span>
          </button>
        </div>

        {/* Budget & Provider Settings Drawer */}
        {showSettings && settings && (
          <div className="rounded-2xl bg-cream/70 border border-line p-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {Object.entries(settings.providers).map(([key, p]) => (
                <div key={key} className="rounded-xl bg-card border border-line p-3 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-ink">{p.name}</div>
                    <div className="text-[11px] text-muted mt-0.5">{p.purpose}</div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      p.configured ? 'bg-sage/60 text-olive' : 'bg-blush/70 text-terracotta'
                    }`}
                  >
                    {p.configured ? 'Ready' : 'No key'}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={(e) => void handleSaveSettings(e)} className="flex flex-wrap items-end gap-3 pt-2 border-t border-line/60">
              <label className="text-xs space-y-1">
                <span className="text-muted">Monthly spend limit (₹)</span>
                <input
                  type="number"
                  min={0}
                  value={limitDraft}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => setLimitDraft(e.target.value)}
                  className="block w-40 rounded-full bg-card border border-line px-3.5 py-2 text-xs tabular-nums text-ink"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="text-muted">Min product price floor (₹)</span>
                <input
                  type="number"
                  min={1}
                  value={minPriceDraft}
                  onWheel={(e) => e.currentTarget.blur()}
                  onChange={(e) => setMinPriceDraft(e.target.value)}
                  className="block w-40 rounded-full bg-card border border-line px-3.5 py-2 text-xs tabular-nums text-ink"
                />
              </label>
              <button
                type="submit"
                disabled={savingSettings}
                className="px-4 py-2 rounded-full bg-olive text-white text-xs font-medium cursor-pointer disabled:opacity-60"
              >
                {savingSettings ? 'Saving…' : 'Save guardrails'}
              </button>
              <div className="text-[11px] text-muted ml-auto tabular-nums">
                Used this month: <strong>₹{settings.spentThisMonthInr}</strong> / ₹{settings.monthlyLimitInr} ({settings.callsThisMonth} calls)
              </div>
            </form>
          </div>
        )}

        {/* Controls */}
        <div className="rounded-2xl bg-cream/60 border border-line p-4 flex flex-wrap items-end gap-3">
          <label className="text-xs space-y-1 min-w-[160px] flex-1">
            <span className="text-muted">Target country / region</span>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'WORLDWIDE' ? 'Worldwide (All countries)' : c}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1 min-w-[140px]">
            <span className="text-muted">Language</span>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs space-y-1 min-w-[190px] flex-1">
            <span className="text-muted">Season / focus</span>
            <select
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              className="w-full rounded-full bg-card border border-line px-4 py-2 text-xs text-ink"
            >
              {SEASONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={starting || activeJob?.status === 'queued' || activeJob?.status === 'running'}
            onClick={() => void handleStartResearch()}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-terracotta text-white text-xs font-medium hover:bg-terracotta-dark cursor-pointer disabled:opacity-60"
          >
            {starting || activeJob?.status === 'queued' || activeJob?.status === 'running' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Research</span>
          </button>
        </div>

        {/* Active job progress */}
        {activeJob && (
          <div className="rounded-2xl border border-olive/30 bg-[#FFF8F1] p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-ink">
                {activeJob.status === 'completed' ? (
                  <CheckCircle2 className="w-4 h-4 text-olive" aria-hidden="true" />
                ) : activeJob.status === 'failed' ? (
                  <AlertCircle className="w-4 h-4 text-terracotta" aria-hidden="true" />
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-olive" aria-hidden="true" />
                )}
                <span>{activeJob.stepLabel}</span>
              </div>
              <div className="flex items-center gap-2">
                {activeJob.status === 'failed' && (
                  <button
                    type="button"
                    onClick={() => void handleRetry()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-olive text-white text-[11px] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    Retry
                  </button>
                )}
                {(activeJob.status === 'queued' || activeJob.status === 'running' || activeJob.status === 'failed') && (
                  <button
                    type="button"
                    onClick={() => void handleCancel()}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-card border border-line text-terracotta text-[11px] cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                    Cancel
                  </button>
                )}
              </div>
            </div>
            <div className="h-2 rounded-full bg-line/60 overflow-hidden">
              <div
                className="h-full bg-olive transition-all duration-300"
                style={{ width: `${activeJob.progressPercent}%` }}
              />
            </div>
            {activeJob.errorMessage && (
              <p className="text-terracotta font-medium">{activeJob.errorMessage}</p>
            )}
          </div>
        )}
      </div>

      {/* Saved Reports */}
      <div className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-ink">Saved Research Reports ({reports.length})</h3>
        {loading ? (
          <div className="rounded-2xl bg-card border border-line p-8 text-center text-xs text-muted">
            Loading reports…
          </div>
        ) : reports.length === 0 ? (
          <div className="rounded-2xl bg-card border border-dashed border-line p-8 text-center text-xs text-muted">
            No reports yet. Click <strong>Research</strong> above to generate your first demand-signals report.
          </div>
        ) : (
          reports.map((report) => (
            <div key={report.reportUuid} className="rounded-[24px] bg-card border border-line p-5 space-y-4 shadow-[var(--shadow-soft)]">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold text-ink">
                      {report.season || 'All Year'} · {report.country === 'WORLDWIDE' ? 'Worldwide' : report.country}
                    </span>
                    <span className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-cream border border-line text-muted">
                      {report.language}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted mt-1">
                    Checked {report.createdAt ? new Date(report.createdAt).toLocaleString('en-IN') : 'recently'} ·{' '}
                    {report.confidenceNote || 'Demand signals only (not sales).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteReport(report.reportUuid)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-line text-terracotta text-[11px] hover:bg-blush/50 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  Delete
                </button>
              </div>

              {report.ideas.length === 0 ? (
                <div className="rounded-xl bg-cream/70 border border-dashed border-line p-4 text-xs text-muted">
                  <strong>No data:</strong> Could not generate ideas for this run. Click <strong>Research</strong> to retry with Gemini AI.
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {report.ideas.map((idea, idx) => (
                    <div key={`${report.reportUuid}-${idx}`} className="rounded-2xl bg-cream/50 border border-line p-4 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-sm text-ink">{idx + 1}. {idea.name}</h4>
                        <span className="px-2 py-0.5 rounded-full bg-card border border-line text-[10px] font-semibold text-olive">
                          Confidence: {idea.confidence || 'Low'}
                        </span>
                      </div>
                      <p className="text-muted"><strong>Who buys:</strong> {idea.whoBuys}</p>
                      <p className="text-muted"><strong>12-mo trend:</strong> {idea.trend12m || 'No data'}</p>
                      <p className="text-muted"><strong>Competition:</strong> {idea.competition || 'No data'}</p>
                      <p className="text-muted"><strong>Price range:</strong> {idea.priceRange || 'No data'}</p>
                      {idea.whatToDoBetter && (
                        <p className="text-ink"><strong>How Haru can beat it:</strong> {idea.whatToDoBetter}</p>
                      )}
                      {idea.scoreFormula && (
                        <p className="text-[11px] text-muted"><strong>Score formula:</strong> {idea.scoreFormula}</p>
                      )}
                      {idea.keywords && idea.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {idea.keywords.map((kw, ki) => (
                            <span key={ki} className="px-2 py-0.5 rounded-full bg-card border border-line text-[10px] text-ink">
                              {kw.keyword} · {kw.volume !== null ? `Vol ${kw.volume}` : 'No data'} ({kw.source})
                            </span>
                          ))}
                        </div>
                      )}
                      {idea.exampleLinks && idea.exampleLinks.length > 0 && (
                        <div className="pt-1 space-y-1">
                          <span className="text-[11px] font-medium text-muted">Example listings:</span>
                          {idea.exampleLinks.map((lnk, li) => (
                            <a
                              key={li}
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-[11px] text-terracotta hover:underline truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{lnk.marketplace}: {lnk.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
