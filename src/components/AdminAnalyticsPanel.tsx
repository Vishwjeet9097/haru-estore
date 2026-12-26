import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Eye,
  FileUp,
  IndianRupee,
  MessageSquareReply,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import { Order, Product } from '../types';
import { AdminAnalytics, AnalyticsPeriod, fetchAdminAnalytics } from '../utils/api';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';

interface AdminAnalyticsPanelProps {
  orders: Order[];
  products: Product[];
  searchQuery: string;
  onQuickAction: (action: 'upload-pdf' | 'create-coupon' | 'edit-banner' | 'reply-reviews' | 'view-orders' | 'open-ai') => void;
  onViewOrder: (order: Order) => void;
}

const DONUT_COLORS = ['#D58873', '#A9543F', '#5F5C3F', '#F6E3B8', '#D9D6C8', '#E8C5B8'];

function formatISTDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return iso;
  }
}

function MiniBarChart({ heights, barColors }: { heights: number[]; barColors: string[] }) {
  return (
    <div className="flex items-end gap-1.5 h-11 shrink-0" aria-hidden="true">
      {heights.map((h, i) => (
        <span
          key={i}
          className="w-2.5 rounded-t-md transition-all"
          style={{
            height: `${Math.max(18, Math.min(100, h))}%`,
            backgroundColor: barColors[i % barColors.length],
          }}
        />
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: Order['status'] | 'pending' }) {
  const styles: Record<string, string> = {
    paid: 'bg-sage/70 text-olive border-olive/20',
    pending: 'bg-soft-yellow/80 text-ink border-[#D8BE7A]',
    failed: 'bg-blush/90 text-terracotta border-terracotta/25',
    refunded: 'bg-cream text-muted border-line',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${styles[status] || styles.refunded}`}>
      {status}
    </span>
  );
}

export function AdminAnalyticsPanel({
  orders,
  products,
  searchQuery,
  onQuickAction,
  onViewOrder,
}: AdminAnalyticsPanelProps) {
  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'status'>('date');
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const load = async (targetPeriod: AnalyticsPeriod = period) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAnalytics(targetPeriod);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard figures.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(period);
  }, [period]);

  const series = useMemo(() => {
    if (data?.series && data.series.length > 0) return data.series;
    const raw = data?.dailyTrend ?? [];
    return raw.map((d) => ({
      key: d.date,
      label: d.label,
      revenue: d.revenue,
      orders: d.orders,
    }));
  }, [data]);
  const maxRevenue = Math.max(100, ...series.map((d) => d.revenue));
  const yMax = useMemo(() => {
    if (maxRevenue <= 100) return 1000;
    const step = maxRevenue <= 1000 ? 200 : maxRevenue <= 5000 ? 1000 : 2500;
    return Math.ceil(maxRevenue / step) * step;
  }, [maxRevenue]);

  // Sorted & searchable recent orders
  const recentOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q) ||
        o.items.some((i) => i.title.toLowerCase().includes(q))
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'amount') return b.total - a.total;
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    }).slice(0, 6);
  }, [orders, searchQuery, sortBy]);

  // Donut segments (revenue when orders exist, or honest catalog breakdown when ₹0 revenue yet)
  const donutInfo = useMemo(() => {
    const cats = data?.byCategory ?? [];
    const totalSalesRev = cats.reduce((s, c) => s + c.revenue, 0);
    const usingCatalogFallback = totalSalesRev === 0;
    const items = cats
      .map((c, idx) => ({
        label: c.label,
        value: usingCatalogFallback ? c.productsCount : c.revenue,
        subLabel: usingCatalogFallback ? `${c.productsCount} editions` : formatINR(c.revenue),
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      }))
      .filter((x) => x.value > 0);
    const total = items.reduce((s, x) => s + x.value, 0);
    return {
      usingCatalogFallback,
      total,
      centerText: usingCatalogFallback ? `${total}` : formatINR(total),
      centerLabel: usingCatalogFallback ? 'Editions' : 'Revenue',
      items,
    };
  }, [data]);

  // Top products list (falls back cleanly to featured published editions when no orders yet)
  const displayTopProducts = useMemo(() => {
    if (data && data.topProducts.length > 0) {
      return data.topProducts.slice(0, 4).map((tp) => ({
        id: tp.productId,
        title: tp.title,
        subtitle: `${tp.units} sold`,
        price: tp.price ?? tp.revenue,
        thumb: tp.thumbnailUrl,
      }));
    }
    return products
      .filter((p) => p.publishStatus === 'published' && !p.isFree)
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        title: p.title,
        subtitle: '0 sold · Ready',
        price: p.price,
        thumb: p.imageUrl,
      }));
  }, [data, products]);

  // SVG Revenue Analytics geometry
  const chartW = 640;
  const chartH = 228;
  const padL = 50;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const points = series.map((pt, idx) => {
    const x = series.length > 1 ? padL + (idx / (series.length - 1)) * plotW : padL + plotW / 2;
    const ratio = pt.revenue / yMax;
    const y = padT + plotH - ratio * plotH;
    // Soft capsule bar around data point matching screenshot aesthetic
    const capsuleTop = Math.max(padT + 4, y - Math.max(18, plotH * 0.16));
    const capsuleBottom = Math.min(padT + plotH, y + Math.max(22, plotH * 0.24));
    return { ...pt, x, y, capsuleTop, capsuleBottom };
  });
  const polylinePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  // Donut SVG math
  const donutSize = 168;
  const r = 62;
  const circumference = 2 * Math.PI * r;
  let runningOffset = 0;

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-36 rounded-[24px] bg-card border border-line animate-pulse" />
            ))}
          </div>
          <div className="h-72 rounded-[24px] bg-card border border-line animate-pulse" />
        </div>
        <div className="lg:col-span-4 h-96 rounded-[24px] bg-card border border-line animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-[24px] bg-card border border-line p-6 space-y-3 shadow-[var(--shadow-soft)]">
        <p className="text-sm text-terracotta">{error || 'No dashboard figures available.'}</p>
        <button
          type="button"
          onClick={() => load(period)}
          className="px-5 py-2 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const s = data.summary;
  const periodLabel = period === 'week' ? 'Last 7 days' : period === 'quarter' ? 'This quarter' : 'This month';
  const formatDelta = (delta?: number | null) =>
    delta === null || delta === undefined ? 'No prior data' : `${delta >= 0 ? '+' : ''}${delta}%`;

  const statCards = [
    {
      label: 'Total Customers',
      value: String(s.crmCustomersCount + s.registeredUsersCount),
      delta: `${s.leadsCount} leads`,
      period: 'CRM & buyers',
      icon: Users,
      iconBg: 'bg-blush text-terracotta',
      bars: [42, 74, 56, 88],
      barColors: ['#F3DFD6', '#D58873', '#E8C5B8', '#A9543F'],
    },
    {
      label: 'Total Revenue',
      value: formatINR(s.totalRevenue),
      delta: formatDelta(s.revenueDeltaPct),
      period: periodLabel,
      icon: IndianRupee,
      iconBg: 'bg-sage/80 text-olive',
      bars: [36, 62, 86, 54],
      barColors: ['#D9D6C8', '#9D9B7E', '#5F5C3F', '#D9D6C8'],
    },
    {
      label: 'Total Orders',
      value: String(s.paidOrdersCount),
      delta: formatDelta(s.ordersDeltaPct),
      period: periodLabel,
      icon: ShoppingBag,
      iconBg: 'bg-soft-yellow text-ink',
      bars: [34, 50, 72, 92],
      barColors: ['#F6E3B8', '#F1CF8F', '#D58873', '#A9543F'],
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* LEFT MAIN COLUMN */}
      <div className="lg:col-span-8 space-y-5 min-w-0">
        {/* 3 STAT CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-[24px] bg-card border border-line/80 p-5 shadow-[var(--shadow-soft)] flex flex-col justify-between gap-4 min-h-[156px]"
              >
                <div className="flex items-start justify-between">
                  <span className={`w-10 h-10 rounded-2xl inline-flex items-center justify-center ${card.iconBg}`}>
                    <Icon className="w-4 h-4" strokeWidth={2} />
                  </span>
                  <button
                    type="button"
                    onClick={() => load(period)}
                    title="Refresh figures"
                    aria-label="Refresh figures"
                    className="p-1.5 rounded-full text-muted/60 hover:text-terracotta hover:bg-cream transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>

                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-[11px] font-medium text-muted">{card.label}</div>
                    <div className="text-2xl font-semibold text-ink tabular-nums tracking-tight truncate">
                      {card.value}
                    </div>
                    <div className="text-[11px] text-muted truncate">
                      <span className="font-semibold text-olive">{card.delta}</span> {card.period}
                    </div>
                  </div>
                  <MiniBarChart heights={card.bars} barColors={card.barColors} />
                </div>
              </div>
            );
          })}
        </div>

        {/* REVENUE ANALYTICS (capsule bars + connected line + points) */}
        <div className="rounded-[24px] bg-card border border-line/80 p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Revenue Analytics</h2>
              <p className="text-[11px] text-muted">
                Amounts in ₹ · Timezone: Asia/Kolkata (IST)
                {hoveredIdx !== null && points[hoveredIdx]
                  ? ` · ${points[hoveredIdx].label}: ${formatINR(points[hoveredIdx].revenue)} (${points[hoveredIdx].orders} orders)`
                  : ''}
              </p>
            </div>
            <div className="relative">
              <select
                aria-label="Select analytics period"
                value={period}
                onChange={(e) => setPeriod(e.target.value as AnalyticsPeriod)}
                className="appearance-none rounded-full bg-cream border border-line pl-4 pr-9 py-1.5 text-xs font-medium text-ink focus:outline-none focus:border-terracotta cursor-pointer"
              >
                <option value="month">Month</option>
                <option value="week">7 days</option>
                <option value="quarter">Quarter</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[460px] h-auto"
              role="img"
              aria-label={`Revenue Analytics chart for ${periodLabel}`}
            >
              {/* Soft horizontal grid + Y-axis labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const gy = padT + plotH - t * plotH;
                const val = Math.round(yMax * t);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={gy}
                      x2={chartW - padR}
                      y2={gy}
                      stroke="rgba(61,48,40,0.06)"
                      strokeDasharray={t === 0 ? undefined : '3 4'}
                    />
                    <text
                      x={padL - 10}
                      y={gy + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#6F625A"
                    >
                      ₹{val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : val}
                    </text>
                  </g>
                );
              })}

              {/* Vertical guide lines + signature capsule bars */}
              {points.map((pt, idx) => (
                <g
                  key={pt.key}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <title>{`${pt.label}: ${formatINR(pt.revenue)} (${pt.orders} paid orders)`}</title>
                  <line x1={pt.x} y1={padT} x2={pt.x} y2={padT + plotH} stroke="rgba(61,48,40,0.05)" />
                  {/* Lower muted blush backdrop capsule */}
                  <rect
                    x={pt.x - 9}
                    y={Math.min(padT + plotH - 14, pt.y + 4)}
                    width="18"
                    height={Math.max(12, padT + plotH - Math.min(padT + plotH - 14, pt.y + 4))}
                    rx="9"
                    fill="#F3DFD6"
                    opacity={hoveredIdx === idx ? 1 : 0.65}
                  />
                  {/* Primary rose/terracotta floating capsule */}
                  <rect
                    x={pt.x - 9}
                    y={pt.capsuleTop}
                    width="18"
                    height={Math.max(20, Math.min(pt.capsuleBottom - pt.capsuleTop, plotH * 0.45))}
                    rx="9"
                    fill={hoveredIdx === idx ? '#A9543F' : '#D58873'}
                  />
                  <text
                    x={pt.x}
                    y={chartH - 10}
                    textAnchor="middle"
                    fontSize="10.5"
                    fill="#6F625A"
                    fontWeight={hoveredIdx === idx ? '600' : '400'}
                  >
                    {pt.label}
                  </text>
                </g>
              ))}

              {/* Connected trend line */}
              {points.length > 1 && (
                <path
                  d={polylinePath}
                  fill="none"
                  stroke="#A9543F"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* White-ringed data points */}
              {points.map((pt, idx) => (
                <circle
                  key={`dot-${pt.key}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIdx === idx ? 5.5 : 4}
                  fill="#FFFDFB"
                  stroke="#A9543F"
                  strokeWidth="2.5"
                  pointerEvents="none"
                />
              ))}
            </svg>
          </div>
        </div>

        {/* RECENT ORDERS */}
        <div className="rounded-[24px] bg-card border border-line/80 p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Recent Payment &amp; Order Log</h2>
              <p className="text-[11px] text-muted mt-0.5 tabular-nums">
                {data.orderStatusCounts.paid} paid · {data.orderStatusCounts.failed} failed · {data.orderStatusCounts.pending} pending · {data.orderStatusCounts.refunded} refunded
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  aria-label="Sort recent orders"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'date' | 'amount' | 'status')}
                  className="appearance-none rounded-full bg-cream border border-line pl-3.5 pr-8 py-1.5 text-xs font-medium text-ink focus:outline-none focus:border-terracotta cursor-pointer"
                >
                  <option value="date">Sort: Date</option>
                  <option value="amount">Sort: Amount</option>
                  <option value="status">Sort: Status</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
              <button
                type="button"
                onClick={() => onQuickAction('view-orders')}
                className="text-xs font-medium text-terracotta hover:underline cursor-pointer"
              >
                All orders
              </button>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <div className="rounded-2xl bg-cream/70 border border-dashed border-line py-10 px-6 text-center space-y-1.5">
              <ShoppingBag className="w-6 h-6 text-rose mx-auto" />
              <p className="text-sm font-medium text-ink">No orders yet</p>
              <p className="text-xs text-muted">
                When customers complete checkout, their receipts, products, and IST timestamps appear right here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-xs min-w-[600px]">
                <thead className="text-muted text-left border-b border-line/70">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Customer</th>
                    <th className="py-2.5 px-3 font-medium">Product</th>
                    <th className="py-2.5 px-3 font-medium">Date (IST)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/50">
                  {recentOrders.map((ord) => {
                    const initials = ord.customerName
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    const firstProduct = ord.items[0]?.title || 'Digital edition';
                    return (
                      <tr key={ord.id} className="hover:bg-cream/40 transition-colors">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-full bg-blush text-terracotta font-semibold text-[11px] inline-flex items-center justify-center shrink-0">
                              {initials || 'H'}
                            </span>
                            <div className="min-w-0">
                              <div className="font-medium text-ink truncate">{ord.customerName}</div>
                              <div className="text-[11px] text-muted truncate">{ord.customerEmail}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-ink max-w-[160px] truncate">
                          {firstProduct}
                          {ord.items.length > 1 && <span className="text-muted"> +{ord.items.length - 1}</span>}
                        </td>
                        <td className="py-3 px-3 text-muted whitespace-nowrap tabular-nums">
                          {formatISTDate(ord.createdAt)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-ink tabular-nums whitespace-nowrap">
                          {formatINR(ord.total)}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={ord.status} />
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onViewOrder(ord)}
                            aria-label={`View invoice for ${ord.orderNumber}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-cream border border-line text-muted hover:text-terracotta hover:border-terracotta cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT RAIL COLUMN */}
      <div className="lg:col-span-4 space-y-5 min-w-0">
        {/* SALES BY CATEGORY DONUT */}
        <div className="rounded-[24px] bg-card border border-line/80 p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">Sales by Category</h2>
              <p className="text-[11px] text-muted">
                {donutInfo.usingCatalogFallback ? 'Catalog distribution (no paid orders yet)' : 'Share of paid revenue in ₹'}
              </p>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="relative" style={{ width: donutSize, height: donutSize }}>
              <svg
                width={donutSize}
                height={donutSize}
                viewBox={`0 0 ${donutSize} ${donutSize}`}
                className="-rotate-90"
                role="img"
                aria-label="Sales by category donut chart"
              >
                <circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={r}
                  fill="none"
                  stroke="#F3DFD6"
                  strokeWidth="20"
                />
                {donutInfo.total > 0 &&
                  donutInfo.items.map((seg) => {
                    const segLen = (seg.value / donutInfo.total) * circumference;
                    const offset = runningOffset;
                    runningOffset += segLen;
                    return (
                      <circle
                        key={seg.label}
                        cx={donutSize / 2}
                        cy={donutSize / 2}
                        r={r}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={`${Math.max(2, segLen - 2)} ${circumference}`}
                        strokeDashoffset={-offset}
                        strokeLinecap="butt"
                      >
                        <title>{`${seg.label}: ${seg.subLabel}`}</title>
                      </circle>
                    );
                  })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[11px] text-muted">{donutInfo.centerLabel}</span>
                <span className="text-xl font-semibold text-ink tabular-nums">{donutInfo.centerText}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
            {donutInfo.items.map((seg) => (
              <div key={seg.label} className="flex items-start gap-2 min-w-0">
                <span
                  className="w-1 h-7 rounded-full shrink-0 mt-0.5"
                  style={{ backgroundColor: seg.color }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="font-medium text-ink truncate">{seg.label}</div>
                  <div className="text-[11px] text-muted tabular-nums">{seg.subLabel}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* QUICK ACTIONS */}
        <div className="rounded-[24px] bg-card border border-line/80 p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Quick Actions</h2>
            <button
              type="button"
              onClick={() => onQuickAction('open-ai')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-terracotta hover:underline cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>AI Studio</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Upload PDF', icon: FileUp, action: 'upload-pdf' as const, bg: 'bg-blush/55 hover:bg-blush' },
              { label: 'Create Coupon', icon: Tag, action: 'create-coupon' as const, bg: 'bg-soft-yellow/60 hover:bg-soft-yellow' },
              { label: 'Edit Banner', icon: Package, action: 'edit-banner' as const, bg: 'bg-sage/45 hover:bg-sage/80' },
              { label: 'Reply Reviews', icon: MessageSquareReply, action: 'reply-reviews' as const, bg: 'bg-cream hover:bg-blush/50' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onQuickAction(item.action)}
                  className={`rounded-2xl border border-line/70 px-3 py-3 text-left transition-colors cursor-pointer space-y-2 ${item.bg}`}
                >
                  <span className="w-7 h-7 rounded-xl bg-card inline-flex items-center justify-center text-ink">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-ink">{item.label}</span>
                    <ArrowUpRight className="w-3 h-3 text-muted shrink-0" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* TOP PRODUCTS */}
        <div className="rounded-[24px] bg-card border border-line/80 p-5 sm:p-6 shadow-[var(--shadow-soft)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">Top Products</h2>
            <span className="text-[11px] text-muted">{data.topProducts.length > 0 ? 'By revenue' : 'Featured ready'}</span>
          </div>

          <ul className="space-y-3">
            {displayTopProducts.map((tp) => (
              <li key={tp.id} className="flex items-center gap-3">
                <div className="w-11 h-12 rounded-xl bg-cream border border-line overflow-hidden shrink-0 flex items-center justify-center">
                  {tp.thumb ? (
                    <img src={resolveMediaUrl(tp.thumb)} alt={tp.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <Package className="w-4 h-4 text-rose" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-ink truncate">{tp.title}</div>
                  <div className="text-[11px] text-muted">{tp.subtitle}</div>
                </div>
                <span className="text-xs font-semibold text-ink tabular-nums shrink-0">{formatINR(tp.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
