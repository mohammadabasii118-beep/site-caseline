import { useState } from 'react';
import { FolderTree, Plus, RotateCcw, X } from 'lucide-react';
import type { CategoryDefinition, CategoryId } from '../../types/store';
import { toPersianDigits } from '../../utils/format';

interface AdminMenuManagerProps {
  categories: CategoryDefinition[];
  onAddSubcategory: (categoryId: CategoryId, name: string) => void;
  onRemoveSubcategory: (categoryId: CategoryId, name: string) => void;
  onResetMenu: () => void;
}

const QUICK_SUGGESTIONS = ['آیفون', 'سامسونگ', 'شیائومی', 'عمومی'];

export function AdminMenuManager({
  categories,
  onAddSubcategory,
  onRemoveSubcategory,
  onResetMenu,
}: AdminMenuManagerProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmReset, setConfirmReset] = useState(false);

  const manageableCategories = categories.filter((c) => c.id !== 'all');

  const handleAdd = (category: CategoryDefinition, customName?: string) => {
    const raw = customName ?? drafts[category.id] ?? '';
    const clean = raw.trim();
    if (!clean) {
      setErrors((prev) => ({
        ...prev,
        [category.id]: 'لطفاً نام زیرمجموعه را وارد کنید.',
      }));
      return;
    }

    const existing = category.subcategories ?? [];
    if (existing.includes(clean)) {
      setErrors((prev) => ({
        ...prev,
        [category.id]: `زیرمجموعه «${clean}» قبلاً اضافه شده است.`,
      }));
      return;
    }

    onAddSubcategory(category.id, clean);
    setDrafts((prev) => ({ ...prev, [category.id]: '' }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next[category.id];
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <FolderTree className="w-5 h-5 text-blue-600 dark:text-indigo-400" strokeWidth={1.85} />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              مدیریت منو و زیرمجموعه‌ها
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            برای هر دسته‌بندی می‌توانید زیرمجموعه دلخواه (مثل آیفون، سامسونگ، شیائومی) بسازید تا بلافاصله در منوی همبرگری نمایش داده شود.
          </p>
        </div>

        {confirmReset ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onResetMenu();
                setConfirmReset(false);
              }}
              className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              تایید بازگردانی
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 text-xs cursor-pointer"
            >
              لغو
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگردانی منوی پیش‌فرض</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {manageableCategories.map((category) => {
          const subs = category.subcategories ?? [];
          const draft = drafts[category.id] ?? '';
          const error = errors[category.id];
          const availableSuggestions = QUICK_SUGGESTIONS.filter(
            (item) => !subs.includes(item)
          );

          return (
            <section
              key={category.id}
              className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 space-y-4 flex flex-col"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {category.label}
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {toPersianDigits(subs.length)} زیرمجموعه
                </span>
              </div>

              {/* Current Subcategories */}
              <div className="min-h-[42px]">
                {subs.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 py-2">
                    هنوز زیرمجموعه‌ای برای «{category.label}» تعریف نشده است.
                  </p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {subs.map((sub) => (
                      <li
                        key={sub}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.07] text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          onClick={() => onRemoveSubcategory(category.id, sub)}
                          aria-label={`حذف ${sub} از ${category.label}`}
                          className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-0.5 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Quick Suggestions */}
              {availableSuggestions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-400 dark:text-slate-500 ml-1">افزودن سریع:</span>
                  {availableSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleAdd(category, suggestion)}
                      className="px-2.5 py-1 rounded-md border border-dashed border-slate-300 dark:border-white/[0.15] bg-slate-50 dark:bg-[#0B0F19] hover:border-blue-400 dark:hover:border-indigo-400/60 hover:bg-blue-50 dark:hover:bg-indigo-500/15 hover:text-blue-700 dark:hover:text-indigo-300 text-slate-600 dark:text-slate-400 font-medium transition-colors cursor-pointer"
                    >
                      + {suggestion}
                    </button>
                  ))}
                </div>
              )}

              {/* Add Custom Subcategory */}
              <div className="mt-auto pt-2 space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDrafts((prev) => ({
                        ...prev,
                        [category.id]: e.target.value,
                      }));
                      if (error) {
                        setErrors((prev) => {
                          const next = { ...prev };
                          delete next[category.id];
                          return next;
                        });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAdd(category);
                      }
                    }}
                    placeholder={`نام زیرمجموعه جدید برای ${category.label}...`}
                    aria-label={`نام زیرمجموعه جدید برای ${category.label}`}
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={() => handleAdd(category)}
                    className="h-9 px-3.5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن</span>
                  </button>
                </div>
                {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
