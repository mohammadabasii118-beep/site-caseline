import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { FooterSettings } from '../../types/store';

interface AdminFooterManagerProps {
  footerSettings: FooterSettings;
  onUpdateFooterSettings: (next: FooterSettings) => void;
  onResetFooterSettings: () => void;
}

export function AdminFooterManager({
  footerSettings,
  onUpdateFooterSettings,
  onResetFooterSettings,
}: AdminFooterManagerProps) {
  const [draft, setDraft] = useState<FooterSettings>(footerSettings);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDraft(footerSettings);
  }, [footerSettings]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onUpdateFooterSettings({
      tagline: draft.tagline.trim(),
      phone: draft.phone.trim(),
      email: draft.email.trim(),
      workingHours: draft.workingHours.trim(),
      address: draft.address.trim(),
      instagramUrl: draft.instagramUrl.trim(),
      telegramUrl: draft.telegramUrl.trim(),
      whatsappUrl: draft.whatsappUrl.trim(),
      enamadUrl: draft.enamadUrl.trim(),
      enamadLabel:
        draft.enamadLabel.trim() || 'نماد اعتماد الکترونیک (اینماد)',
      copyrightText: draft.copyrightText.trim(),
    });
    setSavedMsg('تنظیمات فوتر و اطلاعات تماس با موفقیت ذخیره شد.');
    window.setTimeout(() => setSavedMsg(null), 2800);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-6"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          تنظیمات فوتر، تماس و اینماد
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          اطلاعاتی که در پایین صفحه فروشگاه نمایش داده می‌شوند را از اینجا ویرایش کنید. تغییرات بلافاصله در سایت اعمال می‌شوند.
        </p>
      </div>

      {/* Brand & Contact Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="ft-tagline"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            معرفی کوتاه فروشگاه (زیر لوگو در فوتر)
          </label>
          <textarea
            id="ft-tagline"
            rows={2}
            value={draft.tagline}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, tagline: e.target.value }))
            }
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ft-phone"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            شماره تماس پشتیبانی
          </label>
          <input
            id="ft-phone"
            type="text"
            dir="ltr"
            value={draft.phone}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, phone: e.target.value }))
            }
            placeholder="021-9100-0000"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ft-email"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            ایمیل پشتیبانی
          </label>
          <input
            id="ft-email"
            type="email"
            dir="ltr"
            value={draft.email}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, email: e.target.value }))
            }
            placeholder="info@caseline.ir"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ft-hours"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            ساعات پاسخگویی
          </label>
          <input
            id="ft-hours"
            type="text"
            value={draft.workingHours}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, workingHours: e.target.value }))
            }
            placeholder="شنبه تا پنج‌شنبه، ۹ صبح تا ۱۹ عصر"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ft-address"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            آدرس فروشگاه (اختیاری)
          </label>
          <input
            id="ft-address"
            type="text"
            value={draft.address}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, address: e.target.value }))
            }
            placeholder="تهران، ..."
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>
      </div>

      {/* Social Links Section */}
      <div className="pt-5 border-t border-slate-100 dark:border-white/[0.06] space-y-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">شبکه‌های اجتماعی</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            هر فیلدی که لینک نداشته باشد در فوتر مخفی می‌شود.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="ft-instagram"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              لینک اینستاگرام
            </label>
            <input
              id="ft-instagram"
              type="text"
              dir="ltr"
              value={draft.instagramUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, instagramUrl: e.target.value }))
              }
              placeholder="https://instagram.com/caseline"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ft-telegram"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              لینک تلگرام
            </label>
            <input
              id="ft-telegram"
              type="text"
              dir="ltr"
              value={draft.telegramUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, telegramUrl: e.target.value }))
              }
              placeholder="https://t.me/caseline"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ft-whatsapp"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              لینک واتساپ
            </label>
            <input
              id="ft-whatsapp"
              type="text"
              dir="ltr"
              value={draft.whatsappUrl}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, whatsappUrl: e.target.value }))
              }
              placeholder="https://wa.me/989120000000"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* eNamad & Copyright Section */}
      <div className="pt-5 border-t border-slate-100 dark:border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="ft-enamad-url"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            لینک تاییدیه اینماد (اختیاری)
          </label>
          <input
            id="ft-enamad-url"
            type="text"
            dir="ltr"
            value={draft.enamadUrl}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, enamadUrl: e.target.value }))
            }
            placeholder="https://trustseal.enamad.ir/?id=..."
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            تا زمانی که خالی باشد، یک جایگاه رزروشده در فوتر نمایش داده می‌شود.
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="ft-enamad-label"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            عنوان باکس اینماد
          </label>
          <input
            id="ft-enamad-label"
            type="text"
            value={draft.enamadLabel}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, enamadLabel: e.target.value }))
            }
            placeholder="نماد اعتماد الکترونیک (اینماد)"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <label
            htmlFor="ft-copyright"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            متن کپی‌رایت پایین صفحه
          </label>
          <input
            id="ft-copyright"
            type="text"
            value={draft.copyrightText}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, copyrightText: e.target.value }))
            }
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>
      </div>

      {/* Actions */}
      <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
        <div>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetFooterSettings();
                  setConfirmReset(false);
                }}
                className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                تایید بازگردانی
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-400 text-xs cursor-pointer"
              >
                انصراف
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازگردانی پیش‌فرض</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {savedMsg && (
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {savedMsg}
            </span>
          )}
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            ذخیره تنظیمات فوتر
          </button>
        </div>
      </div>
    </form>
  );
}
