import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ClipboardList,
  Home,
  Menu,
  Search,
  ShoppingBag,
  UserRound,
  X,
} from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
} from '../types/store';
import type { PublicUserAccount } from '../utils/api';
import { toPersianDigits } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  cartCount: number;
  ordersCount: number;
  currentUser: PublicUserAccount | null;
  categories: CategoryDefinition[];
  activeCategory: CategoryId;
  activeSubcategory: string | null;
  onSelectCategory: (id: CategoryId) => void;
  onSelectSubcategory: (categoryId: CategoryId, subcategory: string) => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenAccount: () => void;
  onResetHome: () => void;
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
  onSelectCategory,
  onSelectSubcategory,
  onOpenCart,
  onOpenOrders,
  onOpenAccount,
  onResetHome,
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
      document
        .getElementById('products-section')
        ?.scrollIntoView({ behavior: 'smooth' });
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

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2.5 sm:gap-4 lg:gap-6">
          {/* Right Corner: Hamburger Menu + Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="باز کردن منو"
              aria-expanded={isMenuOpen}
              className="w-10 h-10 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-100 text-slate-700 hover:text-blue-700 flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Menu className="w-5 h-5" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={onResetHome}
              className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md cursor-pointer"
            >
              کیس <span className="text-blue-600">لاین</span>
            </button>
          </div>

          {/* Live Search (Desktop & Tablet) */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="جستجو در نام محصول یا دسته‌بندی..."
              aria-label="جستجوی زنده محصولات"
              className="w-full h-10 pr-10 pl-9 rounded-lg bg-slate-100/90 text-sm text-slate-900 placeholder:text-slate-400 border border-transparent focus:border-blue-600 focus:bg-white focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Left Actions (Simplified cleanly on mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenOrders}
              aria-label={`سفارش‌های من${
                ordersCount > 0 ? `، ${toPersianDigits(ordersCount)} سفارش` : ''
              }`}
              className="hidden sm:flex h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50/70 transition-colors items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <ClipboardList className="w-4 h-4" strokeWidth={1.75} />
              <span>سفارش‌های من</span>
              {ordersCount > 0 && (
                <span className="tabular-nums text-xs font-semibold text-blue-700">
                  ({toPersianDigits(ordersCount)})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={currentUser ? 'حساب کاربری' : 'ورود یا ثبت‌نام'}
              className="hidden lg:flex h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium text-slate-700 hover:text-blue-700 hover:bg-blue-50/70 transition-colors items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <UserRound className="w-4 h-4" strokeWidth={1.75} />
              <span className="max-w-[110px] truncate">
                {currentUser
                  ? currentUser.fullName.split(' ')[0]
                  : 'ورود / ثبت‌نام'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`سبد خرید، ${toPersianDigits(cartCount)} کالا`}
              className="h-10 px-3 sm:px-4 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.8} />
              <span className="hidden sm:inline">سبد خرید</span>
              <span className="tabular-nums min-w-[20px] h-5 px-1.5 rounded-md bg-white/20 text-white text-xs font-semibold flex items-center justify-center">
                {toPersianDigits(cartCount)}
              </span>
            </button>
          </div>
        </div>

        {/* Live Search (Mobile) */}
        <div className="md:hidden px-3.5 pb-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="جستجوی محصول..."
              aria-label="جستجوی زنده محصولات"
              className="w-full h-10 pr-10 pl-9 rounded-lg bg-slate-100 text-sm text-slate-900 placeholder:text-slate-400 border border-transparent focus:border-blue-600 focus:bg-white focus:outline-none transition-colors"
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
      </header>

      {/* Slide-over Hamburger Menu Drawer (from Right) */}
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
            {/* Drawer Header */}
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

            {/* Drawer Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Primary Links */}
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
                    <span>سفارش‌های من</span>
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
                    <ShoppingBag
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

              {/* Category Accordion with Subcategories */}
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <p className="px-3 text-xs font-semibold text-slate-400">
                  دسته‌بندی محصولات
                </p>
                <div className="space-y-1">
                  {categories.map((category) => {
                    const subcategories = category.subcategories ?? [];
                    const hasSubs = subcategories.length > 0;
                    const isExpanded = expandedCategoryIds.includes(
                      category.id
                    );
                    const isActive =
                      category.id === activeCategory && !activeSubcategory;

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
                            {subcategories.map((sub) => {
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

            {/* Quiet Drawer Footer */}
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
