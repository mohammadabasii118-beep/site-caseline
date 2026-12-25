import { ArrowDownLeft } from 'lucide-react';
import { DEFAULT_HERO_BANNER } from '../data/shipping';
import type { HeroBannerSettings } from '../types/store';

interface HeroBannerProps {
  settings?: HeroBannerSettings;
  onBrowseProducts: () => void;
}

export function HeroBanner({ settings, onBrowseProducts }: HeroBannerProps) {
  const banner = settings || DEFAULT_HERO_BANNER;
  const imageUrl = banner.imageUrl?.trim() || DEFAULT_HERO_BANNER.imageUrl;
  const title = banner.title?.trim() || DEFAULT_HERO_BANNER.title;
  const subtitle = banner.subtitle?.trim() || DEFAULT_HERO_BANNER.subtitle;
  const ctaLabel = banner.ctaLabel?.trim() || DEFAULT_HERO_BANNER.ctaLabel;

  return (
    <section className="relative w-full overflow-hidden bg-slate-900">
      <div className="relative min-h-[380px] sm:min-h-[440px] lg:min-h-[490px] w-full flex items-center">
        {/* Background Studio Photo */}
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-left"
        />

        {/* Measured Scrim for Crisp Right-Side RTL Typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-l from-slate-950/92 via-slate-900/72 to-slate-900/15"
        />

        {/* Content */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-xl text-right space-y-5">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-[1.3] [text-wrap:balance]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-md">
              {subtitle}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onBrowseProducts}
                className="h-12 px-6 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
              >
                <span>{ctaLabel}</span>
                <ArrowDownLeft className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
