const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

export function parsePriceInput(value: string): number | null {
  const cleaned = toEnglishDigits(value).replace(/[^\d]/g, '');
  if (!cleaned) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function formatNumberFa(value: number): string {
  const withSeparators = value.toLocaleString('en-US').replace(/,/g, '٬');
  return toPersianDigits(withSeparators);
}

export function formatPriceToman(price: number): string {
  return `${formatNumberFa(price)} تومان`;
}

export function getStockLabel(stock: number): {
  text: string;
  tone: 'available' | 'low' | 'out';
} {
  if (stock <= 0) {
    return { text: 'ناموجود', tone: 'out' };
  }
  if (stock <= 4) {
    return { text: `موجود · ${toPersianDigits(stock)} عدد`, tone: 'low' };
  }
  return { text: 'موجود در انبار', tone: 'available' };
}
