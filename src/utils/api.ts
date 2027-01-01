import type {
  CardToCardSettings,
  CategoryDefinition,
  CategoryId,
  CustomerInfo,
  DiscountRule,
  FooterSettings,
  GatewayConfig,
  GatewayConfigsMap,
  HeroBannerSettings,
  HomepageSectionConfig,
  Order,
  OrderStatus,
  PartnerRequest,
  PartnerSettings,
  PaymentMethodId,
  Product,
  ProductReview,
  ReviewStatus,
  SeasonalThemeSettings,
  ShippingMethodId,
  ShippingSettings,
  StockAlert,
  StockNoticeSettings,
  StoreBackupPayload,
  ParsedProxyInfo,
  TelegramActivityLog,
  TelegramAdminPayload,
  TelegramBotConfig,
  TelegramDiagnosticsResult,
  TelegramLiveStatus,
  UserRole,
} from '../types/store';

export interface PublicUserAccount {
  id: string;
  fullName: string;
  mobile: string;
  role?: UserRole;
  partnerDiscount?: number;
  isBlocked?: boolean;
  partnerRequest?: PartnerRequest;
  defaultAddress?: string;
  defaultPostalCode?: string;
  createdAt: string;
}

export interface AdminUserRecord extends PublicUserAccount {
  role: UserRole;
  partnerDiscount: number;
  isBlocked: boolean;
  ordersCount: number;
  totalSpent: number;
}

export interface PublicStoreSnapshot {
  products: Product[];
  categories: CategoryDefinition[];
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  footerSettings: FooterSettings;
  homepageSections?: HomepageSectionConfig[];
  stockNotice?: StockNoticeSettings;
  seasonalTheme?: SeasonalThemeSettings;
  shippingSettings: ShippingSettings;
  heroBanner: HeroBannerSettings;
  approvedReviews: ProductReview[];
  partnerSettings: PartnerSettings;
}

export interface AdminStatusResponse {
  configured: boolean;
  source: 'env' | 'db' | 'none';
}

export interface AdminStateSnapshot {
  products: Product[];
  categories: CategoryDefinition[];
  orders: Order[];
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  discountCodes: DiscountRule[];
  gatewayConfigs: GatewayConfigsMap;
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  footerSettings: FooterSettings;
  homepageSections?: HomepageSectionConfig[];
  stockNotice?: StockNoticeSettings;
  seasonalTheme?: SeasonalThemeSettings;
  shippingSettings: ShippingSettings;
  heroBanner: HeroBannerSettings;
  usersCount: number;
  users: AdminUserRecord[];
  partnerSettings: PartnerSettings;
  adminConfig: AdminStatusResponse;
  isSuperAdmin?: boolean;
}

// Keep session tokens strictly in JS memory (never in localStorage/sessionStorage)
let adminToken: string | null = null;
let userToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export function setUserToken(token: string | null): void {
  userToken = token;
}

