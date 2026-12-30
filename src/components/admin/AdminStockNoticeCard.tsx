import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, Check, Instagram, Phone, Send } from 'lucide-react';
import {
  resolveInstagramHref,
  resolveTelegramHref,
  resolveTelHref,
} from '../../data/stockNotice';
import type {
  StockNoticeDisplayMode,
  StockNoticeSettings,
} from '../../types/store';

interface AdminStockNoticeCardProps {
  settings: StockNoticeSettings;
  onSave: (next: StockNoticeSettings) => Promise<void> | void;
}

export function AdminStockNoticeCard({
  settings,
  onSave,
}: AdminStockNoticeCardProps) {
  const [draft, setDraft] = useState<StockNoticeSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    setIsSaving(true);
    try {
      await onSave({
        ...draft,
        title: draft.title.trim(),
        message: draft.message.trim(),
        instagramUrl: draft.instagramUrl.trim(),
        telegramUrl: draft.telegramUrl.trim(),
        phoneNumber: draft.phoneNumber.trim(),
      });
      setFeedback({
        type: 'success',
        text: 'تنظیمات اطلاعیه استعلام موجودی با موفقیت در دیتابیس ذخیره شد.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره تنظیمات اطلاعیه.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const hasIg = Boolean(resolveInstagramHref(draft.instagramUrl));
  const hasTg = Boolean(resolveTelegramHref(draft.telegramUrl));
  const hasPhone = Boolean(resolveTelHref(draft.phoneNumber));

  return (
    <form
      onSubmit={handleSubmit}
      className="lg:col-span-2 bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-white/[0.06] pb-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-indigo-500/15 border border-blue-200/80 dark:border-indigo-500/25 text-blue-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" strokeWidth={1.9} />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              اطلاعیه استعلام موجودی قبل از خرید
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              این پیام در صفحه اصلی فروشگاه به مشتریان نمایش داده می‌شود. فقط دکمه‌هایی که لینک یا شماره برایشان وارد کنید نمایش داده می‌شوند.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.enabled}
          aria-label="فعال یا غیرفعال کردن اطلاعیه استعلام موجودی"
          onClick={() =>
            setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))
          }
          className={`inline-flex items-center gap-2.5 h-10 px-3.5 rounded-xl border text-xs font-semibold transition-colors shrink-0 cursor-pointer ${
            draft.enabled
              ? 'border-blue-200 bg-blue-50 text-blue-700'
              : 'border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-slate-600 dark:text-slate-400'
          }`}
        >
          <span
            className={`relative w-9 h-5 rounded-full transition-colors ${
              draft.enabled ? 'bg-blue-600 dark:bg-[#6366F1]' : 'bg-slate-300 dark:bg-white/20'
            }`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                draft.enabled ? 'left-0.5' : 'right-0.5'
              }`}
            />
          </span>
          <span>{draft.enabled ? 'فعال' : 'غیرفعال'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="stock-notice-title-input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            عنوان اطلاعیه
          </label>
          <input
            id="stock-notice-title-input"
            type="text"
            value={draft.title}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, title: e.target.value }))
            }
            placeholder="توجه: استعلام موجودی قبل از خرید"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            حالت نمایش در صفحه اصلی
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: 'modal', label: 'پنجره پاپ‌آپ' },
                { value: 'banner', label: 'نوار بالای صفحه' },
              ] as Array<{ value: StockNoticeDisplayMode; label: string }>
            ).map((option) => {
              const active = draft.displayMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      displayMode: option.value,
                    }))
                  }
                  className={`h-10 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-600 dark:border-[#6366F1] bg-blue-600 dark:bg-[#6366F1] text-white'
                      : 'border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-2 space-y-1.5">
          <label
            htmlFor="stock-notice-message-input"
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            متن پیام
          </label>
          <textarea
            id="stock-notice-message-input"
            rows={3}
            value={draft.message}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, message: e.target.value }))
            }
            placeholder="لطفاً قبل از ثبت نهایی سفارش، حتماً موجودی کالا را استعلام بگیرید."
            className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white leading-relaxed focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none resize-y"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="stock-notice-instagram"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            <Instagram className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>لینک یا آیدی اینستاگرام</span>
          </label>
          <input
            id="stock-notice-instagram"
            type="text"
            dir="ltr"
            value={draft.instagramUrl}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, instagramUrl: e.target.value }))
            }
            placeholder="https://instagram.com/yourpage یا @yourpage"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="stock-notice-telegram"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            <Send className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>لینک یا آیدی تلگرام</span>
          </label>
          <input
            id="stock-notice-telegram"
            type="text"
            dir="ltr"
            value={draft.telegramUrl}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, telegramUrl: e.target.value }))
            }
            placeholder="https://t.me/yourchannel یا @yourchannel"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="stock-notice-phone"
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            <Phone className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>شماره تماس تلفنی</span>
          </label>
          <input
            id="stock-notice-phone"
            type="text"
            dir="ltr"
            value={draft.phoneNumber}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, phoneNumber: e.target.value }))
            }
            placeholder="09123456789"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none tabular-nums"
          />
        </div>

        <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/80 dark:border-white/[0.08] px-3.5 py-2.5 flex flex-col justify-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            دکمه‌های فعال در اطلاعیه:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {hasIg && (
              <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.09] text-[11px] font-medium text-slate-700 dark:text-slate-300">
                پیج اینستاگرام
              </span>
            )}
            {hasTg && (
              <span className="px-2 py-0.5 rounded-md bg-white dark:bg-[#111827] border border-sky-200 text-[11px] font-medium text-sky-700">
                تلگرام
              </span>
            )}
            {hasPhone && (
              <span className="px-2 py-0.5 rounded-md bg-blue-600 dark:bg-[#6366F1] text-[11px] font-medium text-white">
                تماس تلفنی
              </span>
            )}
            {!hasIg && !hasTg && !hasPhone && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                هیچ راه ارتباطی وارد نشده؛ فقط متن پیام نمایش داده می‌شود.
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="min-h-[20px]">
          {feedback && (
            <p
              className={`text-xs font-medium inline-flex items-center gap-1.5 ${
                feedback.type === 'success'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {feedback.type === 'success' && <Check className="w-3.5 h-3.5" />}
              <span>{feedback.text}</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving}
          className="h-10 px-6 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
        >
          {isSaving ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
        </button>
      </div>
    </form>
  );
}
