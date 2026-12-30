import { useEffect, useState, type FormEvent } from 'react';
import { Check, Truck } from 'lucide-react';
import type { ShippingSettings } from '../../types/store';
import {
  formatPriceToman,
  parsePriceInput,
} from '../../utils/format';

interface AdminShippingManagerProps {
  shippingSettings: ShippingSettings;
  onSaveShippingSettings: (next: ShippingSettings) => void;
}

export function AdminShippingManager({
  shippingSettings,
  onSaveShippingSettings,
}: AdminShippingManagerProps) {
  const [thresholdInput, setThresholdInput] = useState(
    String(shippingSettings.freeShippingThreshold)
  );
  const [methodsDraft, setMethodsDraft] = useState(
    shippingSettings.methods.map((m) => ({
      ...m,
      costInput: String(m.cost),
    }))
  );
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setThresholdInput(String(shippingSettings.freeShippingThreshold));
    setMethodsDraft(
      shippingSettings.methods.map((m) => ({
        ...m,
        costInput: String(m.cost),
      }))
    );
  }, [shippingSettings]);

  const handleToggleMethod = (id: string) => {
    const enabledCount = methodsDraft.filter((m) => m.enabled).length;
    const target = methodsDraft.find((m) => m.id === id);
    if (target?.enabled && enabledCount <= 1) {
      setError('حداقل یک روش ارسال باید فعال باقی بماند.');
      return;
    }
    setError(null);
    setMethodsDraft((prev) =>
      prev.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
    );
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const thresholdVal =
      thresholdInput.trim() === '' ? 0 : parsePriceInput(thresholdInput);
    if (thresholdVal === null || thresholdVal < 0) {
      setError('حداقل مبلغ ارسال رایگان نامعتبر است.');
      return;
    }

    const updatedMethods = [];
    for (const draft of methodsDraft) {
      const parsedCost =
        draft.costInput.trim() === '' ? 0 : parsePriceInput(draft.costInput);
      if (parsedCost === null || parsedCost < 0) {
        setError(`هزینه روش «${draft.title}» نامعتبر است.`);
        return;
      }
      updatedMethods.push({
        id: draft.id,
        title: draft.title.trim() || draft.id,
        subtitle: draft.subtitle.trim(),
        cost: parsedCost,
        enabled: draft.enabled,
      });
    }

    if (!updatedMethods.some((m) => m.enabled)) {
      setError('حداقل یک روش ارسال باید فعال باقی بماند.');
      return;
    }

    setError(null);
    onSaveShippingSettings({
      freeShippingThreshold: thresholdVal,
      methods: updatedMethods,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              تنظیمات روش‌های ارسال و ارسال رایگان
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              این مبالغ بلافاصله در مرحله تسویه‌حساب سبد خرید روی جمع کل سفارش اعمال می‌شوند.
            </p>
          </div>
        </div>

        <div className="max-w-sm space-y-1.5 pt-2">
          <label
            htmlFor="free-shipping-threshold"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            حداقل مبلغ برای ارسال رایگان (تومان)
          </label>
          <input
            id="free-shipping-threshold"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={thresholdInput}
            onChange={(e) => {
              setThresholdInput(e.target.value);
              if (error) setError(null);
            }}
            placeholder="1500000"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            برای غیرفعال کردن ارسال رایگان، عدد ۰ وارد کنید.
            {(() => {
              const num = parsePriceInput(thresholdInput);
              return num && num > 0
                ? ` (فعلی: ${formatPriceToman(num)})`
                : '';
            })()}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {methodsDraft.map((method) => (
          <div
            key={method.id}
            className={`bg-white dark:bg-[#111827] rounded-xl border p-5 space-y-4 transition-colors ${
              method.enabled ? 'border-slate-200/90 dark:border-white/[0.08]' : 'border-slate-200/60 dark:border-white/[0.06] opacity-75'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {method.title}
              </h3>
              <button
                type="button"
                onClick={() => handleToggleMethod(method.id)}
                className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                  method.enabled
                    ? 'bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400'
                }`}
              >
                {method.enabled ? 'فعال' : 'غیرفعال'}
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                هزینه ارسال (تومان)
              </label>
              <input
                type="text"
                inputMode="numeric"
                dir="ltr"
                value={method.costInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setMethodsDraft((prev) =>
                    prev.map((m) =>
                      m.id === method.id ? { ...m, costInput: val } : m
                    )
                  );
                  if (error) setError(null);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                توضیح نمایش داده‌شده به مشتری
              </label>
              <textarea
                rows={2}
                value={method.subtitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setMethodsDraft((prev) =>
                    prev.map((m) =>
                      m.id === method.id ? { ...m, subtitle: val } : m
                    )
                  );
                }}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs text-slate-900 dark:text-white leading-relaxed focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none resize-none"
              />
            </div>
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          className="h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
        >
          ذخیره تنظیمات ارسال
        </button>
        {savedNotice && (
          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center gap-1">
            <Check className="w-4 h-4" />
            ذخیره شد
          </span>
        )}
      </div>
    </form>
  );
}
