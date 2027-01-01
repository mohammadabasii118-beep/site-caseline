import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ClipboardList,
  Home,
  LayoutGrid,
  MapPin,
  Menu,
  Search,
  ShoppingCart,
  UserRound,
  X,
} from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
  ProductBrand,
  SeasonId,
} from '../types/store';
import type { PublicUserAccount } from '../utils/api';
import { toPersianDigits } from '../utils/format';
import {
  CASE_SUBCATEGORY_ITEMS,
  getActivePartnerDiscount,
} from '../utils/productHelpers';
import { PWAInstallButton } from './PWAInstallButton';
import { SeasonalEffects } from './SeasonalEffects';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  cartCount: number;
  ordersCount: number;
  currentUser: PublicUserAccount | null;
  categories: CategoryDefinition[];
  activeCategory: CategoryId;
  activeSubcategory: string | null;
  activeBrand?: ProductBrand | null;
  onSelectCategory: (id: CategoryId) => void;
  onSelectSubcategory: (categoryId: CategoryId, subcategory: string) => void;
  onSelectCaseBrand?: (brand: ProductBrand | null) => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenAccount: () => void;
  onResetHome: () => void;
  onOpenGuide?: () => void;
  onOpenBestSellers?: () => void;
  season?: SeasonId | null;
  enableEffects?: boolean;
}

