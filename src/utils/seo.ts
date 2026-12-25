import type { Product, ProductReview } from '../types/store';

export const DEFAULT_SITE_NAME = 'کیس لاین';
export const DEFAULT_SEO_TITLE = 'کیس لاین | فروشگاه لوازم جانبی موبایل';
export const DEFAULT_SEO_DESCRIPTION =
  'فروشگاه آنلاین مینیمال کیس لاین برای خرید قاب مگ‌سیف، گلس سرامیکی، هندزفری، فلش و حافظه، شارژر و کابل با ارسال سریع.';

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}\-_]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getProductRouteId(product: Product): string {
  const cleanSlug = product.slug ? normalizeSlug(product.slug) : '';
  return cleanSlug || product.id;
}

function upsertMetaTag(
  selector: string,
  createAttrs: Record<string, string>,
  content: string
): void {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    for (const [k, v] of Object.entries(createAttrs)) {
      el.setAttribute(k, v);
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(url: string): void {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector<HTMLLinkElement>(
    'link[rel="canonical"]'
  );
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function upsertJsonLd(data: Record<string, unknown> | null): void {
  if (typeof document === 'undefined') return;
  const id = 'caseline-dynamic-jsonld';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!data) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export interface PageSeoInput {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product';
  jsonLd?: Record<string, unknown> | null;
}

export function applyPageSeo({
  title,
  description,
  canonicalPath,
  ogType = 'website',
  jsonLd = null,
}: PageSeoInput): void {
  if (typeof document === 'undefined') return;

  document.title = title;
  upsertMetaTag(
    'meta[name="description"]',
    { name: 'description' },
    description
  );
  upsertMetaTag('meta[property="og:type"]', { property: 'og:type' }, ogType);
  upsertMetaTag('meta[property="og:title"]', { property: 'og:title' }, title);
  upsertMetaTag(
    'meta[property="og:description"]',
    { property: 'og:description' },
    description
  );
  upsertMetaTag(
    'meta[name="twitter:title"]',
    { name: 'twitter:title' },
    title
  );
  upsertMetaTag(
    'meta[name="twitter:description"]',
    { name: 'twitter:description' },
    description
  );

  if (typeof window !== 'undefined') {
    const url = `${window.location.origin}${
      canonicalPath ?? window.location.pathname
    }`;
    upsertCanonical(url);
    upsertMetaTag('meta[property="og:url"]', { property: 'og:url' }, url);
  }

  upsertJsonLd(jsonLd);
}

export function buildStoreJsonLd(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: DEFAULT_SITE_NAME,
    url: origin,
    description: DEFAULT_SEO_DESCRIPTION,
  };
}

export function buildProductJsonLd(
  product: Product,
  origin: string,
  approvedReviews: ProductReview[]
): Record<string, unknown> {
  const url = `${origin}/product/${encodeURIComponent(
    getProductRouteId(product)
  )}`;
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.metaDescription || product.description,
    category: product.categoryLabel,
    url,
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'IRR',
      price: product.price * 10,
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  if (product.imageUrl && !product.imageUrl.startsWith('data:')) {
    schema.image = product.imageUrl.startsWith('http')
      ? product.imageUrl
      : `${origin}${product.imageUrl}`;
  }

  if (approvedReviews.length > 0) {
    const avg =
      approvedReviews.reduce((s, r) => s + r.rating, 0) /
      approvedReviews.length;
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(avg.toFixed(1)),
      reviewCount: approvedReviews.length,
    };
  }

  return schema;
}
