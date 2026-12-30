import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Handshake,
  Search,
  ShieldCheck,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { formatOrderDateFa } from '../../data/discounts';
import type { PartnerSettings, UserRole } from '../../types/store';
import { adminApi, type AdminUserRecord } from '../../utils/api';
import {
  formatPriceToman,
  parsePriceInput,
  toEnglishDigits,
  toPersianDigits,
} from '../../utils/format';

type UserFilter = 'all' | 'user' | 'partner' | 'admin' | 'pending_request';

interface AdminUsersManagerProps {
  users: AdminUserRecord[];
  partnerSettings: PartnerSettings;
  onUsersUpdated: (users: AdminUserRecord[]) => void;
  onPartnerSettingsUpdated: (settings: PartnerSettings) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  user: 'مشتری عادی',
  partner: 'همکار',
  admin: 'ادمین',
};

const ROLE_BADGE_CLASSES: Record<UserRole, string> = {
  user: 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300',
  partner: 'bg-blue-50 dark:bg-indigo-500/15 text-blue-700 dark:text-indigo-300 border border-blue-200/80 dark:border-indigo-500/25',
  admin: 'bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80',
};

export function AdminUsersManager({
  users,
  partnerSettings,
  onUsersUpdated,
  onPartnerSettingsUpdated,
}: AdminUsersManagerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [minOrderInput, setMinOrderInput] = useState(
    partnerSettings.minOrderAmount > 0
      ? String(partnerSettings.minOrderAmount)
      : '0'
  );
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>(
    {}
  );
  const [requestDiscounts, setRequestDiscounts] = useState<
    Record<string, string>
  >({});
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const pendingRequestsCount = useMemo(
    () => users.filter((u) => u.partnerRequest?.status === 'pending').length,
    [users]
  );

  const partnersCount = useMemo(
    () => users.filter((u) => u.role === 'partner').length,
    [users]
  );

  const adminsCount = useMemo(
    () => users.filter((u) => u.role === 'admin').length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qEn = toEnglishDigits(q);
    return users.filter((u) => {
      if (filter === 'pending_request') {
        if (u.partnerRequest?.status !== 'pending') return false;
      } else if (filter !== 'all' && u.role !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.mobile.includes(qEn) ||
        (u.partnerRequest?.shopName?.toLowerCase().includes(q) ?? false) ||
        (u.partnerRequest?.city?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [users, searchQuery, filter]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleSavePartnerSettings = async (event: FormEvent) => {
    event.preventDefault();
    const parsed = parsePriceInput(minOrderInput);
    const amount = parsed === null ? 0 : Math.max(0, parsed);
    setIsSavingSettings(true);
    try {
      const res = await adminApi.savePartnerSettings(amount);
      onPartnerSettingsUpdated(res.partnerSettings);
      setMinOrderInput(String(res.partnerSettings.minOrderAmount));
      showNotice(
        'success',
        res.partnerSettings.minOrderAmount > 0
          ? `حداقل مبلغ سبد خرید همکاری روی ${formatPriceToman(
              res.partnerSettings.minOrderAmount
            )} ذخیره شد.`
          : 'محدودیت حداقل مبلغ خرید همکاری برداشته شد.'
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'خطا در ذخیره تنظیمات همکاری.'
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleRoleChange = async (user: AdminUserRecord, nextRole: UserRole) => {
    setBusyUserId(user.id);
    try {
      const draftDiscount = Number(
        toEnglishDigits(
          discountDrafts[user.id] ?? String(user.partnerDiscount || 10)
        )
      );
      const partnerDiscount =
        nextRole === 'partner' && Number.isFinite(draftDiscount)
          ? Math.min(90, Math.max(0, draftDiscount))
          : 0;
      const res = await adminApi.updateUser(user.id, {
        role: nextRole,
        partnerDiscount,
      });
      onUsersUpdated(res.users);
      setDiscountDrafts((prev) => ({
        ...prev,
        [user.id]: String(partnerDiscount),
      }));
      showNotice(
        'success',
        `نقش «${user.fullName}» به «${ROLE_LABELS[nextRole]}» تغییر یافت.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'خطا در تغییر نقش کاربر.'
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveDiscount = async (user: AdminUserRecord) => {
    const raw = toEnglishDigits(
      discountDrafts[user.id] ?? String(user.partnerDiscount ?? 0)
    ).trim();
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0 || num > 90) {
      showNotice('error', 'درصد تخفیف همکاری باید بین ۰ تا ۹۰ باشد.');
      return;
    }
    setBusyUserId(user.id);
    try {
      const res = await adminApi.updateUser(user.id, {
        role: 'partner',
        partnerDiscount: num,
      });
      onUsersUpdated(res.users);
      showNotice(
        'success',
        `درصد تخفیف همکاری «${user.fullName}» روی ${toPersianDigits(num)}٪ ثبت شد.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'خطا در ذخیره درصد تخفیف.'
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleBlock = async (user: AdminUserRecord) => {
    setBusyUserId(user.id);
    try {
      const nextBlocked = !user.isBlocked;
      const res = await adminApi.updateUser(user.id, {
        isBlocked: nextBlocked,
      });
      onUsersUpdated(res.users);
      showNotice(
        'success',
        nextBlocked
          ? `حساب «${user.fullName}» مسدود شد.`
          : `مسدودی حساب «${user.fullName}» برداشته شد.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'خطا در تغییر وضعیت کاربر.'
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handlePartnerRequestAction = async (
    user: AdminUserRecord,
    action: 'approve' | 'reject'
  ) => {
    let partnerDiscount = 0;
    if (action === 'approve') {
      const raw = toEnglishDigits(requestDiscounts[user.id] ?? '15').trim();
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0 || num > 90) {
        showNotice('error', 'برای تایید درخواست، درصد تخفیف معتبر (۰ تا ۹۰) وارد کنید.');
        return;
      }
      partnerDiscount = num;
    }
    setBusyUserId(user.id);
    try {
      const res = await adminApi.reviewPartnerRequest(user.id, {
        action,
        partnerDiscount,
      });
      onUsersUpdated(res.users);
      showNotice(
        'success',
        action === 'approve'
          ? `درخواست همکاری «${user.fullName}» با ${toPersianDigits(partnerDiscount)}٪ تخفیف تایید شد.`
          : `درخواست همکاری «${user.fullName}» رد شد.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof Error ? err.message : 'خطا در بررسی درخواست همکاری.'
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const filterButtons: { id: UserFilter; label: string; count?: number }[] = [
    { id: 'all', label: 'همه', count: users.length },
    {
      id: 'user',
      label: 'مشتریان عادی',
      count: users.filter((u) => u.role === 'user').length,
    },
    { id: 'partner', label: 'همکاران', count: partnersCount },
    { id: 'admin', label: 'ادمین‌ها', count: adminsCount },
    {
      id: 'pending_request',
      label: 'درخواست‌های همکاری',
      count: pendingRequestsCount,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>کل کاربران</span>
            <UserRound className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {toPersianDigits(users.length)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>همکاران فعال</span>
            <Handshake className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
          </div>
          <p className="text-xl font-bold text-blue-700 dark:text-indigo-300 tabular-nums">
            {toPersianDigits(partnersCount)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>ادمین‌های سایت</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {toPersianDigits(adminsCount)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
            <span>در انتظار تایید همکاری</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            {toPersianDigits(pendingRequestsCount)}
          </p>
        </div>
      </div>

      {/* Partner General Setting */}
      <form
        onSubmit={handleSavePartnerSettings}
        className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 flex flex-col md:flex-row md:items-end gap-4"
      >
        <div className="flex-1 space-y-1.5">
          <label
            htmlFor="partner-min-order"
            className="block text-sm font-bold text-slate-900 dark:text-white"
          >
            تنظیمات عمومی فروش همکاری
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            حداقل مبلغ سبد خرید برای اعمال قیمت همکاری (تومان) — مقدار ۰ یعنی بدون محدودیت.
          </p>
          <input
            id="partner-min-order"
            type="text"
            inputMode="numeric"
            dir="ltr"
            value={minOrderInput}
            onChange={(e) => setMinOrderInput(e.target.value)}
            placeholder="0"
            className="w-full max-w-xs h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-sm text-left tabular-nums focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={isSavingSettings}
          className="h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          {isSavingSettings ? 'در حال ذخیره...' : 'ذخیره تنظیمات همکاری'}
        </button>
      </form>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/12 border border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <X className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو با نام، موبایل یا نام فروشگاه..."
              className="w-full h-10 pr-9 pl-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] text-xs sm:text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:bg-white dark:focus:bg-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {filterButtons.map((btn) => {
              const active = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setFilter(btn.id)}
                  className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-200/80'
                  }`}
                >
                  <span>{btn.label}</span>
                  {typeof btn.count === 'number' && btn.count > 0 && (
                    <span
                      className={`tabular-nums text-[11px] font-bold ${
                        active
                          ? 'text-blue-100'
                          : btn.id === 'pending_request'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      ({toPersianDigits(btn.count)})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Users Table */}
        {filteredUsers.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            کاربری با این مشخصات پیدا نشد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-right text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400 text-xs">
                  <th className="py-3 px-2 font-semibold">نام و نام خانوادگی</th>
                  <th className="py-3 px-2 font-semibold">موبایل</th>
                  <th className="py-3 px-2 font-semibold">عضویت</th>
                  <th className="py-3 px-2 font-semibold">سفارش‌ها</th>
                  <th className="py-3 px-2 font-semibold">مجموع خرید</th>
                  <th className="py-3 px-2 font-semibold">نقش و تخفیف همکاری</th>
                  <th className="py-3 px-2 font-semibold">وضعیت</th>
                  <th className="py-3 px-2 font-semibold text-left">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                {filteredUsers.map((user) => {
                  const isBusy = busyUserId === user.id;
                  const draftPct =
                    discountDrafts[user.id] ??
                    String(user.partnerDiscount ?? 0);
                  const pendingReq =
                    user.partnerRequest?.status === 'pending'
                      ? user.partnerRequest
                      : null;
                  const reqPct = requestDiscounts[user.id] ?? '15';

                  return (
                    <tr
                      key={user.id}
                      className={`align-top ${
                        user.isBlocked ? 'bg-rose-50/35' : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <td className="py-3.5 px-2 space-y-1.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {user.fullName}
                        </div>
                        {pendingReq && (
                          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/12 border border-amber-200/80 dark:border-amber-500/25 space-y-2 text-xs max-w-xs">
                            <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>درخواست همکاری در انتظار تایید</span>
                            </div>
                            <p className="text-slate-700 dark:text-slate-300">
                              <strong>فروشگاه:</strong> {pendingReq.shopName} ·{' '}
                              <strong>شهر:</strong> {pendingReq.city}
                            </p>
                            {pendingReq.description && (
                              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                                {pendingReq.description}
                              </p>
                            )}
                            <div className="flex items-center gap-1.5 pt-1">
                              <input
                                type="number"
                                min={0}
                                max={90}
                                value={reqPct}
                                onChange={(e) =>
                                  setRequestDiscounts((prev) => ({
                                    ...prev,
                                    [user.id]: e.target.value,
                                  }))
                                }
                                aria-label="درصد تخفیف همکاری"
                                className="w-16 h-8 px-2 rounded-md border border-amber-300 dark:border-amber-500/35 bg-white dark:bg-[#111827] text-xs text-center tabular-nums"
                              />
                              <span className="text-[11px] text-slate-600 dark:text-slate-400">٪</span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handlePartnerRequestAction(
                                    user,
                                    'approve'
                                  )
                                }
                                className="h-8 px-2.5 rounded-md bg-emerald-600 dark:bg-[#10B981] hover:bg-emerald-700 dark:hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>تایید</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void handlePartnerRequestAction(
                                    user,
                                    'reject'
                                  )
                                }
                                className="h-8 px-2.5 rounded-md border border-rose-200 dark:border-rose-500/25 bg-white dark:bg-[#111827] hover:bg-rose-50 dark:hover:bg-rose-500/15 disabled:opacity-60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                <span>رد</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </td>

                      <td
                        dir="ltr"
                        className="py-3.5 px-2 text-right tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap"
                      >
                        {toPersianDigits(user.mobile)}
                      </td>

                      <td className="py-3.5 px-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatOrderDateFa(user.createdAt)}
                      </td>

                      <td className="py-3.5 px-2 tabular-nums font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {toPersianDigits(user.ordersCount)}
                      </td>

                      <td className="py-3.5 px-2 tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatPriceToman(user.totalSpent)}
                      </td>

                      <td className="py-3.5 px-2 space-y-2">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`نقش ${user.fullName}`}
                            value={user.role}
                            disabled={isBusy}
                            onChange={(e) =>
                              void handleRoleChange(
                                user,
                                e.target.value as UserRole
                              )
                            }
                            className={`h-8 px-2.5 rounded-lg text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600 ${ROLE_BADGE_CLASSES[user.role]}`}
                          >
                            <option value="user">مشتری عادی</option>
                            <option value="partner">همکار</option>
                            <option value="admin">ادمین</option>
                          </select>
                        </div>

                        {user.role === 'partner' && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={90}
                              step="0.5"
                              value={draftPct}
                              disabled={isBusy}
                              onChange={(e) =>
                                setDiscountDrafts((prev) => ({
                                  ...prev,
                                  [user.id]: e.target.value,
                                }))
                              }
                              aria-label={`درصد تخفیف همکاری ${user.fullName}`}
                              className="w-16 h-8 px-2 rounded-md border border-blue-200 dark:border-indigo-500/30 bg-blue-50/40 dark:bg-indigo-500/10 text-xs text-center font-bold text-blue-900 dark:text-indigo-200 tabular-nums focus:outline-none focus:border-blue-600 dark:focus:border-[#6366F1]"
                            />
                            <span className="text-xs text-slate-500 dark:text-slate-400">٪</span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveDiscount(user)}
                              className="h-8 px-2.5 rounded-md bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              ذخیره
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-2 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                            user.isBlocked
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {user.isBlocked ? 'مسدود' : 'فعال'}
                        </span>
                      </td>

                      <td className="py-3.5 px-2 text-left whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleBlock(user)}
                          className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60 ${
                            user.isBlocked
                              ? 'bg-emerald-600 dark:bg-[#10B981] hover:bg-emerald-700 dark:hover:bg-emerald-500 text-white'
                              : 'border border-rose-200 dark:border-rose-500/25 bg-white dark:bg-[#111827] hover:bg-rose-50 dark:hover:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {user.isBlocked ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>رفع مسدودی</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              <span>مسدود</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
