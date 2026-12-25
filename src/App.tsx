import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, SearchX, X } from 'lucide-react';
import { AccountPage } from './components/AccountPage';
import { AdminPanel } from './components/admin/AdminPanel';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { CategoryBar } from './components/CategoryBar';
import { Footer } from './components/Footer';
import { GuidePage } from './components/GuidePage';
import { Header } from './components/Header';
import { HeroBanner } from './components/HeroBanner';
import { OrdersPage } from './components/OrdersPage';
import { ProductCard } from './components/ProductCard';
import { ProductPage } from './components/ProductPage';
import { SmartFilterBar } from './components/SmartFilterBar';
import {
  calculateDiscountAmount,
  generateTrackingCode,
} from './data/discounts';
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
  Order,
  OrderItemSnapshot,
  OrderPaymentInfo,
  OrderStatus,
  PaymentMethodId,
  PhoneBrandFilter,
  Product,
  ProductColor,
  SortOption,
  UserAccount,
} from './types/store';
import { parsePriceInput } from './utils/format';
import { getRoutePath, parseRoute, type AppRoute } from './utils/router';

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

  const currentUser = useMemo(
    () =>
      currentUserId
        ? users.find((user) => user.id === currentUserId) ?? null
        : null,
    [users, currentUserId]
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
    return products.find((p) => p.id === route.productId) ?? null;
  }, [route, products]);

  // Dynamic Page Title
  useEffect(() => {
    if (route.name === 'admin') {
      document.title = 'پنل مدیریت | کیس لاین';
    } else if (route.name === 'orders') {
      document.title = 'سفارش‌های من | کیس لاین';
    } else if (route.name === 'auth') {
      document.title = 'ورود و ثبت‌نام | کیس لاین';
    } else if (route.name === 'account') {
      document.title = 'حساب کاربری | کیس لاین';
    } else if (route.name === 'guide') {
      document.title = `${STORE_GUIDE_SECTIONS[route.guideId].title} | کیس لاین`;
    } else if (route.name === 'product' && activeProduct) {
      document.title = `${activeProduct.name} | کیس لاین`;
    } else {
      document.title = 'کیس لاین | فروشگاه لوازم جانبی موبایل';
    }
  }, [route, activeProduct]);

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
    if (product.stock <= 0) return;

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
            quantity: Math.min(product.stock, quantity),
          },
        ];
      }
      return prev.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              quantity: Math.min(product.stock, item.quantity + quantity),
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
    const maxStock = product?.stock ?? 99;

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
    paymentInfo: OrderPaymentInfo
  ): Order | null => {
    if (cart.length === 0) return null;

    const itemSnapshots: OrderItemSnapshot[] = [];
    const qtyByProductId = new Map<string, number>();

    for (const item of cart) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) continue;
      const alreadyAllocated = qtyByProductId.get(product.id) ?? 0;
      const available = Math.max(0, product.stock - alreadyAllocated);
      const finalQty = Math.min(available, item.quantity);
      if (finalQty <= 0) continue;

      qtyByProductId.set(product.id, alreadyAllocated + finalQty);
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
    const totalAmount = Math.max(0, subtotal - discountAmount);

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
    };

    // Deduct stock persistently from LocalStorage products
    setStoredProducts((prev) =>
      prev.map((product) => {
        const deducted = qtyByProductId.get(product.id);
        if (!deducted) return product;
        return {
          ...product,
          stock: Math.max(0, product.stock - deducted),
        };
      })
    );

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

    // Keep cart synchronized with new stock caps
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== savedProduct.id) return item;
          if (savedProduct.stock <= 0) return null;
          const clampedQty = Math.min(savedProduct.stock, item.quantity);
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
    setSelectedColors((prev) => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
    setToastMessage('محصول از فروشگاه حذف شد.');
  };

  const handleUpdateOrderStatus = (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId ? { ...order, status: nextStatus } : order
      )
    );
    setToastMessage(`وضعیت سفارش به «${nextStatus}» تغییر کرد.`);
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
            onBackHome={() => navigate({ name: 'home' })}
            onSelectCategory={handleSelectCategory}
            onOpenProduct={(target) =>
              navigate({ name: 'product', productId: target.id })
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
            <HeroBanner onBrowseProducts={handleBrowseProducts} />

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
                      onSelectColor={(color) =>
                        setSelectedColors((prev) => ({
                          ...prev,
                          [product.id]: color,
                        }))
                      }
                      onOpenQuickView={(target) =>
                        navigate({ name: 'product', productId: target.id })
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
        currentUser={currentUser}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCart([])}
        onSubmitOrder={handleSubmitOrder}
        onOpenOrders={() => navigate({ name: 'orders' })}
      />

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
