import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  calculateDiscountAmount,
  DISCOUNT_CODES,
  generateTrackingCode,
  validateDiscountRule,
} from '../src/data/discounts.ts';
import { DEFAULT_FOOTER_SETTINGS } from '../src/data/footerInfo.ts';
import { DEFAULT_HOMEPAGE_SECTIONS } from '../src/data/homepageSections.ts';
import {
  DEFAULT_SEASONAL_THEME_SETTINGS,
  SEASON_IDS,
} from '../src/data/seasonalTheme.ts';
import {
  DEFAULT_STOCK_NOTICE_SETTINGS,
  resolveInstagramHref,
  resolveTelegramHref,
} from '../src/data/stockNotice.ts';
import {
  INITIAL_PRODUCTS,
  STORE_CATEGORIES,
} from '../src/data/initialProducts.ts';
import {
  DEFAULT_CARD_TO_CARD_INFO,
  DEFAULT_ENABLED_PAYMENT_IDS,
  DEFAULT_GATEWAY_CONFIGS,
  PAYMENT_METHODS,
} from '../src/data/paymentMethods.ts';
import {
  calculateShippingCost,
  DEFAULT_HERO_BANNER,
  DEFAULT_SHIPPING_SETTINGS,
} from '../src/data/shipping.ts';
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
  HomepageSectionId,
  Order,
  OrderItemSnapshot,
  OrderPaymentInfo,
  OrderShippingInfo,
  OrderStatus,
  PartnerSettings,
  PaymentMethodId,
  Product,
  ProductReview,
  ReviewStatus,
  SeasonalThemeSettings,
  SeasonId,
  ShippingMethodId,
  ShippingSettings,
  StockAlert,
  StockNoticeSettings,
  StoreBackupPayload,
  TelegramActivityLog,
  TelegramBotConfig,
  UserAccount,
  UserRole,
} from '../src/types/store.ts';
import {
  applyPartnerDiscount,
  getActivePartnerDiscount,
  getModelUnitPrice,
  getVariantStockKey,
} from '../src/utils/productHelpers.ts';
import { normalizeReceiptRef } from '../src/utils/format.ts';

const scrypt = promisify(scryptCb);

export interface ServerAdminAuth {
  passwordHash: string;
  passwordSalt: string;
  updatedAt: string;
}

export interface ServerOrder extends Order {
  userId?: string;
}

export interface ServerDatabaseSchema {
  version: 1;
  updatedAt: string;
  adminAuth: ServerAdminAuth | null;
  products: Product[];
  categories: CategoryDefinition[];
  orders: ServerOrder[];
  users: UserAccount[];
  discountCodes: DiscountRule[];
  shippingSettings: ShippingSettings;
  heroBanner: HeroBannerSettings;
  footerSettings: FooterSettings;
  homepageSections: HomepageSectionConfig[];
  stockNotice: StockNoticeSettings;
  seasonalTheme: SeasonalThemeSettings;
  enabledPaymentIds: PaymentMethodId[];
  cardToCardInfo: CardToCardSettings;
  gatewayConfigs: GatewayConfigsMap;
  reviews: ProductReview[];
  stockAlerts: StockAlert[];
  partnerSettings: PartnerSettings;
  telegramBot: TelegramBotConfig;
  telegramLogs: TelegramActivityLog[];
}

export const DEFAULT_PARTNER_SETTINGS: PartnerSettings = {
  minOrderAmount: 0,
};

export const DEFAULT_TELEGRAM_BOT_CONFIG: TelegramBotConfig = {
  botToken: '',
  channelId: '',
  enabled: false,
  publishMode: 'draft',
  proxyUrl: '',
  useDirectConnection: false,
  lastUpdateId: 0,
  adminChatId: '',
  notifyNewOrders: false,
};

export type PublicUser = Omit<
  UserAccount,
  'passwordHash' | 'passwordSalt' | 'passwordChangedAt'
>;

export interface AdminUserRecord extends PublicUser {
  role: UserRole;
  partnerDiscount: number;
  isBlocked: boolean;
  ordersCount: number;
  totalSpent: number;
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DATA_DIR, 'caseline-db.json');
const DB_TEMP_FILE = path.resolve(DATA_DIR, 'caseline-db.json.tmp');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const RECEIPTS_DIR = path.resolve(UPLOADS_DIR, 'receipts');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB per image

// Ensure resolved database paths stay strictly inside data/
export function assertSafeDataPath(target: string): void {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('مسیر فایل پایگاه داده معتبر نیست.');
  }
}

function assertSafeUploadPath(target: string, baseDir: string): void {
  const resolved = path.resolve(target);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('مسیر فایل آپلود معتبر نیست.');
  }
}

const MIME_EXT_MAP: Record<string, string> = {
  png: 'png',
  jpeg: 'jpg',
  jpg: 'jpg',
  webp: 'webp',
  gif: 'gif',
};

const RECEIPT_MIME_EXT_MAP: Record<string, string> = {
  png: 'png',
  jpeg: 'jpg',
  jpg: 'jpg',
  webp: 'webp',
};

function hasValidImageMagicBytes(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

/**
 * Strictly validates a card-to-card receipt image (JPG, PNG, WebP only + magic bytes)
 * and persists it as a real file inside uploads/receipts/ (never Base64 in JSON).
 */
export async function saveReceiptImageIfBase64(
  rawUrl: unknown
): Promise<{ url?: string; error?: string }> {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    return {};
  }
  if (typeof rawUrl !== 'string') {
    return { error: 'فرمت تصویر فیش واریزی نامعتبر است.' };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) return {};
  if (!trimmed.startsWith('data:image/')) {
    if (/^\/uploads\/receipts\/rcpt-[a-z0-9-]+\.(jpg|png|webp)$/i.test(trimmed)) {
      return { url: trimmed };
    }
    return { error: 'تصویر فیش واریزی باید یک فایل معتبر JPG، PNG یا WebP باشد.' };
  }

  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(
    trimmed
  );
  if (!match) {
    return { error: 'فرمت تصویر فیش مجاز نیست. فقط JPG، PNG و WebP پذیرفته می‌شود.' };
  }

  const ext = RECEIPT_MIME_EXT_MAP[match[1].toLowerCase()];
  if (!ext) {
    return { error: 'فرمت تصویر فیش مجاز نیست. فقط JPG، PNG و WebP پذیرفته می‌شود.' };
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return { error: 'حجم تصویر فیش نباید بیشتر از ۵ مگابایت باشد.' };
  }

  if (!hasValidImageMagicBytes(buffer, ext)) {
    return { error: 'محتوای فایل انتخاب‌شده یک تصویر معتبر JPG، PNG یا WebP نیست.' };
  }

  await fs.mkdir(RECEIPTS_DIR, { recursive: true });
  const filename = `rcpt-${Date.now()}-${randomBytes(16).toString('hex')}.${ext}`;
  const fullPath = path.resolve(RECEIPTS_DIR, filename);
  assertSafeUploadPath(fullPath, RECEIPTS_DIR);

  await fs.writeFile(fullPath, buffer, { mode: 0o644 });
  return { url: `/uploads/receipts/${filename}` };
}

export async function deleteReceiptFileIfLocal(
  receiptUrl: string | undefined
): Promise<void> {
  if (!receiptUrl) return;
  const match = /^\/uploads\/receipts\/(rcpt-[a-z0-9-]+\.(jpg|png|webp))$/i.exec(
    receiptUrl.trim()
  );
  if (!match) return;
  const fullPath = path.resolve(RECEIPTS_DIR, match[1]);
  try {
    assertSafeUploadPath(fullPath, RECEIPTS_DIR);
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing files during cleanup
  }
}

/**
 * Extracts a validated Base64 data:image URL into a real file inside /uploads/
 * and returns its lightweight public URL (e.g. /uploads/img-...jpg).
 * Non-Base64 URLs pass through unchanged after sanitization.
 */
