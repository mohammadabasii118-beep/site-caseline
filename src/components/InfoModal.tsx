import { useEffect } from 'react';
import { X } from 'lucide-react';
import {
  STORE_GUIDE_SECTIONS,
  type GuideModalId,
} from '../data/footerInfo';

interface InfoModalProps {
  guideId: GuideModalId | null;
  onClose: () => void;
}

export function InfoModal({ guideId, onClose }: InfoModalProps) {
  useEffect(() => {
    if (!guideId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [guideId, onClose]);

  if (!guideId) return null;

  const section = STORE_GUIDE_SECTIONS[guideId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-lg max-h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 h-14 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <h2
            id="info-modal-title"
            className="text-base font-bold text-slate-900"
          >
            {section.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">
            {section.intro}
          </p>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {section.items.map((item) => (
              <div key={item.heading} className="py-4 space-y-1.5">
                <h3 className="text-sm font-bold text-slate-900">
                  {item.heading}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    </div>
  );
}
