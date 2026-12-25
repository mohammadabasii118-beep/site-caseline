import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  CreditCard,
  Minus,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { calculateInstallmentSplit } from '../data/paymentMethods';
import type {
  CategoryId,
  PaymentMethodId,
  Product,
  ProductColor,
} from '../types/store';
import {
  formatPriceToman,
  getStockLabel,
  toPersianDigits,
} from '../utils/format';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';

interface ProductPageProps {
  product: Product | null;
  allProducts: Product[];
  initialColor: ProductColor | null;
  enabledPaymentIds: PaymentMethodId[];
  onBackHome: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    color: ProductColor,
    selectedModel: string,
    quantity: number
  ) => void;
  onOpenCart: () => void;
  getActiveColor: (product: Product) => ProductColor;
  onSelectCardColor: (productId: string, color: ProductColor) => void;
}

export function ProductPage({
  product,
  allProducts,
  initialColor,
  enabledPaymentIds,
  onBackHome,
  onSelectCategory,
  onOpenProduct,
  onAddToCart,
  onOpenCart,
  getActiveColor,
  onSelectCardColor,
}: ProductPageProps) {
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedColor(initialColor || product.colors[0]);
      setSelectedModel(product.compatibleModels[0] || 'عمومی');
      setQuantity(1);
      setJustAdded(false);
    }
  }, [product?.id]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          محصول مورد نظر پیدا نشد
        </h1>
        <p className="text-sm text-slate-500">
          ممکن است این محصول حذف شده باشد یا آدرس صفحه تغییر کرده باشد.
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به فروشگاه</span>
        </button>
      </div>
    );
  }

  const activeColor = selectedColor || initialColor || product.colors[0];
  const stockInfo = getStockLabel(product.stock);
  const isOutOfStock = product.stock <= 0;
  const displayDescription = product.fullDescription || product.description;
  const requiresModelChoice =
    product.category === 'case' || product.category === 'glass';

  const hasInstallment = enabledPaymentIds.some(
    (id) => id === 'snapppay' || id === 'torobpay' || id === 'digipay'
  );
  const { otherInstallment } = calculateInstallmentSplit(product.price, 4);

  const relatedProducts = allProducts
    .filter((item) => item.id !== product.id)
    .sort((a, b) => {
      const aSame = a.category === product.category ? 0 : 1;
      const bSame = b.category === product.category ? 0 : 1;
      return aSame - bSame;
    })
    .slice(0, 4);

  const handleAddClick = () => {
    onAddToCart(product, activeColor, selectedModel, quantity);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 3200);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-12">
      {/* Breadcrumb */}
      <nav
        aria-label="مسیر صفحه"
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-slate-500"
      >
        <button
          type="button"
          onClick={onBackHome}
          className="hover:text-blue-600 transition-colors cursor-pointer"
        >
          صفحه اصلی
        </button>
        <ChevronLeft className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <button
          type="button"
          onClick={() => onSelectCategory(product.category)}
          className="hover:text-blue-600 transition-colors cursor-pointer"
        >
          {product.categoryLabel}
        </button>
        <ChevronLeft className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <span className="text-slate-800 font-medium truncate max-w-[260px] sm:max-w-none">
          {product.name}
        </span>
      </nav>

      {/* Main Product Showcase */}
      <section className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Gallery */}
        <div className="lg:col-span-6 bg-[#E7EDF3] aspect-[4/3] lg:aspect-auto lg:min-h-[500px] overflow-hidden">
          <ProductVisual
            product={product}
            selectedColorHex={activeColor.hex}
          />
        </div>

        {/* Buy Box */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* Title & Price */}
            <div className="space-y-2.5">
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
                      ? 'text-blue-700 font-semibold'
                      : 'text-emerald-700 font-medium'
                  }
                >
                  {stockInfo.text}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                {product.name}
              </h1>

              <p className="text-sm text-slate-500 leading-relaxed">
                {product.description}
              </p>

              <div className="pt-2 space-y-1">
                <p className="text-2xl sm:text-[26px] font-bold text-blue-900 tabular-nums">
                  {formatPriceToman(product.price)}
                </p>
                {hasInstallment && !isOutOfStock && (
                  <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>
                      امکان خرید اقساطی در ۴ قسط حدود{' '}
                      <span className="font-semibold text-slate-800 tabular-nums">
                        {formatPriceToman(otherInstallment)}
                      </span>
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Color Selection */}
            <div className="space-y-2.5 pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-500 font-medium">انتخاب رنگ:</span>
                <span className="text-slate-900 font-semibold">
                  {activeColor.name}
                </span>
              </div>
              <div
                className="flex flex-wrap items-center gap-2.5"
                role="radiogroup"
                aria-label="انتخاب رنگ محصول"
              >
                {product.colors.map((color) => {
                  const active = color.name === activeColor.name;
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
                      className={`flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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

            {/* Compatible Model Selection */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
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
                      className={`h-9 px-3.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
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
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-3">
              {!isOutOfStock && (
                <div className="h-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center shrink-0">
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
                  <span className="w-9 text-center text-sm font-semibold tabular-nums text-slate-900">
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
                onClick={handleAddClick}
                className={`flex-1 h-12 px-5 rounded-lg text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  isOutOfStock
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white cursor-pointer'
                }`}
              >
                <ShoppingBag className="w-4 h-4" strokeWidth={1.9} />
                <span>
                  {isOutOfStock ? 'در حال حاضر ناموجود' : 'افزودن به سبد خرید'}
                </span>
              </button>
            </div>

            {justAdded && (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs sm:text-sm">
                <span className="text-emerald-800 font-medium inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  به سبد خرید شما اضافه شد
                </span>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="font-semibold text-emerald-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  مشاهده سبد و تسویه
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Description & Technical Specs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-5">
          <h2 className="text-lg font-bold text-slate-900">توضیحات کامل</h2>
          <p className="text-sm sm:text-[15px] text-slate-600 leading-8">
            {displayDescription}
          </p>

          {product.features.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                ویژگی‌های کلیدی
              </h3>
              <ul className="space-y-2 text-sm text-slate-600">
                {product.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check
                      className="w-4 h-4 text-blue-600 shrink-0 mt-1"
                      strokeWidth={2}
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-4 h-fit">
          <h2 className="text-lg font-bold text-slate-900">مشخصات فنی</h2>
          {product.specs && product.specs.length > 0 ? (
            <dl className="divide-y divide-slate-100">
              {product.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm"
                >
                  <dt className="text-slate-500 shrink-0">{spec.label}</dt>
                  <dd className="text-slate-900 font-medium text-left">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-slate-500">
              مشخصات تکمیلی این محصول به‌زودی اضافه می‌شود.
            </p>
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              محصولات مشابه و پیشنهادی
            </h2>
            <button
              type="button"
              onClick={onBackHome}
              className="text-xs sm:text-sm font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              مشاهده همه محصولات
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                selectedColor={getActiveColor(item)}
                onSelectColor={(color) => onSelectCardColor(item.id, color)}
                onOpenQuickView={onOpenProduct}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
