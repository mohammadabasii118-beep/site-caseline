export type CategoryId =
  | 'all'
  | 'case'
  | 'glass'
  | 'earbuds'
  | 'storage'
  | 'charger'
  | 'accessory';

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  subcategories?: string[];
}

export interface ProductColor {
  name: string;
  hex: string;
}

export type StudioVisualKey = 'clear-case' | 'braided-cable' | 'microsd-card';

export type PhoneBrandFilter =
  | 'all'
  | 'آیفون'
  | 'سامسونگ'
  | 'شیائومی'
  | 'عمومی';

export type SortOption = 'newest' | 'cheapest' | 'expensive';

export interface ProductSpec {
  label: string;
  value: string;
}

export type ProductBrand = 'iPhone' | 'Samsung' | 'Xiaomi' | 'General';

export interface Product {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  brands?: ProductBrand[];
  price: number;
  originalPrice?: number;
  iphonePrice?: number;
  androidPrice?: number;
  modelsByBrand?: {
    iPhone?: string[];
    Samsung?: string[];
    Xiaomi?: string[];
  };
  numericModelCount?: number;
  designCount?: number;
  designOptions?: string[];
  description: string;
  fullDescription?: string;
  features: string[];
  specs?: ProductSpec[];
  stock: number;
  variantStocks?: Record<string, number>;
  colors: ProductColor[];
  compatibleModels: string[];
  createdAt?: number;
  imageUrl?: string;
  galleryImages?: string[];
  visualKey?: StudioVisualKey;
  metaTitle?: string;
  metaDescription?: string;
  slug?: string;
  status?: 'published' | 'draft';
  telegramSourceMessageId?: string;
  telegramMessageId?: number;
  telegramChatId?: string;
}

export interface CartItem {
  productId: string;
  colorName: string;
  colorHex: string;
  selectedModel: string;
  selectedDesign?: string;
  quantity: number;
}

export type OrderStatus =
  | 'در حال بررسی'
  | 'در حال آماده‌سازی'
  | 'ارسال شده'
  | 'تحویل داده شده'
  | 'لغو شده';

export interface DiscountRule {
  id?: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  label: string;
  enabled?: boolean;
  expiresAt?: string;
  maxUses?: number | null;
  usedCount?: number;
}

export type ShippingMethodId = 'tehran_courier' | 'pishtaz' | 'tipax';

export interface ShippingMethodConfig {
  id: ShippingMethodId;
  title: string;
  subtitle: string;
  cost: number;
  enabled: boolean;
}

export interface ShippingSettings {
  freeShippingThreshold: number;
  methods: ShippingMethodConfig[];
}

export interface OrderShippingInfo {
  methodId: ShippingMethodId;
  methodTitle: string;
  cost: number;
  isFree: boolean;
  postalTrackingCode?: string;
}

export interface HeroBannerSettings {
  imageUrl: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
}

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  colorName: string;
  colorHex: string;
  selectedModel: string;
  selectedDesign?: string;
  unitPrice: number;
  quantity: number;
}

export interface CustomerInfo {
  fullName: string;
  mobile: string;
  address: string;
  postalCode: string;
}

export type PaymentMethodId =
  | 'online'
  | 'snapppay'
  | 'torobpay'
  | 'digipay'
  | 'card_to_card'
  | 'cod';

export interface PaymentMethodDefinition {
  id: PaymentMethodId;
  title: string;
  subtitle: string;
  isInstallment: boolean;
  installmentCount: number;
  accentHex: string;
}

export interface CardToCardSettings {
  bankName: string;
  cardNumber: string;
  cardHolder: string;
}

export interface GatewayConfig {
  merchantId: string;
  mode: 'sandbox' | 'live';
  note: string;
}

export type GatewayConfigsMap = Partial<Record<PaymentMethodId, GatewayConfig>>;

export interface FooterSettings {
  tagline: string;
  phone: string;
  email: string;
  workingHours: string;
  address: string;
  instagramUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  enamadUrl: string;
  enamadLabel: string;
  copyrightText: string;
}

export type StockNoticeDisplayMode = 'modal' | 'banner';

export interface StockNoticeSettings {
  enabled: boolean;
  title: string;
  message: string;
  instagramUrl: string;
  telegramUrl: string;
  phoneNumber: string;
  displayMode: StockNoticeDisplayMode;
}

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type SeasonalThemeMode = 'auto' | 'manual' | 'off';

export interface SeasonalThemeSettings {
  mode: SeasonalThemeMode;
  manualSeason: SeasonId;
  enableEffects: boolean;
}

export type HomepageSectionId =
  | 'new_arrivals'
  | 'most_viewed'
  | 'featured_gallery'
  | 'best_sellers';

export type HomepageSectionMode = 'auto' | 'manual';

export interface HomepageSectionConfig {
  id: HomepageSectionId;
  title: string;
  enabled: boolean;
  mode: HomepageSectionMode;
  productIds: string[];
  maxItems: number;
}

