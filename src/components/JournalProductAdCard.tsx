import React, { useState } from 'react';
import { Eye, ShoppingBag, Sparkles, X } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../utils/storage';
import { resolveMediaUrl } from '../utils/apiBase';
import { CuteSticker } from './CuteStickers';
import { showAppToast } from '../utils/toast';
import { SkeletonImage } from './Skeletons';

interface JournalProductAdCardProps {
  product: Product | null | undefined;
  variant?: 'sticky' | 'inline' | 'mobile-bar';
  onAddToCart: (productId: string) => void;
  onBuyNow: (productId: string) => void;
  onPreview: (slug: string) => void;
  onAdClick?: () => void;
}

/**
 * Reusable "From our store" product ad card for Journal articles.
 * Automatically hides if the linked product is unpublished, inactive, or deleted.
 */
export function JournalProductAdCard({
  product,
  variant = 'inline',
  onAddToCart,
  onBuyNow,
  onPreview,
  onAdClick,
}: JournalProductAdCardProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!product || !product.active || product.publishStatus === 'draft' || dismissed) {
    return null;
  }

  const price = product.salePrice ?? product.price;
  const benefits = (product.whatsIncluded && product.whatsIncluded.length > 0
    ? product.whatsIncluded
    : product.tags || []
  ).slice(0, 3);

  const handleAdd = () => {
    onAdClick?.();
    onAddToCart(product.id);
    showAppToast(`Added "${product.title}" to your bag!`, {
      sticker: 'bear',
      title: 'Yay, added to bag',
    });
  };

  const handleBuy = () => {
    onAdClick?.();
    onBuyNow(product.id);
  };

  const handlePreview = () => {
    onAdClick?.();
    onPreview(product.slug);
  };

  if (variant === 'mobile-bar') {
    return (
      <div className="fixed inset-x-3 bottom-3 z-40 lg:hidden rounded-2xl bg-card/95 backdrop-blur border border-line shadow-[0_14px_40px_rgba(61,48,40,0.2)] p-3 flex items-center gap-3 animate-fade-soft">
        <div className="w-11 h-11 rounded-xl bg-cream shrink-0 overflow-hidden">
          <SkeletonImage
            src={product.imageUrl ? resolveMediaUrl(product.squareThumbUrl || product.imageUrl) : undefined}
            alt={product.imageAlt || product.title}
            sticker="sparkle"
            stickerSize={20}
            className="w-11 h-11 rounded-xl object-contain bg-cream"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-terracotta">From our store</div>
          <div className="text-xs font-semibold text-ink truncate">{product.title}</div>
          <div className="text-[11px] font-bold text-ink tabular-nums">{formatINR(price)}</div>
        </div>
        <button
          type="button"
          onClick={handleBuy}
          className="px-3.5 py-2 rounded-full bg-terracotta text-white text-[11px] font-semibold shrink-0 cursor-pointer"
        >
          Buy now
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss product bar"
          className="p-1 text-muted hover:text-ink cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`group relative rounded-[24px] bg-[#FFFBF7] border border-line shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] transition-all p-5 space-y-4 ${
        variant === 'sticky' ? 'sticky top-24' : 'my-8'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blush/70 border border-terracotta/20 text-[10px] font-semibold uppercase tracking-wider text-terracotta">
          <Sparkles className="w-3 h-3" />
          From our store
        </span>
        <div className="transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-6">
          <CuteSticker kind="bear" size={30} />
        </div>
      </div>

      <div className={`grid gap-4 ${variant === 'inline' ? 'sm:grid-cols-12 items-center' : 'grid-cols-1'}`}>
        <div className={`${variant === 'inline' ? 'sm:col-span-4' : ''} rounded-2xl bg-cream border border-line/60 p-2 min-h-[140px] flex items-center justify-center overflow-hidden`}>
          <SkeletonImage
            src={product.imageUrl ? resolveMediaUrl(product.imageUrl) : undefined}
            alt={product.imageAlt || product.title}
            sticker="bear"
            stickerSize={40}
            className="w-full max-h-48 object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>

        <div className={`${variant === 'inline' ? 'sm:col-span-8' : ''} space-y-3`}>
          <div>
            <h3 className="font-display text-lg font-semibold text-ink leading-snug">{product.title}</h3>
            <p className="text-sm font-bold text-terracotta mt-1 tabular-nums">{formatINR(price)}</p>
          </div>

          {benefits.length > 0 && (
            <ul className="space-y-1 text-xs text-muted">
              {benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-olive font-bold">✓</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleBuy}
              className="flex-1 min-w-[100px] py-2 px-4 rounded-full bg-terracotta text-white text-xs font-semibold hover:bg-terracotta-dark transition-colors cursor-pointer"
            >
              Buy now
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-full bg-cream border border-line text-xs font-medium text-ink hover:border-terracotta cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
            <button
              type="button"
              onClick={handlePreview}
              className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-full bg-card border border-line text-xs text-muted hover:text-ink cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
