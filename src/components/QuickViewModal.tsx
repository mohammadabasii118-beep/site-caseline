import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { Product, ProductColor } from '../types/store';
import {
  formatPriceToman,
  getStockLabel,
  toPersianDigits,
} from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface QuickViewModalProps {
  product: Product | null;
  initialColor: ProductColor | null;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    color: ProductColor,
    selectedModel: string,
    quantity: number
  ) => void;
}

export function QuickViewModal({
  product,
  initialColor,
  onClose,
  onAddToCart,
}: QuickViewModalProps) {
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);

  useEffect(() => {
    if (product) {
      setSelectedColor(initialColor || product.colors[0]);
      setSelectedModel(product.compatibleModels[0] || 'عمومی');
      setQuantity(1);
    }
  }, [product, initialColor]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  if (!product || !selectedColor) {
    return null;
  }

  const stockInfo = getStockLabel(product.stock);
  const isOutOfStock = product.stock <= 0;
  const displayDescription = product.fullDescription || product.description;
  const requiresModelChoice =
    product.category === 'case' || product.category === 'glass';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-detail-title"
      onClick={onClose}
    >
      <div
        className="animate-modal-in relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن پنجره جزئیات محصول"
          className="absolute top-3 left-3 z-20 w-9 h-9 rounded-lg bg-white/90 hover:bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200/80 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Large Product Visual Column */}
        <div className="md:col-span-6 aspect-[4/3] md:aspect-auto md:min-h-[520px] bg-[#E7EDF3] overflow-hidden md:sticky md:top-0">
          <ProductVisual
            product={product}
            selectedColorHex={selectedColor.hex}
          />
        </div>

        {/* Details & Purchase Module Column */}
        <div className="md:col-span-6 p-5 sm:p-7 flex flex-col gap-5">
          {/* Header Info */}
          <div className="space-y-2 pl-8 md:pl-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{product.categoryLabel}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                className={
                  isOutOfStock
                    ? 'text-slate-400 font-medium'
                    : stockInfo.tone === 'low'
                    ? 'text-blue-700 font-medium'
                    : 'text-slate-600 font-medium'
                }
              >
                {stockInfo.text}
              </span>
            </div>

            <h2
              id="product-detail-title"
              className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug"
            >
              {product.name}
            </h2>

            <p className="text-lg sm:text-xl font-bold text-blue-900 tabular-nums pt-0.5">
              {formatPriceToman(product.price)}
            </p>
          </div>

          {/* Interactive Color Swatches with Visible Names */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">انتخاب رنگ:</span>
              <span className="text-slate-900 font-semibold">
                {selectedColor.name}
              </span>
            </div>
            <div
              className="flex flex-wrap items-center gap-2.5"
              role="radiogroup"
              aria-label="انتخاب رنگ محصول"
            >
              {product.colors.map((color) => {
                const active = color.name === selectedColor.name;
                const isLight =
                  color.hex.toUpperCase() === '#F8FAFC' ||
                  color.hex.toUpperCase() === '#F1F5F9' ||
                  color.hex.toUpperCase() === '#E2E8F0' ||
                  color.hex.toUpperCase() === '#CBD5E1';
                return (
                  <button
                    key={color.name}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedColor(color)}
                    className={`group flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-full border text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'border-blue-600 bg-blue-50/80 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        isLight ? 'border border-slate-300' : ''
                      }`}
                      style={{ backgroundColor: color.hex }}
                    >
                      {active && (
                        <Check
                          className={`w-3.5 h-3.5 ${
                            isLight ? 'text-slate-800' : 'text-white'
                          }`}
                          strokeWidth={2.5}
                        />
                      )}
                    </span>
                    <span className="whitespace-nowrap">{color.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Phone Model Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 font-medium">
                {requiresModelChoice
                  ? 'انتخاب مدل گوشی:'
                  : 'مدل دستگاه سازگار:'}
              </span>
              <span className="text-slate-900 font-semibold">
                {selectedModel}
              </span>
            </div>
            <div
              className="flex flex-wrap items-center gap-2"
              role="radiogroup"
              aria-label="انتخاب مدل گوشی"
            >
              {product.compatibleModels.map((model) => {
                const active = model === selectedModel;
                return (
                  <button
                    key={model}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedModel(model)}
                    className={`h-9 px-3.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {model}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Add to Cart */}
          <div className="flex items-center gap-3 pt-1">
            {!isOutOfStock && (
              <div className="h-11 rounded-lg border border-slate-200 bg-slate-50 flex items-center shrink-0">
                <button
                  type="button"
                  aria-label="افزایش تعداد"
                  disabled={quantity >= product.stock}
                  onClick={() =>
                    setQuantity((prev) => Math.min(product.stock, prev + 1))
                  }
                  className="w-10 h-full flex items-center justify-center text-slate-700 hover:text-blue-600 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums text-slate-900">
                  {toPersianDigits(quantity)}
                </span>
                <button
                  type="button"
                  aria-label="کاهش تعداد"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  className="w-10 h-full flex items-center justify-center text-slate-700 hover:text-blue-600 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                onAddToCart(product, selectedColor, selectedModel, quantity);
                onClose();
              }}
              className={`flex-1 h-11 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                isOutOfStock
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white cursor-pointer'
              }`}
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.85} />
              <span>
                {isOutOfStock ? 'در حال حاضر ناموجود' : 'افزودن به سبد خرید'}
              </span>
            </button>
          </div>

          {/* Full Description */}
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">توضیحات محصول</h3>
            <p className="text-sm text-slate-600 leading-7">
              {displayDescription}
            </p>
            <ul className="space-y-1.5 pt-1 text-sm text-slate-600">
              {product.features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Check
                    className="w-4 h-4 text-blue-600 shrink-0 mt-0.5"
                    strokeWidth={2}
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Technical Specifications */}
          {product.specs && product.specs.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">مشخصات فنی</h3>
              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/60 overflow-hidden">
                {product.specs.map((spec) => (
                  <div
                    key={spec.label}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm"
                  >
                    <dt className="text-slate-500 shrink-0">{spec.label}</dt>
                    <dd className="text-slate-900 font-medium text-left">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
