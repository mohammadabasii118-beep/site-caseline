import { useState } from 'react';
import {
  ArrowUpDown,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import type { PhoneBrandFilter, SortOption } from '../types/store';
import {
  formatNumberFa,
  parsePriceInput,
  toPersianDigits,
} from '../utils/format';

interface SmartFilterBarProps {
  brandOptions: { id: PhoneBrandFilter; label: string }[];
  sortOptions: { id: SortOption; label: string }[];
  activeBrand: PhoneBrandFilter;
  onBrandChange: (brand: PhoneBrandFilter) => void;
  minPriceInput: string;
  maxPriceInput: string;
  onMinPriceChange: (value: string) => void;
  onMaxPriceChange: (value: string) => void;
  inStockOnly: boolean;
  onInStockChange: (value: boolean) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  hasActiveFilters: boolean;
  activeFilterCount: number;
  onResetFilters: () => void;
}

export function SmartFilterBar({
  brandOptions,
  sortOptions,
  activeBrand,
  onBrandChange,
  minPriceInput,
  maxPriceInput,
  onMinPriceChange,
  onMaxPriceChange,
  inStockOnly,
  onInStockChange,
  sortBy,
  onSortChange,
  hasActiveFilters,
  activeFilterCount,
  onResetFilters,
}: SmartFilterBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const parsedMin = parsePriceInput(minPriceInput);
  const parsedMax = parsePriceInput(maxPriceInput);
  const isInvalidPriceRange =
    parsedMin !== null && parsedMax !== null && parsedMin > parsedMax;

  const formatInputDisplay = (raw: string): string => {
    const parsed = parsePriceInput(raw);
    return parsed !== null ? formatNumberFa(parsed) : '';
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 sm:p-4 space-y-3">
      {/* Mobile Toggle + Sort Row */}
      <div className="flex items-center justify-between gap-3 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className={`h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
            mobileOpen || activeFilterCount > 0
              ? 'border-blue-600 bg-blue-50 text-blue-800'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" strokeWidth={1.8} />
          <span>فیلترهای هوشمند</span>
          {activeFilterCount > 0 && (
            <span className="tabular-nums min-w-[20px] h-5 px-1.5 rounded-md bg-blue-600 text-white text-xs flex items-center justify-center">
              {toPersianDigits(activeFilterCount)}
            </span>
          )}
        </button>

        <div className="relative flex items-center">
          <ArrowUpDown
            className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none"
            strokeWidth={1.8}
          />
          <select
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as SortOption)}
            aria-label="مرتب‌سازی محصولات"
            className="h-10 pr-8 pl-3 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 focus:border-blue-600 focus:bg-white focus:outline-none cursor-pointer"
          >
            {sortOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Controls (Always visible on lg+, toggleable on mobile) */}
      <div
        className={`${
          mobileOpen ? 'flex' : 'hidden'
        } lg:flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100`}
      >
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-3">
          {/* Compatible Phone Model Filter */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1 whitespace-nowrap shrink-0">
              <Smartphone className="w-3.5 h-3.5 text-slate-400" />
              <span>مدل گوشی:</span>
            </span>
            <select
              value={activeBrand}
              onChange={(e) =>
                onBrandChange(e.target.value as PhoneBrandFilter)
              }
              aria-label="فیلتر مدل گوشی سازگار"
              className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none transition-colors cursor-pointer min-w-[126px]"
            >
              {brandOptions.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.label}
                </option>
              ))}
            </select>
          </div>

          <span
            aria-hidden="true"
            className="hidden lg:inline-block h-5 w-px bg-slate-200"
          />

          {/* Price Range (Toman) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
              قیمت (تومان):
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="numeric"
                value={formatInputDisplay(minPriceInput)}
                onChange={(e) => onMinPriceChange(e.target.value)}
                placeholder="از حداقل"
                aria-label="حداقل قیمت به تومان"
                className={`w-28 sm:w-32 h-9 px-2.5 rounded-lg border text-xs sm:text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                  isInvalidPriceRange
                    ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500'
                    : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                }`}
              />
              <span className="text-xs text-slate-400">تا</span>
              <input
                type="text"
                inputMode="numeric"
                value={formatInputDisplay(maxPriceInput)}
                onChange={(e) => onMaxPriceChange(e.target.value)}
                placeholder="تا حداکثر"
                aria-label="حداکثر قیمت به تومان"
                className={`w-28 sm:w-32 h-9 px-2.5 rounded-lg border text-xs sm:text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                  isInvalidPriceRange
                    ? 'border-amber-400 bg-amber-50/40 focus:border-amber-500'
                    : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                }`}
              />
            </div>
          </div>

          <span
            aria-hidden="true"
            className="hidden lg:inline-block h-5 w-px bg-slate-200"
          />

          {/* In-Stock Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={inStockOnly}
            onClick={() => onInStockChange(!inStockOnly)}
            className="h-9 inline-flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex items-center w-10 h-5.5 p-0.5 rounded-full transition-colors duration-200 ${
                inStockOnly ? 'bg-blue-600' : 'bg-slate-200'
              }`}
            >
              <span
                className={`w-4.5 h-4.5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  inStockOnly ? '-translate-x-[18px]' : 'translate-x-0'
                }`}
              />
            </span>
            <span>فقط کالاهای موجود</span>
          </button>
        </div>

        {/* Desktop Sort + Reset Button */}
        <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0">
          <div className="hidden lg:flex relative items-center">
            <ArrowUpDown
              className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none"
              strokeWidth={1.8}
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="مرتب‌سازی محصولات"
              className="h-9 pr-8 pl-3 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none transition-colors cursor-pointer"
            >
              {sortOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!hasActiveFilters}
            onClick={onResetFilters}
            className={`h-9 px-3 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              hasActiveFilters
                ? 'text-blue-700 bg-blue-50 hover:bg-blue-100 cursor-pointer'
                : 'text-slate-300 bg-slate-50 cursor-not-allowed'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.9} />
            <span>پاک کردن فیلترها</span>
          </button>
        </div>
      </div>

      {/* Inline Price Range Warning */}
      {isInvalidPriceRange && (
        <p className="text-xs text-amber-700 bg-amber-50/70 rounded-lg px-3 py-1.5">
          حداقل قیمت نباید از حداکثر قیمت بیشتر باشد؛ لطفاً مقادیر را اصلاح کنید.
        </p>
      )}
    </div>
  );
}
