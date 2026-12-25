export type CategoryId =
  | 'all'
  | 'case'
  | 'glass'
  | 'earbuds'
  | 'storage'
  | 'charger';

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

export interface Product {
  id: string;
  name: string;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  price: number;
  originalPrice?: number;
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
}

export interface CartItem {
  productId: string;
  colorName: string;
  colorHex: string;
  selectedModel: string;
  quantity: number;
}

export type OrderStatus =
  | 'در حال بررسی'
  | 'در حال آماده‌سازی'
  | 'ارسال شده'
  | 'تحویل داده شده';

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

export interface UserAccount {
  id: string;
  fullName: string;
  mobile: string;
  passwordHash: string;
  passwordSalt: string;
  defaultAddress?: string;
  defaultPostalCode?: string;
  createdAt: string;
}

export interface OrderPaymentInfo {
  methodId: PaymentMethodId;
  methodTitle: string;
  status:
    | 'پرداخت شده (آزمایشی)'
    | 'در انتظار پرداخت در محل'
    | 'در انتظار تایید رسید کارت‌به‌کارت';
  installmentCount: number;
  installmentAmount: number;
  receiptRef?: string;
  receiptImageUrl?: string;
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
  totalAmount: number;
  payment?: OrderPaymentInfo;
  shipping?: OrderShippingInfo;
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
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  gatewayConfigs: GatewayConfigsMap;
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  wishlistIds: string[];
}
