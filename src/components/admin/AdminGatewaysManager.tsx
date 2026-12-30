import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Info,
  Landmark,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { PAYMENT_METHODS } from '../../data/paymentMethods';
import type {
  CardToCardSettings,
  GatewayConfig,
  GatewayConfigsMap,
  PaymentMethodId,
} from '../../types/store';
import { toPersianDigits } from '../../utils/format';

interface AdminGatewaysManagerProps {
  enabledPaymentIds: PaymentMethodId[];
  onTogglePaymentMethod: (id: PaymentMethodId) => void;
  cardToCardInfo: CardToCardSettings;
  onUpdateCardToCardInfo: (next: CardToCardSettings) => void;
  gatewayConfigs: GatewayConfigsMap;
  onUpdateGatewayConfig: (id: PaymentMethodId, next: GatewayConfig) => void;
}

const MERCHANT_LABEL_BY_ID: Record<PaymentMethodId, string> = {
  online: 'کد پذیرنده / Merchant ID درگاه نقدی (مثل زرین‌پال یا به‌پرداخت)',
  snapppay: 'شناسه پذیرنده (Client ID) اسنپ‌پی',
  torobpay: 'کد پذیرنده (Merchant ID) ترب‌پی',
  digipay: 'شناسه پذیرنده / ترمینال دیجی‌پی',
  card_to_card: '',
  cod: '',
};

const MERCHANT_PLACEHOLDER_BY_ID: Record<PaymentMethodId, string> = {
  online: 'مثال: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
  snapppay: 'مثال: caseline-snapppay-001',
  torobpay: 'مثال: TP-100200300',
  digipay: 'مثال: DP-44556677',
  card_to_card: '',
  cod: '',
};

function GatewayIcon({ id, color }: { id: PaymentMethodId; color: string }) {
  const iconClass = 'w-5 h-5';
  if (id === 'card_to_card') {
    return (
      <Landmark className={iconClass} style={{ color }} strokeWidth={1.8} />
    );
  }
  if (id === 'cod') {
    return <Wallet className={iconClass} style={{ color }} strokeWidth={1.8} />;
  }
  return (
    <CreditCard className={iconClass} style={{ color }} strokeWidth={1.8} />
  );
}

