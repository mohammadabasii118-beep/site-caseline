import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ImagePlus,
  Landmark,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { calculateDiscountAmount } from '../data/discounts';
import {
  calculateInstallmentSplit,
  PAYMENT_METHODS,
} from '../data/paymentMethods';
import { calculateShippingCost } from '../data/shipping';
import type {
  CardToCardSettings,
  CartItem,
  CustomerInfo,
  DiscountRule,
  Order,
  OrderPaymentInfo,
  OrderShippingInfo,
  PartnerSettings,
  PaymentMethodId,
  Product,
  ShippingMethodId,
  ShippingSettings,
} from '../types/store';
import { storeApi, type PublicUserAccount } from '../utils/api';
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  CARD_TO_CARD_REQUIRED_HINT,
  formatPriceToman,
  normalizeReceiptRef,
  toEnglishDigits,
  toPersianDigits,
} from '../utils/format';
import { compressImageToBase64 } from '../utils/imageCompress';
import {
  applyPartnerDiscount,
  getActivePartnerDiscount,
  getEffectiveStock,
  getModelUnitPrice,
} from '../utils/productHelpers';
import { ProductVisual } from './ProductVisual';

type DrawerStep = 'cart' | 'checkout' | 'gateway' | 'card_to_card' | 'success';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  products: Product[];
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  discountCodes: DiscountRule[];
  shippingSettings: ShippingSettings;
  partnerSettings?: PartnerSettings;
  currentUser?: PublicUserAccount | null;
  initialStep?: 'cart' | 'checkout';
  onInitialStepConsumed?: () => void;
  onRequireAuth?: () => void;
  onUpdateQuantity: (
    productId: string,
    colorName: string,
    selectedModel: string,
    delta: number,
    selectedDesign?: string
  ) => void;
  onRemoveItem: (
    productId: string,
    colorName: string,
    selectedModel: string,
    selectedDesign?: string
  ) => void;
  onClearCart: () => void;
  onSubmitOrder: (
    customer: CustomerInfo,
    discountRule: DiscountRule | null,
    paymentInfo: OrderPaymentInfo,
    shippingInfo: OrderShippingInfo,
    idempotencyKey?: string
  ) => Promise<Order | null>;
  onOpenOrders: () => void;
}

