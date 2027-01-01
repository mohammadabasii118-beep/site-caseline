import { useRef, useState, type MouseEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Heart,
  Instagram,
  MessageCircle,
  Send,
  Sparkles,
  Star,
} from 'lucide-react';
import type { FooterSettings, Product, ProductReview } from '../types/store';
import { sanitizeExternalUrl } from '../data/footerInfo';
import type { PublicUserAccount } from '../utils/api';
import { formatPriceToman, toPersianDigits } from '../utils/format';
import {
  applyPartnerDiscount,
  getActivePartnerDiscount,
  getDisplayCardPrice,
} from '../utils/productHelpers';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { ProductVisual } from './ProductVisual';

function useDragScroll() {
  const ref = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({
    isDown: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });
  const [isDragging, setIsDragging] = useState(false);

  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    dragState.current = {
      isDown: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const onMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!dragState.current.isDown) return;
    const el = ref.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const delta = x - dragState.current.startX;
    if (Math.abs(delta) > 6 && !dragState.current.moved) {
      dragState.current.moved = true;
      setIsDragging(true);
    }
    if (dragState.current.moved) {
      e.preventDefault();
      el.scrollLeft = dragState.current.scrollLeft - delta * 1.15;
    }
  };

  const stopDrag = () => {
    dragState.current.isDown = false;
    window.setTimeout(() => {
      dragState.current.moved = false;
      setIsDragging(false);
    }, 0);
  };

  const wasDragged = () => dragState.current.moved;

  const scrollByStep = (dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return {
    ref,
    isDragging,
    wasDragged,
    scrollByStep,
    handlers: {
      onMouseDown,
      onMouseMove,
      onMouseUp: stopDrag,
      onMouseLeave: stopDrag,
    },
  };
}

interface QuickHighlightsBarProps {
  footerSettings: FooterSettings;
  onScrollToContact: () => void;
}

