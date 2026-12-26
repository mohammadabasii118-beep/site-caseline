import type { GuideModalId } from '../data/footerInfo';

export type AppRoute =
  | { name: 'home' }
  | { name: 'product'; productId: string }
  | { name: 'orders' }
  | { name: 'checkout' }
  | { name: 'auth' }
  | { name: 'account' }
  | { name: 'guide'; guideId: GuideModalId }
  | { name: 'admin' };

const GUIDE_IDS = new Set<string>(['shipping', 'returns', 'faq', 'privacy']);

export function parseRoute(pathname: string, hash = ''): AppRoute {
  const cleanHash = hash.replace(/^#/, '').replace(/\/+$/, '');
  const cleanPath = (
    cleanHash.startsWith('/') ? cleanHash : pathname
  ).replace(/\/+$/, '');

  if (cleanPath === '/admin') {
    return { name: 'admin' };
  }

  if (cleanPath === '/orders') {
    return { name: 'orders' };
  }

  if (cleanPath === '/checkout') {
    return { name: 'checkout' };
  }

  if (
    cleanPath === '/auth' ||
    cleanPath === '/login' ||
    cleanPath === '/register'
  ) {
    return { name: 'auth' };
  }

  if (cleanPath === '/account' || cleanPath === '/profile') {
    return { name: 'account' };
  }

  if (cleanPath.startsWith('/product/')) {
    const rawId = cleanPath.slice('/product/'.length).trim();
    if (rawId) {
      try {
        return { name: 'product', productId: decodeURIComponent(rawId) };
      } catch {
        return { name: 'product', productId: rawId };
      }
    }
  }

  const slug = cleanPath.replace(/^\/+/, '');
  if (GUIDE_IDS.has(slug)) {
    return { name: 'guide', guideId: slug as GuideModalId };
  }

  return { name: 'home' };
}

export function getRoutePath(route: AppRoute): string {
  switch (route.name) {
    case 'home':
      return '/';
    case 'admin':
      return '/admin';
    case 'orders':
      return '/orders';
    case 'checkout':
      return '/checkout';
    case 'auth':
      return '/auth';
    case 'account':
      return '/account';
    case 'product':
      return `/product/${encodeURIComponent(route.productId)}`;
    case 'guide':
      return `/${route.guideId}`;
  }
}

export function getSafeAuthRedirect(search = ''): 'checkout' | null {
  try {
    const params = new URLSearchParams(search);
    const target = params.get('redirect')?.trim().toLowerCase();
    if (target === 'checkout' || target === '/checkout') {
      return 'checkout';
    }
  } catch {
    return null;
  }
  return null;
}

export function parseCatalogSearchParams(search = ''): {
  categoryParam: string | null;
  brandParam: string | null;
} {
  try {
    const params = new URLSearchParams(search);
    const categoryParam = params.get('category')?.trim() || null;
    const brandParam = params.get('brand')?.trim() || null;
    return { categoryParam, brandParam };
  } catch {
    return { categoryParam: null, brandParam: null };
  }
}

export function buildCatalogSearch(
  categoryLabel?: string | null,
  brand?: string | null
): string {
  const params = new URLSearchParams();
  if (categoryLabel && categoryLabel.trim() && categoryLabel !== 'همه') {
    params.set('category', categoryLabel.trim());
  }
  if (brand && brand.trim() && brand !== 'all') {
    params.set('brand', brand.trim());
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}