export function getUserToken(): string | null {
  return userToken;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  authRole?: 'admin' | 'user'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (authRole === 'admin' && (adminToken || userToken)) {
    headers.Authorization = `Bearer ${adminToken || userToken}`;
  } else if (authRole === 'user' && userToken) {
    headers.Authorization = `Bearer ${userToken}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const serverMsg =
      data && typeof data === 'object' && 'error' in data
        ? String((data as { error: unknown }).error)
        : `خطا در ارتباط با سرور (${response.status})`;
    const err = new Error(serverMsg) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return data as T;
}

export const storeApi = {
  getStore(): Promise<PublicStoreSnapshot> {
    return apiRequest<PublicStoreSnapshot>('/api/store');
  },

  validateCoupon(
    code: string,
    subtotal: number
  ): Promise<{
    valid: boolean;
    rule: DiscountRule | null;
    discountAmount: number;
    error: string | null;
  }> {
    const role = userToken ? 'user' : undefined;
    return apiRequest(
      '/api/coupons/validate',
      {
        method: 'POST',
        body: JSON.stringify({ code, subtotal }),
      },
      role
    );
  },

  createOrder(
    payload: {
      items: Array<{
        productId: string;
        colorName: string;
        selectedModel: string;
        selectedDesign?: string;
        quantity: number;
      }>;
      customer: CustomerInfo;
      discountCode: string | null;
      shippingMethodId: ShippingMethodId;
      payment: {
        methodId: PaymentMethodId;
        receiptRef?: string;
        receiptImageUrl?: string;
      };
    },
    idempotencyKey?: string
  ): Promise<{ order: Order; duplicate?: boolean }> {
    const role = userToken ? 'user' : undefined;
    const extraHeaders: Record<string, string> = {};
    if (idempotencyKey) {
      extraHeaders['Idempotency-Key'] = idempotencyKey;
    }
    return apiRequest(
      '/api/orders',
      {
        method: 'POST',
        headers: extraHeaders,
        body: JSON.stringify(payload),
      },
      role
    );
  },

  trackOrder(trackingCode: string, mobile: string): Promise<{ order: Order }> {
    return apiRequest('/api/orders/track', {
      method: 'POST',
      body: JSON.stringify({ trackingCode, mobile }),
    });
  },

  lookupOrders(
    entries: Array<{ trackingCode: string; mobile: string }>
  ): Promise<{ orders: Order[] }> {
    return apiRequest('/api/orders/lookup', {
      method: 'POST',
      body: JSON.stringify({ entries }),
    });
  },

  resubmitOrderReceipt(
    orderId: string,
    payload: {
      receiptRef?: string;
      receiptImageUrl?: string;
      trackingCode?: string;
      mobile?: string;
    }
  ): Promise<{ order: Order }> {
    const role = userToken ? 'user' : undefined;
    return apiRequest(
      `/api/orders/${encodeURIComponent(orderId)}/resubmit-receipt`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      role
    );
  },

  submitReview(payload: {
    productId: string;
    authorName: string;
    rating: number;
    comment: string;
  }): Promise<{ review: ProductReview }> {
    return apiRequest('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitStockAlert(payload: {
    productId: string;
    colorName: string;
    selectedModel: string;
    mobile: string;
  }): Promise<{ alert: StockAlert }> {
    return apiRequest('/api/stock-alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

export const authApi = {
  async register(payload: {
    fullName: string;
    mobile: string;
    password: string;
  }): Promise<{ user: PublicUserAccount; token: string }> {
    const res = await apiRequest<{ user: PublicUserAccount; token: string }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setUserToken(res.token);
    return res;
  },

  async login(payload: {
    mobile: string;
    password: string;
  }): Promise<{ user: PublicUserAccount; token: string }> {
    const res = await apiRequest<{ user: PublicUserAccount; token: string }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setUserToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    await apiRequest('/api/auth/logout', { method: 'POST' }, 'user').catch(
      () => undefined
    );
    setUserToken(null);
  },

  getMe(): Promise<{ user: PublicUserAccount; orders: Order[] }> {
    return apiRequest('/api/auth/me', {}, 'user');
  },

  updateProfile(payload: {
    fullName: string;
    defaultAddress?: string;
    defaultPostalCode?: string;
  }): Promise<{ user: PublicUserAccount }> {
    return apiRequest(
      '/api/auth/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      'user'
    );
  },

  async changePassword(newPassword: string): Promise<{ ok: boolean; token?: string }> {
    const res = await apiRequest<{ ok: boolean; token?: string }>(
      '/api/auth/password',
      { method: 'POST', body: JSON.stringify({ newPassword }) },
      'user'
    );
    if (res.token) setUserToken(res.token);
    return res;
  },

  submitPartnerRequest(payload: {
    shopName: string;
    city: string;
    description?: string;
  }): Promise<{ user: PublicUserAccount }> {
    return apiRequest(
      '/api/auth/partner-request',
      { method: 'POST', body: JSON.stringify(payload) },
      'user'
    );
  },
};

export const adminApi = {
  getStatus(): Promise<AdminStatusResponse> {
    return apiRequest('/api/admin/status');
  },

  checkSession(): Promise<{ authenticated: boolean; isSuperAdmin?: boolean }> {
    return apiRequest('/api/admin/session', {}, 'admin');
  },

  async setup(password: string): Promise<{ ok: boolean; token: string; source: 'db' }> {
    const res = await apiRequest<{ ok: boolean; token: string; source: 'db' }>(
      '/api/admin/setup',
      { method: 'POST', body: JSON.stringify({ password }) }
    );
    setAdminToken(res.token);
    return res;
  },

  async login(
    password: string
  ): Promise<{ ok: boolean; token: string; source: 'env' | 'db' }> {
    const res = await apiRequest<{
      ok: boolean;
      token: string;
      source: 'env' | 'db';
    }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    setAdminToken(res.token);
    return res;
  },

  async logout(): Promise<void> {
    await apiRequest('/api/admin/logout', { method: 'POST' }, 'admin').catch(
      () => undefined
    );
    setAdminToken(null);
  },

  async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; token?: string }> {
    const res = await apiRequest<{ ok: boolean; token?: string }>(
      '/api/admin/password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      'admin'
    );
    if (res.token) setAdminToken(res.token);
    return res;
  },

  getState(): Promise<AdminStateSnapshot> {
    return apiRequest('/api/admin/state', {}, 'admin');
  },

  getUsers(): Promise<{
    users: AdminUserRecord[];
    partnerSettings: PartnerSettings;
  }> {
    return apiRequest('/api/admin/users', {}, 'admin');
  },

  updateUser(
    userId: string,
    payload: {
      role?: UserRole;
      partnerDiscount?: number;
      isBlocked?: boolean;
    }
  ): Promise<{ users: AdminUserRecord[]; updatedUser: PublicUserAccount }> {
    return apiRequest(
      `/api/admin/users/${encodeURIComponent(userId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      'admin'
    );
  },

  reviewPartnerRequest(
    userId: string,
    payload: {
      action: 'approve' | 'reject';
      partnerDiscount?: number;
      adminNote?: string;
    }
  ): Promise<{ users: AdminUserRecord[] }> {
    return apiRequest(
      `/api/admin/users/${encodeURIComponent(userId)}/partner-request`,
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    );
  },

  savePartnerSettings(
    minOrderAmount: number
  ): Promise<{ partnerSettings: PartnerSettings }> {
    return apiRequest(
      '/api/admin/partner-settings',
      { method: 'PUT', body: JSON.stringify({ minOrderAmount }) },
      'admin'
    );
  },

  saveProduct(product: Product): Promise<{ product: Product; products: Product[] }> {
    return apiRequest(
      '/api/admin/products',
      { method: 'POST', body: JSON.stringify({ product }) },
      'admin'
    );
  },

  deleteProduct(productId: string): Promise<{ products: Product[] }> {
    return apiRequest(
      `/api/admin/products/${encodeURIComponent(productId)}`,
      { method: 'DELETE' },
      'admin'
    );
  },

  resetProducts(): Promise<{ products: Product[] }> {
    return apiRequest('/api/admin/products/reset', { method: 'POST' }, 'admin');
  },

  bulkUpdatePrices(payload: {
    categoryId: CategoryId;
    direction: 'increase' | 'decrease';
    percent: number;
    roundToThousand: boolean;
    includeOriginalPrice: boolean;
  }): Promise<{ products: Product[] }> {
    return apiRequest(
      '/api/admin/products/bulk-price',
      { method: 'POST', body: JSON.stringify(payload) },
      'admin'
    );
  },

  saveCategories(
    categories: CategoryDefinition[]
  ): Promise<{ categories: CategoryDefinition[] }> {
    return apiRequest(
      '/api/admin/categories',
      { method: 'PUT', body: JSON.stringify({ categories }) },
      'admin'
    );
  },

  updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    cancelReason?: string
  ): Promise<{ orders: Order[]; products: Product[]; users: AdminUserRecord[] }> {
    return apiRequest(
      `/api/admin/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PUT',
        body: JSON.stringify({ status, cancelReason }),
      },
      'admin'
    );
  },

  reviewOrderPayment(
    orderId: string,
    action: 'approve' | 'reject',
    reason?: string
  ): Promise<{
    orders: Order[];
    users: AdminUserRecord[];
    updatedOrder: Order;
  }> {
    return apiRequest(
      `/api/admin/orders/${encodeURIComponent(orderId)}/payment-review`,
      {
        method: 'POST',
        body: JSON.stringify({ action, reason }),
      },
      'admin'
    );
  },

  updateOrderPostal(
    orderId: string,
    postalCode: string
  ): Promise<{ orders: Order[] }> {
    return apiRequest(
      `/api/admin/orders/${encodeURIComponent(orderId)}/postal`,
      { method: 'PUT', body: JSON.stringify({ postalCode }) },
      'admin'
    );
  },

  saveCoupon(
    rule: DiscountRule,
    originalCode?: string
  ): Promise<{ discountCodes: DiscountRule[] }> {
    return apiRequest(
      '/api/admin/coupons',
      { method: 'POST', body: JSON.stringify({ rule, originalCode }) },
      'admin'
    );
  },

  toggleCoupon(code: string): Promise<{ discountCodes: DiscountRule[] }> {
    return apiRequest(
      `/api/admin/coupons/${encodeURIComponent(code)}/toggle`,
      { method: 'PATCH' },
      'admin'
    );
  },

  deleteCoupon(code: string): Promise<{ discountCodes: DiscountRule[] }> {
    return apiRequest(
      `/api/admin/coupons/${encodeURIComponent(code)}`,
      { method: 'DELETE' },
      'admin'
    );
  },

  saveShipping(
    shippingSettings: ShippingSettings
  ): Promise<{ shippingSettings: ShippingSettings }> {
    return apiRequest(
      '/api/admin/shipping',
      { method: 'PUT', body: JSON.stringify({ shippingSettings }) },
      'admin'
    );
  },

  saveHeroBanner(
    heroBanner: HeroBannerSettings
  ): Promise<{ heroBanner: HeroBannerSettings }> {
    return apiRequest(
      '/api/admin/hero-banner',
      { method: 'PUT', body: JSON.stringify({ heroBanner }) },
      'admin'
    );
  },

  saveFooter(
    footerSettings: FooterSettings
  ): Promise<{ footerSettings: FooterSettings }> {
    return apiRequest(
      '/api/admin/footer',
      { method: 'PUT', body: JSON.stringify({ footerSettings }) },
      'admin'
    );
  },

  saveStockNotice(
    stockNotice: StockNoticeSettings
  ): Promise<{ stockNotice: StockNoticeSettings }> {
    return apiRequest(
      '/api/admin/stock-notice',
      { method: 'PUT', body: JSON.stringify({ stockNotice }) },
      'admin'
    );
  },

  saveHomepageSections(
    homepageSections: HomepageSectionConfig[]
  ): Promise<{ homepageSections: HomepageSectionConfig[] }> {
    return apiRequest(
      '/api/admin/homepage-sections',
      { method: 'PUT', body: JSON.stringify({ homepageSections }) },
      'admin'
    );
  },

  saveSeasonalTheme(
    seasonalTheme: SeasonalThemeSettings
  ): Promise<{ seasonalTheme: SeasonalThemeSettings }> {
    return apiRequest(
      '/api/admin/seasonal-theme',
      { method: 'PUT', body: JSON.stringify({ seasonalTheme }) },
      'admin'
    );
  },

  savePaymentMethods(
    enabledPaymentIds: PaymentMethodId[]
  ): Promise<{ enabledPaymentIds: PaymentMethodId[] }> {
    return apiRequest(
      '/api/admin/payment-methods',
      { method: 'PUT', body: JSON.stringify({ enabledPaymentIds }) },
      'admin'
    );
  },

  saveCardInfo(
    cardToCardInfo: CardToCardSettings
  ): Promise<{ cardToCardInfo: CardToCardSettings }> {
    return apiRequest(
      '/api/admin/card-info',
      { method: 'PUT', body: JSON.stringify({ cardToCardInfo }) },
      'admin'
    );
  },

  saveGatewayConfig(
    id: PaymentMethodId,
    config: GatewayConfig
  ): Promise<{ gatewayConfigs: GatewayConfigsMap }> {
    return apiRequest(
      `/api/admin/gateways/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify({ config }) },
      'admin'
    );
  },

  updateReviewStatus(
    reviewId: string,
    status: ReviewStatus
  ): Promise<{ reviews: ProductReview[] }> {
    return apiRequest(
      `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      'admin'
    );
  },

  deleteReview(reviewId: string): Promise<{ reviews: ProductReview[] }> {
    return apiRequest(
      `/api/admin/reviews/${encodeURIComponent(reviewId)}`,
      { method: 'DELETE' },
      'admin'
    );
  },

  deleteStockAlert(alertId: string): Promise<{ stockAlerts: StockAlert[] }> {
    return apiRequest(
      `/api/admin/stock-alerts/${encodeURIComponent(alertId)}`,
      { method: 'DELETE' },
      'admin'
    );
  },

  getBackup(): Promise<StoreBackupPayload> {
    return apiRequest('/api/admin/backup', {}, 'admin');
  },

  restoreBackup(
    payload: StoreBackupPayload
  ): Promise<PublicStoreSnapshot & { orders: Order[]; reviews: ProductReview[]; stockAlerts: StockAlert[]; discountCodes: DiscountRule[]; gatewayConfigs: GatewayConfigsMap }> {
    return apiRequest(
      '/api/admin/restore',
      { method: 'POST', body: JSON.stringify({ payload }) },
      'admin'
    );
  },

  getTelegramConfig(): Promise<TelegramAdminPayload> {
    return apiRequest('/api/admin/telegram/config', {}, 'admin');
  },

  saveTelegramConfig(
    config: Omit<TelegramBotConfig, 'lastUpdateId'>
  ): Promise<TelegramAdminPayload> {
    return apiRequest(
      '/api/admin/telegram/config',
      { method: 'PUT', body: JSON.stringify(config) },
      'admin'
    );
  },

  parseTelegramProxy(
    proxyUrl: string,
    useDirectConnection: boolean
  ): Promise<{ parsedProxy: ParsedProxyInfo }> {
    return apiRequest(
      '/api/admin/telegram/parse-proxy',
      {
        method: 'POST',
        body: JSON.stringify({ proxyUrl, useDirectConnection }),
      },
      'admin'
    );
  },

  runTelegramDiagnostics(payload?: {
    botToken?: string;
    channelId?: string;
    proxyUrl?: string;
    useDirectConnection?: boolean;
  }): Promise<{
    diagnostics: TelegramDiagnosticsResult;
    status: TelegramLiveStatus;
    logs: TelegramActivityLog[];
  }> {
    return apiRequest(
      '/api/admin/telegram/diagnostics',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      'admin'
    );
  },

  restartTelegramBot(): Promise<TelegramAdminPayload> {
    return apiRequest('/api/admin/telegram/restart', { method: 'POST' }, 'admin');
  },

  testTelegramOrderNotify(payload?: {
    botToken?: string;
    adminChatId?: string;
    proxyUrl?: string;
    useDirectConnection?: boolean;
  }): Promise<{ ok: boolean; message: string; logs: TelegramActivityLog[] }> {
    return apiRequest(
      '/api/admin/telegram/test-order-notify',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      'admin'
    );
  },

  sendTelegramBackup(payload?: {
    botToken?: string;
    adminChatId?: string;
    proxyUrl?: string;
    useDirectConnection?: boolean;
  }): Promise<{
    ok: boolean;
    message: string;
    lastBackupDate?: string;
    logs: TelegramActivityLog[];
  }> {
    return apiRequest(
      '/api/admin/telegram/send-backup',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      'admin'
    );
  },

  clearTelegramLogs(): Promise<{ logs: TelegramActivityLog[] }> {
    return apiRequest('/api/admin/telegram/logs', { method: 'DELETE' }, 'admin');
  },
};
