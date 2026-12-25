import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  ImagePlus,
  Link2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  CategoryDefinition,
  CategoryId,
  Product,
  ProductColor,
} from '../../types/store';
import {
  formatNumberFa,
  parsePriceInput,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/format';
import { compressImageToBase64 } from '../../utils/imageCompress';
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
  const [priceInput, setPriceInput] = useState(
    initialProduct ? formatNumberFa(initialProduct.price) : ''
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

  // Image handling (upload compressed Base64 OR URL)
  const [imageMode, setImageMode] = useState<'upload' | 'url'>(
    initialProduct?.imageUrl?.startsWith('http') ? 'url' : 'upload'
  );
  const [imageUrl, setImageUrl] = useState(initialProduct?.imageUrl ?? '');
  const [urlDraft, setUrlDraft] = useState(
    initialProduct?.imageUrl?.startsWith('data:')
      ? ''
      : initialProduct?.imageUrl ?? ''
  );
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

  // Form validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImageError(null);
    setIsCompressing(true);
    try {
      const result = await compressImageToBase64(file);
      setImageUrl(result.dataUrl);
      setCompressedInfo(
        `فشرده‌سازی انجام شد (${toPersianDigits(result.sizeKb)} کیلوبایت)`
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
    setImageUrl(trimmed);
    setCompressedInfo('لینک تصویر ثبت شد.');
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

  const handleTogglePresetModel = (model: string) => {
    setCompatibleModels((prev) =>
      prev.includes(model) ? prev.filter((m) => m !== model) : [...prev, model]
    );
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
    const parsedStockRaw = toEnglishDigits(stockInput).replace(/[^\d]/g, '');
    const parsedStock = parsedStockRaw ? Number(parsedStockRaw) : NaN;
    const cleanDesc = description.trim();

    if (cleanName.length < 2) {
      nextErrors.name = 'نام محصول را وارد کنید.';
    }
    if (parsedPrice === null || parsedPrice <= 0) {
      nextErrors.price = 'قیمت معتبر به تومان وارد کنید.';
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      nextErrors.stock = 'موجودی انبار باید عددی برابر یا بزرگ‌تر از صفر باشد.';
    }
    if (cleanDesc.length < 6) {
      nextErrors.description = 'لطفاً توضیح کوتاهی برای محصول بنویسید.';
    }
    if (colors.length === 0) {
      nextErrors.colors = 'حداقل یک رنگ برای محصول اضافه کنید.';
    }
    if (compatibleModels.length === 0) {
      nextErrors.models = 'حداقل یک مدل گوشی سازگار انتخاب یا اضافه کنید.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const categoryDef = selectableCategories.find((c) => c.id === category);
    const effectiveImageUrl = imageUrl.trim() || undefined;

    const productPayload: Product = {
      id: initialProduct?.id || `prod-${Date.now()}`,
      name: cleanName,
      category,
      categoryLabel: categoryDef?.label || 'لوازم جانبی',
      price: parsedPrice!,
      stock: parsedStock,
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
      visualKey: effectiveImageUrl ? undefined : initialProduct?.visualKey,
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
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="بازگشت به فهرست محصولات"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {isEditing ? 'ویرایش محصول' : 'افزودن محصول جدید'}
            </h3>
            <p className="text-xs text-slate-500">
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
                className="block text-xs font-semibold text-slate-700"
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
                className={`w-full h-10 px-3 rounded-lg border text-sm text-slate-900 focus:outline-none transition-colors ${
                  errors.name
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 bg-white focus:border-blue-600'
                }`}
              />
              {errors.name && (
                <p className="text-xs text-rose-600">{errors.name}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-category"
                className="block text-xs font-semibold text-slate-700"
              >
                دسته‌بندی
              </label>
              <select
                id="admin-prod-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as Exclude<CategoryId, 'all'>)
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 focus:border-blue-600 focus:outline-none cursor-pointer"
              >
                {selectableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-price"
                className="block text-xs font-semibold text-slate-700"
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
                className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-slate-900 focus:outline-none transition-colors ${
                  errors.price
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 bg-white focus:border-blue-600'
                }`}
              />
              {errors.price && (
                <p className="text-xs text-rose-600">{errors.price}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-prod-stock"
                className="block text-xs font-semibold text-slate-700"
              >
                موجودی انبار (عدد)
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
                className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-slate-900 focus:outline-none transition-colors ${
                  errors.stock
                    ? 'border-rose-400 bg-rose-50/40'
                    : 'border-slate-200 bg-white focus:border-blue-600'
                }`}
              />
              {errors.stock && (
                <p className="text-xs text-rose-600">{errors.stock}</p>
              )}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="admin-prod-desc"
              className="block text-xs font-semibold text-slate-700"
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
              className={`w-full p-3 rounded-lg border text-sm text-slate-900 leading-relaxed focus:outline-none resize-none ${
                errors.description
                  ? 'border-rose-400 bg-rose-50/40'
                  : 'border-slate-200 bg-white focus:border-blue-600'
              }`}
            />
            {errors.description && (
              <p className="text-xs text-rose-600">{errors.description}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-prod-fulldesc"
              className="block text-xs font-semibold text-slate-700"
            >
              توضیحات تکمیلی (اختیاری)
            </label>
            <textarea
              id="admin-prod-fulldesc"
              rows={3}
              value={fullDescription}
              onChange={(e) => setFullDescription(e.target.value)}
              placeholder="جزئیات کامل‌تر برای نمایش در پنجره مشخصات محصول..."
              className="w-full p-3 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 leading-relaxed focus:border-blue-600 focus:outline-none resize-none"
            />
          </div>

          {/* Compatible Phone Models */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200/80">
            <p className="text-xs font-semibold text-slate-700">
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
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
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
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomModel}
                className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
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
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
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
                      className="text-slate-400 hover:text-slate-800 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            {errors.models && (
              <p className="text-xs text-rose-600">{errors.models}</p>
            )}
          </div>
        </div>

        {/* Visual & Colors Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Image Upload & URL */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">تصویر محصول</p>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('upload');
                    setImageError(null);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1 ${
                    imageMode === 'upload'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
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
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Link2 className="w-3 h-3" />
                  <span>لینک</span>
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="relative aspect-[4/3] w-full rounded-lg bg-[#E7EDF3] overflow-hidden border border-slate-200/80">
              <ProductVisual
                product={previewProduct}
                selectedColorHex={colors[0]?.hex}
              />
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    setUrlDraft('');
                    setCompressedInfo(null);
                  }}
                  aria-label="حذف تصویر"
                  className="absolute top-2 left-2 w-7 h-7 rounded-md bg-white/90 hover:bg-white text-slate-700 flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {imageMode === 'upload' ? (
              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isCompressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-10 rounded-lg border border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50 text-blue-700 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {isCompressing
                      ? 'در حال فشرده‌سازی تصویر...'
                      : 'انتخاب عکس از سیستم یا گوشی'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  تصویر به‌صورت خودکار با کیفیت مناسب فشرده شده و برای صرفه‌جویی در حافظه مرورگر به Base64 سبک تبدیل می‌شود.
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
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 text-left focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyImageUrl}
                  className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  اعمال
                </button>
              </div>
            )}

            {compressedInfo && (
              <p className="text-xs text-emerald-700 font-medium">
                {compressedInfo}
              </p>
            )}
            {imageError && (
              <p className="text-xs text-rose-600">{imageError}</p>
            )}
          </div>

          {/* Custom Color Builder */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
            <p className="text-xs font-bold text-slate-800">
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
                className="w-10 h-9 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer shrink-0"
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
                className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:border-blue-600 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={handleAddColor}
                className="h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
              >
                افزودن
              </button>
            </div>

            {colors.length > 0 && (
              <ul className="space-y-1.5 pt-1">
                {colors.map((color) => (
                  <li
                    key={color.name}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200/80 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="font-medium text-slate-800">
                        {color.name}
                      </span>
                      <span
                        dir="ltr"
                        className="text-[11px] text-slate-400 tabular-nums"
                      >
                        {color.hex}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveColor(color.name)}
                      aria-label={`حذف رنگ ${color.name}`}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {errors.colors && (
              <p className="text-xs text-rose-600">{errors.colors}</p>
            )}
          </div>
        </div>
      </div>

      {/* Form Footer Buttons */}
      <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-11 px-5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
        >
          انصراف
        </button>
        <button
          type="submit"
          className="h-11 px-6 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {isEditing ? 'ذخیره تغییرات محصول' : 'ثبت محصول جدید'}
        </button>
      </div>
    </form>
  );
}