export type UserRole = 'user' | 'partner' | 'admin';

export type PartnerRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PartnerRequest {
  shopName: string;
  city: string;
  description?: string;
  status: PartnerRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
  adminNote?: string;
}

export interface PartnerSettings {
  minOrderAmount: number;
}

export interface UserAccount {
  id: string;
  fullName: string;
  mobile: string;
  passwordHash: string;
  passwordSalt: string;
  role?: UserRole;
  partnerDiscount?: number;
  isBlocked?: boolean;
  partnerRequest?: PartnerRequest;
  defaultAddress?: string;
  defaultPostalCode?: string;
  passwordChangedAt?: number;
  createdAt: string;
}

export type OrderPaymentStatus =
  | 'پرداخت شده (آزمایشی)'
  | 'در انتظار پرداخت در محل'
  | 'در انتظار تایید رسید کارت‌به‌کارت'
  | 'پرداخت تایید شده'
  | 'رسید رد شد';

export interface OrderPaymentInfo {
  methodId: PaymentMethodId;
  methodTitle: string;
  status: OrderPaymentStatus;
  installmentCount: number;
  installmentAmount: number;
  receiptRef?: string;
  receiptImageUrl?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  resubmittedAt?: string;
}

export interface Order {
  id: string;
  trackingCode: string;
  createdAt: string;
  status: OrderStatus;
  customer: CustomerInfo;
  items: OrderItemSnapshot[];
  subtotal: number;
  discountCode: string | null;
  discountAmount: number;
  partnerDiscountPercent?: number;
  partnerDiscountAmount?: number;
  totalAmount: number;
  payment?: OrderPaymentInfo;
  shipping?: OrderShippingInfo;
  stockRestored?: boolean;
  cancelReason?: string;
  cancelledAt?: string;
}

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface ProductReview {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  createdAt: string;
}

export interface StockAlert {
  id: string;
  productId: string;
  productName: string;
  colorName: string;
  selectedModel: string;
  mobile: string;
  createdAt: string;
}

export interface StoreBackupPayload {
  version: 1;
  exportedAt: string;
  products: Product[];
  categories: CategoryDefinition[];
  orders: Order[];
  discountCodes: DiscountRule[];
  shippingSettings: ShippingSettings;
  heroBanner: HeroBannerSettings;
  footerSettings: FooterSettings;
  stockNotice?: StockNoticeSettings;
  seasonalTheme?: SeasonalThemeSettings;
  homepageSections?: HomepageSectionConfig[];
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  gatewayConfigs: GatewayConfigsMap;
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  wishlistIds: string[];
}

export type TelegramPublishMode = 'published' | 'draft';

export type TelegramProxyProtocol =
  | 'direct'
  | 'socks5'
  | 'socks5h'
  | 'http'
  | 'https'
  | 'vless'
  | 'vmess'
  | 'trojan'
  | 'unknown';

export type TelegramLogLevel = 'info' | 'success' | 'warning' | 'error';

export interface TelegramActivityLog {
  id: string;
  timestamp: string;
  level: TelegramLogLevel;
  message: string;
}

export interface TelegramBotConfig {
  botToken: string;
  channelId: string;
  enabled: boolean;
  publishMode: TelegramPublishMode;
  proxyUrl: string;
  useDirectConnection: boolean;
  lastUpdateId: number;
  adminChatId?: string;
  notifyNewOrders?: boolean;
  notifyPartnerRequests?: boolean;
  autoBackupEnabled?: boolean;
  autoBackupHour?: number;
  lastBackupDate?: string;
}

export interface ParsedProxyInfo {
  protocol: TelegramProxyProtocol;
  host: string;
  port: number | null;
  valid: boolean;
  label: string;
  needsXray: boolean;
  error?: string;
}

export interface TelegramLiveStatus {
  proxyOk: boolean | null;
  proxyPingMs: number | null;
  proxyMessage: string;
  xrayInstalled: boolean;
  xrayRunning: boolean;
  botOk: boolean | null;
  botName: string | null;
  botUsername: string | null;
  botMessage: string;
  channelOk: boolean | null;
  channelTitle: string | null;
  channelMessage: string;
  pollingActive: boolean;
  lastCheckedAt: string | null;
}

export interface TelegramDiagnosticsResult {
  checkedAt: string;
  proxy: {
    ok: boolean;
    pingMs: number | null;
    message: string;
    protocol: TelegramProxyProtocol;
    xrayInstalled: boolean;
  };
  bot: {
    ok: boolean;
    name: string | null;
    username: string | null;
    message: string;
  };
  channel: {
    ok: boolean;
    title: string | null;
    status: string | null;
    message: string;
  };
}

export interface TelegramAdminPayload {
  config: TelegramBotConfig;
  parsedProxy: ParsedProxyInfo;
  status: TelegramLiveStatus;
  logs: TelegramActivityLog[];
}