export async function saveImageIfBase64(
  rawUrl: unknown,
  scope: 'public' | 'receipt' = 'public'
): Promise<string | undefined> {
  if (scope === 'receipt') {
    const res = await saveReceiptImageIfBase64(rawUrl);
    return res.url;
  }
  const sanitized = sanitizeImageUrl(rawUrl);
  if (!sanitized) return undefined;
  if (!sanitized.startsWith('data:image/')) return sanitized;

  const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/i.exec(
    sanitized
  );
  if (!match) return undefined;

  const ext = MIME_EXT_MAP[match[1].toLowerCase()];
  if (!ext) return undefined;

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return undefined;
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `img-${Date.now()}-${randomBytes(6).toString('hex')}.${ext}`;
  const fullPath = path.resolve(UPLOADS_DIR, filename);
  assertSafeUploadPath(fullPath, UPLOADS_DIR);

  await fs.writeFile(fullPath, buffer, { mode: 0o644 });
  return `/uploads/${filename}`;
}

export async function saveUploadedBuffer(
  buffer: Buffer,
  rawExt: string,
  prefix = 'tg'
): Promise<string | undefined> {
  const normalizedExt = MIME_EXT_MAP[rawExt.toLowerCase().replace(/^\./, '')];
  if (!normalizedExt) return undefined;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return undefined;
  }
  const safePrefix = prefix.replace(/[^a-z0-9_-]/gi, '').slice(0, 12) || 'img';
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `${safePrefix}-${Date.now()}-${randomBytes(6).toString('hex')}.${normalizedExt}`;
  const fullPath = path.resolve(UPLOADS_DIR, filename);
  assertSafeUploadPath(fullPath, UPLOADS_DIR);
  await fs.writeFile(fullPath, buffer, { mode: 0o644 });
  return `/uploads/${filename}`;
}

export async function externalizeProductImages(product: Product): Promise<Product> {
  const imageUrl = await saveImageIfBase64(product.imageUrl, 'public');
  let galleryImages: string[] | undefined;
  if (Array.isArray(product.galleryImages) && product.galleryImages.length > 0) {
    const saved: string[] = [];
    for (const url of product.galleryImages) {
      const nextUrl = await saveImageIfBase64(url, 'public');
      if (nextUrl && nextUrl !== imageUrl && !saved.includes(nextUrl)) {
        saved.push(nextUrl);
      }
    }
    if (saved.length > 0) galleryImages = saved;
  }
  return { ...product, imageUrl, galleryImages };
}

export async function externalizeImagesInDb(
  db: ServerDatabaseSchema
): Promise<boolean> {
  let changed = false;

  for (let i = 0; i < db.products.length; i += 1) {
    const p = db.products[i];
    const hasInlineMain =
      typeof p.imageUrl === 'string' && p.imageUrl.startsWith('data:image/');
    const hasInlineGallery =
      Array.isArray(p.galleryImages) &&
      p.galleryImages.some((u) => typeof u === 'string' && u.startsWith('data:image/'));
    if (hasInlineMain || hasInlineGallery) {
      db.products[i] = await externalizeProductImages(p);
      changed = true;
    }
  }

  if (
    db.heroBanner &&
    typeof db.heroBanner.imageUrl === 'string' &&
    db.heroBanner.imageUrl.startsWith('data:image/')
  ) {
    const nextHero = await saveImageIfBase64(db.heroBanner.imageUrl, 'public');
    if (nextHero) {
      db.heroBanner.imageUrl = nextHero;
      changed = true;
    }
  }

  for (const order of db.orders) {
    if (
      order.payment &&
      typeof order.payment.receiptImageUrl === 'string' &&
      order.payment.receiptImageUrl.startsWith('data:image/')
    ) {
      const nextReceipt = await saveImageIfBase64(
        order.payment.receiptImageUrl,
        'receipt'
      );
      order.payment.receiptImageUrl = nextReceipt;
      changed = true;
    }
  }

  return changed;
}

const VALID_PAYMENT_IDS = new Set<PaymentMethodId>(
  PAYMENT_METHODS.map((m) => m.id)
);

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'در حال بررسی',
  'در حال آماده‌سازی',
  'ارسال شده',
  'تحویل داده شده',
  'لغو شده',
]);

const VALID_REVIEW_STATUSES = new Set<ReviewStatus>([
  'pending',
  'approved',
  'rejected',
]);

const SAFE_IMAGE_DATA_URL = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (SAFE_IMAGE_DATA_URL.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeExternalLink(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function normalizeUserRole(raw: unknown): UserRole {
  if (raw === 'admin' || raw === 'partner') return raw;
  return 'user';
}

export function sanitizePublicUser(user: UserAccount): PublicUser {
  const {
    passwordHash: _h,
    passwordSalt: _s,
    passwordChangedAt: _p,
    ...rest
  } = user;
  const role = normalizeUserRole(rest.role);
  const partnerDiscount =
    role === 'partner' &&
    typeof rest.partnerDiscount === 'number' &&
    Number.isFinite(rest.partnerDiscount) &&
    rest.partnerDiscount > 0
      ? Math.min(90, Math.round(rest.partnerDiscount * 100) / 100)
      : 0;
  return {
    ...rest,
    role,
    partnerDiscount,
    isBlocked: Boolean(rest.isBlocked),
  };
}

export async function hashSecret(
  secret: string
): Promise<{ hash: string; salt: string }> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(secret, salt, 64)) as Buffer;
  return { hash: derived.toString('hex'), salt };
}

export async function verifySecret(
  candidate: string,
  expectedHash: string,
  salt: string
): Promise<boolean> {
  if (!candidate || !expectedHash || !salt) return false;
  const derived = (await scrypt(candidate, salt, 64)) as Buffer;
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return timingSafeEqual(derived, expectedBuf);
}

export function verifyPlaintextConstantTime(
  candidate: string,
  expected: string
): boolean {
  if (!candidate || !expected) return false;
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function createInitialDb(): ServerDatabaseSchema {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    adminAuth: null,
    products: structuredClone(INITIAL_PRODUCTS),
    categories: structuredClone(STORE_CATEGORIES),
    orders: [],
    users: [],
    discountCodes: structuredClone(DISCOUNT_CODES),
    shippingSettings: structuredClone(DEFAULT_SHIPPING_SETTINGS),
    heroBanner: structuredClone(DEFAULT_HERO_BANNER),
    footerSettings: structuredClone(DEFAULT_FOOTER_SETTINGS),
    homepageSections: structuredClone(DEFAULT_HOMEPAGE_SECTIONS),
    stockNotice: structuredClone(DEFAULT_STOCK_NOTICE_SETTINGS),
    seasonalTheme: structuredClone(DEFAULT_SEASONAL_THEME_SETTINGS),
    enabledPaymentIds: structuredClone(DEFAULT_ENABLED_PAYMENT_IDS),
    cardToCardInfo: structuredClone(DEFAULT_CARD_TO_CARD_INFO),
    gatewayConfigs: structuredClone(DEFAULT_GATEWAY_CONFIGS),
    reviews: [],
    stockAlerts: [],
    partnerSettings: { ...DEFAULT_PARTNER_SETTINGS },
    telegramBot: { ...DEFAULT_TELEGRAM_BOT_CONFIG },
    telegramLogs: [],
  };
}

