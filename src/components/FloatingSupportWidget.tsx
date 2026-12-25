import { useState } from 'react';
import { MessageCircle, Phone, Send, X } from 'lucide-react';
import { sanitizeExternalUrl } from '../data/footerInfo';
import type { FooterSettings } from '../types/store';
import { toEnglishDigits } from '../utils/format';

interface FloatingSupportWidgetProps {
  footerSettings: FooterSettings;
}

export function FloatingSupportWidget({
  footerSettings,
}: FloatingSupportWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);

  const whatsappHref = sanitizeExternalUrl(footerSettings.whatsappUrl);
  const telegramHref = sanitizeExternalUrl(footerSettings.telegramUrl);
  const cleanPhone = toEnglishDigits(footerSettings.phone).replace(
    /[^\d+]/g,
    ''
  );
  const telHref = cleanPhone.length >= 4 ? `tel:${cleanPhone}` : null;

  const hasAnyChannel = Boolean(whatsappHref || telegramHref || telHref);

  return (
    <div className="caseline-no-print fixed bottom-20 left-4 md:bottom-5 md:left-5 z-40 flex flex-col items-start gap-2.5">
      {isOpen && (
        <div
          role="dialog"
          aria-label="پشتیبانی سریع کیس لاین"
          className="animate-modal-in w-64 max-w-[calc(100vw-2.5rem)] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        >
          <div className="px-4 py-3 bg-blue-900 text-white flex items-center justify-between">
            <div>
              <p className="text-sm font-bold">پشتیبانی سریع</p>
              {footerSettings.workingHours && (
                <p className="text-[11px] text-blue-100 mt-0.5 line-clamp-1">
                  {footerSettings.workingHours}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="بستن پشتیبانی"
              className="w-7 h-7 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>پیام در واتساپ</span>
              </a>
            )}

            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs sm:text-sm font-semibold flex items-center gap-2.5 transition-colors"
              >
                <Send className="w-4 h-4 text-sky-600 shrink-0" />
                <span>پشتیبانی تلگرام</span>
              </a>
            )}

            {telHref && (
              <a
                href={telHref}
                className="w-full h-10 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-colors"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>تماس مستقیم</span>
                </span>
                <span dir="ltr" className="text-[11px] tabular-nums opacity-80">
                  {footerSettings.phone}
                </span>
              </a>
            )}

            {!hasAnyChannel && (
              <p className="text-xs text-slate-500 text-center py-2 leading-relaxed">
                راه‌های ارتباطی هنوز ثبت نشده‌اند.
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'بستن پشتیبانی سریع' : 'باز کردن پشتیبانی سریع'}
        className="w-12 h-12 sm:w-13 sm:h-13 rounded-full bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-lg shadow-blue-900/25 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
      >
        {isOpen ? (
          <X className="w-5 h-5" strokeWidth={2} />
        ) : (
          <MessageCircle className="w-5 h-5" strokeWidth={2} />
        )}
      </button>
    </div>
  );
}
