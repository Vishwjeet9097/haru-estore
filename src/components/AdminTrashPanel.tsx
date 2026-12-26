import { useEffect, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { AdminTrashItem, TrashEntityType } from '../types';
import { adminFetchTrash } from '../utils/api';
import { showAppToast } from '../utils/toast';
import { AdminPagination } from './AdminPagination';

interface AdminTrashPanelProps {
  onRestoreItem: (type: TrashEntityType, id: string) => Promise<boolean>;
}

const FILTER_OPTIONS: Array<{ value: TrashEntityType | 'all'; label: string }> = [
  { value: 'all', label: 'All Deleted Records' },
  { value: 'products', label: 'Products' },
  { value: 'coupons', label: 'Coupons' },
  { value: 'posts', label: 'Blog Posts' },
  { value: 'customers', label: 'CRM Customers' },
  { value: 'tickets', label: 'Tickets' },
  { value: 'leads', label: 'Leads' },
  { value: 'redirects', label: 'Redirects' },
];

export function AdminTrashPanel({ onRestoreItem }: AdminTrashPanelProps) {
  const [filter, setFilter] = useState<TrashEntityType | 'all'>('all');
  const [items, setItems] = useState<AdminTrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = async (kind: TrashEntityType | 'all') => {
    setLoading(true);
    try {
      const res = await adminFetchTrash(kind);
      setItems(res.items);
    } catch (err) {
      showAppToast(err instanceof Error ? err.message : 'Could not load soft-deleted records.', {
        tone: 'error',
        title: 'Trash load failed',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load(filter);
  }, [filter]);

  const handleRestore = async (item: AdminTrashItem) => {
    const key = `${item.type}-${item.id}`;
    setRestoringKey(key);
    try {
      const ok = await onRestoreItem(item.type, item.id);
      if (ok) {
        setItems((prev) => prev.filter((x) => !(x.type === item.type && x.id === item.id)));
      }
    } finally {
      setRestoringKey(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-blush/40 border border-line p-4 flex items-start gap-3">
        <Trash2 className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
        <div className="text-xs text-ink/90 leading-relaxed">
          All deletions across Haru use database <strong>soft deletes</strong> (<code className="text-terracotta">deleted_at</code>). Records stay safely preserved in MySQL and can be restored anytime here.
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              setFilter(opt.value);
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs border cursor-pointer transition-colors ${
              filter === opt.value
                ? 'bg-ink text-white border-ink'
                : 'bg-card border-line text-muted hover:text-ink'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl bg-card border border-line p-10 text-center text-xs text-muted">
          Loading soft-deleted records…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-card border border-dashed border-line p-10 text-center text-xs text-muted">
          No soft-deleted records in this category.
        </div>
      ) : (
        <div className="rounded-2xl bg-card border border-line overflow-x-auto">
          <table className="w-full text-xs min-w-[600px]">
            <thead className="bg-cream/60 border-b border-line text-muted text-left">
              <tr>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Record</th>
                <th className="px-4 py-2.5 font-medium">Details</th>
                <th className="px-4 py-2.5 font-medium">Deleted at</th>
                <th className="px-4 py-2.5 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {items.slice((page - 1) * pageSize, page * pageSize).map((item) => {
                const key = `${item.type}-${item.id}`;
                return (
                  <tr key={key}>
                    <td className="px-4 py-3 capitalize font-medium text-terracotta">{item.type}</td>
                    <td className="px-4 py-3 font-medium text-ink">{item.title}</td>
                    <td className="px-4 py-3 text-muted">{item.subtitle}</td>
                    <td className="px-4 py-3 text-muted tabular-nums">
                      {item.deletedAt ? new Date(item.deletedAt).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={restoringKey === key}
                        onClick={() => handleRestore(item)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-olive text-white text-[11px] font-medium cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{restoringKey === key ? 'Restoring…' : 'Restore'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminPagination
        totalItems={items.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        label="deleted records"
      />
    </div>
  );
}
