import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AccountPage } from './components/AccountPage';
import { AdminPanel } from './components/admin/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { CatalogPageView } from './components/CatalogPageView';
import { FloatingSupportWidget } from './components/FloatingSupportWidget';
import { Footer } from './components/Footer';
import { GuidePage } from './components/GuidePage';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import {
  AboutFaqSection,
  BestSellersCompactBand,
  FeaturedGalleryStrip,
  MostViewedSection,
  NewArrivalsSection,
  QuickHighlightsBar,
} from './components/StorefrontShowcase';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrdersPage } from './components/OrdersPage';
import { ProductPage } from './components/ProductPage';
import { StockNotice } from './components/StockNotice';
import {
  DEFAULT_FOOTER_SETTINGS,
  STORE_GUIDE_SECTIONS,
  type GuideModalId,
} from './data/footerInfo';
import {
  PHONE_BRAND_FILTERS,
  SORT_OPTIONS,
  STORE_CATEGORIES,
} from './data/initialProducts';
import {
  DEFAULT_CARD_TO_CARD_INFO,
  DEFAULT_ENABLED_PAYMENT_IDS,
  DEFAULT_GATEWAY_CONFIGS,
  PAYMENT_METHODS,
} from './data/paymentMethods';
import {
  DEFAULT_HERO_BANNER,
  DEFAULT_SHIPPING_SETTINGS,
} from './data/shipping';
import {
  DEFAULT_HOMEPAGE_SECTIONS,
  resolveHomepageSectionProducts,
} from './data/homepageSections';
import {
  DEFAULT_SEASONAL_THEME_SETTINGS,
  resolveActiveSeason,
} from './data/seasonalTheme';
import { DEFAULT_STOCK_NOTICE_SETTINGS } from './data/stockNotice';
import { useLocalStorageState } from './hooks/useLocalStorageState';
import type {
  CardToCardSettings,
  CartItem,
  CategoryDefinition,
  CategoryId,
  CustomerInfo,
  DiscountRule,
  FooterSettings,
  GatewayConfig,
  GatewayConfigsMap,
  HeroBannerSettings,
  HomepageSectionConfig,
  Order,
  OrderPaymentInfo,
  OrderShippingInfo,
  OrderStatus,
  PartnerSettings,
  PaymentMethodId,
  PhoneBrandFilter,
  Product,
  ProductBrand,
  ProductColor,
  ProductReview,
  ReviewStatus,
  SeasonalThemeSettings,
  ShippingSettings,
  SortOption,
  StockAlert,
  StockNoticeSettings,
  StoreBackupPayload,
} from './types/store';
import {
  adminApi,
  authApi,
  storeApi,
  type AdminUserRecord,
  type PublicUserAccount,
} from './utils/api';
import { parsePriceInput } from './utils/format';
import {
  getEffectiveStock,
  normalizeBrandFilter,
  PRODUCT_BRAND_LABELS,
  productBrandToPhoneFilter,
  productMatchesBrand,
} from './utils/productHelpers';
import {
  buildCatalogSearch,
  getRoutePath,
  getSafeAuthRedirect,
  parseCatalogSearchParams,
  parseRoute,
  type AppRoute,
} from './utils/router';
import {
  applyPageSeo,
  buildProductJsonLd,
  buildStoreJsonLd,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  getProductRouteId,
  normalizeSlug,
} from './utils/seo';

// Per-device client conveniences only (real store data lives on the server database)
const CART_STORAGE_KEY = 'caseline_cart_v1';
const WISHLIST_STORAGE_KEY = 'caseline_wishlist_v1';
const ORDER_REFS_STORAGE_KEY = 'caseline_order_refs_v1';

interface SavedOrderRef {
  trackingCode: string;
  mobile: string;
}

const STANDARD_BRAND_SET = new Set<string>([
  'آیفون',
  'سامسونگ',
  'شیائومی',
  'عمومی',
]);

function isValidCartArray(value: unknown): value is CartItem[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.colorName === 'string' &&
        typeof item.selectedModel === 'string' &&
        (item.selectedDesign === undefined ||
          typeof item.selectedDesign === 'string') &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    )
  );
}

function isValidWishlistArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === 'string');
}

function isValidOrderRefsArray(value: unknown): value is SavedOrderRef[] {
  return (
    Array.isArray(value) &&
    value.every(
      (ref) =>
        ref &&
        typeof ref === 'object' &&
        typeof ref.trackingCode === 'string' &&
        typeof ref.mobile === 'string'
    )
  );
}

function matchesPhoneBrand(product: Product, brand: PhoneBrandFilter): boolean {
  return productMatchesBrand(product, brand);
}

