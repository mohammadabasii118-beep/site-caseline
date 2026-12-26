import type { PhoneBrandFilter, Product, ProductBrand } from '../types/store';

export function getVariantStockKey(
  colorName: string,
  selectedModel: string
): string {
  return `${colorName.trim()}__${selectedModel.trim()}`;
}

/**
 * Returns the effective available stock for a specific (color, model) variant.
 * Falls back cleanly to the product's total stock if no variant override exists.
 */
export function getEffectiveStock(
  product: Product,
  colorName?: string,
  selectedModel?: string
): number {
  if (colorName && selectedModel && product.variantStocks) {
    const key = getVariantStockKey(colorName, selectedModel);
    if (
      Object.prototype.hasOwnProperty.call(product.variantStocks, key) &&
      typeof product.variantStocks[key] === 'number'
    ) {
      return Math.max(0, product.variantStocks[key]);
    }
  }
  return Math.max(0, product.stock);
}

/**
 * Returns discount percent (e.g., 20) if originalPrice is strictly greater than price.
 */
export function getProductDiscountPercent(product: Product): number | null {
  if (
    typeof product.originalPrice !== 'number' ||
    product.originalPrice <= product.price ||
    product.originalPrice <= 0
  ) {
    return null;
  }
  const pct = Math.round(
    ((product.originalPrice - product.price) / product.originalPrice) * 100
  );
  return pct > 0 ? pct : null;
}

/**
 * Returns ordered list of unique image URLs (main image first, then gallery).
 */
export function getProductGallery(product: Product): string[] {
  const result: string[] = [];
  if (product.imageUrl?.trim()) {
    result.push(product.imageUrl.trim());
  }
  if (Array.isArray(product.galleryImages)) {
    for (const url of product.galleryImages) {
      const clean = url.trim();
      if (clean && !result.includes(clean)) {
        result.push(clean);
      }
    }
  }
  return result;
}

const COMPLEMENTARY_CATEGORY_MAP: Record<
  Product['category'],
  Product['category'][]
> = {
  case: ['glass', 'charger', 'earbuds'],
  glass: ['case', 'charger', 'earbuds'],
  earbuds: ['charger', 'case', 'storage'],
  storage: ['charger', 'earbuds', 'case'],
  charger: ['case', 'glass', 'storage'],
  accessory: ['case', 'glass', 'charger'],
};

/**
 * Picks up to 2 complementary cross-sell bundle products that are currently in stock.
 */
export function getBundleSuggestions(
  product: Product,
  allProducts: Product[],
  limit = 2
): Product[] {
  const preferredOrder = COMPLEMENTARY_CATEGORY_MAP[product.category] || [];
  const candidates = allProducts.filter(
    (item) => item.id !== product.id && item.stock > 0
  );
  const picked: Product[] = [];

  for (const cat of preferredOrder) {
    const match = candidates.find(
      (item) => item.category === cat && !picked.some((p) => p.id === item.id)
    );
    if (match) {
      picked.push(match);
      if (picked.length >= limit) return picked;
    }
  }

  for (const fallback of candidates) {
    if (!picked.some((p) => p.id === fallback.id)) {
      picked.push(fallback);
      if (picked.length >= limit) break;
    }
  }

  return picked;
}

export const ALL_PRODUCT_BRANDS: ProductBrand[] = [
  'iPhone',
  'Samsung',
  'Xiaomi',
  'General',
];

export const PRODUCT_BRAND_LABELS: Record<ProductBrand, string> = {
  iPhone: 'آیفون',
  Samsung: 'سامسونگ',
  Xiaomi: 'شیائومی',
  General: 'عمومی / سایر',
};

export const CASE_SUBCATEGORY_ITEMS: Array<{
  label: string;
  brand: ProductBrand | null;
}> = [
  { label: 'همه قاب‌ها', brand: null },
  { label: 'قاب آیفون', brand: 'iPhone' },
  { label: 'قاب سامسونگ', brand: 'Samsung' },
  { label: 'قاب شیائومی', brand: 'Xiaomi' },
];

