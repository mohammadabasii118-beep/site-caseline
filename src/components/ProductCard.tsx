import { Heart } from 'lucide-react';
import type { Product, ProductBrand, ProductColor } from '../types/store';
import {
  formatPriceToman,
  getStockLabel,
  toPersianDigits,
} from '../utils/format';
import {
  applyPartnerDiscount,
  getDisplayCardPrice,
  getProductDiscountPercent,
} from '../utils/productHelpers';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  selectedColor: ProductColor;
  preferredBrand?: ProductBrand | null;
  partnerDiscountPercent?: number;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  onSelectColor: (color: ProductColor) => void;
  onOpenQuickView: (product: Product) => void;
}

export function ProductCard({
  product,
  selectedColor,
  preferredBrand = null,
  partnerDiscountPercent = 0,
  isWishlisted = false,
  onToggleWishlist,
  onSelectColor,
  onOpenQuickView,
}: ProductCardProps) {
  const stockInfo = getStockLabel(product.stock);
  const discountPct = getProductDiscountPercent(product);
  const cardPrice = getDisplayCardPrice(product, preferredBrand);
  const hasPartnerPrice = partnerDiscountPercent > 0;
  const partnerAmount = hasPartnerPrice
    ? applyPartnerDiscount(cardPrice.amount, partnerDiscountPercent)
    : cardPrice.amount;
  const stockColorClass =
    stockInfo.tone === 'out'
      ? 'text-slate-400'
      : stockInfo.tone === 'low'
      ? 'text-blue-700'
      : 'text-slate-500';

  return (
    <article
      onClick={() => onOpenQuickView(product)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenQuickView(product);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`مشاهده جزئیات ${product.name}`}
      className="group bg-white rounded-xl border border-slate-200/90 overflow-hidden flex flex-col cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 hover:border-blue-300/85 hover:shadow-[0_14px_32px_-14px_rgba(30,58,138,0.2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
    >
      {/* Uniform 4:3 Studio Frame */}
      <div className="relative aspect-[4/3] w-full bg-[#E7EDF3] overflow-hidden">
        <ProductVisual
          product={product}
          selectedColorHex={selectedColor.hex}
          className={`transition-transform duration-500 ease-out group-hover:scale-[1.05] ${
            product.stock <= 0 ? 'opacity-65 grayscale-[30%]' : ''
          }`}
        />

        {/* Discount Percent Tag (only when originalPrice > price) */}
        {discountPct !== null && (
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-bold tabular-nums shadow-sm">
            {toPersianDigits(discountPct)}٪
          </span>
        )}

        {/* Wishlist Heart Button */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            aria-label={
              isWishlisted
                ? `حذف ${product.name} از علاقه‌مندی‌ها`
                : `افزودن ${product.name} به علاقه‌مندی‌ها`
            }
            aria-pressed={isWishlisted}
            className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90 shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              isWishlisted
                ? 'bg-white text-rose-600'
                : 'bg-white/90 hover:bg-white text-slate-500 hover:text-rose-600 hover:scale-105'
            }`}
          >
            <Heart
              key={isWishlisted ? 'liked' : 'unliked'}
              className={`w-4 h-4 ${isWishlisted ? 'animate-heart-pop' : ''}`}
              strokeWidth={1.9}
              fill={isWishlisted ? 'currentColor' : 'none'}
            />
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 flex flex-col flex-1 gap-2.5">
        {/* Quiet Unboxed Metadata */}
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>{product.categoryLabel}</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className={`font-medium ${stockColorClass}`}>
            {stockInfo.text}
          </span>
        </div>

        {/* Product Title */}
        <h3 className="text-[15px] sm:text-base font-semibold text-slate-900 leading-snug line-clamp-2 min-h-[2.6em]">
          {product.name}
        </h3>

        {/* Color Swatches & Price Footer */}
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
          <div
            className="flex items-center gap-1.5 pb-0.5"
            onClick={(e) => e.stopPropagation()}
            role="group"
            aria-label={`رنگ‌بندی ${product.name}`}
          >
            {product.colors.map((color) => {
              const isSelected = color.name === selectedColor.name;
              const isLight =
                color.hex.toUpperCase() === '#F8FAFC' ||
                color.hex.toUpperCase() === '#F1F5F9' ||
                color.hex.toUpperCase() === '#E2E8F0' ||
                color.hex.toUpperCase() === '#CBD5E1';
              return (
                <button
                  key={color.name}
                  type="button"
                  title={color.name}
                  aria-label={`انتخاب رنگ ${color.name}`}
                  aria-pressed={isSelected}
                  onClick={() => onSelectColor(color)}
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isSelected
                      ? 'ring-2 ring-blue-600 ring-offset-1 scale-105'
                      : 'hover:scale-110'
                  }`}
                >
                  <span
                    className={`w-3.5 h-3.5 rounded-full ${
                      isLight ? 'border border-slate-300' : ''
                    }`}
                    style={{ backgroundColor: color.hex }}
                  />
                </button>
              );
            })}
          </div>

          <div className="text-left leading-tight">
            {cardPrice.priceLabel && (
              <p className="text-[10px] font-medium text-blue-600 mb-0.5 whitespace-nowrap">
                {cardPrice.priceLabel}
              </p>
            )}
            {hasPartnerPrice ? (
              <>
                <div className="flex items-center justify-end gap-1.5">
                  <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded whitespace-nowrap">
                    همکاری
                  </span>
                  <p className="text-[11px] text-slate-400 line-through tabular-nums whitespace-nowrap">
                    {cardPrice.isRange
                      ? `از ${formatPriceToman(cardPrice.amount)}`
                      : formatPriceToman(cardPrice.amount)}
                  </p>
                </div>
                <p
                  className={`text-sm sm:text-[15px] font-bold tabular-nums whitespace-nowrap ${
                    product.stock <= 0 ? 'text-slate-400' : 'text-blue-700'
                  }`}
                >
                  {cardPrice.isRange
                    ? `از ${formatPriceToman(partnerAmount)}`
                    : formatPriceToman(partnerAmount)}
                </p>
              </>
            ) : (
              <>
                {discountPct !== null && product.originalPrice && !cardPrice.priceLabel && (
                  <p className="text-[11px] text-slate-400 line-through tabular-nums whitespace-nowrap">
                    {formatPriceToman(product.originalPrice)}
                  </p>
                )}
                <p
                  className={`text-sm sm:text-[15px] font-bold tabular-nums whitespace-nowrap ${
                    product.stock <= 0 ? 'text-slate-400' : 'text-blue-950'
                  }`}
                >
                  {cardPrice.isRange
                    ? `از ${formatPriceToman(cardPrice.amount)}`
                    : formatPriceToman(cardPrice.amount)}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