let dbCache: ServerDatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function persistDb(db: ServerDatabaseSchema): Promise<void> {
  assertSafeDataPath(DB_FILE);
  assertSafeDataPath(DB_TEMP_FILE);
  await fs.mkdir(DATA_DIR, { recursive: true });
  db.updatedAt = new Date().toISOString();
  const payload = JSON.stringify(db, null, 2);
  await fs.writeFile(DB_TEMP_FILE, payload, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(DB_TEMP_FILE, DB_FILE);
}

export async function loadDb(): Promise<ServerDatabaseSchema> {
  if (dbCache) return dbCache;
  assertSafeDataPath(DB_FILE);
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabaseSchema>;
    const base = createInitialDb();
    dbCache = {
      version: 1,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : base.updatedAt,
      adminAuth:
        parsed.adminAuth &&
        typeof parsed.adminAuth.passwordHash === 'string' &&
        typeof parsed.adminAuth.passwordSalt === 'string'
          ? parsed.adminAuth
          : null,
      products: Array.isArray(parsed.products) ? parsed.products : base.products,
      categories: (() => {
        const list =
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : base.categories;
        if (!list.some((c) => c.id === 'accessory')) {
          return [
            ...list,
            { id: 'accessory' as const, label: 'آویز و اکسسوری', subcategories: [] },
          ];
        }
        return list;
      })(),
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      users: Array.isArray(parsed.users) ? parsed.users : [],
      discountCodes: Array.isArray(parsed.discountCodes)
        ? parsed.discountCodes
        : base.discountCodes,
      shippingSettings:
        parsed.shippingSettings &&
        Array.isArray(parsed.shippingSettings.methods) &&
        parsed.shippingSettings.methods.length > 0
          ? parsed.shippingSettings
          : base.shippingSettings,
      heroBanner:
        parsed.heroBanner && typeof parsed.heroBanner.title === 'string'
          ? parsed.heroBanner
          : base.heroBanner,
      footerSettings:
        parsed.footerSettings && typeof parsed.footerSettings.phone === 'string'
          ? parsed.footerSettings
          : base.footerSettings,
      homepageSections:
        sanitizeHomepageSections(parsed.homepageSections) ??
        base.homepageSections,
      stockNotice:
        sanitizeStockNoticeSettings(
          parsed.stockNotice,
          base.stockNotice
        ) ?? base.stockNotice,
      seasonalTheme:
        sanitizeSeasonalThemeSettings(
          parsed.seasonalTheme,
          base.seasonalTheme
        ) ?? base.seasonalTheme,
      enabledPaymentIds:
        Array.isArray(parsed.enabledPaymentIds) &&
        parsed.enabledPaymentIds.length > 0
          ? parsed.enabledPaymentIds.filter((id): id is PaymentMethodId =>
              VALID_PAYMENT_IDS.has(id)
            )
          : base.enabledPaymentIds,
      cardToCardInfo:
        parsed.cardToCardInfo &&
        typeof parsed.cardToCardInfo.cardNumber === 'string'
          ? parsed.cardToCardInfo
          : base.cardToCardInfo,
      gatewayConfigs:
        parsed.gatewayConfigs && typeof parsed.gatewayConfigs === 'object'
          ? parsed.gatewayConfigs
          : base.gatewayConfigs,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      stockAlerts: Array.isArray(parsed.stockAlerts) ? parsed.stockAlerts : [],
      partnerSettings:
        parsed.partnerSettings &&
        typeof parsed.partnerSettings === 'object' &&
        typeof parsed.partnerSettings.minOrderAmount === 'number' &&
        Number.isFinite(parsed.partnerSettings.minOrderAmount) &&
        parsed.partnerSettings.minOrderAmount >= 0
          ? {
              minOrderAmount: Math.round(parsed.partnerSettings.minOrderAmount),
            }
          : { ...DEFAULT_PARTNER_SETTINGS },
      telegramBot:
        parsed.telegramBot && typeof parsed.telegramBot === 'object'
          ? {
              botToken:
                typeof parsed.telegramBot.botToken === 'string'
                  ? parsed.telegramBot.botToken.trim()
                  : '',
              channelId:
                typeof parsed.telegramBot.channelId === 'string'
                  ? parsed.telegramBot.channelId.trim()
                  : '',
              enabled: Boolean(parsed.telegramBot.enabled),
              publishMode:
                parsed.telegramBot.publishMode === 'published'
                  ? 'published'
                  : 'draft',
              proxyUrl:
                typeof parsed.telegramBot.proxyUrl === 'string'
                  ? parsed.telegramBot.proxyUrl.trim()
                  : '',
              useDirectConnection: Boolean(parsed.telegramBot.useDirectConnection),
              lastUpdateId:
                typeof parsed.telegramBot.lastUpdateId === 'number' &&
                Number.isFinite(parsed.telegramBot.lastUpdateId) &&
                parsed.telegramBot.lastUpdateId >= 0
                  ? Math.floor(parsed.telegramBot.lastUpdateId)
                  : 0,
              adminChatId:
                typeof parsed.telegramBot.adminChatId === 'string'
                  ? parsed.telegramBot.adminChatId.trim()
                  : '',
              notifyNewOrders: Boolean(parsed.telegramBot.notifyNewOrders),
            }
          : { ...DEFAULT_TELEGRAM_BOT_CONFIG },
      telegramLogs: Array.isArray(parsed.telegramLogs)
        ? parsed.telegramLogs
            .filter(
              (l): l is TelegramActivityLog =>
                Boolean(l) &&
                typeof l.id === 'string' &&
                typeof l.timestamp === 'string' &&
                typeof l.message === 'string'
            )
            .slice(0, 30)
        : [],
    };
    if (dbCache.enabledPaymentIds.length === 0) {
      dbCache.enabledPaymentIds = structuredClone(DEFAULT_ENABLED_PAYMENT_IDS);
    }
    // Automatically migrate any legacy inline Base64 images out of JSON into /uploads/
    const migrated = await externalizeImagesInDb(dbCache);
    if (migrated) {
      await persistDb(dbCache);
    }
    return dbCache;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      const initial = createInitialDb();
      await persistDb(initial);
      dbCache = initial;
      return dbCache;
    }
    throw err;
  }
}

export function mutateDb<T>(
  mutator: (db: ServerDatabaseSchema) => T | Promise<T>
): Promise<T> {
  const run = async (): Promise<T> => {
    const db = await loadDb();
    const result = await mutator(db);
    await persistDb(db);
    return result;
  };
  const next = writeQueue.then(run, run);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export function getPublicStoreSnapshot(db: ServerDatabaseSchema) {
  return {
    products: db.products.filter((p) => p.status !== 'draft'),
    categories: db.categories,
    enabledPaymentIds: db.enabledPaymentIds,
    cardToCardInfo: db.cardToCardInfo,
    footerSettings: db.footerSettings,
    homepageSections:
      sanitizeHomepageSections(db.homepageSections) ??
      structuredClone(DEFAULT_HOMEPAGE_SECTIONS),
    stockNotice: db.stockNotice ?? structuredClone(DEFAULT_STOCK_NOTICE_SETTINGS),
    seasonalTheme:
      sanitizeSeasonalThemeSettings(
        db.seasonalTheme,
        DEFAULT_SEASONAL_THEME_SETTINGS
      ) ?? structuredClone(DEFAULT_SEASONAL_THEME_SETTINGS),
    shippingSettings: db.shippingSettings,
    heroBanner: db.heroBanner,
    approvedReviews: db.reviews.filter((r) => r.status === 'approved'),
    partnerSettings: db.partnerSettings ?? { ...DEFAULT_PARTNER_SETTINGS },
  };
}

export function getAdminUsersWithStats(db: ServerDatabaseSchema): AdminUserRecord[] {
  return db.users.map((u) => {
    const pub = sanitizePublicUser(u);
    const userOrders = db.orders.filter(
      (o) => o.userId === u.id || o.customer.mobile === u.mobile
    );
    const activeOrders = userOrders.filter((o) => o.status !== 'لغو شده');
    const totalSpent = activeOrders.reduce(
      (sum, o) => sum + (Number(o.totalAmount) || 0),
      0
    );
    return {
      ...pub,
      role: pub.role ?? 'user',
      partnerDiscount: pub.partnerDiscount ?? 0,
      isBlocked: Boolean(pub.isBlocked),
      ordersCount: activeOrders.length,
      totalSpent,
    };
  });
}

export function getAdminStateSnapshot(db: ServerDatabaseSchema) {
  return {
    orders: db.orders,
    reviews: db.reviews,
    stockAlerts: db.stockAlerts,
    discountCodes: db.discountCodes,
    gatewayConfigs: db.gatewayConfigs,
    usersCount: db.users.length,
    users: getAdminUsersWithStats(db),
    partnerSettings: db.partnerSettings ?? { ...DEFAULT_PARTNER_SETTINGS },
  };
}

export function getBackupPayload(db: ServerDatabaseSchema): StoreBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    products: db.products,
    categories: db.categories,
    orders: db.orders,
    discountCodes: db.discountCodes,
    shippingSettings: db.shippingSettings,
    heroBanner: db.heroBanner,
    footerSettings: db.footerSettings,
    homepageSections:
      sanitizeHomepageSections(db.homepageSections) ??
      structuredClone(DEFAULT_HOMEPAGE_SECTIONS),
    stockNotice: db.stockNotice ?? structuredClone(DEFAULT_STOCK_NOTICE_SETTINGS),
    seasonalTheme:
      sanitizeSeasonalThemeSettings(
        db.seasonalTheme,
        DEFAULT_SEASONAL_THEME_SETTINGS
      ) ?? structuredClone(DEFAULT_SEASONAL_THEME_SETTINGS),
    enabledPaymentIds: db.enabledPaymentIds,
    cardToCardInfo: db.cardToCardInfo,
    gatewayConfigs: db.gatewayConfigs,
    reviews: db.reviews,
    stockAlerts: db.stockAlerts,
    wishlistIds: [],
  };
}

