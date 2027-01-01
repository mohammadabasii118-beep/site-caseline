import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Eye,
  Heart,
  Search,
  SearchX,
  ShoppingCart,
  X,
} from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
  Product,
  ProductBrand,
  ProductColor,
  SortOption,
} from '../types/store';
import type { PublicUserAccount } from '../utils/api';
import { formatPriceToman } from '../utils/format';
import {
  applyPartnerDiscount,
  CASE_SUBCATEGORY_ITEMS,
  getActivePartnerDiscount,
  getDisplayCardPrice,
  getEffectiveStock,
  PRODUCT_BRAND_LABELS,
} from '../utils/productHelpers';
import { ProductVisual } from './ProductVisual';

interface CatalogPageViewProps {
  products: Product[];
  categories: CategoryDefinition[];
  activeCategory: CategoryId;
  activeBrand?: ProductBrand | null;
  onSelectCategory: (id: CategoryId) => void;
  onSelectBrand?: (brand: ProductBrand | null) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  minPriceInput: string;
  maxPriceInput: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  searchQuery: string;
  customSubcategory: string | null;
  onClearSubcategory: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  wishlistIds: string[];
  currentUser?: PublicUserAccount | null;
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
  onQuickAddToCart: (
    product: Product,
    color: ProductColor,
    selectedModel: string
  ) => void;
}

const SORT_LABELS: Record<SortOption, string> = {
  newest: 'جدید ترین',
  cheapest: 'ارزان‌ترین',
  expensive: 'گران‌ترین',
};