export function detectBrandFromModel(model?: string): ProductBrand | null {
  if (!model) return null;
  const text = model.trim();
  if (!text) return null;

  if (/آیفون|ایفون|ايفون|iphone/i.test(text)) {
    return 'iPhone';
  }
  if (
    /سامسونگ|samsung|galaxy|گالکسی|گِلکسی|\bs\s*2[0-9]\b|\ba\s*[0-7]\d\b|\bm\s*[1-5]\d\b|\bz\s*(?:flip|fold)\b|\bgalaxy\s*note\s*(?:10|20)\b/i.test(
      text
    )
  ) {
    return 'Samsung';
  }
  if (
    /شیائومی|شیایومی|xiaomi|redmi|poco|ردمی|پوکو|\bmi\s*\d{1,2}\b|\bnote\s*1[0-4]\b/i.test(
      text
    )
  ) {
    return 'Xiaomi';
  }
  return null;
}

export function isIphoneModelName(model?: string): boolean {
  return detectBrandFromModel(model) === 'iPhone';
}

export function isAndroidModelName(model?: string): boolean {
  if (!model) return false;
  const detected = detectBrandFromModel(model);
  if (detected === 'Samsung' || detected === 'Xiaomi') return true;
  return /اندروید|android/i.test(model);
}

export function detectBrandsFromProductData(input: {
  compatibleModels?: string[];
  modelsByBrand?: Product['modelsByBrand'];
  text?: string;
}): ProductBrand[] {
  const found = new Set<ProductBrand>();

  if ((input.modelsByBrand?.iPhone?.length ?? 0) > 0) found.add('iPhone');
  if ((input.modelsByBrand?.Samsung?.length ?? 0) > 0) found.add('Samsung');
  if ((input.modelsByBrand?.Xiaomi?.length ?? 0) > 0) found.add('Xiaomi');

  if (Array.isArray(input.compatibleModels)) {
    for (const model of input.compatibleModels) {
      const detected = detectBrandFromModel(model);
      if (detected && detected !== 'General') {
        found.add(detected);
      }
    }
  }

  if (input.text) {
    const t = input.text;
    if (/آیفون|ایفون|ايفون|iphone/i.test(t)) {
      found.add('iPhone');
    }
    if (
      /سامسونگ|samsung|galaxy|گالکسی|\bs\s*2[0-9]\b|\ba\s*[0-7]\d\b|\bz\s*(?:flip|fold)\b/i.test(
        t
      )
    ) {
      found.add('Samsung');
    }
    if (
      /شیائومی|شیایومی|xiaomi|redmi|poco|ردمی|پوکو|\bnote\s*1[0-4]\b/i.test(t)
    ) {
      found.add('Xiaomi');
    }
  }

  const ordered: ProductBrand[] = [];
  if (found.has('iPhone')) ordered.push('iPhone');
  if (found.has('Samsung')) ordered.push('Samsung');
  if (found.has('Xiaomi')) ordered.push('Xiaomi');

  return ordered.length > 0 ? ordered : ['General'];
}

export function normalizeBrandFilter(
  raw?: string | null
): ProductBrand | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  if (!clean || clean === 'all' || clean === 'همه' || clean === 'همه قاب‌ها') {
    return null;
  }
  if (clean.includes('iphone') || clean.includes('آیفون') || clean.includes('ایفون')) {
    return 'iPhone';
  }
  if (clean.includes('samsung') || clean.includes('سامسونگ')) {
    return 'Samsung';
  }
  if (clean.includes('xiaomi') || clean.includes('شیائومی') || clean.includes('شیایومی')) {
    return 'Xiaomi';
  }
  if (clean.includes('general') || clean.includes('عمومی') || clean.includes('سایر')) {
    return 'General';
  }
  return null;
}

export function productBrandToPhoneFilter(brand: ProductBrand): PhoneBrandFilter {
  switch (brand) {
    case 'iPhone':
      return 'آیفون';
    case 'Samsung':
      return 'سامسونگ';
    case 'Xiaomi':
      return 'شیائومی';
    case 'General':
      return 'عمومی';
  }
}

export function productMatchesBrand(
  product: Product,
  brand?: PhoneBrandFilter | ProductBrand | string | null
): boolean {
  const target = normalizeBrandFilter(brand);
  if (!target) return true;

  if (Array.isArray(product.brands) && product.brands.includes(target)) {
    return true;
  }

  if (target === 'iPhone' && (product.modelsByBrand?.iPhone?.length ?? 0) > 0) {
    return true;
  }
  if (target === 'Samsung' && (product.modelsByBrand?.Samsung?.length ?? 0) > 0) {
    return true;
  }
  if (target === 'Xiaomi' && (product.modelsByBrand?.Xiaomi?.length ?? 0) > 0) {
    return true;
  }

  if (
    product.compatibleModels.some(
      (model) =>
        detectBrandFromModel(model) === target ||
        (target === 'iPhone' && model.includes('آیفون')) ||
        (target === 'Samsung' && model.includes('سامسونگ')) ||
        (target === 'Xiaomi' && model.includes('شیائومی')) ||
        (target === 'General' && model.includes('عمومی'))
    )
  ) {
    return true;
  }

  if (target === 'General') {
    const inferred = detectBrandsFromProductData({
      compatibleModels: product.compatibleModels,
      modelsByBrand: product.modelsByBrand,
    });
    return inferred.includes('General');
  }

  return false;
}

