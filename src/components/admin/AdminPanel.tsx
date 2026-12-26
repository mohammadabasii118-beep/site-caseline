import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderTree,
  LayoutTemplate,
  Lock,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
  Check,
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
  Order,
  OrderPaymentStatus,
  OrderStatus,
  PartnerSettings,
  PaymentMethodId,
  Product,
  ProductReview,
  ReviewStatus,
  ShippingSettings,
  StockAlert,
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
import { AdminMenuManager } from './AdminMenuManager';
import { AdminProductForm } from './AdminProductForm';
import { AdminReviewsAlertsManager } from './AdminReviewsAlertsManager';
import { AdminShippingManager } from './AdminShippingManager';
import { AdminStoreTools } from './AdminStoreTools';
import { AdminTelegramBotManager } from './AdminTelegramBotManager';
import { AdminUsersManager } from './AdminUsersManager';
import { InvoicePrintModal } from './InvoicePrintModal';

type AdminTab =
  | 'dashboard'
  | 'products'
  | 'menu'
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

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'در حال بررسی',
  'در حال آماده‌سازی',
  'ارسال شده',
  'تحویل داده شده',
  'لغو شده',
];

function getAdminPaymentBadge(status: OrderPaymentStatus) {
  if (status === 'پرداخت تایید شده') {
    return {
      label: 'پرداخت تایید شده',
      className: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
    };
  }
  if (status === 'رسید رد شد') {
    return {
      label: 'رسید رد شد',
      className: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    };
  }
  if (status === 'در انتظار تایید رسید کارت‌به‌کارت') {
    return {
      label: 'در انتظار تایید رسید',
      className: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    };
  }
  if (status === 'در انتظار پرداخت در محل') {
    return {
      label: 'در انتظار پرداخت در محل',
      className: 'bg-slate-100 text-slate-700 border border-slate-200',
    };
  }
  return {
    label: status,
    className: 'bg-blue-50 text-blue-700 border border-blue-200/80',
  };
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

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  // Products state
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Orders state
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    OrderStatus | 'all' | 'pending_receipt'
  >('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);
  const [postalDrafts, setPostalDrafts] = useState<Record<string, string>>({});
  const [receiptLightboxUrl, setReceiptLightboxUrl] = useState<string | null>(null);
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Settings state
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmResetProducts, setConfirmResetProducts] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (receiptLightboxUrl) {
          setReceiptLightboxUrl(null);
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
  }, [isOpen, onClose, receiptLightboxUrl, rejectingOrder, cancellingOrder]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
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

  const activeProductsCount = useMemo(
    () => products.filter((p) => p.stock > 0).length,
    [products]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= 4).sort((a, b) => a.stock - b.stock),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    if (orderStatusFilter === 'pending_receipt') {
      return orders.filter(
        (order) =>
          order.status !== 'لغو شده' &&
          order.payment?.methodId === 'card_to_card' &&
          order.payment?.status === 'در انتظار تایید رسید کارت‌به‌کارت'
      );
    }
    return orders.filter((order) => order.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  if (!isOpen) {
    return null;
  }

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
    setConfirmDeleteId(null);
  };

  const handlePasswordChangeSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanCurrent = toEnglishDigits(currentPassInput).trim();
    const cleanNew = toEnglishDigits(newPassInput).trim();
    const cleanConfirm = toEnglishDigits(confirmNewPassInput).trim();

    if (cleanNew.length < 6) {
      setSettingsFeedback({
        type: 'error',
        text: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.',
      });
      return;
    }
    if (cleanNew !== cleanConfirm) {
      setSettingsFeedback({
        type: 'error',
        text: 'تکرار رمز عبور جدید با آن مطابقت ندارد.',
      });
      return;
    }

    try {
      await adminApi.changePassword(cleanCurrent, cleanNew);
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      setSettingsFeedback({
        type: 'success',
        text: 'رمز عبور پنل مدیریت با موفقیت روی سرور تغییر کرد.',
      });
    } catch (err) {
      setSettingsFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'خطا در تغییر رمز عبور.',
      });
    }
  };

  // Dedicated Full-Page Lock / First-Run Setup Screen View (/admin)
  if (!isAuthenticated) {
    const needsSetup = adminConfig.loaded && !adminConfig.configured;
    return (
      <div className="min-h-screen w-full bg-slate-100 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-bold text-slate-900">
              کیس <span className="text-blue-600">لاین</span>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              /
            </span>
            <span className="text-sm font-medium text-slate-600">
              ورود مدیر
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            بازگشت به فروشگاه
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="animate-modal-in w-full max-w-sm bg-white rounded-2xl border border-slate-200/90 shadow-lg overflow-hidden">
            {!adminConfig.loaded ? (
              <div className="p-8 text-center text-sm text-slate-500">
                در حال بررسی وضعیت سرور...
              </div>
            ) : needsSetup ? (
              <form onSubmit={handleSetupSubmit} className="p-6 sm:p-7 space-y-4">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Lock className="w-5 h-5" strokeWidth={1.9} />
                  </div>
                  <h1
                    id="admin-lock-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    راه‌اندازی اولیه مدیر
                  </h1>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    هنوز رمزی برای پنل مدیریت تعریف نشده است. یک رمز عبور امن (حداقل ۶ کاراکتر) انتخاب کنید تا روی سرور ذخیره شود.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-setup-pass"
                    className="block text-xs font-semibold text-slate-700"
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
                    className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-center text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-setup-confirm"
                    className="block text-xs font-semibold text-slate-700"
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
                    className="w-full h-11 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-center text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>

                {loginError && (
                  <p className="text-xs text-rose-600">{loginError}</p>
                )}

                <button
                  type="submit"
                  disabled={isAuthSubmitting}
                  className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isAuthSubmitting ? 'در حال ذخیره...' : 'ثبت رمز و ورود به پنل'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLoginSubmit} className="p-6 sm:p-7 space-y-5">
                <div className="text-center space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Lock className="w-5 h-5" strokeWidth={1.9} />
                  </div>
                  <h1
                    id="admin-lock-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    ورود به پنل مدیریت
                  </h1>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    این صفحه اختصاصی مدیر فروشگاه است. لطفاً رمز عبور خود را وارد کنید.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-password-input"
                    className="block text-xs font-semibold text-slate-700"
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
                      className={`w-full h-11 pr-3 pl-10 rounded-lg border text-sm text-center tracking-widest text-slate-900 focus:outline-none transition-colors ${
                        loginError
                          ? 'border-rose-400 bg-rose-50/40'
                          : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {loginError && (
                    <p className="text-xs text-rose-600">{loginError}</p>
                  )}
                  <p className="text-[11px] text-slate-400 pt-0.5 text-center">
                    احراز هویت به‌صورت مستقیم روی سرور انجام می‌شود.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isAuthSubmitting}
                  className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 active:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isAuthSubmitting ? 'در حال بررسی...' : 'ورود به داشبورد'}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; Icon: typeof BarChart3 }[] = [
    { id: 'dashboard', label: 'داشبورد آمار', Icon: BarChart3 },
    { id: 'products', label: 'مدیریت محصولات', Icon: Package },
    { id: 'menu', label: 'منو و زیرمجموعه‌ها', Icon: FolderTree },
    { id: 'orders', label: 'مدیریت سفارش‌ها', Icon: ClipboardList },
    { id: 'users', label: 'کاربران و همکاران', Icon: Users },
    { id: 'coupons', label: 'کدهای تخفیف', Icon: Tag },
    { id: 'shipping', label: 'روش‌های ارسال', Icon: Truck },
    { id: 'feedback', label: 'نظرات و خبرم کن', Icon: MessageSquare },
    { id: 'gateways', label: 'مدیریت درگاه‌ها', Icon: CreditCard },
    { id: 'footer', label: 'فوتر و تماس', Icon: LayoutTemplate },
    { id: 'tools', label: 'بنر و ابزارها', Icon: SlidersHorizontal },
    { id: 'telegram', label: 'ربات تلگرام', Icon: Send },
    { id: 'settings', label: 'تنظیمات پنل', Icon: Settings },
  ];

  const isFormOpen = isCreatingProduct || editingProduct !== null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-100 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="پنل مدیریت کیس لاین"
    >
      {/* Top Admin Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-lg font-bold text-slate-900 whitespace-nowrap">
            کیس <span className="text-blue-600">لاین</span>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            /
          </span>
          <span className="text-sm font-medium text-slate-600 truncate">
            پنل مدیریت
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLockPanel}
            className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">قفل پنل</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>بازگشت به فروشگاه</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Sidebar (Desktop) / Top Tabs (Mobile) */}
        <aside className="bg-white border-b lg:border-b-0 lg:border-l border-slate-200 lg:w-60 shrink-0">
          <nav
            aria-label="منوی پنل مدیریت"
            className="flex lg:flex-col gap-1 p-2 sm:p-3 overflow-x-auto"
          >
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setIsCreatingProduct(false);
                    setEditingProduct(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`h-10 px-3.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-2.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                  <span>{label}</span>
                  {id === 'orders' &&
                    (pendingReceiptsCount > 0 ? (
                      <span className="mr-auto px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold tabular-nums">
                        {toPersianDigits(pendingReceiptsCount)}
                      </span>
                    ) : orders.length > 0 ? (
                      <span className="mr-auto text-xs tabular-nums text-slate-400">
                        {toPersianDigits(orders.length)}
                      </span>
                    ) : null)}
                  {id === 'users' &&
                    (() => {
                      const pending = users.filter(
                        (u) => u.partnerRequest?.status === 'pending'
                      ).length;
                      return pending > 0 ? (
                        <span className="mr-auto px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold tabular-nums">
                          {toPersianDigits(pending)}
                        </span>
                      ) : users.length > 0 ? (
                        <span className="mr-auto text-xs tabular-nums text-slate-400">
                          {toPersianDigits(users.length)}
                        </span>
                      ) : null;
                    })()}
                  {id === 'gateways' && (
                    <span className="mr-auto text-[11px] tabular-nums text-slate-400">
                      {toPersianDigits(enabledPaymentIds.length)}/
                      {toPersianDigits(PAYMENT_METHODS.length)}
                    </span>
                  )}
                  {id === 'feedback' &&
                    (() => {
                      const count =
                        reviews.filter((r) => r.status === 'pending').length +
                        stockAlerts.length;
                      return count > 0 ? (
                        <span className="mr-auto text-[11px] tabular-nums text-amber-700 font-semibold">
                          {toPersianDigits(count)}
                        </span>
                      ) : null;
                    })()}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* TAB 1: DASHBOARD */}
            {activeTab === 'dashboard' && (
              <>
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-slate-900">
                    خلاصه وضعیت فروشگاه
                  </h2>
                  <p className="text-sm text-slate-500">
                    آمار فروش، سفارش‌های ثبت‌شده و هشدار موجودی انبار به‌صورت لحظه‌ای.
                  </p>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="p-5 rounded-xl bg-white border border-slate-200/90 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      مجموع فروش (بدون لغوشده‌ها)
                    </p>
                    <p className="text-2xl font-bold text-blue-900 tabular-nums">
                      {formatPriceToman(totalSales)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-slate-100 tabular-nums">
                      <span className="text-emerald-700 font-medium">
                        تاییدشده: {formatPriceToman(confirmedSales)}
                      </span>
                      <span className="text-amber-700 font-medium">
                        در انتظار: {formatPriceToman(pendingSales)}
                      </span>
                    </div>
                  </div>

                  <div className="p-5 rounded-xl bg-white border border-slate-200/90 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      سفارش‌های فعال
                    </p>
                    <p className="text-2xl font-bold text-slate-900 tabular-nums">
                      {toPersianDigits(activeOrders.length)}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] pt-1 border-t border-slate-100 tabular-nums">
                      {pendingReceiptsCount > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('orders');
                            setOrderStatusFilter('pending_receipt');
                          }}
                          className="text-amber-700 font-semibold hover:underline cursor-pointer"
                        >
                          {toPersianDigits(pendingReceiptsCount)} رسید منتظر تایید
                        </button>
                      ) : (
                        <span className="text-slate-500">
                          رسید منتظر تایید: ۰
                        </span>
                      )}
                      {cancelledOrdersCount > 0 && (
                        <span className="text-rose-600 font-medium">
                          لغو شده: {toPersianDigits(cancelledOrdersCount)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 rounded-xl bg-white border border-slate-200/90 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      محصولات فعال (موجود)
                    </p>
                    <p className="text-2xl font-bold text-slate-900 tabular-nums">
                      {toPersianDigits(activeProductsCount)} از{' '}
                      {toPersianDigits(products.length)}
                    </p>
                  </div>

                  <div className="p-5 rounded-xl bg-white border border-slate-200/90 space-y-2">
                    <p className="text-xs font-medium text-slate-500">
                      هشدار موجودی کم
                    </p>
                    <p
                      className={`text-2xl font-bold tabular-nums ${
                        lowStockProducts.length > 0
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                      }`}
                    >
                      {toPersianDigits(lowStockProducts.length)} کالا
                    </p>
                  </div>
                </div>

                {/* Low Stock Alerts */}
                <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        کالاهای نیازمند شارژ مجدد (موجودی ۴ عدد یا کمتر)
                      </h3>
                    </div>
                  </div>
                  {lowStockProducts.length === 0 ? (
                    <p className="p-5 text-sm text-slate-500">
                      تمام محصولات موجودی مناسبی دارند.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {lowStockProducts.map((product) => (
                        <li
                          key={product.id}
                          className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-lg bg-[#E7EDF3] overflow-hidden shrink-0 border border-slate-200/70">
                              <ProductVisual product={product} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {product.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {product.categoryLabel} ·{' '}
                                <span
                                  className={
                                    product.stock === 0
                                      ? 'text-rose-600 font-semibold'
                                      : 'text-amber-700 font-semibold'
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
                            className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:text-blue-700 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                          >
                            ویرایش موجودی
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Recent Orders Preview */}
                <section className="bg-white rounded-xl border border-slate-200/90 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      آخرین سفارش‌ها
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                    >
                      مشاهده همه
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="p-5 text-sm text-slate-500">
                      هنوز هیچ سفارشی از سوی مشتریان ثبت نشده است.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {orders.slice(0, 4).map((order) => (
                        <li
                          key={order.id}
                          className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              dir="ltr"
                              className="font-bold text-blue-950 tabular-nums"
                            >
                              {order.trackingCode}
                            </span>
                            <span className="text-slate-600">
                              {order.customer.fullName}
                            </span>
                          </div>
                          <div className="flex items-center gap-4 text-xs sm:text-sm">
                            <span className="text-slate-500">
                              {order.status}
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums">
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
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6">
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
                      <div className="relative flex-1 max-w-sm">
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="جستجو در محصولات..."
                          className="w-full h-10 pr-9 pl-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(null);
                          setIsCreatingProduct(true);
                        }}
                        className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>افزودن محصول جدید</span>
                      </button>
                    </div>

                    {filteredProducts.length === 0 ? (
                      <p className="py-12 text-center text-sm text-slate-500">
                        محصولی مطابق جستجوی شما یافت نشد.
                      </p>
                    ) : (
                      <>
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto border border-slate-200/80 rounded-xl">
                          <table className="w-full text-right text-sm">
                            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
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
                            <tbody className="divide-y divide-slate-100">
                              {filteredProducts.map((product) => (
                                <tr
                                  key={product.id}
                                  className="hover:bg-slate-50/70 transition-colors"
                                >
                                  <td className="py-3 px-4">
                                    <div className="flex items-center gap-3">
                                      <div className="w-12 h-9 rounded-md bg-[#E7EDF3] overflow-hidden shrink-0 border border-slate-200/70">
                                        <ProductVisual product={product} />
                                      </div>
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                          <p className="font-semibold text-slate-900 line-clamp-1">
                                            {product.name}
                                          </p>
                                          {product.status === 'draft' && (
                                            <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                              پیش‌نویس
                                            </span>
                                          )}
                                        </div>
                                        <p className="text-xs text-slate-400 line-clamp-1">
                                          {product.compatibleModels.join('، ')}
                                        </p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                                    {product.categoryLabel}
                                  </td>
                                  <td className="py-3 px-3 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                    {formatPriceToman(product.price)}
                                  </td>
                                  <td className="py-3 px-3 tabular-nums whitespace-nowrap">
                                    <span
                                      className={
                                        product.stock === 0
                                          ? 'text-rose-600 font-semibold'
                                          : product.stock <= 4
                                          ? 'text-amber-700 font-semibold'
                                          : 'text-slate-700'
                                      }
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
                                          className="w-3.5 h-3.5 rounded-full border border-slate-300"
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
                                    {confirmDeleteId === product.id ? (
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            onDeleteProduct(product.id);
                                            setConfirmDeleteId(null);
                                          }}
                                          className="h-7 px-2.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer"
                                        >
                                          تایید حذف
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteId(null)
                                          }
                                          className="h-7 px-2 rounded-md border border-slate-200 bg-white text-slate-600 text-xs cursor-pointer"
                                        >
                                          لغو
                                        </button>
                                      </div>
                                    ) : (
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
                                            className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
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
                                          className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:text-blue-700 text-slate-600 flex items-center justify-center cursor-pointer"
                                        >
                                          <Pencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDeleteId(product.id)
                                          }
                                          aria-label={`حذف ${product.name}`}
                                          className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-rose-400 hover:text-rose-600 text-slate-600 flex items-center justify-center cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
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
                              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 space-y-3"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-16 h-12 rounded-lg bg-[#E7EDF3] overflow-hidden shrink-0 border border-slate-200/70">
                                  <ProductVisual product={product} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {product.name}
                                    </p>
                                    {product.status === 'draft' && (
                                      <span className="shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                        پیش‌نویس
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-slate-500">
                                    {product.categoryLabel} ·{' '}
                                    <span className="tabular-nums">
                                      {product.stock === 0
                                        ? 'ناموجود'
                                        : `${toPersianDigits(product.stock)} عدد`}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                                <span className="text-sm font-bold text-blue-950 tabular-nums">
                                  {formatPriceToman(product.price)}
                                </span>
                                {confirmDeleteId === product.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteProduct(product.id);
                                        setConfirmDeleteId(null);
                                      }}
                                      className="h-8 px-3 rounded-lg bg-rose-600 text-white text-xs font-medium cursor-pointer"
                                    >
                                      حذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-xs cursor-pointer"
                                    >
                                      لغو
                                    </button>
                                  </div>
                                ) : (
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
                                        className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>انتشار</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setEditingProduct(product)}
                                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>ویرایش</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteId(product.id)
                                      }
                                      aria-label={`حذف ${product.name}`}
                                      className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-rose-600 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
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

            {/* TAB 3: ORDERS */}
            {activeTab === 'orders' && (
              <div className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      مدیریت سفارش‌های مشتریان
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      تغییر وضعیت هر سفارش بلافاصله در بخش «سفارش‌های من» کاربر به‌روز می‌شود.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOrderStatusFilter((prev) =>
                          prev === 'pending_receipt' ? 'all' : 'pending_receipt'
                        )
                      }
                      className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                        orderStatusFilter === 'pending_receipt'
                          ? 'bg-amber-500 border-amber-500 text-white'
                          : pendingReceiptsCount > 0
                          ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span>رسیدهای در انتظار تایید</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                          orderStatusFilter === 'pending_receipt'
                            ? 'bg-white/25 text-white'
                            : pendingReceiptsCount > 0
                            ? 'bg-amber-200 text-amber-900'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {toPersianDigits(pendingReceiptsCount)}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={orders.length === 0}
                      onClick={() => exportOrdersToCsv(orders)}
                      className="h-9 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>خروجی اکسل (CSV)</span>
                    </button>
                    <select
                      value={orderStatusFilter}
                      onChange={(e) =>
                        setOrderStatusFilter(
                          e.target.value as
                            | OrderStatus
                            | 'all'
                            | 'pending_receipt'
                        )
                      }
                      aria-label="فیلتر وضعیت سفارش"
                      className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm font-medium text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none cursor-pointer"
                    >
                      <option value="all">همه وضعیت‌ها</option>
                      <option value="pending_receipt">
                        رسیدهای در انتظار تایید
                      </option>
                      {ORDER_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <p className="py-12 text-center text-sm text-slate-500">
                    سفارشی با این وضعیت وجود ندارد.
                  </p>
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
                          className={`rounded-xl border bg-white overflow-hidden ${
                            isCancelled
                              ? 'border-rose-200'
                              : isPendingReceipt
                              ? 'border-amber-300'
                              : 'border-slate-200'
                          }`}
                        >
                          <div className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span
                                  dir="ltr"
                                  className="font-bold text-blue-950 tabular-nums"
                                >
                                  {order.trackingCode}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="font-semibold text-slate-900">
                                  {order.customer.fullName}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span
                                  dir="ltr"
                                  className="text-xs text-slate-500 tabular-nums"
                                >
                                  {toPersianDigits(order.customer.mobile)}
                                </span>
                                {paymentBadge && (
                                  <span
                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${paymentBadge.className}`}
                                  >
                                    {paymentBadge.label}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">
                                {formatOrderDateFa(order.createdAt)} ·{' '}
                                <span
                                  className={`font-semibold tabular-nums ${
                                    isCancelled
                                      ? 'line-through text-slate-400'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {formatPriceToman(order.totalAmount)}
                                </span>
                                {isCancelled && order.stockRestored && (
                                  <span className="mr-2 text-[11px] text-rose-700 font-medium">
                                    (موجودی بازگشت داده شد)
                                  </span>
                                )}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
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
                                className={`h-9 px-3 rounded-lg border text-xs sm:text-sm font-semibold focus:outline-none cursor-pointer ${
                                  isCancelled
                                    ? 'border-rose-200 bg-rose-50/70 text-rose-800 focus:border-rose-500'
                                    : 'border-blue-200 bg-blue-50/60 text-blue-900 focus:border-blue-600'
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
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:text-blue-700 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>چاپ فاکتور</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOrderId(isExpanded ? null : order.id)
                                }
                                className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1 cursor-pointer"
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
                            <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200/80 space-y-3 text-xs sm:text-sm">
                              <div className="space-y-1.5">
                                <p className="text-xs font-semibold text-slate-500">
                                  اقلام سفارش
                                </p>
                                <ul className="divide-y divide-slate-200/60">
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
                                              className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200/90 bg-white shrink-0 block hover:border-blue-400 transition-colors"
                                            >
                                              <ProductVisual
                                                product={matchedProduct}
                                                selectedColorHex={item.colorHex}
                                                className="w-full h-full object-cover"
                                              />
                                            </a>
                                          ) : (
                                            <div className="w-14 h-14 rounded-lg border border-slate-200/80 bg-slate-100 text-slate-400 shrink-0 flex items-center justify-center">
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
                                                  className="font-semibold text-slate-900 hover:text-blue-600 transition-colors inline-flex items-center gap-1"
                                                >
                                                  <span>{item.productName}</span>
                                                </a>
                                              ) : (
                                                <span className="font-semibold text-slate-900">
                                                  {item.productName}
                                                </span>
                                              )}
                                              {productHref ? (
                                                <a
                                                  href={productHref}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-medium whitespace-nowrap transition-colors"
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

                                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                              <span className="font-medium text-slate-700 tabular-nums">
                                                × {toPersianDigits(item.quantity)}
                                              </span>
                                              {item.colorName && (
                                                <>
                                                  <span aria-hidden="true">·</span>
                                                  <span className="inline-flex items-center gap-1">
                                                    <span
                                                      className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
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
                                                  <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                                                    {item.selectedDesign}
                                                  </span>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <span className="tabular-nums font-semibold text-slate-800 whitespace-nowrap shrink-0">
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
                                <p className="text-xs text-emerald-700">
                                  کد تخفیف اعمال‌شده: {order.discountCode} (−{' '}
                                  {formatPriceToman(order.discountAmount)})
                                </p>
                              )}

                              {isCancelled && order.cancelReason && (
                                <div className="rounded-lg bg-rose-50 border border-rose-200/80 px-3 py-2 text-xs text-rose-800">
                                  <strong>دلیل لغو سفارش:</strong>{' '}
                                  {order.cancelReason}
                                </div>
                              )}

                              {order.payment && (
                                <div className="text-xs text-slate-600 space-y-2.5 rounded-xl bg-white border border-slate-200/80 p-3.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p>
                                      <span className="font-semibold text-slate-700">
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
                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${paymentBadge.className}`}
                                      >
                                        {paymentBadge.label}
                                      </span>
                                    )}
                                  </div>

                                  {order.payment.receiptRef && (
                                    <p>
                                      <span className="font-semibold text-slate-700">
                                        شماره پیگیری کارت‌به‌کارت:
                                      </span>{' '}
                                      <span
                                        dir="ltr"
                                        className="tabular-nums font-semibold text-slate-900"
                                      >
                                        {order.payment.receiptRef}
                                      </span>
                                    </p>
                                  )}

                                  {order.payment.reviewedAt &&
                                    order.payment.status === 'پرداخت تایید شده' && (
                                      <p className="text-emerald-700 font-medium">
                                        تاییدشده در:{' '}
                                        {formatOrderDateFa(
                                          order.payment.reviewedAt
                                        )}
                                      </p>
                                    )}

                                  {order.payment.rejectionReason && (
                                    <p className="text-rose-700 font-medium">
                                      دلیل رد رسید:{' '}
                                      {order.payment.rejectionReason}
                                    </p>
                                  )}

                                  {order.payment.receiptImageUrl && (
                                    <div className="space-y-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setReceiptLightboxUrl(
                                            order.payment!.receiptImageUrl!
                                          )
                                        }
                                        aria-label="بزرگ‌نمایی تصویر فیش واریزی"
                                        className="inline-block rounded-lg overflow-hidden border border-slate-200 hover:border-blue-500 transition-colors cursor-zoom-in"
                                      >
                                        <img
                                          src={order.payment.receiptImageUrl}
                                          alt="تصویر فیش واریزی مشتری"
                                          className="w-28 h-28 object-cover"
                                        />
                                      </button>
                                      <p className="text-[11px] text-slate-400">
                                        برای مشاهده بزرگ‌تر روی تصویر کلیک کنید.
                                      </p>
                                    </div>
                                  )}

                                  {isPendingReceipt && (
                                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onReviewOrderPayment(
                                            order.id,
                                            'approve'
                                          )
                                        }
                                        className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                                        className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        <span>رد رسید</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 space-y-2.5">
                                {order.shipping && (
                                  <p>
                                    <span className="font-semibold text-slate-700">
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
                                  <span className="font-semibold text-slate-700">
                                    آدرس ارسال:
                                  </span>{' '}
                                  {order.customer.address} — کد پستی:{' '}
                                  <span className="tabular-nums">
                                    {toPersianDigits(order.customer.postalCode)}
                                  </span>
                                </p>

                                {/* Postal / Tipax Tracking Code Editor */}
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                                  <label
                                    htmlFor={`postal-code-${order.id}`}
                                    className="font-semibold text-slate-700 shrink-0"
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
                                    className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-left tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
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
                                    className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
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
                <form
                  onSubmit={handlePasswordChangeSubmit}
                  className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4"
                >
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900">
                      تغییر رمز عبور پنل مدیریت
                    </h2>
                    <p className="text-xs text-slate-500">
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
                      className="block text-xs font-semibold text-slate-700"
                    >
                      رمز عبور فعلی
                    </label>
                    <input
                      id="set-current-pass"
                      type="password"
                      dir="ltr"
                      value={currentPassInput}
                      onChange={(e) => setCurrentPassInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="set-new-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      رمز عبور جدید (حداقل ۶ کاراکتر)
                    </label>
                    <input
                      id="set-new-pass"
                      type="password"
                      dir="ltr"
                      value={newPassInput}
                      onChange={(e) => setNewPassInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="set-confirm-pass"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      تکرار رمز عبور جدید
                    </label>
                    <input
                      id="set-confirm-pass"
                      type="password"
                      dir="ltr"
                      value={confirmNewPassInput}
                      onChange={(e) => setConfirmNewPassInput(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                  </div>

                  {settingsFeedback && (
                    <p
                      className={`text-xs font-medium ${
                        settingsFeedback.type === 'success'
                          ? 'text-emerald-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {settingsFeedback.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    ذخیره رمز عبور جدید
                  </button>
                </form>

                <div className="space-y-6">
                  {/* Shortcut to dedicated Gateways tab */}
                  <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-3.5 h-fit">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-slate-900">
                        مدیریت درگاه‌های پرداخت
                      </h2>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        فعال و غیرفعال کردن درگاه‌های نقدی، اقساطی (اسنپ‌پی، ترب‌پی، دیجی‌پی)، کارت‌به‌کارت، پرداخت در محل و ثبت کد پذیرنده به بخش اختصاصی «مدیریت درگاه‌ها» منتقل شده است.
                      </p>
                    </div>
                    <p className="text-xs font-medium text-blue-900 tabular-nums">
                      وضعیت فعلی: {toPersianDigits(enabledPaymentIds.length)} از{' '}
                      {toPersianDigits(PAYMENT_METHODS.length)} روش فعال
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('gateways')}
                      className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>ورود به مدیریت درگاه‌ها</span>
                    </button>
                  </div>

                  <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 space-y-4 h-fit">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-slate-900">
                        بازگردانی محصولات پیش‌فرض
                      </h2>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        در صورت نیاز می‌توانید فهرست محصولات را به ۸ محصول نمونه اولیه «کیس لاین» بازگردانید. سفارش‌های ثبت‌شده حذف نمی‌شوند.
                      </p>
                    </div>

                    {confirmResetProducts ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onResetDemoProducts();
                            setConfirmResetProducts(false);
                          }}
                          className="h-10 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                        >
                          تایید بازگردانی
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetProducts(false)}
                          className="h-10 px-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetProducts(true)}
                        className="h-10 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>بازگردانی به محصولات نمونه اولیه</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      <InvoicePrintModal
        order={printingOrder}
        footerSettings={footerSettings}
        onClose={() => setPrintingOrder(null)}
      />

      {/* Receipt Image Lightbox Modal */}
      {receiptLightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تصویر فیش واریزی"
          onClick={() => setReceiptLightboxUrl(null)}
          className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setReceiptLightboxUrl(null)}
            aria-label="بستن تصویر"
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={receiptLightboxUrl}
            alt="تصویر بزرگ فیش واریزی مشتری"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl shadow-2xl object-contain bg-white"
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
          className="fixed inset-0 z-[75] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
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
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">رد رسید پرداخت</h3>
                <p
                  dir="ltr"
                  className="text-xs text-slate-500 mt-0.5 tabular-nums text-right"
                >
                  {rejectingOrder.trackingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectingOrder(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <label
                htmlFor="reject-receipt-reason"
                className="block text-xs font-semibold text-slate-700"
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
                className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none resize-none"
              />
              {rejectError && (
                <p className="text-xs text-rose-600 font-medium">{rejectError}</p>
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                ثبت رد رسید
              </button>
              <button
                type="button"
                onClick={() => setRejectingOrder(null)}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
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
          className="fixed inset-0 z-[75] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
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
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  تایید لغو سفارش
                </h3>
                <p
                  dir="ltr"
                  className="text-xs text-slate-500 mt-0.5 tabular-nums text-right"
                >
                  {cancellingOrder.trackingCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <p className="text-xs text-slate-600 leading-relaxed bg-rose-50 border border-rose-200/80 rounded-lg p-3">
                با لغو این سفارش، تعداد اقلام آن به‌صورت خودکار به موجودی انبار (با در نظر گرفتن رنگ و مدل) بازگردانده می‌شود و مبلغ آن از آمار فروش و مجموع خرید کاربر حذف خواهد شد.
              </p>
              <div className="space-y-1.5">
                <label
                  htmlFor="cancel-order-reason"
                  className="block text-xs font-semibold text-slate-700"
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
                  className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-rose-500 focus:bg-white focus:outline-none resize-none"
                />
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 h-10 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
              >
                تایید لغو و بازگشت موجودی
              </button>
              <button
                type="button"
                onClick={() => setCancellingOrder(null)}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
