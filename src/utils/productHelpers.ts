import type { Product } from '../types/store';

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

export function isIphoneModelName(model?: string): boolean {
  if (!model) return false;
  return /آیفون|ایفون|ايفون|iphone/i.test(model);
}

export function isAndroidModelName(model?: string): boolean {
  if (!model) return false;
  return /سامسونگ|samsung|شیائومی|شیایومی|xiaomi|redmi|poco|ردمی|پوکو|اندروید|android/i.test(
    model
  );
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

export function getDisplayCardPrice(product: Product): {
  amount: number;
  isRange: boolean;
} {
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

