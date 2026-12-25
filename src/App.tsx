import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, SearchX, X } from 'lucide-react';
import { AccountPage } from './components/AccountPage';
import { AdminPanel } from './components/admin/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { CategoryBar } from './components/CategoryBar';
import { Footer } from './components/Footer';
import { FloatingSupportWidget } from './components/FloatingSupportWidget';
import { GuidePage } from './components/GuidePage';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrdersPage } from './components/OrdersPage';
import { ProductCard } from './components/ProductCard';
import { ProductPage } from './components/ProductPage';
import { SmartFilterBar } from './components/SmartFilterBar';
import {
  calculateDiscountAmount,
  DISCOUNT_CODES,
  generateTrackingCode,
} from './data/discounts';
import {
  DEFAULT_HERO_BANNER,
  DEFAULT_SHIPPING_SETTINGS,
} from './data/shipping';
import {
  DEFAULT_FOOTER_SETTINGS,
  STORE_GUIDE_SECTIONS,
  type GuideModalId,
} from './data/footerInfo';
import {
  INITIAL_PRODUCTS,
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
  Order,
  OrderItemSnapshot,
  OrderPaymentInfo,
  OrderShippingInfo,
  OrderStatus,
  PaymentMethodId,
  PhoneBrandFilter,
  Product,
  ProductColor,
  ProductReview,
  ReviewStatus,
  ShippingSettings,
  SortOption,
  StockAlert,
  StoreBackupPayload,
  UserAccount,
} from './types/store';
import { parsePriceInput } from './utils/format';
import { getEffectiveStock, getVariantStockKey } from './utils/productHelpers';
import { getRoutePath, parseRoute, type AppRoute } from './utils/router';
import {
  applyPageSeo,
  buildProductJsonLd,
  buildStoreJsonLd,
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  getProductRouteId,
  normalizeSlug,
} from './utils/seo';

const PRODUCTS_STORAGE_KEY = 'caseline_products_v1';
const CART_STORAGE_KEY = 'caseline_cart_v1';
const ORDERS_STORAGE_KEY = 'caseline_orders_v1';
const ADMIN_PASS_STORAGE_KEY = 'caseline_admin_password_v1';
const CATEGORIES_STORAGE_KEY = 'caseline_categories_v1';
const PAYMENT_METHODS_STORAGE_KEY = 'caseline_payment_methods_v2';
const CARD_INFO_STORAGE_KEY = 'caseline_card_info_v1';
const GATEWAY_CONFIGS_STORAGE_KEY = 'caseline_gateway_configs_v1';
const FOOTER_SETTINGS_STORAGE_KEY = 'caseline_footer_settings_v1';
const USERS_STORAGE_KEY = 'caseline_users_v1';
const CURRENT_USER_STORAGE_KEY = 'caseline_current_user_id_v1';
const REVIEWS_STORAGE_KEY = 'caseline_reviews_v1';
const STOCK_ALERTS_STORAGE_KEY = 'caseline_stock_alerts_v1';
const WISHLIST_STORAGE_KEY = 'caseline_wishlist_v1';
const DISCOUNT_CODES_STORAGE_KEY = 'caseline_discount_codes_v1';
const SHIPPING_SETTINGS_STORAGE_KEY = 'caseline_shipping_settings_v1';
const HERO_BANNER_STORAGE_KEY = 'caseline_hero_banner_v1';

const STANDARD_BRAND_SET = new Set<string>([
  'آیفون',
  'سامسونگ',
  'شیائومی',
  'عمومی',
]);

function isValidProductsArray(value: unknown): value is Product[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.price === 'number' &&
        Array.isArray(item.colors) &&
        Array.isArray(item.compatibleModels)
    )
  );
}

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
        typeof item.quantity === 'number' &&
        item.quantity > 0
    )
  );
}

function isValidOrdersArray(value: unknown): value is Order[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.trackingCode === 'string' &&
        typeof item.totalAmount === 'number' &&
        Array.isArray(item.items)
    )
  );
}

function isValidCategoriesArray(value: unknown): value is CategoryDefinition[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.label === 'string'
    )
  );
}

function isValidPassword(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 4;
}

const VALID_PAYMENT_ID_SET = new Set<string>(PAYMENT_METHODS.map((m) => m.id));

function isValidPaymentIds(value: unknown): value is PaymentMethodId[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((id) => typeof id === 'string' && VALID_PAYMENT_ID_SET.has(id))
  );
}

function isValidCardInfo(value: unknown): value is CardToCardSettings {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof (value as CardToCardSettings).bankName === 'string' &&
      typeof (value as CardToCardSettings).cardNumber === 'string' &&
      typeof (value as CardToCardSettings).cardHolder === 'string'
  );
}

