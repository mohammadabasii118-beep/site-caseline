import type { Product, ProductColor } from '../types/store';
import { formatPriceToman, getStockLabel } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  selectedColor: ProductColor;
  onSelectColor: (color: ProductColor) => void;
  onOpenQuickView: (product: Product) => void;
}

export function ProductCard({
  product,
  selectedColor,
  onSelectColor,
  onOpenQuickView,
}: ProductCardProps) {
  const stockInfo = getStockLabel(product.stock);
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
      className="group bg-white rounded-xl border border-slate-200/90 overflow-hidden flex flex-col cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300/80 hover:shadow-[0_10px_28px_-12px_rgba(30,58,138,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
    >
      {/* Uniform 4:3 Studio Frame */}
      <div className="relative aspect-[4/3] w-full bg-[#E7EDF3] overflow-hidden">
        <ProductVisual
          product={product}
          selectedColorHex={selectedColor.hex}
          className={`transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
            product.stock <= 0 ? 'opacity-65 grayscale-[30%]' : ''
          }`}
        />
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
        <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-1.5"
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

          <p
            className={`text-sm sm:text-[15px] font-bold tabular-nums whitespace-nowrap ${
              product.stock <= 0 ? 'text-slate-400' : 'text-blue-950'
            }`}
          >
            {formatPriceToman(product.price)}
          </p>
        </div>
      </div>
    </article>
  );
}
