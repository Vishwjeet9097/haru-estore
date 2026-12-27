import { useMemo, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  Edit3,
  Plus,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import { CategorySlug, Order, Product, PublishStatus } from '../types';
import { formatINR } from '../utils/storage';
import { resolveMediaUrl } from '../utils/apiBase';
import { AdminPagination } from './AdminPagination';
import { StationeryArt } from './StationeryArt';

const CATEGORY_LABELS: Record<CategorySlug, string> = {
  'kids-learning': 'Kids Learning',
  'calendars-2027': '2027 Calendars',
  planners: 'Planners',
  ebooks: 'E-books',
  printables: 'Printables',
  bundles: 'Bundles',
  stickers: 'Stickers',
};

const STATUS_BADGE: Record<PublishStatus, string> = {
  published: 'bg-sage/60 text-olive',
  draft: 'bg-softyellow/70 text-[#6F5414]',
  scheduled: 'bg-blush/80 text-terracotta',
  archived: 'bg-[#E9E2DC] text-muted',
};

interface AdminProductsListProps {
  products: Product[];
  orders: Order[];
  onAddNew: () => void;
  onEdit: (product: Product) => void;
  onDuplicate: (productId: string) => void;
  onToggleFree?: (product: Product) => void;
  onDelete: (productId: string) => void;
  onBulkAction: (ids: string[], action: 'publish' | 'archive' | 'draft' | 'delete') => void;
  onExportCsv: (rows: Product[]) => void;
}

type SortKey = 'updated' | 'title' | 'price' | 'sales' | 'status';

export function AdminProductsList({
  products,
  orders,
  onAddNew,
  onEdit,
  onDuplicate,
  onToggleFree,
  onDelete,
  onBulkAction,
  onExportCsv,
}: AdminProductsListProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | CategorySlug>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const salesByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders) {
      if (order.status !== 'paid') continue;
      for (const item of order.items) {
        map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
      }
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (statusFilter !== 'all' && p.publishStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q)) ||
        (p.language || '').toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortBy === 'price') cmp = a.price - b.price;
      else if (sortBy === 'sales') cmp = (salesByProduct.get(a.id) || 0) - (salesByProduct.get(b.id) || 0);
      else if (sortBy === 'status') cmp = a.publishStatus.localeCompare(b.publishStatus);
      else {
        const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        cmp = ta - tb;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [products, search, catFilter, statusFilter, sortBy, sortDir, salesByProduct]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allOnPageSelected = pageItems.length > 0 && pageItems.every((p) => selectedIds.includes(p.id));
  const toggleSelectPage = () => {
    if (allOnPageSelected) {
      const pageSet = new Set(pageItems.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageItems.map((p) => p.id)])));
    }
  };

  const handleSort = (key: SortKey) => {
    if (sortBy === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(key);
      setSortDir(key === 'title' ? 'asc' : 'desc');
    }
  };

  const formatUpdated = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const requestDelete = (id: string) => {
    if (confirmDeleteId === id) {
      setConfirmDeleteId(null);
      onDelete(id);
    } else {
      setConfirmDeleteId(id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search title, slug, tag…"
            className="w-full rounded-full bg-card border border-line pl-9 pr-4 py-2 text-xs focus:outline-none focus:border-terracotta"
          />
        </div>

        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value as 'all' | CategorySlug);
            setPage(1);
          }}
          aria-label="Filter by category"
          className="rounded-full bg-card border border-line px-3.5 py-2 text-xs"
        >
          <option value="all">All categories</option>
          {Object.entries(CATEGORY_LABELS).map(([val, label]) => (
            <option key={val} value={val}>{label}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | PublishStatus);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="rounded-full bg-card border border-line px-3.5 py-2 text-xs"
        >
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="archived">Archived</option>
        </select>

        <select
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [k, d] = e.target.value.split(':') as [SortKey, 'asc' | 'desc'];
            setSortBy(k);
            setSortDir(d);
          }}
          aria-label="Sort products"
          className="rounded-full bg-card border border-line px-3.5 py-2 text-xs"
        >
          <option value="updated:desc">Newest updated</option>
          <option value="title:asc">Title A–Z</option>
          <option value="price:desc">Price high–low</option>
          <option value="price:asc">Price low–high</option>
          <option value="sales:desc">Most sales</option>
          <option value="status:asc">Status</option>
        </select>

        <button
          type="button"
          onClick={() => onExportCsv(filtered)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-card border border-line text-xs font-medium hover:border-terracotta cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>CSV ({filtered.length})</span>
        </button>

        <button
          type="button"
          onClick={onAddNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-[#B85E48] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add product</span>
        </button>
      </div>

      {/* Bulk action bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-2xl bg-[#3D3028] text-[#FAF5F1] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium">{selectedIds.length} selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onBulkAction(selectedIds, 'publish');
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sage text-[#2B231E] font-medium cursor-pointer"
            >
              <Send className="w-3 h-3" aria-hidden="true" />
              <span>Publish</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onBulkAction(selectedIds, 'archive');
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/15 hover:bg-white/25 font-medium cursor-pointer"
            >
              <Archive className="w-3 h-3" aria-hidden="true" />
              <span>Archive</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1 text-[#FAF5F1]/75 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Desktop table */}
      <div className="hidden md:block rounded-[24px] bg-card border border-line overflow-x-auto shadow-[var(--shadow-soft)]">
        <table className="w-full text-sm min-w-[780px]">
          <thead className="bg-cream/60 border-b border-line text-xs text-muted text-left">
            <tr>
              <th className="px-4 py-3.5 w-10">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleSelectPage}
                  aria-label="Select all products on page"
                  className="accent-terracotta"
                />
              </th>
              <th className="px-4 py-3.5 font-medium">
                <button type="button" onClick={() => handleSort('title')} className="hover:text-ink cursor-pointer">Product</button>
              </th>
              <th className="px-4 py-3.5 font-medium">Category</th>
              <th className="px-4 py-3.5 font-medium text-right">
                <button type="button" onClick={() => handleSort('price')} className="hover:text-ink cursor-pointer">Price</button>
              </th>
              <th className="px-4 py-3.5 font-medium">
                <button type="button" onClick={() => handleSort('status')} className="hover:text-ink cursor-pointer">Status</button>
              </th>
              <th className="px-4 py-3.5 font-medium text-right">
                <button type="button" onClick={() => handleSort('sales')} className="hover:text-ink cursor-pointer">Sales</button>
              </th>
              <th className="px-4 py-3.5 font-medium">
                <button type="button" onClick={() => handleSort('updated')} className="hover:text-ink cursor-pointer">Updated</button>
              </th>
              <th className="px-4 py-3.5 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {pageItems.map((p) => {
              const sales = salesByProduct.get(p.id) || 0;
              return (
                <tr key={p.id} className="hover:bg-cream/40 transition-colors">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleSelect(p.id)}
                      aria-label={`Select ${p.title}`}
                      className="accent-terracotta"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-12 rounded-lg overflow-hidden shrink-0 border border-line/70 flex items-center justify-center ${p.accentBg}`}>
                        {p.imageUrl || p.squareThumbUrl ? (
                          <img src={resolveMediaUrl(p.squareThumbUrl || p.imageUrl)} alt={p.imageAlt || p.title} className="w-full h-full object-contain" />
                        ) : (
                          <StationeryArt variant={p.art} compact />
                        )}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          className="font-semibold text-ink hover:text-terracotta text-left truncate max-w-[260px] block cursor-pointer"
                        >
                          {p.title}
                        </button>
                        <span className="text-[11px] text-muted">{p.pages} pages · {p.format}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">{CATEGORY_LABELS[p.category] || p.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold text-ink">
                    {p.salePrice && p.salePrice > 0 && p.salePrice < p.price ? (
                      <div>
                        <span className="text-terracotta">{formatINR(p.salePrice)}</span>
                        <span className="block text-[10px] text-muted line-through font-normal">{formatINR(p.price)}</span>
                      </div>
                    ) : (
                      formatINR(p.price)
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium capitalize ${STATUS_BADGE[p.publishStatus] || STATUS_BADGE.draft}`}>
                      {p.publishStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs text-ink">{sales}</td>
                  <td className="px-4 py-3 text-xs text-muted tabular-nums whitespace-nowrap">{formatUpdated(p.updatedAt)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {onToggleFree && (
                        <button
                          type="button"
                          onClick={() => onToggleFree(p)}
                          title={p.isFree ? 'Switch back to paid price' : 'Make this product a freebie'}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                            p.isFree
                              ? 'bg-sage/70 border-olive/40 text-olive'
                              : 'bg-card border-line text-muted hover:text-ink hover:border-olive/50'
                          }`}
                        >
                          <span>{p.isFree ? 'Free ✓' : 'Make Free'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cream border border-line text-[11px] font-medium text-ink hover:border-terracotta cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(p.id)}
                        title="Duplicate"
                        aria-label={`Duplicate ${p.title}`}
                        className="p-1.5 rounded-full bg-cream border border-line text-muted hover:text-ink cursor-pointer"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => requestDelete(p.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                          confirmDeleteId === p.id
                            ? 'bg-terracotta text-white border-terracotta'
                            : 'bg-card border-line text-terracotta hover:bg-blush/50'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>{confirmDeleteId === p.id ? 'Confirm?' : 'Delete'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {pageItems.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted">
                  No products match your search or filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile card view */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {pageItems.map((p) => {
          const sales = salesByProduct.get(p.id) || 0;
          return (
            <div key={p.id} className="rounded-2xl bg-card border border-line p-4 space-y-3 shadow-[var(--shadow-soft)]">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(p.id)}
                  onChange={() => toggleSelect(p.id)}
                  aria-label={`Select ${p.title}`}
                  className="mt-1 accent-terracotta"
                />
                <div className={`w-12 h-15 rounded-xl overflow-hidden shrink-0 border border-line flex items-center justify-center ${p.accentBg}`}>
                  {p.imageUrl || p.squareThumbUrl ? (
                    <img src={resolveMediaUrl(p.squareThumbUrl || p.imageUrl)} alt={p.imageAlt || p.title} className="w-full h-full object-contain" />
                  ) : (
                    <StationeryArt variant={p.art} compact />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="font-semibold text-sm text-ink leading-snug">{p.title}</div>
                  <div className="text-[11px] text-muted">{CATEGORY_LABELS[p.category]} · {p.pages}p</div>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-xs font-semibold text-ink tabular-nums">{formatINR(p.salePrice || p.price)}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium capitalize ${STATUS_BADGE[p.publishStatus] || STATUS_BADGE.draft}`}>
                      {p.publishStatus}
                    </span>
                    <span className="text-[10px] text-muted tabular-nums">{sales} sales</span>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line/60">
                <button type="button" onClick={() => onEdit(p)} className="flex-1 py-1.5 rounded-full bg-terracotta text-white text-xs font-medium cursor-pointer">Edit</button>
                {onToggleFree && (
                  <button
                    type="button"
                    onClick={() => onToggleFree(p)}
                    className={`px-3 py-1.5 rounded-full text-xs border cursor-pointer ${
                      p.isFree ? 'bg-sage/70 border-olive/40 text-olive font-medium' : 'bg-card border-line text-muted'
                    }`}
                  >
                    {p.isFree ? 'Free ✓' : 'Make Free'}
                  </button>
                )}
                <button type="button" onClick={() => onDuplicate(p.id)} className="px-3.5 py-1.5 rounded-full bg-cream border border-line text-xs text-ink cursor-pointer">Duplicate</button>
                <button
                  type="button"
                  onClick={() => requestDelete(p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer ${
                    confirmDeleteId === p.id ? 'bg-terracotta text-white border-terracotta' : 'bg-card border-line text-terracotta'
                  }`}
                >
                  {confirmDeleteId === p.id ? 'Confirm?' : 'Delete'}
                </button>
              </div>
            </div>
          );
        })}
        {pageItems.length === 0 && (
          <div className="rounded-2xl bg-card border border-line p-8 text-center text-sm text-muted">
            No products match your search or filters.
          </div>
        )}
      </div>

      <AdminPagination
        totalItems={filtered.length}
        page={safePage}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        label="products"
      />
    </div>
  );
}