export function QuickHighlightsBar({
  footerSettings,
  onScrollToContact,
}: QuickHighlightsBarProps) {
  const telegramHref = sanitizeExternalUrl(footerSettings.telegramUrl);
  const instagramHref = sanitizeExternalUrl(footerSettings.instagramUrl);
  const whatsappHref = sanitizeExternalUrl(footerSettings.whatsappUrl);

  const secondChannel = instagramHref
    ? {
        id: 'instagram',
        label: 'اینستاگرام',
        href: instagramHref,
        icon: Instagram,
        ringClass: 'from-blue-600 to-indigo-600',
      }
    : {
        id: 'whatsapp',
        label: 'واتساپ',
        href: whatsappHref,
        icon: MessageCircle,
        ringClass: 'from-emerald-500 to-teal-500',
      };

  const items = [
    {
      id: 'telegram',
      label: 'کانال تلگرام',
      href: telegramHref,
      icon: Send,
      ringClass: 'from-sky-400 to-blue-600',
    },
    secondChannel,
  ];

  return (
    <div className="pt-5 pb-2">
      <div className="max-w-5xl mx-auto px-4 flex items-start justify-center gap-7 sm:gap-9">
        {items.map((item, idx) => {
          const Icon = item.icon;
          const inner = (
            <>
              <span
                className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2.5px] bg-gradient-to-tr ${item.ringClass} flex items-center justify-center transition-all duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_22px_-8px_rgba(37,99,235,0.45)] group-active:scale-95`}
              >
                <span className="w-full h-full rounded-full bg-white p-[2.5px] flex items-center justify-center">
                  <span
                    className={`w-full h-full rounded-full bg-gradient-to-tr ${item.ringClass} flex items-center justify-center text-white`}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-300 group-hover:rotate-6" strokeWidth={1.9} />
                  </span>
                </span>
              </span>
              <span className="text-[11px] sm:text-xs font-semibold text-slate-800 whitespace-nowrap transition-colors group-hover:text-blue-600">
                {item.label}
              </span>
            </>
          );

          const entryClass = `animate-fade-up ${idx === 0 ? '' : 'anim-delay-1'}`;

          if (item.href) {
            return (
              <a
                key={item.id}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`${entryClass} group flex flex-col items-center gap-2 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl p-1`}
              >
                {inner}
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={onScrollToContact}
              className={`${entryClass} group flex flex-col items-center gap-2 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl p-1`}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface MinimalProductCardProps {
  product: Product;
  isWishlisted: boolean;
  partnerDiscountPercent?: number;
  onToggleWishlist: (id: string) => void;
  onOpenProduct: (product: Product) => void;
  bordered?: boolean;
  wasDragged: () => boolean;
}

function MinimalProductCard({
  product,
  isWishlisted,
  partnerDiscountPercent = 0,
  onToggleWishlist,
  onOpenProduct,
  bordered = true,
  wasDragged,
}: MinimalProductCardProps) {
  const firstColorHex = product.colors[0]?.hex || '#2563EB';
  const handleActivate = () => {
    if (wasDragged()) return;
    onOpenProduct(product);
  };

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={handleActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenProduct(product);
        }
      }}
      className={`group flex flex-col h-full select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 ${
        bordered
          ? 'rounded-2xl bg-white/80 backdrop-blur-sm border border-white/80 shadow-[0_6px_22px_-12px_rgba(15,23,42,0.12)] hover:bg-white/95 hover:border-slate-200/90 p-2 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.18)]'
          : 'rounded-xl bg-white/45 hover:bg-white/75 px-2.5 pt-2 pb-4 transition-all duration-300 ease-out hover:-translate-y-0.5'
      }`}
    >
      <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-slate-50 pointer-events-none">
        <ProductVisual
          product={product}
          selectedColorHex={firstColorHex}
          className="transition-transform duration-500 ease-out group-hover:scale-[1.06]"
        />

        <div className="absolute top-2 left-2 flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            aria-label={
              isWishlisted
                ? `حذف ${product.name} از علاقه‌مندی‌ها`
                : `افزودن ${product.name} به علاقه‌مندی‌ها`
            }
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            className={`w-7 h-7 rounded-full bg-white/95 shadow-sm flex items-center justify-center transition-all duration-200 hover:scale-110 active:scale-90 cursor-pointer ${
              isWishlisted
                ? 'text-rose-600'
                : 'text-slate-700 hover:text-rose-600'
            }`}
          >
            <Heart
              key={isWishlisted ? 'liked' : 'unliked'}
              className={`w-3.5 h-3.5 ${isWishlisted ? 'animate-heart-pop' : ''}`}
              fill={isWishlisted ? 'currentColor' : 'none'}
              strokeWidth={1.9}
            />
          </button>

          <button
            type="button"
            aria-label={`مشاهده ${product.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onOpenProduct(product);
            }}
            className="w-7 h-7 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-slate-700 hover:text-blue-600 transition-transform active:scale-90 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" strokeWidth={1.9} />
          </button>
        </div>
      </div>

      <div className="pt-3 px-0.5 space-y-2 flex-1 flex flex-col">
        <h3 className="text-xs sm:text-[13px] font-medium text-slate-700 truncate text-right">
          {product.name}
        </h3>
        {(() => {
          const p = getDisplayCardPrice(product);
          if (partnerDiscountPercent > 0) {
            const partnerAmt = applyPartnerDiscount(
              p.amount,
              partnerDiscountPercent
            );
            return (
              <div className="mt-auto text-left leading-tight space-y-0.5">
                <div className="flex items-center justify-end gap-1">
                  <span className="text-[9px] font-semibold text-blue-700 bg-blue-50 px-1 py-0.5 rounded">
                    همکاری
                  </span>
                  <span className="text-[10px] text-slate-400 line-through tabular-nums">
                    {p.isRange
                      ? `از ${formatPriceToman(p.amount)}`
                      : formatPriceToman(p.amount)}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] font-bold text-blue-700 tabular-nums">
                  {p.isRange
                    ? `از ${formatPriceToman(partnerAmt)}`
                    : formatPriceToman(partnerAmt)}
                </p>
              </div>
            );
          }
          return (
            <p className="mt-auto text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums text-left">
              {p.isRange
                ? `از ${formatPriceToman(p.amount)}`
                : formatPriceToman(p.amount)}
            </p>
          );
        })()}
      </div>
    </article>
  );
}

