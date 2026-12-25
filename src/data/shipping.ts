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

export const DEFAULT_HERO_SLIDES = [
  {
    id: 'slide-leopard',
    imageUrl: '/assets/aistudio/photo_2026-12-25_23-13-02_6920d0bc.jpg',
    kicker: 'سری ویژه · بافت مخملی',
    title: 'قاب‌های پلنگی با لمس مخملی و استایل خاص',
    subtitle:
      'در سه رنگ خاکستری، برگندی و صورتی با محافظت دقیق لنز و طراحی مینیمال برای استفاده روزمره.',
    ctaLabel: 'مشاهده محصولات',
  },
  {
    id: 'slide-burgundy',
    imageUrl: '/assets/aistudio/photo_2026-12-18_00-43-11_45df6a91.jpg',
    kicker: 'محبوب‌ترین رنگ فصل',
    title: 'سادگی لوکس با فریم متالیک برگندی',
    subtitle:
      'بافت مات ضد اثر انگشت، برش دقیق دکمه‌ها و محافظت یکپارچه از ماژول دوربین.',
    ctaLabel: 'مشاهده قاب‌ها',
  },
  {
    id: 'slide-metal-frame',
    imageUrl: '/assets/aistudio/photo_2026-12-25_23-14-17_7e3f2991.jpg',
    kicker: 'سری Metal Pure Frame',
    title: 'محافظت دقیق با حاشیه فلزی و پشت شفاف',
    subtitle:
      'مقاوم در برابر ضربه و خط‌وخش، بدون پنهان کردن رنگ اصلی و طراحی گوشی شما.',
    ctaLabel: 'بررسی مدل‌ها',
  },
  {
    id: 'slide-croc-ring',
    imageUrl: '/assets/aistudio/photo_2026-12-16_18-51-34_d747e5c4.jpg',
    kicker: 'کالکشن خاص · همراه هولدر',
    title: 'قاب مشکی کروکودیل با حلقه نگه‌دارنده',
    subtitle:
      'طراحی براق و چشم‌نواز همراه استند تاشو نقره‌ای برای نگه‌داشتن راحت در دست و روی میز.',
    ctaLabel: 'مشاهده جزئیات',
  },
];

export const DEFAULT_HERO_BANNER: HeroBannerSettings = {
  imageUrl: DEFAULT_HERO_SLIDES[0].imageUrl || HERO_IMAGE_URL,
  title: DEFAULT_HERO_SLIDES[0].title,
  subtitle: DEFAULT_HERO_SLIDES[0].subtitle,
  ctaLabel: DEFAULT_HERO_SLIDES[0].ctaLabel,
  slides: DEFAULT_HERO_SLIDES,
};
