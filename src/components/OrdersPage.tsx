import { useState } from 'react';
import {
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { formatOrderDateFa } from '../data/discounts';
import type { Order, OrderStatus } from '../types/store';
import {
  formatPriceToman,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/format';

interface OrdersPageProps {
  orders: Order[];
  onTrackOrder: (trackingCode: string, mobile: string) => Promise<Order>;
  onBackHome: () => void;
}

function getStatusDisplay(status: OrderStatus) {
  if (status === 'تحویل داده شده') {
    return {
      text: 'تحویل داده شده',
      className: 'text-emerald-700',
      Icon: PackageCheck,
    };
  }
  if (status === 'ارسال شده') {
    return {
      text: 'ارسال شده',
      className: 'text-blue-700',
      Icon: Truck,
    };
  }
  if (status === 'در حال آماده‌سازی') {
    return {
      text: 'در حال آماده‌سازی',
      className: 'text-amber-700',
      Icon: Box,
    };
  }
  return {
    text: 'در حال بررسی',
    className: 'text-slate-700',
    Icon: Clock,
  };
}

export function OrdersPage({
  orders,
  onTrackOrder,
  onBackHome,
}: OrdersPageProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    orders[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPostalId, setCopiedPostalId] = useState<string | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [isTracking, setIsTracking] = useState(false);
  const [trackFeedback, setTrackFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = toEnglishDigits(trackCode).trim().toUpperCase();
    const cleanMobile = toEnglishDigits(trackMobile).replace(/[\s-]/g, '');
    if (!cleanCode || !/^09\d{9}$/.test(cleanMobile)) {
      setTrackFeedback({
        type: 'error',
        text: 'لطفاً کد رهگیری سفارش و شماره موبایل ۱۱ رقمی ثبت‌شده را وارد کنید.',
      });
      return;
    }
    setIsTracking(true);
    setTrackFeedback(null);
    try {
      const found = await onTrackOrder(cleanCode, cleanMobile);
      setExpandedId(found.id);
      setTrackFeedback({
        type: 'success',
        text: `سفارش ${found.trackingCode} پیدا شد و به لیست زیر اضافه گردید.`,
      });
      setTrackCode('');
    } catch (err) {
      setTrackFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'سفارشی با این مشخصات پیدا نشد.',
      });
    } finally {
      setIsTracking(false);
    }
  };

  const handleCopy = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopiedId(order.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyPostal = async (orderId: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedPostalId(orderId);
      window.setTimeout(() => setCopiedPostalId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Breadcrumb */}
      <nav
        aria-label="مسیر صفحه"
        className="flex items-center gap-1.5 text-xs sm:text-sm text-slate-500"
      >
        <button
          type="button"
          onClick={onBackHome}
          className="hover:text-blue-600 transition-colors cursor-pointer"
        >
          صفحه اصلی
        </button>
        <ChevronLeft className="w-3.5 h-3.5 text-slate-300 shrink-0" />
        <span className="text-slate-800 font-medium">سفارش‌های من</span>
      </nav>

      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">سفارش‌های من</h1>
          <p className="text-sm text-slate-500">
            پیگیری کد رهگیری، جزئیات خرید و وضعیت ارسال سفارش‌های ثبت‌شده.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackHome}
          className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>ادامه خرید</span>
        </button>
      </div>

      {/* Live Order Tracking Form */}
      <form
        onSubmit={handleTrackSubmit}
        className="bg-white rounded-2xl border border-slate-200/90 p-4 sm:p-5 space-y-3"
      >
        <div className="space-y-0.5">
          <h2 className="text-sm font-bold text-slate-900">
            پیگیری سفارش با کد رهگیری
          </h2>
          <p className="text-xs text-slate-500">
            اگر با گوشی یا مرورگر دیگری خرید کرده‌اید، کد رهگیری و شماره موبایل را وارد کنید.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            dir="ltr"
            value={trackCode}
            onChange={(e) => setTrackCode(e.target.value)}
            placeholder="CL-12345678"
            aria-label="کد رهگیری سفارش"
            className="sm:col-span-5 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <input
            type="tel"
            dir="ltr"
            inputMode="numeric"
            value={trackMobile}
            onChange={(e) => setTrackMobile(e.target.value)}
            placeholder="09123456789"
            aria-label="شماره موبایل سفارش"
            className="sm:col-span-4 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left text-slate-900 tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isTracking}
            className="sm:col-span-3 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{isTracking ? 'در حال جستجو...' : 'پیگیری سفارش'}</span>
          </button>
        </div>
        {trackFeedback && (
          <p
            className={`text-xs font-medium ${
              trackFeedback.type === 'success'
                ? 'text-emerald-700'
                : 'text-rose-600'
            }`}
          >
            {trackFeedback.text}
          </p>
        )}
      </form>

      {/* Orders List */}
      {orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/90 py-16 px-6 text-center flex flex-col items-center gap-3">
          <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
            <ClipboardList className="w-6 h-6" strokeWidth={1.6} />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            هنوز سفارشی ثبت نکرده‌اید
          </h2>
          <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
            پس از افزودن کالا به سبد خرید و تکمیل فرم ارسال، کد رهگیری و وضعیت سفارش شما در همین صفحه نمایش داده می‌شود.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-2 h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            مشاهده محصولات فروشگاه
          </button>
        </div>
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => {
            const isExpanded = expandedId === order.id;
            const statusInfo = getStatusDisplay(order.status);
            const StatusIcon = statusInfo.Icon;

            return (
              <li
                key={order.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
              >
                <div className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">کد رهگیری:</span>
                      <span
                        dir="ltr"
                        className="text-sm sm:text-base font-bold text-blue-950 tabular-nums"
                      >
                        {order.trackingCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(order)}
                        aria-label="کپی کد رهگیری"
                        className="p-1.5 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        {copiedId === order.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div
                      className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold ${statusInfo.className}`}
                    >
                      <StatusIcon className="w-4 h-4" strokeWidth={1.85} />
                      <span>{statusInfo.text}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs sm:text-sm">
                    <span className="text-slate-500">
                      {formatOrderDateFa(order.createdAt)}
                    </span>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-slate-900 tabular-nums">
                        {formatPriceToman(order.totalAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : order.id)
                        }
                        className="text-xs sm:text-sm font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <span>{isExpanded ? 'بستن جزئیات' : 'مشاهده جزئیات'}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 py-4 bg-slate-50 border-t border-slate-200/80 space-y-4 text-xs sm:text-sm">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-500">
                        اقلام سفارش
                      </p>
                      <ul className="divide-y divide-slate-200/60">
                        {order.items.map((item) => (
                          <li
                            key={`${item.productId}-${item.colorName}-${item.selectedModel}`}
                            className="py-2 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900">
                                {item.productName}{' '}
                                <span className="text-slate-500 font-normal">
                                  × {toPersianDigits(item.quantity)}
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.colorName} · {item.selectedModel}
                              </p>
                            </div>
                            <span className="tabular-nums font-medium text-slate-800 whitespace-nowrap">
                              {formatPriceToman(item.unitPrice * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {order.discountCode && order.discountAmount > 0 && (
                      <div className="flex items-center justify-between text-xs text-emerald-700 pt-2 border-t border-slate-200/70">
                        <span>تخفیف اعمال‌شده ({order.discountCode})</span>
                        <span className="tabular-nums font-medium">
                          − {formatPriceToman(order.discountAmount)}
                        </span>
                      </div>
                    )}

                    {order.shipping && (
                      <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <span className="text-slate-400">روش ارسال:</span>{' '}
                            <span className="font-semibold text-slate-800">
                              {order.shipping.methodTitle}
                            </span>
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              order.shipping.isFree
                                ? 'text-emerald-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {order.shipping.isFree
                              ? 'ارسال رایگان'
                              : formatPriceToman(order.shipping.cost)}
                          </span>
                        </div>

                        {order.shipping.postalTrackingCode && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-blue-900">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <Truck className="w-4 h-4 text-blue-600 shrink-0" />
                              <span>کد رهگیری پستی / تیپاکس:</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                dir="ltr"
                                className="font-bold tabular-nums tracking-wide"
                              >
                                {order.shipping.postalTrackingCode}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyPostal(
                                    order.id,
                                    order.shipping!.postalTrackingCode!
                                  )
                                }
                                aria-label="کپی کد رهگیری پستی"
                                className="p-1 rounded bg-white border border-blue-200 hover:bg-blue-100 text-blue-700 cursor-pointer"
                              >
                                {copiedPostalId === order.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {order.payment && (
                      <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            <span className="text-slate-400">روش پرداخت:</span>{' '}
                            <span className="font-semibold text-slate-800">
                              {order.payment.methodTitle}
                            </span>
                            {order.payment.installmentCount > 1 && (
                              <span className="text-slate-500 tabular-nums">
                                {' '}
                                ({toPersianDigits(
                                  order.payment.installmentCount
                                )}{' '}
                                قسط)
                              </span>
                            )}
                          </span>
                          <span className="font-medium text-blue-700">
                            {order.payment.status}
                          </span>
                        </div>
                        {order.payment.receiptRef && (
                          <p>
                            <span className="text-slate-400">
                              شماره پیگیری واریز:
                            </span>{' '}
                            <span
                              dir="ltr"
                              className="font-semibold text-slate-800 tabular-nums"
                            >
                              {order.payment.receiptRef}
                            </span>
                          </p>
                        )}
                        {order.payment.receiptImageUrl && (
                          <img
                            src={order.payment.receiptImageUrl}
                            alt="تصویر فیش واریزی"
                            className="w-28 h-28 rounded-lg object-cover border border-slate-200"
                          />
                        )}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 space-y-1">
                      <p>
                        <span className="text-slate-400">گیرنده:</span>{' '}
                        {order.customer.fullName} ·{' '}
                        <span dir="ltr" className="tabular-nums">
                          {toPersianDigits(order.customer.mobile)}
                        </span>
                      </p>
                      <p>
                        <span className="text-slate-400">آدرس:</span>{' '}
                        {order.customer.address} (کد پستی:{' '}
                        <span className="tabular-nums">
                          {toPersianDigits(order.customer.postalCode)}
                        </span>
                        )
                      </p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
