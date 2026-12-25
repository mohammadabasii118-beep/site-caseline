import type {
  CardToCardSettings,
  PaymentMethodDefinition,
  PaymentMethodId,
} from '../types/store';

export const PAYMENT_METHODS: PaymentMethodDefinition[] = [
  {
    id: 'online',
    title: 'پرداخت اینترنتی نقدی',
    subtitle: 'با تمام کارت‌های عضو شبکه شتاب',
    isInstallment: false,
    installmentCount: 1,
    accentHex: '#2563EB',
  },
  {
    id: 'snapppay',
    title: 'اسنپ‌پی (SnappPay)',
    subtitle: 'پرداخت در ۴ قسط ماهانه بدون کارمزد',
    isInstallment: true,
    installmentCount: 4,
    accentHex: '#00A859',
  },
  {
    id: 'torobpay',
    title: 'ترب‌پی (TorobPay)',
    subtitle: 'خرید اقساطی در ۴ قسط بدون سود و چک',
    isInstallment: true,
    installmentCount: 4,
    accentHex: '#DC2626',
  },
  {
    id: 'digipay',
    title: 'دیجی‌پی (DigiPay)',
    subtitle: 'پرداخت اعتباری و اقساطی در ۴ قسط',
    isInstallment: true,
    installmentCount: 4,
    accentHex: '#1D4ED8',
  },
  {
    id: 'card_to_card',
    title: 'کارت‌به‌کارت',
    subtitle: 'واریز مستقیم و ثبت شماره پیگیری یا تصویر فیش',
    isInstallment: false,
    installmentCount: 1,
    accentHex: '#0F766E',
  },
  {
    id: 'cod',
    title: 'پرداخت در محل',
    subtitle: 'تسویه با کارت‌خوان هنگام تحویل سفارش',
    isInstallment: false,
    installmentCount: 1,
    accentHex: '#475569',
  },
];

export const DEFAULT_ENABLED_PAYMENT_IDS: PaymentMethodId[] = [
  'online',
  'snapppay',
  'torobpay',
  'digipay',
  'card_to_card',
  'cod',
];

export const DEFAULT_CARD_TO_CARD_INFO: CardToCardSettings = {
  bankName: 'بانک ملی (نمونه)',
  cardNumber: '6037-9979-0000-0000',
  cardHolder: 'فروشگاه کیس لاین',
};

export const DEFAULT_GATEWAY_CONFIGS: Partial<
  Record<
    PaymentMethodId,
    { merchantId: string; mode: 'sandbox' | 'live'; note: string }
  >
> = {
  online: { merchantId: '', mode: 'sandbox', note: '' },
  snapppay: { merchantId: '', mode: 'sandbox', note: '' },
  torobpay: { merchantId: '', mode: 'sandbox', note: '' },
  digipay: { merchantId: '', mode: 'sandbox', note: '' },
  card_to_card: { merchantId: '', mode: 'live', note: '' },
  cod: { merchantId: '', mode: 'live', note: '' },
};

export function calculateInstallmentSplit(
  totalAmount: number,
  installmentCount: number
): { firstInstallment: number; otherInstallment: number } {
  if (installmentCount <= 1 || totalAmount <= 0) {
    return { firstInstallment: totalAmount, otherInstallment: 0 };
  }
  const base = Math.floor(totalAmount / installmentCount);
  const remainder = totalAmount - base * installmentCount;
  return {
    firstInstallment: base + remainder,
    otherInstallment: base,
  };
}