interface FormErrors {
  fullName?: string;
  mobile?: string;
  address?: string;
  postalCode?: string;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  products,
  enabledPaymentIds,
  cardToCardInfo,
  discountCodes,
  shippingSettings,
  partnerSettings = { minOrderAmount: 0 },
  currentUser = null,
  initialStep = 'cart',
  onInitialStepConsumed,
  onRequireAuth,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onSubmitOrder,
  onOpenOrders,
}: CartDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [discountInput, setDiscountInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountRule | null>(
    null
  );
  const [discountFeedback, setDiscountFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [submitOrderError, setSubmitOrderError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);
  const cartFingerprintRef = useRef<string>('');

  const createIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `ord_${crypto.randomUUID()}`;
    }
    return `ord_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
  };

  const getOrderIdempotencyKey = () => {
    const fingerprint = items
      .map(
        (item) =>
          `${item.productId}:${item.colorName}:${item.selectedModel}:${
            item.selectedDesign || ''
          }:${item.quantity}`
      )
      .sort()
      .join('|');
    if (!idempotencyKeyRef.current || cartFingerprintRef.current !== fingerprint) {
      cartFingerprintRef.current = fingerprint;
      idempotencyKeyRef.current = createIdempotencyKey();
    }
    return idempotencyKeyRef.current;
  };

  const availablePaymentMethods = PAYMENT_METHODS.filter((method) =>
    enabledPaymentIds.includes(method.id)
  );

  const availableShippingMethods = shippingSettings.methods.filter(
    (m) => m.enabled
  );

  const [selectedPaymentId, setSelectedPaymentId] = useState<PaymentMethodId>(
    availablePaymentMethods[0]?.id || 'online'
  );
  const [selectedShippingId, setSelectedShippingId] =
    useState<ShippingMethodId>(
      availableShippingMethods[0]?.id || 'pishtaz'
    );

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [pendingCustomer, setPendingCustomer] = useState<CustomerInfo | null>(
    null
  );
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Card-to-Card Receipt State
  const receiptInputRef = useRef<HTMLInputElement | null>(null);
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptImageUrl, setReceiptImageUrl] = useState<string>('');
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [copiedCardNumber, setCopiedCardNumber] = useState(false);

  useEffect(() => {
    if (!enabledPaymentIds.includes(selectedPaymentId)) {
      setSelectedPaymentId(availablePaymentMethods[0]?.id || 'online');
    }
  }, [enabledPaymentIds, selectedPaymentId, availablePaymentMethods]);

  useEffect(() => {
    if (
      availableShippingMethods.length > 0 &&
      !availableShippingMethods.some((m) => m.id === selectedShippingId)
    ) {
      setSelectedShippingId(availableShippingMethods[0].id);
    }
  }, [availableShippingMethods, selectedShippingId]);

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

  useEffect(() => {
    if (!isOpen && step === 'success') {
      setStep('cart');
      setCompletedOrder(null);
      setPendingCustomer(null);
      setCopiedCode(false);
    }
    if (
      isOpen &&
      (step === 'checkout' || step === 'gateway' || step === 'card_to_card') &&
      items.length === 0
    ) {
      setStep('cart');
    }
  }, [isOpen, step, items.length]);

  useEffect(() => {
    if (items.length === 0 && appliedDiscount) {
      setAppliedDiscount(null);
      setDiscountFeedback(null);
      setDiscountInput('');
    }
  }, [items.length, appliedDiscount]);

  useEffect(() => {
    if (isOpen && step === 'checkout' && currentUser) {
      setFullName((prev) => prev || currentUser.fullName);
      setMobile((prev) => prev || currentUser.mobile);
      if (currentUser.defaultAddress) {
        setAddress((prev) => prev || currentUser.defaultAddress || '');
      }
      if (currentUser.defaultPostalCode) {
        setPostalCode((prev) => prev || currentUser.defaultPostalCode || '');
      }
    }
  }, [isOpen, step, currentUser]);

  useEffect(() => {
    if (isOpen && initialStep === 'checkout') {
      if (currentUser && items.length > 0) {
        setStep('checkout');
      } else if (!currentUser && onRequireAuth) {
        onRequireAuth();
      }
      onInitialStepConsumed?.();
    }
  }, [isOpen, initialStep, currentUser, items.length, onRequireAuth, onInitialStepConsumed]);

  useEffect(() => {
    if (
      isOpen &&
      !currentUser &&
      (step === 'checkout' || step === 'gateway' || step === 'card_to_card')
    ) {
      setStep('cart');
      if (onRequireAuth) {
        onRequireAuth();
      }
    }
  }, [isOpen, currentUser, step, onRequireAuth]);

  const handleProceedToCheckout = () => {
    if (!currentUser) {
      if (onRequireAuth) {
        onRequireAuth();
      }
      return;
    }
    setStep('checkout');
  };

  if (!isOpen) {
    return null;
  }

  const enrichedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      return product ? { item, product } : null;
    })
    .filter((entry): entry is { item: CartItem; product: Product } =>
      Boolean(entry)
    );

  const retailSubtotal = enrichedItems.reduce(
    (sum, { item, product }) =>
      sum + getModelUnitPrice(product, item.selectedModel) * item.quantity,
    0
  );
  const partnerPct = getActivePartnerDiscount(currentUser);
  const minPartnerOrder = Math.max(0, Number(partnerSettings?.minOrderAmount) || 0);
  const isPartnerEligible = partnerPct > 0 && retailSubtotal >= minPartnerOrder;
  const remainingForPartner =
    partnerPct > 0 && minPartnerOrder > 0
      ? Math.max(0, minPartnerOrder - retailSubtotal)
      : 0;

  const subtotal = isPartnerEligible
    ? enrichedItems.reduce(
        (sum, { item, product }) =>
          sum +
          applyPartnerDiscount(
            getModelUnitPrice(product, item.selectedModel),
            partnerPct
          ) *
            item.quantity,
        0
      )
    : retailSubtotal;
  const partnerSavings = isPartnerEligible
    ? Math.max(0, retailSubtotal - subtotal)
    : 0;

  const discountAmount = calculateDiscountAmount(subtotal, appliedDiscount);
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);

  const selectedShippingMethod =
    availableShippingMethods.find((m) => m.id === selectedShippingId) ||
    availableShippingMethods[0] ||
    shippingSettings.methods[0];

  const shippingCalc = calculateShippingCost(
    subtotalAfterDiscount,
    selectedShippingMethod,
    shippingSettings
  );
  const shippingCost = shippingCalc.cost;
  const remainingForFreeShipping =
    shippingSettings.freeShippingThreshold > 0
      ? Math.max(0, shippingSettings.freeShippingThreshold - subtotalAfterDiscount)
      : 0;

  const finalTotal = subtotalAfterDiscount + shippingCost;
  const totalUnits = enrichedItems.reduce(
    (sum, { item }) => sum + item.quantity,
    0
  );

  const selectedMethod =
    availablePaymentMethods.find((m) => m.id === selectedPaymentId) ||
    availablePaymentMethods[0] ||
    PAYMENT_METHODS[0];

  const installmentSplit = calculateInstallmentSplit(
    finalTotal,
    selectedMethod.installmentCount
  );

  const sampleActiveCodes = discountCodes
    .filter((c) => c.enabled !== false)
    .slice(0, 2);

  const handleApplyDiscount = async () => {
    const cleanCode = discountInput.trim().toUpperCase();
    if (!cleanCode) {
      setDiscountFeedback({
        type: 'error',
        text: 'لطفاً کد تخفیف را وارد کنید.',
      });
      return;
    }
    setIsValidatingCoupon(true);
    try {
      const result = await storeApi.validateCoupon(cleanCode, subtotal);
      if (!result.valid || !result.rule) {
        setDiscountFeedback({
          type: 'error',
          text: result.error || 'کد تخفیف واردشده معتبر نیست.',
        });
        return;
      }

      setAppliedDiscount(result.rule);
      setDiscountInput(result.rule.code);
      setDiscountFeedback({
        type: 'success',
        text: `کد ${result.rule.code} اعمال شد (${result.rule.label}).`,
      });
    } catch (err) {
      setDiscountFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'کد تخفیف واردشده معتبر نیست.',
      });
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveDiscount = () => {
    setAppliedDiscount(null);
    setDiscountInput('');
    setDiscountFeedback(null);
  };

  const validateCheckoutForm = (): CustomerInfo | null => {
    const errors: FormErrors = {};
    const cleanName = fullName.trim();
    const cleanMobile = toEnglishDigits(mobile).replace(/[\s-]/g, '');
    const cleanAddress = address.trim();
    const cleanPostal = toEnglishDigits(postalCode).replace(/[\s-]/g, '');

    if (cleanName.length < 3) {
      errors.fullName = 'لطفاً نام و نام خانوادگی کامل را وارد کنید.';
    }
    if (!/^09\d{9}$/.test(cleanMobile)) {
      errors.mobile =
        'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).';
    }
    if (cleanAddress.length < 10) {
      errors.address = 'لطفاً آدرس دقیق و کامل پستی را وارد کنید.';
    }
    if (!/^\d{10}$/.test(cleanPostal)) {
      errors.postalCode = 'کد پستی باید دقیقاً ۱۰ رقم بدون فاصله باشد.';
    }

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return null;
    }

    return {
      fullName: cleanName,
      mobile: cleanMobile,
      address: cleanAddress,
      postalCode: cleanPostal,
    };
  };

  const finalizeOrder = async (
    customer: CustomerInfo,
    extraReceipt?: { receiptRef: string; receiptImageUrl?: string }
  ) => {
    if (isSubmittingOrder) return;
    setSubmitOrderError(null);
    setIsSubmittingOrder(true);
    try {
      const paymentStatus: OrderPaymentInfo['status'] =
        selectedMethod.id === 'cod'
          ? 'در انتظار پرداخت در محل'
          : selectedMethod.id === 'card_to_card'
          ? 'در انتظار تایید رسید کارت‌به‌کارت'
          : 'پرداخت شده (آزمایشی)';

      const paymentInfo: OrderPaymentInfo = {
        methodId: selectedMethod.id,
        methodTitle: selectedMethod.title,
        status: paymentStatus,
        installmentCount: selectedMethod.installmentCount,
        installmentAmount: selectedMethod.isInstallment
          ? installmentSplit.otherInstallment
          : finalTotal,
        receiptRef: extraReceipt?.receiptRef,
        receiptImageUrl: extraReceipt?.receiptImageUrl,
      };

      const shippingInfo: OrderShippingInfo = {
        methodId: selectedShippingMethod.id,
        methodTitle: selectedShippingMethod.title,
        cost: shippingCost,
        isFree: shippingCalc.isFree,
      };

      const order = await onSubmitOrder(
        customer,
        appliedDiscount,
        paymentInfo,
        shippingInfo,
        getOrderIdempotencyKey()
      );
      if (!order) return;

      idempotencyKeyRef.current = null;
      cartFingerprintRef.current = '';
      setCompletedOrder(order);
      setStep('success');
      setPendingCustomer(null);
      setAppliedDiscount(null);
      setDiscountInput('');
      setDiscountFeedback(null);
      setFullName('');
      setMobile('');
      setAddress('');
      setPostalCode('');
      setReceiptRef('');
      setReceiptImageUrl('');
      setReceiptError(null);
      setFormErrors({});
    } catch (err) {
      setSubmitOrderError(
        err instanceof Error
          ? err.message
          : 'خطا در ثبت سفارش روی سرور. لطفاً دوباره تلاش کنید.'
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleCheckoutSubmit = (event: FormEvent) => {
    event.preventDefault();
    const customer = validateCheckoutForm();
    if (!customer) return;

    if (selectedMethod.id === 'cod') {
      finalizeOrder(customer);
    } else if (selectedMethod.id === 'card_to_card') {
      setPendingCustomer(customer);
      setStep('card_to_card');
    } else {
      setPendingCustomer(customer);
      setStep('gateway');
    }
  };

  const handleReceiptFileChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.type.toLowerCase()) && !extOk) {
      setReceiptError('فرمت تصویر فیش معتبر نیست. لطفاً فقط JPG، PNG یا WebP انتخاب کنید.');
      if (receiptInputRef.current) {
        receiptInputRef.current.value = '';
      }
      return;
    }
    if (file.type && !ALLOWED_RECEIPT_MIME_TYPES.has(file.type.toLowerCase())) {
      setReceiptError('فرمت تصویر فیش معتبر نیست. لطفاً فقط JPG، PNG یا WebP انتخاب کنید.');
      if (receiptInputRef.current) {
        receiptInputRef.current.value = '';
      }
      return;
    }
    setReceiptError(null);
    setIsUploadingReceipt(true);
    try {
      const compressed = await compressImageToBase64(file);
      setReceiptImageUrl(compressed.dataUrl);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : 'خطا در بارگذاری تصویر فیش.'
      );
    } finally {
      setIsUploadingReceipt(false);
      if (receiptInputRef.current) {
        receiptInputRef.current.value = '';
      }
    }
  };

  const trimmedReceiptRef = receiptRef.trim();
  const normalizedReceiptRef = normalizeReceiptRef(trimmedReceiptRef);
  const hasInvalidNonEmptyRef =
    trimmedReceiptRef.length > 0 && !normalizedReceiptRef;
  const hasValidReceiptImage = receiptImageUrl.length > 0;
  const canConfirmCardToCard =
    !hasInvalidNonEmptyRef && (hasValidReceiptImage || Boolean(normalizedReceiptRef));

  const handleConfirmCardToCard = () => {
    if (!pendingCustomer) return;
    if (hasInvalidNonEmptyRef) {
      setReceiptError(
        'کد پیگیری باید فقط شامل عدد (فارسی یا انگلیسی) و حداقل ۴ رقم بدون فاصله باشد.'
      );
      return;
    }
    if (!hasValidReceiptImage && !normalizedReceiptRef) {
      setReceiptError(CARD_TO_CARD_REQUIRED_HINT);
      return;
    }
    setReceiptError(null);
    finalizeOrder(pendingCustomer, {
      receiptRef: normalizedReceiptRef ?? '',
      receiptImageUrl: receiptImageUrl || undefined,
    });
  };

  const handleCopyCardNumber = async () => {
    try {
      await navigator.clipboard.writeText(
        cardToCardInfo.cardNumber.replace(/[\s-]/g, '')
      );
      setCopiedCardNumber(true);
      window.setTimeout(() => setCopiedCardNumber(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleCopyTrackingCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const headerTitle =
    step === 'cart'
      ? 'سبد خرید'
      : step === 'checkout'
      ? 'ارسال و روش پرداخت'
      : step === 'card_to_card'
      ? 'پرداخت کارت‌به‌کارت'
      : step === 'gateway'
      ? 'درگاه پرداخت (آزمایشی)'
      : 'سفارش ثبت شد';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-[2px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="animate-drawer-in w-full max-w-md h-full bg-white shadow-2xl border-r border-slate-200 flex flex-col"
      >
        {/* Header */}
        <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {(step === 'checkout' ||
              step === 'gateway' ||
              step === 'card_to_card') && (
              <button
                type="button"
                onClick={() =>
                  setStep(
                    step === 'gateway' || step === 'card_to_card'
                      ? 'checkout'
                      : 'cart'
                  )
                }
                aria-label="بازگشت به مرحله قبل"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            <ShoppingBag className="w-5 h-5 text-blue-600" strokeWidth={1.8} />
            <h2 className="text-base font-bold text-slate-900">{headerTitle}</h2>
            {step === 'cart' && (
              <span className="text-xs text-slate-500 tabular-nums">
                ({toPersianDigits(totalUnits)} کالا)
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن سبد خرید"
            className="w-9 h-9 rounded-lg hover:bg-slate-100 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Cart Items & Discount */}
        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {enrichedItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
                  <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <ShoppingBag className="w-6 h-6" strokeWidth={1.6} />
                  </div>
                  <p className="text-base font-semibold text-slate-900">
                    سبد خرید شما خالی است
                  </p>
                  <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
                    روی هر محصول کلیک کنید تا رنگ و مدل سازگار را انتخاب کرده و به سبد اضافه نمایید.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-2 h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    بازگشت به فروشگاه
                  </button>
                </div>
              ) : (
                <>
                  <ul className="divide-y divide-slate-100">
                    {enrichedItems.map(({ item, product }) => {
                      const key = `${item.productId}-${item.colorName}-${item.selectedModel}-${item.selectedDesign || ''}`;
                      const maxStock = getEffectiveStock(
                        product,
                        item.colorName,
                        item.selectedModel
                      );
                      const atMaxStock = item.quantity >= maxStock;
                      const variantChips = [
                        item.colorName
                          ? { type: 'color' as const, text: item.colorName, hex: item.colorHex }
                          : null,
                        item.selectedModel
                          ? { type: 'text' as const, text: item.selectedModel }
                          : null,
                        item.selectedDesign
                          ? { type: 'text' as const, text: item.selectedDesign }
                          : null,
                      ].filter(Boolean) as Array<
                        | { type: 'color'; text: string; hex: string }
                        | { type: 'text'; text: string }
                      >;
                      return (
                        <li key={key} className="py-4 first:pt-0 flex gap-3.5">
                          <div className="w-20 h-20 rounded-lg bg-[#E7EDF3] overflow-hidden shrink-0 border border-slate-200/70">
                            <ProductVisual
                              product={product}
                              selectedColorHex={item.colorHex}
                            />
                          </div>

                          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-semibold text-slate-900 leading-snug line-clamp-2">
                                {product.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() =>
                                  onRemoveItem(
                                    item.productId,
                                    item.colorName,
                                    item.selectedModel,
                                    item.selectedDesign
                                  )
                                }
                                aria-label={`حذف ${product.name}`}
                                className="p-1 text-slate-400 hover:text-slate-700 transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" strokeWidth={1.7} />
                              </button>
                            </div>

                            {variantChips.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                                {variantChips.map((chip, chipIdx) => (
                                  <span
                                    key={`${chip.type}-${chip.text}`}
                                    className="inline-flex items-center gap-1.5"
                                  >
                                    {chipIdx > 0 && (
                                      <span aria-hidden="true" className="text-slate-300">
                                        ·
                                      </span>
                                    )}
                                    {chip.type === 'color' ? (
                                      <span className="inline-flex items-center gap-1">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full border border-slate-300"
                                          style={{ backgroundColor: chip.hex }}
                                        />
                                        {chip.text}
                                      </span>
                                    ) : (
                                      <span>{chip.text}</span>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="mt-auto pt-1.5 flex items-center justify-between gap-2">
                              <div className="h-8 rounded-lg border border-slate-200 bg-slate-50 flex items-center">
                                <button
                                  type="button"
                                  disabled={atMaxStock}
                                  aria-label="افزایش تعداد"
                                  onClick={() =>
                                    onUpdateQuantity(
                                      item.productId,
                                      item.colorName,
                                      item.selectedModel,
                                      1,
                                      item.selectedDesign
                                    )
                                  }
                                  className="w-7 h-full flex items-center justify-center text-slate-700 hover:text-blue-600 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-7 text-center text-xs font-semibold tabular-nums text-slate-900">
                                  {toPersianDigits(item.quantity)}
                                </span>
                                <button
                                  type="button"
                                  aria-label="کاهش تعداد"
                                  onClick={() =>
                                    onUpdateQuantity(
                                      item.productId,
                                      item.colorName,
                                      item.selectedModel,
                                      -1,
                                      item.selectedDesign
                                    )
                                  }
                                  className="w-7 h-full flex items-center justify-center text-slate-700 hover:text-blue-600 cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {(() => {
                                const retailUnit = getModelUnitPrice(
                                  product,
                                  item.selectedModel
                                );
                                const lineRetail = retailUnit * item.quantity;
                                const linePartner = isPartnerEligible
                                  ? applyPartnerDiscount(retailUnit, partnerPct) *
                                    item.quantity
                                  : lineRetail;
                                return isPartnerEligible ? (
                                  <div className="text-left leading-tight">
                                    <p className="text-[11px] text-slate-400 line-through tabular-nums whitespace-nowrap">
                                      {formatPriceToman(lineRetail)}
                                    </p>
                                    <p className="text-sm font-bold text-blue-700 tabular-nums whitespace-nowrap">
                                      {formatPriceToman(linePartner)}
                                    </p>
                                  </div>
                                ) : (
                                  <p className="text-sm font-bold text-blue-950 tabular-nums whitespace-nowrap">
                                    {formatPriceToman(lineRetail)}
                                  </p>
                                );
                              })()}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Discount Code Box */}
                  <div className="pt-4 border-t border-slate-100 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <Tag className="w-3.5 h-3.5 text-blue-600" />
                      <span>کد تخفیف</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={discountInput}
                        disabled={Boolean(appliedDiscount)}
                        onChange={(e) => {
                          setDiscountInput(e.target.value);
                          if (discountFeedback?.type === 'error') {
                            setDiscountFeedback(null);
                          }
                        }}
                        placeholder="CASELINE10 یا WELCOME"
                        aria-label="کد تخفیف"
                        className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none disabled:opacity-75 text-left"
                      />
                      {appliedDiscount ? (
                        <button
                          type="button"
                          onClick={handleRemoveDiscount}
                          className="h-10 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap cursor-pointer"
                        >
                          حذف کد
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isValidatingCoupon}
                          onClick={() => void handleApplyDiscount()}
                          className="h-10 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {isValidatingCoupon ? 'بررسی...' : 'اعمال'}
                        </button>
                      )}
                    </div>

                    {discountFeedback ? (
                      <p
                        className={`text-xs ${
                          discountFeedback.type === 'success'
                            ? 'text-emerald-700'
                            : 'text-rose-600'
                        }`}
                      >
                        {discountFeedback.text}
                      </p>
                    ) : sampleActiveCodes.length > 0 ? (
                      <p className="text-xs text-slate-400">
                        کدهای نمونه:{' '}
                        {sampleActiveCodes.map((c, idx) => (
                          <span key={c.code}>
                            {idx > 0 && ' · '}
                            <button
                              type="button"
                              onClick={() => setDiscountInput(c.code)}
                              className="text-blue-600 hover:underline font-medium cursor-pointer"
                            >
                              {c.code}
                            </button>
                          </span>
                        ))}
                      </p>
                    ) : null}
                    {submitOrderError && (
                      <p className="text-xs text-rose-600 font-medium pt-1">
                        {submitOrderError}
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            {enrichedItems.length > 0 && (
              <div className="p-5 border-t border-slate-200 bg-slate-50/80 space-y-3 shrink-0">
                <div className="space-y-1.5 text-sm">
                  {partnerPct > 0 && remainingForPartner > 0 && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200/80 text-[11px] text-amber-800 leading-relaxed mb-1">
                      برای فعال شدن قیمت همکاری ({toPersianDigits(partnerPct)}٪ تخفیف)، حداقل مبلغ سبد خرید باید{' '}
                      <strong>{formatPriceToman(minPartnerOrder)}</strong> باشد (
                      <strong className="tabular-nums">
                        {formatPriceToman(remainingForPartner)}
                      </strong>{' '}
                      دیگر باقی مانده).
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>جمع کالاها</span>
                    <span className="tabular-nums font-medium text-slate-900">
                      {formatPriceToman(retailSubtotal)}
                    </span>
                  </div>
                  {isPartnerEligible && partnerSavings > 0 && (
                    <div className="flex items-center justify-between text-blue-700">
                      <span>تخفیف همکاری ({toPersianDigits(partnerPct)}٪)</span>
                      <span className="tabular-nums font-semibold">
                        − {formatPriceToman(partnerSavings)}
                      </span>
                    </div>
                  )}
                  {appliedDiscount && discountAmount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700">
                      <span>تخفیف ({appliedDiscount.code})</span>
                      <span className="tabular-nums font-medium">
                        − {formatPriceToman(discountAmount)}
                      </span>
                    </div>
                  )}
                  {shippingSettings.freeShippingThreshold > 0 && (
                    <p className="text-[11px] text-slate-500 pt-0.5">
                      {remainingForFreeShipping === 0
                        ? 'سفارش شما مشمول ارسال رایگان است.'
                        : `${formatPriceToman(
                            remainingForFreeShipping
                          )} تا ارسال رایگان باقی مانده است.`}
                    </p>
                  )}
                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">
                      جمع کالاها پس از تخفیف
                    </span>
                    <span className="text-base font-bold text-blue-900 tabular-nums">
                      {formatPriceToman(subtotalAfterDiscount)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleProceedToCheckout}
                    className="flex-1 h-11 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    ادامه و انتخاب روش پرداخت
                  </button>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="h-11 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    خالی کردن
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Step 2: Shipping Form & Payment Gateway Selection */}
        {step === 'checkout' && (
          <form
            onSubmit={handleCheckoutSubmit}
            className="flex-1 flex flex-col overflow-hidden"
            noValidate
          >
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Customer Fields */}
              <div className="space-y-3.5">
                <p className="text-xs font-bold text-slate-500">
                  ۱. اطلاعات تحویل‌گیرنده
                </p>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    نام و نام خانوادگی
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (formErrors.fullName) {
                        setFormErrors((prev) => ({
                          ...prev,
                          fullName: undefined,
                        }));
                      }
                    }}
                    placeholder="مثلاً سارا محمدی"
                    className={`w-full h-10 px-3 rounded-lg border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                      formErrors.fullName
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                        : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                    }`}
                  />
                  {formErrors.fullName && (
                    <p className="text-xs text-rose-600">
                      {formErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-mobile"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      شماره موبایل
                    </label>
                    <input
                      id="checkout-mobile"
                      type="tel"
                      inputMode="numeric"
                      dir="ltr"
                      value={mobile}
                      onChange={(e) => {
                        setMobile(e.target.value);
                        if (formErrors.mobile) {
                          setFormErrors((prev) => ({
                            ...prev,
                            mobile: undefined,
                          }));
                        }
                      }}
                      placeholder="09123456789"
                      className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-left text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                        formErrors.mobile
                          ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                          : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                      }`}
                    />
                    {formErrors.mobile && (
                      <p className="text-xs text-rose-600">
                        {formErrors.mobile}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="checkout-postal"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      کد پستی (۱۰ رقم)
                    </label>
                    <input
                      id="checkout-postal"
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      maxLength={10}
                      value={postalCode}
                      onChange={(e) => {
                        setPostalCode(e.target.value);
                        if (formErrors.postalCode) {
                          setFormErrors((prev) => ({
                            ...prev,
                            postalCode: undefined,
                          }));
                        }
                      }}
                      placeholder="1234567890"
                      className={`w-full h-10 px-3 rounded-lg border text-sm tabular-nums text-left text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors ${
                        formErrors.postalCode
                          ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                          : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                      }`}
                    />
                    {formErrors.postalCode && (
                      <p className="text-xs text-rose-600">
                        {formErrors.postalCode}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-address"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    آدرس کامل
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={2}
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      if (formErrors.address) {
                        setFormErrors((prev) => ({
                          ...prev,
                          address: undefined,
                        }));
                      }
                    }}
                    placeholder="استان، شهر، خیابان، کوچه، پلاک و واحد..."
                    className={`w-full p-3 rounded-lg border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none transition-colors resize-none leading-relaxed ${
                      formErrors.address
                        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                        : 'border-slate-200 bg-slate-50 focus:border-blue-600 focus:bg-white'
                    }`}
                  />
                  {formErrors.address && (
                    <p className="text-xs text-rose-600">
                      {formErrors.address}
                    </p>
                  )}
                </div>
              </div>

              {/* Shipping Method Selector */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-500">
                    ۲. انتخاب روش ارسال
                  </p>
                  {shippingSettings.freeShippingThreshold > 0 &&
                    remainingForFreeShipping === 0 && (
                      <span className="text-[11px] font-semibold text-emerald-700">
                        ارسال رایگان فعال شد
                      </span>
                    )}
                </div>

                <div
                  role="radiogroup"
                  aria-label="انتخاب روش ارسال"
                  className="space-y-2"
                >
                  {availableShippingMethods.map((method) => {
                    const active = method.id === selectedShippingMethod.id;
                    const calc = calculateShippingCost(
                      subtotalAfterDiscount,
                      method,
                      shippingSettings
                    );
                    return (
                      <button
                        key={method.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedShippingId(method.id)}
                        className={`w-full p-3 rounded-xl border text-right transition-all cursor-pointer flex items-start gap-3 ${
                          active
                            ? 'border-blue-600 bg-blue-50/60'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Truck className="w-4 h-4" strokeWidth={1.9} />
                        </span>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {method.title}
                            </span>
                            <span
                              className={`text-xs font-bold tabular-nums whitespace-nowrap ${
                                calc.isFree
                                  ? 'text-emerald-700'
                                  : 'text-slate-800'
                              }`}
                            >
                              {calc.isFree
                                ? 'رایگان'
                                : formatPriceToman(calc.cost)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {method.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Method Selector */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <p className="text-xs font-bold text-slate-500">
                  ۳. انتخاب درگاه پرداخت (نقدی و اقساطی)
                </p>

                <div
                  role="radiogroup"
                  aria-label="انتخاب روش پرداخت"
                  className="space-y-2"
                >
                  {availablePaymentMethods.map((method) => {
                    const active = method.id === selectedMethod.id;
                    const split = calculateInstallmentSplit(
                      finalTotal,
                      method.installmentCount
                    );
                    const Icon = method.isInstallment
                      ? CalendarClock
                      : method.id === 'card_to_card'
                      ? Landmark
                      : method.id === 'cod'
                      ? Wallet
                      : CreditCard;

                    return (
                      <button
                        key={method.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSelectedPaymentId(method.id)}
                        className={`w-full p-3 rounded-xl border text-right transition-all cursor-pointer flex items-start gap-3 ${
                          active
                            ? 'border-blue-600 bg-blue-50/60'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: method.accentHex }}
                        >
                          <Icon className="w-4 h-4" strokeWidth={1.9} />
                        </span>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              {method.title}
                            </span>
                            <span
                              className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                active
                                  ? 'border-blue-600 bg-blue-600'
                                  : 'border-slate-300'
                              }`}
                            >
                              {active && (
                                <Check
                                  className="w-2.5 h-2.5 text-white"
                                  strokeWidth={3}
                                />
                              )}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {method.subtitle}
                          </p>
                          {method.isInstallment && active && (
                            <p className="text-xs font-medium text-blue-800 pt-1 tabular-nums">
                              قسط اول امروز:{' '}
                              {formatPriceToman(split.firstInstallment)} · ۳ قسط
                              بعدی: {formatPriceToman(split.otherInstallment)}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mini Order Summary */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>تعداد کالاها</span>
                  <span className="tabular-nums">
                    {toPersianDigits(totalUnits)} عدد
                  </span>
                </div>
                {isPartnerEligible && partnerSavings > 0 && (
                  <div className="flex items-center justify-between text-blue-700">
                    <span>تخفیف همکاری ({toPersianDigits(partnerPct)}٪)</span>
                    <span className="tabular-nums font-semibold">
                      − {formatPriceToman(partnerSavings)}
                    </span>
                  </div>
                )}
                {appliedDiscount && discountAmount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>تخفیف ({appliedDiscount.code})</span>
                    <span className="tabular-nums">
                      − {formatPriceToman(discountAmount)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-slate-600">
                  <span>ارسال ({selectedShippingMethod.title})</span>
                  <span
                    className={`tabular-nums font-medium ${
                      shippingCalc.isFree ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {shippingCalc.isFree
                      ? 'رایگان'
                      : formatPriceToman(shippingCost)}
                  </span>
                </div>
                <div className="flex items-center justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-200/80">
                  <span>مبلغ نهایی سفارش</span>
                  <span className="text-blue-900 tabular-nums">
                    {formatPriceToman(finalTotal)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-slate-200 bg-slate-50/80 flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="flex-1 h-11 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {selectedMethod.id === 'cod'
                  ? 'ثبت نهایی سفارش'
                  : `ادامه به ${selectedMethod.title}`}
              </button>
              <button
                type="button"
                onClick={() => setStep('cart')}
                className="h-11 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                بازگشت
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Simulated Iranian Payment Gateway Screen */}
        {step === 'gateway' && pendingCustomer && (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-800 leading-relaxed">
                این صفحه یک <strong>پیش‌نمایش آزمایشی</strong> از درگاه پرداخت است. برای اتصال واقعی به اسنپ‌پی، ترب‌پی یا دیجی‌پی، قرارداد پذیرندگی و کلید API رسمی روی سرور مورد نیاز است.
              </div>

              <div className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-200/80">
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ backgroundColor: selectedMethod.accentHex }}
                  >
                    {selectedMethod.isInstallment ? (
                      <CalendarClock className="w-5 h-5" />
                    ) : (
                      <ShieldCheck className="w-5 h-5" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {selectedMethod.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      پذیرنده: فروشگاه کیس لاین
                    </p>
                  </div>
                </div>

                <dl className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">خریدار</dt>
                    <dd className="font-medium text-slate-900">
                      {pendingCustomer.fullName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">مبلغ کل سفارش</dt>
                    <dd className="font-bold text-slate-900 tabular-nums">
                      {formatPriceToman(finalTotal)}
                    </dd>
                  </div>
                  {selectedMethod.isInstallment && (
                    <>
                      <div className="flex items-center justify-between text-blue-800">
                        <dt>قسط اول (پرداخت امروز)</dt>
                        <dd className="font-bold tabular-nums">
                          {formatPriceToman(installmentSplit.firstInstallment)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <dt>باقیمانده (۳ قسط ماهانه)</dt>
                        <dd className="tabular-nums">
                          هر قسط{' '}
                          {formatPriceToman(installmentSplit.otherInstallment)}
                        </dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </div>

            <div className="space-y-2.5">
              {submitOrderError && (
                <p className="text-xs text-rose-600 font-medium text-center">
                  {submitOrderError}
                </p>
              )}
              <button
                type="button"
                disabled={isSubmittingOrder}
                onClick={() => void finalizeOrder(pendingCustomer)}
                className="w-full h-12 rounded-lg text-white text-sm font-semibold transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
                style={{ backgroundColor: selectedMethod.accentHex }}
              >
                {isSubmittingOrder
                  ? 'در حال ثبت سفارش در سرور...'
                  : selectedMethod.isInstallment
                  ? `تایید و پرداخت آزمایشی قسط اول (${formatPriceToman(
                      installmentSplit.firstInstallment
                    )})`
                  : `تایید و پرداخت آزمایشی (${formatPriceToman(finalTotal)})`}
              </button>
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-11 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium cursor-pointer"
              >
                انصراف و بازگشت به فرم
              </button>
            </div>
          </div>
        )}

        {/* Step 3B: Card-to-Card Transfer & Receipt Submission */}
        {step === 'card_to_card' && pendingCustomer && (
          <div className="flex-1 overflow-y-auto p-5 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-teal-200 bg-teal-50/60 space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-teal-800">
                  <span className="font-semibold">
                    {cardToCardInfo.bankName}
                  </span>
                  <span>به نام: {cardToCardInfo.cardHolder}</span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-teal-200/80 px-3.5 py-3">
                  <span
                    dir="ltr"
                    className="text-base sm:text-lg font-bold tracking-wider text-slate-900 tabular-nums"
                  >
                    {cardToCardInfo.cardNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCardNumber}
                    className="h-8 px-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {copiedCardNumber ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>کپی شد</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>کپی</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex items-center justify-between text-sm pt-1">
                  <span className="text-teal-800">مبلغ قابل واریز</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatPriceToman(finalTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="receipt-ref-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  کد پیگیری واریز (فقط عدد، حداقل ۴ رقم)
                </label>
                <input
                  id="receipt-ref-input"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={receiptRef}
                  onChange={(e) => {
                    setReceiptRef(e.target.value);
                    if (receiptError) setReceiptError(null);
                    if (submitOrderError) setSubmitOrderError(null);
                  }}
                  placeholder="مثلاً 4829 یا 123456789"
                  className={`w-full h-10 px-3 rounded-lg border text-sm text-left text-slate-900 tabular-nums focus:bg-white focus:outline-none ${
                    hasInvalidNonEmptyRef
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                      : 'border-slate-200 bg-slate-50 focus:border-teal-600'
                  }`}
                />
                {hasInvalidNonEmptyRef && (
                  <p className="text-[11px] text-rose-600">
                    کد پیگیری فقط باید شامل عدد فارسی یا انگلیسی (حداقل ۴ رقم، بدون فاصله) باشد.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  تصویر فیش واریزی (JPG، PNG یا WebP)
                </p>
                <input
                  ref={receiptInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleReceiptFileChange}
                  className="hidden"
                />
                {receiptImageUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 flex items-center gap-3">
                    <img
                      src={receiptImageUrl}
                      alt="فیش واریزی انتخاب‌شده"
                      className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                    />
                    <span className="text-xs text-emerald-700 font-medium flex-1">
                      تصویر فیش پیوست شد.
                    </span>
                    <button
                      type="button"
                      onClick={() => setReceiptImageUrl('')}
                      aria-label="حذف تصویر فیش"
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isUploadingReceipt}
                    onClick={() => receiptInputRef.current?.click()}
                    className="w-full h-10 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/40 text-slate-600 text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {isUploadingReceipt
                        ? 'در حال فشرده‌سازی فیش...'
                        : 'آپلود تصویر فیش واریزی'}
                    </span>
                  </button>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2">
                {CARD_TO_CARD_REQUIRED_HINT}
              </p>

              {(receiptError || submitOrderError) && (
                <p className="text-xs text-rose-600 font-medium">
                  {receiptError || submitOrderError}
                </p>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={!canConfirmCardToCard || isSubmittingOrder || isUploadingReceipt}
                onClick={handleConfirmCardToCard}
                className="w-full h-11 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {isSubmittingOrder
                  ? 'در حال ثبت سفارش...'
                  : 'ثبت نهایی سفارش و ارسال رسید'}
              </button>
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full h-10 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-medium cursor-pointer"
              >
                بازگشت و تغییر روش پرداخت
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Order Success */}
        {step === 'success' && completedOrder && (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9" strokeWidth={1.8} />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900">
                سفارش شما با موفقیت ثبت شد
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xs">
                سپاس از خرید شما. سفارش شما ذخیره شد و موجودی انبار به‌روزرسانی گردید.
              </p>
            </div>

            <div className="w-full p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
              <p className="text-xs text-slate-500">کد رهگیری سفارش شما</p>
              <div className="flex items-center justify-center gap-2">
                <span
                  dir="ltr"
                  className="text-lg font-bold tracking-wider text-blue-900 tabular-nums"
                >
                  {completedOrder.trackingCode}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyTrackingCode(completedOrder.trackingCode)
                  }
                  aria-label="کپی کد رهگیری"
                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                >
                  {copiedCode ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
              {completedOrder.shipping && (
                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-600">
                  <span>روش ارسال</span>
                  <span className="font-semibold text-slate-900 tabular-nums">
                    {completedOrder.shipping.methodTitle} (
                    {completedOrder.shipping.isFree
                      ? 'رایگان'
                      : formatPriceToman(completedOrder.shipping.cost)}
                    )
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>روش پرداخت</span>
                <span className="font-semibold text-slate-900">
                  {completedOrder.payment?.methodTitle || 'ثبت مستقیم'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>مبلغ نهایی</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatPriceToman(completedOrder.totalAmount)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>وضعیت فعلی</span>
                <span className="font-semibold text-blue-700">
                  {completedOrder.status}
                </span>
              </div>
            </div>

            <div className="w-full flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOrders();
                }}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                مشاهده در «سفارش‌های من»
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full h-11 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
              >
                بازگشت به فروشگاه
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
