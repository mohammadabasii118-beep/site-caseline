import { useEffect, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Copy,
  PackageCheck,
  Truck,
  X,
} from 'lucide-react';
import { formatOrderDateFa } from '../data/discounts';
import type { Order, OrderStatus } from '../types/store';
import { formatPriceToman, toPersianDigits } from '../utils/format';

interface OrdersModalProps {
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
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

export function OrdersModal({ isOpen, onClose, orders }: OrdersModalProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleCopy = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(order.trackingCode);
      setCopiedId(order.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orders-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 h-16 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ClipboardList
              className="w-5 h-5 text-blue-600"
              strokeWidth={1.8}
            />
            <h2
              id="orders-modal-title"
              className="text-base font-bold text-slate-900"
            >
              سفارش‌های من
            </h2>
            <span className="text-xs text-slate-500 tabular-nums">
              ({toPersianDigits(orders.length)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره سفارش‌ها"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {orders.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                <ClipboardList className="w-6 h-6" strokeWidth={1.6} />
              </div>
              <p className="text-base font-semibold text-slate-900">
                هنوز سفارشی ثبت نکرده‌اید
              </p>
              <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
                پس از افزودن کالا به سبد خرید و تکمیل فرم ارسال، کد رهگیری و وضعیت سفارش شما در اینجا نمایش داده می‌شود.
              </p>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {orders.map((order) => {
                const isExpanded = expandedId === order.id;
                const statusInfo = getStatusDisplay(order.status);
                const StatusIcon = statusInfo.Icon;

                return (
                  <li
                    key={order.id}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                  >
                    <div className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">
                            کد رهگیری:
                          </span>
                          <span
                            dir="ltr"
                            className="text-sm font-bold text-blue-950 tabular-nums"
                          >
                            {order.trackingCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(order)}
                            aria-label="کپی کد رهگیری"
                            className="p-1 rounded-md hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                          >
                            {copiedId === order.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        <div
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusInfo.className}`}
                        >
                          <StatusIcon className="w-4 h-4" strokeWidth={1.85} />
                          <span>{statusInfo.text}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs sm:text-sm">
                        <span className="text-slate-500">
                          {formatOrderDateFa(order.createdAt)}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-slate-900 tabular-nums">
                            {formatPriceToman(order.totalAmount)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : order.id)
                            }
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <span>{isExpanded ? 'بستن جزئیات' : 'جزئیات'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200/80 space-y-3 text-xs sm:text-sm">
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
                                  {formatPriceToman(
                                    item.unitPrice * item.quantity
                                  )}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {order.discountCode && order.discountAmount > 0 && (
                          <div className="flex items-center justify-between text-xs text-emerald-700 pt-1 border-t border-slate-200/70">
                            <span>تخفیف اعمال‌شده ({order.discountCode})</span>
                            <span className="tabular-nums font-medium">
                              − {formatPriceToman(order.discountAmount)}
                            </span>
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
                                className="w-24 h-24 rounded-lg object-cover border border-slate-200"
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
      </div>
    </div>
  );
}
