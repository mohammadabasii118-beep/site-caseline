import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Check,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  ImagePlus,
  Percent,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { DEFAULT_HERO_BANNER } from '../../data/shipping';
import type {
  CategoryDefinition,
  CategoryId,
  HeroBannerSettings,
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
  // Hero Banner editor state
  const bannerFileRef = useRef<HTMLInputElement | null>(null);
  const [bannerDraft, setBannerDraft] =
    useState<HeroBannerSettings>(heroBanner);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [bannerFeedback, setBannerFeedback] = useState<string | null>(null);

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

  const handleBannerFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBanner(true);
    setBannerFeedback(null);
    try {
      const compressed = await compressImageToBase64(file);
      setBannerDraft((prev) => ({ ...prev, imageUrl: compressed.dataUrl }));
    } catch (err) {
      setBannerFeedback(
        err instanceof Error ? err.message : 'خطا در آپلود تصویر بنر.'
      );
    } finally {
      setIsUploadingBanner(false);
      if (bannerFileRef.current) bannerFileRef.current.value = '';
    }
  };

  const handleSaveBanner = (e: FormEvent) => {
    e.preventDefault();
    onSaveHeroBanner({
      imageUrl: bannerDraft.imageUrl.trim() || DEFAULT_HERO_BANNER.imageUrl,
      title: bannerDraft.title.trim() || DEFAULT_HERO_BANNER.title,
      subtitle: bannerDraft.subtitle.trim() || DEFAULT_HERO_BANNER.subtitle,
      ctaLabel: bannerDraft.ctaLabel.trim() || DEFAULT_HERO_BANNER.ctaLabel,
    });
    setBannerFeedback('تنظیمات بنر اصلی ذخیره و روی صفحه اصلی اعمال شد.');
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
      {/* 1. Hero Banner Editor */}
      <form
        onSubmit={handleSaveBanner}
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              مدیریت بنر اصلی صفحه اول
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تصویر، تیتر و متن بنر را برای جشنواره‌ها یا تخفیف‌های فصلی تغییر دهید.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setBannerDraft(DEFAULT_HERO_BANNER);
              onSaveHeroBanner(DEFAULT_HERO_BANNER);
            }}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازگشت به پیش‌فرض</span>
          </button>
        </div>

        {/* Live Mini Preview */}
        <div className="relative h-40 rounded-xl overflow-hidden bg-slate-900 dark:bg-[#6366F1] border border-slate-200 dark:border-white/[0.09]">
          <img
            src={bannerDraft.imageUrl || DEFAULT_HERO_BANNER.imageUrl}
            alt="پیش‌نمایش بنر"
            className="absolute inset-0 w-full h-full object-cover object-left"
          />
          <div className="absolute inset-0 bg-gradient-to-l from-slate-950/90 via-slate-900/65 to-transparent" />
          <div className="relative z-10 h-full p-5 flex flex-col justify-center max-w-md space-y-1.5">
            <p className="text-white font-bold text-base sm:text-lg line-clamp-2">
              {bannerDraft.title || DEFAULT_HERO_BANNER.title}
            </p>
            <p className="text-slate-200 text-xs line-clamp-2">
              {bannerDraft.subtitle || DEFAULT_HERO_BANNER.subtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              تیتر اصلی بنر
            </label>
            <input
              type="text"
              value={bannerDraft.title}
              onChange={(e) =>
                setBannerDraft((prev) => ({ ...prev, title: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              متن دکمه بنر
            </label>
            <input
              type="text"
              value={bannerDraft.ctaLabel}
              onChange={(e) =>
                setBannerDraft((prev) => ({
                  ...prev,
                  ctaLabel: e.target.value,
                }))
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              زیرتیتر / توضیح کوتاه
            </label>
            <textarea
              rows={2}
              value={bannerDraft.subtitle}
              onChange={(e) =>
                setBannerDraft((prev) => ({
                  ...prev,
                  subtitle: e.target.value,
                }))
              }
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              تصویر بنر (لینک مستقیم یا آپلود فایل)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir="ltr"
                value={bannerDraft.imageUrl}
                onChange={(e) =>
                  setBannerDraft((prev) => ({
                    ...prev,
                    imageUrl: e.target.value,
                  }))
                }
                placeholder="https://..."
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs text-left text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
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
                className="h-10 px-4 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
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
            className="h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
          >
            ذخیره بنر اصلی
          </button>
          {bannerFeedback && (
            <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium inline-flex items-center gap-1">
              <Check className="w-4 h-4" />
              {bannerFeedback}
            </span>
          )}
        </div>
      </form>

      {/* 2. Bulk Price Update */}
      <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Percent className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              تغییر گروهی قیمت‌ها
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              قیمت همه محصولات یا یک دسته‌بندی خاص را با درصد دلخواه یک‌جا افزایش یا کاهش دهید.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              دسته‌بندی هدف
            </label>
            <select
              value={bulkCategory}
              onChange={(e) => {
                setBulkCategory(e.target.value as CategoryId);
                setConfirmBulk(false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.id === 'all' ? 'همه محصولات فروشگاه' : cat.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              نوع تغییر
            </label>
            <select
              value={bulkDirection}
              onChange={(e) => {
                setBulkDirection(e.target.value as 'increase' | 'decrease');
                setConfirmBulk(false);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none cursor-pointer"
            >
              <option value="increase">افزایش قیمت (+)</option>
              <option value="decrease">کاهش قیمت (−)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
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
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400">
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
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-white/[0.09] p-3.5 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              تعداد محصولات تحت تاثیر: {toPersianDigits(affectedProducts.length)} محصول
            </p>
            <p>
              نمونه «{affectedProducts[0].name}»:{' '}
              <span className="line-through text-slate-400 dark:text-slate-500 tabular-nums">
                {formatPriceToman(affectedProducts[0].price)}
              </span>{' '}
              ←{' '}
              <strong className="text-blue-900 dark:text-indigo-200 tabular-nums">
                {formatPriceToman(computeSamplePrice(affectedProducts[0].price))}
              </strong>
            </p>
          </div>
        )}

        {bulkError && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{bulkError}</p>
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
                className="h-10 px-4 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                انصراف
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmBulk(true)}
              className="h-10 px-5 rounded-lg bg-slate-900 dark:bg-[#6366F1] hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
            >
              اعمال تغییر گروهی قیمت
            </button>
          )}
        </div>
      </section>

      {/* 3. Export CSV & Full Store JSON Backup/Restore */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              خروجی اکسل سفارش‌ها (CSV)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            تمامی سفارش‌های ثبت‌شده را با پشتیبانی کامل از حروف فارسی در فایل اکسل دانلود کنید (شامل مشخصات مشتری، اقلام، تخفیف، هزینه ارسال و کد رهگیری).
          </p>
          <button
            type="button"
            disabled={orders.length === 0}
            onClick={() => exportOrdersToCsv(orders)}
            className="h-10 px-4 rounded-lg bg-emerald-600 dark:bg-[#10B981] hover:bg-emerald-700 dark:hover:bg-emerald-500 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>
              دانلود اکسل سفارش‌ها ({toPersianDigits(orders.length)} سفارش)
            </span>
          </button>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              پشتیبان‌گیری و بازیابی کامل (JSON)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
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
              className="h-10 px-4 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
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
              className="h-10 px-4 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>بازیابی از فایل</span>
            </button>
          </div>

          {pendingRestore && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 p-3.5 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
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
                  className="h-8 px-3 rounded-lg border border-amber-300 dark:border-amber-500/35 bg-white dark:bg-[#111827] text-amber-900 dark:text-amber-200 font-medium cursor-pointer"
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
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-600 dark:text-rose-400'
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