export function sanitizeProductInput(raw: unknown): Product | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Product>;
  const name = typeof p.name === 'string' ? p.name.trim() : '';
  const description =
    typeof p.description === 'string' ? p.description.trim() : '';
  const price =
    typeof p.price === 'number' && Number.isFinite(p.price) && p.price > 0
      ? Math.round(p.price)
      : NaN;
  const stock =
    typeof p.stock === 'number' && Number.isFinite(p.stock) && p.stock >= 0
      ? Math.floor(p.stock)
      : NaN;

  if (!name || !Number.isFinite(price) || !Number.isFinite(stock)) {
    return null;
  }

  const validCategory: Exclude<CategoryId, 'all'> =
    p.category === 'case' ||
    p.category === 'glass' ||
    p.category === 'earbuds' ||
    p.category === 'storage' ||
    p.category === 'charger' ||
    p.category === 'accessory'
      ? p.category
      : 'case';

  const colors = Array.isArray(p.colors)
    ? p.colors
        .filter(
          (c): c is { name: string; hex: string } =>
            Boolean(c) &&
            typeof c.name === 'string' &&
            c.name.trim().length > 0 &&
            typeof c.hex === 'string' &&
            /^#[0-9a-fA-F]{3,8}$/.test(c.hex.trim())
        )
        .map((c) => ({ name: c.name.trim(), hex: c.hex.trim() }))
    : [];

  const compatibleModels = Array.isArray(p.compatibleModels)
    ? p.compatibleModels
        .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        .map((m) => m.trim())
    : [];

  const designOptions = Array.isArray(p.designOptions)
    ? p.designOptions
        .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        .map((d) => d.trim().slice(0, 60))
        .slice(0, 100)
    : [];

  const rawDesignCount =
    typeof p.designCount === 'number' && Number.isFinite(p.designCount)
      ? Math.floor(p.designCount)
      : undefined;
  const designCount =
    rawDesignCount && rawDesignCount >= 2 && rawDesignCount <= 100
      ? rawDesignCount
      : designOptions.length >= 2
      ? designOptions.length
      : undefined;

  const finalDesignOptions =
    designOptions.length > 0
      ? designOptions
      : designCount
      ? Array.from({ length: designCount }, (_, i) => `طرح ${i + 1}`)
      : undefined;

  const safeImageUrl = sanitizeImageUrl(p.imageUrl);
  const safeGallery = Array.isArray(p.galleryImages)
    ? p.galleryImages
        .map((u) => sanitizeImageUrl(u))
        .filter((u): u is string => Boolean(u) && u !== safeImageUrl)
    : [];

  let variantStocks: Record<string, number> | undefined;
  if (p.variantStocks && typeof p.variantStocks === 'object') {
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(p.variantStocks)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        cleaned[k] = Math.floor(v);
      }
    }
    if (Object.keys(cleaned).length > 0) {
      variantStocks = cleaned;
    }
  }

  const originalPrice =
    typeof p.originalPrice === 'number' &&
    Number.isFinite(p.originalPrice) &&
    p.originalPrice > price
      ? Math.round(p.originalPrice)
      : undefined;

  const iphonePrice =
    typeof p.iphonePrice === 'number' &&
    Number.isFinite(p.iphonePrice) &&
    p.iphonePrice > 0
      ? Math.round(p.iphonePrice)
      : undefined;

  const androidPrice =
    typeof p.androidPrice === 'number' &&
    Number.isFinite(p.androidPrice) &&
    p.androidPrice > 0
      ? Math.round(p.androidPrice)
      : undefined;

  let modelsByBrand: Product['modelsByBrand'];
  if (p.modelsByBrand && typeof p.modelsByBrand === 'object') {
    const cleanArr = (arr: unknown): string[] | undefined => {
      if (!Array.isArray(arr)) return undefined;
      const list = arr
        .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        .map((m) => m.trim().slice(0, 80));
      return list.length > 0 ? list : undefined;
    };
    const iPhone = cleanArr(p.modelsByBrand.iPhone);
    const Samsung = cleanArr(p.modelsByBrand.Samsung);
    const Xiaomi = cleanArr(p.modelsByBrand.Xiaomi);
    if (iPhone || Samsung || Xiaomi) {
      modelsByBrand = {
        ...(iPhone ? { iPhone } : {}),
        ...(Samsung ? { Samsung } : {}),
        ...(Xiaomi ? { Xiaomi } : {}),
      };
    }
  }

  const numericModelCount =
    typeof p.numericModelCount === 'number' &&
    Number.isFinite(p.numericModelCount) &&
    p.numericModelCount >= 1 &&
    p.numericModelCount <= 200
      ? Math.floor(p.numericModelCount)
      : undefined;

  const allowedBrands = new Set(['iPhone', 'Samsung', 'Xiaomi', 'General']);
  const sanitizedBrands = Array.isArray(p.brands)
    ? Array.from(
        new Set(
          p.brands.filter(
            (b): b is 'iPhone' | 'Samsung' | 'Xiaomi' | 'General' =>
              typeof b === 'string' && allowedBrands.has(b)
          )
        )
      )
    : undefined;

  return {
    id:
      typeof p.id === 'string' && p.id.trim().length > 0
        ? p.id.trim().slice(0, 80)
        : `prod-${Date.now()}`,
    name: name.slice(0, 160),
    category: validCategory,
    categoryLabel:
      typeof p.categoryLabel === 'string' && p.categoryLabel.trim()
        ? p.categoryLabel.trim().slice(0, 60)
        : 'لوازم جانبی',
    brands:
      sanitizedBrands && sanitizedBrands.length > 0
        ? sanitizedBrands
        : undefined,
    price,
    originalPrice,
    iphonePrice,
    androidPrice,
    modelsByBrand,
    numericModelCount,
    description: description.slice(0, 1200),
    fullDescription:
      typeof p.fullDescription === 'string' && p.fullDescription.trim()
        ? p.fullDescription.trim().slice(0, 4000)
        : undefined,
    features: Array.isArray(p.features)
      ? p.features
          .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
          .map((f) => f.trim().slice(0, 200))
      : ['کیفیت ساخت استاندارد و تست‌شده'],
    specs: Array.isArray(p.specs)
      ? p.specs
          .filter(
            (s): s is { label: string; value: string } =>
              Boolean(s) &&
              typeof s.label === 'string' &&
              typeof s.value === 'string'
          )
          .map((s) => ({
            label: s.label.trim().slice(0, 80),
            value: s.value.trim().slice(0, 180),
          }))
      : undefined,
    stock,
    variantStocks,
    colors,
    compatibleModels,
    createdAt:
      typeof p.createdAt === 'number' && Number.isFinite(p.createdAt)
        ? p.createdAt
        : Date.now(),
    imageUrl: safeImageUrl,
    galleryImages: safeGallery.length > 0 ? safeGallery : undefined,
    visualKey:
      p.visualKey === 'clear-case' ||
      p.visualKey === 'braided-cable' ||
      p.visualKey === 'microsd-card'
        ? p.visualKey
        : undefined,
    metaTitle:
      typeof p.metaTitle === 'string' && p.metaTitle.trim()
        ? p.metaTitle.trim().slice(0, 120)
        : undefined,
    metaDescription:
      typeof p.metaDescription === 'string' && p.metaDescription.trim()
        ? p.metaDescription.trim().slice(0, 320)
        : undefined,
    slug:
      typeof p.slug === 'string' && p.slug.trim()
        ? p.slug.trim().slice(0, 120)
        : undefined,
    status: p.status === 'draft' ? 'draft' : 'published',
    telegramSourceMessageId:
      typeof p.telegramSourceMessageId === 'string' &&
      p.telegramSourceMessageId.trim()
        ? p.telegramSourceMessageId.trim().slice(0, 80)
        : undefined,
    telegramMessageId:
      typeof p.telegramMessageId === 'number' &&
      Number.isInteger(p.telegramMessageId) &&
      p.telegramMessageId > 0
        ? p.telegramMessageId
        : undefined,
    telegramChatId:
      typeof p.telegramChatId === 'string' && p.telegramChatId.trim()
        ? p.telegramChatId.trim().slice(0, 60)
        : undefined,
    designCount,
    designOptions: finalDesignOptions,
  };
}

