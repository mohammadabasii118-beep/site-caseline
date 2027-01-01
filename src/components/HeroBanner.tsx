import { ArrowLeft } from 'lucide-react';
import heroCasesStudio from '../assets/images/hero_cases_studio_1798228826625.jpg';
import { DEFAULT_HERO_BANNER } from '../data/shipping';
import type { HeroBannerSettings, SeasonId } from '../types/store';
import { SeasonalEffects } from './SeasonalEffects';

interface HeroBannerProps {
  settings?: HeroBannerSettings;
  season?: SeasonId | null;
  enableEffects?: boolean;
  onBrowseProducts: () => void;
}

export function HeroBanner({
  settings,
  season = null,
  enableEffects = false,
  onBrowseProducts,
}: HeroBannerProps) {
  const banner = settings || DEFAULT_HERO_BANNER;
  const ctaLabel = banner.ctaLabel?.trim() || 'مشاهده مدل‌ها';
  const isCustomHeadline =
    banner.title?.trim() &&
    banner.title.trim() !== DEFAULT_HERO_BANNER.title;

  return (
    <section
      aria-label="بنر اصلی فروشگاه کیس لاین"
      className="relative w-full bg-white overflow-hidden"
      style={{ backgroundImage: 'var(--season-hero-gradient)' }}
    >
      <SeasonalEffects
        season={season}
        enabled={Boolean(enableEffects)}
        variant="hero"
      />
      <div
        role="button"
        tabIndex={0}
        onClick={onBrowseProducts}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onBrowseProducts();
          }
        }}
        aria-label="مشاهده همه محصولات فروشگاه"
        className="group relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 sm:pt-6 sm:pb-12 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-4 items-center">
          {/* Right Side (RTL): Clean Bold Headline + Subtitle + Pill CTA */}
          <div className="md:col-span-5 text-center space-y-4 order-1">
            {isCustomHeadline ? (
              <h1 className="animate-fade-up text-3xl sm:text-4xl lg:text-[2.85rem] font-extrabold text-slate-900 leading-[1.35] [text-wrap:balance]">
                {banner.title}
              </h1>
            ) : (
              <h1 className="animate-fade-up text-3xl sm:text-4xl lg:text-[3rem] font-extrabold text-slate-900 leading-[1.35] tracking-tight">
                کیس لاین،
                <br />
                به وسعت{' '}
                <span className="season-accent-text transition-colors duration-300">
                  هر سلیقه
                </span>
              </h1>
            )}

            <p className="animate-fade-up anim-delay-1 text-sm sm:text-base lg:text-[17px] text-slate-700 leading-relaxed">
              {isCustomHeadline
                ? banner.subtitle
                : 'خرید تکی و عمده قاب گوشی و لوازم جانبی'}
            </p>

            <div className="animate-fade-up anim-delay-2 pt-2 flex justify-center">
              <span
                className="cta-sheen season-accent-bg h-11 px-7 rounded-full text-white text-sm font-bold transition-all duration-200 group-hover:-translate-y-0.5 group-active:scale-95 inline-flex items-center gap-2 whitespace-nowrap shadow-sm"
                style={{
                  boxShadow: '0 10px 24px -10px var(--season-glow)',
                }}
              >
                <span>{ctaLabel}</span>
                <ArrowLeft className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-1" strokeWidth={2.2} />
              </span>
            </div>
          </div>

          {/* Left Side (RTL): Seamless Cutout Studio Trio on Pure White */}
          <div className="md:col-span-7 order-2 flex items-center justify-center animate-hero-image">
            <div className="w-full max-w-[540px] animate-hero-float">
              <img
                src={heroCasesStudio}
                alt="مجموعه قاب‌های منتخب کیس لاین"
                className="w-full h-auto object-contain mix-blend-multiply select-none transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
