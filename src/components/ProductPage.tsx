import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  Minus,
  PackagePlus,
  Plus,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { formatOrderDateFa } from '../data/discounts';
import { calculateInstallmentSplit } from '../data/paymentMethods';
import type {
  CategoryId,
  PaymentMethodId,
  Product,
  ProductBrand,
  ProductColor,
  ProductReview,
  StockAlert,
} from '../types/store';
import type { PublicUserAccount } from '../utils/api';
import {
  formatPriceToman,
  getStockLabel,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/format';
import {
  applyPartnerDiscount,
  getActivePartnerDiscount,
  getBundleSuggestions,
  getEffectiveStock,
  getModelUnitPrice,
  getProductDiscountPercent,
  getProductGallery,
  hasDualPricing,
  isNumericModelList,
  normalizeBrandFilter,
} from '../utils/productHelpers';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';

interface ProductPageProps {
  product: Product | null;
  allProducts: Product[];
  initialColor: ProductColor | null;
  preferredBrand?: ProductBrand | null;
  enabledPaymentIds: PaymentMethodId[];
  isWishlisted: boolean;
  wishlistIds: string[];
  approvedReviews: ProductReview[];
  currentUser: PublicUserAccount | null;
  onToggleWishlist: (productId: string) => void;
  onSubmitReview: (review: ProductReview) => void;
  onSubmitStockAlert: (alert: StockAlert) => void;
  onBackHome: () => void;
  onSelectCategory: (categoryId: CategoryId) => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    color: ProductColor,
    selectedModel: string,
    quantity: number,
    selectedDesign?: string
  ) => void;
  onOpenCart: () => void;
  getActiveColor: (product: Product) => ProductColor;
  onSelectCardColor: (productId: string, color: ProductColor) => void;
}

