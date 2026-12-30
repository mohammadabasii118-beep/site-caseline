import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  LayoutGrid,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  HOMEPAGE_SECTION_META,
} from '../../data/homepageSections';
import type { HomepageSectionConfig, Product } from '../../types/store';
import { formatPriceToman, toPersianDigits } from '../../utils/format';
import { ProductVisual } from '../ProductVisual';

interface AdminHomepageSectionsManagerProps {
  sections: HomepageSectionConfig[];
  products: Product[];
  onSave: (next: HomepageSectionConfig[]) => Promise<void> | void;
}

export function AdminHomepageSectionsManager({
  sections,
  products,
  onSave,
}: AdminHomepageSectionsManagerProps) {
  const [draft, setDraft] = useState<HomepageSectionConfig[]>(() =>
    structuredClone(sections.length > 0 ? sections : DEFAULT_HOMEPAGE_SECTIONS)
  );
  const [productSearchBySection, setProductSearchBySection] = useState<
    Record<string, string>
  >({});
  const [expandedPickerId, setExpandedPickerId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status !== 'draft'),
    [products]
  );

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const updateSection = (
    id: HomepageSectionConfig['id'],
    updater: (current: HomepageSectionConfig) => HomepageSectionConfig
  ) => {
    setDraft((prev) => prev.map((s) => (s.id === id ? updater(s) : s)));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const moveProductInSection = (
    sectionId: HomepageSectionConfig['id'],
    index: number,
    direction: -1 | 1
  ) => {
    updateSection(sectionId, (sec) => {
      const target = index + direction;
      if (target < 0 || target >= sec.productIds.length) return sec;
      const ids = [...sec.productIds];
      const [moved] = ids.splice(index, 1);
      ids.splice(target, 0, moved);
      return { ...sec, productIds: ids };
    });
  };

  const toggleProductInSection = (
    sectionId: HomepageSectionConfig['id'],
    productId: string
  ) => {
    updateSection(sectionId, (sec) => {
      const exists = sec.productIds.includes(productId);
      if (exists) {
        return {
          ...sec,
          productIds: sec.productIds.filter((id) => id !== productId),
        };
      }
      if (sec.productIds.length >= 30) return sec;
      return {
        ...sec,
        productIds: [...sec.productIds, productId],
      };
    });
  };

  const handleSave = async () => {
    setFeedback(null);
    setIsSaving(true);
    try {
      const cleaned = draft.map((s) => ({
        ...s,
        title: s.title.trim() || HOMEPAGE_SECTION_META[s.id].defaultLabel,
        maxItems: Math.max(3, Math.min(20, Math.round(Number(s.maxItems) || 10))),
      }));
      await onSave(cleaned);
      setDraft(cleaned);
      setFeedback({
        type: 'success',
        text: 'چیدمان و تنظیمات بخش‌های صفحه اصلی با موفقیت ذخیره شد.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره تنظیمات بخش‌های صفحه اصلی.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setDraft(structuredClone(DEFAULT_HOMEPAGE_SECTIONS));
    setFeedback(null);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-indigo-500/15 border border-blue-200/80 dark:border-indigo-500/25 text-blue-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <LayoutGrid className="w-5 h-5" strokeWidth={1.9} />
          </span>
          <div className="space-y-1">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              مدیریت بخش‌های صفحه اصلی
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              عنوان، ترتیب نمایش، وضعیت فعال بودن و محصولات هر بخش (خودکار یا انتخاب دستی مثل «پربازدیدها» و «محصولات منتخب») را ویرایش کنید.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleReset}
            className="h-10 px-4 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگردانی پیش‌فرض</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isSaving ? 'در حال ذخیره...' : 'ذخیره چیدمان صفحه اصلی'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/12 border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-4">
        {draft.map((section, idx) => {
          const meta = HOMEPAGE_SECTION_META[section.id];
          const searchQ = (productSearchBySection[section.id] || '').trim().toLowerCase();
          const filteredCatalog = publishedProducts.filter((p) =>
            searchQ
              ? p.name.toLowerCase().includes(searchQ) ||
                p.categoryLabel.toLowerCase().includes(searchQ)
              : true
          );
          const isPickerOpen = expandedPickerId === section.id;

          return (
            <div
              key={section.id}
              className={`bg-white dark:bg-[#111827] rounded-xl border transition-colors p-4 sm:p-5 space-y-4 ${
                section.enabled
                  ? 'border-slate-200/90 dark:border-white/[0.08]'
                  : 'border-slate-200/60 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#0B0F19]/70 opacity-85'
              }`}
            >
              {/* Header row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-white/[0.06]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                      aria-label="انتقال بخش به بالا"
                      className="w-6 h-6 rounded border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-blue-50 dark:hover:bg-indigo-500/15 hover:text-blue-600 dark:hover:text-indigo-300 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.length - 1}
                      onClick={() => moveSection(idx, 1)}
                      aria-label="انتقال بخش به پایین"
                      className="w-6 h-6 rounded border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-blue-50 dark:hover:bg-indigo-500/15 hover:text-blue-600 dark:hover:text-indigo-300 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-blue-600 dark:text-indigo-400 tabular-nums">
                        #{toPersianDigits(idx + 1)}
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {section.title || meta.defaultLabel}
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {meta.defaultLabel}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={section.enabled}
                  onClick={() =>
                    updateSection(section.id, (s) => ({
                      ...s,
                      enabled: !s.enabled,
                    }))
                  }
                  className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg border text-xs font-semibold transition-colors shrink-0 self-start sm:self-center cursor-pointer ${
                    section.enabled
                      ? 'border-blue-200 dark:border-indigo-500/30 bg-blue-50 dark:bg-indigo-500/15 text-blue-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span
                    className={`relative w-8 h-4 rounded-full transition-colors ${
                      section.enabled ? 'bg-blue-600 dark:bg-[#6366F1]' : 'bg-slate-300 dark:bg-white/20'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-3 h-3 rounded-full bg-white shadow-sm transition-all ${
                        section.enabled ? 'left-0.5' : 'right-0.5'
                      }`}
                    />
                  </span>
                  <span>{section.enabled ? 'نمایش در صفحه اصلی' : 'مخفی'}</span>
                </button>
              </div>

              {/* Fields */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`hp-title-${section.id}`}
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    عنوان بخش
                  </label>
                  <input
                    id={`hp-title-${section.id}`}
                    type="text"
                    value={section.title}
                    onChange={(e) =>
                      updateSection(section.id, (s) => ({
                        ...s,
                        title: e.target.value,
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    نحوه انتخاب محصولات
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(section.id, (s) => ({
                          ...s,
                          mode: 'auto',
                        }))
                      }
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        section.mode === 'auto'
                          ? 'border-blue-600 dark:border-[#6366F1] bg-blue-600 dark:bg-[#6366F1] text-white'
                          : 'border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      خودکار
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateSection(section.id, (s) => ({
                          ...s,
                          mode: 'manual',
                        }));
                        setExpandedPickerId(section.id);
                      }}
                      className={`h-10 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        section.mode === 'manual'
                          ? 'border-blue-600 dark:border-[#6366F1] bg-blue-600 dark:bg-[#6366F1] text-white'
                          : 'border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      انتخاب دستی
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor={`hp-max-${section.id}`}
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    حداکثر تعداد نمایش (۳ تا ۲۰)
                  </label>
                  <input
                    id={`hp-max-${section.id}`}
                    type="number"
                    min={3}
                    max={20}
                    value={section.maxItems}
                    onChange={(e) =>
                      updateSection(section.id, (s) => ({
                        ...s,
                        maxItems: Math.max(
                          3,
                          Math.min(20, Math.round(Number(e.target.value) || 3))
                        ),
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white tabular-nums focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                  />
                </div>
              </div>

              {section.mode === 'auto' ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/70 dark:border-white/[0.07] rounded-lg px-3 py-2">
                  {meta.autoHint}
                </p>
              ) : (
                <div className="space-y-3 rounded-xl border border-blue-100 dark:border-indigo-500/20 bg-blue-50/40 dark:bg-indigo-500/10 p-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      محصولات انتخاب‌شده ({toPersianDigits(section.productIds.length)} مورد)
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedPickerId(isPickerOpen ? null : section.id)
                      }
                      className="h-8 px-3 rounded-lg bg-white dark:bg-[#111827] border border-blue-200 dark:border-indigo-500/30 hover:bg-blue-600 dark:hover:bg-[#6366F1] hover:text-white text-blue-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors self-start sm:self-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {isPickerOpen ? 'بستن لیست انتخاب' : 'افزودن / تغییر محصولات'}
                      </span>
                    </button>
                  </div>

                  {section.productIds.length === 0 ? (
                    <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-500/25 rounded-lg px-3 py-2">
                      هنوز محصولی انتخاب نشده است؛ در این حالت این بخش تا زمانی که محصولی اضافه نکنید نمایش داده نمی‌شود.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {section.productIds.map((pid, pIdx) => {
                        const prod = productsById.get(pid);
                        if (!prod) return null;
                        return (
                          <div
                            key={`${section.id}-sel-${pid}`}
                            className="flex items-center gap-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.09] p-2"
                          >
                            <div className="w-10 h-10 rounded-md overflow-hidden bg-slate-50 dark:bg-[#0B0F19] shrink-0">
                              <ProductVisual
                                product={prod}
                                selectedColorHex={prod.colors[0]?.hex || '#2563EB'}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {prod.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                {formatPriceToman(prod.price)}
                              </p>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={pIdx === 0}
                                onClick={() =>
                                  moveProductInSection(section.id, pIdx, -1)
                                }
                                aria-label="جلوتر"
                                className="w-6 h-6 rounded hover:bg-slate-100 dark:hover:bg-white/[0.08] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={pIdx === section.productIds.length - 1}
                                onClick={() =>
                                  moveProductInSection(section.id, pIdx, 1)
                                }
                                aria-label="عقب‌تر"
                                className="w-6 h-6 rounded hover:bg-slate-100 dark:hover:bg-white/[0.08] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleProductInSection(section.id, pid)
                                }
                                aria-label="حذف از بخش"
                                className="w-6 h-6 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {isPickerOpen && (
                    <div className="rounded-xl border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] p-3 space-y-2.5">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={productSearchBySection[section.id] || ''}
                          onChange={(e) =>
                            setProductSearchBySection((prev) => ({
                              ...prev,
                              [section.id]: e.target.value,
                            }))
                          }
                          placeholder="جستجو در نام یا دسته‌بندی محصول..."
                          className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
                        />
                      </div>

                      <div className="max-h-60 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {filteredCatalog.map((prod) => {
                          const selected = section.productIds.includes(prod.id);
                          return (
                            <button
                              key={`${section.id}-pick-${prod.id}`}
                              type="button"
                              onClick={() =>
                                toggleProductInSection(section.id, prod.id)
                              }
                              className={`flex items-center gap-2 rounded-lg border p-2 text-right transition-colors cursor-pointer ${
                                selected
                                  ? 'border-blue-600 bg-blue-50'
                                  : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:border-blue-300 dark:hover:border-indigo-400/45'
                              }`}
                            >
                              <div className="w-9 h-9 rounded-md overflow-hidden bg-slate-50 dark:bg-[#0B0F19] shrink-0">
                                <ProductVisual
                                  product={prod}
                                  selectedColorHex={
                                    prod.colors[0]?.hex || '#2563EB'
                                  }
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                  {prod.name}
                                </p>
                                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {prod.categoryLabel}
                                </p>
                              </div>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                                  selected
                                    ? 'bg-blue-600 text-white'
                                    : 'border border-slate-300 dark:border-white/[0.15] text-transparent'
                                }`}
                              >
                                <Check className="w-3 h-3" />
                              </span>
                            </button>
                          );
                        })}
                        {filteredCatalog.length === 0 && (
                          <p className="col-span-full text-center text-xs text-slate-400 dark:text-slate-500 py-4">
                            محصولی با این عبارت پیدا نشد.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