export interface CreateOrderInput {
  items: Array<{
    productId: string;
    colorName: string;
    colorHex?: string;
    selectedModel: string;
    selectedDesign?: string;
    quantity: number;
  }>;
  customer: CustomerInfo;
  discountCode?: string | null;
  shippingMethodId: ShippingMethodId;
  payment: {
    methodId: PaymentMethodId;
    receiptRef?: string;
    receiptImageUrl?: string;
    isNewlyUploadedReceipt?: boolean;
  };
  userId?: string;
}

export function createAuthoritativeOrder(
  db: ServerDatabaseSchema,
  input: CreateOrderInput
): { order?: ServerOrder; error?: string } {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { error: 'سبد خرید خالی است.' };
  }

  const fullName = input.customer?.fullName?.trim() || '';
  const mobile = input.customer?.mobile?.trim() || '';
  const address = input.customer?.address?.trim() || '';
  const postalCode = input.customer?.postalCode?.trim() || '';

  if (fullName.length < 3 || !/^09\d{9}$/.test(mobile) || address.length < 8) {
    return { error: 'اطلاعات گیرنده ناقص یا نامعتبر است.' };
  }

  if (!db.enabledPaymentIds.includes(input.payment?.methodId)) {
    return { error: 'روش پرداخت انتخاب‌شده در حال حاضر فعال نیست.' };
  }

  const paymentMethodDef = PAYMENT_METHODS.find(
    (m) => m.id === input.payment.methodId
  );
  if (!paymentMethodDef) {
    return { error: 'روش پرداخت معتبر نیست.' };
  }

  let validatedReceiptRef: string | undefined;
  let validatedReceiptImageUrl: string | undefined;

  if (paymentMethodDef.id === 'card_to_card') {
    const rawRef =
      typeof input.payment.receiptRef === 'string'
        ? input.payment.receiptRef.trim()
        : '';
    if (rawRef) {
      const normalizedRef = normalizeReceiptRef(rawRef);
      if (!normalizedRef) {
        return {
          error:
            'کد پیگیری کارت‌به‌کارت باید فقط شامل عدد (حداقل ۴ رقم، بدون فاصله یا حروف) باشد.',
        };
      }
      validatedReceiptRef = normalizedRef;
    }

    const rawImg =
      typeof input.payment.receiptImageUrl === 'string'
        ? input.payment.receiptImageUrl.trim()
        : '';
    if (rawImg) {
      if (
        !input.payment.isNewlyUploadedReceipt ||
        !/^\/uploads\/receipts\/rcpt-[a-z0-9-]+\.(jpg|png|webp)$/i.test(rawImg)
      ) {
        return {
          error:
            'آدرس تصویر فیش واریزی نامعتبر است. لطفاً تصویر فیش را دوباره آپلود کنید.',
        };
      }
      const alreadyUsed = db.orders.some(
        (o) => o.payment?.receiptImageUrl === rawImg
      );
      if (alreadyUsed) {
        return {
          error: 'این تصویر فیش قبلاً برای سفارش دیگری ثبت شده است.',
        };
      }
      validatedReceiptImageUrl = rawImg;
    }

    if (!validatedReceiptImageUrl && !validatedReceiptRef) {
      return {
        error:
          'برای ثبت نهایی سفارش کارت‌به‌کارت، آپلود تصویر فیش واریزی (JPG، PNG یا WebP) یا وارد کردن کد پیگیری معتبر (حداقل ۴ رقم) الزامی است.',
      };
    }
  } else {
    validatedReceiptRef =
      typeof input.payment.receiptRef === 'string' &&
      input.payment.receiptRef.trim()
        ? input.payment.receiptRef.trim().slice(0, 80)
        : undefined;
    validatedReceiptImageUrl = undefined;
  }

  const shippingMethod =
    db.shippingSettings.methods.find(
      (m) => m.id === input.shippingMethodId && m.enabled
    ) || db.shippingSettings.methods.find((m) => m.enabled);

  if (!shippingMethod) {
    return { error: 'در حال حاضر هیچ روش ارسالی فعال نیست.' };
  }

  const orderUser = input.userId
    ? db.users.find((u) => u.id === input.userId)
    : undefined;
  if (orderUser?.isBlocked) {
    return {
      error: 'حساب کاربری شما مسدود شده است و امکان ثبت سفارش وجود ندارد.',
    };
  }

  const itemSnapshots: OrderItemSnapshot[] = [];
  const fallbackDeductions = new Map<string, number>();
  const variantDeductions = new Map<string, Map<string, number>>();

  for (const item of input.items) {
    if (!item || typeof item.productId !== 'string' || !item.productId.trim()) {
      return { error: 'اطلاعات یکی از اقلام سبد خرید نامعتبر است.' };
    }
    const rawQty = Number(item.quantity);
    if (
      !Number.isFinite(rawQty) ||
      !Number.isInteger(rawQty) ||
      rawQty <= 0 ||
      rawQty > 50
    ) {
      return {
        error:
          'تعداد هر کالا باید یک عدد صحیح بین ۱ تا ۵۰ باشد. لطفاً سبد خرید را بررسی کنید.',
      };
    }
    const qty = rawQty;

    const product = db.products.find((p) => p.id === item.productId);
    if (!product) {
      return { error: 'یکی از محصولات سبد خرید دیگر موجود نیست.' };
    }

    let colorName = '';
    let colorHex = '#94A3B8';
    if (product.colors.length > 0) {
      const colorObj = product.colors.find((c) => c.name === item.colorName);
      if (!colorObj) {
        return {
          error:
            'رنگ یا مدل انتخابی تغییر کرده است، لطفاً سبد خرید را به‌روزرسانی کنید.',
        };
      }
      colorName = colorObj.name;
      colorHex = colorObj.hex;
    }

    let selectedModel = '';
    if (product.compatibleModels.length > 0) {
      if (!product.compatibleModels.includes(item.selectedModel)) {
        return {
          error:
            'رنگ یا مدل انتخابی تغییر کرده است، لطفاً سبد خرید را به‌روزرسانی کنید.',
        };
      }
      selectedModel = item.selectedModel;
    }

    const availableDesigns =
      Array.isArray(product.designOptions) && product.designOptions.length > 0
        ? product.designOptions
        : undefined;
    let selectedDesign: string | undefined;
    if (availableDesigns) {
      if (item.selectedDesign && !availableDesigns.includes(item.selectedDesign)) {
        return {
          error:
            'طرح انتخابی تغییر کرده است، لطفاً سبد خرید را به‌روزرسانی کنید.',
        };
      }
      selectedDesign = item.selectedDesign || availableDesigns[0];
    }

    const vKey = getVariantStockKey(colorName, selectedModel);
    const hasVariantOverride = Boolean(
      product.variantStocks &&
        Object.prototype.hasOwnProperty.call(product.variantStocks, vKey) &&
        typeof product.variantStocks[vKey] === 'number'
    );

    if (hasVariantOverride) {
      const pMap = variantDeductions.get(product.id) ?? new Map<string, number>();
      const already = pMap.get(vKey) ?? 0;
      const available = Math.max(0, (product.variantStocks?.[vKey] ?? 0) - already);
      if (qty > available) {
        const variantLabel = [colorName, selectedModel, selectedDesign]
          .filter(Boolean)
          .join(' · ');
        return {
          error: variantLabel
            ? `موجودی «${product.name}» (${variantLabel}) کافی نیست.`
            : `موجودی «${product.name}» در انبار کافی نیست.`,
        };
      }
      pMap.set(vKey, already + qty);
      variantDeductions.set(product.id, pMap);
    } else {
      const already = fallbackDeductions.get(product.id) ?? 0;
      const available = Math.max(0, product.stock - already);
      if (qty > available) {
        return {
          error: `موجودی «${product.name}» در انبار کافی نیست.`,
        };
      }
      fallbackDeductions.set(product.id, already + qty);
    }

    itemSnapshots.push({
      productId: product.id,
      productName: product.name,
      colorName,
      colorHex,
      selectedModel,
      ...(selectedDesign ? { selectedDesign } : {}),
      unitPrice: getModelUnitPrice(product, selectedModel),
      quantity: qty,
    });
  }

  if (itemSnapshots.length === 0) {
    return { error: 'هیچ کالای معتبری در سبد خرید نیست.' };
  }

  const retailSubtotal = itemSnapshots.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  // Authoritative server-side partner discount recalculation (compatible with dual pricing)
  const partnerPct = getActivePartnerDiscount(orderUser);
  const minPartnerOrder = Math.max(
    0,
    Math.round(Number(db.partnerSettings?.minOrderAmount) || 0)
  );
  let appliedPartnerPct = 0;
  let partnerDiscountAmount = 0;

  if (partnerPct > 0 && retailSubtotal >= minPartnerOrder) {
    appliedPartnerPct = partnerPct;
    for (const snap of itemSnapshots) {
      const retailUnit = snap.unitPrice;
      const partnerUnit = applyPartnerDiscount(retailUnit, partnerPct);
      snap.unitPrice = partnerUnit;
      partnerDiscountAmount += (retailUnit - partnerUnit) * snap.quantity;
    }
  }

  const subtotal = itemSnapshots.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  let appliedRule: DiscountRule | null = null;
  if (input.discountCode && input.discountCode.trim()) {
    if (partnerPct > 0) {
      return {
        error: 'کد تخفیف عمومی برای حساب‌های همکاری قابل اعمال نیست.',
      };
    }
    const check = validateDiscountRule(input.discountCode, db.discountCodes);
    if (!check.rule) {
      return { error: check.error || 'کد تخفیف معتبر نیست.' };
    }
    appliedRule = check.rule;
  }

  const discountAmount = calculateDiscountAmount(subtotal, appliedRule);
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const shippingCalc = calculateShippingCost(
    subtotalAfterDiscount,
    shippingMethod,
    db.shippingSettings
  );
  const totalAmount = subtotalAfterDiscount + shippingCalc.cost;

  const shippingInfo: OrderShippingInfo = {
    methodId: shippingMethod.id,
    methodTitle: shippingMethod.title,
    cost: shippingCalc.cost,
    isFree: shippingCalc.isFree,
  };

  let paymentStatus: OrderPaymentInfo['status'] = 'پرداخت شده (آزمایشی)';
  if (paymentMethodDef.id === 'cod') {
    paymentStatus = 'در انتظار پرداخت در محل';
  } else if (paymentMethodDef.id === 'card_to_card') {
    paymentStatus = 'در انتظار تایید رسید کارت‌به‌کارت';
  }

  const paymentInfo: OrderPaymentInfo = {
    methodId: paymentMethodDef.id,
    methodTitle: paymentMethodDef.title,
    status: paymentStatus,
    installmentCount: paymentMethodDef.installmentCount,
    installmentAmount:
      paymentMethodDef.installmentCount > 1
        ? Math.ceil(totalAmount / paymentMethodDef.installmentCount)
        : totalAmount,
    receiptRef: validatedReceiptRef,
    receiptImageUrl: validatedReceiptImageUrl,
  };

  // Apply stock deductions
  for (const product of db.products) {
    const deductedFallback = fallbackDeductions.get(product.id) ?? 0;
    const deductedVariants = variantDeductions.get(product.id);
    if (deductedFallback > 0) {
      product.stock = Math.max(0, product.stock - deductedFallback);
    }
    if (deductedVariants && product.variantStocks) {
      for (const [vKey, qty] of deductedVariants.entries()) {
        product.variantStocks[vKey] = Math.max(
          0,
          (product.variantStocks[vKey] ?? 0) - qty
        );
      }
    }
  }

  // Increment discount usage
  if (appliedRule) {
    appliedRule.usedCount = (appliedRule.usedCount ?? 0) + 1;
  }

  const newOrder: ServerOrder = {
    id: `order-${Date.now()}-${randomBytes(2).toString('hex')}`,
    trackingCode: generateTrackingCode(),
    createdAt: new Date().toISOString(),
    status: 'در حال بررسی',
    customer: {
      fullName: fullName.slice(0, 120),
      mobile,
      address: address.slice(0, 600),
      postalCode: postalCode.slice(0, 20),
    },
    items: itemSnapshots,
    subtotal,
    discountCode: appliedRule ? appliedRule.code : null,
    discountAmount,
    ...(appliedPartnerPct > 0
      ? {
          partnerDiscountPercent: appliedPartnerPct,
          partnerDiscountAmount,
        }
      : {}),
    totalAmount,
    payment: paymentInfo,
    shipping: shippingInfo,
    userId: input.userId,
  };

  db.orders.unshift(newOrder);
  return { order: newOrder };
}

