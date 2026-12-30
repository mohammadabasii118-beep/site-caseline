import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import { isDiscountExhausted, isDiscountExpired } from '../../data/discounts';
import type { DiscountRule } from '../../types/store';
import {
  formatPriceToman,
  parsePriceInput,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/format';

interface AdminCouponsManagerProps {
  discountCodes: DiscountRule[];
  onSaveCode: (rule: DiscountRule, originalCode?: string) => void;
  onToggleCode: (code: string) => void;
  onDeleteCode: (code: string) => void;
}

export function AdminCouponsManager({
  discountCodes,
  onSaveCode,
  onToggleCode,
  onDeleteCode,
}: AdminCouponsManagerProps) {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [typeInput, setTypeInput] = useState<'percent' | 'fixed'>('percent');
  const [valueInput, setValueInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [expiresAtInput, setExpiresAtInput] = useState('');
  const [maxUsesInput, setMaxUsesInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(
    null
  );

  const resetForm = () => {
    setEditingCode(null);
    setCodeInput('');
    setTypeInput('percent');
    setValueInput('');
    setLabelInput('');
    setExpiresAtInput('');
    setMaxUsesInput('');
    setError(null);
  };

  const startEdit = (rule: DiscountRule) => {
    setEditingCode(rule.code);
    setCodeInput(rule.code);
    setTypeInput(rule.type);
    setValueInput(String(rule.value));
    setLabelInput(rule.label);
    setExpiresAtInput(rule.expiresAt || '');
    setMaxUsesInput(rule.maxUses ? String(rule.maxUses) : '');
    setError(null);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleanCode = toEnglishDigits(codeInput).trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(cleanCode)) {
      setError('کد تخفیف باید ۳ تا ۲۰ کاراکتر انگلیسی یا عدد بدون فاصله باشد.');
      return;
    }

    const parsedVal = parsePriceInput(valueInput);
    if (parsedVal === null || parsedVal <= 0) {
      setError('مقدار تخفیف باید عددی بزرگ‌تر از صفر باشد.');
      return;
    }
    if (typeInput === 'percent' && parsedVal > 100) {
      setError('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.');
      return;
    }

    const duplicate = discountCodes.some(
      (c) =>
        c.code.toUpperCase() === cleanCode &&
        (!editingCode || c.code.toUpperCase() !== editingCode.toUpperCase())
    );
    if (duplicate) {
      setError('این کد تخفیف قبلاً ثبت شده است.');
      return;
    }

    const parsedMaxUses =
      maxUsesInput.trim() === '' ? null : parsePriceInput(maxUsesInput);
    if (maxUsesInput.trim() !== '' && (parsedMaxUses === null || parsedMaxUses < 1)) {
      setError('سقف تعداد استفاده باید عددی مثبت باشد یا خالی بماند.');
      return;
    }

    const existing = editingCode
      ? discountCodes.find((c) => c.code === editingCode)
      : undefined;

    const autoLabel =
      typeInput === 'percent'
        ? `${toPersianDigits(parsedVal)}٪ تخفیف روی جمع سبد خرید`
        : `${formatPriceToman(parsedVal)} تخفیف روی سفارش`;

    onSaveCode(
      {
        id: existing?.id || `code-${Date.now()}`,
        code: cleanCode,
        type: typeInput,
        value: parsedVal,
        label: labelInput.trim() || autoLabel,
        enabled: existing?.enabled ?? true,
        expiresAt: expiresAtInput.trim(),
        maxUses: parsedMaxUses,
        usedCount: existing?.usedCount ?? 0,
      },
      editingCode || undefined
    );
    resetForm();
  };

  return (
    <div className="space-y-6">
      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4"
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {editingCode ? `ویرایش کد «${editingCode}»` : 'تعریف کد تخفیف جدید'}
            </h2>
          </div>
          {editingCode && (
            <button
              type="button"
              onClick={resetForm}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04] inline-flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>انصراف</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="coupon-code"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              کد تخفیف (انگلیسی)
            </label>
            <input
              id="coupon-code"
              type="text"
              dir="ltr"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                if (error) setError(null);
              }}
              placeholder="YELDA20"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left uppercase font-semibold text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="coupon-type"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              نوع تخفیف
            </label>
            <select
              id="coupon-type"
              value={typeInput}
              onChange={(e) =>
                setTypeInput(e.target.value as 'percent' | 'fixed')
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none cursor-pointer"
            >
              <option value="percent">درصدی (٪)</option>
              <option value="fixed">مبلغ ثابت (تومان)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="coupon-value"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {typeInput === 'percent' ? 'درصد تخفیف' : 'مبلغ تخفیف (تومان)'}
            </label>
            <input
              id="coupon-value"
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={valueInput}
              onChange={(e) => {
                setValueInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder={typeInput === 'percent' ? '15' : '100000'}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="coupon-max-uses"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              سقف تعداد استفاده (اختیاری)
            </label>
            <input
              id="coupon-max-uses"
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={maxUsesInput}
              onChange={(e) => {
                setMaxUsesInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="نامحدود"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="coupon-label"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              توضیح کوتاه (اختیاری)
            </label>
            <input
              id="coupon-label"
              type="text"
              value={labelInput}
              onChange={(e) => setLabelInput(e.target.value)}
              placeholder="مثلاً تخفیف ویژه جشنواره پاییزه"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="coupon-expiry"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              تاریخ انقضا (اختیاری)
            </label>
            <input
              id="coupon-expiry"
              type="date"
              dir="ltr"
              value={expiresAtInput}
              onChange={(e) => setExpiresAtInput(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-10 px-4 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{editingCode ? 'ذخیره تغییرات' : 'افزودن کد تخفیف'}</span>
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
      </form>

      {/* Active Codes List */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06]">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            لیست کدهای تخفیف ({toPersianDigits(discountCodes.length)})
          </h3>
        </div>

        {discountCodes.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            هنوز کد تخفیفی ثبت نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-[#0B0F19] text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.09]">
                <tr>
                  <th className="py-3 px-4 font-semibold">کد</th>
                  <th className="py-3 px-3 font-semibold">مقدار و توضیح</th>
                  <th className="py-3 px-3 font-semibold">استفاده</th>
                  <th className="py-3 px-3 font-semibold">انقضا</th>
                  <th className="py-3 px-3 font-semibold">وضعیت</th>
                  <th className="py-3 px-4 font-semibold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {discountCodes.map((rule) => {
                  const expired = isDiscountExpired(rule);
                  const exhausted = isDiscountExhausted(rule);
                  const isActive = rule.enabled !== false;

                  return (
                    <tr key={rule.code} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.04]">
                      <td className="py-3 px-4">
                        <span
                          dir="ltr"
                          className="font-bold text-blue-950 dark:text-indigo-200 tracking-wide inline-block"
                        >
                          {rule.code}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {rule.type === 'percent'
                            ? `${toPersianDigits(rule.value)}٪`
                            : formatPriceToman(rule.value)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{rule.label}</p>
                      </td>
                      <td className="py-3 px-3 tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {toPersianDigits(rule.usedCount ?? 0)}
                        {rule.maxUses
                          ? ` / ${toPersianDigits(rule.maxUses)}`
                          : ' (نامحدود)'}
                      </td>
                      <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                        {rule.expiresAt ? (
                          <span
                            dir="ltr"
                            className={
                              expired
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-400'
                            }
                          >
                            {rule.expiresAt}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">بدون انقضا</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleCode(rule.code)}
                          className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                            !isActive
                              ? 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400'
                              : expired || exhausted
                              ? 'bg-rose-50 dark:bg-rose-500/12 text-rose-700 dark:text-rose-300'
                              : 'bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {!isActive
                            ? 'غیرفعال'
                            : expired
                            ? 'منقضی شده'
                            : exhausted
                            ? 'تکمیل شده'
                            : 'فعال'}
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        {confirmDeleteCode === rule.code ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCode(rule.code);
                                setConfirmDeleteCode(null);
                              }}
                              className="h-7 px-2.5 rounded-md bg-rose-600 text-white text-xs font-medium cursor-pointer"
                            >
                              حذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCode(null)}
                              className="h-7 px-2 rounded-md border border-slate-200 dark:border-white/[0.09] text-slate-600 dark:text-slate-400 text-xs cursor-pointer"
                            >
                              لغو
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEdit(rule)}
                              aria-label={`ویرایش ${rule.code}`}
                              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:border-blue-400 dark:hover:border-indigo-400/60 hover:text-blue-700 dark:hover:text-indigo-300 text-slate-600 dark:text-slate-400 flex items-center justify-center cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCode(rule.code)}
                              aria-label={`حذف ${rule.code}`}
                              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:border-rose-400 dark:hover:border-rose-400/60 hover:text-rose-600 dark:hover:text-rose-400 text-slate-600 dark:text-slate-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