function isValidGatewayConfigs(value: unknown): value is GatewayConfigsMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  return Object.entries(value as Record<string, unknown>).every(([key, cfg]) => {
    if (!VALID_PAYMENT_ID_SET.has(key)) return false;
    if (!cfg || typeof cfg !== 'object') return false;
    const entry = cfg as GatewayConfig;
    return (
      typeof entry.merchantId === 'string' &&
      (entry.mode === 'sandbox' || entry.mode === 'live') &&
      typeof entry.note === 'string'
    );
  });
}

function isValidFooterSettings(value: unknown): value is FooterSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const s = value as FooterSettings;
  return (
    typeof s.tagline === 'string' &&
    typeof s.phone === 'string' &&
    typeof s.email === 'string' &&
    typeof s.workingHours === 'string' &&
    typeof s.address === 'string' &&
    typeof s.instagramUrl === 'string' &&
    typeof s.telegramUrl === 'string' &&
    typeof s.whatsappUrl === 'string' &&
    typeof s.enamadUrl === 'string' &&
    typeof s.enamadLabel === 'string' &&
    typeof s.copyrightText === 'string'
  );
}

function isValidUsersArray(value: unknown): value is UserAccount[] {
  return (
    Array.isArray(value) &&
    value.every(
      (u) =>
        u &&
        typeof u === 'object' &&
        typeof u.id === 'string' &&
        typeof u.fullName === 'string' &&
        typeof u.mobile === 'string' &&
        typeof u.passwordHash === 'string' &&
        typeof u.passwordSalt === 'string'
    )
  );
}

function isValidUserId(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isValidReviewsArray(value: unknown): value is ProductReview[] {
  return (
    Array.isArray(value) &&
    value.every(
      (r) =>
        r &&
        typeof r === 'object' &&
        typeof r.id === 'string' &&
        typeof r.productId === 'string' &&
        typeof r.authorName === 'string' &&
        typeof r.rating === 'number' &&
        typeof r.comment === 'string' &&
        (r.status === 'pending' ||
          r.status === 'approved' ||
          r.status === 'rejected')
    )
  );
}

function isValidStockAlertsArray(value: unknown): value is StockAlert[] {
  return (
    Array.isArray(value) &&
    value.every(
      (a) =>
        a &&
        typeof a === 'object' &&
        typeof a.id === 'string' &&
        typeof a.productId === 'string' &&
        typeof a.mobile === 'string'
    )
  );
}

function isValidWishlistArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === 'string');
}

function isValidDiscountCodesArray(value: unknown): value is DiscountRule[] {
  return (
    Array.isArray(value) &&
    value.every(
      (rule) =>
        rule &&
        typeof rule === 'object' &&
        typeof rule.code === 'string' &&
        (rule.type === 'percent' || rule.type === 'fixed') &&
        typeof rule.value === 'number'
    )
  );
}

function isValidShippingSettings(value: unknown): value is ShippingSettings {
  if (!value || typeof value !== 'object') return false;
  const s = value as ShippingSettings;
  return (
    typeof s.freeShippingThreshold === 'number' &&
    Array.isArray(s.methods) &&
    s.methods.length > 0 &&
    s.methods.every(
      (m) =>
        m &&
        typeof m.id === 'string' &&
        typeof m.title === 'string' &&
        typeof m.cost === 'number'
    )
  );
}

function isValidHeroBanner(value: unknown): value is HeroBannerSettings {
  if (!value || typeof value !== 'object') return false;
  const b = value as HeroBannerSettings;
  return (
    typeof b.imageUrl === 'string' &&
    typeof b.title === 'string' &&
    typeof b.subtitle === 'string' &&
    typeof b.ctaLabel === 'string'
  );
}

function matchesPhoneBrand(product: Product, brand: PhoneBrandFilter): boolean {
  if (brand === 'all') return true;
  return product.compatibleModels.some((model) => model.includes(brand));
}