export function hasDualPricing(product: Product): boolean {
  return Boolean(
    typeof product.iphonePrice === 'number' &&
      product.iphonePrice > 0 &&
      typeof product.androidPrice === 'number' &&
      product.androidPrice > 0 &&
      product.iphonePrice !== product.androidPrice
  );
}

export function getModelUnitPrice(
  product: Product,
  selectedModel?: string
): number {
  const hasIphone =
    typeof product.iphonePrice === 'number' && product.iphonePrice > 0;
  const hasAndroid =
    typeof product.androidPrice === 'number' && product.androidPrice > 0;

  if (selectedModel && (hasIphone || hasAndroid)) {
    if (
      hasIphone &&
      (product.modelsByBrand?.iPhone?.includes(selectedModel) ||
        isIphoneModelName(selectedModel))
    ) {
      return product.iphonePrice!;
    }
    if (
      hasAndroid &&
      (product.modelsByBrand?.Samsung?.includes(selectedModel) ||
        product.modelsByBrand?.Xiaomi?.includes(selectedModel) ||
        isAndroidModelName(selectedModel))
    ) {
      return product.androidPrice!;
    }
  }

  return product.price;
}

export function getDisplayCardPrice(
  product: Product,
  preferredBrand?: ProductBrand | null
): {
  amount: number;
  isRange: boolean;
  priceLabel?: string;
} {
  if (
    preferredBrand === 'iPhone' &&
    typeof product.iphonePrice === 'number' &&
    product.iphonePrice > 0
  ) {
    return {
      amount: product.iphonePrice,
      isRange: false,
      priceLabel: hasDualPricing(product) ? 'قیمت آیفون' : undefined,
    };
  }

  if (
    (preferredBrand === 'Samsung' || preferredBrand === 'Xiaomi') &&
    typeof product.androidPrice === 'number' &&
    product.androidPrice > 0
  ) {
    return {
      amount: product.androidPrice,
      isRange: false,
      priceLabel: hasDualPricing(product) ? 'قیمت اندرویدی' : undefined,
    };
  }

  if (hasDualPricing(product)) {
    return {
      amount: Math.min(product.iphonePrice!, product.androidPrice!),
      isRange: true,
    };
  }
  return {
    amount: product.price,
    isRange: false,
  };
}

export function isNumericModelList(product: Product): boolean {
  if (
    typeof product.numericModelCount === 'number' &&
    product.numericModelCount > 0
  ) {
    return true;
  }
  if (product.compatibleModels.length < 2) return false;
  return product.compatibleModels.every((m) =>
    /^مدل\s*[۰-۹0-9]+$/.test(m.trim())
  );
}

/**
 * Returns the normalized active partner discount percent (0 if not a partner or invalid).
 */
export function getActivePartnerDiscount(
  user?: { role?: string; partnerDiscount?: number; isBlocked?: boolean } | null
): number {
  if (!user || user.isBlocked || user.role !== 'partner') return 0;
  const pct = Number(user.partnerDiscount);
  if (!Number.isFinite(pct) || pct <= 0) return 0;
  return Math.min(90, Math.round(pct * 100) / 100);
}

/**
 * Applies a partner discount percentage to a retail unit price.
 * Identical calculation used on both storefront display and authoritative backend order creation.
 */
export function applyPartnerDiscount(
  retailPrice: number,
  discountPercent: number
): number {
  if (!Number.isFinite(retailPrice) || retailPrice <= 0) return 0;
  if (!Number.isFinite(discountPercent) || discountPercent <= 0) {
    return Math.round(retailPrice);
  }
  const clamped = Math.min(90, Math.max(0, discountPercent));
  const discounted = Math.round(retailPrice * (1 - clamped / 100));
  return Math.max(0, discounted);
}


