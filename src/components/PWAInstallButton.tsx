import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'drawer' | 'compact';
}

export function PWAInstallButton({
  variant = 'drawer',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? 'h-9 px-3 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap'
            : 'w-full h-11 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200/80 text-blue-700 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer'
        }
      >
        <Download className="w-4 h-4 shrink-0" strokeWidth={1.9} />
        <span>
          {variant === 'compact' ? 'نصب اپلیکیشن' : 'نصب کیس لاین روی گوشی'}
        </span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="راهنمای نصب روی آیفون و آیپد"
          onClick={() => setShowIOSGuide(false)}
          className="fixed inset-0 z-[70] bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4 text-right"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                نصب کیس لاین روی آیفون
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="بستن راهنما"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm text-slate-600 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600 shrink-0">۱.</span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  در پایین مرورگر Safari روی دکمه اشتراک‌گذاری
                  <Share className="w-4 h-4 text-blue-600 inline" />
                  بزنید.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600 shrink-0">۲.</span>
                <span>
                  گزینه <strong className="text-slate-900">Add to Home Screen</strong> را انتخاب کنید.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-blue-600 shrink-0">۳.</span>
                <span>
                  در گوشه بالا روی <strong className="text-slate-900">Add</strong> بزنید تا آیکون کیس لاین روی صفحه گوشی اضافه شود.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
            >
              متوجه شدم
            </button>
          </div>
        </div>
      )}
    </>
  );
}