export default function App() {
  const [storedProducts, setStoredProducts] = useLocalStorageState<Product[]>(
    PRODUCTS_STORAGE_KEY,
    INITIAL_PRODUCTS,
    isValidProductsArray
  );

  const [categories, setCategories] = useLocalStorageState<
    CategoryDefinition[]
  >(CATEGORIES_STORAGE_KEY, STORE_CATEGORIES, isValidCategoriesArray);

  // Enrich Phase 1 LocalStorage records safely so specs/fullDescription/createdAt are always available
  const products = useMemo(() => {
    const initialById = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
    return storedProducts.map((product) => {
      const seed = initialById.get(product.id);
      if (!seed) return product;
      return {
        ...product,
        fullDescription: product.fullDescription || seed.fullDescription,
        specs:
          product.specs && product.specs.length > 0
            ? product.specs
            : seed.specs,
        createdAt: product.createdAt ?? seed.createdAt,
      };
    });
  }, [storedProducts]);

  const [cart, setCart] = useLocalStorageState<CartItem[]>(
    CART_STORAGE_KEY,
    [],
    isValidCartArray
  );

  const [orders, setOrders] = useLocalStorageState<Order[]>(
    ORDERS_STORAGE_KEY,
    [],
    isValidOrdersArray
  );

  const [adminPassword, setAdminPassword] = useLocalStorageState<string>(
    ADMIN_PASS_STORAGE_KEY,
    '1234',
    isValidPassword
  );

  const [enabledPaymentIds, setEnabledPaymentIds] = useLocalStorageState<
    PaymentMethodId[]
  >(
    PAYMENT_METHODS_STORAGE_KEY,
    DEFAULT_ENABLED_PAYMENT_IDS,
    isValidPaymentIds
  );

  const [cardToCardInfo, setCardToCardInfo] =
    useLocalStorageState<CardToCardSettings>(
      CARD_INFO_STORAGE_KEY,
      DEFAULT_CARD_TO_CARD_INFO,
      isValidCardInfo
    );

  const [gatewayConfigs, setGatewayConfigs] =
    useLocalStorageState<GatewayConfigsMap>(
      GATEWAY_CONFIGS_STORAGE_KEY,
      DEFAULT_GATEWAY_CONFIGS,
      isValidGatewayConfigs
    );

  const [footerSettings, setFooterSettings] =
    useLocalStorageState<FooterSettings>(
      FOOTER_SETTINGS_STORAGE_KEY,
      DEFAULT_FOOTER_SETTINGS,
      isValidFooterSettings
    );

  const [users, setUsers] = useLocalStorageState<UserAccount[]>(
    USERS_STORAGE_KEY,
    [],
    isValidUsersArray
  );

  const [currentUserId, setCurrentUserId] = useLocalStorageState<string | null>(
    CURRENT_USER_STORAGE_KEY,
    null,
    isValidUserId
  );

  const [reviews, setReviews] = useLocalStorageState<ProductReview[]>(
    REVIEWS_STORAGE_KEY,
    [],
    isValidReviewsArray
  );

  const [stockAlerts, setStockAlerts] = useLocalStorageState<StockAlert[]>(
    STOCK_ALERTS_STORAGE_KEY,
    [],
    isValidStockAlertsArray
  );

  const [wishlistIds, setWishlistIds] = useLocalStorageState<string[]>(
    WISHLIST_STORAGE_KEY,
    [],
    isValidWishlistArray
  );

  const [discountCodes, setDiscountCodes] = useLocalStorageState<
    DiscountRule[]
  >(DISCOUNT_CODES_STORAGE_KEY, DISCOUNT_CODES, isValidDiscountCodesArray);

  const [shippingSettings, setShippingSettings] =
    useLocalStorageState<ShippingSettings>(
      SHIPPING_SETTINGS_STORAGE_KEY,
      DEFAULT_SHIPPING_SETTINGS,
      isValidShippingSettings
    );

  const [heroBanner, setHeroBanner] = useLocalStorageState<HeroBannerSettings>(
    HERO_BANNER_STORAGE_KEY,
    DEFAULT_HERO_BANNER,
    isValidHeroBanner
  );

  const currentUser = useMemo(
    () =>
      currentUserId
        ? users.find((user) => user.id === currentUserId) ?? null
        : null,
    [users, currentUserId]
  );

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  // Unified URL-backed Route State
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return { name: 'home' };
    return parseRoute(window.location.pathname, window.location.hash);
  });

  const navigate = (nextRoute: AppRoute, options?: { scrollTop?: boolean }) => {
    const nextPath = getRoutePath(nextRoute);
    if (typeof window !== 'undefined') {
      const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentPath !== nextPath || window.location.hash) {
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
      setRoute(parseRoute(window.location.pathname, window.location.hash));
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Storefront Filter States
  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [customSubcategory, setCustomSubcategory] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeBrand, setActiveBrand] = useState<PhoneBrandFilter>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  const [selectedColors, setSelectedColors] = useState<
    Record<string, ProductColor>
  >({});

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
      typeof window !== 'undefined' ? window.location.origin : 'https://caseline.ir';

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
      const productApprovedReviews = reviews.filter(
        (r) => r.productId === activeProduct.id && r.status === 'approved'
      );
      applyPageSeo({
        title: activeProduct.metaTitle?.trim() || `${activeProduct.name} | کیس لاین`,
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
      const subSuffix = customSubcategory ? ` — ${customSubcategory}` : '';
      applyPageSeo({
        title: `خرید ${catLabel}${subSuffix} | کیس لاین`,
        description: `مشاهده و خرید آنلاین انواع ${catLabel}${subSuffix} با قیمت شفاف و ارسال سریع در فروشگاه کیس لاین.`,
        canonicalPath: '/',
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
  }, [route, activeProduct, activeCategory, customSubcategory, categories, reviews]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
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

  // Guard against stale color selections if admin modifies a product's palette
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
    if (route.name !== 'home') {
      navigate({ name: 'home' }, { scrollTop: false });
      window.setTimeout(() => {
        document
          .getElementById('products-section')
          ?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  };

  const handleSelectSubcategory = (
    categoryId: CategoryId,
    subcategory: string
  ) => {
    setActiveCategory(categoryId);
    if (STANDARD_BRAND_SET.has(subcategory)) {
      setActiveBrand(subcategory as PhoneBrandFilter);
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

  // Admin Menu & Subcategory Handlers
  const handleAddSubcategory = (categoryId: CategoryId, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        const current = cat.subcategories ?? [];
        if (current.includes(clean)) return cat;
        return { ...cat, subcategories: [...current, clean] };
      })
    );
    setToastMessage(`زیرمجموعه «${clean}» به منو اضافه شد.`);
  };

  const handleRemoveSubcategory = (categoryId: CategoryId, name: string) => {
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.id !== categoryId) return cat;
        return {
          ...cat,
          subcategories: (cat.subcategories ?? []).filter(
            (sub) => sub !== name
          ),
        };
      })
    );
    if (activeCategory === categoryId && customSubcategory === name) {
      setCustomSubcategory(null);
    }
    setToastMessage(`زیرمجموعه «${name}» از منو حذف شد.`);
  };

  const handleResetMenu = () => {
    setCategories(STORE_CATEGORIES);
    setCustomSubcategory(null);
    setToastMessage('منو و زیرمجموعه‌ها به حالت پیش‌فرض بازگردانده شدند.');
  };

  const handleAddToCart = (
    product: Product,
    color: ProductColor,
    selectedModel: string,
    quantity: number
  ) => {
    const availableStock = getEffectiveStock(product, color.name, selectedModel);
    if (availableStock <= 0) {
      setToastMessage('این رنگ/مدل در حال حاضر ناموجود است.');
      return;
    }

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.colorName === color.name &&
          item.selectedModel === selectedModel
      );
      if (existingIndex === -1) {
        return [
          ...prev,
          {
            productId: product.id,
            colorName: color.name,
            colorHex: color.hex,
            selectedModel,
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

    setToastMessage(
      `«${product.name}» (${color.name} · ${selectedModel}) به سبد خرید اضافه شد.`
    );
  };

  const handleUpdateCartQuantity = (
    productId: string,
    colorName: string,
    selectedModel: string,
    delta: number
  ) => {
    const product = products.find((p) => p.id === productId);
    const maxStock = product
      ? getEffectiveStock(product, colorName, selectedModel)
      : 99;

    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.productId === productId &&
            item.colorName === colorName &&
            item.selectedModel === selectedModel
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
    selectedModel: string
  ) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.productId === productId &&
            item.colorName === colorName &&
            item.selectedModel === selectedModel
          )
      )
    );
  };

  const handleSubmitOrder = (
    customer: CustomerInfo,
    discountRule: DiscountRule | null,
    paymentInfo: OrderPaymentInfo,
    shippingInfo: OrderShippingInfo
  ): Order | null => {
    if (cart.length === 0) return null;

    const itemSnapshots: OrderItemSnapshot[] = [];
    const fallbackQtyByProductId = new Map<string, number>();
    const variantDeductions = new Map<string, Map<string, number>>();

    for (const item of cart) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) continue;

      const vKey = getVariantStockKey(item.colorName, item.selectedModel);
      const hasVariantOverride = Boolean(
        product.variantStocks &&
          Object.prototype.hasOwnProperty.call(product.variantStocks, vKey) &&
          typeof product.variantStocks[vKey] === 'number'
      );

      let finalQty = 0;
      if (hasVariantOverride) {
        const productVarMap =
          variantDeductions.get(product.id) ?? new Map<string, number>();
        const alreadyAllocatedVar = productVarMap.get(vKey) ?? 0;
        const availableVar = Math.max(
          0,
          (product.variantStocks?.[vKey] ?? 0) - alreadyAllocatedVar
        );
        finalQty = Math.min(availableVar, item.quantity);
        if (finalQty > 0) {
          productVarMap.set(vKey, alreadyAllocatedVar + finalQty);
          variantDeductions.set(product.id, productVarMap);
        }
      } else {
        const alreadyAllocated = fallbackQtyByProductId.get(product.id) ?? 0;
        const available = Math.max(0, product.stock - alreadyAllocated);
        finalQty = Math.min(available, item.quantity);
        if (finalQty > 0) {
          fallbackQtyByProductId.set(product.id, alreadyAllocated + finalQty);
        }
      }

      if (finalQty <= 0) continue;

      itemSnapshots.push({
        productId: product.id,
        productName: product.name,
        colorName: item.colorName,
        colorHex: item.colorHex,
        selectedModel: item.selectedModel,
        unitPrice: product.price,
        quantity: finalQty,
      });
    }

    if (itemSnapshots.length === 0) {
      setToastMessage('موجودی کالاهای سبد خرید کافی نیست.');
      return null;
    }

    const subtotal = itemSnapshots.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0
    );
    const discountAmount = calculateDiscountAmount(subtotal, discountRule);
    const shippingCost = shippingInfo.isFree ? 0 : Math.max(0, shippingInfo.cost);
    const totalAmount = Math.max(0, subtotal - discountAmount) + shippingCost;

    const newOrder: Order = {
      id: `order-${Date.now()}`,
      trackingCode: generateTrackingCode(),
      createdAt: new Date().toISOString(),
      status: 'در حال بررسی',
      customer,
      items: itemSnapshots,
      subtotal,
      discountCode: discountRule ? discountRule.code : null,
      discountAmount,
      totalAmount,
      payment: paymentInfo,
      shipping: shippingInfo,
    };

    // Deduct stock persistently (both variant-level overrides and fallback total stock)
    setStoredProducts((prev) =>
      prev.map((product) => {
        const deductedFallback = fallbackQtyByProductId.get(product.id) ?? 0;
        const deductedVariants = variantDeductions.get(product.id);
        if (!deductedFallback && !deductedVariants) return product;

        const nextVariantStocks = deductedVariants
          ? { ...(product.variantStocks ?? {}) }
          : product.variantStocks;
        if (deductedVariants && nextVariantStocks) {
          for (const [vKey, qty] of deductedVariants.entries()) {
            const current = nextVariantStocks[vKey] ?? 0;
            nextVariantStocks[vKey] = Math.max(0, current - qty);
          }
        }

        return {
          ...product,
          stock: Math.max(0, product.stock - deductedFallback),
          variantStocks: nextVariantStocks,
        };
      })
    );

    // Increment discount code usage counter if a code was used
    if (discountRule) {
      setDiscountCodes((prev) =>
        prev.map((rule) =>
          rule.code.toUpperCase() === discountRule.code.toUpperCase()
            ? { ...rule, usedCount: (rule.usedCount ?? 0) + 1 }
            : rule
        )
      );
    }

    // Save new order at top of My Orders list & clear cart
    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);
    setToastMessage(`سفارش شما با کد رهگیری ${newOrder.trackingCode} ثبت شد.`);

    return newOrder;
  };

  // Admin Handlers with strict state consistency
  const handleSaveProduct = (savedProduct: Product) => {
    setStoredProducts((prev) => {
      const exists = prev.some((p) => p.id === savedProduct.id);
      if (exists) {
        return prev.map((p) => (p.id === savedProduct.id ? savedProduct : p));
      }
      return [savedProduct, ...prev];
    });

    // Keep cart synchronized with new variant/total stock caps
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
          const clampedQty = Math.min(cap, item.quantity);
          return clampedQty > 0 ? { ...item, quantity: clampedQty } : null;
        })
        .filter((item): item is CartItem => item !== null)
    );

    // Clear stale selected swatch if admin edited palette
    setSelectedColors((prev) => {
      const next = { ...prev };
      const active = next[savedProduct.id];
      if (active && !savedProduct.colors.some((c) => c.name === active.name)) {
        delete next[savedProduct.id];
      }
      return next;
    });

    setToastMessage(`محصول «${savedProduct.name}» ذخیره شد.`);
  };

  const handleDeleteProduct = (productId: string) => {
    setStoredProducts((prev) => prev.filter((p) => p.id !== productId));
    setCart((prev) => prev.filter((item) => item.productId !== productId));
    setWishlistIds((prev) => prev.filter((id) => id !== productId));
    setSelectedColors((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setToastMessage('محصول از فروشگاه حذف شد.');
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
    setReviews((prev) => [review, ...prev]);
    setToastMessage('دیدگاه شما ثبت شد و پس از تایید نمایش داده می‌شود.');
  };

  const handleUpdateReviewStatus = (reviewId: string, status: ReviewStatus) => {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, status } : r))
    );
    const label =
      status === 'approved'
        ? 'تایید'
        : status === 'rejected'
        ? 'رد'
        : 'در انتظار تایید';
    setToastMessage(`وضعیت دیدگاه به «${label}» تغییر کرد.`);
  };

  const handleDeleteReview = (reviewId: string) => {
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    setToastMessage('دیدگاه حذف شد.');
  };

  const handleSubmitStockAlert = (alert: StockAlert) => {
    setStockAlerts((prev) => {
      const duplicate = prev.some(
        (a) =>
          a.productId === alert.productId &&
          a.colorName === alert.colorName &&
          a.selectedModel === alert.selectedModel &&
          a.mobile === alert.mobile
      );
      if (duplicate) return prev;
      return [alert, ...prev];
    });
    setToastMessage('درخواست اطلاع‌رسانی موجودی ثبت شد.');
  };

  const handleDeleteStockAlert = (alertId: string) => {
    setStockAlerts((prev) => prev.filter((a) => a.id !== alertId));
    setToastMessage('درخواست اطلاع‌رسانی حذف شد.');
  };

  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus } : order
      )
    );
    setToastMessage(`وضعیت سفارش به «${nextStatus}» تغییر کرد.`);
  };

  const handleUpdateOrderPostalTracking = (
    orderId: string,
    postalCode: string
  ) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        const baseShipping: OrderShippingInfo = order.shipping ?? {
          methodId: 'pishtaz',
          methodTitle: 'پست پیشتاز',
          cost: 0,
          isFree: true,
        };
        return {
          ...order,
          shipping: {
            ...baseShipping,
            postalTrackingCode: postalCode || undefined,
          },
        };
      })
    );
    setToastMessage(
      postalCode
        ? 'کد رهگیری پستی / تیپاکس برای سفارش ثبت شد.'
        : 'کد رهگیری پستی سفارش پاک شد.'
    );
  };

  const handleSaveDiscountCode = (rule: DiscountRule, originalCode?: string) => {
    setDiscountCodes((prev) => {
      if (originalCode) {
        return prev.map((item) =>
          item.code.toUpperCase() === originalCode.toUpperCase() ? rule : item
        );
      }
      return [rule, ...prev];
    });
    setToastMessage(`کد تخفیف «${rule.code}» ذخیره شد.`);
  };

  const handleToggleDiscountCode = (code: string) => {
    setDiscountCodes((prev) =>
      prev.map((item) =>
        item.code === code
          ? { ...item, enabled: item.enabled === false ? true : false }
          : item
      )
    );
    setToastMessage(`وضعیت کد «${code}» به‌روزرسانی شد.`);
  };

  const handleDeleteDiscountCode = (code: string) => {
    setDiscountCodes((prev) => prev.filter((item) => item.code !== code));
    setToastMessage(`کد تخفیف «${code}» حذف شد.`);
  };

  const handleBulkUpdatePrices = (
    categoryId: CategoryId,
    direction: 'increase' | 'decrease',
    percent: number,
    roundToThousand: boolean,
    includeOriginalPrice: boolean
  ) => {
    const factor =
      direction === 'increase'
        ? 1 + percent / 100
        : Math.max(0.05, 1 - percent / 100);
    const applyPrice = (raw: number) => {
      let next = Math.round(raw * factor);
      if (roundToThousand) {
        next = Math.round(next / 1000) * 1000;
      }
      return Math.max(1000, next);
    };

    setStoredProducts((prev) =>
      prev.map((product) => {
        if (categoryId !== 'all' && product.category !== categoryId) {
          return product;
        }
        return {
          ...product,
          price: applyPrice(product.price),
          originalPrice:
            includeOriginalPrice &&
            typeof product.originalPrice === 'number' &&
            product.originalPrice > 0
              ? applyPrice(product.originalPrice)
              : product.originalPrice,
        };
      })
    );
    setToastMessage('تغییر گروهی قیمت‌ها با موفقیت انجام شد.');
  };

  const handleExportBackup = (): StoreBackupPayload => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    products: storedProducts,
    categories,
    orders,
    discountCodes,
    shippingSettings,
    heroBanner,
    footerSettings,
    enabledPaymentIds,
    cardToCardInfo,
    gatewayConfigs,
    reviews,
    stockAlerts,
    wishlistIds,
  });

  const handleRestoreBackup = (payload: StoreBackupPayload) => {
    if (isValidProductsArray(payload.products)) {
      setStoredProducts(payload.products);
    }
    if (isValidCategoriesArray(payload.categories)) {
      setCategories(payload.categories);
    }
    if (isValidOrdersArray(payload.orders)) {
      setOrders(payload.orders);
    }
    if (isValidDiscountCodesArray(payload.discountCodes)) {
      setDiscountCodes(payload.discountCodes);
    }
    if (isValidShippingSettings(payload.shippingSettings)) {
      setShippingSettings(payload.shippingSettings);
    }
    if (isValidHeroBanner(payload.heroBanner)) {
      setHeroBanner(payload.heroBanner);
    }
    if (isValidFooterSettings(payload.footerSettings)) {
      setFooterSettings(payload.footerSettings);
    }
    if (isValidPaymentIds(payload.enabledPaymentIds)) {
      setEnabledPaymentIds(payload.enabledPaymentIds);
    }
    if (isValidCardInfo(payload.cardToCardInfo)) {
      setCardToCardInfo(payload.cardToCardInfo);
    }
    if (isValidGatewayConfigs(payload.gatewayConfigs)) {
      setGatewayConfigs(payload.gatewayConfigs);
    }
    if (isValidReviewsArray(payload.reviews)) {
      setReviews(payload.reviews);
    }
    if (isValidStockAlertsArray(payload.stockAlerts)) {
      setStockAlerts(payload.stockAlerts);
    }
    if (isValidWishlistArray(payload.wishlistIds)) {
      setWishlistIds(payload.wishlistIds);
    }
    setCart([]);
    setSelectedColors({});
    setToastMessage('کل اطلاعات فروشگاه از فایل پشتیبان بازیابی شد.');
  };

  const handleResetDemoProducts = () => {
    setStoredProducts(INITIAL_PRODUCTS);
    setSelectedColors({});
    setCart([]);
    setToastMessage('فهرست محصولات به حالت اولیه بازگردانده شد.');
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
  };

  const handleBrowseProducts = () => {
    document
      .getElementById('products-section')
      ?.scrollIntoView({ behavior: 'smooth' });
  };

  if (route.name === 'admin') {
    return (
      <div className="min-h-screen bg-slate-100 text-slate-900">
        <AdminPanel
          isOpen
          onClose={() => navigate({ name: 'home' })}
          products={products}
          categories={categories}
          orders={orders}
          adminPassword={adminPassword}
          onChangePassword={(nextPass) => {
            setAdminPassword(nextPass);
            setToastMessage('رمز عبور پنل مدیریت به‌روزرسانی شد.');
          }}
          onSaveProduct={handleSaveProduct}
          onDeleteProduct={handleDeleteProduct}
          onUpdateOrderStatus={handleUpdateOrderStatus}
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
            setEnabledPaymentIds((prev) => {
              if (prev.includes(id)) {
                if (prev.length <= 1) return prev;
                return prev.filter((item) => item !== id);
              }
              return [...prev, id];
            });
            if (target) {
              setToastMessage(
                wasEnabled
                  ? `«${target.title}» غیرفعال شد.`
                  : `«${target.title}» فعال شد.`
              );
            }
          }}
          cardToCardInfo={cardToCardInfo}
          onUpdateCardToCardInfo={(next) => {
            setCardToCardInfo(next);
            setToastMessage('اطلاعات حساب کارت‌به‌کارت به‌روزرسانی شد.');
          }}
          gatewayConfigs={gatewayConfigs}
          onUpdateGatewayConfig={(id, nextConfig) => {
            setGatewayConfigs((prev) => ({
              ...prev,
              [id]: nextConfig,
            }));
            const target = PAYMENT_METHODS.find((m) => m.id === id);
            setToastMessage(
              target
                ? `تنظیمات «${target.title}» ذخیره شد.`
                : 'تنظیمات درگاه ذخیره شد.'
            );
          }}
          footerSettings={footerSettings}
          onUpdateFooterSettings={(next) => {
            setFooterSettings(next);
            setToastMessage('تنظیمات فوتر و اطلاعات تماس ذخیره شد.');
          }}
          onResetFooterSettings={() => {
            setFooterSettings(DEFAULT_FOOTER_SETTINGS);
            setToastMessage('تنظیمات فوتر به حالت پیش‌فرض بازگردانده شد.');
          }}
          reviews={reviews}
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
            setShippingSettings(next);
            setToastMessage('تنظیمات روش‌های ارسال ذخیره شد.');
          }}
          onUpdateOrderPostalTracking={handleUpdateOrderPostalTracking}
          heroBanner={heroBanner}
          onSaveHeroBanner={(next) => {
            setHeroBanner(next);
            setToastMessage('بنر اصلی صفحه اول به‌روزرسانی شد.');
          }}
          onBulkUpdatePrices={handleBulkUpdatePrices}
          onExportBackup={handleExportBackup}
          onRestoreBackup={handleRestoreBackup}
        />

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
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (route.name !== 'home' && val.trim() !== '') {
            navigate({ name: 'home' }, { scrollTop: false });
          }
        }}
        cartCount={totalCartCount}
        ordersCount={orders.length}
        currentUser={currentUser}
        categories={categories}
        activeCategory={activeCategory}
        activeSubcategory={activeSubcategoryDisplay}
        onSelectCategory={handleSelectCategory}
        onSelectSubcategory={handleSelectSubcategory}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenOrders={() => navigate({ name: 'orders' })}
        onOpenAccount={() =>
          navigate(currentUser ? { name: 'account' } : { name: 'auth' })
        }
        onResetHome={() => {
          handleResetFilters();
          navigate({ name: 'home' });
        }}
      />

      <main className="flex-1">
        {route.name === 'product' && (
          <ProductPage
            product={activeProduct}
            allProducts={products}
            initialColor={activeProduct ? getActiveColor(activeProduct) : null}
            enabledPaymentIds={enabledPaymentIds}
            isWishlisted={
              activeProduct ? wishlistIds.includes(activeProduct.id) : false
            }
            wishlistIds={wishlistIds}
            approvedReviews={
              activeProduct
                ? reviews.filter(
                    (r) =>
                      r.productId === activeProduct.id &&
                      r.status === 'approved'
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
        )}

        {route.name === 'orders' && (
          <OrdersPage
            orders={orders}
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
            users={users}
            onRegisterSuccess={(newUser) => {
              setUsers((prev) => [newUser, ...prev]);
              setCurrentUserId(newUser.id);
              setToastMessage(`خوش آمدید، ${newUser.fullName}!`);
              navigate({ name: 'account' });
            }}
            onLoginSuccess={(user) => {
              setCurrentUserId(user.id);
              setToastMessage(`سلام ${user.fullName}، با موفقیت وارد شدید.`);
              navigate({ name: 'account' });
            }}
            onBackHome={() => navigate({ name: 'home' })}
          />
        )}

        {route.name === 'account' &&
          (currentUser ? (
            <AccountPage
              user={currentUser}
              ordersCount={orders.length}
              latestOrder={orders[0] ?? null}
              wishlistedProducts={wishlistedProducts}
              onToggleWishlist={handleToggleWishlist}
              onOpenProduct={(target) =>
                navigate({
                  name: 'product',
                  productId: getProductRouteId(target),
                })
              }
              onUpdateProfile={(nextUser) => {
                setUsers((prev) =>
                  prev.map((u) => (u.id === nextUser.id ? nextUser : u))
                );
                setToastMessage('اطلاعات حساب کاربری به‌روزرسانی شد.');
              }}
              onLogout={() => {
                setCurrentUserId(null);
                setToastMessage('از حساب کاربری خارج شدید.');
                navigate({ name: 'home' });
              }}
              onOpenOrders={() => navigate({ name: 'orders' })}
              onBackHome={() => navigate({ name: 'home' })}
            />
          ) : (
            <AuthPage
              users={users}
              onRegisterSuccess={(newUser) => {
                setUsers((prev) => [newUser, ...prev]);
                setCurrentUserId(newUser.id);
                setToastMessage(`خوش آمدید، ${newUser.fullName}!`);
                navigate({ name: 'account' });
              }}
              onLoginSuccess={(user) => {
                setCurrentUserId(user.id);
                setToastMessage(`سلام ${user.fullName}، با موفقیت وارد شدید.`);
                navigate({ name: 'account' });
              }}
              onBackHome={() => navigate({ name: 'home' })}
            />
          ))}

        {route.name === 'home' && (
          <>
            <HeroBanner
              settings={heroBanner}
              onBrowseProducts={handleBrowseProducts}
            />

            <section
              id="products-section"
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-5 scroll-mt-20"
            >
              <CategoryBar
                categories={categories}
                activeCategory={activeCategory}
                onSelectCategory={handleSelectCategory}
                resultCount={filteredProducts.length}
              />

              <SmartFilterBar
                brandOptions={PHONE_BRAND_FILTERS}
                sortOptions={SORT_OPTIONS}
                activeBrand={activeBrand}
                onBrandChange={(brand) => {
                  setActiveBrand(brand);
                  setCustomSubcategory(null);
                }}
                minPriceInput={minPriceInput}
                maxPriceInput={maxPriceInput}
                onMinPriceChange={setMinPriceInput}
                onMaxPriceChange={setMaxPriceInput}
                inStockOnly={inStockOnly}
                onInStockChange={setInStockOnly}
                sortBy={sortBy}
                onSortChange={setSortBy}
                hasActiveFilters={hasActiveFilters}
                activeFilterCount={activeSmartFilterCount}
                onResetFilters={handleResetFilters}
              />

              {customSubcategory && (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
                  <span>زیرمجموعه انتخاب‌شده:</span>
                  <span className="font-semibold text-blue-700 inline-flex items-center gap-1.5 bg-blue-50 px-2.5 py-1 rounded-md">
                    {customSubcategory}
                    <button
                      type="button"
                      onClick={() => setCustomSubcategory(null)}
                      aria-label="حذف فیلتر زیرمجموعه"
                      className="hover:text-blue-900 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                </div>
              )}

              {filteredProducts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 py-16 px-6 text-center flex flex-col items-center gap-3 mt-4">
                  <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <SearchX className="w-6 h-6" strokeWidth={1.6} />
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    محصولی با این فیلترها پیدا نشد
                  </h2>
                  <p className="text-sm text-slate-500 max-w-sm">
                    محدوده قیمت، مدل گوشی یا عبارت جستجو را تغییر دهید یا همه فیلترها را پاک کنید.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-2 h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    پاک کردن فیلترها
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 sm:gap-6 pt-3">
                  {filteredProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      selectedColor={getActiveColor(product)}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={handleToggleWishlist}
                      onSelectColor={(color) =>
                        setSelectedColors((prev) => ({
                          ...prev,
                          [product.id]: color,
                        }))
                      }
                      onOpenQuickView={(target) =>
                        navigate({
                          name: 'product',
                          productId: getProductRouteId(target),
                        })
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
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
        discountCodes={discountCodes}
        shippingSettings={shippingSettings}
        currentUser={currentUser}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onSubmitOrder={handleSubmitOrder}
        onOpenOrders={() => navigate({ name: 'orders' })}
      />

      <FloatingSupportWidget footerSettings={footerSettings} />
      <OfflineIndicator />

      {/* Feedback Toast */}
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
