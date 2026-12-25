import { ArrowRight, ChevronLeft } from 'lucide-react';
import {
  STORE_GUIDE_SECTIONS,
  type GuideModalId,
} from '../data/footerInfo';

const GUIDE_NAV_ITEMS: { id: GuideModalId; label: string }[] = [
  { id: 'shipping', label: 'شرایط ارسال' },
  { id: 'returns', label: 'ضمانت بازگشت کالا' },
  { id: 'faq', label: 'سوالات متداول' },
  { id: 'privacy', label: 'حریم خصوصی' },
];

interface GuidePageProps {
  guideId: GuideModalId;
  onSelectGuide: (guideId: GuideModalId) => void;
  onBackHome: () => void;
}

export function GuidePage({
  guideId,
  onSelectGuide,
  onBackHome,
}: GuidePageProps) {
  const section = STORE_GUIDE_SECTIONS[guideId];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Breadcrumb */}
      <nav
        aria-label="مسیر صفحه"
        className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500"
      >
        <button
          type="button"
          onClick={onBackHome}
          className="hover:text-blue-600 transition-colors cursor-pointer"
        >
          صفحه اصلی
        </button>
        <ChevronLeft className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <span className="text-slate-800 font-medium">{section.title}</span>
      </nav>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Side Guide Navigation */}
        <aside className="md:col-span-4 lg:col-span-3">
          <nav
            aria-label="صفحات راهنما"
            className="bg-white rounded-2xl border border-slate-200/90 p-2.5 flex md:flex-col gap-1 overflow-x-auto"
          >
            {GUIDE_NAV_ITEMS.map((item) => {
              const active = item.id === guideId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectGuide(item.id)}
                  className={`h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium text-right whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Guide Article Body */}
        <article className="md:col-span-8 lg:col-span-9 bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 space-y-6">
          <header className="space-y-2 pb-4 border-b border-slate-100">
            <h1 className="text-2xl font-bold text-slate-900">
              {section.title}
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              {section.intro}
            </p>
          </header>

          <div className="divide-y divide-slate-100">
            {section.items.map((item) => (
              <section key={item.heading} className="py-4 space-y-1.5">
                <h2 className="text-base font-bold text-slate-900">
                  {item.heading}
                </h2>
                <p className="text-sm text-slate-600 leading-7">{item.body}</p>
              </section>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-start">
            <button
              type="button"
              onClick={onBackHome}
              className="h-10 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>بازگشت به فروشگاه</span>
            </button>
          </div>
        </article>
      </div>
    </div>
  );
}