export default function App() {
  // Server-backed store state (never flash demo INITIAL_PRODUCTS on refresh)
  const [products, setProducts] = useState<Product[]>([]);
  const [hasLoadedStore, setHasLoadedStore] = useState(false);
  const [storeLoadFailed, setStoreLoadFailed] = useState(false);
  const [categories, setCategories] =
    useState<CategoryDefinition[]>(STORE_CATEGORIES);
  const [enabledPaymentIds, setEnabledPaymentIds] = useState<PaymentMethodId[]>(
    DEFAULT_ENABLED_PAYMENT_IDS
  );
  const [cardToCardInfo, setCardToCardInfo] = useState<CardToCardSettings>(
    DEFAULT_CARD_TO_CARD_INFO
  );
  const [gatewayConfigs, setGatewayConfigs] = useState<GatewayConfigsMap>(
    DEFAULT_GATEWAY_CONFIGS
  );
  const [footerSettings, setFooterSettings] = useState<FooterSettings>(
    DEFAULT_FOOTER_SETTINGS
  );
  const [stockNotice, setStockNotice] = useState<StockNoticeSettings>(
    DEFAULT_STOCK_NOTICE_SETTINGS
  );
  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalThemeSettings>(
    DEFAULT_SEASONAL_THEME_SETTINGS
  );
  const [homepageSections, setHomepageSections] = useState<
    HomepageSectionConfig[]
  >(DEFAULT_HOMEPAGE_SECTIONS);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings>(
    DEFAULT_SHIPPING_SETTINGS
  );
  const [heroBanner, setHeroBanner] =
    useState<HeroBannerSettings>(DEFAULT_HERO_BANNER);
  const [approvedReviews, setApprovedReviews] = useState<ProductReview[]>([]);
  const [partnerSettings, setPartnerSettings] = useState<PartnerSettings>({
    minOrderAmount: 0,
  });

  // Admin-only server state (loaded only after Bearer auth)
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminReviews, setAdminReviews] = useState<ProductReview[]>([]);
  const [stockAlerts, setStockAlerts] = useState<StockAlert[]>([]);
  const [discountCodes, setDiscountCodes] = useState<DiscountRule[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);

  // Customer session state (restored via HttpOnly cookie on refresh)
  const [currentUser, setCurrentUser] = useState<PublicUserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userOrders, setUserOrders] = useState<Order[]>([]);
  const [guestOrders, setGuestOrders] = useState<Order[]>([]);

  // Per-device browser conveniences
  const [cart, setCart] = useLocalStorageState<CartItem[]>(
    CART_STORAGE_KEY,
    [],
    isValidCartArray
  );
  const [wishlistIds, setWishlistIds] = useLocalStorageState<string[]>(
    WISHLIST_STORAGE_KEY,
    [],
    isValidWishlistArray
  );
  const [savedOrderRefs, setSavedOrderRefs] = useLocalStorageState<
    SavedOrderRef[]
  >(ORDER_REFS_STORAGE_KEY, [], isValidOrderRefsArray);

  // Storefront data loader
  const refreshPublicStore = useCallback(async (): Promise<boolean> => {
    try {
      const data = await storeApi.getStore();
      setProducts(data.products);
      setCategories(data.categories);
      setEnabledPaymentIds(data.enabledPaymentIds);
      setCardToCardInfo(data.cardToCardInfo);
      setFooterSettings(data.footerSettings);
      if (data.stockNotice) setStockNotice(data.stockNotice);
      if (data.seasonalTheme) setSeasonalTheme(data.seasonalTheme);
      if (Array.isArray(data.homepageSections) && data.homepageSections.length > 0) {
        setHomepageSections(data.homepageSections);
      }
      setShippingSettings(data.shippingSettings);
      setHeroBanner(data.heroBanner);
      setApprovedReviews(data.approvedReviews);
      if (data.partnerSettings) setPartnerSettings(data.partnerSettings);
      setHasLoadedStore(true);
      setStoreLoadFailed(false);
      return true;
    } catch {
      setStoreLoadFailed(true);
      // Keep current rendered data if temporarily offline
      return false;
    }
  }, []);

  const refreshAdminState = useCallback(async () => {
    const state = await adminApi.getState();
    setProducts(state.products);
    setCategories(state.categories);
    setEnabledPaymentIds(state.enabledPaymentIds);
    setCardToCardInfo(state.cardToCardInfo);
    setGatewayConfigs(state.gatewayConfigs);
    setFooterSettings(state.footerSettings);
    if (state.stockNotice) setStockNotice(state.stockNotice);
    if (state.seasonalTheme) setSeasonalTheme(state.seasonalTheme);
    if (Array.isArray(state.homepageSections) && state.homepageSections.length > 0) {
      setHomepageSections(state.homepageSections);
    }
    setShippingSettings(state.shippingSettings);
    setHeroBanner(state.heroBanner);
    setAdminOrders(state.orders);
    setAdminReviews(state.reviews);
    setStockAlerts(state.stockAlerts);
    setDiscountCodes(state.discountCodes);
    setAdminUsers(state.users || []);
    if (state.partnerSettings) setPartnerSettings(state.partnerSettings);
    setIsSuperAdmin(Boolean(state.isSuperAdmin));
    setApprovedReviews(state.reviews.filter((r) => r.status === 'approved'));
    setIsAdminAuthenticated(true);
  }, []);

  const refreshGuestOrders = useCallback(async (refs: SavedOrderRef[]) => {
    if (refs.length === 0) {
      setGuestOrders([]);
      return;
    }
    try {
      const res = await storeApi.lookupOrders(refs);
      setGuestOrders(res.orders);
    } catch {
      // Ignore transient offline errors
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;

    const loadWithRetry = async () => {
      const ok = await refreshPublicStore();
      if (!ok && !cancelled) {
        retryTimer = window.setTimeout(() => {
          void refreshPublicStore();
        }, 2000);
      }
    };

    void loadWithRetry();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshPublicStore();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshPublicStore();
      }
    }, 30000);

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer);
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [refreshPublicStore]);

  useEffect(() => {
    void refreshGuestOrders(savedOrderRefs);
  }, [savedOrderRefs, refreshGuestOrders]);

  useEffect(() => {
    let active = true;
    authApi
      .getMe()
      .then((me) => {
        if (!active) return;
        setCurrentUser(me.user);
        setUserOrders(me.orders);
      })
      .catch(() => {
        if (!active) return;
        setCurrentUser(null);
        setUserOrders([]);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Combined visible orders for customer (/orders and /account)
  const customerVisibleOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of userOrders) map.set(o.id, o);
    for (const o of guestOrders) map.set(o.id, o);
    return Array.from(map.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }, [userOrders, guestOrders]);

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const activeSeason = useMemo(
    () => resolveActiveSeason(seasonalTheme),
    [seasonalTheme]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (activeSeason) {
      root.dataset.season = activeSeason;
    } else {
      delete root.dataset.season;
    }
    return () => {
      delete root.dataset.season;
    };
  }, [activeSeason]);

  // Unified URL-backed Route State
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return { name: 'home' };
    return parseRoute(window.location.pathname, window.location.hash);
  });

  const [authRedirect, setAuthRedirect] = useState<'checkout' | null>(() => {
    if (typeof window === 'undefined') return null;
    return getSafeAuthRedirect(window.location.search);
  });
  const [cartInitialStep, setCartInitialStep] = useState<'cart' | 'checkout'>(
    'cart'
  );

  const navigate = (
    nextRoute: AppRoute,
    options?: { scrollTop?: boolean; search?: string }
  ) => {
    const nextPath = getRoutePath(nextRoute) + (options?.search || '');
    if (typeof window !== 'undefined') {
      const currentFull =
        (window.location.pathname.replace(/\/+$/, '') || '/') +
        window.location.search;
      if (currentFull !== nextPath || window.location.hash) {
        window.history.pushState({}, '', nextPath);
      }
    }
    setRoute(nextRoute);
    if (options?.scrollTop !== false) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const syncRoute = () => {
      const nextRoute = parseRoute(window.location.pathname, window.location.hash);
      setRoute(nextRoute);
      const r = getSafeAuthRedirect(window.location.search);
      if (r) setAuthRedirect(r);

      if (nextRoute.name === 'home') {
        const { categoryParam, brandParam } = parseCatalogSearchParams(
          window.location.search
        );
        if (categoryParam) {
          const match = categories.find(
            (c) => c.id === categoryParam || c.label === categoryParam
          );
          setActiveCategory(match ? match.id : 'all');
        } else {
          setActiveCategory('all');
        }
        const normalized = normalizeBrandFilter(brandParam);
        setActiveBrand(
          normalized ? productBrandToPhoneFilter(normalized) : 'all'
        );
        setCustomSubcategory(null);
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, [categories]);

  // Storefront Filter States (initialized from URL query params when present)
  const [activeCategory, setActiveCategory] = useState<CategoryId>(() => {
    if (typeof window === 'undefined') return 'all';
    const { categoryParam } = parseCatalogSearchParams(window.location.search);
    if (!categoryParam) return 'all';
    const match = STORE_CATEGORIES.find(
      (c) => c.id === categoryParam || c.label === categoryParam
    );
    return match ? match.id : 'all';
  });
  const [customSubcategory, setCustomSubcategory] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeBrand, setActiveBrand] = useState<PhoneBrandFilter>(() => {
    if (typeof window === 'undefined') return 'all';
    const { brandParam } = parseCatalogSearchParams(window.location.search);
    const normalized = normalizeBrandFilter(brandParam);
    return normalized ? productBrandToPhoneFilter(normalized) : 'all';
  });
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [showCatalogBrowse, setShowCatalogBrowse] = useState<boolean>(false);

  const selectedProductBrand: ProductBrand | null =
    activeBrand !== 'all' ? normalizeBrandFilter(activeBrand) : null;

  // Keep category synced if server-loaded categories match URL query param
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (route.name !== 'home') return;
    const { categoryParam, brandParam } = parseCatalogSearchParams(
      window.location.search
    );
    if (categoryParam) {
      const match = categories.find(
        (c) => c.id === categoryParam || c.label === categoryParam
      );
      if (match) setActiveCategory(match.id);
    }
    if (brandParam) {
      const normalized = normalizeBrandFilter(brandParam);
      if (normalized) setActiveBrand(productBrandToPhoneFilter(normalized));
    }
  }, [categories]);

  // Sync URL query params (?category=...&brand=...) when browsing catalog on home route
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (route.name !== 'home') return;
    const catLabel =
      activeCategory !== 'all'
        ? categories.find((c) => c.id === activeCategory)?.label || null
        : null;
    const search = buildCatalogSearch(catLabel, selectedProductBrand);
    const nextUrl = `/${search}`;
    const currentUrl =
      (window.location.pathname.replace(/\/+$/, '') || '/') +
      window.location.search;
    if (currentUrl !== nextUrl && !window.location.hash) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [route.name, activeCategory, selectedProductBrand, categories]);

  const [selectedColors, setSelectedColors] = useState<
    Record<string, ProductColor>
  >({});

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const handleRequireAuthForCheckout = useCallback(() => {
    setIsCartOpen(false);
    setAuthRedirect('checkout');
    setToastMessage(
      'برای تکمیل خرید و ثبت سفارش، لطفاً ابتدا وارد شوید یا ثبت‌نام کنید.'
    );
    navigate({ name: 'auth' }, { search: '?redirect=checkout' });
  }, []);

  const handleAuthCompleted = (
    user: PublicUserAccount,
    isRegister: boolean
  ) => {
    setCurrentUser(user);
    void hydrateUserOrders();
    const shouldReturnToCheckout =
      authRedirect === 'checkout' ||
      (typeof window !== 'undefined' &&
        getSafeAuthRedirect(window.location.search) === 'checkout');
    setAuthRedirect(null);

    if (shouldReturnToCheckout) {
      setToastMessage(
        isRegister
          ? `خوش آمدید ${user.fullName}! به مرحله تسویه‌حساب هدایت شدید.`
          : `خوش آمدید ${user.fullName}! می‌توانید خرید خود را تکمیل کنید.`
      );
      navigate({ name: 'home' }, { scrollTop: false });
      if (cart.length > 0) {
        setCartInitialStep('checkout');
        setIsCartOpen(true);
      }
      return;
    }

    setToastMessage(
      isRegister
        ? `خوش آمدید، ${user.fullName}!`
        : `سلام ${user.fullName}، با موفقیت وارد شدید.`
    );
    navigate({ name: 'account' });
  };

  // Protect direct access to /checkout route
  useEffect(() => {
    if (route.name !== 'checkout') return;
    if (!currentUser) {
      handleRequireAuthForCheckout();
      return;
    }
    navigate({ name: 'home' }, { scrollTop: false });
    if (cart.length > 0) {
      setCartInitialStep('checkout');
      setIsCartOpen(true);
    } else {
      setToastMessage('سبد خرید شما خالی است.');
    }
  }, [route.name, currentUser, cart.length, handleRequireAuthForCheckout]);

  const showErrorToast = (err: unknown, fallback = 'خطا در ارتباط با سرور.') => {
    setToastMessage(err instanceof Error ? err.message : fallback);
  };

  const activeProduct = useMemo(() => {
    if (route.name !== 'product') return null;
    const normalizedTarget = normalizeSlug(route.productId);
    return (
      products.find(
        (p) =>
          p.id === route.productId ||
          (p.slug &&
            (p.slug === route.productId ||
              normalizeSlug(p.slug) === normalizedTarget))
      ) ?? null
    );
  }, [route, products]);

  // Dynamic SEO (title, meta description, OpenGraph, canonical, JSON-LD)
  useEffect(() => {
    const origin =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://caseline.ir';

    if (route.name === 'admin') {
      applyPageSeo({
        title: 'پنل مدیریت | کیس لاین',
        description: 'مدیریت محصولات، سفارش‌ها و تنظیمات فروشگاه کیس لاین.',
        canonicalPath: '/admin',
      });
      return;
    }

    if (route.name === 'orders') {
      applyPageSeo({
        title: 'سفارش‌های من | کیس لاین',
        description:
          'پیگیری وضعیت سفارش‌ها و مشاهده کد رهگیری پستی و تیپاکس خریدهای شما از فروشگاه کیس لاین.',
        canonicalPath: '/orders',
      });
      return;
    }

    if (route.name === 'auth') {
      applyPageSeo({
        title: 'ورود و ثبت‌نام | کیس لاین',
        description:
          'ورود به حساب کاربری یا ثبت‌نام سریع در فروشگاه لوازم جانبی موبایل کیس لاین.',
        canonicalPath: '/auth',
      });
      return;
    }

    if (route.name === 'account') {
      applyPageSeo({
        title: 'حساب کاربری | کیس لاین',
        description:
          'مدیریت مشخصات کاربری، مشاهده آخرین سفارش و لیست علاقه‌مندی‌های شما در کیس لاین.',
        canonicalPath: '/account',
      });
      return;
    }

    if (route.name === 'guide') {
      const section = STORE_GUIDE_SECTIONS[route.guideId];
      const faqJsonLd =
        route.guideId === 'faq'
          ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: section.items.map((item) => ({
                '@type': 'Question',
                name: item.heading,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: item.body,
                },
              })),
            }
          : null;

      applyPageSeo({
        title: `${section.title} | کیس لاین`,
        description: section.intro,
        canonicalPath: `/${route.guideId}`,
        jsonLd: faqJsonLd,
      });
      return;
    }

    if (route.name === 'product' && activeProduct) {
      const productApprovedReviews = approvedReviews.filter(
        (r) => r.productId === activeProduct.id
      );
      applyPageSeo({
        title:
          activeProduct.metaTitle?.trim() || `${activeProduct.name} | کیس لاین`,
        description:
          activeProduct.metaDescription?.trim() || activeProduct.description,
        canonicalPath: `/product/${encodeURIComponent(
          getProductRouteId(activeProduct)
        )}`,
        ogType: 'product',
        jsonLd: buildProductJsonLd(
          activeProduct,
          origin,
          productApprovedReviews
        ),
      });
      return;
    }

    if (route.name === 'home' && activeCategory !== 'all') {
      const catDef = categories.find((c) => c.id === activeCategory);
      const catLabel = catDef?.label ?? 'محصولات';
      const brandLabelFa = selectedProductBrand
        ? PRODUCT_BRAND_LABELS[selectedProductBrand]
        : null;
      const seoHeading =
        activeCategory === 'case' &&
        selectedProductBrand &&
        selectedProductBrand !== 'General'
          ? `قاب ${brandLabelFa}`
          : brandLabelFa && selectedProductBrand !== 'General'
          ? `${catLabel} ${brandLabelFa}`
          : catLabel;
      const subSuffix = customSubcategory ? ` — ${customSubcategory}` : '';
      const search = buildCatalogSearch(catLabel, selectedProductBrand);
      applyPageSeo({
        title: `خرید ${seoHeading}${subSuffix} | کیس لاین`,
        description: `مشاهده و خرید آنلاین انواع ${seoHeading}${subSuffix} با قیمت شفاف و ارسال سریع در فروشگاه کیس لاین.`,
        canonicalPath: `/${search}`,
        jsonLd: buildStoreJsonLd(origin),
      });
      return;
    }

    applyPageSeo({
      title: DEFAULT_SEO_TITLE,
      description: DEFAULT_SEO_DESCRIPTION,
      canonicalPath: '/',
      jsonLd: buildStoreJsonLd(origin),
    });
  }, [
    route,
    activeProduct,
    activeCategory,
    selectedProductBrand,
    customSubcategory,
    categories,
    approvedReviews,
  ]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const minPrice = parsePriceInput(minPriceInput);
  const maxPrice = parsePriceInput(maxPriceInput);

  const activeSubcategoryDisplay =
    customSubcategory ?? (activeBrand !== 'all' ? activeBrand : null);

  const activeSmartFilterCount = useMemo(() => {
    let count = 0;
    if (activeBrand !== 'all') count += 1;
    if (customSubcategory) count += 1;
    if (minPrice !== null) count += 1;
    if (maxPrice !== null) count += 1;
    if (inStockOnly) count += 1;
    return count;
  }, [activeBrand, customSubcategory, minPrice, maxPrice, inStockOnly]);

  const hasActiveFilters =
    activeCategory !== 'all' ||
    searchQuery.trim() !== '' ||
    activeSmartFilterCount > 0 ||
    sortBy !== 'newest';

  const filteredProducts = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const normalizedCustomSub = customSubcategory?.trim().toLowerCase() ?? '';
    const isPriceRangeValid =
      minPrice === null || maxPrice === null || minPrice <= maxPrice;

    const list = products.filter((product) => {
      if (activeCategory !== 'all' && product.category !== activeCategory) {
        return false;
      }

      if (!matchesPhoneBrand(product, activeBrand)) {
        return false;
      }

      if (normalizedCustomSub) {
        const matchesSub =
          product.compatibleModels.some((model) =>
            model.toLowerCase().includes(normalizedCustomSub)
          ) ||
          product.name.toLowerCase().includes(normalizedCustomSub) ||
          product.description.toLowerCase().includes(normalizedCustomSub);
        if (!matchesSub) return false;
      }

      if (inStockOnly && product.stock <= 0) {
        return false;
      }

      if (isPriceRangeValid) {
        if (minPrice !== null && product.price < minPrice) {
          return false;
        }
        if (maxPrice !== null && product.price > maxPrice) {
          return false;
        }
      }

      if (normalizedQuery) {
        const matchesSearch =
          product.name.toLowerCase().includes(normalizedQuery) ||
          product.categoryLabel.toLowerCase().includes(normalizedQuery) ||
          product.description.toLowerCase().includes(normalizedQuery) ||
          product.compatibleModels.some((model) =>
            model.toLowerCase().includes(normalizedQuery)
          );
        if (!matchesSearch) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sortBy === 'cheapest') {
      sorted.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'expensive') {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    }

    return sorted;
  }, [
    products,
    activeCategory,
    activeBrand,
    customSubcategory,
    inStockOnly,
    minPrice,
    maxPrice,
    searchQuery,
    sortBy,
  ]);

  const totalCartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const getActiveColor = (product: Product): ProductColor => {
    const saved = selectedColors[product.id];
    if (saved && product.colors.some((c) => c.name === saved.name)) {
      return saved;
    }
    return product.colors[0] || { name: 'پیش‌فرض', hex: '#2563EB' };
  };

  const handleSelectCategory = (id: CategoryId) => {
    setActiveCategory(id);
    setCustomSubcategory(null);
    if (id !== activeCategory) {
      setActiveBrand('all');
    }
    if (route.name !== 'home') {
      navigate({ name: 'home' }, { scrollTop: false });
      window.setTimeout(() => {
        document
          .getElementById('products-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSelectCaseBrand = (brand: ProductBrand | null) => {
    setActiveCategory('case');
    setCustomSubcategory(null);
    setActiveBrand(brand ? productBrandToPhoneFilter(brand) : 'all');
    if (route.name !== 'home') {
      navigate({ name: 'home' }, { scrollTop: false });
      window.setTimeout(() => {
        document
          .getElementById('products-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSelectCatalogBrand = (brand: ProductBrand | null) => {
    setCustomSubcategory(null);
    setActiveBrand(brand ? productBrandToPhoneFilter(brand) : 'all');
  };

  const handleSelectSubcategory = (
    categoryId: CategoryId,
    subcategory: string
  ) => {
    setActiveCategory(categoryId);
    const normalized = normalizeBrandFilter(subcategory);
    if (normalized || STANDARD_BRAND_SET.has(subcategory)) {
      setActiveBrand(
        normalized
          ? productBrandToPhoneFilter(normalized)
          : (subcategory as PhoneBrandFilter)
      );
      setCustomSubcategory(null);
    } else {
      setActiveBrand('all');
      setCustomSubcategory(subcategory);
    }
    if (route.name !== 'home') {
      navigate({ name: 'home' }, { scrollTop: false });
      window.setTimeout(() => {
        document
          .getElementById('products-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  // Cart Handlers
  const handleAddToCart = (
    product: Product,
    color: ProductColor,
    selectedModel: string,
    quantity: number,
    selectedDesign?: string
  ) => {
    const cleanColorName = color?.name ?? '';
    const cleanColorHex = color?.hex ?? '#94A3B8';
    const cleanDesign = selectedDesign?.trim() || undefined;
    const availableStock = getEffectiveStock(
      product,
      cleanColorName,
      selectedModel
    );
    if (availableStock <= 0) {
      setToastMessage('این محصول در حال حاضر ناموجود است.');
      return;
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.colorName === cleanColorName &&
          item.selectedModel === selectedModel &&
          (item.selectedDesign || '') === (cleanDesign || '')
      );
      if (existingIndex === -1) {
        return [
          ...prev,
          {
            productId: product.id,
            colorName: cleanColorName,
            colorHex: cleanColorHex,
            selectedModel,
            ...(cleanDesign ? { selectedDesign: cleanDesign } : {}),
            quantity: Math.min(availableStock, quantity),
          },
        ];
      }
      return prev.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              quantity: Math.min(availableStock, item.quantity + quantity),
            }
          : item
      );
    });

    const variantLabel = [cleanColorName, selectedModel, cleanDesign]
      .filter(Boolean)
      .join(' · ');
    setToastMessage(
      variantLabel
        ? `«${product.name}» (${variantLabel}) به سبد خرید اضافه شد.`
        : `«${product.name}» به سبد خرید اضافه شد.`
    );
  };

  const handleUpdateCartQuantity = (
    productId: string,
    colorName: string,
    selectedModel: string,
    delta: number,
    selectedDesign?: string
  ) => {
    const product = products.find((p) => p.id === productId);
    const maxStock = product
      ? getEffectiveStock(product, colorName, selectedModel)
      : 99;
    const designKey = selectedDesign || '';

    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.productId === productId &&
            item.colorName === colorName &&
            item.selectedModel === selectedModel &&
            (item.selectedDesign || '') === designKey
          ) {
            const nextQty = Math.min(maxStock, item.quantity + delta);
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null)
    );
  };

  const handleRemoveCartItem = (
    productId: string,
    colorName: string,
    selectedModel: string,
    selectedDesign?: string
  ) => {
    const designKey = selectedDesign || '';
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.colorName === colorName &&
            item.selectedModel === selectedModel &&
            (item.selectedDesign || '') === designKey
          )
      )
    );
  };

  // Authoritative Server Order Submission
  const handleSubmitOrder = async (
    customer: CustomerInfo,
    discountRule: DiscountRule | null,
    paymentInfo: OrderPaymentInfo,
    shippingInfo: OrderShippingInfo,
    idempotencyKey?: string
  ): Promise<Order | null> => {
    if (cart.length === 0) return null;

    const res = await storeApi.createOrder(
      {
        items: cart.map((item) => ({
          productId: item.productId,
          colorName: item.colorName,
          selectedModel: item.selectedModel,
          ...(item.selectedDesign ? { selectedDesign: item.selectedDesign } : {}),
          quantity: item.quantity,
        })),
        customer,
        discountCode: discountRule ? discountRule.code : null,
        shippingMethodId: shippingInfo.methodId,
        payment: {
          methodId: paymentInfo.methodId,
          receiptRef: paymentInfo.receiptRef,
          receiptImageUrl: paymentInfo.receiptImageUrl,
        },
      },
      idempotencyKey
    );

    const newOrder = res.order;
    setSavedOrderRefs((prev) => {
      const next = [
        { trackingCode: newOrder.trackingCode, mobile: customer.mobile },
        ...prev.filter((r) => r.trackingCode !== newOrder.trackingCode),
      ];
      return next.slice(0, 30);
    });
    setGuestOrders((prev) => [
      newOrder,
      ...prev.filter((o) => o.id !== newOrder.id),
    ]);
    if (currentUser) {
      setUserOrders((prev) => [
        newOrder,
        ...prev.filter((o) => o.id !== newOrder.id),
      ]);
    }
    setCart([]);
    await refreshPublicStore();
    setToastMessage(
      `سفارش شما با کد رهگیری ${newOrder.trackingCode} روی سرور ثبت شد.`
    );
    return newOrder;
  };

  const handleTrackOrder = async (
    trackingCode: string,
    mobile: string
  ): Promise<Order> => {
    const res = await storeApi.trackOrder(trackingCode, mobile);
    const found = res.order;
    setSavedOrderRefs((prev) => {
      if (prev.some((r) => r.trackingCode === found.trackingCode)) return prev;
      return [{ trackingCode: found.trackingCode, mobile }, ...prev].slice(
        0,
        30
      );
    });
    setGuestOrders((prev) => [
      found,
      ...prev.filter((o) => o.id !== found.id),
    ]);
    return found;
  };

  const handleResubmitOrderReceipt = async (
    order: Order,
    payload: { receiptRef?: string; receiptImageUrl?: string }
  ): Promise<Order> => {
    const res = await storeApi.resubmitOrderReceipt(order.id, {
      ...payload,
      trackingCode: order.trackingCode,
      mobile: order.customer.mobile,
    });
    const updated = res.order;
    setUserOrders((prev) =>
      prev.map((o) => (o.id === updated.id ? updated : o))
    );
    setGuestOrders((prev) =>
      prev.map((o) => (o.id === updated.id ? updated : o))
    );
    setToastMessage(
      'رسید جدید با موفقیت ارسال شد و دوباره در انتظار تایید قرار گرفت.'
    );
    return updated;
  };

  const handleToggleWishlist = (productId: string) => {
    const exists = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      exists ? prev.filter((id) => id !== productId) : [productId, ...prev]
    );
    setToastMessage(
      exists
        ? 'از لیست علاقه‌مندی‌ها حذف شد.'
        : 'به لیست علاقه‌مندی‌ها اضافه شد.'
    );
  };

  const handleSubmitReview = (review: ProductReview) => {
    void storeApi
      .submitReview({
        productId: review.productId,
        authorName: review.authorName,
        rating: review.rating,
        comment: review.comment,
      })
      .then(() => {
        setToastMessage('دیدگاه شما روی سرور ثبت شد و پس از تایید نمایش داده می‌شود.');
      })
      .catch((err) => showErrorToast(err, 'خطا در ثبت دیدگاه.'));
  };

  const handleSubmitStockAlert = (alert: StockAlert) => {
    void storeApi
      .submitStockAlert({
        productId: alert.productId,
        colorName: alert.colorName,
        selectedModel: alert.selectedModel,
        mobile: alert.mobile,
      })
      .then(() => {
        setToastMessage('درخواست اطلاع‌رسانی موجودی روی سرور ثبت شد.');
      })
      .catch((err) => showErrorToast(err, 'خطا در ثبت درخواست.'));
  };

  // Customer Auth Helpers
  const hydrateUserOrders = async () => {
    try {
      const me = await authApi.getMe();
      setCurrentUser(me.user);
      setUserOrders(me.orders);
    } catch {
      // Ignore
    }
  };

  // Admin Server-Backed Handlers
  const handleSaveProduct = (savedProduct: Product) => {
    void adminApi
      .saveProduct(savedProduct)
      .then((res) => {
        setProducts(res.products);
        setCart((prev) =>
          prev
            .map((item) => {
              if (item.productId !== savedProduct.id) return item;
              const cap = getEffectiveStock(
                savedProduct,
                item.colorName,
                item.selectedModel
              );
              if (cap <= 0) return null;
              return { ...item, quantity: Math.min(cap, item.quantity) };
            })
            .filter((item): item is CartItem => item !== null)
        );
        setSelectedColors((prev) => {
          const next = { ...prev };
          const active = next[savedProduct.id];
          if (
            active &&
            !savedProduct.colors.some((c) => c.name === active.name)
          ) {
            delete next[savedProduct.id];
          }
          return next;
        });
        setToastMessage(`محصول «${savedProduct.name}» در دیتابیس سرور ذخیره شد.`);
      })
      .catch((err) => showErrorToast(err, 'خطا در ذخیره محصول.'));
  };

  const handleDeleteProduct = (productId: string) => {
    void adminApi
      .deleteProduct(productId)
      .then((res) => {
        setProducts(res.products);
        setCart((prev) => prev.filter((item) => item.productId !== productId));
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
        setToastMessage('محصول از دیتابیس سرور حذف شد.');
      })
      .catch((err) => showErrorToast(err, 'خطا در حذف محصول.'));
  };

  const handleAddSubcategory = (categoryId: CategoryId, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const nextCategories = categories.map((cat) => {
      if (cat.id !== categoryId) return cat;
      const current = cat.subcategories ?? [];
      if (current.includes(clean)) return cat;
      return { ...cat, subcategories: [...current, clean] };
    });
    void adminApi
      .saveCategories(nextCategories)
      .then((res) => {
        setCategories(res.categories);
        setToastMessage(`زیرمجموعه «${clean}» در سرور ذخیره شد.`);
      })
      .catch((err) => showErrorToast(err));
  };

  const handleRemoveSubcategory = (categoryId: CategoryId, name: string) => {
    const nextCategories = categories.map((cat) => {
      if (cat.id !== categoryId) return cat;
      return {
        ...cat,
        subcategories: (cat.subcategories ?? []).filter((sub) => sub !== name),
      };
    });
    void adminApi
      .saveCategories(nextCategories)
      .then((res) => {
        setCategories(res.categories);
        if (activeCategory === categoryId && customSubcategory === name) {
          setCustomSubcategory(null);
        }
        setToastMessage(`زیرمجموعه «${name}» حذف شد.`);
      })
      .catch((err) => showErrorToast(err));
  };

  const handleResetMenu = () => {
    void adminApi
      .saveCategories(STORE_CATEGORIES)
      .then((res) => {
        setCategories(res.categories);
        setCustomSubcategory(null);
        setToastMessage('منو به حالت پیش‌فرض بازگردانده شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleUpdateOrderStatus = (
    orderId: string,
    nextStatus: OrderStatus,
    cancelReason?: string
  ) => {
    void adminApi
      .updateOrderStatus(orderId, nextStatus, cancelReason)
      .then((res) => {
        setAdminOrders(res.orders);
        if (Array.isArray(res.products)) setProducts(res.products);
        if (Array.isArray(res.users)) setAdminUsers(res.users);
        setToastMessage(
          nextStatus === 'لغو شده'
            ? 'سفارش لغو شد و موجودی اقلام به انبار بازگردانده شد.'
            : `وضعیت سفارش به «${nextStatus}» تغییر کرد.`
        );
      })
      .catch((err) => showErrorToast(err));
  };

  const handleReviewOrderPayment = (
    orderId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => {
    void adminApi
      .reviewOrderPayment(orderId, action, reason)
      .then((res) => {
        setAdminOrders(res.orders);
        if (Array.isArray(res.users)) setAdminUsers(res.users);
        setToastMessage(
          action === 'approve'
            ? 'پرداخت کارت‌به‌کارت تایید شد.'
            : 'رسید پرداخت رد شد و دلیل آن برای مشتری نمایش داده می‌شود.'
        );
      })
      .catch((err) => showErrorToast(err));
  };

  const handleUpdateOrderPostalTracking = (
    orderId: string,
    postalCode: string
  ) => {
    void adminApi
      .updateOrderPostal(orderId, postalCode)
      .then((res) => {
        setAdminOrders(res.orders);
        setToastMessage(
          postalCode
            ? 'کد رهگیری پستی / تیپاکس روی سرور ثبت شد.'
            : 'کد رهگیری پستی پاک شد.'
        );
      })
      .catch((err) => showErrorToast(err));
  };

  const handleUpdateReviewStatus = (reviewId: string, status: ReviewStatus) => {
    void adminApi
      .updateReviewStatus(reviewId, status)
      .then((res) => {
        setAdminReviews(res.reviews);
        setApprovedReviews(res.reviews.filter((r) => r.status === 'approved'));
        setToastMessage('وضعیت دیدگاه به‌روزرسانی شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleDeleteReview = (reviewId: string) => {
    void adminApi
      .deleteReview(reviewId)
      .then((res) => {
        setAdminReviews(res.reviews);
        setApprovedReviews(res.reviews.filter((r) => r.status === 'approved'));
        setToastMessage('دیدگاه حذف شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleDeleteStockAlert = (alertId: string) => {
    void adminApi
      .deleteStockAlert(alertId)
      .then((res) => {
        setStockAlerts(res.stockAlerts);
        setToastMessage('درخواست اطلاع‌رسانی حذف شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleSaveDiscountCode = (
    rule: DiscountRule,
    originalCode?: string
  ) => {
    void adminApi
      .saveCoupon(rule, originalCode)
      .then((res) => {
        setDiscountCodes(res.discountCodes);
        setToastMessage(`کد تخفیف «${rule.code}» در سرور ذخیره شد.`);
      })
      .catch((err) => showErrorToast(err));
  };

  const handleToggleDiscountCode = (code: string) => {
    void adminApi
      .toggleCoupon(code)
      .then((res) => {
        setDiscountCodes(res.discountCodes);
        setToastMessage(`وضعیت کد «${code}» به‌روزرسانی شد.`);
      })
      .catch((err) => showErrorToast(err));
  };

  const handleDeleteDiscountCode = (code: string) => {
    void adminApi
      .deleteCoupon(code)
      .then((res) => {
        setDiscountCodes(res.discountCodes);
        setToastMessage(`کد تخفیف «${code}» حذف شد.`);
      })
      .catch((err) => showErrorToast(err));
  };

  const handleBulkUpdatePrices = (
    categoryId: CategoryId,
    direction: 'increase' | 'decrease',
    percent: number,
    roundToThousand: boolean,
    includeOriginalPrice: boolean
  ) => {
    void adminApi
      .bulkUpdatePrices({
        categoryId,
        direction,
        percent,
        roundToThousand,
        includeOriginalPrice,
      })
      .then((res) => {
        setProducts(res.products);
        setToastMessage('تغییر گروهی قیمت‌ها در سرور انجام شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleExportBackup = (): StoreBackupPayload => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    products,
    categories,
    orders: adminOrders,
    discountCodes,
    shippingSettings,
    heroBanner,
    footerSettings,
    homepageSections,
    stockNotice,
    seasonalTheme,
    enabledPaymentIds,
    cardToCardInfo,
    gatewayConfigs,
    reviews: adminReviews,
    stockAlerts,
    wishlistIds,
  });

  const handleRestoreBackup = (payload: StoreBackupPayload) => {
    void adminApi
      .restoreBackup(payload)
      .then((res) => {
        setProducts(res.products);
        setCategories(res.categories);
        setAdminOrders(res.orders);
        setAdminReviews(res.reviews);
        setApprovedReviews(res.approvedReviews);
        setStockAlerts(res.stockAlerts);
        setDiscountCodes(res.discountCodes);
        setShippingSettings(res.shippingSettings);
        setHeroBanner(res.heroBanner);
        setFooterSettings(res.footerSettings);
        if (res.stockNotice) setStockNotice(res.stockNotice);
        if (res.seasonalTheme) setSeasonalTheme(res.seasonalTheme);
        if (Array.isArray(res.homepageSections) && res.homepageSections.length > 0) {
          setHomepageSections(res.homepageSections);
        }
        setEnabledPaymentIds(res.enabledPaymentIds);
        setCardToCardInfo(res.cardToCardInfo);
        setGatewayConfigs(res.gatewayConfigs);
        setCart([]);
        setSelectedColors({});
        setToastMessage('کل اطلاعات فروشگاه در سرور بازیابی شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleResetDemoProducts = () => {
    void adminApi
      .resetProducts()
      .then((res) => {
        setProducts(res.products);
        setSelectedColors({});
        setCart([]);
        setToastMessage('فهرست محصولات روی سرور به حالت اولیه بازگردانده شد.');
      })
      .catch((err) => showErrorToast(err));
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setCustomSubcategory(null);
    setSearchQuery('');
    setActiveBrand('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setInStockOnly(false);
    setSortBy('newest');
    setShowCatalogBrowse(false);
  };

  const handleBrowseProducts = () => {
    setShowCatalogBrowse(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isCatalogView =
    showCatalogBrowse ||
    searchQuery.trim() !== '' ||
    activeCategory !== 'all' ||
    customSubcategory !== null ||
    activeBrand !== 'all' ||
    minPriceInput.trim() !== '' ||
    maxPriceInput.trim() !== '' ||
    inStockOnly;

  if (route.name === 'admin') {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <AdminPanel
          isOpen
          onClose={() => navigate({ name: 'home' })}
          products={products}
          categories={categories}
          orders={adminOrders}
          users={adminUsers}
          partnerSettings={partnerSettings}
          isSuperAdmin={isSuperAdmin}
          onUsersUpdated={(nextUsers) => {
            setAdminUsers(nextUsers);
            if (currentUser) {
              const updatedSelf = nextUsers.find((u) => u.id === currentUser.id);
              if (updatedSelf) {
                const {
                  ordersCount: _oc,
                  totalSpent: _ts,
                  ...pub
                } = updatedSelf;
                setCurrentUser(pub);
              }
            }
          }}
          onPartnerSettingsUpdated={(next) => setPartnerSettings(next)}
          isAuthenticated={isAdminAuthenticated}
          onAuthenticated={refreshAdminState}
          onLogout={() => {
            setIsAdminAuthenticated(false);
            setIsSuperAdmin(false);
            setAdminOrders([]);
            setAdminReviews([]);
            setStockAlerts([]);
            setDiscountCodes([]);
            setAdminUsers([]);
          }}
          onSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
          onReviewOrderPayment={handleReviewOrderPayment}
          onResetDemoProducts={handleResetDemoProducts}
          onAddSubcategory={handleAddSubcategory}
          onRemoveSubcategory={handleRemoveSubcategory}
          onResetMenu={handleResetMenu}
          enabledPaymentIds={enabledPaymentIds}
          onTogglePaymentMethod={(id) => {
            const target = PAYMENT_METHODS.find((m) => m.id === id);
            const wasEnabled = enabledPaymentIds.includes(id);
            if (wasEnabled && enabledPaymentIds.length <= 1) {
              setToastMessage('حداقل یک روش پرداخت باید فعال بماند.');
              return;
            }
            const nextIds = wasEnabled
              ? enabledPaymentIds.filter((item) => item !== id)
              : [...enabledPaymentIds, id];
            void adminApi
              .savePaymentMethods(nextIds)
              .then((res) => {
                setEnabledPaymentIds(res.enabledPaymentIds);
                if (target) {
                  setToastMessage(
                    wasEnabled
                      ? `«${target.title}» غیرفعال شد.`
                      : `«${target.title}» فعال شد.`
                  );
                }
              })
              .catch((err) => showErrorToast(err));
          }}
          cardToCardInfo={cardToCardInfo}
          onUpdateCardToCardInfo={(next) => {
            void adminApi
              .saveCardInfo(next)
              .then((res) => {
                setCardToCardInfo(res.cardToCardInfo);
                setToastMessage('اطلاعات حساب کارت‌به‌کارت روی سرور ذخیره شد.');
              })
              .catch((err) => showErrorToast(err));
          }}
          gatewayConfigs={gatewayConfigs}
          onUpdateGatewayConfig={(id, nextConfig: GatewayConfig) => {
            void adminApi
              .saveGatewayConfig(id, nextConfig)
              .then((res) => {
                setGatewayConfigs(res.gatewayConfigs);
                const target = PAYMENT_METHODS.find((m) => m.id === id);
                setToastMessage(
                  target
                    ? `تنظیمات «${target.title}» روی سرور ذخیره شد.`
                    : 'تنظیمات درگاه ذخیره شد.'
                );
              })
              .catch((err) => showErrorToast(err));
          }}
          footerSettings={footerSettings}
          onUpdateFooterSettings={(next) => {
            void adminApi
              .saveFooter(next)
              .then((res) => {
                setFooterSettings(res.footerSettings);
                setToastMessage('تنظیمات فوتر و تماس روی سرور ذخیره شد.');
              })
              .catch((err) => showErrorToast(err));
          }}
          onResetFooterSettings={() => {
            void adminApi
              .saveFooter(DEFAULT_FOOTER_SETTINGS)
              .then((res) => {
                setFooterSettings(res.footerSettings);
                setToastMessage('تنظیمات فوتر به حالت پیش‌فرض بازگردانده شد.');
              })
              .catch((err) => showErrorToast(err));
          }}
          stockNotice={stockNotice}
          onSaveStockNotice={async (next) => {
            const res = await adminApi.saveStockNotice(next);
            setStockNotice(res.stockNotice);
            setToastMessage('اطلاعیه استعلام موجودی ذخیره شد.');
          }}
          seasonalTheme={seasonalTheme}
          onSaveSeasonalTheme={async (next) => {
            const res = await adminApi.saveSeasonalTheme(next);
            setSeasonalTheme(res.seasonalTheme);
            setToastMessage('تنظیمات تم چهارفصل روی سرور ذخیره شد.');
          }}
          homepageSections={homepageSections}
          onSaveHomepageSections={async (next) => {
            const res = await adminApi.saveHomepageSections(next);
            setHomepageSections(res.homepageSections);
            setToastMessage('تنظیمات بخش‌های صفحه اصلی ذخیره شد.');
          }}
          reviews={adminReviews}
          stockAlerts={stockAlerts}
          onUpdateReviewStatus={handleUpdateReviewStatus}
          onDeleteReview={handleDeleteReview}
          onDeleteStockAlert={handleDeleteStockAlert}
          discountCodes={discountCodes}
          onSaveDiscountCode={handleSaveDiscountCode}
          onToggleDiscountCode={handleToggleDiscountCode}
          onDeleteDiscountCode={handleDeleteDiscountCode}
          shippingSettings={shippingSettings}
          onSaveShippingSettings={(next) => {
            void adminApi
              .saveShipping(next)
              .then((res) => {
                setShippingSettings(res.shippingSettings);
                setToastMessage('تنظیمات روش‌های ارسال روی سرور ذخیره شد.');
              })
              .catch((err) => showErrorToast(err));
          }}
          onUpdateOrderPostalTracking={handleUpdateOrderPostalTracking}
          heroBanner={heroBanner}
          onSaveHeroBanner={(next) => {
            void adminApi
              .saveHeroBanner(next)
              .then((res) => {
                setHeroBanner(res.heroBanner);
                setToastMessage('بنر اصلی صفحه اول روی سرور به‌روزرسانی شد.');
              })
              .catch((err) => showErrorToast(err));
          }}
          onBulkUpdatePrices={handleBulkUpdatePrices}
          onExportBackup={handleExportBackup}
          onRestoreBackup={handleRestoreBackup}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="admin-toast-corner fixed bottom-5 left-5 z-[95] px-4 py-3 rounded-xl bg-[#1E293B]/95 backdrop-blur-md border border-white/[0.12] text-white text-xs sm:text-sm font-medium shadow-2xl shadow-black/40 flex items-center gap-2.5 max-w-[92vw]"
          >
            <CheckCircle2
              className="w-4 h-4 text-[#10B981] shrink-0"
              strokeWidth={2.1}
            />
            <span className="leading-snug">{toastMessage}</span>
          </div>
        )}
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (route.name !== 'home' && val.trim() !== '') {
            navigate({ name: 'home' }, { scrollTop: false });
          }
        }}
        cartCount={totalCartCount}
        ordersCount={customerVisibleOrders.length}
        currentUser={currentUser}
        categories={categories}
        activeCategory={activeCategory}
        activeSubcategory={activeSubcategoryDisplay}
        activeBrand={selectedProductBrand}
        onSelectCategory={handleSelectCategory}
        onSelectSubcategory={handleSelectSubcategory}
        onSelectCaseBrand={handleSelectCaseBrand}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrders={() => navigate({ name: 'orders' })}
        onOpenAccount={() =>
          navigate(currentUser ? { name: 'account' } : { name: 'auth' })
        }
        onResetHome={() => {
          handleResetFilters();
          navigate({ name: 'home' });
        }}
        onOpenGuide={() => navigate({ name: 'guide', guideId: 'faq' })}
        onOpenBestSellers={() => {
          handleResetFilters();
          if (route.name !== 'home') {
            navigate({ name: 'home' }, { scrollTop: false });
          }
          window.setTimeout(() => {
            document
              .getElementById('bestsellers-section')
              ?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }}
        season={activeSeason}
        enableEffects={seasonalTheme.enableEffects}
      />

      <main className="flex-1">
        <div
          key={
            route.name === 'product'
              ? `product-${route.productId}`
              : route.name === 'guide'
              ? `guide-${route.guideId}`
              : route.name === 'home' && isCatalogView
              ? 'catalog'
              : route.name
          }
          className="animate-page-enter"
        >
        {route.name === 'product' &&
          (!hasLoadedStore && !activeProduct ? (
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
              <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-blue-600 animate-spin" />
              <p className="text-sm font-medium">
                {storeLoadFailed
                  ? 'ارتباط با سرور برقرار نشد؛ لطفاً کمی صبر کنید یا دوباره تلاش کنید.'
                  : 'در حال بارگذاری اطلاعات محصول...'}
              </p>
              {storeLoadFailed && (
                <button
                  type="button"
                  onClick={() => void refreshPublicStore()}
                  className="mt-1 h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  تلاش مجدد
                </button>
              )}
            </div>
          ) : (
            <ProductPage
              product={activeProduct}
              allProducts={products}
              initialColor={activeProduct ? getActiveColor(activeProduct) : null}
              preferredBrand={selectedProductBrand}
              enabledPaymentIds={enabledPaymentIds}
              isWishlisted={
                activeProduct ? wishlistIds.includes(activeProduct.id) : false
              }
              wishlistIds={wishlistIds}
              approvedReviews={
                activeProduct
                  ? approvedReviews.filter(
                      (r) => r.productId === activeProduct.id
                    )
                  : []
              }
              currentUser={currentUser}
              onToggleWishlist={handleToggleWishlist}
              onSubmitReview={handleSubmitReview}
              onSubmitStockAlert={handleSubmitStockAlert}
              onBackHome={() => navigate({ name: 'home' })}
              onSelectCategory={handleSelectCategory}
              onOpenProduct={(target) =>
                navigate({ name: 'product', productId: getProductRouteId(target) })
              }
              onAddToCart={handleAddToCart}
              onOpenCart={() => setIsCartOpen(true)}
              getActiveColor={getActiveColor}
              onSelectCardColor={(productId, color) =>
                setSelectedColors((prev) => ({
                  ...prev,
                  [productId]: color,
                }))
              }
            />
          ))}

        {route.name === 'orders' && (
          <OrdersPage
            orders={customerVisibleOrders}
            onTrackOrder={handleTrackOrder}
            onResubmitReceipt={handleResubmitOrderReceipt}
            onBackHome={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'guide' && (
          <GuidePage
            guideId={route.guideId}
            onSelectGuide={(guideId) => navigate({ name: 'guide', guideId })}
            onBackHome={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'auth' && (
          <AuthPage
            notice={
              authRedirect === 'checkout'
                ? 'برای تکمیل خرید و ثبت سفارش، لطفاً ابتدا وارد حساب کاربری شوید یا ثبت‌نام کنید. سبد خرید شما کاملاً محفوظ است.'
                : null
            }
            onRegisterSuccess={(newUser) => handleAuthCompleted(newUser, true)}
            onLoginSuccess={(user) => handleAuthCompleted(user, false)}
            onBackHome={() => {
              setAuthRedirect(null);
              navigate({ name: 'home' });
            }}
          />
        )}

        {route.name === 'account' &&
          (authLoading ? (
            <div className="max-w-md mx-auto px-4 py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
              <div className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-blue-600 animate-spin" />
              <p className="text-sm font-medium">در حال بررسی وضعیت حساب کاربری...</p>
            </div>
          ) : currentUser ? (
            <AccountPage
              user={currentUser}
              ordersCount={customerVisibleOrders.length}
              latestOrder={customerVisibleOrders[0] ?? null}
              wishlistedProducts={wishlistedProducts}
              onToggleWishlist={handleToggleWishlist}
              onOpenProduct={(target) =>
                navigate({
                  name: 'product',
                  productId: getProductRouteId(target),
                })
              }
              onUpdateProfile={async (payload) => {
                const res = await authApi.updateProfile(payload);
                setCurrentUser(res.user);
                setToastMessage('اطلاعات حساب کاربری روی سرور ذخیره شد.');
              }}
              onChangePassword={async (newPassword) => {
                await authApi.changePassword(newPassword);
                setToastMessage('رمز عبور حساب کاربری تغییر کرد.');
              }}
              onSubmitPartnerRequest={async (payload) => {
                const res = await authApi.submitPartnerRequest(payload);
                setCurrentUser(res.user);
                setToastMessage('درخواست حساب همکاری با موفقیت ثبت شد.');
              }}
              onOpenAdmin={
                currentUser.role === 'admin'
                  ? () => navigate({ name: 'admin' })
                  : undefined
              }
              onLogout={() => {
                void authApi.logout();
                setCurrentUser(null);
                setUserOrders([]);
                setIsAdminAuthenticated(false);
                setIsSuperAdmin(false);
                setToastMessage('از حساب کاربری خارج شدید.');
                navigate({ name: 'home' });
              }}
              onOpenOrders={() => navigate({ name: 'orders' })}
              onBackHome={() => navigate({ name: 'home' })}
            />
          ) : (
            <AuthPage
              onRegisterSuccess={(newUser) => {
                setCurrentUser(newUser);
                void hydrateUserOrders();
                setToastMessage(`خوش آمدید، ${newUser.fullName}!`);
                navigate({ name: 'account' });
              }}
              onLoginSuccess={(user) => {
                setCurrentUser(user);
                void hydrateUserOrders();
                setToastMessage(`سلام ${user.fullName}، با موفقیت وارد شدید.`);
                navigate({ name: 'account' });
              }}
              onBackHome={() => navigate({ name: 'home' })}
            />
          ))}

        {route.name === 'home' && !isCatalogView && (
          <div className="bg-white">
            {hasLoadedStore && <StockNotice settings={stockNotice} />}
            <QuickHighlightsBar
              footerSettings={footerSettings}
              onScrollToContact={() => {
                document
                  .getElementById('footer-contact')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <HeroBanner
              settings={heroBanner}
              season={activeSeason}
              enableEffects={seasonalTheme.enableEffects}
              onBrowseProducts={handleBrowseProducts}
            />

            {!hasLoadedStore && products.length === 0 ? (
              <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="flex justify-center mb-6">
                  <div className="h-6 w-32 rounded-md bg-slate-100 animate-pulse" />
                </div>
                {storeLoadFailed ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 py-10 px-4 text-center space-y-3">
                    <p className="text-sm text-slate-600 font-medium">
                      دریافت لیست محصولات با خطا مواجه شد.
                    </p>
                    <button
                      type="button"
                      onClick={() => void refreshPublicStore()}
                      className="h-9 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      تلاش مجدد
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-100 bg-white overflow-hidden animate-pulse"
                      >
                        <div className="aspect-square bg-slate-100" />
                        <div className="p-3 space-y-2">
                          <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                          <div className="h-3.5 bg-slate-100 rounded w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {homepageSections
                  .filter((section) => section.enabled)
                  .map((section) => {
                    const items = resolveHomepageSectionProducts(
                      section,
                      products
                    );
                    if (section.id === 'new_arrivals') {
                      return (
                        <NewArrivalsSection
                          key={section.id}
                          title={section.title}
                          products={products}
                          customProducts={items}
                          wishlistIds={wishlistIds}
                          currentUser={currentUser}
                          onToggleWishlist={handleToggleWishlist}
                          onOpenProduct={(target) =>
                            navigate({
                              name: 'product',
                              productId: getProductRouteId(target),
                            })
                          }
                        />
                      );
                    }
                    if (section.id === 'most_viewed') {
                      return (
                        <MostViewedSection
                          key={section.id}
                          title={section.title}
                          products={products}
                          customProducts={items}
                          wishlistIds={wishlistIds}
                          currentUser={currentUser}
                          onToggleWishlist={handleToggleWishlist}
                          onOpenProduct={(target) =>
                            navigate({
                              name: 'product',
                              productId: getProductRouteId(target),
                            })
                          }
                        />
                      );
                    }
                    if (section.id === 'featured_gallery') {
                      return (
                        <FeaturedGalleryStrip
                          key={section.id}
                          title={section.title}
                          products={products}
                          customProducts={items}
                          approvedReviews={approvedReviews}
                          onOpenProduct={(target) =>
                            navigate({
                              name: 'product',
                              productId: getProductRouteId(target),
                            })
                          }
                        />
                      );
                    }
                    return (
                      <BestSellersCompactBand
                        key={section.id}
                        title={section.title}
                        products={products}
                        customProducts={items}
                        currentUser={currentUser}
                        onOpenProduct={(target) =>
                          navigate({
                            name: 'product',
                            productId: getProductRouteId(target),
                          })
                        }
                      />
                    );
                  })}
              </>
            )}

            <AboutFaqSection
              onOpenGuide={() => navigate({ name: 'guide', guideId: 'faq' })}
            />
          </div>
        )}

        {route.name === 'home' && isCatalogView && !hasLoadedStore && products.length === 0 && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-100 bg-white overflow-hidden animate-pulse"
                >
                  <div className="aspect-square bg-slate-100" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 bg-slate-100 rounded w-4/5" />
                    <div className="h-3.5 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {route.name === 'home' && isCatalogView && (hasLoadedStore || products.length > 0) && (
          <CatalogPageView
            products={filteredProducts}
            categories={categories}
            activeCategory={activeCategory}
            activeBrand={selectedProductBrand}
            onSelectCategory={handleSelectCategory}
            onSelectBrand={handleSelectCatalogBrand}
            sortBy={sortBy}
            onSortChange={setSortBy}
            minPriceInput={minPriceInput}
            maxPriceInput={maxPriceInput}
            onMinPriceChange={setMinPriceInput}
            onMaxPriceChange={setMaxPriceInput}
            searchQuery={searchQuery}
            customSubcategory={customSubcategory}
            onClearSubcategory={() => setCustomSubcategory(null)}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
            wishlistIds={wishlistIds}
            currentUser={currentUser}
            onToggleWishlist={handleToggleWishlist}
            onOpenProduct={(target) =>
              navigate(
                {
                  name: 'product',
                  productId: getProductRouteId(target),
                },
                selectedProductBrand
                  ? { search: `?brand=${encodeURIComponent(selectedProductBrand)}` }
                  : undefined
              )
            }
            onQuickAddToCart={(product, color, model) =>
              handleAddToCart(product, color, model, 1)
            }
          />
        )}
        </div>
      </main>

      <Footer
        categories={categories}
        enabledPaymentIds={enabledPaymentIds}
        footerSettings={footerSettings}
        onSelectCategory={handleSelectCategory}
        onOpenOrders={() => navigate({ name: 'orders' })}
        onOpenGuide={(guideId: GuideModalId) =>
          navigate({ name: 'guide', guideId })
        }
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        products={products}
        enabledPaymentIds={enabledPaymentIds}
        cardToCardInfo={cardToCardInfo}
        discountCodes={[]}
        shippingSettings={shippingSettings}
        partnerSettings={partnerSettings}
        currentUser={currentUser}
        initialStep={cartInitialStep}
        onInitialStepConsumed={() => setCartInitialStep('cart')}
        onRequireAuth={handleRequireAuthForCheckout}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onSubmitOrder={handleSubmitOrder}
        onOpenOrders={() => navigate({ name: 'orders' })}
      />

      <FloatingSupportWidget footerSettings={footerSettings} />
      <OfflineIndicator />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-toast-in fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 max-w-[92vw]"
        >
          <CheckCircle2
            className="w-4 h-4 text-blue-400 shrink-0"
            strokeWidth={2}
          />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