function restoreStockForOrder(db: ServerDatabaseSchema, order: ServerOrder): void {
  if (order.stockRestored) return;
  for (const item of order.items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;

    const vKey = getVariantStockKey(item.colorName, item.selectedModel);
    const hasVariantOverride = Boolean(
      product.variantStocks &&
        Object.prototype.hasOwnProperty.call(product.variantStocks, vKey) &&
        typeof product.variantStocks[vKey] === 'number'
    );
    if (hasVariantOverride && product.variantStocks) {
      product.variantStocks[vKey] = Math.max(
        0,
        (product.variantStocks[vKey] ?? 0) + qty
      );
    } else {
      product.stock = Math.max(0, (product.stock ?? 0) + qty);
    }
  }
  order.stockRestored = true;
}

function deductStockForOrder(
  db: ServerDatabaseSchema,
  order: ServerOrder
): { ok: boolean; error?: string } {
  if (!order.stockRestored) return { ok: true };

  // Pre-check stock availability across all items before deducting
  const fallbackDeductions = new Map<string, number>();
  const variantDeductions = new Map<string, Map<string, number>>();

  for (const item of order.items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;

    const vKey = getVariantStockKey(item.colorName, item.selectedModel);
    const hasVariantOverride = Boolean(
      product.variantStocks &&
        Object.prototype.hasOwnProperty.call(product.variantStocks, vKey) &&
        typeof product.variantStocks[vKey] === 'number'
    );

    if (hasVariantOverride) {
      const pMap = variantDeductions.get(product.id) ?? new Map<string, number>();
      const already = pMap.get(vKey) ?? 0;
      const available = Math.max(0, (product.variantStocks?.[vKey] ?? 0) - already);
      if (qty > available) {
        return {
          ok: false,
          error: `برای فعال‌سازی مجدد سفارش، موجودی «${product.name}» (${item.colorName} · ${item.selectedModel}) کافی نیست.`,
        };
      }
      pMap.set(vKey, already + qty);
      variantDeductions.set(product.id, pMap);
    } else {
      const already = fallbackDeductions.get(product.id) ?? 0;
      const available = Math.max(0, (product.stock ?? 0) - already);
      if (qty > available) {
        return {
          ok: false,
          error: `برای فعال‌سازی مجدد سفارش، موجودی «${product.name}» در انبار کافی نیست.`,
        };
      }
      fallbackDeductions.set(product.id, already + qty);
    }
  }

  for (const product of db.products) {
    const deductedFallback = fallbackDeductions.get(product.id) ?? 0;
    const deductedVariants = variantDeductions.get(product.id);
    if (deductedFallback > 0) {
      product.stock = Math.max(0, product.stock - deductedFallback);
    }
    if (deductedVariants && product.variantStocks) {
      for (const [vKey, qty] of deductedVariants.entries()) {
        product.variantStocks[vKey] = Math.max(
          0,
          (product.variantStocks[vKey] ?? 0) - qty
        );
      }
    }
  }
  order.stockRestored = false;
  return { ok: true };
}

