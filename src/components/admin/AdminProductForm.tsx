import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Globe,
  ImagePlus,
  Link2,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
  Product,
  ProductBrand,
  ProductColor,
} from '../../types/store';
import {
  formatNumberFa,
  parsePriceInput,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/format';
import { compressImageToBase64 } from '../../utils/imageCompress';
import {
  ALL_PRODUCT_BRANDS,
  detectBrandFromModel,
  detectBrandsFromProductData,
  getVariantStockKey,
  PRODUCT_BRAND_LABELS,
} from '../../utils/productHelpers';
import { normalizeSlug } from '../../utils/seo';
import { ProductVisual } from '../ProductVisual';

interface AdminProductFormProps {
  initialProduct: Product | null;
  categories: CategoryDefinition[];
  onSave: (product: Product) => void;
  onCancel: () => void;
}

const PRESET_MODELS = ['آیفون', 'سامسونگ', 'شیائومی', 'عمومی'];

export function AdminProductForm({
  initialProduct,
  categories,
  onSave,
  onCancel,
}: AdminProductFormProps) {
  const isEditing = Boolean(initialProduct);
  const selectableCategories = categories.filter((c) => c.id !== 'all');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [category, setCategory] = useState<Exclude<CategoryId, 'all'>>(
    initialProduct?.category ?? 'case'
  );
  const [brands, setBrands] = useState<ProductBrand[]>(() => {
    if (initialProduct?.brands && initialProduct.brands.length > 0) {
      return initialProduct.brands;
    }
    if (initialProduct) {
      return detectBrandsFromProductData({
        compatibleModels: initialProduct.compatibleModels,
        modelsByBrand: initialProduct.modelsByBrand,
      });
    }
    return [];
  });
  const [priceInput, setPriceInput] = useState(
    initialProduct ? formatNumberFa(initialProduct.price) : ''
  );
  const [originalPriceInput, setOriginalPriceInput] = useState(
    initialProduct?.originalPrice
      ? formatNumberFa(initialProduct.originalPrice)
      : ''
  );
  const [iphonePriceInput, setIphonePriceInput] = useState(
    initialProduct?.iphonePrice
      ? formatNumberFa(initialProduct.iphonePrice)
      : ''
  );
  const [androidPriceInput, setAndroidPriceInput] = useState(
    initialProduct?.androidPrice
      ? formatNumberFa(initialProduct.androidPrice)
      : ''
  );
  const [numericCountInput, setNumericCountInput] = useState(
    initialProduct?.numericModelCount
      ? String(initialProduct.numericModelCount)
      : ''
  );
  const [stockInput, setStockInput] = useState(
    initialProduct ? String(initialProduct.stock) : '10'
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? ''
  );
  const [fullDescription, setFullDescription] = useState(
    initialProduct?.fullDescription ?? ''
  );

  // Image & Gallery handling (upload multiple compressed Base64 OR URL)
  const [imageMode, setImageMode] = useState<'upload' | 'url'>(
    initialProduct?.imageUrl?.startsWith('http') ? 'url' : 'upload'
  );
  const [imageUrl, setImageUrl] = useState(initialProduct?.imageUrl ?? '');
  const [galleryImages, setGalleryImages] = useState<string[]>(
    initialProduct?.galleryImages ?? []
  );
  const [urlDraft, setUrlDraft] = useState('');
  const [compressedInfo, setCompressedInfo] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  // Custom colors builder
  const [colors, setColors] = useState<ProductColor[]>(
    initialProduct?.colors && initialProduct.colors.length > 0
      ? initialProduct.colors
      : [{ name: 'آبی اقیانوسی', hex: '#2563EB' }]
  );
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#2563EB');

  // Compatible models
  const [compatibleModels, setCompatibleModels] = useState<string[]>(
    initialProduct?.compatibleModels && initialProduct.compatibleModels.length > 0
      ? initialProduct.compatibleModels
      : ['عمومی']
  );
  const [customModelInput, setCustomModelInput] = useState('');

  // Variant inventory (optional overrides per color x model)
  const [variantStockDrafts, setVariantStockDrafts] = useState<
    Record<string, string>
  >(() => {
    const map: Record<string, string> = {};
    if (initialProduct?.variantStocks) {
      for (const [k, v] of Object.entries(initialProduct.variantStocks)) {
        map[k] = String(v);
      }
    }
    return map;
  });
  const [showVariantsMatrix, setShowVariantsMatrix] = useState(
    Boolean(
      initialProduct?.variantStocks &&
        Object.keys(initialProduct.variantStocks).length > 0
    )
  );

  // Optional SEO settings
  const [metaTitle, setMetaTitle] = useState(initialProduct?.metaTitle ?? '');
  const [metaDescription, setMetaDescription] = useState(
    initialProduct?.metaDescription ?? ''
  );
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [showSeoPanel, setShowSeoPanel] = useState(
    Boolean(
      initialProduct?.metaTitle ||
        initialProduct?.metaDescription ||
        initialProduct?.slug
    )
  );

  // Form validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const allImagesList = [
    ...(imageUrl.trim() ? [imageUrl.trim()] : []),
    ...galleryImages.filter((u) => u.trim() && u.trim() !== imageUrl.trim()),
  ];

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    setImageError(null);
    setIsCompressing(true);
    try {
      const addedUrls: string[] = [];
      let totalKb = 0;
      for (const file of files.slice(0, 6)) {
        const result = await compressImageToBase64(file);
        addedUrls.push(result.dataUrl);
        totalKb += result.sizeKb;
      }

      if (!imageUrl.trim() && addedUrls.length > 0) {
        setImageUrl(addedUrls[0]);
        const rest = addedUrls.slice(1);
        if (rest.length > 0) {
          setGalleryImages((prev) => [...prev, ...rest]);
        }
      } else {
        setGalleryImages((prev) => [...prev, ...addedUrls]);
      }

      setCompressedInfo(
        `${toPersianDigits(addedUrls.length)} تصویر فشرده‌سازی و اضافه شد (${toPersianDigits(
          Math.round(totalKb)
        )} کیلوبایت)`
      );
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'خطا در پردازش تصویر انتخاب‌شده.'
      );
    } finally {
      setIsCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleApplyImageUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      setImageError('لطفاً لینک معتبر تصویر را وارد کنید.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith('/')) {
      setImageError('لینک تصویر باید با http:// یا https:// یا / شروع شود.');
      return;
    }
    setImageError(null);
    if (!imageUrl.trim()) {
      setImageUrl(trimmed);
    } else if (trimmed !== imageUrl.trim() && !galleryImages.includes(trimmed)) {
      setGalleryImages((prev) => [...prev, trimmed]);
    }
    setUrlDraft('');
    setCompressedInfo('لینک تصویر به گالری اضافه شد.');
  };

  const handleSetPrimaryImage = (targetUrl: string) => {
    const currentMain = imageUrl.trim();
    if (targetUrl === currentMain) return;
    setImageUrl(targetUrl);
    setGalleryImages((prev) => {
      const withoutTarget = prev.filter((u) => u !== targetUrl);
      if (currentMain && !withoutTarget.includes(currentMain)) {
        return [currentMain, ...withoutTarget];
      }
      return withoutTarget;
    });
  };

  const handleRemoveImage = (targetUrl: string) => {
    if (targetUrl === imageUrl.trim()) {
      const nextMain = galleryImages[0] ?? '';
      setImageUrl(nextMain);
      setGalleryImages((prev) => prev.slice(1));
    } else {
      setGalleryImages((prev) => prev.filter((u) => u !== targetUrl));
    }
  };

  const handleAddColor = () => {
    const cleanName = newColorName.trim();
    if (!cleanName) {
      setErrors((prev) => ({
        ...prev,
        colors: 'لطفاً نام رنگ (مثلاً «آبی اقیانوسی») را بنویسید.',
      }));
      return;
    }
    if (colors.some((c) => c.name === cleanName)) {
      setErrors((prev) => ({
        ...prev,
        colors: 'این نام رنگ قبلاً اضافه شده است.',
      }));
      return;
    }
    setColors((prev) => [...prev, { name: cleanName, hex: newColorHex }]);
    setNewColorName('');
    setErrors((prev) => {
      const next = { ...prev };
      delete next.colors;
      return next;
    });
  };

  const handleRemoveColor = (colorName: string) => {
    setColors((prev) => prev.filter((c) => c.name !== colorName));
  };

  const autoCheckBrandForModel = (model: string) => {
    const detected = detectBrandFromModel(model);
    if (!detected) return;
    setBrands((prev) => {
      if (prev.includes(detected)) return prev;
      const next = detected !== 'General' ? prev.filter((b) => b !== 'General') : prev;
      return [...next, detected];
    });
  };

  const handleToggleBrand = (brand: ProductBrand) => {
    setBrands((prev) =>
      prev.includes(brand) ? prev.filter((b) => b !== brand) : [...prev, brand]
    );
  };

  const handleTogglePresetModel = (model: string) => {
    const adding = !compatibleModels.includes(model);
    setCompatibleModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model]
    );
    if (adding) {
      autoCheckBrandForModel(model);
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.models;
      return next;
    });
  };

  const handleAddCustomModel = () => {
    const clean = customModelInput.trim();
    if (!clean) return;
    if (!compatibleModels.includes(clean)) {
      setCompatibleModels((prev) => [...prev, clean]);
    }
    autoCheckBrandForModel(clean);
    setCustomModelInput('');
    setErrors((prev) => {
      const next = { ...prev };
      delete next.models;
      return next;
    });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    const cleanName = name.trim();
    const parsedPrice = parsePriceInput(priceInput);
    const parsedOriginalPrice = originalPriceInput.trim()
      ? parsePriceInput(originalPriceInput)
      : null;
    const parsedStockRaw = toEnglishDigits(stockInput).replace(/[^\d]/g, '');
    const parsedStock = parsedStockRaw ? Number(parsedStockRaw) : NaN;
    const cleanDesc = description.trim();

    if (cleanName.length < 2) {
      nextErrors.name = 'نام محصول را وارد کنید.';
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      nextErrors.price = 'قیمت معتبر به تومان وارد کنید.';
    }
    if (
      parsedOriginalPrice !== null &&
      parsedPrice !== null &&
      parsedOriginalPrice <= parsedPrice
    ) {
      nextErrors.originalPrice =
        'قیمت قبل از تخفیف باید بیشتر از قیمت فروش فعلی باشد.';
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      nextErrors.stock = 'موجودی انبار باید عددی برابر یا بزرگ‌تر از صفر باشد.';
    }
    if (cleanDesc.length < 6) {
      nextErrors.description = 'لطفاً توضیح کوتاهی برای محصول بنویسید.';
    }
    const isTelegramProduct = Boolean(
      initialProduct?.telegramSourceMessageId ||
        initialProduct?.telegramMessageId
    );
    if (colors.length === 0 && !isTelegramProduct) {
      nextErrors.colors = 'حداقل یک رنگ برای محصول اضافه کنید.';
    }
    if (
      compatibleModels.length === 0 &&
      !isTelegramProduct &&
      !(initialProduct?.designOptions && initialProduct.designOptions.length > 0)
    ) {
      nextErrors.models = 'حداقل یک مدل گوشی سازگار انتخاب یا اضافه کنید.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const categoryDef = selectableCategories.find((c) => c.id === category);
    const effectiveImageUrl = imageUrl.trim() || undefined;
    const cleanGallery = galleryImages
      .map((u) => u.trim())
      .filter((u) => u && u !== effectiveImageUrl);

    // Build clean variantStocks only for active (color x model) combos with explicit numeric values
    const variantStocks: Record<string, number> = {};
    for (const color of colors) {
      for (const model of compatibleModels) {
        const key = getVariantStockKey(color.name, model);
        const raw = variantStockDrafts[key];
        if (typeof raw === 'string' && raw.trim() !== '') {
          const digits = toEnglishDigits(raw).replace(/[^\d]/g, '');
          if (digits !== '') {
            variantStocks[key] = Math.max(0, Number(digits));
          }
        }
      }
    }

    const effectiveBrands =
      brands.length > 0
        ? brands
        : detectBrandsFromProductData({
            compatibleModels,
            modelsByBrand: initialProduct?.modelsByBrand,
          });

    const productPayload: Product = {
      id: initialProduct?.id || `prod-${Date.now()}`,
      name: cleanName,
      category,
      categoryLabel:
        categoryDef?.label ||
        (initialProduct?.category === category
          ? initialProduct.categoryLabel
          : category === 'accessory'
          ? 'آویز و اکسسوری'
          : 'لوازم جانبی'),
      brands: effectiveBrands,
      price: parsedPrice!,
      originalPrice:
        parsedOriginalPrice !== null && parsedOriginalPrice > parsedPrice!
          ? parsedOriginalPrice
          : undefined,
      iphonePrice: iphonePriceInput.trim()
        ? parsePriceInput(iphonePriceInput) || undefined
        : undefined,
      androidPrice: androidPriceInput.trim()
        ? parsePriceInput(androidPriceInput) || undefined
        : undefined,
      modelsByBrand: initialProduct?.modelsByBrand,
      numericModelCount: (() => {
        const n = Number.parseInt(toEnglishDigits(numericCountInput).trim(), 10);
        return Number.isFinite(n) && n >= 1 && n <= 100 ? n : undefined;
      })(),
      designCount: initialProduct?.designCount,
      designOptions: initialProduct?.designOptions,
      stock: parsedStock,
      variantStocks:
        Object.keys(variantStocks).length > 0 ? variantStocks : undefined,
      description: cleanDesc,
      fullDescription: fullDescription.trim() || cleanDesc,
      features:
        initialProduct?.features && initialProduct.features.length > 0
          ? initialProduct.features
          : ['کیفیت ساخت استاندارد و تست‌شده', 'سازگار با مدل‌های انتخابی'],
      specs: initialProduct?.specs,
      colors,
      compatibleModels,
      createdAt: initialProduct?.createdAt ?? Date.now(),
      imageUrl: effectiveImageUrl,
      galleryImages: cleanGallery.length > 0 ? cleanGallery : undefined,
      visualKey: effectiveImageUrl ? undefined : initialProduct?.visualKey,
      metaTitle: metaTitle.trim() || undefined,
      metaDescription: metaDescription.trim() || undefined,
      slug: slug.trim() ? normalizeSlug(slug) || undefined : undefined,
      status: initialProduct?.status,
      telegramSourceMessageId: initialProduct?.telegramSourceMessageId,
      telegramMessageId: initialProduct?.telegramMessageId,
      telegramChatId: initialProduct?.telegramChatId,
    };

    onSave(productPayload);
  };

  const previewProduct: Product = {
    id: initialProduct?.id || 'preview',
    name: name.trim() || 'پیش‌نمایش محصول',
    category,
    categoryLabel:
      selectableCategories.find((c) => c.id === category)?.label || 'محصول',
    price: parsePriceInput(priceInput) ?? 0,
    stock: Number(toEnglishDigits(stockInput).replace(/[^\d]/g, '')) || 0,
    description: description.trim(),
    features: [],
    colors,
    compatibleModels,
    imageUrl: imageUrl.trim() || undefined,
    visualKey: imageUrl.trim() ? undefined : initialProduct?.visualKey,
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/[0.09]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-400 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="بازگشت به فهرست محصولات"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              {isEditing ? 'ویرایش محصول' : 'افزودن محصول جدید'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              تغییرات بلافاصله در فروشگاه و حافظه مرورگر ذخیره می‌شوند.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Fields */}
        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="admin-prod-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                نام محصول
              </label>
              <input
                id="admin-prod-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: '' }));
                }}
                placeholder="مثلاً قاب چرمی مگ‌سیف آیفون ۱۶"
                className={`w-full h-10 px-3 rounded-lg border text-sm text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  errors.name
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] focus:border-blue-600 dark:focus:border-[#6366F1]'
                }`}
              />
              {errors.name && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-category"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                دسته‌بندی
              </label>
              <select
                id="admin-prod-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<CategoryId, 'all'>)
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none cursor-pointer"
              >
                {selectableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
                {!selectableCategories.some((c) => c.id === category) && (
                  <option value={category}>
                    {initialProduct?.category === category
                      ? initialProduct.categoryLabel
                      : 'آویز و اکسسوری'}
                  </option>
                )}
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  برند / زیرمجموعه (چندانتخابی)
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  با افزودن مدل گوشی، برند به‌صورت خودکار انتخاب می‌شود
                </span>
              </div>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="برند و زیرمجموعه محصول"
              >
                {ALL_PRODUCT_BRANDS.map((brand) => {
                  const active = brands.includes(brand);
                  return (
                    <button
                      key={brand}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleBrand(brand)}
                      className={`h-9 px-3.5 rounded-lg border text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[10px] leading-none ${
                          active
                            ? 'border-white bg-white dark:bg-[#111827] text-blue-600 dark:text-indigo-400'
                            : 'border-slate-300 dark:border-white/[0.15] bg-white dark:bg-[#111827] text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                      <span>
                        {PRODUCT_BRAND_LABELS[brand]}
                        {brand !== 'General' ? ` (${brand})` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-price"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                قیمت (تومان)
              </label>
              <input
                id="admin-prod-price"
                type="text"
                inputMode="numeric"
                value={priceInput}
                onChange={(e) => {
                  const parsed = parsePriceInput(e.target.value);
                  setPriceInput(parsed !== null ? formatNumberFa(parsed) : '');
                  if (errors.price) setErrors((p) => ({ ...p, price: '' }));
                }}
                placeholder="مثلاً ۷۵۰٬۰۰۰"
                className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  errors.price
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] focus:border-blue-600 dark:focus:border-[#6366F1]'
                }`}
              />
              {errors.price && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.price}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-original-price"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                قیمت قبل از تخفیف (اختیاری)
              </label>
              <input
                id="admin-prod-original-price"
                type="text"
                inputMode="numeric"
                value={originalPriceInput}
                onChange={(e) => {
                  const parsed = parsePriceInput(e.target.value);
                  setOriginalPriceInput(
                    parsed !== null ? formatNumberFa(parsed) : ''
                  );
                  if (errors.originalPrice) {
                    setErrors((p) => ({ ...p, originalPrice: '' }));
                  }
                }}
                placeholder="مثلاً ۹۹۰٬۰۰۰"
                className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  errors.originalPrice
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] focus:border-blue-600 dark:focus:border-[#6366F1]'
                }`}
              />
              {errors.originalPrice ? (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.originalPrice}</p>
              ) : (
                (() => {
                  const p = parsePriceInput(priceInput);
                  const orig = parsePriceInput(originalPriceInput);
                  if (p && orig && orig > p) {
                    const pct = Math.round(((orig - p) / orig) * 100);
                    return (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {toPersianDigits(pct)}٪ تخفیف روی کارت و صفحه محصول نمایش داده می‌شود.
                      </p>
                    );
                  }
                  return null;
                })()
              )}
            </div>

            {/* Dual Pricing (Optional: iPhone & Android) + Numeric Models */}
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-prod-iphone-price"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  قیمت آیفون (اختیاری - تومان)
                </label>
                <input
                  id="admin-prod-iphone-price"
                  type="text"
                  inputMode="numeric"
                  value={iphonePriceInput}
                  onChange={(e) => {
                    const parsed = parsePriceInput(e.target.value);
                    setIphonePriceInput(
                      parsed !== null ? formatNumberFa(parsed) : ''
                    );
                  }}
                  placeholder="مثلاً ۷۹۸٬۰۰۰"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-[#6366F1]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-prod-android-price"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  قیمت اندروید (اختیاری - تومان)
                </label>
                <input
                  id="admin-prod-android-price"
                  type="text"
                  inputMode="numeric"
                  value={androidPriceInput}
                  onChange={(e) => {
                    const parsed = parsePriceInput(e.target.value);
                    setAndroidPriceInput(
                      parsed !== null ? formatNumberFa(parsed) : ''
                    );
                  }}
                  placeholder="مثلاً ۶۹۸٬۰۰۰"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-[#6366F1]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-prod-numeric-models"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  تعداد مدل عددی (اختیاری)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="admin-prod-numeric-models"
                    type="text"
                    inputMode="numeric"
                    value={numericCountInput}
                    onChange={(e) => setNumericCountInput(e.target.value)}
                    placeholder="مثلاً ۲۰"
                    className="flex-1 min-w-0 h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 dark:focus:border-[#6366F1]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const n = Number.parseInt(
                        toEnglishDigits(numericCountInput).trim(),
                        10
                      );
                      if (Number.isFinite(n) && n >= 2 && n <= 100) {
                        setCompatibleModels(
                          Array.from(
                            { length: n },
                            (_, idx) => `مدل ${toPersianDigits(idx + 1)}`
                          )
                        );
                      }
                    }}
                    className="h-10 px-2.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] hover:bg-blue-50 dark:hover:bg-indigo-500/15 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-indigo-300 whitespace-nowrap cursor-pointer"
                  >
                    ساخت لیست
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-stock"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                موجودی کل انبار (عدد)
              </label>
              <input
                id="admin-prod-stock"
                type="text"
                inputMode="numeric"
                value={toPersianDigits(stockInput)}
                onChange={(e) => {
                  setStockInput(
                    toEnglishDigits(e.target.value).replace(/[^\d]/g, '')
                  );
                  if (errors.stock) setErrors((p) => ({ ...p, stock: '' }));
                }}
                placeholder="۱۰"
                className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-slate-900 dark:text-white focus:outline-none transition-colors ${
                  errors.stock
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] focus:border-blue-600 dark:focus:border-[#6366F1]'
                }`}
              />
              {errors.stock && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{errors.stock}</p>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-prod-desc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              توضیح کوتاه محصول
            </label>
            <textarea
              id="admin-prod-desc"
              rows={2}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((p) => ({ ...p, description: '' }));
                }
              }}
              placeholder="معرفی کوتاه و ویژگی اصلی محصول..."
              className={`w-full p-3 rounded-lg border text-sm text-slate-900 dark:text-white leading-relaxed focus:outline-none resize-none ${
                errors.description
                  ? 'border-rose-400 bg-rose-50/40'
                  : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] focus:border-blue-600 dark:focus:border-[#6366F1]'
              }`}
            />
            {errors.description && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.description}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-prod-fulldesc"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              توضیحات تکمیلی (اختیاری)
            </label>
            <textarea
              id="admin-prod-fulldesc"
              rows={3}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="جزئیات کامل‌تر برای نمایش در پنجره مشخصات محصول..."
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm text-slate-900 dark:text-white leading-relaxed focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none resize-none"
            />
          </div>

          {/* Compatible Phone Models */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              مدل‌های گوشی سازگار
            </p>
            <div className="flex flex-wrap gap-2">
              {PRESET_MODELS.map((preset) => {
                const active = compatibleModels.includes(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleTogglePresetModel(preset)}
                    className={`h-8 px-3 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-600 dark:border-[#6366F1] bg-blue-600 dark:bg-[#6366F1] text-white'
                        : 'border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customModelInput}
                onChange={(e) => setCustomModelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomModel();
                  }
                }}
                placeholder="افزودن مدل دقیق (مثلاً آیفون ۱۶ پرو)"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomModel}
                className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-[#6366F1] hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن مدل</span>
              </button>
            </div>

            {compatibleModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {compatibleModels.map((model) => (
                  <span
                    key={model}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 text-xs font-medium"
                  >
                    <span>{model}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setCompatibleModels((prev) =>
                          prev.filter((m) => m !== model)
                        )
                      }
                      aria-label={`حذف ${model}`}
                      className="text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {errors.models && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.models}</p>
            )}
          </div>

          {/* Variant Inventory Matrix (Optional per Color × Model) */}
          <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0B0F19]/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowVariantsMatrix((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-slate-100/70 dark:hover:bg-white/[0.07] transition-colors"
            >
              <div>
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  موجودی جداگانه به تفکیک رنگ و مدل (اختیاری)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  اگر فیلدی خالی باشد، همان موجودی کل محصول ملاک قرار می‌گیرد.
                </p>
              </div>
              {showVariantsMatrix ? (
                <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
            </button>

            {showVariantsMatrix && (
              <div className="p-4 pt-2 border-t border-slate-200/70 dark:border-white/[0.07] overflow-x-auto">
                {colors.length === 0 || compatibleModels.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    ابتدا حداقل یک رنگ و یک مدل گوشی اضافه کنید.
                  </p>
                ) : (
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-white/[0.08]">
                        <th className="py-2 pl-2 font-semibold whitespace-nowrap">
                          رنگ / مدل
                        </th>
                        {compatibleModels.map((model) => (
                          <th
                            key={model}
                            className="py-2 px-2 font-semibold whitespace-nowrap"
                          >
                            {model}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                      {colors.map((color) => (
                        <tr key={color.name}>
                          <td className="py-2 pl-2 whitespace-nowrap font-medium text-slate-800 dark:text-slate-100">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                className="w-3 h-3 rounded-full border border-slate-300 dark:border-white/[0.15] shrink-0"
                                style={{ backgroundColor: color.hex }}
                              />
                              {color.name}
                            </span>
                          </td>
                          {compatibleModels.map((model) => {
                            const key = getVariantStockKey(color.name, model);
                            const val = variantStockDrafts[key] ?? '';
                            return (
                              <td key={model} className="py-1.5 px-1.5">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={toPersianDigits(val)}
                                  onChange={(e) => {
                                    const digits = toEnglishDigits(
                                      e.target.value
                                    ).replace(/[^\d]/g, '');
                                    setVariantStockDrafts((prev) => ({
                                      ...prev,
                                      [key]: digits,
                                    }));
                                  }}
                                  placeholder="پیش‌فرض"
                                  aria-label={`موجودی ${color.name} ${model}`}
                                  className="w-20 h-8 px-2 rounded-md border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-center tabular-nums text-xs focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {/* Optional SEO Settings */}
          <div className="rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0B0F19]/70 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSeoPanel((prev) => !prev)}
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-right cursor-pointer hover:bg-slate-100/70 dark:hover:bg-white/[0.07] transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-blue-600 dark:text-indigo-400 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    تنظیمات سئو (اختیاری)
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    عنوان گوگل، توضیحات متا و نامک آدرس برای رتبه بهتر در جستجو
                  </p>
                </div>
              </div>
              {showSeoPanel ? (
                <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
            </button>

            {showSeoPanel && (
              <div className="p-4 pt-3 border-t border-slate-200/70 dark:border-white/[0.07] space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-prod-meta-title"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      عنوان سئو (Meta Title)
                    </label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        metaTitle.trim().length > 60
                          ? 'text-amber-600 font-medium'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {toPersianDigits(metaTitle.trim().length)} / {toPersianDigits(60)}
                    </span>
                  </div>
                  <input
                    id="admin-prod-meta-title"
                    type="text"
                    value={metaTitle}
                    onChange={(e) => setMetaTitle(e.target.value)}
                    placeholder={
                      name.trim()
                        ? `مثلاً خرید ${name.trim()} | کیس لاین`
                        : 'مثلاً خرید قاب چرمی مگ‌سیف آیفون ۱۶ | کیس لاین'
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs sm:text-sm text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-prod-meta-desc"
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      توضیحات متا (Meta Description)
                    </label>
                    <span
                      className={`text-[11px] tabular-nums ${
                        metaDescription.trim().length > 160
                          ? 'text-amber-600 font-medium'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {toPersianDigits(metaDescription.trim().length)} /{' '}
                      {toPersianDigits(160)}
                    </span>
                  </div>
                  <textarea
                    id="admin-prod-meta-desc"
                    rows={2}
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder="توضیح جذاب و کوتاه برای نمایش در نتایج گوگل (۱۲۰ تا ۱۶۰ کاراکتر)..."
                    className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs sm:text-sm text-slate-900 dark:text-white leading-relaxed focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-prod-slug"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    نامک آدرس صفحه (Slug)
                  </label>
                  <input
                    id="admin-prod-slug"
                    type="text"
                    dir="ltr"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="iphone-16-magsafe-case"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs sm:text-sm text-slate-900 dark:text-white text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 break-all" dir="ltr">
                    /product/
                    {normalizeSlug(slug) || initialProduct?.id || 'product-id'}
                  </p>
                </div>

                {/* Live Google Search Snippet Preview */}
                <div className="p-3 rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/[0.08] space-y-1">
                  <p className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                    پیش‌نمایش در گوگل
                  </p>
                  <p
                    className="text-[11px] text-emerald-700 dark:text-emerald-300 truncate"
                    dir="ltr"
                  >
                    caseline.ir/product/
                    {normalizeSlug(slug) || initialProduct?.id || 'product-id'}
                  </p>
                  <p className="text-sm font-semibold text-blue-700 dark:text-indigo-300 line-clamp-1">
                    {metaTitle.trim() ||
                      `${name.trim() || 'نام محصول'} | کیس لاین`}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {metaDescription.trim() ||
                      description.trim() ||
                      'توضیح کوتاه محصول در نتایج جستجوی گوگل نمایش داده می‌شود.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Visual & Colors Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Image Upload & URL */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/80 dark:border-white/[0.08] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">تصویر محصول</p>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-white/[0.08] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('upload');
                    setImageError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    imageMode === 'upload'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Upload className="w-3 h-3" />
                  <span>آپلود</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('url');
                    setImageError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    imageMode === 'url'
                      ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Link2 className="w-3 h-3" />
                  <span>لینک</span>
                </button>
              </div>
            </div>

            {/* Live Main Preview */}
            <div className="relative aspect-[4/3] w-full rounded-lg bg-[#E7EDF3] overflow-hidden border border-slate-200/80 dark:border-white/[0.08]">
              <ProductVisual
                product={previewProduct}
                selectedColorHex={colors[0]?.hex}
              />
            </div>

            {/* Gallery Thumbnails Strip */}
            {allImagesList.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  تصاویر ثبت‌شده ({toPersianDigits(allImagesList.length)}) —
                  برای اصلی کردن روی ستاره بزنید:
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {allImagesList.map((url, idx) => {
                    const isMain = idx === 0 && url === imageUrl.trim();
                    return (
                      <div
                        key={`${url.slice(0, 48)}-${idx}`}
                        className={`relative aspect-square rounded-lg overflow-hidden bg-white dark:bg-[#111827] border ${
                          isMain
                            ? 'border-blue-600 dark:border-[#6366F1] ring-2 ring-blue-100'
                            : 'border-slate-200 dark:border-white/[0.09]'
                        }`}
                      >
                        <img
                          src={url}
                          alt={`تصویر ${toPersianDigits(idx + 1)}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-slate-950/60 flex items-center justify-between px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryImage(url)}
                            title={
                              isMain ? 'تصویر اصلی' : 'تنظیم به عنوان تصویر اصلی'
                            }
                            aria-label="تنظیم به عنوان تصویر اصلی"
                            className={`p-0.5 cursor-pointer ${
                              isMain
                                ? 'text-amber-400'
                                : 'text-white/80 hover:text-amber-300'
                            }`}
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={isMain ? 'currentColor' : 'none'}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(url)}
                            title="حذف تصویر"
                            aria-label="حذف تصویر"
                            className="p-0.5 text-white/80 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {imageMode === 'upload' ? (
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 rounded-lg border border-dashed border-blue-400 bg-blue-50/50 dark:bg-indigo-500/12 hover:bg-blue-50 dark:hover:bg-indigo-500/15 text-blue-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {isCompressing
                      ? 'در حال فشرده‌سازی تصاویر...'
                      : 'انتخاب یک یا چند عکس از سیستم / گوشی'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  می‌توانید چند عکس را همزمان انتخاب کنید؛ همگی فشرده شده و اولین عکس به‌عنوان تصویر اصلی ثبت می‌شود.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  dir="ltr"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://example.com/product.jpg"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs text-slate-900 dark:text-white text-left focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyImageUrl}
                  className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-[#6366F1] hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  اعمال
                </button>
              </div>
            )}

            {compressedInfo && (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                {compressedInfo}
              </p>
            )}
            {imageError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{imageError}</p>
            )}
          </div>

          {/* Custom Color Builder */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/80 dark:border-white/[0.08] space-y-3">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
              ساخت رنگ‌بندی دلخواه
            </p>

            <div className="flex items-center gap-2">
              <label
                htmlFor="admin-color-picker"
                className="sr-only"
              >
                انتخاب رنگ
              </label>
              <input
                id="admin-color-picker"
                type="color"
                value={newColorHex}
                onChange={(e) => setNewColorHex(e.target.value)}
                className="w-10 h-9 p-0.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={newColorName}
                onChange={(e) => setNewColorName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddColor();
                  }
                }}
                placeholder="نام رنگ (مثلاً آبی اقیانوسی)"
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-xs text-slate-900 dark:text-white focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={handleAddColor}
                className="h-9 px-3 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                افزودن
              </button>
            </div>

            {colors.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {colors.map((color) => (
                  <li
                    key={color.name}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 dark:border-white/[0.15]"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {color.name}
                      </span>
                      <span
                        dir="ltr"
                        className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums"
                      >
                        {color.hex}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveColor(color.name)}
                      aria-label={`حذف رنگ ${color.name}`}
                      className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {errors.colors && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{errors.colors}</p>
            )}
          </div>
        </div>
      </div>

      {/* Form Footer Buttons */}
      <div className="pt-4 border-t border-slate-200 dark:border-white/[0.09] flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 px-5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-300 text-sm font-medium transition-colors cursor-pointer"
        >
          انصراف
        </button>
        <button
          type="submit"
          className="h-11 px-6 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 active:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {isEditing ? 'ذخیره تغییرات محصول' : 'ثبت محصول جدید'}
        </button>
      </div>
    </form>
  );
}
