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
  description: string;
  fullDescription?: string;
  features: string[];
  specs?: ProductSpec[];
  stock: number;
  colors: ProductColor[];
  compatibleModels: string[];
  createdAt?: number;
  imageUrl?: string;
  visualKey?: StudioVisualKey;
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
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  label: string;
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
}
