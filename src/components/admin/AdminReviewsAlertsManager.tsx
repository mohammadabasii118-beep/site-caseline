import { useState } from 'react';
import {
  BellRing,
  Check,
  Copy,
  MessageSquare,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { formatOrderDateFa } from '../../data/discounts';
import type {
  ProductReview,
  ReviewStatus,
  StockAlert,
} from '../../types/store';
import { toPersianDigits } from '../../utils/format';

interface AdminReviewsAlertsManagerProps {
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  onUpdateReviewStatus: (reviewId: string, status: ReviewStatus) => void;
  onDeleteReview: (reviewId: string) => void;
  onDeleteStockAlert: (alertId: string) => void;
}

export function AdminReviewsAlertsManager({
  reviews,
  stockAlerts,
  onUpdateReviewStatus,
  onDeleteReview,
  onDeleteStockAlert,
}: AdminReviewsAlertsManagerProps) {
  const [subTab, setSubTab] = useState<'reviews' | 'alerts'>('reviews');
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | 'all'>('all');
  const [copiedAlertId, setCopiedAlertId] = useState<string | null>(null);

  const pendingCount = reviews.filter((r) => r.status === 'pending').length;
  const filteredReviews =
    statusFilter === 'all'
      ? reviews
      : reviews.filter((r) => r.status === statusFilter);

  const handleCopyMobile = async (alert: StockAlert) => {
    try {
      await navigator.clipboard.writeText(alert.mobile);
      setCopiedAlertId(alert.id);
      window.setTimeout(() => setCopiedAlertId(null), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs Header */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-2 flex flex-wrap items-center gap-1.5 w-fit">
        <button
          type="button"
          onClick={() => setSubTab('reviews')}
          className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'reviews'
              ? 'bg-blue-600 dark:bg-[#6366F1] text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>دیدگاه‌های خریداران</span>
          {pendingCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                subTab === 'reviews'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-amber-800 dark:text-amber-300'
              }`}
            >
              {toPersianDigits(pendingCount)}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('alerts')}
          className={`h-9 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
            subTab === 'alerts'
              ? 'bg-blue-600 dark:bg-[#6366F1] text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
          }`}
        >
          <BellRing className="w-4 h-4" />
          <span>درخواست‌های موجودی</span>
          {stockAlerts.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[11px] tabular-nums ${
                subTab === 'alerts'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300'
              }`}
            >
              {toPersianDigits(stockAlerts.length)}
            </span>
          )}
        </button>
      </div>

      {/* REVIEWS SUB-TAB */}
      {subTab === 'reviews' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                مدیریت نظرات و امتیازهای خریداران
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                دیدگاه‌های جدید با وضعیت «در انتظار تایید» ثبت می‌شوند و تنها پس از تایید شما روی سایت نمایش داده می‌شوند.
              </p>
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ReviewStatus | 'all')
              }
              aria-label="فیلتر وضعیت دیدگاه"
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none cursor-pointer"
            >
              <option value="all">همه دیدگاه‌ها</option>
              <option value="pending">در انتظار تایید</option>
              <option value="approved">تایید شده</option>
              <option value="rejected">رد شده</option>
            </select>
          </div>

          {filteredReviews.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              دیدگاهی با این وضعیت وجود ندارد.
            </p>
          ) : (
            <ul className="space-y-3">
              {filteredReviews.map((review) => (
                <li
                  key={review.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-white/[0.09] bg-slate-50/40 dark:bg-[#0B0F19]/50 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {review.authorName}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-xs font-medium text-blue-700 dark:text-indigo-300">
                          {review.productName}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className="w-3.5 h-3.5"
                              fill={
                                star <= review.rating ? 'currentColor' : 'none'
                              }
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          {formatOrderDateFa(review.createdAt)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-xs font-semibold ${
                        review.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : review.status === 'rejected'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {review.status === 'approved'
                        ? 'تایید شده'
                        : review.status === 'rejected'
                        ? 'رد شده'
                        : 'در انتظار تایید'}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {review.comment}
                  </p>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200/70 dark:border-white/[0.07]">
                    {review.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateReviewStatus(review.id, 'approved')
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-600 dark:bg-[#10B981] hover:bg-emerald-700 dark:hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تایید و انتشار</span>
                      </button>
                    )}

                    {review.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateReviewStatus(review.id, 'rejected')
                        }
                        className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-amber-50 hover:text-amber-800 text-slate-700 dark:text-slate-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>رد دیدگاه</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteReview(review.id)}
                      aria-label="حذف دیدگاه"
                      className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-200 dark:hover:border-rose-500/35 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* BACK-IN-STOCK ALERTS SUB-TAB */}
      {subTab === 'alerts' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 sm:p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              لیست درخواست‌های «موجود شد خبرم کن»
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              مشتریانی که برای کالاها یا رنگ/مدل‌های ناموجود شماره تماس خود را ثبت کرده‌اند.
            </p>
          </div>

          {stockAlerts.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              هنوز هیچ درخواستی برای اطلاع‌رسانی موجودی ثبت نشده است.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200/80 dark:border-white/[0.08] rounded-xl">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-[#0B0F19] text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/[0.09]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">محصول</th>
                    <th className="py-3 px-3 font-semibold">رنگ / مدل</th>
                    <th className="py-3 px-3 font-semibold">شماره موبایل</th>
                    <th className="py-3 px-3 font-semibold">تاریخ ثبت</th>
                    <th className="py-3 px-4 font-semibold text-left">
                      عملیات
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {stockAlerts.map((alert) => (
                    <tr key={alert.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.04]">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {alert.productName}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {alert.colorName} · {alert.selectedModel}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="font-semibold text-blue-900 dark:text-indigo-200 tabular-nums"
                        >
                          {toPersianDigits(alert.mobile)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 dark:text-slate-400 text-xs whitespace-nowrap">
                        {formatOrderDateFa(alert.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyMobile(alert)}
                            title="کپی شماره موبایل"
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-300 text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            {copiedAlertId === alert.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>کپی</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteStockAlert(alert.id)}
                            aria-label="حذف درخواست"
                            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:border-rose-300 hover:text-rose-600 dark:hover:text-rose-400 text-slate-500 dark:text-slate-400 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
