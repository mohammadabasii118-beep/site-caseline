import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
} from 'react';
import {
  ArrowDownLeft,
  ChevronLeft,
  ChevronRight,
  Smartphone,
} from 'lucide-react';
import { DEFAULT_HERO_BANNER, DEFAULT_HERO_SLIDES } from '../data/shipping';
import type { HeroBannerSettings, HeroSlide } from '../types/store';
import { toPersianDigits } from '../utils/format';

interface HeroBannerProps {
  settings?: HeroBannerSettings;
  onBrowseProducts: () => void;
}

const AUTO_ADVANCE_MS = 5500;

function padFa(num: number): string {
  return toPersianDigits(String(num).padStart(2, '0'));
}

export function HeroBanner({ settings, onBrowseProducts }: HeroBannerProps) {
  const slides: HeroSlide[] = useMemo(() => {
    const rawSlides = settings?.slides;
    if (Array.isArray(rawSlides) && rawSlides.length > 0) {
      return rawSlides.map((s, idx) => ({
        id: s.id || `slide-${idx}`,
        imageUrl: s.imageUrl?.trim() || DEFAULT_HERO_SLIDES[0].imageUrl,
        kicker: s.kicker?.trim() || undefined,
        title: s.title?.trim() || DEFAULT_HERO_BANNER.title,
        subtitle: s.subtitle?.trim() || DEFAULT_HERO_BANNER.subtitle,
        ctaLabel: s.ctaLabel?.trim() || DEFAULT_HERO_BANNER.ctaLabel,
      }));
    }
    return [
      {
        id: 'slide-primary',
        imageUrl: settings?.imageUrl?.trim() || DEFAULT_HERO_BANNER.imageUrl,
        kicker: 'کیس لاین · انتخاب روزانه',
        title: settings?.title?.trim() || DEFAULT_HERO_BANNER.title,
        subtitle: settings?.subtitle?.trim() || DEFAULT_HERO_BANNER.subtitle,
        ctaLabel: settings?.ctaLabel?.trim() || DEFAULT_HERO_BANNER.ctaLabel,
      },
    ];
  }, [settings]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = activeIndex >= slides.length ? 0 : activeIndex;
  const activeSlide = slides[safeIndex];
  const hasMultiple = slides.length > 1;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [hasMultiple, slides.length]);

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [hasMultiple, slides.length]);

  useEffect(() => {
    if (!hasMultiple || isPaused || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [hasMultiple, isPaused, reducedMotion, slides.length]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null || !hasMultiple) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    // In RTL: swiping right advances to next, swiping left goes back
    if (delta > 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  const markImageFailed = (id: string) => {
    setFailedImages((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <section
      aria-label="بنر معرفی محصولات منتخب کیس لاین"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full overflow-hidden bg-[#0B1222] border-b border-slate-800/80"
    >
      {/* Subtle architectural blue ambient light anchored behind visual stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_65%_at_22%_45%,rgba(37,99,235,0.20),transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_40%_50%_at_88%_15%,rgba(30,58,138,0.22),transparent_75%)]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-stretch">
          {/* Editorial Copy Column (RTL Right Side) */}
          <div className="lg:col-span-6 order-2 lg:order-1 flex flex-col justify-between gap-7 text-right">
            <div className="space-y-4 lg:pt-4">
              {activeSlide.kicker && (
                <p
                  key={`kicker-${activeSlide.id}`}
                  className={`text-xs sm:text-sm font-medium text-blue-300 ${
                    reducedMotion
                      ? ''
                      : 'transition-opacity duration-300 ease-out'
                  }`}
                >
                  {activeSlide.kicker}
                </p>
              )}

              <h1
                key={`title-${activeSlide.id}`}
                className="text-2xl sm:text-4xl lg:text-[2.6rem] font-bold text-white leading-[1.32] [text-wrap:balance] min-h-[2.6em] sm:min-h-0"
              >
                {activeSlide.title}
              </h1>

              <p
                key={`sub-${activeSlide.id}`}
                className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg"
              >
                {activeSlide.subtitle}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBrowseProducts}
                  className="h-11 sm:h-12 px-6 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-sm font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1222]"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ArrowDownLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Slider Controls & Thumbnails Row */}
            {hasMultiple && (
              <div className="space-y-4 pt-3 border-t border-white/10">
                {/* Progress segments + Prev/Next + Counter */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="اسلاید قبلی"
                      className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-slate-200 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="اسلاید بعدی"
                      className="w-10 h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/12 text-slate-200 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Interactive Slide Segment Indicators */}
                  <div
                    className="flex-1 flex items-center gap-2"
                    role="tablist"
                    aria-label="انتخاب اسلاید"
                  >
                    {slides.map((slide, idx) => {
                      const isActive = idx === safeIndex;
                      return (
                        <button
                          key={slide.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={`اسلاید ${toPersianDigits(idx + 1)}: ${slide.title}`}
                          onClick={() => setActiveIndex(idx)}
                          className="group flex-1 h-6 flex items-center cursor-pointer focus-visible:outline-none"
                        >
                          <span
                            className={`block w-full rounded-full transition-colors duration-200 ${
                              isActive
                                ? 'h-1 bg-blue-500'
                                : 'h-0.5 bg-white/20 group-hover:bg-white/40'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className="text-xs font-medium text-slate-400 tabular-nums whitespace-nowrap shrink-0"
                    dir="ltr"
                  >
                    {padFa(safeIndex + 1)} / {padFa(slides.length)}
                  </span>
                </div>

                {/* Quick Thumbnail Switcher */}
                <div className="hidden sm:grid grid-cols-4 gap-2.5">
                  {slides.slice(0, 4).map((slide, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={`thumb-${slide.id}`}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`نمایش ${slide.title}`}
                        className={`relative h-14 rounded-lg overflow-hidden border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                          isActive
                            ? 'border-blue-500 ring-1 ring-blue-500/40 opacity-100'
                            : 'border-white/10 opacity-55 hover:opacity-90 hover:border-white/30'
                        }`}
                      >
                        {failedImages[slide.id] ? (
                          <div className="w-full h-full bg-slate-800 flex items-center justify-center">
                            <Smartphone className="w-4 h-4 text-slate-400" />
                          </div>
                        ) : (
                          <img
                            src={slide.imageUrl}
                            alt={slide.title}
                            referrerPolicy="no-referrer"
                            onError={() => markImageFailed(slide.id)}
                            className="w-full h-full object-cover object-center"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Visual Showcase Stage (RTL Left Side) */}
          <div className="lg:col-span-6 order-1 lg:order-2 flex items-center">
            <div className="relative w-full aspect-[4/3] sm:aspect-[5/4] lg:aspect-auto lg:h-[430px] rounded-2xl overflow-hidden bg-slate-900 border border-white/10">
              {slides.map((slide, idx) => {
                const isActive = idx === safeIndex;
                const isFailed = failedImages[slide.id];
                return (
                  <div
                    key={`frame-${slide.id}`}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 ${
                      reducedMotion
                        ? ''
                        : 'transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]'
                    } ${
                      isActive
                        ? 'opacity-100 scale-100 z-10'
                        : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                    }`}
                  >
                    {isFailed ? (
                      <div className="w-full h-full bg-gradient-to-br from-slate-900 via-[#13213e] to-slate-950 flex flex-col items-center justify-center gap-3 p-6 text-center">
                        <Smartphone
                          className="w-12 h-12 text-blue-400/70"
                          strokeWidth={1.5}
                        />
                        <p className="text-sm font-medium text-slate-200 max-w-xs">
                          {slide.title}
                        </p>
                      </div>
                    ) : (
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        referrerPolicy="no-referrer"
                        onError={() => markImageFailed(slide.id)}
                        className="w-full h-full object-cover object-center"
                      />
                    )}
                  </div>
                );
              })}

              {/* Subtle bottom vignette solely for depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 z-20 bg-gradient-to-t from-slate-950/55 via-slate-950/15 to-transparent"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