export function AdminGatewaysManager({
  enabledPaymentIds,
  onTogglePaymentMethod,
  cardToCardInfo,
  onUpdateCardToCardInfo,
  gatewayConfigs,
  onUpdateGatewayConfig,
}: AdminGatewaysManagerProps) {
  const [expandedId, setExpandedId] = useState<PaymentMethodId | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<PaymentMethodId | null>(
    null
  );

  // Card-to-card local form draft
  const [bankDraft, setBankDraft] = useState(cardToCardInfo.bankName);
  const [cardNumberDraft, setCardNumberDraft] = useState(
    cardToCardInfo.cardNumber
  );
  const [cardHolderDraft, setCardHolderDraft] = useState(
    cardToCardInfo.cardHolder
  );

  // Generic gateway config drafts
  const [configDrafts, setConfigDrafts] = useState<
    Record<PaymentMethodId, GatewayConfig>
  >(() => ({
    online: gatewayConfigs.online ?? {
      merchantId: '',
      mode: 'sandbox',
      note: '',
    },
    snapppay: gatewayConfigs.snapppay ?? {
      merchantId: '',
      mode: 'sandbox',
      note: '',
    },
    torobpay: gatewayConfigs.torobpay ?? {
      merchantId: '',
      mode: 'sandbox',
      note: '',
    },
    digipay: gatewayConfigs.digipay ?? {
      merchantId: '',
      mode: 'sandbox',
      note: '',
    },
    card_to_card: gatewayConfigs.card_to_card ?? {
      merchantId: '',
      mode: 'live',
      note: '',
    },
    cod: gatewayConfigs.cod ?? { merchantId: '', mode: 'live', note: '' },
  }));

  useEffect(() => {
    setBankDraft(cardToCardInfo.bankName);
    setCardNumberDraft(cardToCardInfo.cardNumber);
    setCardHolderDraft(cardToCardInfo.cardHolder);
  }, [cardToCardInfo]);

  useEffect(() => {
    setConfigDrafts((prev) => ({
      online: gatewayConfigs.online ?? prev.online,
      snapppay: gatewayConfigs.snapppay ?? prev.snapppay,
      torobpay: gatewayConfigs.torobpay ?? prev.torobpay,
      digipay: gatewayConfigs.digipay ?? prev.digipay,
      card_to_card: gatewayConfigs.card_to_card ?? prev.card_to_card,
      cod: gatewayConfigs.cod ?? prev.cod,
    }));
  }, [gatewayConfigs]);

  const showSavedNotice = (id: PaymentMethodId) => {
    setSavedNoticeId(id);
    window.setTimeout(() => {
      setSavedNoticeId((curr) => (curr === id ? null : curr));
    }, 2600);
  };

  const activeCount = enabledPaymentIds.length;
  const totalCount = PAYMENT_METHODS.length;

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            مدیریت درگاه‌ها و روش‌های پرداخت
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
            هر درگاهی را که هنوز آماده ندارید با یک کلیک غیرفعال کنید و هر زمان
            قراردادتان انجام شد، کد پذیرنده را وارد کرده و دوباره فعالش کنید.
          </p>
        </div>

        <div className="shrink-0 text-right sm:text-left">
          <p className="text-xs text-slate-500 dark:text-slate-400">روش‌های فعال فعلی</p>
          <p className="text-xl font-bold text-blue-900 dark:text-indigo-200 tabular-nums">
            {toPersianDigits(activeCount)} از {toPersianDigits(totalCount)} روش
          </p>
        </div>
      </div>

      {/* Security / Honest Demo Notice */}
      <div className="rounded-xl border border-blue-200/80 dark:border-indigo-500/25 bg-blue-50/70 dark:bg-indigo-500/15 px-4 py-3.5 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-700 dark:text-indigo-300 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-950 dark:text-indigo-200 leading-relaxed">
          تغییر وضعیت فعال/غیرفعال بودن درگاه‌ها فوراً در صفحه تسویه‌حساب
          مشتریان اعمال می‌شود. برای امنیت، کلیدهای محرمانه بانکی (مثل API Key
          اصلی) در آینده هنگام اتصال سرور فروشگاه روی سرور تنظیم می‌شوند و این
          بخش برای مدیریت وضعیت و کد پذیرنده آماده است.
        </p>
      </div>

      {/* Gateway Cards List */}
      <div className="space-y-3">
        {PAYMENT_METHODS.map((method) => {
          const isEnabled = enabledPaymentIds.includes(method.id);
          const isLastEnabled = isEnabled && enabledPaymentIds.length === 1;
          const isExpanded = expandedId === method.id;
          const draft = configDrafts[method.id];
          const hasMerchantField =
            method.id !== 'card_to_card' && method.id !== 'cod';
          const isConfigured =
            method.id === 'card_to_card'
              ? Boolean(
                  cardToCardInfo.cardNumber.trim() &&
                    !cardToCardInfo.cardNumber.includes('0000-0000')
                )
              : method.id === 'cod'
              ? true
              : Boolean(draft.merchantId.trim());

          return (
            <section
              key={method.id}
              className={`bg-white dark:bg-[#111827] rounded-xl border transition-colors overflow-hidden ${
                isEnabled ? 'border-slate-200 dark:border-white/[0.09]' : 'border-slate-200/70 dark:border-white/[0.07] bg-slate-50/40 dark:bg-[#0B0F19]/50'
              }`}
            >
              {/* Main Row */}
              <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: `${method.accentHex}12`,
                      borderColor: `${method.accentHex}28`,
                    }}
                  >
                    <GatewayIcon id={method.id} color={method.accentHex} />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {method.title}
                      </h3>
                      {method.isInstallment && (
                        <span className="text-[11px] font-semibold text-blue-700 dark:text-indigo-300">
                          اقساطی ({toPersianDigits(method.installmentCount)}{' '}
                          قسط)
                        </span>
                      )}
                      {hasMerchantField && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500">
                          ·{' '}
                          {draft.mode === 'live'
                            ? 'حالت واقعی'
                            : 'حالت آزمایشی'}
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">{method.subtitle}</p>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 pt-0.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isConfigured ? 'bg-emerald-500' : 'bg-amber-400'
                        }`}
                      />
                      {method.id === 'card_to_card'
                        ? isConfigured
                          ? `شماره کارت ثبت‌شده: ${cardToCardInfo.cardNumber}`
                          : 'در حال استفاده از شماره کارت نمونه (برای ویرایش تنظیمات را باز کنید)'
                        : method.id === 'cod'
                        ? 'بدون نیاز به کد پذیرنده — آماده استفاده'
                        : isConfigured
                        ? `کد پذیرنده ثبت‌شده: ${draft.merchantId}`
                        : 'کد پذیرنده هنوز وارد نشده (فعلاً به‌صورت آزمایشی کار می‌کند)'}
                    </p>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100 dark:border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : method.id)}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-xs font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <span>تنظیمات</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-xs font-semibold min-w-[48px] text-left ${
                        isEnabled ? 'text-emerald-700' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {isEnabled ? 'فعال' : 'غیرفعال'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      aria-label={`فعال یا غیرفعال کردن ${method.title}`}
                      disabled={isLastEnabled}
                      onClick={() => onTogglePaymentMethod(method.id)}
                      className={`relative inline-flex items-center w-11 h-6 p-0.5 rounded-full transition-colors shrink-0 ${
                        isEnabled ? 'bg-blue-600 dark:bg-[#6366F1]' : 'bg-slate-300 dark:bg-white/20'
                      } ${
                        isLastEnabled
                          ? 'opacity-60 cursor-not-allowed'
                          : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          isEnabled ? '-translate-x-[20px]' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {isLastEnabled && (
                <p className="px-5 pb-3 text-[11px] text-amber-700 dark:text-amber-300">
                  برای جلوگیری از بسته شدن سبد خرید، حداقل یک روش پرداخت باید
                  فعال بماند.
                </p>
              )}

              {/* Expandable Config Drawer */}
              {isExpanded && (
                <div className="border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0B0F19]/70 p-4 sm:p-5 space-y-4">
                  {method.id === 'card_to_card' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="gw-card-bank"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          نام بانک
                        </label>
                        <input
                          id="gw-card-bank"
                          type="text"
                          value={bankDraft}
                          onChange={(e) => setBankDraft(e.target.value)}
                          placeholder="مثلاً بانک ملی"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="gw-card-number"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          شماره کارت ۱۶ رقمی
                        </label>
                        <input
                          id="gw-card-number"
                          type="text"
                          dir="ltr"
                          value={cardNumberDraft}
                          onChange={(e) => setCardNumberDraft(e.target.value)}
                          placeholder="6037-9979-0000-0000"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm text-left tabular-nums focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="gw-card-holder"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          نام صاحب حساب
                        </label>
                        <input
                          id="gw-card-holder"
                          type="text"
                          value={cardHolderDraft}
                          onChange={(e) => setCardHolderDraft(e.target.value)}
                          placeholder="نام کامل یا فروشگاه"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {hasMerchantField && (
                        <>
                          <div className="space-y-1 sm:col-span-2">
                            <label
                              htmlFor={`gw-merchant-${method.id}`}
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                            >
                              {MERCHANT_LABEL_BY_ID[method.id]}
                            </label>
                            <input
                              id={`gw-merchant-${method.id}`}
                              type="text"
                              dir="ltr"
                              value={draft.merchantId}
                              onChange={(e) =>
                                setConfigDrafts((prev) => ({
                                  ...prev,
                                  [method.id]: {
                                    ...prev[method.id],
                                    merchantId: e.target.value,
                                  },
                                }))
                              }
                              placeholder={MERCHANT_PLACEHOLDER_BY_ID[method.id]}
                              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm text-left tabular-nums focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                            />
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor={`gw-mode-${method.id}`}
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                            >
                              وضعیت اجرا
                            </label>
                            <select
                              id={`gw-mode-${method.id}`}
                              value={draft.mode}
                              onChange={(e) =>
                                setConfigDrafts((prev) => ({
                                  ...prev,
                                  [method.id]: {
                                    ...prev[method.id],
                                    mode: e.target.value as 'sandbox' | 'live',
                                  },
                                }))
                              }
                              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none cursor-pointer"
                            >
                              <option value="sandbox">
                                آزمایشی (تست بدون کسر پول)
                              </option>
                              <option value="live">
                                واقعی (آماده اتصال به سرور)
                              </option>
                            </select>
                          </div>
                        </>
                      )}

                      <div
                        className={`space-y-1 ${
                          hasMerchantField ? '' : 'sm:col-span-2'
                        }`}
                      >
                        <label
                          htmlFor={`gw-note-${method.id}`}
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          یادداشت مدیریتی (اختیاری)
                        </label>
                        <input
                          id={`gw-note-${method.id}`}
                          type="text"
                          value={draft.note}
                          onChange={(e) =>
                            setConfigDrafts((prev) => ({
                              ...prev,
                              [method.id]: {
                                ...prev[method.id],
                                note: e.target.value,
                              },
                            }))
                          }
                          placeholder={
                            method.id === 'cod'
                              ? 'مثلاً فقط ویژه تهران و کرج'
                              : 'مثلاً تاریخ قرارداد یا نام کارشناس پشتیبانی'
                          }
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] text-sm focus:border-blue-600 dark:focus:border-[#6366F1] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                      <span>
                        {method.id === 'card_to_card'
                          ? 'اطلاعات حساب فوراً در مرحله پرداخت کارت‌به‌کارت نمایش داده می‌شود.'
                          : 'این تنظیمات در مرورگر ذخیره می‌شوند تا هنگام اتصال سرور در دسترس باشند.'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {savedNoticeId === method.id && (
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          ذخیره شد
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (method.id === 'card_to_card') {
                            onUpdateCardToCardInfo({
                              bankName: bankDraft.trim() || 'بانک ملی',
                              cardNumber:
                                cardNumberDraft.trim() || '6037-9979-0000-0000',
                              cardHolder:
                                cardHolderDraft.trim() || 'فروشگاه کیس لاین',
                            });
                          } else {
                            onUpdateGatewayConfig(method.id, {
                              merchantId: draft.merchantId.trim(),
                              mode: draft.mode,
                              note: draft.note.trim(),
                            });
                          }
                          showSavedNotice(method.id);
                        }}
                        className="h-9 px-4 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                      >
                        ذخیره تنظیمات
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
