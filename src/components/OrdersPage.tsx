import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  ImagePlus,
  PackageCheck,
  Search,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { formatOrderDateFa } from '../data/discounts';
import type { Order, OrderPaymentStatus, OrderStatus } from '../types/store';
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  CARD_TO_CARD_REQUIRED_HINT,
  formatPriceToman,
  normalizeReceiptRef,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/format';
import { compressImageToBase64 } from '../utils/imageCompress';

interface OrdersPageProps {
  orders: Order[];
  onTrackOrder: (trackingCode: string, mobile: string) => Promise<Order>;
  onResubmitReceipt: (
    order: Order,
    payload: { receiptRef?: string; receiptImageUrl?: string }
  ) => Promise<Order>;
  onBackHome: () => void;
}

function getStatusDisplay(status: OrderStatus) {
  if (status === 'لغو شده') {
    return {
      text: 'لغو شده',
      className:
        'text-rose-700 bg-rose-50 border border-rose-200/80 px-2.5 py-1 rounded-full',
      Icon: XCircle,
    };
  }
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

function getPaymentBadge(status: OrderPaymentStatus) {
  if (status === 'پرداخت تایید شده') {
    return {
      label: 'پرداخت تایید شده',
      className: 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
    };
  }
  if (status === 'رسید رد شد') {
    return {
      label: 'رسید رد شد',
      className: 'bg-rose-50 text-rose-700 border border-rose-200/80',
    };
  }
  if (status === 'در انتظار تایید رسید کارت‌به‌کارت') {
    return {
      label: 'در انتظار تایید رسید',
      className: 'bg-amber-50 text-amber-800 border border-amber-200/80',
    };
  }
  if (status === 'در انتظار پرداخت در محل') {
    return {
      label: 'در انتظار پرداخت در محل',
      className: 'bg-slate-100 text-slate-700 border border-slate-200',
    };
  }
  return {
    label: status,
    className: 'bg-blue-50 text-blue-700 border border-blue-200/80',
  };
}

export function OrdersPage({
  orders,
  onTrackOrder,
  onResubmitReceipt,
  onBackHome,
}: OrdersPageProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    orders[0]?.id ?? null
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPostalId, setCopiedPostalId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Resubmit rejected card-to-card receipt state
  const [resubmitOrder, setResubmitOrder] = useState<Order | null>(null);
  const [resubmitRef, setResubmitRef] = useState('');
  const [resubmitImageUrl, setResubmitImageUrl] = useState('');
  const [resubmitError, setResubmitError] = useState<string | null>(null);
  const [isCompressingResubmit, setIsCompressingResubmit] = useState(false);
  const [isSubmittingResubmit, setIsSubmittingResubmit] = useState(false);
  const resubmitFileRef = useRef<HTMLInputElement | null>(null);

  const [trackCode, setTrackCode] = useState('');
  const [trackMobile, setTrackMobile] = useState('');
  const [isTracking, setIsTracking] = useState(false);
  const [trackFeedback, setTrackFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!lightboxImage && !resubmitOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImage(null);
        if (!isSubmittingResubmit) setResubmitOrder(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage, resubmitOrder, isSubmittingResubmit]);

  const openResubmitModal = (order: Order) => {
    setResubmitOrder(order);
    setResubmitRef(order.payment?.receiptRef ?? '');
    setResubmitImageUrl('');
    setResubmitError(null);
  };

  const handleResubmitFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (
      (!ALLOWED_RECEIPT_MIME_TYPES.has(file.type.toLowerCase()) && !extOk) ||
      (file.type && !ALLOWED_RECEIPT_MIME_TYPES.has(file.type.toLowerCase()))
    ) {
      setResubmitError(
        'فرمت تصویر فیش معتبر نیست. لطفاً فقط JPG، PNG یا WebP انتخاب کنید.'
      );
      if (resubmitFileRef.current) resubmitFileRef.current.value = '';
      return;
    }
    setResubmitError(null);
    setIsCompressingResubmit(true);
    try {
      const compressed = await compressImageToBase64(file);
      setResubmitImageUrl(compressed.dataUrl);
    } catch (err) {
      setResubmitError(
        err instanceof Error ? err.message : 'خطا در بارگذاری تصویر فیش.'
      );
    } finally {
      setIsCompressingResubmit(false);
      if (resubmitFileRef.current) resubmitFileRef.current.value = '';
    }
  };

  const trimmedResubmitRef = resubmitRef.trim();
  const normalizedResubmitRef = normalizeReceiptRef(trimmedResubmitRef);
  const resubmitRefInvalid =
    trimmedResubmitRef.length > 0 && !normalizedResubmitRef;
  const canSubmitResubmit =
    !resubmitRefInvalid &&
    (resubmitImageUrl.length > 0 || Boolean(normalizedResubmitRef));

  const handleResubmitSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resubmitOrder) return;
    if (resubmitRefInvalid) {
      setResubmitError(
        'کد پیگیری باید فقط شامل عدد (فارسی یا انگلیسی) و حداقل ۴ رقم بدون فاصله باشد.'
      );
      return;
    }
    if (!resubmitImageUrl && !normalizedResubmitRef) {
      setResubmitError(CARD_TO_CARD_REQUIRED_HINT);
      return;
    }
    setIsSubmittingResubmit(true);
    setResubmitError(null);
    try {
      await onResubmitReceipt(resubmitOrder, {
        receiptRef: normalizedResubmitRef ?? undefined,
        receiptImageUrl: resubmitImageUrl || undefined,
      });
      setResubmitOrder(null);
      setResubmitRef('');
      setResubmitImageUrl('');
    } catch (err) {
      setResubmitError(
        err instanceof Error ? err.message : 'خطا در ارسال مجدد رسید.'
      );
    } finally {
      setIsSubmittingResubmit(false);
    }
  };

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
            const paymentBadge = order.payment
              ? getPaymentBadge(order.payment.status)
              : null;
            const needsResubmit =
              order.status !== 'لغو شده' &&
              order.payment?.methodId === 'card_to_card' &&
              order.payment?.status === 'رسید رد شد';

            return (
              <li
                key={order.id}
                className={`rounded-2xl border bg-white overflow-hidden ${
                  order.status === 'لغو شده'
                    ? 'border-rose-200'
                    : needsResubmit
                    ? 'border-rose-300'
                    : 'border-slate-200'
                }`}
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

                  {/* Payment Badge & Quick Action Banner */}
                  {(paymentBadge || order.status === 'لغو شده') && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {paymentBadge && (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${paymentBadge.className}`}
                          >
                            {paymentBadge.label}
                          </span>
                        )}
                      </div>
                      {needsResubmit && (
                        <button
                          type="button"
                          onClick={() => openResubmitModal(order)}
                          className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          ارسال مجدد رسید / اصلاح شماره پیگیری
                        </button>
                      )}
                    </div>
                  )}

                  {order.status === 'لغو شده' && order.cancelReason && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                      <span>
                        <strong>دلیل لغو سفارش:</strong> {order.cancelReason}
                      </span>
                    </div>
                  )}

                  {needsResubmit && order.payment?.rejectionReason && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3 py-2 text-xs text-rose-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                      <span>
                        <strong>دلیل رد رسید:</strong>{' '}
                        {order.payment.rejectionReason}
                      </span>
                    </div>
                  )}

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
                        {order.items.map((item) => {
                          const variantText = [
                            item.colorName,
                            item.selectedModel,
                            item.selectedDesign,
                          ]
                            .filter(Boolean)
                            .join(' · ');
                          return (
                            <li
                              key={`${item.productId}-${item.colorName}-${item.selectedModel}-${item.selectedDesign || ''}`}
                              className="py-2 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-medium text-slate-900">
                                  {item.productName}{' '}
                                  <span className="text-slate-500 font-normal">
                                    × {toPersianDigits(item.quantity)}
                                  </span>
                                </p>
                                {variantText && (
                                  <p className="text-xs text-slate-500">
                                    {variantText}
                                  </p>
                                )}
                              </div>
                              <span className="tabular-nums font-medium text-slate-800 whitespace-nowrap">
                                {formatPriceToman(item.unitPrice * item.quantity)}
                              </span>
                            </li>
                          );
                        })}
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
                          {paymentBadge && (
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${paymentBadge.className}`}
                            >
                              {paymentBadge.label}
                            </span>
                          )}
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
                        {order.payment.rejectionReason && (
                          <p className="text-rose-700 font-medium">
                            دلیل رد رسید: {order.payment.rejectionReason}
                          </p>
                        )}
                        {order.payment.receiptImageUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setLightboxImage(order.payment!.receiptImageUrl!)
                            }
                            aria-label="بزرگ‌نمایی تصویر فیش واریزی"
                            className="group relative inline-block rounded-lg overflow-hidden border border-slate-200 hover:border-blue-400 cursor-zoom-in"
                          >
                            <img
                              src={order.payment.receiptImageUrl}
                              alt="تصویر فیش واریزی"
                              className="w-28 h-28 object-cover"
                            />
                          </button>
                        )}
                        {needsResubmit && (
                          <div>
                            <button
                              type="button"
                              onClick={() => openResubmitModal(order)}
                              className="h-9 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              ارسال مجدد رسید / اصلاح شماره پیگیری
                            </button>
                          </div>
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

      {/* Receipt Image Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="تصویر فیش واریزی"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[80] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="بستن تصویر"
            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="تصویر بزرگ فیش واریزی"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl shadow-2xl object-contain bg-white"
          />
        </div>
      )}

      {/* Resubmit Rejected Receipt Modal */}
      {resubmitOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ارسال مجدد رسید کارت‌به‌کارت"
          onClick={() => {
            if (!isSubmittingResubmit) setResubmitOrder(null);
          }}
          className="fixed inset-0 z-[75] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
        >
          <form
            onSubmit={(e) => void handleResubmitSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  ارسال مجدد رسید پرداخت
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums" dir="ltr">
                  {resubmitOrder.trackingCode}
                </p>
              </div>
              <button
                type="button"
                disabled={isSubmittingResubmit}
                onClick={() => setResubmitOrder(null)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {resubmitOrder.payment?.rejectionReason && (
                <div className="rounded-xl bg-rose-50 border border-rose-200/80 px-3 py-2.5 text-xs text-rose-800">
                  <strong>دلیل رد قبلی:</strong>{' '}
                  {resubmitOrder.payment.rejectionReason}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="resubmit-receipt-ref"
                  className="block text-xs font-semibold text-slate-700"
                >
                  کد پیگیری جدید (فقط عدد، حداقل ۴ رقم)
                </label>
                <input
                  id="resubmit-receipt-ref"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={resubmitRef}
                  onChange={(e) => {
                    setResubmitRef(e.target.value);
                    if (resubmitError) setResubmitError(null);
                  }}
                  placeholder="مثلاً 4829 یا 123456789"
                  className={`w-full h-10 px-3 rounded-lg border text-sm text-left tabular-nums focus:bg-white focus:outline-none ${
                    resubmitRefInvalid
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                      : 'border-slate-200 bg-slate-50 focus:border-blue-600'
                  }`}
                />
                {resubmitRefInvalid && (
                  <p className="text-[11px] text-rose-600">
                    کد پیگیری باید فقط شامل عدد فارسی یا انگلیسی (حداقل ۴ رقم، بدون فاصله) باشد.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  تصویر جدید فیش واریزی (JPG، PNG یا WebP)
                </p>
                <input
                  ref={resubmitFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleResubmitFileChange(e)}
                  className="hidden"
                />
                {resubmitImageUrl ? (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 flex items-center gap-3">
                    <img
                      src={resubmitImageUrl}
                      alt="تصویر جدید فیش واریزی"
                      className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                    />
                    <span className="text-xs text-emerald-700 font-medium flex-1">
                      تصویر جدید آماده ارسال است.
                    </span>
                    <button
                      type="button"
                      onClick={() => setResubmitImageUrl('')}
                      aria-label="حذف تصویر"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCompressingResubmit}
                    onClick={() => resubmitFileRef.current?.click()}
                    className="w-full h-10 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-blue-500 hover:bg-blue-50/40 text-slate-600 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {isCompressingResubmit
                        ? 'در حال فشرده‌سازی تصویر...'
                        : 'آپلود تصویر جدید فیش واریزی'}
                    </span>
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2">
                {CARD_TO_CARD_REQUIRED_HINT}
              </p>

              {resubmitError && (
                <p className="text-xs text-rose-600 font-medium">
                  {resubmitError}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
              <button
                type="submit"
                disabled={
                  !canSubmitResubmit ||
                  isSubmittingResubmit ||
                  isCompressingResubmit
                }
                className="flex-1 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
              >
                {isSubmittingResubmit ? 'در حال ارسال...' : 'ارسال مجدد رسید'}
              </button>
              <button
                type="button"
                disabled={isSubmittingResubmit}
                onClick={() => setResubmitOrder(null)}
                className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
