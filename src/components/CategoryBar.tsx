import type { CategoryDefinition, CategoryId } from '../types/store';
import { toPersianDigits } from '../utils/format';

interface CategoryBarProps {
  categories: CategoryDefinition[];
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
  resultCount: number;
}

export function CategoryBar({
  categories,
  activeCategory,
  onSelectCategory,
  resultCount,
}: CategoryBarProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
      <div
        role="tablist"
        aria-label="دسته‌بندی محصولات"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 -mx-1 px-1"
      >
        {categories.map((category) => {
          const isActive = category.id === activeCategory;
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