export function updateOrderStatusWithStock(
  db: ServerDatabaseSchema,
  orderId: string,
  nextStatus: OrderStatus,
  cancelReason?: string
): { order?: ServerOrder; error?: string } {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    return { error: 'سفارش مورد نظر یافت نشد.' };
  }

  const prevStatus = order.status;
  if (nextStatus === 'لغو شده') {
    restoreStockForOrder(db, order);
    order.status = 'لغو شده';
    if (!order.cancelledAt) {
      order.cancelledAt = new Date().toISOString();
    }
    if (typeof cancelReason === 'string') {
      const cleaned = cancelReason.trim().slice(0, 300);
      order.cancelReason = cleaned || undefined;
    }
    return { order };
  }

  if (prevStatus === 'لغو شده') {
    const deductResult = deductStockForOrder(db, order);
    if (!deductResult.ok) {
      return { error: deductResult.error };
    }
    order.cancelReason = undefined;
    order.cancelledAt = undefined;
  }

  order.status = nextStatus;
  return { order };
}

export function reviewOrderPayment(
  db: ServerDatabaseSchema,
  orderId: string,
  action: 'approve' | 'reject',
  reason?: string
): { order?: ServerOrder; error?: string } {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    return { error: 'سفارش مورد نظر یافت نشد.' };
  }
  if (order.status === 'لغو شده') {
    return { error: 'امکان بررسی رسید سفارش لغوشده وجود ندارد.' };
  }
  if (!order.payment || order.payment.methodId !== 'card_to_card') {
    return { error: 'این سفارش از نوع کارت‌به‌کارت نیست.' };
  }

  if (action === 'approve') {
    order.payment.status = 'پرداخت تایید شده';
    order.payment.reviewedAt = new Date().toISOString();
    order.payment.rejectionReason = undefined;
    if (order.status === 'در حال بررسی') {
      order.status = 'در حال آماده‌سازی';
    }
    return { order };
  }

  const cleanReason = typeof reason === 'string' ? reason.trim().slice(0, 300) : '';
  if (!cleanReason) {
    return { error: 'لطفاً دلیل رد رسید را وارد کنید.' };
  }
  order.payment.status = 'رسید رد شد';
  order.payment.reviewedAt = new Date().toISOString();
  order.payment.rejectionReason = cleanReason;
  return { order };
}

export function resubmitOrderReceipt(
  db: ServerDatabaseSchema,
  orderId: string,
  input: {
    receiptRef?: string;
    receiptImageUrl?: string;
    isNewlyUploadedReceipt?: boolean;
  }
): { order?: ServerOrder; previousReceiptUrl?: string; error?: string } {
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    return { error: 'سفارش مورد نظر یافت نشد.' };
  }
  if (order.status === 'لغو شده') {
    return { error: 'این سفارش لغو شده است و امکان ارسال رسید جدید وجود ندارد.' };
  }
  if (!order.payment || order.payment.methodId !== 'card_to_card') {
    return { error: 'این سفارش از نوع کارت‌به‌کارت نیست.' };
  }
  if (order.payment.status !== 'رسید رد شد') {
    return { error: 'فقط برای رسیدهای ردشده امکان ارسال مجدد وجود دارد.' };
  }

  let normalizedRef: string | undefined;
  const rawRef =
    typeof input.receiptRef === 'string' ? input.receiptRef.trim() : '';
  if (rawRef) {
    const validRef = normalizeReceiptRef(rawRef);
    if (!validRef) {
      return {
        error:
          'کد پیگیری باید فقط شامل عدد (حداقل ۴ رقم، بدون فاصله یا حروف) باشد.',
      };
    }
    normalizedRef = validRef;
  }

  const rawImg =
    typeof input.receiptImageUrl === 'string' ? input.receiptImageUrl.trim() : '';
  let validImg: string | undefined;
  if (rawImg) {
    const safeFormat = /^\/uploads\/receipts\/rcpt-[a-z0-9-]+\.(jpg|png|webp)$/i.test(
      rawImg
    );
    const sameAsCurrent = order.payment.receiptImageUrl === rawImg;
    if (!safeFormat || (!input.isNewlyUploadedReceipt && !sameAsCurrent)) {
      return {
        error:
          'آدرس تصویر فیش واریزی نامعتبر است. لطفاً تصویر جدید فیش را آپلود کنید.',
      };
    }
    const usedByOtherOrder = db.orders.some(
      (o) => o.id !== order.id && o.payment?.receiptImageUrl === rawImg
    );
    if (usedByOtherOrder) {
      return {
        error: 'این تصویر فیش متعلق به سفارش دیگری است.',
      };
    }
    validImg = rawImg;
  }

  if (!validImg && !normalizedRef) {
    return {
      error:
        'لطفاً تصویر جدید فیش واریزی (JPG، PNG یا WebP) یا کد پیگیری معتبر (حداقل ۴ رقم) را وارد کنید.',
    };
  }

  const currentReceiptUrl = order.payment.receiptImageUrl;
  const isPreviousShared = currentReceiptUrl
    ? db.orders.some(
        (o) => o.id !== order.id && o.payment?.receiptImageUrl === currentReceiptUrl
      )
    : false;
  const previousReceiptUrl =
    validImg &&
    currentReceiptUrl &&
    currentReceiptUrl !== validImg &&
    !isPreviousShared
      ? currentReceiptUrl
      : undefined;

  if (validImg) {
    order.payment.receiptImageUrl = validImg;
  }
  order.payment.receiptRef = normalizedRef ?? (validImg ? undefined : order.payment.receiptRef);
  order.payment.status = 'در انتظار تایید رسید کارت‌به‌کارت';
  order.payment.rejectionReason = undefined;
  order.payment.reviewedAt = undefined;
  order.payment.resubmittedAt = new Date().toISOString();

  return { order, previousReceiptUrl };
}

