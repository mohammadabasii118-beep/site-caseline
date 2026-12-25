import type { DiscountRule } from '../types/store';

export const DISCOUNT_CODES: DiscountRule[] = [
  {
    id: 'code-caseline10',
    code: 'CASELINE10',
    type: 'percent',
    value: 10,
    label: '۱۰٪ تخفیف روی جمع سبد خرید',
    enabled: true,
    expiresAt: '',
    maxUses: null,
    usedCount: 0,
  },
  {
    id: 'code-welcome',
    code: 'WELCOME',
    type: 'fixed',
    value: 50000,
    label: '۵۰٬۰۰۰ تومان تخفیف خرید اول',
    enabled: true,
    expiresAt: '',
    maxUses: null,
    usedCount: 0,
  },
];

export function isDiscountExpired(rule: DiscountRule): boolean {
  if (!rule.expiresAt) return false;
  const endOfDay = new Date(`${rule.expiresAt}T23:59:59`);
  if (Number.isNaN(endOfDay.getTime())) return false;
  return Date.now() > endOfDay.getTime();
}

export function isDiscountExhausted(rule: DiscountRule): boolean {
  if (typeof rule.maxUses !== 'number' || rule.maxUses <= 0) return false;
  return (rule.usedCount ?? 0) >= rule.maxUses;
}

export function validateDiscountRule(
  rawCode: string,
  rules: DiscountRule[] = DISCOUNT_CODES
): { rule: DiscountRule | null; error: string | null } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { rule: null, error: 'لطفاً کد تخفیف را وارد کنید.' };
  }
  const found = rules.find((rule) => rule.code.toUpperCase() === normalized);
  if (!found) {
    return { rule: null, error: 'کد تخفیف واردشده معتبر نیست.' };
  }
  if (found.enabled === false) {
    return { rule: null, error: 'این کد تخفیف در حال حاضر غیرفعال است.' };
  }
  if (isDiscountExpired(found)) {
    return { rule: null, error: 'تاریخ انقضای این کد تخفیف به پایان رسیده است.' };
  }
  if (isDiscountExhausted(found)) {
    return { rule: null, error: 'ظرفیت استفاده از این کد تخفیف تکمیل شده است.' };
  }
  return { rule: found, error: null };
}

export function findDiscountRule(
  rawCode: string,
  rules: DiscountRule[] = DISCOUNT_CODES
): DiscountRule | null {
  return validateDiscountRule(rawCode, rules).rule;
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
