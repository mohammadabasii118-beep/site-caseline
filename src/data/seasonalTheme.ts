import type {
  SeasonalThemeSettings,
  SeasonId,
} from '../types/store';

export const SEASON_IDS: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

export const DEFAULT_SEASONAL_THEME_SETTINGS: SeasonalThemeSettings = {
  mode: 'auto',
  manualSeason: 'winter',
  enableEffects: true,
};

export interface SeasonVisualMeta {
  id: SeasonId;
  label: string;
  monthsLabel: string;
  effectLabel: string;
  swatchHex: string;
  secondaryHex: string;
  description: string;
}

export const SEASON_META: Record<SeasonId, SeasonVisualMeta> = {
  spring: {
    id: 'spring',
    label: 'بهار',
    monthsLabel: 'فروردین تا خرداد',
    effectLabel: 'شکوفه‌های لطیف',
    swatchHex: '#059669',
    secondaryHex: '#F472B6',
    description: 'سبز بهاری و شکوفه‌های خیلی محو و آرام',
  },
  summer: {
    id: 'summer',
    label: 'تابستان',
    monthsLabel: 'تیر تا شهریور',
    effectLabel: 'درخشش آفتاب',
    swatchHex: '#0284C7',
    secondaryHex: '#38BDF8',
    description: 'آبی اقیانوسی خنک با نور ملایم خورشید',
  },
  autumn: {
    id: 'autumn',
    label: 'پاییز',
    monthsLabel: 'مهر تا آذر',
    effectLabel: 'برگ‌های پاییزی',
    swatchHex: '#D97706',
    secondaryHex: '#F59E0B',
    description: 'نارنجی کهربایی و برگ‌های ظریف پاییزی',
  },
  winter: {
    id: 'winter',
    label: 'زمستان',
    monthsLabel: 'دی تا اسفند',
    effectLabel: 'برف ریز و سبک',
    swatchHex: '#2563EB',
    secondaryHex: '#94A3B8',
    description: 'آبی یخی و نقره‌ای مدرن با برف خیلی ریز',
  },
};

function persianDigitsToAscii(input: string): string {
  const map: Record<string, string> = {
    '۰': '0',
    '۱': '1',
    '۲': '2',
    '۳': '3',
    '۴': '4',
    '۵': '5',
    '۶': '6',
    '۷': '7',
    '۸': '8',
    '۹': '9',
    '٠': '0',
    '١': '1',
    '٢': '2',
    '٣': '3',
    '٤': '4',
    '٥': '5',
    '٦': '6',
    '٧': '7',
    '٨': '8',
    '٩': '9',
  };
  return input.replace(/[۰-۹٠-٩]/g, (ch) => map[ch] ?? ch);
}

export function detectPersianMonth(date: Date = new Date()): number {
  try {
    const formatted = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      month: 'numeric',
    }).format(date);
    const parsed = Number.parseInt(persianDigitsToAscii(formatted), 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 12) {
      return parsed;
    }
  } catch {
    // fallback below if Persian calendar locale is unavailable
  }
  // Approximate Gregorian-to-Persian season fallback
  const gm = date.getMonth() + 1;
  if (gm >= 4 && gm <= 6) return 2;
  if (gm >= 7 && gm <= 9) return 5;
  if (gm >= 10 && gm <= 12) return 8;
  return 11;
}

export function detectPersianSeason(date: Date = new Date()): SeasonId {
  const month = detectPersianMonth(date);
  if (month >= 1 && month <= 3) return 'spring';
  if (month >= 4 && month <= 6) return 'summer';
  if (month >= 7 && month <= 9) return 'autumn';
  return 'winter';
}

export function resolveActiveSeason(
  settings: SeasonalThemeSettings,
  date: Date = new Date()
): SeasonId | null {
  if (settings.mode === 'off') return null;
  if (settings.mode === 'manual') {
    return SEASON_IDS.includes(settings.manualSeason)
      ? settings.manualSeason
      : detectPersianSeason(date);
  }
  return detectPersianSeason(date);
}