export function Header({
  searchQuery,
  onSearchChange,
  cartCount,
  ordersCount,
  currentUser,
  categories,
  activeCategory,
  activeSubcategory,
  activeBrand = null,
  onSelectCategory,
  onSelectSubcategory,
  onSelectCaseBrand,
  onOpenCart,
  onOpenOrders,
  onOpenAccount,
  onResetHome,
  onOpenGuide,
  onOpenBestSellers,
  season = null,
  enableEffects = false,
}: HeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [expandedCategoryIds, setExpandedCategoryIds] = useState<string[]>([
    'case',
  ]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const toggleExpandCategory = (categoryId: string) => {
    setExpandedCategoryIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const scrollToProducts = () => {
    window.setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
  };

  const handleSelectMenuCategory = (categoryId: CategoryId) => {
    setIsMenuOpen(false);
    onSelectCategory(categoryId);
    scrollToProducts();
  };

  const handleSelectMenuSubcategory = (
    categoryId: CategoryId,
    subcategory: string
  ) => {
    setIsMenuOpen(false);
    onSelectSubcategory(categoryId, subcategory);
    scrollToProducts();
  };

  const handleScrollToFooter = () => {
    document
      .getElementById('footer-contact')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleBestSellersClick = () => {
    if (onOpenBestSellers) {
      onOpenBestSellers();
      return;
    }
    onResetHome();
    window.setTimeout(() => {
      document
        .getElementById('bestsellers-section')
        ?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  const partnerPct = getActivePartnerDiscount(currentUser);

  return (
    <>
      <header
        className="sticky top-0 z-30 bg-white border-b border-slate-100 md:border-b-0"
        style={{ backgroundImage: 'var(--season-header-tint)' }}
      >
        <SeasonalEffects
          season={season}
          enabled={Boolean(enableEffects)}
          variant="header"
        />
        {partnerPct > 0 && (
          <div className="relative z-10 season-accent-bg text-white text-[11px] sm:text-xs font-medium py-1.5 px-4 text-center">
            حساب همکاری فعال | {toPersianDigits(partnerPct)}٪ تخفیف روی تمامی محصولات
          </div>
        )}
        {/* Desktop Row 1 / Mobile Clean Centered Brand */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 md:h-16 flex items-center justify-center md:justify-between gap-4">
          <div className="flex items-center gap-5 md:flex-1 min-w-0">
            <button
              type="button"
              onClick={onResetHome}
              className="text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
            >
              کیس <span className="season-accent-text transition-colors duration-300">لاین</span>
            </button>

            <div className="hidden md:flex flex-1 max-w-sm relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.8}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="نام محصولات مختلف"
                aria-label="جستجوی محصولات"
                className="w-full h-10 pr-10 pl-9 rounded-lg bg-[#F4F5F7] text-sm text-slate-900 placeholder:text-slate-400 border border-transparent focus:border-blue-500 focus:bg-white focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="پاک کردن جستجو"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Desktop Left Icons */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={currentUser ? 'حساب کاربری' : 'ورود یا ثبت‌نام'}
              title={
                currentUser
                  ? `حساب کاربری (${currentUser.fullName.split(' ')[0]})`
                  : 'ورود / ثبت‌نام'
              }
              className="w-9 h-9 rounded-lg text-slate-700 hover:text-slate-950 hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <UserRound className="w-[21px] h-[21px]" strokeWidth={1.7} />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`سبد خرید، ${toPersianDigits(cartCount)} کالا`}
              className="relative w-10 h-10 rounded-xl bg-[#242424] hover:bg-black text-white flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <ShoppingCart className="w-[18px] h-[18px]" strokeWidth={1.9} />
              <span
                key={cartCount}
                className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full season-accent-bg text-white text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white transition-colors duration-300 ${
                  cartCount > 0 ? 'animate-cart-bump' : ''
                }`}
              >
                {toPersianDigits(cartCount)}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="relative z-10 md:hidden px-4 pb-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="نام محصولات مختلف"
              aria-label="جستجوی محصولات"
              className="w-full h-10 pr-10 pl-9 rounded-lg bg-[#F4F5F7] text-sm text-slate-900 placeholder:text-slate-400 border border-transparent focus:border-blue-500 focus:bg-white focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Desktop Row 2: Secondary Nav Strip */}
        <div className="relative z-10 hidden md:block border-y border-slate-100 bg-white/92 backdrop-blur-[2px]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center justify-between text-[13px] font-medium text-slate-600">
            <nav aria-label="منوی اصلی" className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => setIsMenuOpen(true)}
                className="inline-flex items-center gap-1.5 text-slate-800 hover:text-blue-600 font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="w-4 h-4" strokeWidth={1.8} />
                <span>دسته‌بندی‌ها</span>
              </button>

              <span className="h-3.5 w-px bg-slate-200" aria-hidden="true" />

              <button
                type="button"
                onClick={handleBestSellersClick}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                پرفروش‌ترین‌ها
              </button>

              <button
                type="button"
                onClick={() => onOpenGuide?.()}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                سوالات متداول
              </button>
            </nav>

            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={onOpenOrders}
                className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-slate-500" strokeWidth={1.9} />
                <span>پیگیری سفارش</span>
                {ordersCount > 0 && (
                  <span className="tabular-nums text-[11px] font-semibold text-blue-600">
                    ({toPersianDigits(ordersCount)})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleScrollToFooter}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                ارتباط با ما
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Fixed Mobile Bottom Navigation Bar (matches video) */}
      <nav
        aria-label="ناوبری پایین موبایل"
        className="caseline-no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200/90 h-16 px-2 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={onResetHome}
          className="flex flex-col items-center justify-center gap-1 text-slate-800 active:scale-95 transition-transform cursor-pointer"
        >
          <Home className="w-5 h-5" strokeWidth={1.9} />
          <span className="text-[11px] font-semibold">خانه</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-slate-700 active:scale-95 transition-transform cursor-pointer"
        >
          <Menu className="w-5 h-5" strokeWidth={1.9} />
          <span className="text-[11px] font-medium">دسته‌بندی</span>
        </button>

        <button
          type="button"
          onClick={onOpenCart}
          className="relative flex flex-col items-center justify-center gap-1 text-slate-700 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="relative inline-flex">
            <ShoppingCart className="w-5 h-5" strokeWidth={1.9} />
            {cartCount > 0 && (
              <span
                key={cartCount}
                className="animate-cart-bump absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-blue-600 text-white text-[9px] font-bold tabular-nums flex items-center justify-center"
              >
                {toPersianDigits(cartCount)}
              </span>
            )}
          </span>
          <span className="text-[11px] font-medium">سبد خرید</span>
        </button>

        <button
          type="button"
          onClick={onOpenAccount}
          className="flex flex-col items-center justify-center gap-1 text-slate-700 active:scale-95 transition-transform cursor-pointer"
        >
          <UserRound className="w-5 h-5" strokeWidth={1.9} />
          <span className="text-[11px] font-medium">حساب</span>
        </button>
      </nav>

      {/* Slide-over Category & Navigation Drawer */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="منوی ناوبری فروشگاه"
          onClick={() => setIsMenuOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-in-right w-[84vw] max-w-xs h-full bg-white shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between shrink-0">
              <span className="text-xl font-bold tracking-tight text-slate-900">
                کیس <span className="text-blue-600">لاین</span>
              </span>
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                aria-label="بستن منو"
                className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <nav aria-label="دسترسی سریع" className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onResetHome();
                  }}
                  className="w-full h-11 px-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <Home className="w-4 h-4 text-slate-500" strokeWidth={1.8} />
                  <span>صفحه اصلی فروشگاه</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenOrders();
                  }}
                  className="w-full h-11 px-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <ClipboardList
                      className="w-4 h-4 text-slate-500"
                      strokeWidth={1.8}
                    />
                    <span>پیگیری سفارش</span>
                  </span>
                  {ordersCount > 0 && (
                    <span className="tabular-nums text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md">
                      {toPersianDigits(ordersCount)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenCart();
                  }}
                  className="w-full h-11 px-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart
                      className="w-4 h-4 text-slate-500"
                      strokeWidth={1.8}
                    />
                    <span>سبد خرید</span>
                  </span>
                  <span className="tabular-nums text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                    {toPersianDigits(cartCount)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false);
                    onOpenAccount();
                  }}
                  className="w-full h-11 px-3 rounded-lg text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <UserRound
                    className="w-4 h-4 text-slate-500"
                    strokeWidth={1.8}
                  />
                  <span>
                    {currentUser
                      ? `حساب کاربری (${currentUser.fullName.split(' ')[0]})`
                      : 'ورود / ثبت‌نام'}
                  </span>
                </button>
              </nav>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <p className="px-3 text-xs font-semibold text-slate-400">
                  دسته‌بندی محصولات
                </p>
                <div className="space-y-1">
                  {categories.map((category) => {
                    const isCase = category.id === 'case';
                    const rawSubcategories = category.subcategories ?? [];
                    const hasSubs = isCase || rawSubcategories.length > 0;
                    const isExpanded = expandedCategoryIds.includes(
                      category.id
                    );
                    const isActive =
                      category.id === activeCategory &&
                      !activeSubcategory &&
                      !activeBrand;

                    return (
                      <div key={category.id} className="space-y-0.5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleSelectMenuCategory(category.id)
                            }
                            className={`flex-1 h-10 px-3 rounded-lg text-sm font-medium text-right flex items-center transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-blue-50 text-blue-700'
                                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                          >
                            <span>{category.label}</span>
                          </button>

                          {hasSubs && (
                            <button
                              type="button"
                              onClick={() => toggleExpandCategory(category.id)}
                              aria-label={
                                isExpanded
                                  ? `بستن زیرمجموعه‌های ${category.label}`
                                  : `نمایش زیرمجموعه‌های ${category.label}`
                              }
                              aria-expanded={isExpanded}
                              className="w-9 h-10 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                            >
                              <ChevronDown
                                className={`w-4 h-4 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180 text-blue-600' : ''
                                }`}
                              />
                            </button>
                          )}
                        </div>

                        {hasSubs && isExpanded && (
                          <div className="mr-4 pr-3 border-r border-slate-200 space-y-0.5 py-1">
                            {isCase &&
                              CASE_SUBCATEGORY_ITEMS.map((item) => {
                                const isSubActive =
                                  activeCategory === 'case' &&
                                  (item.brand === null
                                    ? !activeBrand && !activeSubcategory
                                    : activeBrand === item.brand);
                                return (
                                  <button
                                    key={item.label}
                                    type="button"
                                    onClick={() => {
                                      setIsMenuOpen(false);
                                      if (onSelectCaseBrand) {
                                        onSelectCaseBrand(item.brand);
                                      } else if (item.brand === null) {
                                        onSelectCategory('case');
                                      } else {
                                        onSelectSubcategory('case', item.brand);
                                      }
                                      scrollToProducts();
                                    }}
                                    className={`w-full h-9 px-3 rounded-lg text-xs sm:text-sm font-medium text-right flex items-center justify-between transition-colors cursor-pointer ${
                                      isSubActive
                                        ? 'bg-blue-50 text-blue-700'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                  >
                                    <span>{item.label}</span>
                                    {item.brand && (
                                      <span className="text-[11px] text-slate-400 font-normal">
                                        {item.brand}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}

                            {rawSubcategories
                              .filter(
                                (sub) =>
                                  !isCase ||
                                  ![
                                    'آیفون',
                                    'سامسونگ',
                                    'شیائومی',
                                    'iPhone',
                                    'Samsung',
                                    'Xiaomi',
                                  ].includes(sub)
                              )
                              .map((sub) => {
                                const isSubActive =
                                  category.id === activeCategory &&
                                  activeSubcategory === sub;
                                return (
                                  <button
                                    key={sub}
                                    type="button"
                                    onClick={() =>
                                      handleSelectMenuSubcategory(
                                        category.id,
                                        sub
                                      )
                                    }
                                    className={`w-full h-9 px-3 rounded-lg text-xs sm:text-sm font-medium text-right flex items-center transition-colors cursor-pointer ${
                                      isSubActive
                                        ? 'bg-blue-50 text-blue-700'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                    }`}
                                  >
                                    <span>{sub}</span>
                                  </button>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 space-y-3">
              <PWAInstallButton variant="drawer" />
              <p className="text-xs text-slate-400 text-center">
                فروشگاه لوازم جانبی موبایل کیس لاین
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
