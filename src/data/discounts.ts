import type { DiscountRule } from '../types/store';

export const DISCOUNT_CODES: DiscountRule[] = [
  {
    code: 'CASELINE10',
    type: 'percent',
    value: 10,
    label: '۱۰٪ تخفیف روی جمع سبد خرید',
  },
  {
    code: 'WELCOME',
    type: 'fixed',
    value: 50000,
    label: '۵۰٬۰۰۰ تومان تخفیف خرید اول',
  },
];

export function findDiscountRule(rawCode: string): DiscountRule | null {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return null;
  return DISCOUNT_CODES.find((rule) => rule.code === normalized) || null;
}

export function calculateDiscountAmount(
  subtotal: number,
  rule: DiscountRule | null
): number {
  if (!rule || subtotal <= 0) return 0;
  if (rule.type === 'percent') {
    return Math.min(subtotal, Math.round((subtotal * rule.value) / 100));
  }
  return Math.min(subtotal, rule.value);
}

export function generateTrackingCode(): string {
  const digits = Math.floor(100000 + Math.random() * 900000);
  const timePart = String(Date.now()).slice(-2);
  return `CL-${timePart}${digits}`;
}

export function formatOrderDateFa(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}
