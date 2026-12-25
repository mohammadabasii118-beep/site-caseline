import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  ImagePlus,
  Percent,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { DEFAULT_HERO_BANNER, DEFAULT_HERO_SLIDES } from '../../data/shipping';
import type {
  CategoryDefinition,
  CategoryId,
  HeroBannerSettings,
  HeroSlide,
  Order,
  Product,
  StoreBackupPayload,
} from '../../types/store';
import {
  exportOrdersToCsv,
  exportStoreBackupJson,
  parseAndValidateBackupJson,
} from '../../utils/exportHelpers';
import {
  formatPriceToman,
  parsePriceInput,
  toPersianDigits,
} from '../../utils/format';
import { compressImageToBase64 } from '../../utils/imageCompress';

interface AdminStoreToolsProps {
  products: Product[];
  categories: CategoryDefinition[];
  orders: Order[];
  heroBanner: HeroBannerSettings;
  onSaveHeroBanner: (next: HeroBannerSettings) => void;
  onBulkUpdatePrices: (
    categoryId: CategoryId,
    direction: 'increase' | 'decrease',
    percent: number,
    roundToThousand: boolean,
    includeOriginalPrice: boolean
  ) => void;
  onExportBackup: () => StoreBackupPayload;
  onRestoreBackup: (payload: StoreBackupPayload) => void;
}