export function ProductPage({
  product,
  allProducts,
  initialColor,
  preferredBrand = null,
  enabledPaymentIds,
  isWishlisted,
  wishlistIds,
  approvedReviews,
  currentUser,
  onToggleWishlist,
  onSubmitReview,
  onSubmitStockAlert,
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
  const [selectedDesign, setSelectedDesign] = useState<string>('');
  const [activeBrandTab, setActiveBrandTab] = useState<
    'iPhone' | 'Samsung' | 'Xiaomi' | null
  >(null);
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  // Gallery & Lightbox
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  // Back-in-stock alert form
  const [isAlertFormOpen, setIsAlertFormOpen] = useState(false);
  const [alertMobile, setAlertMobile] = useState('');
  const [alertError, setAlertError] = useState<string | null>(null);
  const [alertSubmittedKey, setAlertSubmittedKey] = useState<string | null>(
    null
  );

  // Bundle quick-add feedback
  const [addedBundleId, setAddedBundleId] = useState<string | null>(null);

  // Review form
  const [reviewRating, setReviewRating] = useState<number>(5);
  const [reviewAuthor, setReviewAuthor] = useState<string>('');
  const [reviewComment, setReviewComment] = useState<string>('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (product) {
      if (product.colors.length > 0) {
        const matchedInitial =
          initialColor && product.colors.some((c) => c.name === initialColor.name)
            ? initialColor
            : product.colors[0];
        setSelectedColor(matchedInitial);
      } else {
        setSelectedColor(null);
      }
      const brandKeys: Array<'iPhone' | 'Samsung' | 'Xiaomi'> = [
        'iPhone',
        'Samsung',
        'Xiaomi',
      ].filter(
        (k) =>
          (product.modelsByBrand?.[k as 'iPhone' | 'Samsung' | 'Xiaomi']
            ?.length ?? 0) > 0
      ) as Array<'iPhone' | 'Samsung' | 'Xiaomi'>;
      if (brandKeys.length > 0) {
        const urlBrand =
          typeof window !== 'undefined'
            ? normalizeBrandFilter(
                new URLSearchParams(window.location.search).get('brand')
              )
            : null;
        const targetBrand = preferredBrand ?? urlBrand;
        const initialBrand =
          targetBrand &&
          targetBrand !== 'General' &&
          brandKeys.includes(targetBrand)
            ? targetBrand
            : brandKeys[0];
        setActiveBrandTab(initialBrand);
        setSelectedModel(
          product.modelsByBrand?.[initialBrand]?.[0] ||
            product.compatibleModels[0] ||
            ''
        );
      } else {
        setActiveBrandTab(null);
        setSelectedModel(product.compatibleModels[0] || '');
      }
      setSelectedDesign(product.designOptions?.[0] || '');
      setQuantity(1);
      setJustAdded(false);
      setActiveImageIndex(0);
      setIsLightboxOpen(false);
      setIsAlertFormOpen(false);
      setAlertError(null);
      setAlertSubmittedKey(null);
      setAddedBundleId(null);
      setReviewRating(5);
      setReviewAuthor(currentUser?.fullName || '');
      setReviewComment('');
      setReviewError(null);
      setReviewSubmitted(false);
    }
  }, [product?.id, preferredBrand]);

  useEffect(() => {
    if (currentUser?.mobile) {
      setAlertMobile((prev) => prev || currentUser.mobile);
    }
    if (currentUser?.fullName) {
      setReviewAuthor((prev) => prev || currentUser.fullName);
    }
  }, [currentUser]);

  const gallery = product ? getProductGallery(product) : [];

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (e.key === 'ArrowLeft' && gallery.length > 1) {
        setActiveImageIndex((prev) => (prev + 1) % gallery.length);
      } else if (e.key === 'ArrowRight' && gallery.length > 1) {
        setActiveImageIndex(
          (prev) => (prev - 1 + gallery.length) % gallery.length
        );
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isLightboxOpen, gallery.length]);

  const activeColor =
    product && product.colors.length > 0
      ? (selectedColor &&
          product.colors.some((c) => c.name === selectedColor.name)
          ? selectedColor
          : initialColor &&
            product.colors.some((c) => c.name === initialColor.name)
          ? initialColor
          : product.colors[0])
      : null;
  const activeColorName = activeColor?.name ?? '';
  const effectiveStock = product
    ? getEffectiveStock(product, activeColorName, selectedModel)
    : 0;

  // Keep selected quantity within the active variant's stock
  useEffect(() => {
    if (effectiveStock <= 0) {
      setQuantity(1);
    } else if (quantity > effectiveStock) {
      setQuantity(effectiveStock);
    }
  }, [effectiveStock, quantity]);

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

  const safeImageIndex =
    activeImageIndex < gallery.length ? activeImageIndex : 0;
  const currentGalleryUrl = gallery[safeImageIndex] ?? null;
  const stockInfo = getStockLabel(effectiveStock);
  const isOutOfStock = effectiveStock <= 0;
  const discountPct = getProductDiscountPercent(product);
  const displayDescription = product.fullDescription || product.description;
  const requiresModelChoice =
    product.category === 'case' || product.category === 'glass';
  const effectiveDesignOptions =
    Array.isArray(product.designOptions) && product.designOptions.length > 0
      ? product.designOptions
      : [];
  const activeDesign =
    effectiveDesignOptions.length > 0
      ? selectedDesign && effectiveDesignOptions.includes(selectedDesign)
        ? selectedDesign
        : effectiveDesignOptions[0]
      : '';
  const activeVariantLabel = [activeColorName, selectedModel, activeDesign]
    .filter(Boolean)
    .join(' · ');
  const variantKey = `${product.id}__${activeColorName}__${selectedModel}__${activeDesign}`;
  const isAlertAlreadySubmitted = alertSubmittedKey === variantKey;

  const effectivePrice = getModelUnitPrice(product, selectedModel);
  const partnerPct = getActivePartnerDiscount(currentUser);
  const partnerUnitPrice =
    partnerPct > 0
      ? applyPartnerDiscount(effectivePrice, partnerPct)
      : effectivePrice;
  const isDualPriced = hasDualPricing(product);
  const isNumericGrid = isNumericModelList(product);
  const availableBrandTabs = (
    ['iPhone', 'Samsung', 'Xiaomi'] as Array<'iPhone' | 'Samsung' | 'Xiaomi'>
  ).filter((b) => (product.modelsByBrand?.[b]?.length ?? 0) > 0);
  const BRAND_LABELS: Record<'iPhone' | 'Samsung' | 'Xiaomi', string> = {
    iPhone: 'آیفون',
    Samsung: 'سامسونگ',
    Xiaomi: 'شیائومی',
  };
  const visibleBrandModels =
    activeBrandTab && product.modelsByBrand?.[activeBrandTab]
      ? product.modelsByBrand[activeBrandTab]!
      : product.compatibleModels;

  const hasInstallment = enabledPaymentIds.some(
    (id) => id === 'snapppay' || id === 'torobpay' || id === 'digipay'
  );
  const { otherInstallment } = calculateInstallmentSplit(partnerUnitPrice, 4);

  const bundleSuggestions = getBundleSuggestions(product, allProducts, 2);

  const relatedProducts = allProducts
    .filter((item) => item.id !== product.id)
    .sort((a, b) => {
      const aSame = a.category === product.category ? 0 : 1;
      const bSame = b.category === product.category ? 0 : 1;
      return aSame - bSame;
    })
    .slice(0, 4);

  const averageRating =
    approvedReviews.length > 0
      ? approvedReviews.reduce((sum, r) => sum + r.rating, 0) /
        approvedReviews.length
      : null;

  const handleAddClick = () => {
    if (isOutOfStock) return;
    onAddToCart(
      product,
      activeColor || { name: '', hex: '#94A3B8' },
      selectedModel,
      quantity,
      activeDesign || undefined
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 3200);
  };

  const handleAlertSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanMobile = toEnglishDigits(alertMobile).replace(/[\s-]/g, '');
    if (!/^09\d{9}$/.test(cleanMobile)) {
      setAlertError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
      return;
    }
    setAlertError(null);
    onSubmitStockAlert({
      id: `alert-${Date.now()}`,
      productId: product.id,
      productName: product.name,
      colorName: activeColorName,
      selectedModel,
      mobile: cleanMobile,
      createdAt: new Date().toISOString(),
    });
    setAlertSubmittedKey(variantKey);
    setIsAlertFormOpen(false);
  };

  const handleBundleAdd = (item: Product) => {
    const defaultColor =
      item.colors.length > 0
        ? item.colors[0]
        : { name: '', hex: '#94A3B8' };
    const defaultModel = item.compatibleModels[0] || '';
    const defaultDesign = item.designOptions?.[0] || undefined;
    onAddToCart(item, defaultColor, defaultModel, 1, defaultDesign);
    setAddedBundleId(item.id);
    window.setTimeout(() => {
      setAddedBundleId((curr) => (curr === item.id ? null : curr));
    }, 2400);
  };

  const handleReviewSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanAuthor = reviewAuthor.trim();
    const cleanComment = reviewComment.trim();
    if (cleanAuthor.length < 2) {
      setReviewError('لطفاً نام خود را وارد کنید.');
      return;
    }
    if (cleanComment.length < 5) {
      setReviewError('لطفاً متن دیدگاه را کامل‌تر بنویسید (حداقل ۵ حرف).');
      return;
    }
    setReviewError(null);
    onSubmitReview({
      id: `rev-${Date.now()}`,
      productId: product.id,
      productName: product.name,
      authorName: cleanAuthor,
      rating: reviewRating,
      comment: cleanComment,
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    setReviewComment('');
    setReviewRating(5);
    setReviewSubmitted(true);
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
        {/* Multi-image Gallery */}
        <div className="lg:col-span-6 bg-slate-50/70 p-3 sm:p-4 flex flex-col gap-3">
          <div className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[440px] w-full rounded-xl bg-[#E7EDF3] overflow-hidden group">
            {currentGalleryUrl ? (
              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                aria-label={`بزرگ‌نمایی تصویر ${product.name}`}
                className="w-full h-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <img
                  src={currentGalleryUrl}
                  alt={product.name}
                  className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                    isOutOfStock ? 'opacity-70 grayscale-[20%]' : ''
                  }`}
                />
                <span className="absolute bottom-3 left-3 w-9 h-9 rounded-full bg-white/90 text-slate-700 shadow-sm flex items-center justify-center group-hover:bg-white transition-colors">
                  <ZoomIn className="w-4 h-4" />
                </span>
              </button>
            ) : (
              <ProductVisual
                product={product}
                selectedColorHex={activeColor?.hex || '#94A3B8'}
                className={isOutOfStock ? 'opacity-70 grayscale-[20%]' : ''}
              />
            )}

            {discountPct !== null && (
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-rose-600 text-white text-xs font-bold tabular-nums shadow-sm">
                {toPersianDigits(discountPct)}٪ تخفیف
              </span>
            )}
          </div>

          {gallery.length > 1 && (
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1"
              aria-label="تصاویر بیشتر محصول"
            >
              {gallery.map((url, idx) => {
                const active = idx === safeImageIndex;
                return (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-label={`مشاهده تصویر ${toPersianDigits(idx + 1)}`}
                    className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-lg overflow-hidden border-2 shrink-0 bg-[#E7EDF3] transition-all cursor-pointer ${
                      active
                        ? 'border-blue-600 ring-2 ring-blue-600/20'
                        : 'border-slate-200 hover:border-slate-300 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${product.name} - تصویر ${toPersianDigits(idx + 1)}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Buy Box */}
        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* Title, Wishlist & Price */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{product.categoryLabel}</span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span
                    className={
                      isOutOfStock
                        ? 'text-rose-600 font-semibold'
                        : stockInfo.tone === 'low'
                        ? 'text-blue-700 font-semibold'
                        : 'text-emerald-700 font-medium'
                    }
                  >
                    {isOutOfStock
                      ? 'ناموجود برای این رنگ/مدل'
                      : stockInfo.text}
                  </span>
                  {averageRating !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <a
                        href="#reviews-section"
                        className="inline-flex items-center gap-1 text-slate-700 font-medium hover:text-blue-600"
                      >
                        <Star
                          className="w-3.5 h-3.5 text-amber-400"
                          fill="currentColor"
                        />
                        <span className="tabular-nums">
                          {toPersianDigits(averageRating.toFixed(1))}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          ({toPersianDigits(approvedReviews.length)} دیدگاه)
                        </span>
                      </a>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  aria-label={
                    isWishlisted
                      ? 'حذف از علاقه‌مندی‌ها'
                      : 'افزودن به علاقه‌مندی‌ها'
                  }
                  aria-pressed={isWishlisted}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                    isWishlisted
                      ? 'border-rose-200 bg-rose-50 text-rose-600'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:text-rose-600'
                  }`}
                >
                  <Heart
                    className="w-4 h-4"
                    strokeWidth={1.9}
                    fill={isWishlisted ? 'currentColor' : 'none'}
                  />
                  <span className="hidden sm:inline">
                    {isWishlisted ? 'ذخیره شده' : 'علاقه‌مندی'}
                  </span>
                </button>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                {product.name}
              </h1>

              <p className="text-sm text-slate-500 leading-relaxed">
                {product.description}
              </p>

              <div className="pt-2 space-y-1.5">
                {partnerPct > 0 ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[11px] font-bold">
                        قیمت همکاری ({toPersianDigits(partnerPct)}٪ تخفیف)
                      </span>
                      <span className="text-sm text-slate-400 line-through tabular-nums">
                        {formatPriceToman(effectivePrice)}
                      </span>
                    </div>
                    <p
                      className={`text-2xl sm:text-[26px] font-bold tabular-nums ${
                        isOutOfStock ? 'text-slate-400' : 'text-blue-700'
                      }`}
                    >
                      {formatPriceToman(partnerUnitPrice)}
                    </p>
                  </>
                ) : (
                  <>
                    {discountPct !== null && product.originalPrice && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-slate-400 line-through tabular-nums">
                          {formatPriceToman(product.originalPrice)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[11px] font-bold tabular-nums">
                          {toPersianDigits(discountPct)}٪
                        </span>
                      </div>
                    )}
                    <p
                      className={`text-2xl sm:text-[26px] font-bold tabular-nums ${
                        isOutOfStock ? 'text-slate-400' : 'text-blue-900'
                      }`}
                    >
                      {formatPriceToman(effectivePrice)}
                    </p>
                  </>
                )}
                {isDualPriced && (
                  <p className="text-[11px] text-slate-500">
                    {partnerPct > 0 ? (
                      <>
                        آیفون همکاری:{' '}
                        {formatPriceToman(
                          applyPartnerDiscount(product.iphonePrice!, partnerPct)
                        )}{' '}
                        · اندروید همکاری:{' '}
                        {formatPriceToman(
                          applyPartnerDiscount(product.androidPrice!, partnerPct)
                        )}
                      </>
                    ) : (
                      <>
                        آیفون: {formatPriceToman(product.iphonePrice!)} · اندروید:{' '}
                        {formatPriceToman(product.androidPrice!)}
                      </>
                    )}
                  </p>
                )}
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

            {/* Color Selection (shown only when product has real colors) */}
            {product.colors.length > 0 && activeColor && (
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
                    const variantStock = getEffectiveStock(
                      product,
                      color.name,
                      selectedModel
                    );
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
                        onClick={() => {
                          setSelectedColor(color);
                          setAlertError(null);
                        }}
                        className={`flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'border-blue-600 bg-blue-50/80 text-blue-900'
                            : variantStock <= 0
                            ? 'border-slate-200 border-dashed bg-slate-50 text-slate-400 hover:border-slate-300'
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
                        <span className="whitespace-nowrap">
                          {color.name}
                          {variantStock <= 0 ? ' (ناموجود)' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Compatible Model Selection (shown only when product has real models) */}
            {product.compatibleModels.length > 0 && (
              <div
                className={`space-y-3 ${
                  product.colors.length === 0 ? 'pt-5 border-t border-slate-100' : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-500 font-medium">
                    {isNumericGrid
                      ? 'انتخاب شماره طرح / مدل:'
                      : requiresModelChoice
                      ? 'انتخاب مدل گوشی:'
                      : 'مدل دستگاه سازگار:'}
                  </span>
                  <span className="text-slate-900 font-semibold">
                    {selectedModel}
                  </span>
                </div>

                {availableBrandTabs.length > 0 && (
                  <div
                    role="tablist"
                    aria-label="انتخاب برند گوشی"
                    className="flex items-center gap-2 border-b border-slate-100 pb-2"
                  >
                    {availableBrandTabs.map((brand) => {
                      const isActiveTab = activeBrandTab === brand;
                      return (
                        <button
                          key={brand}
                          type="button"
                          role="tab"
                          aria-selected={isActiveTab}
                          onClick={() => {
                            setActiveBrandTab(brand);
                            const first = product.modelsByBrand?.[brand]?.[0];
                            if (first) {
                              setSelectedModel(first);
                              setAlertError(null);
                            }
                          }}
                          className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                            isActiveTab
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                          }`}
                        >
                          {BRAND_LABELS[brand]}
                        </button>
                      );
                    })}
                  </div>
                )}

                {isNumericGrid ? (
                  <div
                    className="grid grid-cols-4 sm:grid-cols-5 gap-2"
                    role="radiogroup"
                    aria-label="انتخاب شماره مدل"
                  >
                    {product.compatibleModels.map((model) => {
                      const active = model === selectedModel;
                      const variantStock = getEffectiveStock(
                        product,
                        activeColorName,
                        model
                      );
                      return (
                        <button
                          key={model}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setSelectedModel(model);
                            setAlertError(null);
                          }}
                          className={`h-10 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : variantStock <= 0
                              ? 'border-slate-200 border-dashed bg-slate-50 text-slate-400'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                          }`}
                        >
                          {model}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="radiogroup"
                    aria-label="انتخاب مدل گوشی"
                  >
                    {visibleBrandModels.map((model) => {
                      const active = model === selectedModel;
                      const variantStock = getEffectiveStock(
                        product,
                        activeColorName,
                        model
                      );
                      return (
                        <button
                          key={model}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setSelectedModel(model);
                            setAlertError(null);
                          }}
                          className={`h-9 px-3.5 rounded-lg border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white'
                              : variantStock <= 0
                              ? 'border-slate-200 border-dashed bg-slate-50 text-slate-400 hover:bg-slate-100'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {model}
                          {variantStock <= 0 ? ' · ناموجود' : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Design Variant Selection (auto-detected from "N طرح" in Telegram captions) */}
            {effectiveDesignOptions.length > 0 && (
              <div
                className={`space-y-3 ${
                  product.colors.length === 0 && product.compatibleModels.length === 0
                    ? 'pt-5 border-t border-slate-100'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-500 font-medium">انتخاب طرح:</span>
                  <span className="text-slate-900 font-semibold tabular-nums">
                    {activeDesign}
                  </span>
                </div>
                <div
                  className="grid grid-cols-4 sm:grid-cols-5 gap-2"
                  role="radiogroup"
                  aria-label="انتخاب طرح محصول"
                >
                  {effectiveDesignOptions.map((design) => {
                    const active = design === activeDesign;
                    return (
                      <button
                        key={design}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setSelectedDesign(design);
                          setAlertError(null);
                        }}
                        className={`h-10 px-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                        }`}
                      >
                        {design}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Quantity & Actions / Back-in-Stock Alert */}
          <div className="space-y-3 pt-4 border-t border-slate-100">
            {isOutOfStock ? (
              <div className="space-y-3">
                {isAlertAlreadySubmitted ? (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      درخواست اطلاع‌رسانی برای{' '}
                      {activeVariantLabel ? `«${activeVariantLabel}»` : 'این محصول'}{' '}
                      ثبت شد. به‌محض موجود شدن خبرتان می‌کنیم.
                    </span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsAlertFormOpen((prev) => !prev)}
                      className="w-full h-12 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Bell className="w-4 h-4" strokeWidth={1.9} />
                      <span>موجود شد خبرم کن</span>
                    </button>

                    {isAlertFormOpen && (
                      <form
                        onSubmit={handleAlertSubmit}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                        noValidate
                      >
                        <p className="text-xs text-slate-600 leading-relaxed">
                          شماره موبایل خود را وارد کنید تا به‌محض شارژ شدن{' '}
                          <strong className="text-slate-900">
                            {activeVariantLabel || 'این محصول'}
                          </strong>{' '}
                          به شما اطلاع دهیم.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="tel"
                            inputMode="numeric"
                            dir="ltr"
                            value={alertMobile}
                            onChange={(e) => {
                              setAlertMobile(e.target.value);
                              if (alertError) setAlertError(null);
                            }}
                            placeholder="09123456789"
                            aria-label="شماره موبایل برای اطلاع‌رسانی موجودی"
                            className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-left tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
                          >
                            ثبت شماره
                          </button>
                        </div>
                        {alertError && (
                          <p className="text-xs text-rose-600">{alertError}</p>
                        )}
                      </form>
                    )}
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-12 rounded-lg border border-slate-200 bg-slate-50 flex items-center shrink-0">
                    <button
                      type="button"
                      aria-label="افزایش تعداد"
                      disabled={quantity >= effectiveStock}
                      onClick={() =>
                        setQuantity((prev) =>
                          Math.min(effectiveStock, prev + 1)
                        )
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
                      onClick={() =>
                        setQuantity((prev) => Math.max(1, prev - 1))
                      }
                      className="w-10 h-full flex items-center justify-center text-slate-700 hover:text-blue-600 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddClick}
                    className="flex-1 h-12 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm sm:text-base font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" strokeWidth={1.9} />
                    <span>افزودن به سبد خرید</span>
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
              </>
            )}
          </div>
        </div>
      </section>

      {/* Cross-Sell Complementary Bundle */}
      {bundleSuggestions.length > 0 && (
        <section className="bg-blue-50/50 rounded-2xl border border-blue-100 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <PackagePlus className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  پیشنهاد مکمل (باندل)
                </h2>
                <p className="text-xs text-slate-500">
                  این محصولات در کنار انتخاب شما کاربرد دارند و با یک کلیک به سبد اضافه می‌شوند.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bundleSuggestions.map((item) => {
              const itemDiscount = getProductDiscountPercent(item);
              const isAdded = addedBundleId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200/90 p-3 flex items-center gap-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item)}
                    className="w-20 h-20 rounded-lg bg-[#E7EDF3] overflow-hidden shrink-0 cursor-pointer"
                  >
                    <ProductVisual
                      product={item}
                      selectedColorHex={item.colors[0]?.hex || '#2563EB'}
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <span className="text-[11px] text-slate-500">
                      {item.categoryLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(item)}
                      className="block text-right text-sm font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 cursor-pointer"
                    >
                      {item.name}
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-blue-900 tabular-nums">
                        {formatPriceToman(item.price)}
                      </span>
                      {itemDiscount !== null && item.originalPrice && (
                        <span className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatPriceToman(item.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleBundleAdd(item)}
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
                      isAdded
                        ? 'bg-emerald-600 text-white'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>اضافه شد</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>افزودن</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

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

      {/* Customer Reviews Section */}
      <section
        id="reviews-section"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 scroll-mt-24"
      >
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">
              دیدگاه خریداران
            </h2>
            {averageRating !== null && (
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                <Star
                  className="w-4 h-4 text-amber-400"
                  fill="currentColor"
                />
                <span className="tabular-nums">
                  {toPersianDigits(averageRating.toFixed(1))} از ۵
                </span>
                <span className="text-xs text-slate-400 font-normal tabular-nums">
                  ({toPersianDigits(approvedReviews.length)} دیدگاه تایید‌شده)
                </span>
              </div>
            )}
          </div>

          {approvedReviews.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              هنوز دیدگاهی برای این محصول تایید نشده است. اولین نفر باشید که نظرتان را می‌نویسید.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {approvedReviews.map((review) => (
                <li key={review.id} className="py-4 first:pt-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {review.authorName}
                      </span>
                      <div
                        className="flex items-center gap-0.5 text-amber-400"
                        aria-label={`امتیاز ${toPersianDigits(review.rating)} از ۵`}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-3.5 h-3.5 ${
                              star <= review.rating
                                ? 'text-amber-400'
                                : 'text-slate-200'
                            }`}
                            fill="currentColor"
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-xs text-slate-400">
                      {formatOrderDateFa(review.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {review.comment}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Submit Review Form */}
        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-4 h-fit"
          noValidate
        >
          <h3 className="text-base font-bold text-slate-900">
            ثبت دیدگاه و امتیاز
          </h3>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-slate-700">
              امتیاز شما
            </span>
            <div className="flex items-center gap-1" role="radiogroup" aria-label="امتیاز ۱ تا ۵ ستاره">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  role="radio"
                  aria-checked={reviewRating === star}
                  aria-label={`${toPersianDigits(star)} ستاره`}
                  onClick={() => setReviewRating(star)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-6 h-6 ${
                      star <= reviewRating ? 'text-amber-400' : 'text-slate-200'
                    }`}
                    fill="currentColor"
                  />
                </button>
              ))}
              <span className="text-xs text-slate-500 mr-2 tabular-nums">
                {toPersianDigits(reviewRating)} از ۵
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="review-author"
              className="block text-xs font-semibold text-slate-700"
            >
              نام شما
            </label>
            <input
              id="review-author"
              type="text"
              value={reviewAuthor}
              onChange={(e) => {
                setReviewAuthor(e.target.value);
                if (reviewError) setReviewError(null);
                if (reviewSubmitted) setReviewSubmitted(false);
              }}
              placeholder="مثلاً علی رضایی"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="review-comment"
              className="block text-xs font-semibold text-slate-700"
            >
              متن دیدگاه
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={reviewComment}
              onChange={(e) => {
                setReviewComment(e.target.value);
                if (reviewError) setReviewError(null);
                if (reviewSubmitted) setReviewSubmitted(false);
              }}
              placeholder="تجربه خود از کیفیت و سازگاری این محصول را بنویسید..."
              className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none resize-none leading-relaxed"
            />
          </div>

          {reviewError && (
            <p className="text-xs text-rose-600">{reviewError}</p>
          )}

          {reviewSubmitted && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>
                دیدگاه شما ثبت شد و پس از تایید مدیریت نمایش داده می‌شود.
              </span>
            </div>
          )}

          <button
            type="submit"
            className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            ارسال دیدگاه
          </button>
        </form>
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
                partnerDiscountPercent={partnerPct}
                isWishlisted={wishlistIds.includes(item.id)}
                onToggleWishlist={onToggleWishlist}
                onSelectColor={(color) => onSelectCardColor(item.id, color)}
                onOpenQuickView={onOpenProduct}
              />
            ))}
          </div>
        </section>
      )}

      {/* Zoom Lightbox Modal */}
      {isLightboxOpen && currentGalleryUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="بزرگ‌نمایی تصویر محصول"
          onClick={() => setIsLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setIsLightboxOpen(false)}
            aria-label="بستن بزرگ‌نمایی"
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {gallery.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex(
                    (prev) => (prev - 1 + gallery.length) % gallery.length
                  );
                }}
                aria-label="تصویر قبلی"
                className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImageIndex((prev) => (prev + 1) % gallery.length);
                }}
                aria-label="تصویر بعدی"
                className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            </>
          )}

          <img
            src={currentGalleryUrl}
            alt={product.name}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-xl object-contain shadow-2xl bg-white/5"
          />

          {gallery.length > 1 && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/50 text-white text-xs tabular-nums">
              {toPersianDigits(safeImageIndex + 1)} از{' '}
              {toPersianDigits(gallery.length)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
