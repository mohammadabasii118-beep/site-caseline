import { useEffect } from 'react';
import { Printer, X } from 'lucide-react';
import { formatOrderDateFa } from '../../data/discounts';
import type { FooterSettings, Order } from '../../types/store';
import { formatPriceToman, toPersianDigits } from '../../utils/format';

interface InvoicePrintModalProps {
  order: Order | null;
  footerSettings: FooterSettings;
  onClose: () => void;
}

export function InvoicePrintModal({
  order,
  footerSettings,
  onClose,
}: InvoicePrintModalProps) {
  useEffect(() => {
    if (!order) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`فاکتور سفارش ${order.trackingCode}`}
      onClick={onClose}
      className="admin-backdrop-in fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="admin-modal-pop w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 dark:border-white/[0.12] overflow-hidden my-auto"
      >
        {/* Top Action Bar (hidden on print) */}
        <div className="caseline-no-print px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#111827] flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            پیش‌نمایش فاکتور فروش
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 rounded-xl bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>چاپ / ذخیره PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن پیش‌نمایش فاکتور"
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] text-slate-600 dark:text-slate-200 flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Area */}
        <div className="caseline-invoice-print p-6 sm:p-10 space-y-7 text-slate-900">
          {/* Brand Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-blue-900">
            <div className="space-y-1">
              <div className="text-2xl font-bold text-slate-900">
                کیس <span className="text-blue-600">لاین</span>
              </div>
              <p className="text-xs text-slate-500">
                فروشگاه تخصصی لوازم جانبی موبایل
              </p>
              {footerSettings.phone && (
                <p className="text-xs text-slate-500 tabular-nums" dir="ltr">
                  {footerSettings.phone}
                </p>
              )}
            </div>

            <div className="text-right sm:text-left space-y-1 text-xs sm:text-sm">
              <h1 className="text-lg font-bold text-blue-900">فاکتور فروش</h1>
              <p>
                <span className="text-slate-500">شماره فاکتور:</span>{' '}
                <span dir="ltr" className="font-bold tabular-nums">
                  {order.trackingCode}
                </span>
              </p>
              <p>
                <span className="text-slate-500">تاریخ ثبت:</span>{' '}
                <span>{formatOrderDateFa(order.createdAt)}</span>
              </p>
              <p>
                <span className="text-slate-500">وضعیت:</span>{' '}
                <span className="font-semibold">{order.status}</span>
              </p>
            </div>
          </div>

          {/* Customer & Shipping Box */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:text-sm">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-500">مشخصات خریدار</p>
              <p className="font-semibold text-slate-900">
                {order.customer.fullName}
              </p>
              <p className="text-slate-600">
                موبایل:{' '}
                <span dir="ltr" className="tabular-nums font-medium">
                  {toPersianDigits(order.customer.mobile)}
                </span>
              </p>
              <p className="text-slate-600">
                کد پستی:{' '}
                <span className="tabular-nums font-medium">
                  {toPersianDigits(order.customer.postalCode)}
                </span>
              </p>
              <p className="text-slate-600 leading-relaxed">
                آدرس: {order.customer.address}
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-slate-500">
                اطلاعات ارسال و پرداخت
              </p>
              <p className="text-slate-700">
                روش ارسال:{' '}
                <strong className="text-slate-900">
                  {order.shipping?.methodTitle || 'ثبت نشده'}
                </strong>
              </p>
              {order.shipping?.postalTrackingCode && (
                <p className="text-slate-700">
                  کد رهگیری پستی / تیپاکس:{' '}
                  <strong dir="ltr" className="tabular-nums text-blue-900">
                    {order.shipping.postalTrackingCode}
                  </strong>
                </p>
              )}
              {order.payment && (
                <>
                  <p className="text-slate-700">
                    روش پرداخت:{' '}
                    <strong className="text-slate-900">
                      {order.payment.methodTitle}
                    </strong>
                  </p>
                  <p className="text-slate-600">
                    وضعیت پرداخت: {order.payment.status}
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">#</th>
                  <th className="py-2.5 px-3 font-semibold">شرح کالا</th>
                  <th className="py-2.5 px-3 font-semibold">تعداد</th>
                  <th className="py-2.5 px-3 font-semibold">قیمت واحد</th>
                  <th className="py-2.5 px-3 font-semibold text-left">
                    مبلغ کل
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items.map((item, idx) => (
                  <tr key={`${item.productId}-${item.colorName}-${item.selectedModel}`}>
                    <td className="py-2.5 px-3 tabular-nums text-slate-500">
                      {toPersianDigits(idx + 1)}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-900">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {item.colorName} · {item.selectedModel}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {toPersianDigits(item.quantity)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                      {formatPriceToman(item.unitPrice)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-semibold text-left whitespace-nowrap">
                      {formatPriceToman(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>جمع کالاها</span>
                <span className="tabular-nums font-medium text-slate-900">
                  {formatPriceToman(order.subtotal)}
                </span>
              </div>
              {order.discountCode && order.discountAmount > 0 && (
                <div className="flex items-center justify-between text-emerald-700">
                  <span>تخفیف ({order.discountCode})</span>
                  <span className="tabular-nums font-medium">
                    − {formatPriceToman(order.discountAmount)}
                  </span>
                </div>
              )}
              {order.shipping && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>هزینه ارسال ({order.shipping.methodTitle})</span>
                  <span className="tabular-nums font-medium text-slate-900">
                    {order.shipping.isFree
                      ? 'رایگان'
                      : formatPriceToman(order.shipping.cost)}
                  </span>
                </div>
              )}
              <div className="pt-2.5 border-t-2 border-slate-900 flex items-center justify-between text-base font-bold text-blue-950">
                <span>جمع کل قابل پرداخت</span>
                <span className="tabular-nums">
                  {formatPriceToman(order.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-4 border-t border-slate-200 text-center text-[11px] text-slate-500 space-y-1">
            <p>از خرید شما از فروشگاه «کیس لاین» سپاسگزاریم.</p>
            {footerSettings.address && <p>{footerSettings.address}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
