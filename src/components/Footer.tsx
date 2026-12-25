import {
  ArrowUp,
  Clock,
  ExternalLink,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  sanitizeExternalUrl,
  type GuideModalId,
} from '../data/footerInfo';
import { PAYMENT_METHODS } from '../data/paymentMethods';
import type {
  CategoryDefinition,
  CategoryId,
  FooterSettings,
  PaymentMethodId,
} from '../types/store';
import { toPersianDigits } from '../utils/format';

interface FooterProps {
  categories: CategoryDefinition[];
  enabledPaymentIds: PaymentMethodId[];
  footerSettings: FooterSettings;
  onSelectCategory: (id: CategoryId) => void;
  onOpenOrders: () => void;
  onOpenGuide: (guideId: GuideModalId) => void;
}

export function Footer({
  categories,
  enabledPaymentIds,
  footerSettings,
  onSelectCategory,
  onOpenOrders,
  onOpenGuide,
}: FooterProps) {
  const activePaymentMethods = PAYMENT_METHODS.filter((method) =>
    enabledPaymentIds.includes(method.id)
  );

  const socialLinks = [
    {
      label: 'اینستاگرام',
      href: sanitizeExternalUrl(footerSettings.instagramUrl),
      Icon: Instagram,
    },
    {
      label: 'تلگرام',
      href: sanitizeExternalUrl(footerSettings.telegramUrl),
      Icon: Send,
    },
    {
      label: 'واتساپ',
      href: sanitizeExternalUrl(footerSettings.whatsappUrl),
      Icon: MessageCircle,
    },
  ].filter(
    (
      item
    ): item is { label: string; href: string; Icon: typeof Instagram } =>
      Boolean(item.href)
  );

  const safeEnamadUrl = sanitizeExternalUrl(footerSettings.enamadUrl);
  const telHref = footerSettings.phone.replace(/[^\d+]/g, '');

  return (
    <footer className="bg-white border-t border-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 space-y-10">
        {/* Main 4-Column Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6">
          {/* Brand & Socials */}
          <div className="lg:col-span-4 space-y-4">
            <div className="space-y-2.5">
              <p className="text-xl font-bold text-slate-900">
                کیس <span className="text-blue-600">لاین</span>
              </p>
              <p className="text-sm text-slate-500 leading-relaxed max-w-sm">
                {footerSettings.tagline}
              </p>
            </div>

            {socialLinks.length > 0 ? (
              <div className="flex items-center gap-2 pt-1">
                {socialLinks.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 text-slate-600 flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.8} />
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                لینک شبکه‌های اجتماعی از طریق پنل مدیریت قابل افزودن است.
              </p>
            )}
          </div>

          {/* Categories */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">دسته‌بندی‌ها</h3>
            <nav
              aria-label="دسته‌بندی‌های فوتر"
              className="flex flex-col items-start gap-2.5 text-sm text-slate-500"
            >
              {categories
                .filter((cat) => cat.id !== 'all')
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      document
                        .getElementById('products-section')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {cat.label}
                  </button>
                ))}
            </nav>
          </div>

          {/* Customer Guide */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">راهنمای مشتریان</h3>
            <nav
              aria-label="لینک‌های راهنمای مشتریان"
              className="flex flex-col items-start gap-2.5 text-sm text-slate-500"
            >
              <button
                type="button"
                onClick={onOpenOrders}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                پیگیری سفارش
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('shipping')}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                شرایط ارسال
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('returns')}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                ضمانت بازگشت کالا
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('faq')}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                سوالات متداول
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('privacy')}
                className="hover:text-blue-600 transition-colors cursor-pointer whitespace-nowrap"
              >
                حریم خصوصی
              </button>
            </nav>
          </div>

          {/* Contact Info & eNamad */}
          <div className="lg:col-span-4 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">
              راه‌های ارتباطی
            </h3>

            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600">
              {footerSettings.phone.trim() && (
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="w-4 h-4 text-blue-600 shrink-0"
                    strokeWidth={1.8}
                  />
                  <a
                    href={telHref ? `tel:${telHref}` : undefined}
                    dir="ltr"
                    className="tabular-nums hover:text-blue-600 transition-colors"
                  >
                    {toPersianDigits(footerSettings.phone)}
                  </a>
                </li>
              )}

              {footerSettings.workingHours.trim() && (
                <li className="flex items-center gap-2.5">
                  <Clock
                    className="w-4 h-4 text-slate-400 shrink-0"
                    strokeWidth={1.8}
                  />
                  <span>{footerSettings.workingHours}</span>
                </li>
              )}

              {footerSettings.email.trim() && (
                <li className="flex items-center gap-2.5">
                  <Mail
                    className="w-4 h-4 text-slate-400 shrink-0"
                    strokeWidth={1.8}
                  />
                  <a
                    href={`mailto:${footerSettings.email.trim()}`}
                    dir="ltr"
                    className="hover:text-blue-600 transition-colors truncate"
                  >
                    {footerSettings.email}
                  </a>
                </li>
              )}

              {footerSettings.address.trim() && (
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                    strokeWidth={1.8}
                  />
                  <span className="leading-relaxed">
                    {footerSettings.address}
                  </span>
                </li>
              )}
            </ul>

            {/* Reserved eNamad Slot */}
            <div className="pt-1">
              {safeEnamadUrl ? (
                <a
                  href={safeEnamadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-300 hover:bg-blue-50/40 transition-colors"
                >
                  <ShieldCheck
                    className="w-5 h-5 text-blue-600 shrink-0"
                    strokeWidth={1.8}
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    {footerSettings.enamadLabel || 'نماد اعتماد الکترونیک (اینماد)'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </a>
              ) : (
                <div className="inline-flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
                  <ShieldCheck
                    className="w-5 h-5 text-slate-400 shrink-0"
                    strokeWidth={1.7}
                  />
                  <div className="text-right">
                    <p className="text-xs font-semibold text-slate-600">
                      {footerSettings.enamadLabel || 'نماد اعتماد الکترونیک (اینماد)'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      جایگاه رزروشده (قابل ثبت لینک در پنل مدیریت)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Active Payment Methods Strip */}
        {activePaymentMethods.length > 0 && (
          <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
              روش‌های پرداخت فعال:
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {activePaymentMethods.map((method) => (
                <span
                  key={method.id}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: method.accentHex }}
                    aria-hidden="true"
                  />
                  {method.title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Bottom Copyright & Back to Top */}
        <div className="pt-6 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-400 text-center sm:text-right">
            {footerSettings.copyrightText}
          </p>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="h-9 px-3.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>بازگشت به بالا</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