export function CatalogPageView({
  products,
  categories,
  activeCategory,
  activeBrand = null,
  onSelectCategory,
  onSelectBrand,
  sortBy,
  onSortChange,
  minPriceInput,
  maxPriceInput,
  onMinPriceChange,
  onMaxPriceChange,
  searchQuery,
  customSubcategory,
  onClearSubcategory,
  hasActiveFilters,
  onResetFilters,
  wishlistIds,
  currentUser = null,
  onToggleWishlist,
  onOpenProduct,
  onQuickAddToCart,
}: CatalogPageViewProps) {
  const partnerPct = getActivePartnerDiscount(currentUser);
  const [openMenu, setOpenMenu] = useState<'sort' | 'price' | 'category' | null>(
    null
  );
  const [draftMin, setDraftMin] = useState(minPriceInput);
  const [draftMax, setDraftMax] = useState(maxPriceInput);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftMin(minPriceInput);
  }, [minPriceInput]);

  useEffect(() => {
    setDraftMax(maxPriceInput);
  }, [maxPriceInput]);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [openMenu]);

  const activeCategoryLabel =
    activeCategory === 'all'
      ? 'دسته‌بندی‌ها'
      : categories.find((c) => c.id === activeCategory)?.label || 'دسته‌بندی‌ها';

  const applyPriceAndClose = () => {
    onMinPriceChange(draftMin);
    onMaxPriceChange(draftMax);
    setOpenMenu(null);
  };

  const handleQuickCartClick = (product: Product) => {
    const firstColor = product.colors[0] || { name: 'پیش‌فرض', hex: '#2563EB' };
    const firstModel = product.compatibleModels?.[0] || 'مدل پیش‌فرض';
    const available = getEffectiveStock(product, firstColor.name, firstModel);
    if (available > 0) {
      onQuickAddToCart(product, firstColor, firstModel);
    } else {
      onOpenProduct(product);
    }
  };

  const brandLabelFa = activeBrand ? PRODUCT_BRAND_LABELS[activeBrand] : null;
  const pageTitle =
    activeCategory === 'case'
      ? activeBrand && activeBrand !== 'General'
        ? `قاب ${brandLabelFa}`
        : 'همه قاب‌ها'
      : activeCategory !== 'all'
      ? activeBrand && activeBrand !== 'General'
        ? `${activeCategoryLabel} ${brandLabelFa}`
        : activeCategoryLabel
      : searchQuery.trim()
      ? `نتایج جستجو برای «${searchQuery.trim()}»`
      : 'همه محصولات';

  return (
    <section
      id="products-section"
      className="min-h-[70vh] pt-5 pb-16 sm:pt-7 sm:pb-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Breadcrumb & SEO Heading */}
        <div className="space-y-2 pb-2 border-b border-slate-100">
          <nav
            aria-label="مسیر ناوبری"
            className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"
          >
            <button
              type="button"
              onClick={onResetFilters}
              className="hover:text-blue-600 transition-colors cursor-pointer"
            >
              خانه
            </button>
            {activeCategory !== 'all' && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory(activeCategory);
                    if (onSelectBrand) onSelectBrand(null);
                  }}
                  className="hover:text-blue-600 transition-colors cursor-pointer"
                >
                  {activeCategoryLabel}
                </button>
              </>
            )}
            {activeBrand && activeBrand !== 'General' && (
              <>
                <span aria-hidden="true">/</span>
                <span className="text-slate-800 font-semibold">
                  {activeCategory === 'case'
                    ? `قاب ${brandLabelFa}`
                    : brandLabelFa}
                </span>
              </>
            )}
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {pageTitle}
            </h1>

            {activeCategory === 'case' && onSelectBrand && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="زیرمجموعه برند قاب گوشی"
              >
                {CASE_SUBCATEGORY_ITEMS.map((item) => {
                  const subActive =
                    item.brand === null
                      ? !activeBrand
                      : activeBrand === item.brand;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      aria-pressed={subActive}
                      onClick={() => onSelectBrand(item.brand)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                        subActive
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Compact Inline Dropdown Filter Bar */}
        <div
          ref={barRef}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Sort Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'sort' ? null : 'sort'))
                }
                aria-expanded={openMenu === 'sort'}
                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:border-slate-300 text-xs sm:text-[13px] font-medium text-slate-700 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>{SORT_LABELS[sortBy] || 'جدید ترین'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {openMenu === 'sort' && (
                <div className="absolute right-0 top-11 z-30 w-44 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5">
                  {(Object.keys(SORT_LABELS) as SortOption[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        onSortChange(option);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-right text-xs sm:text-[13px] transition-colors cursor-pointer ${
                        sortBy === option
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {SORT_LABELS[option]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Price Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((prev) => (prev === 'price' ? null : 'price'))
                }
                aria-expanded={openMenu === 'price'}
                className={`h-9 px-3.5 rounded-lg border bg-white text-xs sm:text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  minPriceInput || maxPriceInput
                    ? 'border-blue-400 text-blue-700'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span>قیمت</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {openMenu === 'price' && (
                <div className="absolute right-0 top-11 z-30 w-64 rounded-xl border border-slate-200 bg-white shadow-lg p-3.5 space-y-3">
                  <div className="space-y-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={draftMin}
                      onChange={(e) => setDraftMin(e.target.value)}
                      placeholder="از قیمت (تومان)"
                      aria-label="حداقل قیمت"
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={draftMax}
                      onChange={(e) => setDraftMax(e.target.value)}
                      placeholder="تا قیمت (تومان)"
                      aria-label="حداکثر قیمت"
                      className="w-full h-9 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={applyPriceAndClose}
                      className="flex-1 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      اعمال
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftMin('');
                        setDraftMax('');
                        onMinPriceChange('');
                        onMaxPriceChange('');
                        setOpenMenu(null);
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === 'category' ? null : 'category'
                  )
                }
                aria-expanded={openMenu === 'category'}
                className={`h-9 px-3.5 rounded-lg border bg-white text-xs sm:text-[13px] font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  activeCategory !== 'all'
                    ? 'border-blue-400 text-blue-700'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <span>{activeCategoryLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {openMenu === 'category' && (
                <div className="absolute right-0 top-11 z-30 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 max-h-72 overflow-y-auto">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onSelectCategory(cat.id);
                        setOpenMenu(null);
                      }}
                      className={`w-full px-3.5 py-2 text-right text-xs sm:text-[13px] transition-colors cursor-pointer ${
                        activeCategory === cat.id
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Apply Filter Action Button */}
            <button
              type="button"
              onClick={applyPriceAndClose}
              className="h-9 px-3 text-xs sm:text-[13px] font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" strokeWidth={2} />
              <span>اعمال فیلتر</span>
            </button>

            {customSubcategory && (
              <span className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
                {customSubcategory}
                <button
                  type="button"
                  onClick={onClearSubcategory}
                  aria-label="حذف زیرمجموعه"
                  className="hover:text-blue-900 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
          </div>

          {/* Right/Left Reset or Return */}
          <div className="flex items-center gap-3">
            {(hasActiveFilters || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer transition-colors"
              >
                پاک کردن فیلترها
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-medium text-slate-500 hover:text-blue-600 cursor-pointer transition-colors"
            >
              صفحه اصلی
            </button>
          </div>
        </div>

        {/* Clean 4-Column Unbordered Product Grid with Hover Card + Dark Bottom Cart Bar */}
        {products.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <SearchX className="w-6 h-6" strokeWidth={1.6} />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              محصولی با این فیلترها پیدا نشد
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-1 h-9 px-5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              نمایش همه محصولات
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8">
            {products.map((product) => {
              const isWish = wishlistIds.includes(product.id);
              const firstColorHex = product.colors[0]?.hex || '#2563EB';
              return (
                <article
                  key={product.id}
                  className="group relative bg-white/80 backdrop-blur-sm border border-white/80 rounded-2xl shadow-[0_6px_22px_-12px_rgba(15,23,42,0.1)] transition-all duration-200 hover:z-20 hover:bg-white/95 hover:shadow-[0_14px_40px_-10px_rgba(15,23,42,0.16)]"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenProduct(product)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenProduct(product);
                      }
                    }}
                    className="p-2.5 pb-4 flex flex-col gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-2xl"
                  >
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-50">
                      <ProductVisual
                        product={product}
                        selectedColorHex={firstColorHex}
                        className="transition-transform duration-300 group-hover:scale-105"
                      />

                      {/* Hover-only top-left floating icon circles */}
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <button
                          type="button"
                          aria-label={
                            isWish
                              ? `حذف ${product.name} از علاقه‌مندی‌ها`
                              : `افزودن ${product.name} به علاقه‌مندی‌ها`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWishlist(product.id);
                          }}
                          className={`w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center transition-colors cursor-pointer ${
                            isWish
                              ? 'text-rose-600'
                              : 'text-slate-700 hover:text-rose-600'
                          }`}
                        >
                          <Heart
                            className="w-4 h-4"
                            fill={isWish ? 'currentColor' : 'none'}
                            strokeWidth={1.9}
                          />
                        </button>

                        <button
                          type="button"
                          aria-label={`مشاهده ${product.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenProduct(product);
                          }}
                          className="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-slate-700 hover:text-blue-600 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" strokeWidth={1.9} />
                        </button>
                      </div>
                    </div>

                    <div className="px-0.5 space-y-2.5">
                      <h2 className="text-[13px] font-medium text-slate-700 truncate text-right">
                        {product.name}
                      </h2>
                      {(() => {
                        const p = getDisplayCardPrice(product, activeBrand);
                        if (partnerPct > 0) {
                          const partnerAmt = applyPartnerDiscount(
                            p.amount,
                            partnerPct
                          );
                          return (
                            <div className="text-left leading-tight space-y-0.5">
                              {p.priceLabel && (
                                <p className="text-[10px] font-medium text-blue-600">
                                  {p.priceLabel}
                                </p>
                              )}
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                                  همکاری
                                </span>
                                <span className="text-[11px] text-slate-400 line-through tabular-nums">
                                  {p.isRange
                                    ? `از ${formatPriceToman(p.amount)}`
                                    : formatPriceToman(p.amount)}
                                </span>
                              </div>
                              <p className="text-sm font-bold text-blue-700 tabular-nums">
                                {p.isRange
                                  ? `از ${formatPriceToman(partnerAmt)}`
                                  : formatPriceToman(partnerAmt)}
                              </p>
                            </div>
                          );
                        }
                        return (
                          <div className="text-left leading-tight space-y-0.5">
                            {p.priceLabel && (
                              <p className="text-[10px] font-medium text-blue-600">
                                {p.priceLabel}
                              </p>
                            )}
                            <p className="text-sm font-bold text-slate-900 tabular-nums">
                              {p.isRange
                                ? `از ${formatPriceToman(p.amount)}`
                                : formatPriceToman(p.amount)}
                            </p>
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Hover-only bottom dark cart action bar */}
                  <button
                    type="button"
                    aria-label={`افزودن ${product.name} به سبد خرید`}
                    onClick={() => handleQuickCartClick(product)}
                    className="hidden sm:flex w-full h-10 rounded-b-2xl bg-[#242424] hover:bg-black text-white items-center justify-center opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-200 cursor-pointer absolute inset-x-0 -bottom-8 shadow-[0_12px_24px_-8px_rgba(15,23,42,0.3)]"
                  >
                    <ShoppingCart className="w-[18px] h-[18px]" strokeWidth={1.9} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
