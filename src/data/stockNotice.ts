import type { StockNoticeSettings } from '../types/store';

export const DEFAULT_STOCK_NOTICE_SETTINGS: StockNoticeSettings = {
  enabled: true,
  title: 'توجه: استعلام موجودی قبل از خرید',
  message:
    'لطفاً قبل از ثبت نهایی سفارش، حتماً موجودی کالا را از طریق پیج اینستاگرام، تلگرام یا تماس تلفنی استعلام بگیرید.',
  instagramUrl: '',
  telegramUrl: '',
  phoneNumber: '',
  displayMode: 'modal',
};

function ensureSafeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function resolveInstagramHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return ensureSafeHttpUrl(trimmed);
  if (trimmed.includes(':')) return '';
  if (/^(?:www\.)?instagram\.com\//i.test(trimmed)) {
    return ensureSafeHttpUrl(`https://${trimmed}`);
  }
  const handle = trimmed.replace(/^@+/, '');
  if (!/^[A-Za-z0-9._]{1,60}$/.test(handle)) return '';
  return `https://instagram.com/${handle}`;
}

export function resolveTelegramHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return ensureSafeHttpUrl(trimmed);
  if (trimmed.includes(':')) return '';
  if (/^(?:www\.)?t\.me\//i.test(trimmed)) {
    return ensureSafeHttpUrl(`https://${trimmed}`);
  }
  const handle = trimmed.replace(/^@+/, '');
  if (!/^[A-Za-z0-9_]{3,64}$/.test(handle)) return '';
  return `https://t.me/${handle}`;
}

export function resolveTelHref(raw: string): string {
  const digits = raw.replace(/[^0-9+]/g, '');
  return digits.length >= 4 ? `tel:${digits}` : '';
}
