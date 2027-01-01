import { useState, type FormEvent } from 'react';
import {
  ChevronUp,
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
  footerSettings,
  onSelectCategory,
  onOpenOrders,
  onOpenGuide,
}: FooterProps) {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterDone, setNewsletterDone] = useState(false);

  const socialLinks = [
    {
      label: 'تلگرام',
      href: sanitizeExternalUrl(footerSettings.telegramUrl),
      Icon: Send,
    },
    {
      label: 'اینستاگرام',
      href: sanitizeExternalUrl(footerSettings.instagramUrl),
      Icon: Instagram,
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

  const DEFAULT_ENAMAD_ID = '8004176';
  const DEFAULT_ENAMAD_CODE = 'Hv3ZiUaOwLn1YZwvDtxJt9kEXUGKEfRV';
  const safeEnamadUrl = sanitizeExternalUrl(footerSettings.enamadUrl);
  const enamadTargetUrl =
    safeEnamadUrl ||
    `https://trustseal.enamad.ir/?id=${DEFAULT_ENAMAD_ID}&Code=${DEFAULT_ENAMAD_CODE}`;

  const enamadSeal = (() => {
    try {
      const parsed = new URL(enamadTargetUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === 'enamad.ir' || host.endsWith('.enamad.ir')) {
        const id = parsed.searchParams.get('id') || DEFAULT_ENAMAD_ID;
        const code =
          parsed.searchParams.get('Code') ||
          parsed.searchParams.get('code') ||
          DEFAULT_ENAMAD_CODE;
        if (/^\d+$/.test(id) && /^[A-Za-z0-9]+$/.test(code)) {
          return {
            href: `https://trustseal.enamad.ir/?id=${id}&Code=${code}`,
            imgSrc: `https://trustseal.enamad.ir/logo.aspx?id=${id}&Code=${code}`,
            code,
          };
        }
      }
    } catch {
      // fall through to default link rendering
    }
    return null;
  })();

  const telHref = footerSettings.phone.replace(/[^\d+]/g, '');

  const handleNewsletterSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || !newsletterEmail.includes('@')) return;
    setNewsletterDone(true);
    setNewsletterEmail('');
  };

  return (
    <footer
      id="footer-contact"
      className="relative z-10 bg-[#3D3D3D] text-neutral-100 mt-auto"
    >
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="بازگشت به بالای صفحه"
        className="absolute -top-5 right-6 w-10 h-10 rounded-full bg-white text-slate-700 hover:text-blue-600 shadow-md flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
      >
        <ChevronUp className="w-5 h-5" strokeWidth={2} />
      </button>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-24 md:pb-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-6">
          {/* Col 1 (Right): Brand & Tagline */}
          <div className="lg:col-span-3 space-y-3">
            <p className="text-2xl font-extrabold text-white tracking-tight">
              کیس لاین
            </p>
            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed max-w-xs">
              {footerSettings.tagline || 'کیس لاین؛ فروشگاه اینترنتی قاب گوشی و لوازم جانبی'}
            </p>
            {enamadSeal ? (
              <div className="pt-2">
                <a
                  referrerPolicy="origin"
                  target="_blank"
                  href={enamadSeal.href}
                  aria-label={
                    footerSettings.enamadLabel || 'نماد اعتماد الکترونیک (اینماد)'
                  }
                  className="inline-flex items-center justify-center rounded-xl bg-white p-2 shadow-sm hover:shadow-md transition-shadow"
                >
                  <img
                    referrerPolicy="origin"
                    src={enamadSeal.imgSrc}
                    alt=""
                    className="w-[88px] h-[96px] object-contain"
                    style={{ cursor: 'pointer' }}
                    {...({ code: enamadSeal.code } as Record<string, string>)}
                  />
                </a>
              </div>
            ) : (
              safeEnamadUrl && (
                <a
                  href={safeEnamadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 pt-2 text-xs text-neutral-300 hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  <span>
                    {footerSettings.enamadLabel || 'نماد اعتماد الکترونیک'}
                  </span>
                </a>
              )
            )}
          </div>

          {/* Col 2: About */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-white">درباره ما</h3>
            <nav
              aria-label="درباره ما"
              className="flex flex-col items-start gap-2.5 text-xs sm:text-sm text-neutral-300"
            >
              <button
                type="button"
                onClick={() => onOpenGuide('privacy')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                قوانین و مقررات
              </button>
              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('footer-contact')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }
                className="hover:text-white transition-colors cursor-pointer"
              >
                تماس با ما
              </button>
            </nav>
          </div>

          {/* Col 3: Useful Links */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-white">لینک‌های مفید</h3>
            <nav
              aria-label="لینک‌های مفید"
              className="flex flex-col items-start gap-2.5 text-xs sm:text-sm text-neutral-300"
            >
              <button
                type="button"
                onClick={() => onOpenGuide('faq')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                سوالات متداول
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('shipping')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                شرایط ارسال
              </button>
              <button
                type="button"
                onClick={onOpenOrders}
                className="hover:text-white transition-colors cursor-pointer"
              >
                پیگیری سفارش
              </button>
              <button
                type="button"
                onClick={() => onOpenGuide('returns')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                ضمانت بازگشت کالا
              </button>
            </nav>
          </div>

          {/* Col 4: Categories */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-sm font-bold text-white">دسته‌بندی‌ها</h3>
            <nav
              aria-label="دسته‌بندی‌های فوتر"
              className="flex flex-col items-start gap-2.5 text-xs sm:text-sm text-neutral-300"
            >
              {categories
                .filter((cat) => cat.id !== 'all')
                .map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      window.setTimeout(() => {
                        document
                          .getElementById('products-section')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }, 80);
                    }}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {cat.label}
                  </button>
                ))}
            </nav>
          </div>

          {/* Col 5 (Left): Contact Info + Socials + Newsletter */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="text-sm font-bold text-white">ارتباط با ما</h3>

            <ul className="space-y-2.5 text-xs sm:text-sm text-neutral-200">
              {footerSettings.address.trim() && (
                <li className="flex items-start gap-2.5">
                  <MapPin
                    className="w-4 h-4 text-white shrink-0 mt-0.5"
                    strokeWidth={1.8}
                  />
                  <span className="leading-relaxed">
                    {footerSettings.address}
                  </span>
                </li>
              )}

              {footerSettings.phone.trim() && (
                <li className="flex items-center gap-2.5">
                  <Phone
                    className="w-4 h-4 text-white shrink-0"
                    strokeWidth={1.8}
                  />
                  <a
                    href={telHref ? `tel:${telHref}` : undefined}
                    dir="ltr"
                    className="tabular-nums hover:text-blue-300 transition-colors"
                  >
                    {toPersianDigits(footerSettings.phone)}
                  </a>
                </li>
              )}

              {footerSettings.email.trim() && (
                <li className="flex items-center gap-2.5">
                  <Mail
                    className="w-4 h-4 text-white shrink-0"
                    strokeWidth={1.8}
                  />
                  <a
                    href={`mailto:${footerSettings.email.trim()}`}
                    dir="ltr"
                    className="hover:text-blue-300 transition-colors truncate"
                  >
                    {footerSettings.email}
                  </a>
                </li>
              )}
            </ul>

            {socialLinks.length > 0 && (
              <div className="flex items-center gap-2.5 pt-1">
                {socialLinks.map(({ label, href, Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className="w-8 h-8 rounded-full bg-blue-500 hover:bg-blue-400 text-white flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.9} />
                  </a>
                ))}
              </div>
            )}

            <div className="pt-2 space-y-2">
              <p className="text-xs text-neutral-300">
                جهت اطلاع از آخرین تخفیف‌ها و جشنواره‌ها
              </p>
              <form
                onSubmit={handleNewsletterSubmit}
                className="flex items-center rounded-full bg-blue-600 p-1 max-w-xs"
              >
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterDone) setNewsletterDone(false);
                  }}
                  placeholder="وارد کردن ایمیل"
                  aria-label="وارد کردن ایمیل برای خبرنامه"
                  className="flex-1 min-w-0 bg-transparent px-3 text-xs text-white placeholder:text-blue-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-8 px-4 rounded-full bg-white hover:bg-blue-50 text-blue-700 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  ثبت
                </button>
              </form>
              {newsletterDone && (
                <p className="text-[11px] text-emerald-300">
                  ایمیل شما با موفقیت ثبت شد.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 pt-5 border-t border-white/10 text-center text-xs text-neutral-300">
          {footerSettings.copyrightText || 'تمامی حقوق برای کیس لاین محفوظ می‌باشد.'}
        </div>
      </div>
    </footer>
  );
}
