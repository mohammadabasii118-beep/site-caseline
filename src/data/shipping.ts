import { HERO_IMAGE_URL } from './initialProducts.ts';
import type {
  HeroBannerSettings,
  ShippingMethodConfig,
  ShippingSettings,
} from '../types/store';

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  freeShippingThreshold: 1500000,
  methods: [
    {
      id: 'tehran_courier',
      title: 'پیک تهران',
      subtitle: 'ارسال سریع همان‌روز یا روز کاری بعد در محدوده شهر تهران',
      cost: 65000,
      enabled: true,
    },
    {
      id: 'pishtaz',
      title: 'پست پیشتاز',
      subtitle: 'تحویل ۳ تا ۵ روز کاری به سراسر کشور با کد رهگیری پستی',
      cost: 55000,
      enabled: true,
    },
    {
      id: 'tipax',
      title: 'تیپاکس',
      subtitle: 'ارسال اکسپرس ۲ تا ۳ روز کاری درب منزل به سراسر ایران',
      cost: 95000,
      enabled: true,
    },
  ],
};

export function calculateShippingCost(
  subtotalAfterDiscount: number,
  method: ShippingMethodConfig | null | undefined,
  settings: ShippingSettings
): { cost: number; isFree: boolean } {
  if (!method) {
    return { cost: 0, isFree: true };
  }
  const threshold = Math.max(0, settings.freeShippingThreshold || 0);
  if (threshold > 0 && subtotalAfterDiscount >= threshold) {
    return { cost: 0, isFree: true };
  }
  const baseCost = Math.max(0, method.cost || 0);
  return { cost: baseCost, isFree: baseCost === 0 };
}

export const DEFAULT_HERO_BANNER: HeroBannerSettings = {
  imageUrl: HERO_IMAGE_URL,
  title: 'لوازم جانبی مینیمال، انتخابی دقیق برای هر روز',
  subtitle:
    'مجموعه‌ای گزیده از قاب مگ‌سیف، گلس سرامیکی، هندزفری، حافظه و شارژرهای استاندارد با طراحی ساده و دوام بالا.',
  ctaLabel: 'مشاهده محصولات',
};