export function isValidOrderStatus(status: unknown): status is OrderStatus {
  return typeof status === 'string' && VALID_ORDER_STATUSES.has(status as OrderStatus);
}

export function isValidReviewStatus(status: unknown): status is ReviewStatus {
  return (
    typeof status === 'string' && VALID_REVIEW_STATUSES.has(status as ReviewStatus)
  );
}

export function isValidPaymentId(id: unknown): id is PaymentMethodId {
  return typeof id === 'string' && VALID_PAYMENT_IDS.has(id as PaymentMethodId);
}

export function sanitizeFooterSettings(
  raw: unknown,
  fallback: FooterSettings
): FooterSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<FooterSettings>;
  const str = (val: unknown, fb: string, max = 300) =>
    typeof val === 'string' ? val.trim().slice(0, max) : fb;
  return {
    tagline: str(s.tagline, fallback.tagline, 400),
    phone: str(s.phone, fallback.phone, 40),
    email: str(s.email, fallback.email, 120),
    workingHours: str(s.workingHours, fallback.workingHours, 160),
    address: str(s.address, fallback.address, 400),
    instagramUrl: sanitizeExternalLink(s.instagramUrl),
    telegramUrl: sanitizeExternalLink(s.telegramUrl),
    whatsappUrl: sanitizeExternalLink(s.whatsappUrl),
    enamadUrl: sanitizeExternalLink(s.enamadUrl),
    enamadLabel: str(s.enamadLabel, fallback.enamadLabel, 120),
    copyrightText: str(s.copyrightText, fallback.copyrightText, 240),
  };
}

export function sanitizeStockNoticeSettings(
  raw: unknown,
  fallback: StockNoticeSettings = DEFAULT_STOCK_NOTICE_SETTINGS
): StockNoticeSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<StockNoticeSettings>;
  const str = (val: unknown, fb: string, max = 300) =>
    typeof val === 'string' ? val.trim().slice(0, max) : fb;
  const rawInstagram = typeof s.instagramUrl === 'string' ? s.instagramUrl.trim() : '';
  const rawTelegram = typeof s.telegramUrl === 'string' ? s.telegramUrl.trim() : '';
  const rawPhone = typeof s.phoneNumber === 'string' ? s.phoneNumber.trim() : '';
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : fallback.enabled,
    title: str(s.title, fallback.title, 160),
    message: str(s.message, fallback.message, 600),
    instagramUrl: rawInstagram ? resolveInstagramHref(rawInstagram).slice(0, 240) : '',
    telegramUrl: rawTelegram ? resolveTelegramHref(rawTelegram).slice(0, 240) : '',
    phoneNumber: rawPhone.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, 32),
    displayMode: s.displayMode === 'banner' ? 'banner' : 'modal',
  };
}

export function sanitizeSeasonalThemeSettings(
  raw: unknown,
  fallback: SeasonalThemeSettings = DEFAULT_SEASONAL_THEME_SETTINGS
): SeasonalThemeSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<SeasonalThemeSettings>;
  const mode =
    s.mode === 'manual' || s.mode === 'off' || s.mode === 'auto'
      ? s.mode
      : fallback.mode;
  const manualSeason: SeasonId =
    typeof s.manualSeason === 'string' &&
    SEASON_IDS.includes(s.manualSeason as SeasonId)
      ? (s.manualSeason as SeasonId)
      : fallback.manualSeason;
  const enableEffects =
    typeof s.enableEffects === 'boolean'
      ? s.enableEffects
      : fallback.enableEffects;
  return {
    mode,
    manualSeason,
    enableEffects,
  };
}

const VALID_HOMEPAGE_SECTION_IDS = new Set<HomepageSectionId>([
  'new_arrivals',
  'most_viewed',
  'featured_gallery',
  'best_sellers',
]);

export function sanitizeHomepageSections(
  raw: unknown
): HomepageSectionConfig[] | null {
  if (!Array.isArray(raw)) return null;
  const defaultById = new Map<HomepageSectionId, HomepageSectionConfig>(
    DEFAULT_HOMEPAGE_SECTIONS.map((sec) => [sec.id, sec])
  );
  const seen = new Set<HomepageSectionId>();
  const result: HomepageSectionConfig[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Partial<HomepageSectionConfig>;
    if (
      typeof s.id !== 'string' ||
      !VALID_HOMEPAGE_SECTION_IDS.has(s.id as HomepageSectionId)
    ) {
      continue;
    }
    const id = s.id as HomepageSectionId;
    if (seen.has(id)) continue;
    seen.add(id);

    const def = defaultById.get(id)!;
    const rawTitle = typeof s.title === 'string' ? s.title.trim().slice(0, 80) : '';
    const title = rawTitle || def.title;
    const enabled = typeof s.enabled === 'boolean' ? s.enabled : def.enabled;
    const mode = s.mode === 'manual' ? 'manual' : 'auto';
    const rawMax = Number(s.maxItems);
    const maxItems = Number.isFinite(rawMax)
      ? Math.max(3, Math.min(20, Math.round(rawMax)))
      : def.maxItems;

    const productIds: string[] = [];
    const seenProducts = new Set<string>();
    if (Array.isArray(s.productIds)) {
      for (const pid of s.productIds) {
        if (typeof pid !== 'string') continue;
        const cleanPid = pid.trim().slice(0, 120);
        if (!cleanPid || seenProducts.has(cleanPid)) continue;
        seenProducts.add(cleanPid);
        productIds.push(cleanPid);
        if (productIds.length >= 30) break;
      }
    }

    result.push({
      id,
      title,
      enabled,
      mode,
      productIds,
      maxItems,
    });
  }

  for (const def of DEFAULT_HOMEPAGE_SECTIONS) {
    if (!seen.has(def.id)) {
      result.push(structuredClone(def));
    }
  }

  return result;
}

export function sanitizeGatewayConfig(raw: unknown): GatewayConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Partial<GatewayConfig>;
  return {
    merchantId:
      typeof g.merchantId === 'string' ? g.merchantId.trim().slice(0, 160) : '',
    mode: g.mode === 'live' ? 'live' : 'sandbox',
    note: typeof g.note === 'string' ? g.note.trim().slice(0, 400) : '',
  };
}

export function sanitizeDiscountRule(raw: unknown): DiscountRule | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Partial<DiscountRule>;
  const code = typeof d.code === 'string' ? d.code.trim().toUpperCase() : '';
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return null;
  const type = d.type === 'fixed' ? 'fixed' : 'percent';
  const value = Math.round(Number(d.value));
  if (!Number.isFinite(value) || value <= 0) return null;
  if (type === 'percent' && value > 100) return null;
  return {
    id:
      typeof d.id === 'string' && d.id.trim()
        ? d.id.trim().slice(0, 60)
        : `code-${code.toLowerCase()}`,
    code,
    type,
    value,
    label:
      typeof d.label === 'string' && d.label.trim()
        ? d.label.trim().slice(0, 160)
        : type === 'percent'
        ? `${value}٪ تخفیف`
        : `${value} تومان تخفیف`,
    enabled: d.enabled !== false,
    expiresAt:
      typeof d.expiresAt === 'string' &&
      (d.expiresAt === '' || /^\d{4}-\d{2}-\d{2}$/.test(d.expiresAt))
        ? d.expiresAt
        : '',
    maxUses:
      typeof d.maxUses === 'number' && Number.isFinite(d.maxUses) && d.maxUses > 0
        ? Math.floor(d.maxUses)
        : null,
    usedCount:
      typeof d.usedCount === 'number' &&
      Number.isFinite(d.usedCount) &&
      d.usedCount >= 0
        ? Math.floor(d.usedCount)
        : 0,
  };
}
