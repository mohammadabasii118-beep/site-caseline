import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Heart,
  LogOut,
  UserRound,
} from 'lucide-react';
import type { Order, Product } from '../types/store';
import type { PublicUserAccount } from '../utils/api';
import {
  formatPriceToman,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface AccountPageProps {
  user: PublicUserAccount;
  ordersCount: number;
  latestOrder: Order | null;
  wishlistedProducts: Product[];
  onToggleWishlist: (productId: string) => void;
  onOpenProduct: (product: Product) => void;
  onUpdateProfile: (payload: {
    fullName: string;
    defaultAddress?: string;
    defaultPostalCode?: string;
  }) => Promise<void>;
  onChangePassword: (newPassword: string) => Promise<void>;
  onLogout: () => void;
  onOpenOrders: () => void;
  onBackHome: () => void;
}

export function AccountPage({
  user,
  ordersCount,
  latestOrder,
  wishlistedProducts,
  onToggleWishlist,
  onOpenProduct,
  onUpdateProfile,
  onChangePassword,
  onLogout,
  onOpenOrders,
  onBackHome,
}: AccountPageProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [defaultAddress, setDefaultAddress] = useState(
    user.defaultAddress ?? ''
  );
  const [defaultPostalCode, setDefaultPostalCode] = useState(
    user.defaultPostalCode ?? ''
  );
  const [profileMsg, setProfileMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setFullName(user.fullName);
    setDefaultAddress(user.defaultAddress ?? '');
    setDefaultPostalCode(user.defaultPostalCode ?? '');
  }, [user]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const cleanName = fullName.trim();
    if (cleanName.length < 3) {
      setProfileMsg({
        type: 'error',
        text: 'نام و نام خانوادگی باید حداقل ۳ حرف باشد.',
      });
      return;
    }
    const cleanPostal = toEnglishDigits(defaultPostalCode).replace(/\s|-/g, '');
    if (cleanPostal && !/^\d{10}$/.test(cleanPostal)) {
      setProfileMsg({
        type: 'error',
        text: 'کد پستی باید دقیقاً ۱۰ رقم باشد.',
      });
      return;
    }

    try {
      await onUpdateProfile({
        fullName: cleanName,
        defaultAddress: defaultAddress.trim(),
        defaultPostalCode: cleanPostal,
      });
      setProfileMsg({
        type: 'success',
        text: 'مشخصات حساب شما روی سرور ذخیره شد و در ثبت سفارش بعدی به‌صورت خودکار پر می‌شود.',
      });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره اطلاعات حساب کاربری.',
      });
    }
  };

  const handlePasswordChange = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 6) {
      setPasswordMsg({
        type: 'error',
        text: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({
        type: 'error',
        text: 'تکرار رمز عبور جدید مطابقت ندارد.',
      });
      return;
    }

    try {
      await onChangePassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg({
        type: 'success',
        text: 'رمز عبور حساب شما با موفقیت روی سرور تغییر کرد.',
      });
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'خطا در تغییر رمز عبور.',
      });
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
        <span className="text-slate-800 font-medium">حساب کاربری</span>
      </nav>

      {/* Account Header */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <UserRound className="w-6 h-6" strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {user.fullName}
            </h1>
            <p dir="ltr" className="text-xs sm:text-sm text-slate-500 tabular-nums text-right">
              {toPersianDigits(user.mobile)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs sm:text-sm font-medium text-slate-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>خروج از حساب</span>
        </button>
      </div>

      {/* Quick Orders Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">
              سفارش‌های من ({toPersianDigits(ordersCount)})
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            {latestOrder
              ? `آخرین سفارش: کد رهگیری ${latestOrder.trackingCode} — ${latestOrder.status}`
              : 'هنوز سفارشی ثبت نکرده‌اید.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenOrders}
          className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          مشاهده سفارش‌ها
        </button>
      </div>

      {/* Wishlist Section */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-500" fill="currentColor" />
            <h2 className="text-base font-bold text-slate-900">
              محصولات علاقه‌مندی ({toPersianDigits(wishlistedProducts.length)})
            </h2>
          </div>
          {wishlistedProducts.length === 0 && (
            <button
              type="button"
              onClick={onBackHome}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              رفتن به فروشگاه
            </button>
          )}
        </div>

        {wishlistedProducts.length === 0 ? (
          <p className="text-xs sm:text-sm text-slate-500">
            هنوز محصولی را با آیکون قلب ذخیره نکرده‌اید.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {wishlistedProducts.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 p-3 flex items-center gap-3 hover:border-blue-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(item)}
                  className="w-16 h-14 rounded-lg bg-[#E7EDF3] overflow-hidden shrink-0 cursor-pointer"
                >
                  <ProductVisual product={item} />
                </button>
                <div className="flex-1 min-w-0 space-y-1">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item)}
                    className="text-xs sm:text-sm font-semibold text-slate-900 hover:text-blue-700 text-right line-clamp-1 cursor-pointer"
                  >
                    {item.name}
                  </button>
                  <p className="text-xs font-bold text-blue-900 tabular-nums">
                    {formatPriceToman(item.price)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleWishlist(item.id)}
                  aria-label={`حذف ${item.name} از علاقه‌مندی‌ها`}
                  className="w-8 h-8 rounded-lg hover:bg-rose-50 text-rose-500 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Heart className="w-4 h-4" fill="currentColor" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="md:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            مشخصات و آدرس پیش‌فرض ارسال
          </h2>

          <div className="space-y-1.5">
            <label
              htmlFor="acc-name"
              className="block text-xs font-semibold text-slate-700"
            >
              نام و نام خانوادگی
            </label>
            <input
              id="acc-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="acc-address"
              className="block text-xs font-semibold text-slate-700"
            >
              آدرس پیش‌فرض (برای پر شدن خودکار هنگام خرید)
            </label>
            <textarea
              id="acc-address"
              rows={2}
              value={defaultAddress}
              onChange={(e) => setDefaultAddress(e.target.value)}
              placeholder="استان، شهر، خیابان، پلاک، واحد"
              className="w-full p-3 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:border-blue-600 focus:bg-white focus:outline-none resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="acc-postal"
              className="block text-xs font-semibold text-slate-700"
            >
              کد پستی ۱۰ رقمی (اختیاری)
            </label>
            <input
              id="acc-postal"
              type="text"
              dir="ltr"
              value={defaultPostalCode}
              onChange={(e) => setDefaultPostalCode(e.target.value)}
              placeholder="1234567890"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left tabular-nums focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {profileMsg && (
            <p
              className={`text-xs font-medium flex items-center gap-1.5 ${
                profileMsg.type === 'success'
                  ? 'text-emerald-700'
                  : 'text-rose-600'
              }`}
            >
              {profileMsg.type === 'success' && (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{profileMsg.text}</span>
            </p>
          )}

          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
          >
            ذخیره مشخصات
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={handlePasswordChange}
          className="md:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4 h-fit"
        >
          <h2 className="text-base font-bold text-slate-900">تغییر رمز عبور</h2>

          <div className="space-y-1.5">
            <label
              htmlFor="acc-new-pass"
              className="block text-xs font-semibold text-slate-700"
            >
              رمز عبور جدید (حداقل ۶ کاراکتر)
            </label>
            <input
              id="acc-new-pass"
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="acc-confirm-pass"
              className="block text-xs font-semibold text-slate-700"
            >
              تکرار رمز عبور جدید
            </label>
            <input
              id="acc-confirm-pass"
              type="password"
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {passwordMsg && (
            <p
              className={`text-xs font-medium ${
                passwordMsg.type === 'success'
                  ? 'text-emerald-700'
                  : 'text-rose-600'
              }`}
            >
              {passwordMsg.text}
            </p>
          )}

          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
          >
            به‌روزرسانی رمز عبور
          </button>
        </form>
      </div>
    </div>
  );
}
