import { useEffect, useState } from 'react';
import { BellRing, Instagram, Phone, Send, X } from 'lucide-react';
import {
  resolveInstagramHref,
  resolveTelegramHref,
  resolveTelHref,
} from '../data/stockNotice';
import type { StockNoticeSettings } from '../types/store';

const MODAL_SESSION_KEY = 'caseline_stock_notice_modal_dismissed_v1';
const BANNER_SESSION_KEY = 'caseline_stock_notice_banner_dismissed_v1';

interface StockNoticeProps {
  settings: StockNoticeSettings;
}

function readSessionDismissed(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSessionDismissed(key: string): void {
  try {
    window.sessionStorage.setItem(key, '1');
  } catch {
    // ignore storage errors
  }
}

export function StockNotice({ settings }: StockNoticeProps) {
  const isModal = settings.displayMode !== 'banner';
  const [modalDismissed, setModalDismissed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readSessionDismissed(MODAL_SESSION_KEY) : false
  );
  const [bannerDismissed, setBannerDismissed] = useState<boolean>(() =>
    typeof window !== 'undefined' ? readSessionDismissed(BANNER_SESSION_KEY) : false
  );

  const instagramHref = resolveInstagramHref(settings.instagramUrl || '');
  const telegramHref = resolveTelegramHref(settings.telegramUrl || '');
  const telHref = resolveTelHref(settings.phoneNumber || '');
  const hasContactButtons = Boolean(instagramHref || telegramHref || telHref);

  const dismissModal = () => {
    setModalDismissed(true);
    writeSessionDismissed(MODAL_SESSION_KEY);
  };

  const dismissBanner = () => {
    setBannerDismissed(true);
    writeSessionDismissed(BANNER_SESSION_KEY);
  };

  useEffect(() => {
    if (!settings.enabled || !isModal || modalDismissed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissModal();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [settings.enabled, isModal, modalDismissed]);

  if (!settings.enabled) return null;

  if (!isModal) {
    if (bannerDismissed) return null;
    return (
      <div
        role="region"
        aria-label="اطلاعیه استعلام موجودی"
        className="bg-blue-50/90 border-b border-blue-200/80 text-slate-800"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-4 h-4" strokeWidth={2} />
            </span>
            <div className="min-w-0 space-y-0.5 text-right">
              {settings.title && (
                <p className="text-xs sm:text-sm font-bold text-slate-900">
                  {settings.title}
                </p>
              )}
              {settings.message && (
                <p className="text-xs text-slate-700 leading-relaxed">
                  {settings.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2 shrink-0 sm:justify-end">
            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-3 rounded-lg bg-white hover:bg-blue-600 border border-blue-200 hover:border-blue-600 text-blue-700 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>پیج اینستاگرام</span>
              </a>
            )}
            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-8 px-3 rounded-lg bg-white hover:bg-sky-600 border border-sky-200 hover:border-sky-600 text-sky-700 hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>تلگرام</span>
              </a>
            )}
            {telHref && (
              <a
                href={telHref}
                className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>تماس تلفنی</span>
              </a>
            )}
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="بستن اطلاعیه"
              className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-blue-100 inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (modalDismissed) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stock-notice-title"
      onClick={dismissModal}
      className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-page-enter w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-600 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" strokeWidth={2} />
            </span>
            <div className="space-y-1 text-right">
              <h2
                id="stock-notice-title"
                className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
              >
                {settings.title || 'توجه: استعلام موجودی قبل از خرید'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-7">
                {settings.message}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissModal}
            aria-label="بستن اطلاعیه"
            className="w-9 h-9 -mt-1 -ml-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {hasContactButtons && (
          <div className="px-5 pb-4 flex flex-col gap-2">
            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-800 hover:text-blue-700 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>پیج اینستاگرام</span>
              </a>
            )}
            {telegramHref && (
              <a
                href={telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-4 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>تلگرام</span>
              </a>
            )}
            {telHref && (
              <a
                href={telHref}
                className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Phone className="w-4 h-4" />
                <span>تماس تلفنی</span>
                {settings.phoneNumber && (
                  <span dir="ltr" className="text-xs font-medium opacity-90 tabular-nums">
                    ({settings.phoneNumber})
                  </span>
                )}
              </a>
            )}
          </div>
        )}

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={dismissModal}
            className="h-10 px-6 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    </div>
  );
}
