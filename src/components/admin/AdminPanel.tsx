import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderTree,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { formatOrderDateFa } from '../../data/discounts';
import { PAYMENT_METHODS } from '../../data/paymentMethods';
import type {
  CardToCardSettings,
  CategoryDefinition,
  CategoryId,
  DiscountRule,
  FooterSettings,
  GatewayConfig,
  GatewayConfigsMap,
  HeroBannerSettings,
  HomepageSectionConfig,
  Order,
  OrderPaymentStatus,
  OrderStatus,
  PartnerSettings,
  PaymentMethodId,
  Product,
  ProductReview,
  ReviewStatus,
  SeasonalThemeSettings,
  ShippingSettings,
  StockAlert,
  StockNoticeSettings,
  StoreBackupPayload,
} from '../../types/store';
import { exportOrdersToCsv } from '../../utils/exportHelpers';
import { adminApi, type AdminUserRecord } from '../../utils/api';
import {
  formatPriceToman,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/format';
import { getProductRouteId } from '../../utils/seo';
import { ProductVisual } from '../ProductVisual';
import { AdminCouponsManager } from './AdminCouponsManager';
import { AdminFooterManager } from './AdminFooterManager';
import { AdminGatewaysManager } from './AdminGatewaysManager';
import { AdminHomepageSectionsManager } from './AdminHomepageSectionsManager';
import { AdminMenuManager } from './AdminMenuManager';
import { AdminProductForm } from './AdminProductForm';
import { AdminReviewsAlertsManager } from './AdminReviewsAlertsManager';
import { AdminSeasonalThemeCard } from './AdminSeasonalThemeCard';
import { AdminShippingManager } from './AdminShippingManager';
import { AdminStockNoticeCard } from './AdminStockNoticeCard';
import { AdminStoreTools } from './AdminStoreTools';
import { AdminTelegramBotManager } from './AdminTelegramBotManager';
import { AdminUsersManager } from './AdminUsersManager';
import { InvoicePrintModal } from './InvoicePrintModal';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'menu'
  | 'homepage'
  | 'orders'
  | 'users'
  | 'coupons'
  | 'shipping'
  | 'feedback'
  | 'gateways'
  | 'footer'
  | 'tools'
  | 'telegram'
  | 'settings';

type AdminTheme = 'dark' | 'light';
type ProductQuickFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock' | 'draft';

const THEME_STORAGE_KEY = 'caseline_admin_theme';
const SIDEBAR_STORAGE_KEY = 'caseline_admin_sidebar_collapsed';

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'در حال بررسی',
  'در حال آماده‌سازی',
  'ارسال شده',
  'تحویل داده شده',
  'لغو شده',
];

function getInitialTheme(): AdminTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function getInitialSidebarCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getAdminPaymentBadge(status: OrderPaymentStatus) {
  if (status === 'پرداخت تایید شده') {
    return {
      label: 'پرداخت تایید شده',
      Icon: CheckCircle2,
      className:
        'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-500/25',
    };
  }
  if (status === 'رسید رد شد') {
    return {
      label: 'رسید رد شد',
      Icon: XCircle,
      className:
        'bg-rose-500/12 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border border-rose-500/25',
    };
  }
  if (status === 'در انتظار تایید رسید کارت‌به‌کارت') {
    return {
      label: 'در انتظار تایید رسید',
      Icon: Clock,
      className:
        'bg-amber-500/15 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-500/30',
    };
  }
  if (status === 'در انتظار پرداخت در محل') {
    return {
      label: 'پرداخت در محل',
      Icon: Truck,
      className:
        'bg-slate-500/10 text-slate-700 dark:bg-white/[0.06] dark:text-slate-300 border border-slate-300/70 dark:border-white/[0.1]',
    };
  }
  return {
    label: status,
    Icon: CheckCircle2,
    className:
      'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-500/25',
  };
}

function getOrderStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'تحویل داده شده':
      return 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 border border-emerald-500/25';
    case 'ارسال شده':
      return 'bg-sky-500/12 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 border border-sky-500/25';
    case 'در حال آماده‌سازی':
      return 'bg-indigo-500/12 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-500/25';
    case 'لغو شده':
      return 'bg-rose-500/12 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 border border-rose-500/25';
    default:
      return 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 border border-amber-500/30';
  }
}

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  categories: CategoryDefinition[];
  orders: Order[];
  users: AdminUserRecord[];
  partnerSettings: PartnerSettings;
  isSuperAdmin?: boolean;
  onUsersUpdated: (users: AdminUserRecord[]) => void;
  onPartnerSettingsUpdated: (settings: PartnerSettings) => void;
  isAuthenticated: boolean;
  onAuthenticated: () => Promise<void> | void;
  onLogout: () => void;
  onSaveProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onUpdateOrderStatus: (
    orderId: string,
    nextStatus: OrderStatus,
    cancelReason?: string
  ) => void;
  onReviewOrderPayment: (
    orderId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => void;
  onResetDemoProducts: () => void;
  onAddSubcategory: (categoryId: CategoryId, name: string) => void;
  onRemoveSubcategory: (categoryId: CategoryId, name: string) => void;
  onResetMenu: () => void;
  enabledPaymentIds: PaymentMethodId[];
  onTogglePaymentMethod: (id: PaymentMethodId) => void;
  cardToCardInfo: CardToCardSettings;
  onUpdateCardToCardInfo: (next: CardToCardSettings) => void;
  gatewayConfigs: GatewayConfigsMap;
  onUpdateGatewayConfig: (id: PaymentMethodId, next: GatewayConfig) => void;
  footerSettings: FooterSettings;
  onUpdateFooterSettings: (next: FooterSettings) => void;
  onResetFooterSettings: () => void;
  stockNotice: StockNoticeSettings;
  onSaveStockNotice: (next: StockNoticeSettings) => Promise<void> | void;
  seasonalTheme: SeasonalThemeSettings;
  onSaveSeasonalTheme: (next: SeasonalThemeSettings) => Promise<void> | void;
  homepageSections: HomepageSectionConfig[];
  onSaveHomepageSections: (
    next: HomepageSectionConfig[]
  ) => Promise<void> | void;
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  onUpdateReviewStatus: (reviewId: string, status: ReviewStatus) => void;
  onDeleteReview: (reviewId: string) => void;
  onDeleteStockAlert: (alertId: string) => void;
  discountCodes: DiscountRule[];
  onSaveDiscountCode: (rule: DiscountRule, originalCode?: string) => void;
  onToggleDiscountCode: (code: string) => void;
  onDeleteDiscountCode: (code: string) => void;
  shippingSettings: ShippingSettings;
  onSaveShippingSettings: (next: ShippingSettings) => void;
  onUpdateOrderPostalTracking: (orderId: string, postalCode: string) => void;
  heroBanner: HeroBannerSettings;
  onSaveHeroBanner: (next: HeroBannerSettings) => void;
  onBulkUpdatePrices: (
    categoryId: CategoryId,
    direction: 'increase' | 'decrease',
    percent: number,
    roundToThousand: boolean,
    includeOriginalPrice: boolean
  ) => void;
  onExportBackup: () => StoreBackupPayload;
  onRestoreBackup: (payload: StoreBackupPayload) => void;
}

function AdminSessionSkeleton() {
  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B0F19] flex flex-col">
      <div className="h-16 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-white/[0.08] px-6 flex items-center justify-between">
        <div className="flex items-center gap-3 animate-pulse">
          <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-white/10" />
          <div className="w-28 h-4 rounded bg-slate-200 dark:bg-white/10" />
        </div>
        <div className="flex items-center gap-2 animate-pulse">
          <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-white/10" />
          <div className="w-28 h-9 rounded-lg bg-slate-200 dark:bg-white/10" />
        </div>
      </div>
      <div className="flex-1 flex overflow-hidden">
        <div className="hidden lg:flex w-64 shrink-0 bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-white/[0.08] p-4 flex-col gap-2 animate-pulse">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 rounded-xl bg-slate-100 dark:bg-white/[0.06]"
            />
          ))}
        </div>
        <div className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 animate-pulse">
          <div className="space-y-2">
            <div className="w-48 h-6 rounded-lg bg-slate-200 dark:bg-white/10" />
            <div className="w-72 max-w-full h-4 rounded bg-slate-200/70 dark:bg-white/[0.06]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-32 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="w-24 h-3.5 rounded bg-slate-200 dark:bg-white/10" />
                  <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-white/10" />
                </div>
                <div className="w-32 h-7 rounded bg-slate-200 dark:bg-white/10" />
              </div>
            ))}
          </div>
          <div className="h-64 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08]" />
        </div>
      </div>
    </div>
  );
}

