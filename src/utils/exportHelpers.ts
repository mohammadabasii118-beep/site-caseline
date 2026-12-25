import type { Order, StoreBackupPayload } from '../types/store';
import { formatOrderDateFa } from '../data/discounts';

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '').replace(/"/g, '""');
  // Prevent Excel formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe}"`;
}

export function exportOrdersToCsv(orders: Order[]): void {
  const headers = [
    'کد سفارش',
    'کد رهگیری پستی/تیپاکس',
    'تاریخ ثبت',
    'وضعیت سفارش',
    'نام مشتری',
    'موبایل',
    'کد پستی',
    'آدرس',
    'اقلام سفارش',
    'روش ارسال',
    'هزینه ارسال (تومان)',
    'روش پرداخت',
    'وضعیت پرداخت',
    'کد تخفیف',
    'مبلغ تخفیف (تومان)',
    'جمع کالاها (تومان)',
    'مبلغ کل (تومان)',
  ];

  const rows = orders.map((order) => {
    const itemsSummary = order.items
      .map(
        (item) =>
          `${item.productName} (${item.colorName} - ${item.selectedModel}) × ${item.quantity}`
      )
      .join(' | ');

    return [
      order.trackingCode,
      order.shipping?.postalTrackingCode || '',
      formatOrderDateFa(order.createdAt),
      order.status,
      order.customer.fullName,
      order.customer.mobile,
      order.customer.postalCode,
      order.customer.address,
      itemsSummary,
      order.shipping?.methodTitle || 'ثبت نشده',
      order.shipping ? (order.shipping.isFree ? 0 : order.shipping.cost) : 0,
      order.payment?.methodTitle || '',
      order.payment?.status || '',
      order.discountCode || '',
      order.discountAmount || 0,
      order.subtotal || 0,
      order.totalAmount || 0,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  // Add UTF-8 BOM so Microsoft Excel reads Persian text properly
  const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join(
    '\r\n'
  )}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `caseline-orders-${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportStoreBackupJson(payload: StoreBackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `caseline-backup-${today}.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseAndValidateBackupJson(rawText: string): {
  data?: StoreBackupPayload;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<StoreBackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'ساختار فایل پشتیبان نامعتبر است.' };
    }
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
      return {
        error:
          'این فایل مربوط به نسخه پشتیبان کیس لاین نیست (بخش محصولات یا سفارش‌ها پیدا نشد).',
      };
    }
    return { data: parsed as StoreBackupPayload };
  } catch {
    return { error: 'فایل انتخاب‌شده JSON معتبر نیست یا آسیب دیده است.' };
  }
}
