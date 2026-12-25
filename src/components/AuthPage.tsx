import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  Eye,
  EyeOff,
  UserRound,
} from 'lucide-react';
import type { UserAccount } from '../types/store';
import { generateSalt, hashPassword } from '../utils/auth';
import { toEnglishDigits } from '../utils/format';

type AuthMode = 'login' | 'register';

interface AuthPageProps {
  users: UserAccount[];
  onRegisterSuccess: (user: UserAccount) => void;
  onLoginSuccess: (user: UserAccount) => void;
  onBackHome: () => void;
}

const IRAN_MOBILE_REGEX = /^09\d{9}$/;

export function AuthPage({
  users,
  onRegisterSuccess,
  onLoginSuccess,
  onBackHome,
}: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const normalizedMobile = toEnglishDigits(mobile).replace(/\s|-/g, '');
    if (!IRAN_MOBILE_REGEX.test(normalizedMobile)) {
      setError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مثلاً 09121234567).');
      return;
    }

    if (mode === 'register') {
      const cleanName = fullName.trim();
      if (cleanName.length < 3) {
        setError('لطفاً نام و نام خانوادگی خود را کامل وارد کنید.');
        return;
      }
      if (password.length < 6) {
        setError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
        return;
      }
      if (password !== confirmPassword) {
        setError('تکرار رمز عبور با رمز اصلی مطابقت ندارد.');
        return;
      }

      const duplicate = users.find((u) => u.mobile === normalizedMobile);
      if (duplicate) {
        setError(
          'این شماره موبایل قبلاً ثبت‌نام کرده است. لطفاً از تب «ورود» وارد شوید.'
        );
        return;
      }

      setIsSubmitting(true);
      try {
        const salt = generateSalt();
        const passwordHash = await hashPassword(password, salt);
        const newUser: UserAccount = {
          id: `user-${Date.now()}`,
          fullName: cleanName,
          mobile: normalizedMobile,
          passwordHash,
          passwordSalt: salt,
          createdAt: new Date().toISOString(),
        };
        onRegisterSuccess(newUser);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Login flow
    if (!password) {
      setError('لطفاً رمز عبور خود را وارد کنید.');
      return;
    }

    const foundUser = users.find((u) => u.mobile === normalizedMobile);
    if (!foundUser) {
      setError(
        'حسابی با این شماره موبایل پیدا نشد. می‌توانید از تب «ثبت‌نام» حساب بسازید.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const inputHash = await hashPassword(password, foundUser.passwordSalt);
      if (inputHash !== foundUser.passwordHash) {
        setError('شماره موبایل یا رمز عبور اشتباه است.');
        return;
      }
      onLoginSuccess(foundUser);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-6">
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
        <span className="text-slate-800 font-medium">
          {mode === 'login' ? 'ورود به حساب' : 'ثبت‌نام'}
        </span>
      </nav>

      {/* Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        {/* Segmented Mode Tabs */}
        <div
          role="tablist"
          aria-label="ورود یا ثبت‌نام"
          className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/70"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => switchMode('login')}
            className={`h-12 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-blue-700 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            ورود
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => switchMode('register')}
            className={`h-12 text-sm font-semibold transition-colors cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-blue-700 border-b-2 border-blue-600'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            ثبت‌نام
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          <div className="text-center space-y-1.5 pb-1">
            <div className="w-11 h-11 mx-auto rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <UserRound className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              {mode === 'login'
                ? 'ورود به حساب کاربری'
                : 'ساخت حساب کاربری در کیس لاین'}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {mode === 'login'
                ? 'برای دسترسی به آدرس‌های ذخیره‌شده و پیگیری سریع‌تر سفارش‌ها وارد شوید.'
                : 'در چند ثانیه عضو شوید تا خریدهای بعدی سریع‌تر و راحت‌تر انجام شوند.'}
            </p>
          </div>

          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-semibold text-slate-700"
              >
                نام و نام خانوادگی
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: علی محمدی"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="auth-mobile"
              className="block text-xs font-semibold text-slate-700"
            >
              شماره موبایل
            </label>
            <input
              id="auth-mobile"
              type="tel"
              dir="ltr"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="09121234567"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left tabular-nums text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-slate-700"
            >
              رمز عبور {mode === 'register' ? '(حداقل ۶ کاراکتر)' : ''}
            </label>
            <div className="relative">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full h-11 pr-3.5 pl-10 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'مخفی کردن رمز' : 'نمایش رمز'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {mode === 'register' && (
            <div className="space-y-1.5">
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-semibold text-slate-700"
              >
                تکرار رمز عبور
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-left text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-rose-600 font-medium leading-relaxed">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {isSubmitting
              ? 'در حال بررسی...'
              : mode === 'login'
              ? 'ورود به حساب'
              : 'تکمیل ثبت‌نام'}
          </button>

          <p className="text-[11px] text-slate-400 text-center leading-relaxed pt-1">
            در نسخه فعلی، حساب کاربری به‌صورت محلی در مرورگر شما ذخیره می‌شود و برای ارسال پیامک تایید در آینده به پنل پیامکی متصل خواهد شد.
          </p>
        </form>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={onBackHome}
          className="text-xs sm:text-sm font-medium text-slate-500 hover:text-blue-600 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به فروشگاه</span>
        </button>
      </div>
    </div>
  );
}