export function AdminPanel({
  isOpen,
  onClose,
  products,
  categories,
  orders,
  users,
  partnerSettings,
  isSuperAdmin = false,
  onUsersUpdated,
  onPartnerSettingsUpdated,
  isAuthenticated,
  onAuthenticated,
  onLogout,
  onSaveProduct,
  onDeleteProduct,
  onUpdateOrderStatus,
  onReviewOrderPayment,
  onResetDemoProducts,
  onAddSubcategory,
  onRemoveSubcategory,
  onResetMenu,
  enabledPaymentIds,
  onTogglePaymentMethod,
  cardToCardInfo,
  onUpdateCardToCardInfo,
  gatewayConfigs,
  onUpdateGatewayConfig,
  footerSettings,
  onUpdateFooterSettings,
  onResetFooterSettings,
  stockNotice,
  onSaveStockNotice,
  seasonalTheme,
  onSaveSeasonalTheme,
  homepageSections,
  onSaveHomepageSections,
  reviews,
  stockAlerts,
  onUpdateReviewStatus,
  onDeleteReview,
  onDeleteStockAlert,
  discountCodes,
  onSaveDiscountCode,
  onToggleDiscountCode,
  onDeleteDiscountCode,
  shippingSettings,
  onSaveShippingSettings,
  onUpdateOrderPostalTracking,
  heroBanner,
  onSaveHeroBanner,
  onBulkUpdatePrices,
  onExportBackup,
  onRestoreBackup,
}: AdminPanelProps) {
  const [theme, setTheme] = useState<AdminTheme>(getInitialTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    getInitialSidebarCollapsed
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [adminConfig, setAdminConfig] = useState<{
    loaded: boolean;
    configured: boolean;
    source: 'env' | 'db' | 'none';
  }>({ loaded: false, configured: true, source: 'none' });
  const [passwordInput, setPasswordInput] = useState('');
  const [setupConfirmInput, setSetupConfirmInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Products state
  const [productSearch, setProductSearch] = useState('');
  const [productFilter, setProductFilter] = useState<ProductQuickFilter>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [confirmDeleteProduct, setConfirmDeleteProduct] =
    useState<Product | null>(null);

  // Orders state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    OrderStatus | 'all' | 'pending_receipt'
  >('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);
  const [postalDrafts, setPostalDrafts] = useState<Record<string, string>>({});
  const [receiptLightboxUrl, setReceiptLightboxUrl] = useState<string | null>(
    null
  );
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Settings state
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmResetProducts, setConfirmResetProducts] = useState(false);

  // Local animated toast for immediate admin feedback
  const [localToast, setLocalToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const showAdminToast = (text: string, type: 'success' | 'error' = 'success') => {
    setLocalToast({ text, type });
  };

  useEffect(() => {
    if (!localToast) return;
    const t = window.setTimeout(() => setLocalToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [localToast]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: AdminTheme = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (receiptLightboxUrl) {
          setReceiptLightboxUrl(null);
          return;
        }
        if (confirmDeleteProduct) {
          setConfirmDeleteProduct(null);
          return;
        }
        if (confirmResetProducts) {
          setConfirmResetProducts(false);
          return;
        }
        if (rejectingOrder) {
          setRejectingOrder(null);
          return;
        }
        if (cancellingOrder) {
          setCancellingOrder(null);
          return;
        }
        if (mobileMenuOpen) {
          setMobileMenuOpen(false);
          return;
        }
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isOpen,
    onClose,
    receiptLightboxUrl,
    confirmDeleteProduct,
    confirmResetProducts,
    rejectingOrder,
    cancellingOrder,
    mobileMenuOpen,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    if (!isAuthenticated) {
      setIsCheckingSession(true);
    }
    adminApi
      .getStatus()
      .then(async (status) => {
        if (!active) return;
        setAdminConfig({
          loaded: true,
          configured: status.configured,
          source: status.source,
        });
        if (!isAuthenticated) {
          try {
            const session = await adminApi.checkSession();
            if (active && session.authenticated) {
              await onAuthenticated();
            }
          } catch {
            // stay on login form if session check fails
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setAdminConfig({ loaded: true, configured: true, source: 'none' });
        setLoginError('ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.');
      })
      .finally(() => {
        if (active) setIsCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated, onAuthenticated]);

  const activeOrders = useMemo(
    () => orders.filter((order) => order.status !== 'لغو شده'),
    [orders]
  );

  const cancelledOrdersCount = useMemo(
    () => orders.length - activeOrders.length,
    [orders.length, activeOrders.length]
  );

  const totalSales = useMemo(
    () => activeOrders.reduce((sum, order) => sum + order.totalAmount, 0),
    [activeOrders]
  );

  const confirmedSales = useMemo(
    () =>
      activeOrders
        .filter(
          (order) =>
            order.payment?.status === 'پرداخت تایید شده' ||
            order.payment?.status === 'پرداخت شده (آزمایشی)'
        )
        .reduce((sum, order) => sum + order.totalAmount, 0),
    [activeOrders]
  );

  const pendingSales = useMemo(
    () => Math.max(0, totalSales - confirmedSales),
    [totalSales, confirmedSales]
  );

  const pendingReceiptsCount = useMemo(
    () =>
      activeOrders.filter(
        (order) =>
          order.payment?.methodId === 'card_to_card' &&
          order.payment?.status === 'در انتظار تایید رسید کارت‌به‌کارت'
      ).length,
    [activeOrders]
  );

  const pendingReviewOrdersCount = useMemo(
    () =>
      activeOrders.filter(
        (order) =>
          order.status === 'در حال بررسی' ||
          (order.payment?.methodId === 'card_to_card' &&
            order.payment?.status === 'در انتظار تایید رسید کارت‌به‌کارت')
      ).length,
    [activeOrders]
  );

  const activeProductsCount = useMemo(
    () => products.filter((p) => p.stock > 0).length,
    [products]
  );

  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock === 0).length,
    [products]
  );

  const draftProductsCount = useMemo(
    () => products.filter((p) => p.status === 'draft').length,
    [products]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= 4).sort((a, b) => a.stock - b.stock),
    [products]
  );

  const pendingPartnerRequestsCount = useMemo(
    () => users.filter((u) => u.partnerRequest?.status === 'pending').length,
    [users]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productFilter === 'in_stock' && p.stock <= 0) return false;
      if (productFilter === 'low_stock' && (p.stock === 0 || p.stock > 4))
        return false;
      if (productFilter === 'out_of_stock' && p.stock > 0) return false;
      if (productFilter === 'draft' && p.status !== 'draft') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        p.compatibleModels.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [products, productSearch, productFilter]);

  const orderCountsByStatus = useMemo(() => {
    const map: Record<string, number> = {
      all: orders.length,
      pending_receipt: pendingReceiptsCount,
    };
    for (const st of ORDER_STATUS_OPTIONS) {
      map[st] = 0;
    }
    for (const o of orders) {
      map[o.status] = (map[o.status] || 0) + 1;
    }
    return map;
  }, [orders, pendingReceiptsCount]);

  const filteredOrders = useMemo(() => {
    const q = toEnglishDigits(orderSearch).trim().toLowerCase();
    return orders.filter((order) => {
      if (orderStatusFilter === 'pending_receipt') {
        const isPending =
          order.status !== 'لغو شده' &&
          order.payment?.methodId === 'card_to_card' &&
          order.payment?.status === 'در انتظار تایید رسید کارت‌به‌کارت';
        if (!isPending) return false;
      } else if (
        orderStatusFilter !== 'all' &&
        order.status !== orderStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        order.trackingCode.toLowerCase().includes(q) ||
        order.customer.fullName.toLowerCase().includes(q) ||
        toEnglishDigits(order.customer.mobile).toLowerCase().includes(q) ||
        order.items.some((item) => item.productName.toLowerCase().includes(q))
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  if (!isOpen) {
    return null;
  }

  const shellClassName = `admin-shell ${theme === 'dark' ? 'dark' : ''}`;

  const handleLoginSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanPass = toEnglishDigits(passwordInput).trim();
    if (!cleanPass) {
      setLoginError('لطفاً رمز عبور را وارد کنید.');
      return;
    }

    setIsAuthSubmitting(true);
    setLoginError(null);
    try {
      const res = await adminApi.login(cleanPass);
      setAdminConfig({ loaded: true, configured: true, source: res.source });
      setPasswordInput('');
      await onAuthenticated();
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'رمز عبور اشتباه است. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleSetupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanPass = toEnglishDigits(passwordInput).trim();
    const cleanConfirm = toEnglishDigits(setupConfirmInput).trim();
    if (cleanPass.length < 6) {
      setLoginError('رمز عبور مدیر باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (cleanPass !== cleanConfirm) {
      setLoginError('تکرار رمز عبور با رمز اصلی مطابقت ندارد.');
      return;
    }
    setIsAuthSubmitting(true);
    setLoginError(null);
    try {
      const res = await adminApi.setup(cleanPass);
      setAdminConfig({ loaded: true, configured: true, source: res.source });
      setPasswordInput('');
      setSetupConfirmInput('');
      await onAuthenticated();
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'خطا در ثبت رمز عبور اولیه مدیر.'
      );
    } finally {
      setIsAuthSubmitting(false);
    }
  };

  const handleLockPanel = () => {
    void adminApi.logout();
    onLogout();
    setPasswordInput('');
    setSetupConfirmInput('');
    setLoginError(null);
    setEditingProduct(null);
    setIsCreatingProduct(false);
    setConfirmDeleteProduct(null);
    setMobileMenuOpen(false);
  };

  const handlePasswordChangeSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanCurrent = toEnglishDigits(currentPassInput).trim();
    const cleanNew = toEnglishDigits(newPassInput).trim();
    const cleanConfirm = toEnglishDigits(confirmNewPassInput).trim();

    if (cleanNew.length < 6) {
      const msg = 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.';
      setSettingsFeedback({ type: 'error', text: msg });
      showAdminToast(msg, 'error');
      return;
    }
    if (cleanNew !== cleanConfirm) {
      const msg = 'تکرار رمز عبور جدید با آن مطابقت ندارد.';
      setSettingsFeedback({ type: 'error', text: msg });
      showAdminToast(msg, 'error');
      return;
    }

    setIsSavingPassword(true);
    try {
      await adminApi.changePassword(cleanCurrent, cleanNew);
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      const msg = 'رمز عبور پنل مدیریت با موفقیت روی سرور تغییر کرد.';
      setSettingsFeedback({ type: 'success', text: msg });
      showAdminToast(msg, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'خطا در تغییر رمز عبور.';
      setSettingsFeedback({ type: 'error', text: msg });
      showAdminToast(msg, 'error');
    } finally {
      setIsSavingPassword(false);
    }
  };

  const navItems: {
    id: AdminTab;
    label: string;
    Icon: typeof BarChart3;
    group: 'main' | 'store' | 'system';
  }[] = [
    { id: 'dashboard', label: 'داشبورد آمار', Icon: BarChart3, group: 'main' },
    { id: 'orders', label: 'مدیریت سفارش‌ها', Icon: ClipboardList, group: 'main' },
    { id: 'products', label: 'مدیریت محصولات', Icon: Package, group: 'main' },
    { id: 'users', label: 'کاربران و همکاران', Icon: Users, group: 'main' },
    { id: 'menu', label: 'منو و زیرمجموعه‌ها', Icon: FolderTree, group: 'store' },
    {
      id: 'homepage',
      label: 'بخش‌های صفحه اصلی',
      Icon: LayoutGrid,
      group: 'store',
    },
    { id: 'coupons', label: 'کدهای تخفیف', Icon: Tag, group: 'store' },
    { id: 'shipping', label: 'روش‌های ارسال', Icon: Truck, group: 'store' },
    { id: 'feedback', label: 'نظرات و خبرم کن', Icon: MessageSquare, group: 'store' },
    { id: 'gateways', label: 'مدیریت درگاه‌ها', Icon: CreditCard, group: 'system' },
    { id: 'footer', label: 'فوتر و تماس', Icon: LayoutTemplate, group: 'system' },
    { id: 'tools', label: 'بنر و ابزارها', Icon: SlidersHorizontal, group: 'system' },
    { id: 'telegram', label: 'ربات تلگرام', Icon: Send, group: 'system' },
    { id: 'settings', label: 'تنظیمات پنل', Icon: Settings, group: 'system' },
  ];

  const activeNavItem = navItems.find((item) => item.id === activeTab);

  // Dedicated Full-Page Lock / First-Run Setup Screen View (/admin)
  if (!isAuthenticated) {
    return (
      <div className={shellClassName}>
        {isCheckingSession ? (
          <AdminSessionSkeleton />
        ) : (
          <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
            <header className="h-16 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#6366F1] text-white flex items-center justify-center font-bold text-sm shadow-sm shadow-indigo-500/30">
                  ک
                </div>
                <span className="text-base sm:text-lg font-bold whitespace-nowrap">
                  کیس <span className="text-[#6366F1]">لاین</span>
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-white/20">
                  /
                </span>
                <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
                  ورود مدیر
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
                  className="w-9 h-9 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Moon className="w-4 h-4 text-indigo-600" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  بازگشت به فروشگاه
                </button>
              </div>
            </header>

            <main className="flex-1 flex items-center justify-center p-4">
              {(() => {
                const needsSetup = adminConfig.loaded && !adminConfig.configured;
                return (
                  <div className="admin-modal-pop w-full max-w-sm bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] shadow-xl shadow-slate-900/5 dark:shadow-black/40 overflow-hidden">
                    {!adminConfig.loaded ? (
                      <div className="p-7 space-y-4 animate-pulse">
                        <div className="w-12 h-12 mx-auto rounded-xl bg-slate-200 dark:bg-white/10" />
                        <div className="w-36 h-5 mx-auto rounded bg-slate-200 dark:bg-white/10" />
                        <div className="w-full h-11 rounded-xl bg-slate-100 dark:bg-white/[0.06]" />
                        <div className="w-full h-11 rounded-xl bg-slate-200 dark:bg-white/10" />
                      </div>
                    ) : needsSetup ? (
                      <form onSubmit={handleSetupSubmit} className="p-6 sm:p-7 space-y-4">
                        <div className="text-center space-y-2">
                          <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-500/12 text-[#6366F1] border border-indigo-500/20 flex items-center justify-center">
                            <Lock className="w-5 h-5" strokeWidth={1.9} />
                          </div>
                          <h1
                            id="admin-lock-title"
                            className="text-lg font-bold text-slate-900 dark:text-white"
                          >
                            راه‌اندازی اولیه مدیر
                          </h1>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            هنوز رمزی برای پنل مدیریت تعریف نشده است. یک رمز عبور امن (حداقل ۶ کاراکتر) انتخاب کنید تا روی سرور ذخیره شود.
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-setup-pass"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            رمز عبور جدید مدیر
                          </label>
                          <input
                            id="admin-setup-pass"
                            type={showPassword ? 'text' : 'password'}
                            dir="ltr"
                            autoFocus
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              if (loginError) setLoginError(null);
                            }}
                            placeholder="حداقل ۶ کاراکتر"
                            className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-center text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-setup-confirm"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            تکرار رمز عبور
                          </label>
                          <input
                            id="admin-setup-confirm"
                            type={showPassword ? 'text' : 'password'}
                            dir="ltr"
                            value={setupConfirmInput}
                            onChange={(e) => {
                              setSetupConfirmInput(e.target.value);
                              if (loginError) setLoginError(null);
                            }}
                            placeholder="تکرار رمز"
                            className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-center text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                          />
                        </div>

                        {loginError && (
                          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                            {loginError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={isAuthSubmitting}
                          className="w-full h-11 rounded-xl bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-md shadow-indigo-500/25 cursor-pointer"
                        >
                          {isAuthSubmitting && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          <span>
                            {isAuthSubmitting
                              ? 'در حال ذخیره...'
                              : 'ثبت رمز و ورود به پنل'}
                          </span>
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleLoginSubmit} className="p-6 sm:p-7 space-y-5">
                        <div className="text-center space-y-2">
                          <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-500/12 text-[#6366F1] border border-indigo-500/20 flex items-center justify-center">
                            <Lock className="w-5 h-5" strokeWidth={1.9} />
                          </div>
                          <h1
                            id="admin-lock-title"
                            className="text-lg font-bold text-slate-900 dark:text-white"
                          >
                            ورود به پنل مدیریت
                          </h1>
                          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                            این صفحه اختصاصی مدیر فروشگاه است. لطفاً رمز عبور خود را وارد کنید.
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="admin-password-input"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                          >
                            رمز عبور
                          </label>
                          <div className="relative">
                            <input
                              id="admin-password-input"
                              type={showPassword ? 'text' : 'password'}
                              dir="ltr"
                              autoFocus
                              value={passwordInput}
                              onChange={(e) => {
                                setPasswordInput(e.target.value);
                                if (loginError) setLoginError(null);
                              }}
                              placeholder="••••••"
                              className={`w-full h-11 pr-3 pl-10 rounded-xl border text-sm text-center tracking-widest text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 transition-all ${
                                loginError
                                  ? 'border-rose-500 bg-rose-500/5 focus:ring-rose-500/20'
                                  : 'border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] focus:border-[#6366F1] focus:ring-indigo-500/20'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          {loginError && (
                            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                              {loginError}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 pt-0.5 text-center">
                            احراز هویت به‌صورت مستقیم روی سرور انجام می‌شود.
                          </p>
                        </div>

                        <button
                          type="submit"
                          disabled={isAuthSubmitting}
                          className="w-full h-11 rounded-xl bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-md shadow-indigo-500/25 cursor-pointer"
                        >
                          {isAuthSubmitting && (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          )}
                          <span>
                            {isAuthSubmitting ? 'در حال بررسی...' : 'ورود به داشبورد'}
                          </span>
                        </button>
                      </form>
                    )}
                  </div>
                );
              })()}
            </main>
          </div>
        )}
      </div>
    );
  }

  const isFormOpen = isCreatingProduct || editingProduct !== null;

  const renderSidebarNavContent = (isCollapsedMode: boolean, isMobile = false) => {
    const groups: { key: 'main' | 'store' | 'system'; label: string }[] = [
      { key: 'main', label: 'اصلی' },
      { key: 'store', label: 'فروشگاه' },
      { key: 'system', label: 'سیستم و تنظیمات' },
    ];

    const renderBadge = (id: AdminTab, compact: boolean) => {
      if (id === 'orders') {
        if (pendingReceiptsCount > 0) {
          return (
            <span
              className={`${
                compact
                  ? 'absolute -top-1 -left-1 min-w-[16px] h-4 px-1 text-[10px]'
                  : 'mr-auto px-2 py-0.5 text-[11px]'
              } rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold tabular-nums inline-flex items-center justify-center`}
            >
              {toPersianDigits(pendingReceiptsCount)}
            </span>
          );
        }
        if (!compact && orders.length > 0) {
          return (
            <span className="mr-auto text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {toPersianDigits(orders.length)}
            </span>
          );
        }
      }
      if (id === 'users') {
        if (pendingPartnerRequestsCount > 0) {
          return (
            <span
              className={`${
                compact
                  ? 'absolute -top-1 -left-1 min-w-[16px] h-4 px-1 text-[10px]'
                  : 'mr-auto px-2 py-0.5 text-[11px]'
              } rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold tabular-nums inline-flex items-center justify-center`}
            >
              {toPersianDigits(pendingPartnerRequestsCount)}
            </span>
          );
        }
        if (!compact && users.length > 0) {
          return (
            <span className="mr-auto text-xs tabular-nums text-slate-400 dark:text-slate-500">
              {toPersianDigits(users.length)}
            </span>
          );
        }
      }
      if (id === 'gateways' && !compact) {
        return (
          <span className="mr-auto text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
            {toPersianDigits(enabledPaymentIds.length)}/
            {toPersianDigits(PAYMENT_METHODS.length)}
          </span>
        );
      }
      if (id === 'feedback') {
        const count =
          reviews.filter((r) => r.status === 'pending').length +
          stockAlerts.length;
        if (count > 0) {
          return (
            <span
              className={`${
                compact
                  ? 'absolute -top-1 -left-1 min-w-[16px] h-4 px-1 text-[10px]'
                  : 'mr-auto px-2 py-0.5 text-[11px]'
              } rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold tabular-nums inline-flex items-center justify-center`}
            >
              {toPersianDigits(count)}
            </span>
          );
        }
      }
      return null;
    };

    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 overflow-y-auto admin-scroll px-3 py-3 space-y-5">
          {groups.map((group) => {
            const items = navItems.filter((n) => n.group === group.key);
            return (
              <div key={group.key} className="space-y-1">
                {!isCollapsedMode ? (
                  <p className="px-3 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                    {group.label}
                  </p>
                ) : (
                  <div className="h-px mx-2 bg-slate-200 dark:bg-white/[0.06] my-2" />
                )}
                {items.map(({ id, label, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      title={isCollapsedMode ? label : undefined}
                      onClick={() => {
                        setActiveTab(id);
                        setIsCreatingProduct(false);
                        setEditingProduct(null);
                        setConfirmDeleteProduct(null);
                        if (isMobile) setMobileMenuOpen(false);
                      }}
                      className={`group relative w-full h-10 rounded-xl text-sm font-medium flex items-center transition-all duration-150 active:scale-[0.98] cursor-pointer ${
                        isCollapsedMode
                          ? 'justify-center px-0'
                          : 'px-3 gap-2.5'
                      } ${
                        active
                          ? 'bg-indigo-500/12 dark:bg-indigo-500/16 text-[#6366F1] dark:text-indigo-300'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="w-[3px] h-5 rounded-full bg-[#6366F1] absolute right-0 top-1/2 -translate-y-1/2"
                        />
                      )}
                      <span className="relative shrink-0 inline-flex items-center justify-center">
                        <Icon
                          className="w-[18px] h-[18px] shrink-0"
                          strokeWidth={active ? 2.1 : 1.8}
                        />
                        {isCollapsedMode && renderBadge(id, true)}
                      </span>
                      {!isCollapsedMode && (
                        <>
                          <span className="truncate whitespace-nowrap">
                            {label}
                          </span>
                          {renderBadge(id, false)}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Desktop Sidebar Collapse Toggle Footer */}
        {!isMobile && (
          <div className="p-3 border-t border-slate-200 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title={isCollapsedMode ? 'باز کردن منو' : 'جمع کردن منو'}
              className={`w-full h-9 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-600 dark:text-slate-400 text-xs font-medium flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                isCollapsedMode ? 'justify-center px-0' : 'justify-between px-3'
              }`}
            >
              {!isCollapsedMode && <span>جمع کردن منو</span>}
              {isCollapsedMode ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={shellClassName}>
      <div
        className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200"
        role="dialog"
        aria-modal="true"
        aria-label="پنل مدیریت کیس لاین"
      >
        {/* Top Admin Header */}
        <header className="h-16 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/[0.08] px-3 sm:px-6 flex items-center justify-between gap-3 shrink-0 transition-colors duration-200">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منوی مدیریت"
              className="lg:hidden w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="w-8 h-8 rounded-lg bg-[#6366F1] text-white flex items-center justify-center font-bold text-sm shadow-sm shadow-indigo-500/30 shrink-0">
              ک
            </div>
            <span className="text-base sm:text-lg font-bold whitespace-nowrap shrink-0">
              کیس <span className="text-[#6366F1]">لاین</span>
            </span>
            <span
              aria-hidden="true"
              className="hidden sm:inline text-slate-300 dark:text-white/20"
            >
              /
            </span>
            <span className="hidden sm:inline text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
              {activeNavItem?.label ?? 'پنل مدیریت'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
              title={theme === 'dark' ? 'تم روشن' : 'تم تیره'}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-600 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#6366F1]" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLockPanel}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">قفل پنل</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-[#6366F1] hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 shadow-sm dark:shadow-indigo-500/20 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">بازگشت به فروشگاه</span>
              <span className="sm:hidden">فروشگاه</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          {/* Desktop Collapsible Sidebar */}
          <aside
            className={`hidden lg:flex flex-col bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-white/[0.08] shrink-0 transition-[width] duration-200 ease-out ${
              sidebarCollapsed ? 'w-[76px]' : 'w-[256px]'
            }`}
          >
            {renderSidebarNavContent(sidebarCollapsed, false)}
          </aside>

          {/* Mobile Slide-Over Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-[65] lg:hidden flex">
              <div
                aria-hidden="true"
                onClick={() => setMobileMenuOpen(false)}
                className="admin-backdrop-in fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              />
              <aside className="admin-drawer-rtl relative z-10 w-[280px] max-w-[85vw] h-full bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-white/[0.08] shadow-2xl flex flex-col">
                <div className="h-16 px-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#6366F1] text-white flex items-center justify-center font-bold text-sm">
                      ک
                    </div>
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      کیس <span className="text-[#6366F1]">لاین</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="بستن منو"
                    className="w-9 h-9 rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden">
                  {renderSidebarNavContent(false, true)}
                </div>
              </aside>
            </div>
          )}

          {/* Main Workspace Canvas */}
          <main className="flex-1 overflow-y-auto admin-scroll p-4 sm:p-6 lg:p-8">
            <div
              key={activeTab}
              className="admin-tab-enter max-w-6xl mx-auto space-y-6 pb-10"
            >
              {/* TAB 1: DASHBOARD */}
              {activeTab === 'dashboard' && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                        خلاصه وضعیت فروشگاه
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        آمار فروش، سفارش‌ها، کاربران و هشدار موجودی انبار در یک نگاه.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('products');
                          setEditingProduct(null);
                          setIsCreatingProduct(true);
                        }}
                        className="h-9 px-3.5 rounded-xl bg-[#6366F1] hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>افزودن محصول</span>
                      </button>
                    </div>
                  </div>

                  {/* 4 Main KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                    {/* Total Sales */}
                    <div className="admin-kpi-card p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] shadow-sm shadow-slate-900/[0.03] dark:shadow-none hover:border-indigo-500/40 dark:hover:border-indigo-400/35 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          فروش کل
                        </p>
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
                          <TrendingUp className="w-5 h-5" strokeWidth={1.9} />
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatPriceToman(totalSales)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-2.5 border-t border-slate-100 dark:border-white/[0.06] tabular-nums">
                        <span className="text-[#10B981] font-medium">
                          تاییدشده: {formatPriceToman(confirmedSales)}
                        </span>
                        <span className="text-[#F59E0B] font-medium">
                          در انتظار: {formatPriceToman(pendingSales)}
                        </span>
                      </div>
                    </div>

                    {/* Total Orders */}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('orders');
                        setOrderStatusFilter('all');
                      }}
                      className="admin-kpi-card text-right p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] shadow-sm shadow-slate-900/[0.03] dark:shadow-none hover:border-emerald-500/40 dark:hover:border-emerald-400/35 space-y-3 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          کل سفارش‌ها
                        </p>
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-[#10B981] flex items-center justify-center shrink-0">
                          <ShoppingBag className="w-5 h-5" strokeWidth={1.9} />
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {toPersianDigits(orders.length)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-2.5 border-t border-slate-100 dark:border-white/[0.06] tabular-nums text-slate-500 dark:text-slate-400">
                        <span>فعال: {toPersianDigits(activeOrders.length)}</span>
                        {cancelledOrdersCount > 0 && (
                          <span className="text-rose-600 dark:text-rose-400">
                            لغو شده: {toPersianDigits(cancelledOrdersCount)}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Pending Approval Orders */}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('orders');
                        setOrderStatusFilter(
                          pendingReceiptsCount > 0
                            ? 'pending_receipt'
                            : 'در حال بررسی'
                        );
                      }}
                      className="admin-kpi-card text-right p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] shadow-sm shadow-slate-900/[0.03] dark:shadow-none hover:border-amber-500/45 dark:hover:border-amber-400/40 space-y-3 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          در انتظار تایید
                        </p>
                        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-[#F59E0B] flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5" strokeWidth={1.9} />
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {toPersianDigits(pendingReviewOrdersCount)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-2.5 border-t border-slate-100 dark:border-white/[0.06] tabular-nums">
                        <span
                          className={
                            pendingReceiptsCount > 0
                              ? 'text-[#F59E0B] font-semibold'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {toPersianDigits(pendingReceiptsCount)} فیش منتظر بررسی
                        </span>
                      </div>
                    </button>

                    {/* Users Count */}
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="admin-kpi-card text-right p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] shadow-sm shadow-slate-900/[0.03] dark:shadow-none hover:border-sky-500/40 dark:hover:border-sky-400/35 space-y-3 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          تعداد کاربران
                        </p>
                        <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-500 dark:text-sky-400 flex items-center justify-center shrink-0">
                          <Users className="w-5 h-5" strokeWidth={1.9} />
                        </div>
                      </div>
                      <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {toPersianDigits(users.length)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-2.5 border-t border-slate-100 dark:border-white/[0.06] tabular-nums text-slate-500 dark:text-slate-400">
                        <span>
                          همکار:{' '}
                          {toPersianDigits(
                            users.filter((u) => u.role === 'partner').length
                          )}
                        </span>
                        {pendingPartnerRequestsCount > 0 && (
                          <span className="text-[#F59E0B] font-semibold">
                            {toPersianDigits(pendingPartnerRequestsCount)} درخواست جدید
                          </span>
                        )}
                      </div>
                    </button>
                  </div>

                  {/* Secondary Compact Inventory Summary Strip */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        محصولات موجود در فروشگاه
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {toPersianDigits(activeProductsCount)} از{' '}
                        {toPersianDigits(products.length)}
                      </span>
                    </div>
                    <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        کالاهای نیازمند شارژ
                      </span>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          lowStockProducts.length > 0
                            ? 'text-[#F59E0B]'
                            : 'text-[#10B981]'
                        }`}
                      >
                        {toPersianDigits(lowStockProducts.length)} کالا
                      </span>
                    </div>
                    <div className="px-4 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/[0.08] flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        نظرات منتظر تایید
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {toPersianDigits(
                          reviews.filter((r) => r.status === 'pending').length
                        )}{' '}
                        مورد
                      </span>
                    </div>
                  </div>

                  {/* Low Stock Alerts */}
                  <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          کالاهای نیازمند شارژ مجدد (موجودی ۴ عدد یا کمتر)
                        </h3>
                      </div>
                      {lowStockProducts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('products');
                            setProductFilter('low_stock');
                          }}
                          className="text-xs font-medium text-[#6366F1] hover:text-indigo-500 dark:text-indigo-400 cursor-pointer whitespace-nowrap"
                        >
                          مشاهده همه
                        </button>
                      )}
                    </div>
                    {lowStockProducts.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                        تمام محصولات موجودی مناسبی دارند.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {lowStockProducts.slice(0, 6).map((product) => (
                          <li
                            key={product.id}
                            className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-[#0B0F19] overflow-hidden shrink-0 border border-slate-200 dark:border-white/[0.08]">
                                <ProductVisual product={product} />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {product.name}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {product.categoryLabel} ·{' '}
                                  <span
                                    className={
                                      product.stock === 0
                                        ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                        : 'text-[#F59E0B] font-semibold'
                                    }
                                  >
                                    {product.stock === 0
                                      ? 'ناموجود'
                                      : `${toPersianDigits(product.stock)} عدد باقی‌مانده`}
                                  </span>
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('products');
                                setEditingProduct(product);
                                setIsCreatingProduct(false);
                              }}
                              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:border-[#6366F1] hover:text-[#6366F1] dark:hover:text-indigo-300 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
                            >
                              ویرایش موجودی
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>

                  {/* Recent Orders Preview */}
                  <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] overflow-hidden shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                    <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        آخرین سفارش‌ها
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-medium text-[#6366F1] hover:text-indigo-500 dark:text-indigo-400 cursor-pointer"
                      >
                        مشاهده همه
                      </button>
                    </div>
                    {orders.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                        هنوز هیچ سفارشی از سوی مشتریان ثبت نشده است.
                      </p>
                    ) : (
                      <ul className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                        {orders.slice(0, 5).map((order) => (
                          <li
                            key={order.id}
                            onClick={() => {
                              setActiveTab('orders');
                              setExpandedOrderId(order.id);
                            }}
                            className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                dir="ltr"
                                className="font-bold text-[#6366F1] dark:text-indigo-400 tabular-nums"
                              >
                                {order.trackingCode}
                              </span>
                              <span className="text-slate-700 dark:text-slate-200 font-medium truncate">
                                {order.customer.fullName}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs sm:text-sm">
                              <span
                                className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${getOrderStatusBadgeClass(
                                  order.status
                                )}`}
                              >
                                {order.status}
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                {formatPriceToman(order.totalAmount)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}

              {/* TAB 2: PRODUCTS */}
              {activeTab === 'products' && (
                <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-4 sm:p-6 shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                  {isFormOpen ? (
                    <AdminProductForm
                      initialProduct={editingProduct}
                      categories={categories}
                      onSave={(product) => {
                        onSaveProduct(product);
                        setEditingProduct(null);
                        setIsCreatingProduct(false);
                      }}
                      onCancel={() => {
                        setEditingProduct(null);
                        setIsCreatingProduct(false);
                      }}
                    />
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="relative flex-1 max-w-md">
                          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            placeholder="جستجو بر اساس نام، دسته یا مدل..."
                            className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(null);
                            setIsCreatingProduct(true);
                          }}
                          className="h-10 px-4 rounded-xl bg-[#6366F1] hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm shadow-indigo-500/25 transition-all active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>افزودن محصول جدید</span>
                        </button>
                      </div>

                      {/* Quick Filter Bar */}
                      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200/70 dark:border-white/[0.06] w-fit max-w-full">
                        {(
                          [
                            { id: 'all', label: 'همه', count: products.length },
                            {
                              id: 'in_stock',
                              label: 'موجود',
                              count: activeProductsCount,
                            },
                            {
                              id: 'low_stock',
                              label: 'موجودی کم',
                              count: products.filter(
                                (p) => p.stock > 0 && p.stock <= 4
                              ).length,
                            },
                            {
                              id: 'out_of_stock',
                              label: 'ناموجود',
                              count: outOfStockCount,
                            },
                            {
                              id: 'draft',
                              label: 'پیش‌نویس',
                              count: draftProductsCount,
                            },
                          ] as const
                        ).map((item) => {
                          const active = productFilter === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => setProductFilter(item.id)}
                              className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                                active
                                  ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              <span>{item.label}</span>
                              <span className="tabular-nums text-[11px] opacity-75">
                                {toPersianDigits(item.count)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {filteredProducts.length === 0 ? (
                        <div className="py-14 text-center space-y-2">
                          <Package className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            محصولی مطابق فیلتر یا جستجوی شما یافت نشد.
                          </p>
                        </div>
                      ) : (
                        <>
                          {/* Desktop Table */}
                          <div className="hidden md:block overflow-x-auto admin-scroll border border-slate-200 dark:border-white/[0.08] rounded-xl">
                            <table className="w-full text-right text-sm">
                              <thead className="bg-slate-50 dark:bg-white/[0.03] text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.08]">
                                <tr>
                                  <th className="py-3 px-4 font-semibold">محصول</th>
                                  <th className="py-3 px-3 font-semibold">
                                    دسته‌بندی
                                  </th>
                                  <th className="py-3 px-3 font-semibold">قیمت</th>
                                  <th className="py-3 px-3 font-semibold">
                                    موجودی
                                  </th>
                                  <th className="py-3 px-3 font-semibold">
                                    رنگ‌ها
                                  </th>
                                  <th className="py-3 px-4 font-semibold text-left">
                                    عملیات
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                                {filteredProducts.map((product) => (
                                  <tr
                                    key={product.id}
                                    className="hover:bg-slate-50 dark:hover:bg-white/[0.025] transition-colors"
                                  >
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-3">
                                        <div className="w-12 h-9 rounded-lg bg-slate-100 dark:bg-[#0B0F19] overflow-hidden shrink-0 border border-slate-200 dark:border-white/[0.08]">
                                          <ProductVisual product={product} />
                                        </div>
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 min-w-0">
                                            <p className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                                              {product.name}
                                            </p>
                                            {product.status === 'draft' && (
                                              <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                                پیش‌نویس
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-xs text-slate-400 dark:text-slate-500 line-clamp-1">
                                            {product.compatibleModels.join('، ')}
                                          </p>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                      {product.categoryLabel}
                                    </td>
                                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                                      {formatPriceToman(product.price)}
                                    </td>
                                    <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                                      <span
                                        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-semibold ${
                                          product.stock === 0
                                            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/20'
                                            : product.stock <= 4
                                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                                            : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                                        }`}
                                      >
                                        {product.stock === 0
                                          ? 'ناموجود'
                                          : `${toPersianDigits(product.stock)} عدد`}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3">
                                      <div className="flex items-center gap-1">
                                        {product.colors.slice(0, 4).map((c) => (
                                          <span
                                            key={c.name}
                                            title={c.name}
                                            className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-white/25"
                                            style={{ backgroundColor: c.hex }}
                                          />
                                        ))}
                                        {product.colors.length > 4 && (
                                          <span className="text-[11px] text-slate-400 tabular-nums">
                                            +{toPersianDigits(product.colors.length - 4)}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center justify-end gap-1.5">
                                        {product.status === 'draft' && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onSaveProduct({
                                                ...product,
                                                status: 'published',
                                              })
                                            }
                                            title="انتشار در فروشگاه"
                                            className="h-8 px-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>انتشار</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingProduct(product)
                                          }
                                          aria-label={`ویرایش ${product.name}`}
                                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:border-[#6366F1] hover:text-[#6366F1] dark:hover:text-indigo-300 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteProduct(product)
                                          }
                                          aria-label={`حذف ${product.name}`}
                                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:border-rose-500 hover:text-rose-500 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          {/* Mobile Product Cards */}
                          <div className="md:hidden space-y-3">
                            {filteredProducts.map((product) => (
                              <div
                                key={product.id}
                                className="p-3.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/60 dark:bg-[#0B0F19]/60 space-y-3"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="w-16 h-12 rounded-lg bg-slate-100 dark:bg-[#111827] overflow-hidden shrink-0 border border-slate-200 dark:border-white/[0.08]">
                                    <ProductVisual product={product} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                        {product.name}
                                      </p>
                                      {product.status === 'draft' && (
                                        <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                                          پیش‌نویس
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {product.categoryLabel} ·{' '}
                                      <span
                                        className={`tabular-nums font-medium ${
                                          product.stock === 0
                                            ? 'text-rose-500'
                                            : product.stock <= 4
                                            ? 'text-[#F59E0B]'
                                            : 'text-[#10B981]'
                                        }`}
                                      >
                                        {product.stock === 0
                                          ? 'ناموجود'
                                          : `${toPersianDigits(product.stock)} عدد`}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06]">
                                  <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                    {formatPriceToman(product.price)}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {product.status === 'draft' && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onSaveProduct({
                                            ...product,
                                            status: 'published',
                                          })
                                        }
                                        className="h-8 px-2.5 rounded-lg bg-[#10B981] hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 active:scale-95 cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>انتشار</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingProduct(product)}
                                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1 active:scale-95 cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>ویرایش</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteProduct(product)
                                      }
                                      aria-label={`حذف ${product.name}`}
                                      className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-rose-500 flex items-center justify-center active:scale-95 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: MENU & SUBCATEGORIES */}
              {activeTab === 'menu' && (
                <AdminMenuManager
                  categories={categories}
                  onAddSubcategory={onAddSubcategory}
                  onRemoveSubcategory={onRemoveSubcategory}
                  onResetMenu={onResetMenu}
                />
              )}

              {/* TAB: HOMEPAGE SECTIONS */}
              {activeTab === 'homepage' && (
                <AdminHomepageSectionsManager
                  sections={homepageSections}
                  products={products}
                  onSave={onSaveHomepageSections}
                />
              )}

              {/* TAB 3: ORDERS */}
              {activeTab === 'orders' && (
                <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-4 sm:p-6 space-y-5 shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        مدیریت سفارش‌های مشتریان
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        تغییر وضعیت هر سفارش بلافاصله در بخش «سفارش‌های من» کاربر به‌روز می‌شود.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={orders.length === 0}
                        onClick={() => exportOrdersToCsv(orders)}
                        className="h-9 px-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>خروجی اکسل (CSV)</span>
                      </button>
                    </div>
                  </div>

                  {/* Search + Quick Status Filter Controls */}
                  <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="جستجو با کد سفارش، نام مشتری، موبایل یا کالا..."
                        className="w-full h-10 pr-9 pl-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200/70 dark:border-white/[0.06]">
                      {(
                        [
                          { id: 'all', label: 'همه' },
                          { id: 'pending_receipt', label: 'فیش منتظر تایید' },
                          ...ORDER_STATUS_OPTIONS.map((st) => ({
                            id: st,
                            label: st,
                          })),
                        ] as {
                          id: OrderStatus | 'all' | 'pending_receipt';
                          label: string;
                        }[]
                      ).map((chip) => {
                        const active = orderStatusFilter === chip.id;
                        const count = orderCountsByStatus[chip.id] || 0;
                        const highlightAmber =
                          chip.id === 'pending_receipt' && count > 0 && !active;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setOrderStatusFilter(chip.id)}
                            className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                              active
                                ? chip.id === 'pending_receipt'
                                  ? 'bg-[#F59E0B] text-white shadow-sm'
                                  : 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
                                : highlightAmber
                                ? 'text-amber-700 dark:text-amber-300 hover:bg-amber-500/10'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                          >
                            <span>{chip.label}</span>
                            <span
                              className={`tabular-nums text-[10px] font-bold ${
                                active ? 'opacity-90' : 'opacity-70'
                              }`}
                            >
                              {toPersianDigits(count)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="py-14 text-center space-y-2">
                      <ClipboardList className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        سفارشی مطابق فیلتر یا جستجوی شما وجود ندارد.
                      </p>
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {filteredOrders.map((order) => {
                        const isExpanded = expandedOrderId === order.id;
                        const isCancelled = order.status === 'لغو شده';
                        const paymentBadge = order.payment
                          ? getAdminPaymentBadge(order.payment.status)
                          : null;
                        const isPendingReceipt =
                          !isCancelled &&
                          order.payment?.methodId === 'card_to_card' &&
                          order.payment?.status ===
                            'در انتظار تایید رسید کارت‌به‌کارت';

                        return (
                          <li
                            key={order.id}
                            className={`rounded-2xl border bg-slate-50/40 dark:bg-[#0B0F19]/50 overflow-hidden transition-colors ${
                              isCancelled
                                ? 'border-rose-500/35'
                                : isPendingReceipt
                                ? 'border-amber-500/45'
                                : 'border-slate-200 dark:border-white/[0.08]'
                            }`}
                          >
                            <div className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                              <div className="space-y-1.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-sm">
                                  <span
                                    dir="ltr"
                                    className="font-bold text-[#6366F1] dark:text-indigo-400 tabular-nums"
                                  >
                                    {order.trackingCode}
                                  </span>
                                  <span className="text-slate-300 dark:text-white/20">
                                    ·
                                  </span>
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {order.customer.fullName}
                                  </span>
                                  <span className="text-slate-300 dark:text-white/20">
                                    ·
                                  </span>
                                  <span
                                    dir="ltr"
                                    className="text-xs text-slate-500 dark:text-slate-400 tabular-nums"
                                  >
                                    {toPersianDigits(order.customer.mobile)}
                                  </span>
                                  {paymentBadge && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold ${paymentBadge.className}`}
                                    >
                                      <paymentBadge.Icon className="w-3 h-3" />
                                      <span>{paymentBadge.label}</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {formatOrderDateFa(order.createdAt)} ·{' '}
                                  <span
                                    className={`font-semibold tabular-nums ${
                                      isCancelled
                                        ? 'line-through text-slate-400'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {formatPriceToman(order.totalAmount)}
                                  </span>
                                  {isCancelled && order.stockRestored && (
                                    <span className="mr-2 text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                                      (موجودی بازگشت داده شد)
                                    </span>
                                  )}
                                </p>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={order.status}
                                  onChange={(e) => {
                                    const next = e.target.value as OrderStatus;
                                    if (next === 'لغو شده' && !isCancelled) {
                                      setCancellingOrder(order);
                                      setCancelReason('');
                                      return;
                                    }
                                    onUpdateOrderStatus(order.id, next);
                                  }}
                                  aria-label={`وضعیت سفارش ${order.trackingCode}`}
                                  className={`h-9 px-3 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer transition-colors ${
                                    isCancelled
                                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                      : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-200'
                                  }`}
                                >
                                  {ORDER_STATUS_OPTIONS.map((status) => (
                                    <option key={status} value={status}>
                                      {status}
                                    </option>
                                  ))}
                                </select>

                                <button
                                  type="button"
                                  onClick={() => setPrintingOrder(order)}
                                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:border-[#6366F1] hover:text-[#6366F1] dark:hover:text-indigo-300 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                  <span>چاپ فاکتور</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedOrderId(isExpanded ? null : order.id)
                                  }
                                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                                >
                                  <span>
                                    {isExpanded ? 'بستن جزئیات' : 'جزئیات'}
                                  </span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="admin-tab-enter px-4 py-4 bg-white dark:bg-[#111827] border-t border-slate-200 dark:border-white/[0.08] space-y-4 text-xs sm:text-sm">
                                <div className="space-y-1.5">
                                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                    اقلام سفارش
                                  </p>
                                  <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                                    {order.items.map((item) => {
                                      const matchedProduct = products.find(
                                        (p) => p.id === item.productId
                                      );
                                      const productHref = matchedProduct
                                        ? `/product/${encodeURIComponent(
                                            getProductRouteId(matchedProduct)
                                          )}`
                                        : null;
                                      return (
                                        <li
                                          key={`${item.productId}-${item.colorName}-${item.selectedModel}-${item.selectedDesign || ''}`}
                                          className="py-2.5 flex items-center justify-between gap-3"
                                        >
                                          <div className="flex items-center gap-3 min-w-0">
                                            {productHref && matchedProduct ? (
                                              <a
                                                href={productHref}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                title={`مشاهده محصول ${item.productName}`}
                                                className="w-14 h-14 rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-[#0B0F19] shrink-0 block hover:border-[#6366F1] transition-colors"
                                              >
                                                <ProductVisual
                                                  product={matchedProduct}
                                                  selectedColorHex={item.colorHex}
                                                  className="w-full h-full object-cover"
                                                />
                                              </a>
                                            ) : (
                                              <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100 dark:bg-white/[0.04] text-slate-400 shrink-0 flex items-center justify-center">
                                                <Package className="w-5 h-5" />
                                              </div>
                                            )}

                                            <div className="min-w-0 space-y-1">
                                              <div className="flex flex-wrap items-center gap-2">
                                                {productHref ? (
                                                  <a
                                                    href={productHref}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="font-semibold text-slate-900 dark:text-white hover:text-[#6366F1] dark:hover:text-indigo-400 transition-colors"
                                                  >
                                                    {item.productName}
                                                  </a>
                                                ) : (
                                                  <span className="font-semibold text-slate-900 dark:text-white">
                                                    {item.productName}
                                                  </span>
                                                )}
                                                {productHref ? (
                                                  <a
                                                    href={productHref}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-indigo-500/25 bg-indigo-500/10 hover:bg-indigo-500/20 text-[#6366F1] dark:text-indigo-300 text-[11px] font-medium whitespace-nowrap transition-colors"
                                                  >
                                                    <ExternalLink className="w-3 h-3" />
                                                    <span>مشاهده محصول</span>
                                                  </a>
                                                ) : (
                                                  <span className="text-[11px] text-slate-400 font-medium">
                                                    (حذف‌شده از فروشگاه)
                                                  </span>
                                                )}
                                              </div>

                                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                                <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                                                  × {toPersianDigits(item.quantity)}
                                                </span>
                                                {item.colorName && (
                                                  <>
                                                    <span aria-hidden="true">·</span>
                                                    <span className="inline-flex items-center gap-1">
                                                      <span
                                                        className="w-2.5 h-2.5 rounded-full border border-slate-300 dark:border-white/25 shrink-0"
                                                        style={{
                                                          backgroundColor:
                                                            item.colorHex || '#94A3B8',
                                                        }}
                                                      />
                                                      <span>{item.colorName}</span>
                                                    </span>
                                                  </>
                                                )}
                                                {item.selectedModel && (
                                                  <>
                                                    <span aria-hidden="true">·</span>
                                                    <span>{item.selectedModel}</span>
                                                  </>
                                                )}
                                                {item.selectedDesign && (
                                                  <>
                                                    <span aria-hidden="true">·</span>
                                                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/12 text-[#6366F1] dark:text-indigo-300 font-medium">
                                                      {item.selectedDesign}
                                                    </span>
                                                  </>
                                                )}
                                              </div>
                                            </div>
                                          </div>

                                          <span className="tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
                                            {formatPriceToman(
                                              item.unitPrice * item.quantity
                                            )}
                                          </span>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                </div>

                                {order.discountCode && order.discountAmount > 0 && (
                                  <p className="text-xs text-[#10B981] font-medium">
                                    کد تخفیف اعمال‌شده: {order.discountCode} (−{' '}
                                    {formatPriceToman(order.discountAmount)})
                                  </p>
                                )}

                                {isCancelled && order.cancelReason && (
                                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                                    <strong>دلیل لغو سفارش:</strong>{' '}
                                    {order.cancelReason}
                                  </div>
                                )}

                                {order.payment && (
                                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-3 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-white/[0.08] p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                          درگاه / روش پرداخت:
                                        </span>{' '}
                                        {order.payment.methodTitle}
                                        {order.payment.installmentCount > 1
                                          ? ` (${toPersianDigits(
                                              order.payment.installmentCount
                                            )} قسط)`
                                          : ''}
                                      </p>
                                      {paymentBadge && (
                                        <span
                                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${paymentBadge.className}`}
                                        >
                                          <paymentBadge.Icon className="w-3 h-3" />
                                          <span>{paymentBadge.label}</span>
                                        </span>
                                      )}
                                    </div>

                                    {order.payment.receiptRef && (
                                      <p>
                                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                                          شماره پیگیری کارت‌به‌کارت:
                                        </span>{' '}
                                        <span
                                          dir="ltr"
                                          className="tabular-nums font-semibold text-slate-900 dark:text-white"
                                        >
                                          {order.payment.receiptRef}
                                        </span>
                                      </p>
                                    )}

                                    {order.payment.reviewedAt &&
                                      order.payment.status === 'پرداخت تایید شده' && (
                                        <p className="text-[#10B981] font-medium">
                                          تاییدشده در:{' '}
                                          {formatOrderDateFa(
                                            order.payment.reviewedAt
                                          )}
                                        </p>
                                      )}

                                    {order.payment.rejectionReason && (
                                      <p className="text-rose-600 dark:text-rose-400 font-medium">
                                        دلیل رد رسید:{' '}
                                        {order.payment.rejectionReason}
                                      </p>
                                    )}

                                    {order.payment.receiptImageUrl && (
                                      <div className="space-y-1.5">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setReceiptLightboxUrl(
                                              order.payment!.receiptImageUrl!
                                            )
                                          }
                                          aria-label="بزرگ‌نمایی تصویر فیش واریزی"
                                          className="inline-block rounded-xl overflow-hidden border border-slate-200 dark:border-white/[0.12] hover:border-[#6366F1] transition-all cursor-zoom-in"
                                        >
                                          <img
                                            src={order.payment.receiptImageUrl}
                                            alt="تصویر فیش واریزی مشتری"
                                            className="w-28 h-28 object-cover"
                                          />
                                        </button>
                                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                                          برای مشاهده بزرگ‌تر روی تصویر کلیک کنید.
                                        </p>
                                      </div>
                                    )}

                                    {isPendingReceipt && (
                                      <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-200 dark:border-white/[0.06]">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onReviewOrderPayment(
                                              order.id,
                                              'approve'
                                            )
                                          }
                                          className="h-9 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                        >
                                          <Check className="w-3.5 h-3.5" />
                                          <span>تایید پرداخت</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRejectingOrder(order);
                                            setRejectReason('');
                                            setRejectError(null);
                                          }}
                                          className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                          <span>رد رسید</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] text-xs text-slate-600 dark:text-slate-300 space-y-2.5">
                                  {order.shipping && (
                                    <p>
                                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                                        روش ارسال:
                                      </span>{' '}
                                      {order.shipping.methodTitle} (
                                      {order.shipping.isFree
                                        ? 'رایگان'
                                        : formatPriceToman(order.shipping.cost)}
                                      )
                                    </p>
                                  )}
                                  <p>
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      آدرس ارسال:
                                    </span>{' '}
                                    {order.customer.address} — کد پستی:{' '}
                                    <span className="tabular-nums">
                                      {toPersianDigits(order.customer.postalCode)}
                                    </span>
                                  </p>

                                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                                    <label
                                      htmlFor={`postal-code-${order.id}`}
                                      className="font-semibold text-slate-800 dark:text-slate-200 shrink-0"
                                    >
                                      کد رهگیری پستی / تیپاکس:
                                    </label>
                                    <input
                                      id={`postal-code-${order.id}`}
                                      type="text"
                                      dir="ltr"
                                      value={
                                        postalDrafts[order.id] ??
                                        order.shipping?.postalTrackingCode ??
                                        ''
                                      }
                                      onChange={(e) =>
                                        setPostalDrafts((prev) => ({
                                          ...prev,
                                          [order.id]: e.target.value,
                                        }))
                                      }
                                      placeholder="مثلاً 1234567890123456"
                                      className="flex-1 h-9 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-xs text-left tabular-nums text-slate-900 dark:text-white focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const val = (
                                          postalDrafts[order.id] ??
                                          order.shipping?.postalTrackingCode ??
                                          ''
                                        ).trim();
                                        onUpdateOrderPostalTracking(order.id, val);
                                      }}
                                      className="h-9 px-4 rounded-xl bg-[#6366F1] hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer"
                                    >
                                      ثبت کد مرسوله
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* TAB: COUPONS */}
              {activeTab === 'coupons' && (
                <AdminCouponsManager
                  discountCodes={discountCodes}
                  onSaveCode={onSaveDiscountCode}
                  onToggleCode={onToggleDiscountCode}
                  onDeleteCode={onDeleteDiscountCode}
                />
              )}

              {/* TAB: SHIPPING */}
              {activeTab === 'shipping' && (
                <AdminShippingManager
                  shippingSettings={shippingSettings}
                  onSaveShippingSettings={onSaveShippingSettings}
                />
              )}

              {/* TAB: REVIEWS & BACK-IN-STOCK ALERTS */}
              {activeTab === 'feedback' && (
                <AdminReviewsAlertsManager
                  reviews={reviews}
                  stockAlerts={stockAlerts}
                  onUpdateReviewStatus={onUpdateReviewStatus}
                  onDeleteReview={onDeleteReview}
                  onDeleteStockAlert={onDeleteStockAlert}
                />
              )}

              {/* TAB: PAYMENT GATEWAYS */}
              {activeTab === 'gateways' && (
                <AdminGatewaysManager
                  enabledPaymentIds={enabledPaymentIds}
                  onTogglePaymentMethod={onTogglePaymentMethod}
                  cardToCardInfo={cardToCardInfo}
                  onUpdateCardToCardInfo={onUpdateCardToCardInfo}
                  gatewayConfigs={gatewayConfigs}
                  onUpdateGatewayConfig={onUpdateGatewayConfig}
                />
              )}

              {/* TAB: FOOTER & CONTACT */}
              {activeTab === 'footer' && (
                <AdminFooterManager
                  footerSettings={footerSettings}
                  onUpdateFooterSettings={onUpdateFooterSettings}
                  onResetFooterSettings={onResetFooterSettings}
                />
              )}

              {/* TAB: BANNER & STORE TOOLS */}
              {activeTab === 'tools' && (
                <AdminStoreTools
                  products={products}
                  categories={categories}
                  orders={orders}
                  heroBanner={heroBanner}
                  onSaveHeroBanner={onSaveHeroBanner}
                  onBulkUpdatePrices={onBulkUpdatePrices}
                  onExportBackup={onExportBackup}
                  onRestoreBackup={onRestoreBackup}
                />
              )}

              {/* TAB: TELEGRAM BOT & PROXY */}
              {activeTab === 'telegram' && (
                <AdminTelegramBotManager onRefreshStoreProducts={onAuthenticated} />
              )}

              {/* TAB: USERS & PARTNERS */}
              {activeTab === 'users' && (
                <AdminUsersManager
                  users={users}
                  partnerSettings={partnerSettings}
                  onUsersUpdated={onUsersUpdated}
                  onPartnerSettingsUpdated={onPartnerSettingsUpdated}
                />
              )}

              {/* TAB 4: SETTINGS */}
              {activeTab === 'settings' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="lg:col-span-2">
                    <AdminSeasonalThemeCard
                      settings={seasonalTheme}
                      onSave={onSaveSeasonalTheme}
                    />
                  </div>
                  <AdminStockNoticeCard
                    settings={stockNotice}
                    onSave={onSaveStockNotice}
                  />
                  <form
                    onSubmit={handlePasswordChangeSubmit}
                    className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-5 sm:p-6 space-y-4 shadow-sm shadow-slate-900/[0.02] dark:shadow-none h-fit"
                  >
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        تغییر رمز عبور پنل مدیریت
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {!isSuperAdmin
                          ? 'تغییر رمز اصلی پنل مدیریت فقط برای سوپرادمین فعال است.'
                          : adminConfig.source === 'env'
                          ? 'رمز عبور روی فایل تنظیمات سرور (.env) قرار دارد و از همان‌جا تغییر می‌کند.'
                          : 'رمز عبور جدید به‌صورت رمزگذاری‌شده روی سرور ذخیره می‌شود.'}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="set-current-pass"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        رمز عبور فعلی
                      </label>
                      <input
                        id="set-current-pass"
                        type="password"
                        dir="ltr"
                        value={currentPassInput}
                        onChange={(e) => setCurrentPassInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="set-new-pass"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        رمز عبور جدید (حداقل ۶ کاراکتر)
                      </label>
                      <input
                        id="set-new-pass"
                        type="password"
                        dir="ltr"
                        value={newPassInput}
                        onChange={(e) => setNewPassInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="set-confirm-pass"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        تکرار رمز عبور جدید
                      </label>
                      <input
                        id="set-confirm-pass"
                        type="password"
                        dir="ltr"
                        value={confirmNewPassInput}
                        onChange={(e) => setConfirmNewPassInput(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left text-slate-900 dark:text-white focus:border-[#6366F1] focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>

                    {settingsFeedback && (
                      <p
                        className={`text-xs font-medium ${
                          settingsFeedback.type === 'success'
                            ? 'text-[#10B981]'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {settingsFeedback.text}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSavingPassword}
                      className="h-10 px-5 rounded-xl bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                    >
                      {isSavingPassword && (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      )}
                      <span>ذخیره رمز عبور جدید</span>
                    </button>
                  </form>

                  <div className="space-y-6 lg:col-span-2 grid grid-cols-1 lg:grid-cols-2 gap-6 lg:space-y-0">
                    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-5 sm:p-6 space-y-3.5 shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          مدیریت درگاه‌های پرداخت
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          فعال و غیرفعال کردن درگاه‌های نقدی، اقساطی (اسنپ‌پی، ترب‌پی، دیجی‌پی)، کارت‌به‌کارت، پرداخت در محل و ثبت کد پذیرنده در بخش اختصاصی «مدیریت درگاه‌ها» انجام می‌شود.
                        </p>
                      </div>
                      <p className="text-xs font-medium text-[#6366F1] dark:text-indigo-400 tabular-nums">
                        وضعیت فعلی: {toPersianDigits(enabledPaymentIds.length)} از{' '}
                        {toPersianDigits(PAYMENT_METHODS.length)} روش فعال
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('gateways')}
                        className="h-10 px-4 rounded-xl bg-[#6366F1] hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>ورود به مدیریت درگاه‌ها</span>
                      </button>
                    </div>

                    <div className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-5 sm:p-6 space-y-4 shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
                      <div className="space-y-1">
                        <h2 className="text-base font-bold text-slate-900 dark:text-white">
                          بازگردانی محصولات پیش‌فرض
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          در صورت نیاز می‌توانید فهرست محصولات را به محصولات نمونه اولیه «کیس لاین» بازگردانید. سفارش‌های ثبت‌شده حذف نمی‌شوند.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setConfirmResetProducts(true)}
                        className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.04] hover:bg-rose-500/10 hover:border-rose-500/35 hover:text-rose-600 dark:hover:text-rose-400 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>بازگردانی به محصولات نمونه اولیه</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>

        {/* Floating Corner Admin Toast */}
        {localToast && (
          <div
            role="status"
            aria-live="polite"
            className="admin-toast-corner fixed bottom-5 left-5 z-[90] max-w-sm px-4 py-3 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-white/[0.12] shadow-2xl shadow-slate-900/15 dark:shadow-black/50 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-900 dark:text-white backdrop-blur-md"
          >
            {localToast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
            )}
            <span className="leading-snug">{localToast.text}</span>
            <button
              type="button"
              onClick={() => setLocalToast(null)}
              aria-label="بستن اعلان"
              className="mr-1 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <InvoicePrintModal
          order={printingOrder}
          footerSettings={footerSettings}
          onClose={() => setPrintingOrder(null)}
        />

        {/* Delete Product Confirmation Modal */}
        {confirmDeleteProduct && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تایید حذف محصول"
            onClick={() => setConfirmDeleteProduct(null)}
            className="admin-backdrop-in fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="admin-modal-pop w-full max-w-sm bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden"
            >
              <div className="p-5 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-rose-500/12 text-rose-500 flex items-center justify-center">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    حذف محصول از فروشگاه
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    آیا از حذف محصول «{confirmDeleteProduct.name}» اطمینان دارید؟ این عملیات قابل بازگشت نیست.
                  </p>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#0B0F19] border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteProduct(confirmDeleteProduct.id);
                    setConfirmDeleteProduct(null);
                  }}
                  className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all active:scale-95 cursor-pointer"
                >
                  بله، حذف شود
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteProduct(null)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-medium transition-all active:scale-95 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Reset Demo Products Confirmation Modal */}
        {confirmResetProducts && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تایید بازگردانی محصولات"
            onClick={() => setConfirmResetProducts(false)}
            className="admin-backdrop-in fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="admin-modal-pop w-full max-w-sm bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden"
            >
              <div className="p-5 space-y-3">
                <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-[#F59E0B] flex items-center justify-center">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    بازگردانی محصولات پیش‌فرض
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    فهرست محصولات فعلی با محصولات نمونه اولیه جایگزین می‌شود. سفارش‌های مشتریان دست‌نخورده باقی می‌مانند.
                  </p>
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#0B0F19] border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDemoProducts();
                    setConfirmResetProducts(false);
                  }}
                  className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all active:scale-95 cursor-pointer"
                >
                  تایید بازگردانی
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetProducts(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-medium transition-all active:scale-95 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Receipt Image Lightbox Modal */}
        {receiptLightboxUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تصویر فیش واریزی"
            onClick={() => setReceiptLightboxUrl(null)}
            className="admin-backdrop-in fixed inset-0 z-[85] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <button
              type="button"
              onClick={() => setReceiptLightboxUrl(null)}
              aria-label="بستن تصویر"
              className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={receiptLightboxUrl}
              alt="تصویر بزرگ فیش واریزی مشتری"
              onClick={(e) => e.stopPropagation()}
              className="admin-modal-pop max-w-full max-h-[88vh] rounded-2xl shadow-2xl object-contain bg-white"
            />
          </div>
        )}

        {/* Reject Receipt Modal */}
        {rejectingOrder && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="رد رسید کارت‌به‌کارت"
            onClick={() => setRejectingOrder(null)}
            className="admin-backdrop-in fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = rejectReason.trim();
                if (!clean) {
                  setRejectError('لطفاً دلیل رد رسید را بنویسید.');
                  return;
                }
                onReviewOrderPayment(rejectingOrder.id, 'reject', clean);
                setRejectingOrder(null);
                setRejectReason('');
                setRejectError(null);
              }}
              onClick={(e) => e.stopPropagation()}
              className="admin-modal-pop w-full max-w-md bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.08] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    رد رسید پرداخت
                  </h3>
                  <p
                    dir="ltr"
                    className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums text-right"
                  >
                    {rejectingOrder.trackingCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectingOrder(null)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3">
                <label
                  htmlFor="reject-receipt-reason"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  دلیل رد رسید (برای مشتری نمایش داده می‌شود)
                </label>
                <textarea
                  id="reject-receipt-reason"
                  rows={3}
                  autoFocus
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError(null);
                  }}
                  placeholder="مثلاً: مبلغ واریزی ناقص است یا تصویر فیش ناخواناست."
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none resize-none"
                />
                {rejectError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    {rejectError}
                  </p>
                )}
              </div>
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#0B0F19] border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all active:scale-95 cursor-pointer"
                >
                  ثبت رد رسید
                </button>
                <button
                  type="button"
                  onClick={() => setRejectingOrder(null)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-medium transition-all active:scale-95 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Cancel Order Confirmation Modal */}
        {cancellingOrder && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تایید لغو سفارش"
            onClick={() => setCancellingOrder(null)}
            className="admin-backdrop-in fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateOrderStatus(
                  cancellingOrder.id,
                  'لغو شده',
                  cancelReason.trim() || undefined
                );
                setCancellingOrder(null);
                setCancelReason('');
              }}
              onClick={(e) => e.stopPropagation()}
              className="admin-modal-pop w-full max-w-md bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.08] flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    تایید لغو سفارش
                  </h3>
                  <p
                    dir="ltr"
                    className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums text-right"
                  >
                    {cancellingOrder.trackingCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  aria-label="بستن"
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5">
                <p className="text-xs text-rose-700 dark:text-rose-300 leading-relaxed bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                  با لغو این سفارش، تعداد اقلام آن به‌صورت خودکار به موجودی انبار (با در نظر گرفتن رنگ و مدل) بازگردانده می‌شود و مبلغ آن از آمار فروش و مجموع خرید کاربر حذف خواهد شد.
                </p>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cancel-order-reason"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    دلیل لغو (اختیاری — برای مشتری نمایش داده می‌شود)
                  </label>
                  <textarea
                    id="cancel-order-reason"
                    rows={3}
                    autoFocus
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="مثلاً: درخواست مشتری یا عدم واریز وجه"
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0B0F19] text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none resize-none"
                  />
                </div>
              </div>
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#0B0F19] border-t border-slate-200 dark:border-white/[0.08] flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-all active:scale-95 cursor-pointer"
                >
                  تایید لغو و بازگشت موجودی
                </button>
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  className="h-10 px-4 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] text-slate-700 dark:text-slate-200 text-xs font-medium transition-all active:scale-95 cursor-pointer"
                >
                  انصراف
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
