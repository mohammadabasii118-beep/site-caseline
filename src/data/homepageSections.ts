import type {
  HomepageSectionConfig,
  HomepageSectionId,
  Product,
} from '../types/store';

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionConfig[] = [
  {
    id: 'new_arrivals',
    title: 'محصولات جدید',
    enabled: true,
    mode: 'auto',
    productIds: [],
    maxItems: 10,
  },
  {
    id: 'most_viewed',
    title: 'پربازدیدها',
    enabled: true,
    mode: 'auto',
    productIds: [],
    maxItems: 10,
  },
  {
    id: 'featured_gallery',
    title: 'محصولات منتخب',
    enabled: true,
    mode: 'auto',
    productIds: [],
    maxItems: 6,
  },
  {
    id: 'best_sellers',
    title: 'پرفروش‌ترین محصولات',
    enabled: true,
    mode: 'auto',
    productIds: [],
    maxItems: 12,
  },
];

export const HOMEPAGE_SECTION_META: Record<
  HomepageSectionId,
  { defaultLabel: string; autoHint: string }
> = {
  new_arrivals: {
    defaultLabel: 'محصولات جدید (اسلایدر کارتی)',
    autoHint: 'به‌صورت خودکار جدیدترین محصولات ثبت‌شده را نمایش می‌دهد.',
  },
  most_viewed: {
    defaultLabel: 'پربازدیدها (اسلایدر مینیمال)',
    autoHint: 'به‌صورت خودکار اولین محصولات فروشگاه را نمایش می‌دهد.',
  },
  featured_gallery: {
    defaultLabel: 'محصولات منتخب (گالری مربعی)',
    autoHint: 'به‌صورت خودکار تا سقف تعیین‌شده به‌صورت کاشی مربعی نمایش می‌دهد.',
  },
  best_sellers: {
    defaultLabel: 'پرفروش‌ترین محصولات (بخش خاکستری)',
    autoHint: 'به‌صورت خودکار محصولات موجود در انبار را نمایش می‌دهد.',
  },
};

export function resolveHomepageSectionProducts(
  section: HomepageSectionConfig,
  products: Product[]
): Product[] {
  const limit = Math.max(1, Math.min(20, Math.round(section.maxItems || 10)));
  if (section.mode === 'manual') {
    const byId = new Map<string, Product>();
    for (const p of products) {
      byId.set(p.id, p);
    }
    const picked: Product[] = [];
    for (const id of section.productIds) {
      const found = byId.get(id);
      if (found) picked.push(found);
      if (picked.length >= limit) break;
    }
    return picked;
  }

  if (section.id === 'new_arrivals') {
    return [...products]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .slice(0, limit);
  }
  if (section.id === 'best_sellers') {
    return products.filter((p) => p.stock > 0).slice(0, limit);
  }
  return products.slice(0, limit);
}