interface NewArrivalsSectionProps {
  products: Product[];
  wishlistIds: string[];
  currentUser?: PublicUserAccount | null;
  title?: string;
  customProducts?: Product[];
  onToggleWishlist: (id: string) => void;
  onOpenProduct: (product: Product) => void;
}

export function NewArrivalsSection({
  products,
  wishlistIds,
  currentUser = null,
  title = 'محصولات جدید',
  customProducts,
  onToggleWishlist,
  onOpenProduct,
}: NewArrivalsSectionProps) {
  const drag = useDragScroll();
  const reveal = useScrollReveal<HTMLElement>(0.05);
  const partnerPct = getActivePartnerDiscount(currentUser);
  const newest =
    customProducts !== undefined
      ? customProducts
      : [...products]
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .slice(0, 10);

  if (newest.length === 0) return null;

  return (
    <section
      ref={reveal.ref}
      id="new-arrivals-section"
      className={`py-8 sm:py-10 scroll-mt-20 reveal-section ${
        reveal.isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <h2 className="text-center text-xl sm:text-2xl font-bold season-accent-text transition-colors duration-300">
          {title}
        </h2>

        <div
          ref={drag.ref}
          {...drag.handlers}
          className={`flex gap-3 sm:gap-4 overflow-x-auto pb-2 snap-x snap-mandatory touch-pan-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            drag.isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {newest.map((product) => (
            <div
              key={product.id}
              className="snap-start shrink-0 w-[44%] sm:w-[31%] md:w-[23.5%] lg:w-[19%]"
            >
              <MinimalProductCard
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                partnerDiscountPercent={partnerPct}
                onToggleWishlist={onToggleWishlist}
                onOpenProduct={onOpenProduct}
                bordered
                wasDragged={drag.wasDragged}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => drag.scrollByStep(1)}
            aria-label="محصولات قبلی"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-900/10 bg-white/80 backdrop-blur-sm hover:bg-white hover:text-slate-900 text-slate-600 inline-flex items-center justify-center transition-colors active:scale-95 cursor-pointer shadow-sm"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => drag.scrollByStep(-1)}
            aria-label="محصولات بعدی"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-900/10 bg-white/80 backdrop-blur-sm hover:bg-white hover:text-slate-900 text-slate-600 inline-flex items-center justify-center transition-colors active:scale-95 cursor-pointer shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

interface MostViewedSectionProps {
  products: Product[];
  wishlistIds: string[];
  currentUser?: PublicUserAccount | null;
  title?: string;
  customProducts?: Product[];
  onToggleWishlist: (id: string) => void;
  onOpenProduct: (product: Product) => void;
}

export function MostViewedSection({
  products,
  wishlistIds,
  currentUser = null,
  title = 'پربازدیدها',
  customProducts,
  onToggleWishlist,
  onOpenProduct,
}: MostViewedSectionProps) {
  const drag = useDragScroll();
  const reveal = useScrollReveal<HTMLElement>(0.05);
  const partnerPct = getActivePartnerDiscount(currentUser);
  const items = customProducts !== undefined ? customProducts : products.slice(0, 10);
  if (items.length === 0) return null;

  return (
    <section
      ref={reveal.ref}
      id="most-viewed-section"
      className={`py-9 sm:py-12 scroll-mt-20 reveal-section ${
        reveal.isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex items-center justify-center gap-3">
          <Sparkles className="w-5 h-5 season-accent-text animate-sparkle-soft" strokeWidth={1.8} />
          <h2 className="text-xl sm:text-2xl font-bold season-accent-text transition-colors duration-300">
            {title}
          </h2>
          <Sparkles className="w-5 h-5 season-accent-text animate-sparkle-soft anim-delay-2" strokeWidth={1.8} />
        </div>

        <div
          ref={drag.ref}
          {...drag.handlers}
          className={`flex overflow-x-auto pb-2 snap-x snap-mandatory touch-pan-x divide-x divide-x-reverse divide-slate-200/80 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            drag.isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {items.map((product) => (
            <div
              key={`mv-${product.id}`}
              className="snap-start shrink-0 w-[46%] sm:w-[33.333%] lg:w-[20%]"
            >
              <MinimalProductCard
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                partnerDiscountPercent={partnerPct}
                onToggleWishlist={onToggleWishlist}
                onOpenProduct={onOpenProduct}
                bordered={false}
                wasDragged={drag.wasDragged}
              />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => drag.scrollByStep(1)}
            aria-label="محصولات قبلی"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-900/10 bg-white/80 backdrop-blur-sm hover:bg-white hover:text-slate-900 text-slate-600 inline-flex items-center justify-center transition-colors active:scale-95 cursor-pointer shadow-sm"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => drag.scrollByStep(-1)}
            aria-label="محصولات بعدی"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-slate-900/10 bg-white/80 backdrop-blur-sm hover:bg-white hover:text-slate-900 text-slate-600 inline-flex items-center justify-center transition-colors active:scale-95 cursor-pointer shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

interface FeaturedGalleryStripProps {
  products: Product[];
  approvedReviews: ProductReview[];
  title?: string;
  customProducts?: Product[];
  onOpenProduct: (product: Product) => void;
}

export function FeaturedGalleryStrip({
  products,
  approvedReviews,
  title = 'محصولات منتخب',
  customProducts,
  onOpenProduct,
}: FeaturedGalleryStripProps) {
  const reveal = useScrollReveal<HTMLElement>(0.05);
  const featured =
    customProducts !== undefined ? customProducts : products.slice(0, 6);
  if (customProducts !== undefined ? featured.length === 0 : featured.length < 3) {
    return null;
  }

  return (
    <section
      ref={reveal.ref}
      className={`py-8 sm:py-10 reveal-section ${
        reveal.isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4 sm:space-y-5">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900 text-right">
          {title}
        </h2>

        <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-4">
          {featured.map((product) => {
            const pReviews = approvedReviews.filter(
              (r) => r.productId === product.id
            );
            const avg =
              pReviews.length > 0
                ? (
                    pReviews.reduce((sum, r) => sum + r.rating, 0) /
                    pReviews.length
                  ).toFixed(1)
                : '0';

            return (
              <button
                key={`feat-${product.id}`}
                type="button"
                onClick={() => onOpenProduct(product)}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-slate-100 cursor-pointer active:scale-[0.97] transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_14px_28px_-14px_rgba(30,58,138,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <ProductVisual
                  product={product}
                  selectedColorHex={product.colors[0]?.hex || '#2563EB'}
                  className="transition-transform duration-500 ease-out group-hover:scale-110"
                />
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-slate-950/60 backdrop-blur-[2px] text-white text-[10px] sm:text-[11px] font-medium tabular-nums">
                  <Star className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-400 fill-current" />
                  <span>
                    {toPersianDigits(avg)} ({toPersianDigits(pReviews.length)})
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

interface BestSellersCompactBandProps {
  products: Product[];
  currentUser?: PublicUserAccount | null;
  title?: string;
  customProducts?: Product[];
  onOpenProduct: (product: Product) => void;
}

export function BestSellersCompactBand({
  products,
  currentUser = null,
  title = 'پرفروش‌ترین محصولات',
  customProducts,
  onOpenProduct,
}: BestSellersCompactBandProps) {
  const reveal = useScrollReveal<HTMLElement>(0.05);
  const partnerPct = getActivePartnerDiscount(currentUser);
  const list =
    customProducts !== undefined
      ? customProducts
      : products.filter((p) => p.stock > 0).slice(0, 12);
  if (list.length === 0) return null;

  return (
    <section
      ref={reveal.ref}
      id="bestsellers-section"
      className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 scroll-mt-20 reveal-section ${
        reveal.isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="rounded-3xl bg-white/55 backdrop-blur-md border border-white/70 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.12)] px-3.5 py-7 sm:px-8 sm:py-10 space-y-5 sm:space-y-6">
        <h2 className="text-center text-xl sm:text-2xl font-bold season-accent-text transition-colors duration-300">
          {title}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {list.map((product) => (
            <button
              key={`best-${product.id}`}
              type="button"
              onClick={() => onOpenProduct(product)}
              className="group bg-white/85 hover:bg-white rounded-2xl border border-white/80 p-2.5 sm:p-3 flex items-center gap-3.5 text-right transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_12px_26px_-12px_rgba(15,23,42,0.18)] active:scale-[0.985] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
            >
              <div className="w-[74px] h-[74px] sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-slate-50 shrink-0">
                <ProductVisual
                  product={product}
                  selectedColorHex={product.colors[0]?.hex || '#2563EB'}
                  className="transition-transform duration-300 group-hover:scale-105"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <p className="text-[13px] font-medium text-slate-700 truncate">
                  {product.name}
                </p>
                {(() => {
                  const p = getDisplayCardPrice(product);
                  if (partnerPct > 0) {
                    const partnerAmt = applyPartnerDiscount(
                      p.amount,
                      partnerPct
                    );
                    return (
                      <div className="text-left leading-tight space-y-0.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                            همکاری
                          </span>
                          <span className="text-[11px] text-slate-400 line-through tabular-nums">
                            {p.isRange
                              ? `از ${formatPriceToman(p.amount)}`
                              : formatPriceToman(p.amount)}
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13px] font-bold text-blue-700 tabular-nums">
                          {p.isRange
                            ? `از ${formatPriceToman(partnerAmt)}`
                            : formatPriceToman(partnerAmt)}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p className="text-xs sm:text-[13px] font-bold text-slate-900 tabular-nums text-left">
                      {p.isRange
                        ? `از ${formatPriceToman(p.amount)}`
                        : formatPriceToman(p.amount)}
                    </p>
                  );
                })()}
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

interface AboutFaqSectionProps {
  onOpenGuide: () => void;
}

export function AboutFaqSection({ onOpenGuide }: AboutFaqSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const reveal = useScrollReveal<HTMLElement>(0.05);

  return (
    <section
      ref={reveal.ref}
      className={`pt-10 pb-16 sm:pt-14 sm:pb-20 reveal-section ${
        reveal.isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-14">
        <div className="space-y-3 text-right max-w-4xl">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            <span className="season-accent-text transition-colors duration-300">درباره</span> کیس لاین
          </h2>

          <p className="text-sm sm:text-base text-slate-600 leading-8">
            کیس لاین یک فروشگاه اینترنتی برای خرید تکی و عمده قاب گوشی و لوازم
            جانبی موبایل است؛ جایی که تلاش شده مسیر انتخاب و سفارش برای مشتریان
            ساده، شفاف و قابل اتکا باشد.
          </p>

          {expanded && (
            <p className="text-sm sm:text-base text-slate-600 leading-8">
              در این فروشگاه می‌توانید مدل‌های مختلف قاب گوشی، گلس محافظ، کابل و
              لوازم جانبی کاربردی را ببینید و بر اساس مدل گوشی، طرح و نیاز خود
              محصول مناسب را انتخاب کنید. تمام سفارش‌ها پیش از بسته‌بندی بررسی
              می‌شوند تا با ارسال سریع و پشتیبانی پاسخگو به دست شما برسند.
            </p>
          )}

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer transition-colors pt-1"
          >
            <span>{expanded ? 'نمایش کمتر' : 'نمایش بیشتر'}</span>
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="text-center space-y-4 pt-2">
          <p className="text-sm text-slate-600">
            پاسخ سریع می‌خواهید؟ بخش سوالات پرتکرار را ببینید!
          </p>
          <button
            type="button"
            onClick={onOpenGuide}
            className="h-10 px-7 rounded-full border border-slate-400 bg-white hover:border-blue-600 hover:text-blue-600 text-sm font-medium text-slate-800 inline-flex items-center gap-2 transition-colors active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span>سوالات پرتکرار</span>
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
