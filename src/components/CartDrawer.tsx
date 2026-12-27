import { Trash2, X } from 'lucide-react';
import { AppState } from '../types';
import { resolveMediaUrl } from '../utils/apiBase';
import { formatINR } from '../utils/storage';
import { StationeryArt } from './StationeryArt';
import { CartDrawerSkeleton, SkeletonImage } from './Skeletons';

interface CartDrawerProps {
  open: boolean;
  loading?: boolean;
  state: AppState;
  onClose: () => void;
  onRemoveItem: (productId: string) => void;
  onProceedCheckout: () => void;
}

export function CartDrawer({
  open,
  loading = false,
  state,
  onClose,
  onRemoveItem,
  onProceedCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const lines = state.cart
    .map((ci) => {
      const product = state.products.find((p) => p.id === ci.productId);
      return product ? { ...ci, product } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const subtotal = lines.reduce((sum, l) => sum + l.product.price, 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="fixed inset-0 bg-ink/35 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-card border-l border-line h-full flex flex-col shadow-2xl animate-fade-soft">
        <div className="px-6 py-5 border-b border-line flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">Your bag</h2>
            <p className="text-xs text-muted tabular-nums">
              {lines.length} digital {lines.length === 1 ? 'edition' : 'editions'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="w-10 h-10 rounded-full flex items-center justify-center text-muted hover:bg-cream hover:text-ink cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {loading && lines.length === 0 ? (
            <CartDrawerSkeleton rows={2} />
          ) : lines.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-display text-xl text-ink">Your bag is quiet right now</p>
              <p className="text-sm text-muted">Add a 2027 calendar, planner, or story e-book to begin.</p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-cream border border-line text-sm text-ink cursor-pointer"
              >
                Continue browsing
              </button>
            </div>
          ) : (
            lines.map(({ product }) => (
              <div key={product.id} className="flex gap-4 pb-4 border-b border-line/70 last:border-0">
                <div className={`w-20 h-20 rounded-2xl ${product.accentBg} border border-line/60 shrink-0 overflow-hidden flex items-center justify-center`}>
                  <SkeletonImage
                    src={product.imageUrl ? resolveMediaUrl(product.imageUrl) : undefined}
                    alt={product.title}
                    sticker="planner"
                    stickerSize={32}
                    className="w-full h-full object-cover select-none"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-ink leading-snug line-clamp-2">{product.title}</div>
                      <div className="text-xs text-muted mt-0.5">{product.format}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(product.id)}
                      aria-label={`Remove ${product.title}`}
                      className="text-muted hover:text-terracotta p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-muted">Personal copy · 1 licence</span>
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {formatINR(product.price)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {lines.length > 0 && (
          <div className="px-6 py-5 border-t border-line bg-cream/60 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal</span>
              <span className="text-lg font-semibold text-ink tabular-nums">{formatINR(subtotal)}</span>
            </div>
            <p className="text-xs text-muted">
              Coupons (try <span className="font-medium text-ink">HARU10</span>) and optional GST details are applied at checkout.
            </p>
            <button
              type="button"
              onClick={onProceedCheckout}
              className="w-full py-3.5 rounded-full bg-terracotta text-white text-sm font-medium hover:bg-terracotta-dark transition-colors cursor-pointer shadow-sm"
            >
              Proceed to checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