export function AdminStoreTools({
  products,
  categories,
  orders,
  heroBanner,
  onSaveHeroBanner,
  onBulkUpdatePrices,
  onExportBackup,
  onRestoreBackup,
}: AdminStoreToolsProps) {
  // Hero Slider editor state
  const bannerFileRef = useRef<HTMLInputElement | null>(null);
  const initialSlides: HeroSlide[] =
    Array.isArray(heroBanner.slides) && heroBanner.slides.length > 0
      ? heroBanner.slides.map((s, idx) => ({
          id: s.id || `slide-${idx}`,
          imageUrl: s.imageUrl || DEFAULT_HERO_SLIDES[0].imageUrl,
          kicker: s.kicker || '',
          title: s.title || '',
          subtitle: s.subtitle || '',
          ctaLabel: s.ctaLabel || 'مشاهده محصولات',
        }))
      : [
          {
            id: 'slide-1',
            imageUrl: heroBanner.imageUrl || DEFAULT_HERO_SLIDES[0].imageUrl,
            kicker: '',
            title: heroBanner.title || DEFAULT_HERO_BANNER.title,
            subtitle: heroBanner.subtitle || DEFAULT_HERO_BANNER.subtitle,
            ctaLabel: heroBanner.ctaLabel || DEFAULT_HERO_BANNER.ctaLabel,
          },
        ];
  const [slidesDraft, setSlidesDraft] = useState<HeroSlide[]>(initialSlides);
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerFeedback, setBannerFeedback] = useState<string | null>(null);

  const safeSlideIdx =
    selectedSlideIdx >= slidesDraft.length ? 0 : selectedSlideIdx;
  const activeSlideDraft = slidesDraft[safeSlideIdx] || DEFAULT_HERO_SLIDES[0];

  // Bulk Price Update state
  const [bulkCategory, setBulkCategory] = useState<CategoryId>('all');
  const [bulkDirection, setBulkDirection] = useState<'increase' | 'decrease'>(
    'increase'
  );
  const [bulkPercentInput, setBulkPercentInput] = useState('10');
  const [roundToThousand, setRoundToThousand] = useState(true);
  const [includeOriginalPrice, setIncludeOriginalPrice] = useState(true);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Backup import state
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [pendingRestore, setPendingRestore] =
    useState<StoreBackupPayload | null>(null);

  const affectedProducts = products.filter(
    (p) => bulkCategory === 'all' || p.category === bulkCategory
  );
  const parsedBulkPct = parsePriceInput(bulkPercentInput) ?? 0;

  const computeSamplePrice = (price: number) => {
    if (parsedBulkPct <= 0) return price;
    const factor =
      bulkDirection === 'increase'
        ? 1 + parsedBulkPct / 100
        : Math.max(0.05, 1 - parsedBulkPct / 100);
    let next = Math.round(price * factor);
    if (roundToThousand) {
      next = Math.round(next / 1000) * 1000;
    }
    return Math.max(1000, next);
  };

  const updateActiveSlide = (patch: Partial<HeroSlide>) => {
    setSlidesDraft((prev) =>
      prev.map((slide, idx) =>
        idx === safeSlideIdx ? { ...slide, ...patch } : slide
      )
    );
  };

  const handleBannerFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBanner(true);
    setBannerFeedback(null);
    try {
      const compressed = await compressImageToBase64(file);
      updateActiveSlide({ imageUrl: compressed.dataUrl });
    } catch (err) {
      setBannerFeedback(
        err instanceof Error ? err.message : 'خطا در آپلود تصویر اسلاید.'
      );
    } finally {
      setIsUploadingBanner(false);
      if (bannerFileRef.current) bannerFileRef.current.value = '';
    }
  };

  const handleAddSlide = () => {
    if (slidesDraft.length >= 8) {
      setBannerFeedback('حداکثر ۸ اسلاید می‌توانید در بنر اصلی قرار دهید.');
      return;
    }
    const nextSlide: HeroSlide = {
      id: `slide-${Date.now()}`,
      imageUrl: DEFAULT_HERO_SLIDES[0].imageUrl,
      kicker: 'کالکشن جدید',
      title: 'عنوان اسلاید جدید',
      subtitle: 'توضیح کوتاه برای معرفی این مجموعه یا جشنواره.',
      ctaLabel: 'مشاهده محصولات',
    };
    setSlidesDraft((prev) => [...prev, nextSlide]);
    setSelectedSlideIdx(slidesDraft.length);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slidesDraft.length <= 1) return;
    setSlidesDraft((prev) => prev.filter((_, i) => i !== idx));
    setSelectedSlideIdx((prev) => Math.max(0, Math.min(prev, slidesDraft.length - 2)));
  };

  const handleMoveSlide = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= slidesDraft.length) return;
    setSlidesDraft((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
    setSelectedSlideIdx(target);
  };

  const handleSaveBanner = (e: FormEvent) => {
    e.preventDefault();
    const cleanedSlides: HeroSlide[] = slidesDraft.map((s, idx) => ({
      id: s.id || `slide-${idx + 1}`,
      imageUrl: s.imageUrl.trim() || DEFAULT_HERO_SLIDES[0].imageUrl,
      kicker: (s.kicker || '').trim(),
      title: s.title.trim() || DEFAULT_HERO_BANNER.title,
      subtitle: s.subtitle.trim() || DEFAULT_HERO_BANNER.subtitle,
      ctaLabel: s.ctaLabel.trim() || DEFAULT_HERO_BANNER.ctaLabel,
    }));
    const first = cleanedSlides[0];
    onSaveHeroBanner({
      imageUrl: first.imageUrl,
      title: first.title,
      subtitle: first.subtitle,
      ctaLabel: first.ctaLabel,
      slides: cleanedSlides,
    });
    setSlidesDraft(cleanedSlides);
    setBannerFeedback('بنر اسلایدری ذخیره و روی صفحه اصلی اعمال شد.');
    window.setTimeout(() => setBannerFeedback(null), 2800);
  };

  const handleApplyBulk = () => {
    const pct = parsePriceInput(bulkPercentInput);
    if (pct === null || pct <= 0 || pct > 90) {
      setBulkError('درصد تغییر قیمت باید عددی بین ۱ تا ۹۰ باشد.');
      return;
    }
    if (affectedProducts.length === 0) {
      setBulkError('هیچ محصولی در این دسته‌بندی وجود ندارد.');
      return;
    }
    setBulkError(null);
    onBulkUpdatePrices(
      bulkCategory,
      bulkDirection,
      pct,
      roundToThousand,
      includeOriginalPrice
    );
    setConfirmBulk(false);
  };

  const handleBackupFileSelected = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupFeedback(null);
    try {
      const rawText = await file.text();
      const result = parseAndValidateBackupJson(rawText);
      if (!result.data) {
        setBackupFeedback({
          type: 'error',
          text: result.error || 'فایل پشتیبان نامعتبر است.',
        });
        return;
      }
      setPendingRestore(result.data);
    } catch {
      setBackupFeedback({
        type: 'error',
        text: 'خواندن فایل پشتیبان انجام نشد.',
      });
    } finally {
      if (backupFileRef.current) backupFileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Hero Slider Editor */}
      <form
        onSubmit={handleSaveBanner}
        className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              مدیریت بنر اسلایدری صفحه اول
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              تا ۸ اسلاید با عکس‌های قاب‌های منتخب، تیتر و متن دلخواه اضافه یا ویرایش کنید.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAddSlide}
              className="h-9 px-3 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-semibold text-blue-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>افزودن اسلاید</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSlidesDraft(DEFAULT_HERO_SLIDES);
                setSelectedSlideIdx(0);
                onSaveHeroBanner(DEFAULT_HERO_BANNER);
                setBannerFeedback('۴ اسلاید پیش‌فرض بازنشانی شد.');
                window.setTimeout(() => setBannerFeedback(null), 2500);
              }}
              className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>بازگشت به پیش‌فرض</span>
            </button>
          </div>
        </div>

        {/* Slide Selector Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {slidesDraft.map((slide, idx) => {
            const isSelected = idx === safeSlideIdx;
            return (
              <div
                key={slide.id}
                onClick={() => setSelectedSlideIdx(idx)}
                className={`group rounded-xl border p-2 cursor-pointer transition-colors space-y-2 ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="relative h-20 rounded-lg overflow-hidden bg-slate-100">
                  <img
                    src={slide.imageUrl || DEFAULT_HERO_SLIDES[0].imageUrl}
                    alt={slide.title}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-800 truncate">
                    اسلاید {toPersianDigits(idx + 1)}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleMoveSlide(idx, -1);
                      }}
                      aria-label="جابه‌جایی به قبل"
                      className="w-6 h-6 rounded hover:bg-slate-200/80 text-slate-500 disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slidesDraft.length - 1}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleMoveSlide(idx, 1);
                      }}
                      aria-label="جابه‌جایی به بعد"
                      className="w-6 h-6 rounded hover:bg-slate-200/80 text-slate-500 disabled:opacity-30 inline-flex items-center justify-center cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    {slidesDraft.length > 1 && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleDeleteSlide(idx);
                        }}
                        aria-label="حذف اسلاید"
                        className="w-6 h-6 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Mini Preview of Selected Slide */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 rounded-xl overflow-hidden bg-[#0B1222] border border-slate-200 p-4 items-center">
          <div className="sm:col-span-7 space-y-1.5 text-right">
            {activeSlideDraft.kicker && (
              <p className="text-[11px] font-medium text-blue-300">
                {activeSlideDraft.kicker}
              </p>
            )}
            <p className="text-white font-bold text-base sm:text-lg line-clamp-2">
              {activeSlideDraft.title || DEFAULT_HERO_BANNER.title}
            </p>
            <p className="text-slate-300 text-xs line-clamp-2">
              {activeSlideDraft.subtitle || DEFAULT_HERO_BANNER.subtitle}
            </p>
          </div>
          <div className="sm:col-span-5 h-32 rounded-lg overflow-hidden bg-slate-900 border border-white/10">
            <img
              src={activeSlideDraft.imageUrl || DEFAULT_HERO_SLIDES[0].imageUrl}
              alt="پیش‌نمایش اسلاید"
              className="w-full h-full object-cover object-center"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              برچسب کوتاه بالای تیتر (اختیاری)
            </label>
            <input
              type="text"
              value={activeSlideDraft.kicker || ''}
              onChange={(e) => updateActiveSlide({ kicker: e.target.value })}
              placeholder="مثلاً: سری ویژه · بافت مخملی"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              متن دکمه اسلاید
            </label>
            <input
              type="text"
              value={activeSlideDraft.ctaLabel}
              onChange={(e) => updateActiveSlide({ ctaLabel: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              تیتر اصلی اسلاید {toPersianDigits(safeSlideIdx + 1)}
            </label>
            <input
              type="text"
              value={activeSlideDraft.title}
              onChange={(e) => updateActiveSlide({ title: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              زیرتیتر / توضیح کوتاه
            </label>
            <textarea
              rows={2}
              value={activeSlideDraft.subtitle}
              onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
              className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              تصویر اسلاید (لینک مستقیم یا آپلود فایل)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir="ltr"
                value={activeSlideDraft.imageUrl}
                onChange={(e) => updateActiveSlide({ imageUrl: e.target.value })}
                placeholder="https://... یا /assets/..."
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-left text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <input
                ref={bannerFileRef}
                type="file"
                accept="image/*"
                onChange={handleBannerFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploadingBanner}
                onClick={() => bannerFileRef.current?.click()}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-blue-600" />
                <span>
                  {isUploadingBanner ? 'در حال فشرده‌سازی...' : 'آپلود تصویر'}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            ذخیره همه اسلایدها
          </button>
          {bannerFeedback && (
            <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
              <Check className="w-4 h-4" />
              {bannerFeedback}
            </span>
          )}
        </div>
      </form>

      {/* 2. Bulk Price Update */}
      <section className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Percent className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              تغییر گروهی قیمت‌ها
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              قیمت همه محصولات یا یک دسته‌بندی خاص را با درصد دلخواه یک‌جا افزایش یا کاهش دهید.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              دسته‌بندی هدف
            </label>
            <select
              value={bulkCategory}
              onChange={(e) => {
                setBulkCategory(e.target.value as CategoryId);
                setConfirmBulk(false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.id === 'all' ? 'همه محصولات فروشگاه' : cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              نوع تغییر
            </label>
            <select
              value={bulkDirection}
              onChange={(e) => {
                setBulkDirection(e.target.value as 'increase' | 'decrease');
                setConfirmBulk(false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="increase">افزایش قیمت (+)</option>
              <option value="decrease">کاهش قیمت (−)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              درصد تغییر (٪)
            </label>
            <input
              type="text"
              inputMode="numeric"
              dir="ltr"
              value={bulkPercentInput}
              onChange={(e) => {
                setBulkPercentInput(e.target.value);
                setConfirmBulk(false);
                if (bulkError) setBulkError(null);
              }}
              placeholder="10"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={roundToThousand}
              onChange={(e) => setRoundToThousand(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            <span>رند کردن قیمت‌ها به نزدیک‌ترین ۱٬۰۰۰ تومان</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeOriginalPrice}
              onChange={(e) => setIncludeOriginalPrice(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            <span>اعمال همین درصد روی قیمت قبل از تخفیف</span>
          </label>
        </div>

        {affectedProducts.length > 0 && parsedBulkPct > 0 && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
            <p className="font-semibold text-slate-800">
              تعداد محصولات تحت تاثیر: {toPersianDigits(affectedProducts.length)} محصول
            </p>
            <p>
              نمونه «{affectedProducts[0].name}»:{' '}
              <span className="line-through text-slate-400 tabular-nums">
                {formatPriceToman(affectedProducts[0].price)}
              </span>{' '}
              ←{' '}
              <strong className="text-blue-900 tabular-nums">
                {formatPriceToman(computeSamplePrice(affectedProducts[0].price))}
              </strong>
            </p>
          </div>
        )}

        {bulkError && (
          <p className="text-xs text-rose-600 font-medium">{bulkError}</p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {confirmBulk ? (
            <>
              <button
                type="button"
                onClick={handleApplyBulk}
                className="h-10 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                بله، تغییر قیمت روی {toPersianDigits(affectedProducts.length)} محصول اعمال شود
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulk(false)}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
              >
                انصراف
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmBulk(true)}
              className="h-10 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
            >
              اعمال تغییر گروهی قیمت
            </button>
          )}
        </div>
      </section>

      {/* 3. Export CSV & Full Store JSON Backup/Restore */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">
              خروجی اکسل سفارش‌ها (CSV)
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            تمامی سفارش‌های ثبت‌شده را با پشتیبانی کامل از حروف فارسی در فایل اکسل دانلود کنید (شامل مشخصات مشتری، اقلام، تخفیف، هزینه ارسال و کد رهگیری).
          </p>
          <button
            type="button"
            disabled={orders.length === 0}
            onClick={() => exportOrdersToCsv(orders)}
            className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>
              دانلود اکسل سفارش‌ها ({toPersianDigits(orders.length)} سفارش)
            </span>
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              پشتیبان‌گیری و بازیابی کامل (JSON)
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            از کل محصولات، سفارش‌ها، تنظیمات درگاه، ارسال، کدهای تخفیف، بنر، فوتر، نظرات و درخواست‌های موجودی نسخه پشتیبان بگیرید یا بازیابی کنید.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                exportStoreBackupJson(onExportBackup());
                setBackupFeedback({
                  type: 'success',
                  text: 'فایل پشتیبان با موفقیت دانلود شد.',
                });
              }}
              className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>دانلود نسخه پشتیبان</span>
            </button>

            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="h-10 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>بازیابی از فایل</span>
            </button>
          </div>

          {pendingRestore && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2.5 text-xs text-amber-900">
              <p className="leading-relaxed">
                فایل پشتیبان شامل{' '}
                <strong>
                  {toPersianDigits(pendingRestore.products.length)} محصول
                </strong>{' '}
                و{' '}
                <strong>
                  {toPersianDigits(pendingRestore.orders.length)} سفارش
                </strong>{' '}
                است. با بازیابی، اطلاعات فعلی با محتوای این فایل جایگزین می‌شود.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreBackup(pendingRestore);
                    setPendingRestore(null);
                    setBackupFeedback({
                      type: 'success',
                      text: 'اطلاعات فروشگاه با موفقیت از نسخه پشتیبان بازیابی شد.',
                    });
                  }}
                  className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer"
                >
                  تایید و بازیابی
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="h-8 px-3 rounded-lg border border-amber-300 bg-white text-amber-900 font-medium cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </div>
          )}

          {backupFeedback && (
            <p
              className={`text-xs font-medium ${
                backupFeedback.type === 'success'
                  ? 'text-emerald-700'
                  : 'text-rose-600'
              }`}
            >
              {backupFeedback.text}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
