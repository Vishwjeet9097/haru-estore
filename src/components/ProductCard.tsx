import { Heart } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../utils/storage';
import { resolveMediaUrl } from '../utils/apiBase';
import { getSoftBgForIndex } from '../utils/theme';
import { StationeryArt } from './StationeryArt';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  inCart?: boolean;
  colorIndex?: number;
  onOpenProduct: (slug: string) => void;
  onAddToCart?: (productId: string) => void;
  onOpenCart?: () => void;
  onToggleWishlist: (productId: string) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  colorIndex = 0,
  onOpenProduct,
  onToggleWishlist,
}: ProductCardProps) {
  const pastelBg = getSoftBgForIndex(colorIndex);
  const effectivePrice =
    product.salePrice && product.salePrice > 0 && product.salePrice < product.price
      ? product.salePrice
      : product.price;

  return (
    <article
      role="link"
      tabIndex={0}
      onClick={() => onOpenProduct(product.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenProduct(product.slug);
        }
      }}
      className="group bg-surface rounded-[16px] border border-border-token shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-hover)] hover:-translate-y-1 transition-[transform,box-shadow] duration-200 motion-reduce:transition-none overflow-hidden flex flex-col h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {/* 7:8 pastel picture stage with soft centre glow & uncropped contain image */}
      <div
        className="relative aspect-[7/8] w-full p-3 flex items-center justify-center overflow-hidden"
        style={{
          background: `radial-gradient(circle at 50% 50%, var(--theme-surface) 0%, ${pastelBg} 72%)`,
        }}
      >
        {product.imageUrl ? (
          <img
            src={resolveMediaUrl(product.imageUrl)}
            alt={product.imageAlt || product.title}
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain rounded-[10px] select-none transition-transform duration-200 group-hover:scale-[1.02] motion-reduce:transition-none drop-shadow-[0_10px_18px_rgba(61,48,40,0.16)]"
          />
        ) : (
          <StationeryArt variant={product.art} />
        )}

        {/* NEW pill top-left ONLY for new products */}
        {product.isNew && (
          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-primary text-primary-text text-[10px] font-semibold tracking-wide uppercase shadow-sm">
            NEW
          </span>
        )}
      </div>

      {/* Compact card footer: 1-line title, price, heart bottom-right */}
      <div className="px-3 py-2.5 flex flex-col gap-1 border-t border-border-token/70 flex-1">
        <h3 className="text-[13px] font-semibold text-text truncate leading-snug group-hover:text-primary transition-colors">
          {product.title}
        </h3>

        <div className="mt-auto flex items-center justify-between gap-2 pt-0.5">
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-[13px] font-semibold text-text tabular-nums">
              {product.isFree ? 'Free' : formatINR(effectivePrice)}
            </span>
            {product.salePrice && product.salePrice > 0 && product.salePrice < product.price && !product.isFree && (
              <span className="text-[11px] text-muted line-through tabular-nums truncate">
                {formatINR(product.price)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
            aria-pressed={isWishlisted}
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isWishlisted
                ? 'bg-primary text-primary-text'
                : 'bg-background text-muted hover:text-primary hover:bg-soft-1'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-current' : ''}`} strokeWidth={1.9} />
          </button>
        </div>
      </div>
    </article>
  );
}
