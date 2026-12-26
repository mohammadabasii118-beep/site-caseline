import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
  ProductBrand,
} from '../types/store';
import { toPersianDigits } from '../utils/format';
import { CASE_SUBCATEGORY_ITEMS } from '../utils/productHelpers';

interface CategoryBarProps {
  categories: CategoryDefinition[];
  activeCategory: CategoryId;
  activeBrand?: ProductBrand | null;
  onSelectCategory: (id: CategoryId) => void;
  onSelectBrandSubcategory?: (
    categoryId: CategoryId,
    brand: ProductBrand | null
  ) => void;
  resultCount: number;
}

export function CategoryBar({
  categories,
  activeCategory,
  activeBrand = null,
  onSelectCategory,
  onSelectBrandSubcategory,
  resultCount,
}: CategoryBarProps) {
  const [openDropdownId, setOpenDropdownId] = useState<CategoryId | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openDropdownId) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openDropdownId]);

  return (
    <div
      ref={containerRef}
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4"
    >
      <div
        role="tablist"
        aria-label="دسته‌بندی محصولات"
        className="flex items-center gap-1.5 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0 -mx-1 px-1"
      >
        {categories.map((category) => {
          const isActive = category.id === activeCategory;
          const isCase = category.id === 'case';
          const isOpen = openDropdownId === category.id;

          if (isCase) {
            return (
              <div
                key={category.id}
                className="relative shrink-0"
                onMouseEnter={() => setOpenDropdownId('case')}
                onMouseLeave={() => setOpenDropdownId(null)}
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setOpenDropdownId((prev) =>
                      prev === 'case' ? null : 'case'
                    );
                    onSelectCategory('case');
                  }}
                  className={`h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  <span>{category.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-10 pt-1.5 z-40 min-w-[190px]"
                  >
                    <div className="rounded-xl border border-slate-200 bg-white shadow-lg py-1.5">
                      {CASE_SUBCATEGORY_ITEMS.map((item) => {
                        const subActive =
                          activeCategory === 'case' &&
                          (item.brand === null
                            ? !activeBrand
                            : activeBrand === item.brand);
                        return (
                          <button
                            key={item.label}
                            role="menuitem"
                            type="button"
                            onClick={() => {
                              setOpenDropdownId(null);
                              if (onSelectBrandSubcategory) {
                                onSelectBrandSubcategory('case', item.brand);
                              } else {
                                onSelectCategory('case');
                              }
                            }}
                            className={`w-full px-3.5 py-2 text-right text-xs sm:text-sm font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              subActive
                                ? 'bg-blue-50 text-blue-700'
                                : 'text-slate-700 hover:bg-slate-50 hover:text-blue-700'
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
                    </div>
                  </div>
                )}
              </div>
            );
          }

          return (
            <button
              key={category.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onSelectCategory(category.id)}
              className={`h-10 px-4 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      <p className="text-sm text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
        {toPersianDigits(resultCount)} محصول
      </p>
    </div>
  );
}
