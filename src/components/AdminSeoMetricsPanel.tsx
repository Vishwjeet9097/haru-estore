import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Gauge,
  Globe,
  RefreshCw,
  SearchCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { adminFetchSeoPerformance, SeoPerformanceSummary } from '../utils/api';
import { JournalPost } from '../types';
import { SectionErrorState, StatsSkeleton } from './Skeletons';

interface AdminSeoMetricsPanelProps {
  posts?: JournalPost[];
}

export function AdminSeoMetricsPanel({ posts = [] }: AdminSeoMetricsPanelProps) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [contentTab, setContentTab] = useState<'products' | 'posts'>('products');
  const [data, setData] = useState<SeoPerformanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (range: number) => {
    setLoading(true);
    setError('');
    try {
      const res = await adminFetchSeoPerformance(range);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load SEO & visitor metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  if (loading && !data) {
    return <StatsSkeleton />;
  }

  if (error && !data) {
    return <SectionErrorState message={error} onRetry={() => void load(days)} />;
  }

  if (!data) return null;

  const totalDevices = data.devices.mobile + data.devices.tablet + data.devices.desktop;
  const mobilePct = totalDevices > 0 ? Math.round((data.devices.mobile / totalDevices) * 100) : 0;
  const desktopPct = totalDevices > 0 ? Math.round((data.devices.desktop / totalDevices) * 100) : 0;

  const lcpLabel =
    data.avgLcpMs == null
      ? 'No data yet'
      : data.avgLcpMs <= 2500
      ? `${(data.avgLcpMs / 1000).toFixed(2)}s · Good`
      : data.avgLcpMs <= 4000
      ? `${(data.avgLcpMs / 1000).toFixed(2)}s · Fair`
      : `${(data.avgLcpMs / 1000).toFixed(2)}s · Slow`;

  const totalProducts = Math.max(1, data.seoAudit.totalProducts);
  const maxTrend = Math.max(1, ...data.dailyTrend.map((d) => d.views));

  return (
    <section className="space-y-5">
      {/* Header + Period selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-text inline-flex items-center gap-2">
            <SearchCheck className="w-5 h-5 text-primary" />
            <span>SEO &amp; Visitor Performance</span>
          </h3>
          <p className="text-xs text-muted">
            Privacy-friendly anonymous analytics — zero IP tracking, zero cookies, real database counts only.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-surface border border-border-token p-0.5 text-[11px] font-medium">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                  days === d ? 'bg-primary text-primary-text' : 'text-muted hover:text-text'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load(days)}
            className="w-8 h-8 rounded-full bg-surface border border-border-token inline-flex items-center justify-center text-muted hover:text-primary cursor-pointer"
            aria-label="Refresh SEO metrics"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {!data.tableReady && (
        <div className="rounded-2xl bg-[#FFF5E2] border border-[#C69749]/40 px-4 py-3 text-xs text-[#7A5616]">
          <strong>One-time setup needed:</strong> run the <code>CREATE TABLE page_views</code> SQL query in Hostinger phpMyAdmin to start recording live visitors. SEO readiness below is already live!
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-[22px] bg-surface border border-border-token p-4 sm:p-5 space-y-2 shadow-[var(--shadow-soft)]">
          <div className="w-9 h-9 rounded-xl bg-soft-1 flex items-center justify-center text-primary">
            <Eye className="w-4 h-4" />
          </div>
          <div className="text-[11px] text-muted font-medium">Page Views ({days}d)</div>
          <div className="font-display text-2xl font-semibold text-text tabular-nums">{data.totalViews}</div>
        </div>

        <div className="rounded-[22px] bg-surface border border-border-token p-4 sm:p-5 space-y-2 shadow-[var(--shadow-soft)]">
          <div className="w-9 h-9 rounded-xl bg-soft-2 flex items-center justify-center text-olive">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div className="text-[11px] text-muted font-medium">Today&apos;s Views</div>
          <div className="font-display text-2xl font-semibold text-text tabular-nums">{data.todayViews}</div>
        </div>

        <div className="rounded-[22px] bg-surface border border-border-token p-4 sm:p-5 space-y-2 shadow-[var(--shadow-soft)]">
          <div className="w-9 h-9 rounded-xl bg-soft-3 flex items-center justify-center text-text">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="text-[11px] text-muted font-medium">Product Views</div>
          <div className="font-display text-2xl font-semibold text-text tabular-nums">{data.productViews}</div>
        </div>

        <div className="rounded-[22px] bg-surface border border-border-token p-4 sm:p-5 space-y-2 shadow-[var(--shadow-soft)]">
          <div className="w-9 h-9 rounded-xl bg-soft-4 flex items-center justify-center text-primary">
            <Gauge className="w-4 h-4" />
          </div>
          <div className="text-[11px] text-muted font-medium">Avg Load Speed (LCP)</div>
          <div className="font-display text-lg sm:text-xl font-semibold text-text tabular-nums">{lcpLabel}</div>
        </div>
      </div>

      {/* Daily Trend Bar Chart */}
      <div className="rounded-[24px] bg-surface border border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between">
          <h4 className="font-display text-base font-semibold text-text">Daily Traffic Trend</h4>
          <div className="inline-flex items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1"><Smartphone className="w-3.5 h-3.5 text-primary" /> Mobile {mobilePct}%</span>
            <span>Desktop {desktopPct}%</span>
          </div>
        </div>

        {data.dailyTrend.length === 0 ? (
          <div className="rounded-2xl bg-background border border-dashed border-border-token py-10 text-center text-xs text-muted">
            No visitor hits recorded yet. Once deployed, every public page visit appears here automatically.
          </div>
        ) : (
          <div className="h-44 flex items-end gap-2 pt-6 overflow-x-auto pb-2">
            {data.dailyTrend.map((pt) => {
              const pct = Math.max(10, Math.round((pt.views / maxTrend) * 100));
              const shortDate = pt.date.length >= 10 ? pt.date.slice(5) : pt.date;
              return (
                <div key={pt.date} className="flex-1 min-w-[26px] h-full flex flex-col justify-end items-center gap-1 group">
                  <span className="text-[10px] font-semibold text-primary tabular-nums">
                    {pt.views}
                  </span>
                  <div
                    className="w-full max-w-[44px] rounded-t-lg bg-gradient-to-t from-primary to-accent transition-all"
                    style={{ height: `${pct}%`, minHeight: '8px' }}
                    title={`${pt.date}: ${pt.views} views`}
                  />
                  <span className="text-[9px] text-muted tabular-nums shrink-0">{shortDate}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom 2-column grid: Top Products SEO Health + Traffic Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-[24px] bg-surface border border-border-token p-5 space-y-4 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-base font-semibold text-text">
              Top 5 {contentTab === 'products' ? 'Products' : 'Journal Posts'} &amp; Auto SEO Score
            </h4>
            <div className="inline-flex rounded-full bg-background border border-border-token p-0.5 text-[11px] font-medium">
              {(['products', 'posts'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setContentTab(key)}
                  className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${
                    contentTab === key ? 'bg-primary text-primary-text' : 'text-muted hover:text-text'
                  }`}
                >
                  {key === 'products' ? 'Products' : 'Journal'}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const backendPosts = data.topPosts || [];
            const fallbackPosts =
              backendPosts.length > 0
                ? backendPosts
                : posts
                    .filter((p) => p.published !== false)
                    .map((p) => {
                      const missing: string[] = [];
                      let score = 0;
                      if (p.imageUrl?.trim()) score += 25;
                      else missing.push('cover image');
                      if (p.metaTitle?.trim()) score += 20;
                      else missing.push('meta title');
                      if (p.metaDescription?.trim()) score += 25;
                      else missing.push('meta description');
                      if (p.imageAlt?.trim()) score += 15;
                      else missing.push('image alt');
                      if (p.excerpt?.trim() || (Array.isArray(p.body) && p.body.length > 0)) score += 15;
                      else missing.push('excerpt');
                      return {
                        slug: p.slug,
                        title: p.title,
                        views: p.viewsCount ?? 0,
                        seoScore: score,
                        missing,
                      };
                    })
                    .sort((a, b) => b.views - a.views || b.seoScore - a.seoScore);

            const list =
              contentTab === 'products'
                ? data.topProducts.slice(0, 5)
                : fallbackPosts.slice(0, 5);
            if (list.length === 0) {
              return (
                <p className="text-xs text-muted">
                  No published {contentTab === 'products' ? 'products' : 'journal posts'} yet.
                </p>
              );
            }
            return (
              <div className="space-y-3">
                {list.map((p) => (
                  <div key={p.slug} className="rounded-2xl bg-background border border-border-token p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-text truncate">{p.title}</div>
                        <div className="text-[11px] text-muted">
                          {p.views} views
                          {'galleryCount' in p ? ` · ${p.galleryCount} gallery images` : ''}
                          {p.missing.length > 0 && ` · Missing: ${p.missing.join(', ')}`}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0 ${
                          p.seoScore >= 85
                            ? 'bg-[#EAF6ED] text-[#2E5D38]'
                            : p.seoScore >= 60
                            ? 'bg-[#FFF5E2] text-[#7A5616]'
                            : 'bg-[#FDF2F0] text-primary'
                        }`}
                      >
                        SEO {p.seoScore}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-soft-4 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${p.seoScore}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Referrers */}
          <div className="rounded-[24px] bg-surface border border-border-token p-5 space-y-3 shadow-[var(--shadow-soft)]">
            <h4 className="font-display text-base font-semibold text-text inline-flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span>Traffic Sources</span>
            </h4>
            {data.topReferrers.length === 0 ? (
              <p className="text-xs text-muted">No referrer data yet.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {data.topReferrers.map((r) => (
                  <li key={r.source} className="flex items-center justify-between gap-2 py-1 border-b border-border-token/60 last:border-0">
                    <span className="font-medium text-text truncate capitalize">{r.source}</span>
                    <span className="text-muted tabular-nums font-semibold">{r.views}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Live SEO checklist */}
          <div className="rounded-[24px] bg-surface border border-border-token p-5 space-y-2.5 shadow-[var(--shadow-soft)]">
            <h4 className="font-display text-base font-semibold text-text">Site SEO Health</h4>
            {[
              ['Cover images', data.seoAudit.withCoverImage, data.seoAudit.totalProducts],
              ['Gallery images', data.seoAudit.withGallery, data.seoAudit.totalProducts],
              ['Meta descriptions', data.seoAudit.withMetaDesc, data.seoAudit.totalProducts],
              ['Image alt text', data.seoAudit.withAltText, data.seoAudit.totalProducts],
            ].map(([label, done, total]) => (
              <div key={String(label)} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${done === total && Number(total) > 0 ? 'text-olive' : 'text-border-token'}`} />
                  {label}
                </span>
                <span className="font-semibold text-text tabular-nums">
                  {done}/{total}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-border-token/60 text-[11px] text-muted">
              Published journal posts:{' '}
              <strong className="text-text">
                {data.seoAudit.totalPosts || posts.filter((p) => p.published !== false).length}
              </strong>{' '}
              · Rich schemas &amp; <code>sitemap.xml</code> active.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
