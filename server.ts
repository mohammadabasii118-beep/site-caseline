import 'dotenv/config';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  calculateDiscountAmount,
  validateDiscountRule,
} from './src/data/discounts.ts';
import { DEFAULT_FOOTER_SETTINGS } from './src/data/footerInfo.ts';
import {
  INITIAL_PRODUCTS,
  STORE_CATEGORIES,
} from './src/data/initialProducts.ts';
import type {
  CategoryDefinition,
  CategoryId,
  Order,
  Product,
  ProductReview,
  ShippingSettings,
  StockAlert,
  StoreBackupPayload,
  UserAccount,
} from './src/types/store.ts';
import {
  assertSafeDataPath,
  createAuthoritativeOrder,
  DATA_DIR,
  deleteReceiptFileIfLocal,
  externalizeImagesInDb,
  externalizeProductImages,
  getAdminStateSnapshot,
  getAdminUsersWithStats,
  getBackupPayload,
  getPublicStoreSnapshot,
  hashSecret,
  isValidOrderStatus,
  isValidPaymentId,
  isValidReviewStatus,
  loadDb,
  mutateDb,
  normalizeUserRole,
  resubmitOrderReceipt,
  reviewOrderPayment,
  sanitizeDiscountRule,
  sanitizeFooterSettings,
  sanitizeGatewayConfig,
  sanitizeImageUrl,
  sanitizeProductInput,
  sanitizePublicUser,
  saveImageIfBase64,
  saveReceiptImageIfBase64,
  updateOrderStatusWithStock,
  UPLOADS_DIR,
  verifyPlaintextConstantTime,
  verifySecret,
  type ServerDatabaseSchema,
} from './server/storeDb.ts';
import {
  clearTelegramLogs,
  getLiveStatusSnapshot,
  parseProxyUrl,
  restartTelegramBot,
  runTelegramDiagnostics,
  sendDatabaseBackupToAdmin,
  sendOrderNotificationToAdmin,
  sendPartnerRequestNotificationToAdmin,
  sendTestAdminNotification,
  startBackupScheduler,
  stopBackupScheduler,
  stopTelegramBot,
} from './server/telegramBot.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Session storage (user sessions in memory; admin session SHA-256 hashes persisted in data/admin-sessions.json)
interface SessionRecord {
  role: 'admin' | 'user';
  userId?: string;
  expiresAt: number;
}

const sessions = new Map<string, SessionRecord>();
const ADMIN_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const USER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ADMIN_COOKIE_NAME = 'caseline_admin_session';
const ADMIN_SESSIONS_FILE = path.resolve(DATA_DIR, 'admin-sessions.json');
const ADMIN_SESSIONS_TEMP = path.resolve(DATA_DIR, 'admin-sessions.json.tmp');

// Maps SHA-256(token) -> expiresAt for persistent admin sessions across PM2 restarts
const persistedAdminSessionHashes = new Map<string, number>();

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function loadPersistedAdminSessions(): void {
  try {
    assertSafeDataPath(ADMIN_SESSIONS_FILE);
    if (!fs.existsSync(ADMIN_SESSIONS_FILE)) return;
    const raw = fs.readFileSync(ADMIN_SESSIONS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Array<{ hash?: string; expiresAt?: number }>;
    const now = Date.now();
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (
          entry &&
          typeof entry.hash === 'string' &&
          typeof entry.expiresAt === 'number' &&
          entry.expiresAt > now
        ) {
          persistedAdminSessionHashes.set(entry.hash, entry.expiresAt);
        }
      }
    }
  } catch {
    // ignore corrupt/missing session file
  }
}

function savePersistedAdminSessions(): void {
  try {
    assertSafeDataPath(ADMIN_SESSIONS_FILE);
    assertSafeDataPath(ADMIN_SESSIONS_TEMP);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const now = Date.now();
    const list: Array<{ hash: string; expiresAt: number }> = [];
    for (const [hash, expiresAt] of persistedAdminSessionHashes.entries()) {
      if (expiresAt > now) {
        list.push({ hash, expiresAt });
      } else {
        persistedAdminSessionHashes.delete(hash);
      }
    }
    fs.writeFileSync(ADMIN_SESSIONS_TEMP, JSON.stringify(list), {
      encoding: 'utf8',
      mode: 0o600,
    });
    fs.renameSync(ADMIN_SESSIONS_TEMP, ADMIN_SESSIONS_FILE);
  } catch {
    // keep running even if disk write briefly fails
  }
}

loadPersistedAdminSessions();

function createSession(role: 'admin' | 'user', userId?: string): string {
  const token = randomBytes(32).toString('hex');
  const ttl = role === 'admin' ? ADMIN_SESSION_TTL_MS : USER_SESSION_TTL_MS;
  const expiresAt = Date.now() + ttl;
  sessions.set(token, { role, userId, expiresAt });
  if (role === 'admin') {
    persistedAdminSessionHashes.set(hashSessionToken(token), expiresAt);
    savePersistedAdminSessions();
  }
  return token;
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    IS_PROD;
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${maxAgeSec}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Partitioned',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    IS_PROD;
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    'Partitioned',
  ];
  if (isHttps) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function getCookieToken(req: Request, name: string): string | null {
  const raw = req.headers.cookie;
  if (!raw) return null;
  const pairs = raw.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx <= 0) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim()) || null;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true; // non-browser or same-origin navigation
  const host = (
    (Array.isArray(req.headers['x-forwarded-host'])
      ? req.headers['x-forwarded-host'][0]
      : req.headers['x-forwarded-host']) ||
    req.headers.host ||
    ''
  )
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

function getValidSession(req: Request): SessionRecord | null {
  const token = getBearerToken(req);
  if (token) {
    const record = sessions.get(token);
    if (record) {
      if (Date.now() > record.expiresAt) {
        sessions.delete(token);
      } else {
        return record;
      }
    }
    const hashed = hashSessionToken(token);
    const exp = persistedAdminSessionHashes.get(hashed);
    if (exp && exp > Date.now()) {
      return { role: 'admin', expiresAt: exp };
    }
    return null;
  }
  return null;
}

interface AdminAuthCheck {
  ok: boolean;
  viaCookie: boolean;
  isSuperAdmin: boolean;
  userId?: string;
}

async function getValidAdminAuthAsync(req: Request): Promise<AdminAuthCheck> {
  const bearer = getValidSession(req);
  if (bearer && bearer.role === 'admin') {
    return { ok: true, viaCookie: false, isSuperAdmin: true };
  }
  if (bearer && bearer.role === 'user' && bearer.userId) {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === bearer.userId);
    if (user && user.role === 'admin' && !user.isBlocked) {
      return { ok: true, viaCookie: false, isSuperAdmin: false, userId: user.id };
    }
  }
  const cookieToken = getCookieToken(req, ADMIN_COOKIE_NAME);
  if (cookieToken) {
    const hashed = hashSessionToken(cookieToken);
    const exp = persistedAdminSessionHashes.get(hashed);
    if (exp && exp > Date.now()) {
      return { ok: true, viaCookie: true, isSuperAdmin: true };
    }
    persistedAdminSessionHashes.delete(hashed);
  }
  return { ok: false, viaCookie: false, isSuperAdmin: false };
}

function revokeSession(req: Request): void {
  const bearer = getBearerToken(req);
  if (bearer) {
    sessions.delete(bearer);
    const hashed = hashSessionToken(bearer);
    if (persistedAdminSessionHashes.delete(hashed)) {
      savePersistedAdminSessions();
    }
  }
  const cookieToken = getCookieToken(req, ADMIN_COOKIE_NAME);
  if (cookieToken) {
    sessions.delete(cookieToken);
    const hashed = hashSessionToken(cookieToken);
    if (persistedAdminSessionHashes.delete(hashed)) {
      savePersistedAdminSessions();
    }
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (now > session.expiresAt) {
      sessions.delete(token);
    }
  }
}, 15 * 60 * 1000).unref();

// Lightweight in-memory rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(
  req: Request,
  res: Response,
  bucket: string,
  maxAttempts = 15,
  windowMs = 15 * 60 * 1000
): boolean {
  const key = `${bucket}:${req.ip || 'unknown'}`;
  const now = Date.now();
  const existing = authAttempts.get(key);
  if (!existing || now > existing.resetAt) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxAttempts) {
    res.status(429).json({
      error: 'تعداد تلاش‌ها زیاد بوده است. لطفاً چند دقیقه دیگر دوباره امتحان کنید.',
    });
    return false;
  }
  existing.count += 1;
  return true;
}

// Strict brute-force lockout for /api/admin/login: >5 failed attempts blocks IP for 15 minutes
const ADMIN_LOGIN_MAX_FAILURES = 5;
const ADMIN_LOGIN_LOCK_MS = 15 * 60 * 1000;
const adminLoginFailures = new Map<
  string,
  { count: number; lockedUntil: number; windowResetAt: number }
>();

function getAdminLoginLockRemainingMinutes(ip: string): number {
  const entry = adminLoginFailures.get(ip);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return Math.max(1, Math.ceil((entry.lockedUntil - now) / 60_000));
  }
  if (now > entry.windowResetAt) {
    adminLoginFailures.delete(ip);
  }
  return 0;
}

function recordAdminLoginFailure(ip: string): {
  locked: boolean;
  remainingAttempts: number;
  lockMinutes: number;
} {
  const now = Date.now();
  const existing = adminLoginFailures.get(ip);
  if (!existing || now > existing.windowResetAt) {
    adminLoginFailures.set(ip, {
      count: 1,
      lockedUntil: 0,
      windowResetAt: now + ADMIN_LOGIN_LOCK_MS,
    });
    return {
      locked: false,
      remainingAttempts: ADMIN_LOGIN_MAX_FAILURES - 1,
      lockMinutes: 0,
    };
  }
  existing.count += 1;
  if (existing.count >= ADMIN_LOGIN_MAX_FAILURES) {
    existing.lockedUntil = now + ADMIN_LOGIN_LOCK_MS;
    return {
      locked: true,
      remainingAttempts: 0,
      lockMinutes: 15,
    };
  }
  return {
    locked: false,
    remainingAttempts: ADMIN_LOGIN_MAX_FAILURES - existing.count,
    lockMinutes: 0,
  };
}

function clearAdminLoginFailures(ip: string): void {
  adminLoginFailures.delete(ip);
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function getAdminConfigState(db: ServerDatabaseSchema): {
  configured: boolean;
  source: 'env' | 'db' | 'none';
} {
  if (getEnvAdminPassword().length > 0) {
    return { configured: true, source: 'env' };
  }
  if (db.adminAuth && db.adminAuth.passwordHash && db.adminAuth.passwordSalt) {
    return { configured: true, source: 'db' };
  }
  return { configured: false, source: 'none' };
}

interface AuthedAdminRequest extends Request {
  isSuperAdmin?: boolean;
  adminUserId?: string;
}

async function requireAdmin(
  req: AuthedAdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = await getValidAdminAuthAsync(req);
  if (!auth.ok) {
    res.status(401).json({ error: 'دسترسی غیرمجاز. لطفاً دوباره وارد پنل مدیریت شوید.' });
    return;
  }
  if (
    auth.viaCookie &&
    req.method !== 'GET' &&
    req.method !== 'HEAD' &&
    !isSameOriginRequest(req)
  ) {
    res.status(403).json({ error: 'درخواست نامعتبر (بررسی مبدأ رد شد).' });
    return;
  }
  req.isSuperAdmin = auth.isSuperAdmin;
  req.adminUserId = auth.userId;
  next();
}

interface AuthedUserRequest extends Request {
  userId?: string;
}

async function requireUser(
  req: AuthedUserRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const session = getValidSession(req);
  if (!session || session.role !== 'user' || !session.userId) {
    res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
    return;
  }
  const db = await loadDb();
  const user = db.users.find((u) => u.id === session.userId);
  if (!user) {
    revokeSession(req);
    res.status(401).json({ error: 'حساب کاربری پیدا نشد.' });
    return;
  }
  if (user.isBlocked) {
    revokeSession(req);
    res.status(403).json({ error: 'حساب کاربری شما توسط مدیریت مسدود شده است.' });
    return;
  }
  req.userId = session.userId;
  next();
}

const IRAN_MOBILE_REGEX = /^09\d{9}$/;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));

// Explicitly block any direct browser access to the server database folder
app.use('/data', (_req, res) => {
  res.status(404).end();
});

// Serve uploaded product & banner images cleanly (never allow dotfiles or directory listing)
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  },
  express.static(UPLOADS_DIR, {
    index: false,
    dotfiles: 'deny',
    maxAge: '30d',
  })
);

// Prevent browsers/proxies/service workers from caching any dynamic API response
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Health check
app.get('/api/health', async (_req, res) => {
  const db = await loadDb();
  res.json({
    ok: true,
    updatedAt: db.updatedAt,
    productsCount: db.products.length,
    ordersCount: db.orders.length,
  });
});

// ========================
// Public Storefront API
// ========================

app.get('/api/store', async (_req, res) => {
  const db = await loadDb();
  res.json(getPublicStoreSnapshot(db));
});

app.post('/api/coupons/validate', async (req, res) => {
  const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
  const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
  const db = await loadDb();
  const result = validateDiscountRule(rawCode, db.discountCodes);
  if (!result.rule) {
    res.status(400).json({
      valid: false,
      rule: null,
      discountAmount: 0,
      error: result.error || 'کد تخفیف معتبر نیست.',
    });
    return;
  }
  const discountAmount = calculateDiscountAmount(subtotal, result.rule);
  res.json({
    valid: true,
    rule: {
      code: result.rule.code,
      type: result.rule.type,
      value: result.rule.value,
      label: result.rule.label,
    },
    discountAmount,
    error: null,
  });
});

app.post('/api/orders', async (req, res) => {
  const session = getValidSession(req);
  if (!session || session.role !== 'user' || !session.userId) {
    res.status(401).json({
      error: 'برای تکمیل خرید و ثبت سفارش، لطفاً ابتدا وارد حساب کاربری خود شوید.',
    });
    return;
  }
  const userId = session.userId;
  const rawMethodId = req.body?.payment?.methodId;
  let savedReceiptUrl: string | undefined;

  if (rawMethodId === 'card_to_card') {
    const saved = await saveReceiptImageIfBase64(
      req.body?.payment?.receiptImageUrl
    );
    if (saved.error) {
      res.status(400).json({ error: saved.error });
      return;
    }
    savedReceiptUrl = saved.url;
  } else if (req.body?.payment?.receiptImageUrl) {
    savedReceiptUrl = await saveImageIfBase64(
      req.body?.payment?.receiptImageUrl,
      'receipt'
    );
  }

  const result = await mutateDb((db) =>
    createAuthoritativeOrder(db, {
      items: req.body?.items,
      customer: req.body?.customer,
      discountCode: req.body?.discountCode ?? null,
      shippingMethodId: req.body?.shippingMethodId,
      payment: {
        methodId: rawMethodId,
        receiptRef: req.body?.payment?.receiptRef,
        receiptImageUrl: savedReceiptUrl,
      },
      userId,
    })
  );
  if (!result.order) {
    if (savedReceiptUrl && typeof req.body?.payment?.receiptImageUrl === 'string' && req.body.payment.receiptImageUrl.startsWith('data:image/')) {
      await deleteReceiptFileIfLocal(savedReceiptUrl);
    }
    res.status(400).json({ error: result.error || 'خطا در ثبت سفارش.' });
    return;
  }
  res.status(201).json({ order: result.order });
  void sendOrderNotificationToAdmin(result.order);
});

app.post('/api/orders/:id/resubmit-receipt', async (req, res) => {
  if (!checkRateLimit(req, res, 'receipt-resubmit', 15)) return;
  const orderId = String(req.params.id || '').trim();
  const session = getValidSession(req);
  const trackingCode =
    typeof req.body?.trackingCode === 'string'
      ? req.body.trackingCode.trim().toUpperCase()
      : '';
  const mobile =
    typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

  const dbCheck = await loadDb();
  const existing = dbCheck.orders.find((o) => o.id === orderId);
  if (!existing) {
    res.status(404).json({ error: 'سفارش مورد نظر پیدا نشد.' });
    return;
  }

  let authorized = false;
  if (session && session.role === 'user' && session.userId) {
    const u = dbCheck.users.find((usr) => usr.id === session.userId);
    if (u && !u.isBlocked) {
      if (existing.userId === u.id || existing.customer.mobile === u.mobile) {
        authorized = true;
      }
    }
  }
  if (
    !authorized &&
    trackingCode &&
    IRAN_MOBILE_REGEX.test(mobile) &&
    existing.trackingCode.toUpperCase() === trackingCode &&
    existing.customer.mobile === mobile
  ) {
    authorized = true;
  }

  if (!authorized) {
    res.status(403).json({ error: 'شما اجازه ویرایش رسید این سفارش را ندارید.' });
    return;
  }

  const rawImageInput = req.body?.receiptImageUrl;
  const isNewBase64 =
    typeof rawImageInput === 'string' && rawImageInput.startsWith('data:image/');
  let savedReceiptUrl: string | undefined;
  if (rawImageInput) {
    const saved = await saveReceiptImageIfBase64(rawImageInput);
    if (saved.error) {
      res.status(400).json({ error: saved.error });
      return;
    }
    savedReceiptUrl = saved.url;
  }

  const result = await mutateDb((db) =>
    resubmitOrderReceipt(db, orderId, {
      receiptRef:
        typeof req.body?.receiptRef === 'string'
          ? req.body.receiptRef
          : undefined,
      receiptImageUrl: savedReceiptUrl,
    })
  );

  if (!result.order) {
    if (isNewBase64 && savedReceiptUrl) {
      await deleteReceiptFileIfLocal(savedReceiptUrl);
    }
    res.status(400).json({ error: result.error || 'خطا در ارسال مجدد رسید.' });
    return;
  }

  if (result.previousReceiptUrl) {
    await deleteReceiptFileIfLocal(result.previousReceiptUrl);
  }

  res.json({ order: result.order });
});

// Safe single-order tracking requiring matching trackingCode + mobile
app.post('/api/orders/track', async (req, res) => {
  if (!checkRateLimit(req, res, 'order-track', 30)) return;
  const trackingCode =
    typeof req.body?.trackingCode === 'string'
      ? req.body.trackingCode.trim().toUpperCase()
      : '';
  const mobile =
    typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

  if (!trackingCode || !IRAN_MOBILE_REGEX.test(mobile)) {
    res.status(400).json({
      error: 'لطفاً کد رهگیری و شماره موبایل ثبت‌شده را دقیق وارد کنید.',
    });
    return;
  }

  const db = await loadDb();
  const order = db.orders.find(
    (o) =>
      o.trackingCode.toUpperCase() === trackingCode &&
      o.customer.mobile === mobile
  );
  if (!order) {
    res.status(404).json({
      error: 'سفارشی با این کد رهگیری و شماره موبایل پیدا نشد.',
    });
    return;
  }
  res.json({ order });
});

// Bulk tracking lookup for guest devices remembering their own order codes
app.post('/api/orders/lookup', async (req, res) => {
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (entries.length === 0) {
    res.json({ orders: [] });
    return;
  }
  const db = await loadDb();
  const matched: Order[] = [];
  for (const entry of entries.slice(0, 40)) {
    const code =
      typeof entry?.trackingCode === 'string'
        ? entry.trackingCode.trim().toUpperCase()
        : '';
    const mobile =
      typeof entry?.mobile === 'string' ? entry.mobile.trim() : '';
    if (!code || !mobile) continue;
    const found = db.orders.find(
      (o) =>
        o.trackingCode.toUpperCase() === code && o.customer.mobile === mobile
    );
    if (found && !matched.some((m) => m.id === found.id)) {
      matched.push(found);
    }
  }
  res.json({ orders: matched });
});

app.post('/api/reviews', async (req, res) => {
  const productId =
    typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
  const authorName =
    typeof req.body?.authorName === 'string' ? req.body.authorName.trim() : '';
  const comment =
    typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
  const rating = Math.round(Number(req.body?.rating));

  if (!productId || authorName.length < 2 || comment.length < 5) {
    res.status(400).json({ error: 'لطفاً نام و متن دیدگاه را کامل وارد کنید.' });
    return;
  }
  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'امتیاز باید بین ۱ تا ۵ باشد.' });
    return;
  }

  const saved = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    if (!product) return null;
    const review: ProductReview = {
      id: `rev-${Date.now()}-${randomBytes(2).toString('hex')}`,
      productId: product.id,
      productName: product.name,
      authorName: authorName.slice(0, 80),
      rating,
      comment: comment.slice(0, 1200),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.reviews.unshift(review);
    return review;
  });

  if (!saved) {
    res.status(404).json({ error: 'محصول مورد نظر پیدا نشد.' });
    return;
  }
  res.status(201).json({ review: saved });
});

app.post('/api/stock-alerts', async (req, res) => {
  const productId =
    typeof req.body?.productId === 'string' ? req.body.productId.trim() : '';
  const colorName =
    typeof req.body?.colorName === 'string' ? req.body.colorName.trim() : '';
  const selectedModel =
    typeof req.body?.selectedModel === 'string'
      ? req.body.selectedModel.trim()
      : '';
  const mobile =
    typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';

  if (!productId || !IRAN_MOBILE_REGEX.test(mobile)) {
    res.status(400).json({
      error: 'شماره موبایل معتبر ۱۱ رقمی با شروع ۰۹ وارد کنید.',
    });
    return;
  }

  const saved = await mutateDb((db) => {
    const product = db.products.find((p) => p.id === productId);
    if (!product) return null;
    const duplicate = db.stockAlerts.find(
      (a) =>
        a.productId === product.id &&
        a.colorName === colorName &&
        a.selectedModel === selectedModel &&
        a.mobile === mobile
    );
    if (duplicate) return duplicate;
    const alert: StockAlert = {
      id: `alert-${Date.now()}-${randomBytes(2).toString('hex')}`,
      productId: product.id,
      productName: product.name,
      colorName: colorName.slice(0, 60) || 'پیش‌فرض',
      selectedModel: selectedModel.slice(0, 60) || 'عمومی',
      mobile,
      createdAt: new Date().toISOString(),
    };
    db.stockAlerts.unshift(alert);
    return alert;
  });

  if (!saved) {
    res.status(404).json({ error: 'محصول پیدا نشد.' });
    return;
  }
  res.status(201).json({ alert: saved });
});

// ========================
// Customer Auth API
// ========================

app.post('/api/auth/register', async (req, res) => {
  if (!checkRateLimit(req, res, 'user-register', 12)) return;
  const fullName =
    typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const mobile =
    typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (fullName.length < 3) {
    res.status(400).json({ error: 'نام و نام خانوادگی را کامل وارد کنید.' });
    return;
  }
  if (!IRAN_MOBILE_REGEX.test(mobile)) {
    res.status(400).json({
      error: 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.',
    });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
    return;
  }

  const { hash, salt } = await hashSecret(password);
  const result = await mutateDb((db) => {
    const exists = db.users.some((u) => u.mobile === mobile);
    if (exists) return { duplicate: true as const };
    const newUser: UserAccount = {
      id: `user-${Date.now()}-${randomBytes(2).toString('hex')}`,
      fullName: fullName.slice(0, 120),
      mobile,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    db.users.unshift(newUser);
    return { user: sanitizePublicUser(newUser) };
  });

  if ('duplicate' in result) {
    res.status(409).json({
      error: 'این شماره موبایل قبلاً ثبت‌نام کرده است. از بخش ورود استفاده کنید.',
    });
    return;
  }

  const token = createSession('user', result.user.id);
  res.status(201).json({ user: result.user, token });
});

app.post('/api/auth/login', async (req, res) => {
  if (!checkRateLimit(req, res, 'user-login', 15)) return;
  const mobile =
    typeof req.body?.mobile === 'string' ? req.body.mobile.trim() : '';
  const password =
    typeof req.body?.password === 'string' ? req.body.password : '';

  if (!IRAN_MOBILE_REGEX.test(mobile) || !password) {
    res.status(400).json({ error: 'شماره موبایل یا رمز عبور اشتباه است.' });
    return;
  }

  const db = await loadDb();
  const user = db.users.find((u) => u.mobile === mobile);
  if (!user) {
    res.status(401).json({ error: 'شماره موبایل یا رمز عبور اشتباه است.' });
    return;
  }
  const ok = await verifySecret(password, user.passwordHash, user.passwordSalt);
  if (!ok) {
    res.status(401).json({ error: 'شماره موبایل یا رمز عبور اشتباه است.' });
    return;
  }
  if (user.isBlocked) {
    res.status(403).json({
      error: 'حساب کاربری شما توسط مدیریت مسدود شده است. لطفاً با پشتیبانی تماس بگیرید.',
    });
    return;
  }
  const token = createSession('user', user.id);
  res.json({ user: sanitizePublicUser(user), token });
});

app.post('/api/auth/logout', (req, res) => {
  revokeSession(req);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireUser, async (req: AuthedUserRequest, res) => {
  const db = await loadDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) {
    res.status(401).json({ error: 'حساب کاربری پیدا نشد.' });
    return;
  }
  const orders = db.orders.filter(
    (o) => o.userId === user.id || o.customer.mobile === user.mobile
  );
  res.json({ user: sanitizePublicUser(user), orders });
});

app.put('/api/auth/profile', requireUser, async (req: AuthedUserRequest, res) => {
  const fullName =
    typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const defaultAddress =
    typeof req.body?.defaultAddress === 'string'
      ? req.body.defaultAddress.trim().slice(0, 600)
      : undefined;
  const defaultPostalCode =
    typeof req.body?.defaultPostalCode === 'string'
      ? req.body.defaultPostalCode.trim().slice(0, 20)
      : undefined;

  if (fullName.length < 3) {
    res.status(400).json({ error: 'نام و نام خانوادگی معتبر وارد کنید.' });
    return;
  }

  const updated = await mutateDb((db) => {
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) return null;
    user.fullName = fullName.slice(0, 120);
    user.defaultAddress = defaultAddress || undefined;
    user.defaultPostalCode = defaultPostalCode || undefined;
    return sanitizePublicUser(user);
  });

  if (!updated) {
    res.status(404).json({ error: 'حساب کاربری پیدا نشد.' });
    return;
  }
  res.json({ user: updated });
});

app.post('/api/auth/password', requireUser, async (req: AuthedUserRequest, res) => {
  const newPassword =
    typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    return;
  }
  const { hash, salt } = await hashSecret(newPassword);
  const ok = await mutateDb((db) => {
    const user = db.users.find((u) => u.id === req.userId);
    if (!user) return false;
    user.passwordHash = hash;
    user.passwordSalt = salt;
    return true;
  });
  if (!ok) {
    res.status(404).json({ error: 'حساب کاربری پیدا نشد.' });
    return;
  }
  res.json({ ok: true });
});

app.post(
  '/api/auth/partner-request',
  requireUser,
  async (req: AuthedUserRequest, res) => {
    const shopName =
      typeof req.body?.shopName === 'string'
        ? req.body.shopName.trim().slice(0, 120)
        : '';
    const city =
      typeof req.body?.city === 'string'
        ? req.body.city.trim().slice(0, 80)
        : '';
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 600)
        : '';

    if (shopName.length < 2) {
      res.status(400).json({ error: 'لطفاً نام فروشگاه یا مجموعه را وارد کنید.' });
      return;
    }
    if (city.length < 2) {
      res.status(400).json({ error: 'لطفاً نام شهر خود را وارد کنید.' });
      return;
    }

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === req.userId);
      if (!user) return { error: 'حساب کاربری پیدا نشد.' as const };
      if (user.role === 'partner') {
        return { error: 'حساب شما هم‌اکنون دارای نقش همکار است.' as const };
      }
      if (user.partnerRequest?.status === 'pending') {
        return {
          error: 'درخواست همکاری شما قبلاً ثبت شده و در انتظار تایید مدیریت است.' as const,
        };
      }
      user.partnerRequest = {
        shopName,
        city,
        description: description || undefined,
        status: 'pending',
        requestedAt: new Date().toISOString(),
      };
      return { user: sanitizePublicUser(user) };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    void sendPartnerRequestNotificationToAdmin(result.user);
    res.status(201).json({ user: result.user });
  }
);

// ========================
// Admin Auth & Management API
// ========================

app.get('/api/admin/status', async (_req, res) => {
  const db = await loadDb();
  res.json(getAdminConfigState(db));
});

app.get('/api/admin/session', async (req, res) => {
  const auth = await getValidAdminAuthAsync(req);
  res.json({ authenticated: auth.ok, isSuperAdmin: auth.isSuperAdmin });
});

app.post('/api/admin/setup', async (req, res) => {
  if (!checkRateLimit(req, res, 'admin-setup', 10)) return;
  const password =
    typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (password.length < 6) {
    res.status(400).json({ error: 'رمز عبور مدیر باید حداقل ۶ کاراکتر باشد.' });
    return;
  }

  const { hash, salt } = await hashSecret(password);
  const setupResult = await mutateDb((db) => {
    const state = getAdminConfigState(db);
    if (state.configured) {
      return { alreadyConfigured: true as const };
    }
    db.adminAuth = {
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: new Date().toISOString(),
    };
    return { ok: true as const };
  });

  if ('alreadyConfigured' in setupResult) {
    res.status(409).json({
      error: 'رمز عبور مدیر قبلاً تنظیم شده است. لطفاً وارد شوید.',
    });
    return;
  }

  const token = createSession('admin');
  setAdminSessionCookie(req, res, token);
  res.status(201).json({ ok: true, token, source: 'db' });
});

app.post('/api/admin/login', async (req, res) => {
  const clientIp = req.ip || 'unknown';
  const lockedMinutes = getAdminLoginLockRemainingMinutes(clientIp);
  if (lockedMinutes > 0) {
    res.status(429).json({
      error: `به دلیل وارد کردن بیش از حد رمز اشتباه، دسترسی از این IP به مدت ${lockedMinutes.toLocaleString('fa-IR')} دقیقه مسدود شده است. لطفاً بعداً دوباره تلاش کنید.`,
    });
    return;
  }

  const password =
    typeof req.body?.password === 'string' ? req.body.password.trim() : '';
  if (!password) {
    res.status(400).json({ error: 'لطفاً رمز عبور را وارد کنید.' });
    return;
  }

  const db = await loadDb();
  const envPass = getEnvAdminPassword();

  let verified = false;
  let source: 'env' | 'db' | 'none' = 'none';

  if (envPass) {
    source = 'env';
    verified = verifyPlaintextConstantTime(password, envPass);
  } else if (db.adminAuth) {
    source = 'db';
    verified = await verifySecret(
      password,
      db.adminAuth.passwordHash,
      db.adminAuth.passwordSalt
    );
  } else {
    res.status(400).json({
      error: 'ابتدا باید رمز عبور اولیه مدیر را تعریف کنید.',
    });
    return;
  }

  if (!verified) {
    const failure = recordAdminLoginFailure(clientIp);
    if (failure.locked) {
      res.status(429).json({
        error:
          'تعداد تلاش‌های ناموفق به حد مجاز (۵ بار) رسید. دسترسی ورود به پنل مدیریت از این IP به مدت ۱۵ دقیقه مسدود شد.',
      });
      return;
    }
    res.status(401).json({
      error: `رمز عبور اشتباه است. (${failure.remainingAttempts.toLocaleString('fa-IR')} تلاش دیگر باقی مانده است.)`,
    });
    return;
  }

  clearAdminLoginFailures(clientIp);
  const token = createSession('admin');
  setAdminSessionCookie(req, res, token);
  res.json({ ok: true, token, source });
});

app.post('/api/admin/logout', (req, res) => {
  revokeSession(req);
  clearAdminSessionCookie(req, res);
  res.json({ ok: true });
});

app.post(
  '/api/admin/password',
  requireAdmin,
  async (req: AuthedAdminRequest, res) => {
    if (!req.isSuperAdmin) {
      res.status(403).json({
        error: 'تغییر رمز اصلی پنل مدیریت فقط توسط سوپرادمین امکان‌پذیر است.',
      });
      return;
    }
    if (getEnvAdminPassword()) {
      res.status(400).json({
        error:
          'رمز عبور روی فایل محیطی سرور (.env) تنظیم شده است. برای تغییر آن مقدار ADMIN_PASSWORD را در سرور ویرایش کنید.',
      });
      return;
    }
  const currentPassword =
    typeof req.body?.currentPassword === 'string'
      ? req.body.currentPassword.trim()
      : '';
  const newPassword =
    typeof req.body?.newPassword === 'string'
      ? req.body.newPassword.trim()
      : '';

  if (newPassword.length < 6) {
    res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    return;
  }

  const db = await loadDb();
  if (!db.adminAuth) {
    res.status(400).json({ error: 'رمز عبور فعلی یافت نشد.' });
    return;
  }
  const ok = await verifySecret(
    currentPassword,
    db.adminAuth.passwordHash,
    db.adminAuth.passwordSalt
  );
  if (!ok) {
    res.status(401).json({ error: 'رمز عبور فعلی نادرست است.' });
    return;
  }

  const { hash, salt } = await hashSecret(newPassword);
  await mutateDb((draft) => {
    draft.adminAuth = {
      passwordHash: hash,
      passwordSalt: salt,
      updatedAt: new Date().toISOString(),
    };
  });
  res.json({ ok: true });
});

app.get(
  '/api/admin/state',
  requireAdmin,
  async (req: AuthedAdminRequest, res) => {
    const db = await loadDb();
    res.json({
      ...getAdminStateSnapshot(db),
      products: db.products,
      categories: db.categories,
      enabledPaymentIds: db.enabledPaymentIds,
      cardToCardInfo: db.cardToCardInfo,
      footerSettings: db.footerSettings,
      shippingSettings: db.shippingSettings,
      heroBanner: db.heroBanner,
      adminConfig: getAdminConfigState(db),
      isSuperAdmin: Boolean(req.isSuperAdmin),
    });
  }
);

// ========================
// Admin Users, Roles & Partner Sales API
// ========================

app.get('/api/admin/users', requireAdmin, async (_req, res) => {
  const db = await loadDb();
  res.json({
    users: getAdminUsersWithStats(db),
    partnerSettings: db.partnerSettings,
  });
});

app.put(
  '/api/admin/users/:id',
  requireAdmin,
  async (req: AuthedAdminRequest, res) => {
    const targetId = req.params.id;
    const rawRole = req.body?.role;
    const hasRole = rawRole !== undefined;
    const hasDiscount = req.body?.partnerDiscount !== undefined;
    const hasBlocked = typeof req.body?.isBlocked === 'boolean';

    if (hasRole && rawRole !== 'user' && rawRole !== 'partner' && rawRole !== 'admin') {
      res.status(400).json({ error: 'نقش کاربری نامعتبر است.' });
      return;
    }

    if (
      !req.isSuperAdmin &&
      req.adminUserId === targetId &&
      ((hasBlocked && req.body.isBlocked) || (hasRole && rawRole !== 'admin'))
    ) {
      res.status(400).json({
        error: 'نمی‌توانید دسترسی ادمین یا وضعیت فعال حساب خودتان را حذف کنید.',
      });
      return;
    }

    let parsedDiscount: number | undefined;
    if (hasDiscount) {
      const d = Number(req.body.partnerDiscount);
      if (!Number.isFinite(d) || d < 0 || d > 90) {
        res.status(400).json({
          error: 'درصد تخفیف همکاری باید عددی بین ۰ تا ۹۰ باشد.',
        });
        return;
      }
      parsedDiscount = Math.round(d * 100) / 100;
    }

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === targetId);
      if (!user) return null;

      if (hasRole) {
        user.role = normalizeUserRole(rawRole);
        if (user.role !== 'partner') {
          user.partnerDiscount = 0;
        } else if (user.partnerRequest?.status === 'pending') {
          user.partnerRequest.status = 'approved';
          user.partnerRequest.reviewedAt = new Date().toISOString();
        }
      }
      if (hasDiscount && (user.role === 'partner' || rawRole === 'partner')) {
        user.partnerDiscount = parsedDiscount;
      }
      if (hasBlocked) {
        user.isBlocked = Boolean(req.body.isBlocked);
      }

      return {
        users: getAdminUsersWithStats(db),
        updatedUser: sanitizePublicUser(user),
      };
    });

    if (!result) {
      res.status(404).json({ error: 'کاربر مورد نظر پیدا نشد.' });
      return;
    }

    // Revoke active user sessions immediately when blocked
    if (hasBlocked && req.body.isBlocked) {
      for (const [token, session] of sessions.entries()) {
        if (session.userId === targetId) {
          sessions.delete(token);
        }
      }
    }

    res.json(result);
  }
);

app.post(
  '/api/admin/users/:id/partner-request',
  requireAdmin,
  async (req: AuthedAdminRequest, res) => {
    const targetId = req.params.id;
    const action = req.body?.action;
    if (action !== 'approve' && action !== 'reject') {
      res.status(400).json({ error: 'عملیات نامعتبر است.' });
      return;
    }
    const adminNote =
      typeof req.body?.adminNote === 'string'
        ? req.body.adminNote.trim().slice(0, 400)
        : '';

    let discount = 0;
    if (action === 'approve') {
      const rawDiscount = Number(req.body?.partnerDiscount);
      if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > 90) {
        res.status(400).json({
          error: 'درصد تخفیف همکاری باید عددی بین ۰ تا ۹۰ باشد.',
        });
        return;
      }
      discount = Math.round(rawDiscount * 100) / 100;
    }

    const result = await mutateDb((db) => {
      const user = db.users.find((u) => u.id === targetId);
      if (!user) return { notFound: true as const };
      if (!user.partnerRequest) {
        return { error: 'این کاربر درخواست همکاری ثبت‌شده‌ای ندارد.' as const };
      }
      if (action === 'approve') {
        user.role = 'partner';
        user.partnerDiscount = discount;
        user.partnerRequest.status = 'approved';
        user.partnerRequest.reviewedAt = new Date().toISOString();
        user.partnerRequest.adminNote = adminNote || undefined;
      } else {
        user.partnerRequest.status = 'rejected';
        user.partnerRequest.reviewedAt = new Date().toISOString();
        user.partnerRequest.adminNote = adminNote || undefined;
      }
      return { users: getAdminUsersWithStats(db) };
    });

    if ('notFound' in result) {
      res.status(404).json({ error: 'کاربر پیدا نشد.' });
      return;
    }
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  }
);

app.put('/api/admin/partner-settings', requireAdmin, async (req, res) => {
  const rawMin = Number(req.body?.minOrderAmount);
  if (!Number.isFinite(rawMin) || rawMin < 0 || rawMin > 10_000_000_000) {
    res.status(400).json({
      error: 'حداقل مبلغ سبد خرید همکاری معتبر نیست.',
    });
    return;
  }
  const minOrderAmount = Math.round(rawMin);
  const partnerSettings = await mutateDb((db) => {
    db.partnerSettings = { minOrderAmount };
    return db.partnerSettings;
  });
  res.json({ partnerSettings });
});

app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const sanitized = sanitizeProductInput(req.body?.product);
  if (!sanitized) {
    res.status(400).json({ error: 'اطلاعات محصول کامل یا معتبر نیست.' });
    return;
  }

  const storedProduct = await externalizeProductImages(sanitized);

  const products = await mutateDb((db) => {
    const idx = db.products.findIndex((p) => p.id === storedProduct.id);
    if (idx >= 0) {
      db.products[idx] = storedProduct;
    } else {
      db.products.unshift(storedProduct);
    }
    return db.products;
  });

  res.json({ product: storedProduct, products });
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const productId = req.params.id;
  const products = await mutateDb((db) => {
    db.products = db.products.filter((p) => p.id !== productId);
    return db.products;
  });
  res.json({ products });
});

app.post('/api/admin/products/reset', requireAdmin, async (_req, res) => {
  const products = await mutateDb((db) => {
    db.products = structuredClone(INITIAL_PRODUCTS);
    return db.products;
  });
  res.json({ products });
});

app.post('/api/admin/products/bulk-price', requireAdmin, async (req, res) => {
  const categoryId = req.body?.categoryId as CategoryId;
  const direction = req.body?.direction === 'decrease' ? 'decrease' : 'increase';
  const percent = Number(req.body?.percent);
  const roundToThousand = Boolean(req.body?.roundToThousand);
  const includeOriginalPrice = Boolean(req.body?.includeOriginalPrice);

  if (!Number.isFinite(percent) || percent <= 0 || percent > 90) {
    res.status(400).json({ error: 'درصد تغییر قیمت باید بین ۱ تا ۹۰ باشد.' });
    return;
  }

  const factor =
    direction === 'increase'
      ? 1 + percent / 100
      : Math.max(0.05, 1 - percent / 100);
  const applyPrice = (raw: number) => {
    let next = Math.round(raw * factor);
    if (roundToThousand) next = Math.round(next / 1000) * 1000;
    return Math.max(1000, next);
  };

  const products = await mutateDb((db) => {
    db.products = db.products.map((product) => {
      if (categoryId !== 'all' && product.category !== categoryId) {
        return product;
      }
      return {
        ...product,
        price: applyPrice(product.price),
        originalPrice:
          includeOriginalPrice &&
          typeof product.originalPrice === 'number' &&
          product.originalPrice > 0
            ? applyPrice(product.originalPrice)
            : product.originalPrice,
      };
    });
    return db.products;
  });

  res.json({ products });
});

app.put('/api/admin/categories', requireAdmin, async (req, res) => {
  const rawList = req.body?.categories;
  if (!Array.isArray(rawList) || rawList.length === 0) {
    res.status(400).json({ error: 'لیست دسته‌بندی‌ها معتبر نیست.' });
    return;
  }
  const categories: CategoryDefinition[] = rawList
    .filter(
      (c): c is CategoryDefinition =>
        Boolean(c) &&
        typeof c.id === 'string' &&
        typeof c.label === 'string' &&
        c.label.trim().length > 0
    )
    .map((c) => ({
      id: c.id,
      label: c.label.trim().slice(0, 60),
      subcategories: Array.isArray(c.subcategories)
        ? c.subcategories
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 60))
        : [],
    }));

  const saved = await mutateDb((db) => {
    db.categories =
      categories.length > 0 ? categories : structuredClone(STORE_CATEGORIES);
    return db.categories;
  });
  res.json({ categories: saved });
});

app.put('/api/admin/orders/:id/status', requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!isValidOrderStatus(status)) {
    res.status(400).json({ error: 'وضعیت سفارش معتبر نیست.' });
    return;
  }
  const cancelReason =
    typeof req.body?.cancelReason === 'string'
      ? req.body.cancelReason
      : undefined;

  const result = await mutateDb((db) => {
    const updated = updateOrderStatusWithStock(
      db,
      String(req.params.id),
      status,
      cancelReason
    );
    if (!updated.order) {
      return { error: updated.error || 'خطا در تغییر وضعیت سفارش.' };
    }
    return {
      orders: db.orders,
      products: db.products,
      users: getAdminUsersWithStats(db),
    };
  });

  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.post('/api/admin/orders/:id/payment-review', requireAdmin, async (req, res) => {
  const action = req.body?.action;
  if (action !== 'approve' && action !== 'reject') {
    res.status(400).json({ error: 'عملیات بررسی رسید معتبر نیست.' });
    return;
  }
  const reason =
    typeof req.body?.reason === 'string' ? req.body.reason : undefined;

  const result = await mutateDb((db) => {
    const updated = reviewOrderPayment(
      db,
      String(req.params.id),
      action,
      reason
    );
    if (!updated.order) {
      return { error: updated.error || 'خطا در بررسی رسید پرداخت.' };
    }
    return {
      orders: db.orders,
      users: getAdminUsersWithStats(db),
      updatedOrder: updated.order,
    };
  });

  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json(result);
});

app.put('/api/admin/orders/:id/postal', requireAdmin, async (req, res) => {
  const postalCode =
    typeof req.body?.postalCode === 'string'
      ? req.body.postalCode.trim().slice(0, 80)
      : '';
  const orders = await mutateDb((db) => {
    const order = db.orders.find((o) => o.id === req.params.id);
    if (order) {
      order.shipping = {
        ...(order.shipping ?? {
          methodId: 'pishtaz',
          methodTitle: 'پست پیشتاز',
          cost: 0,
          isFree: true,
        }),
        postalTrackingCode: postalCode || undefined,
      };
    }
    return db.orders;
  });
  res.json({ orders });
});

app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
  const rule = sanitizeDiscountRule(req.body?.rule);
  const originalCode =
    typeof req.body?.originalCode === 'string'
      ? req.body.originalCode.trim().toUpperCase()
      : '';

  if (!rule) {
    res.status(400).json({ error: 'مشخصات کد تخفیف معتبر نیست.' });
    return;
  }

  const discountCodes = await mutateDb((db) => {
    if (originalCode) {
      db.discountCodes = db.discountCodes.map((item) =>
        item.code.toUpperCase() === originalCode ? rule : item
      );
    } else {
      const exists = db.discountCodes.some(
        (item) => item.code.toUpperCase() === rule.code
      );
      if (exists) {
        db.discountCodes = db.discountCodes.map((item) =>
          item.code.toUpperCase() === rule.code ? rule : item
        );
      } else {
        db.discountCodes.unshift(rule);
      }
    }
    return db.discountCodes;
  });
  res.json({ discountCodes });
});

app.patch('/api/admin/coupons/:code/toggle', requireAdmin, async (req, res) => {
  const targetCode = req.params.code.trim().toUpperCase();
  const discountCodes = await mutateDb((db) => {
    db.discountCodes = db.discountCodes.map((item) =>
      item.code.toUpperCase() === targetCode
        ? { ...item, enabled: item.enabled === false ? true : false }
        : item
    );
    return db.discountCodes;
  });
  res.json({ discountCodes });
});

app.delete('/api/admin/coupons/:code', requireAdmin, async (req, res) => {
  const targetCode = req.params.code.trim().toUpperCase();
  const discountCodes = await mutateDb((db) => {
    db.discountCodes = db.discountCodes.filter(
      (item) => item.code.toUpperCase() !== targetCode
    );
    return db.discountCodes;
  });
  res.json({ discountCodes });
});

app.put('/api/admin/shipping', requireAdmin, async (req, res) => {
  const incoming = req.body?.shippingSettings as Partial<ShippingSettings>;
  if (!incoming || !Array.isArray(incoming.methods) || incoming.methods.length === 0) {
    res.status(400).json({ error: 'تنظیمات ارسال معتبر نیست.' });
    return;
  }
  const clean: ShippingSettings = {
    freeShippingThreshold: Math.max(
      0,
      Math.round(Number(incoming.freeShippingThreshold) || 0)
    ),
    methods: incoming.methods.map((m) => ({
      id: m.id,
      title: String(m.title || '').trim().slice(0, 80),
      subtitle: String(m.subtitle || '').trim().slice(0, 180),
      cost: Math.max(0, Math.round(Number(m.cost) || 0)),
      enabled: Boolean(m.enabled),
    })),
  };
  const shippingSettings = await mutateDb((db) => {
    db.shippingSettings = clean;
    return db.shippingSettings;
  });
  res.json({ shippingSettings });
});

app.put('/api/admin/hero-banner', requireAdmin, async (req, res) => {
  const b = req.body?.heroBanner;
  if (!b || typeof b.title !== 'string') {
    res.status(400).json({ error: 'اطلاعات بنر معتبر نیست.' });
    return;
  }
  const safeUrl = (await saveImageIfBase64(b.imageUrl, 'public')) || '';
  const heroBanner = await mutateDb((db) => {
    db.heroBanner = {
      imageUrl: safeUrl || db.heroBanner.imageUrl,
      title: String(b.title).trim().slice(0, 160),
      subtitle: String(b.subtitle || '').trim().slice(0, 400),
      ctaLabel: String(b.ctaLabel || 'مشاهده محصولات').trim().slice(0, 60),
    };
    return db.heroBanner;
  });
  res.json({ heroBanner });
});

app.put('/api/admin/footer', requireAdmin, async (req, res) => {
  const footerSettings = await mutateDb((db) => {
    const clean = sanitizeFooterSettings(
      req.body?.footerSettings,
      DEFAULT_FOOTER_SETTINGS
    );
    if (!clean) return null;
    db.footerSettings = clean;
    return db.footerSettings;
  });
  if (!footerSettings) {
    res.status(400).json({ error: 'تنظیمات فوتر معتبر نیست.' });
    return;
  }
  res.json({ footerSettings });
});

app.put('/api/admin/payment-methods', requireAdmin, async (req, res) => {
  const list = Array.isArray(req.body?.enabledPaymentIds)
    ? req.body.enabledPaymentIds.filter(isValidPaymentId)
    : [];
  if (list.length === 0) {
    res.status(400).json({ error: 'حداقل یک روش پرداخت باید فعال بماند.' });
    return;
  }
  const enabledPaymentIds = await mutateDb((db) => {
    db.enabledPaymentIds = Array.from(new Set(list));
    return db.enabledPaymentIds;
  });
  res.json({ enabledPaymentIds });
});

app.put('/api/admin/card-info', requireAdmin, async (req, res) => {
  const c = req.body?.cardToCardInfo;
  if (
    !c ||
    typeof c.bankName !== 'string' ||
    typeof c.cardNumber !== 'string' ||
    typeof c.cardHolder !== 'string'
  ) {
    res.status(400).json({ error: 'اطلاعات کارت‌به‌کارت معتبر نیست.' });
    return;
  }
  const cardToCardInfo = await mutateDb((db) => {
    db.cardToCardInfo = {
      bankName: c.bankName.trim().slice(0, 80),
      cardNumber: c.cardNumber.trim().slice(0, 40),
      cardHolder: c.cardHolder.trim().slice(0, 120),
    };
    return db.cardToCardInfo;
  });
  res.json({ cardToCardInfo });
});

app.put('/api/admin/gateways/:id', requireAdmin, async (req, res) => {
  const id = req.params.id;
  if (!isValidPaymentId(id)) {
    res.status(400).json({ error: 'شناسه درگاه معتبر نیست.' });
    return;
  }
  const clean = sanitizeGatewayConfig(req.body?.config);
  if (!clean) {
    res.status(400).json({ error: 'تنظیمات درگاه معتبر نیست.' });
    return;
  }
  const gatewayConfigs = await mutateDb((db) => {
    db.gatewayConfigs[id] = clean;
    return db.gatewayConfigs;
  });
  res.json({ gatewayConfigs });
});

app.patch('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!isValidReviewStatus(status)) {
    res.status(400).json({ error: 'وضعیت دیدگاه معتبر نیست.' });
    return;
  }
  const reviews = await mutateDb((db) => {
    const rev = db.reviews.find((r) => r.id === req.params.id);
    if (rev) rev.status = status;
    return db.reviews;
  });
  res.json({ reviews });
});

app.delete('/api/admin/reviews/:id', requireAdmin, async (req, res) => {
  const reviews = await mutateDb((db) => {
    db.reviews = db.reviews.filter((r) => r.id !== req.params.id);
    return db.reviews;
  });
  res.json({ reviews });
});

app.delete('/api/admin/stock-alerts/:id', requireAdmin, async (req, res) => {
  const stockAlerts = await mutateDb((db) => {
    db.stockAlerts = db.stockAlerts.filter((a) => a.id !== req.params.id);
    return db.stockAlerts;
  });
  res.json({ stockAlerts });
});

app.get('/api/admin/backup', requireAdmin, async (_req, res) => {
  const db = await loadDb();
  res.json(getBackupPayload(db));
});

app.post('/api/admin/restore', requireAdmin, async (req, res) => {
  const payload = req.body?.payload as Partial<StoreBackupPayload>;
  if (!payload || typeof payload !== 'object') {
    res.status(400).json({ error: 'فایل پشتیبان معتبر نیست.' });
    return;
  }
  const restored = await mutateDb(async (db) => {
    if (Array.isArray(payload.products)) {
      const cleaned = payload.products
        .map((p) => sanitizeProductInput(p))
        .filter((p): p is Product => Boolean(p));
      if (cleaned.length > 0) db.products = cleaned;
    }
    if (Array.isArray(payload.categories) && payload.categories.length > 0) {
      const validCats = payload.categories
        .filter(
          (c): c is CategoryDefinition =>
            Boolean(c) &&
            typeof c.id === 'string' &&
            typeof c.label === 'string' &&
            c.label.trim().length > 0
        )
        .map((c) => ({
          id: c.id,
          label: c.label.trim().slice(0, 60),
          subcategories: Array.isArray(c.subcategories)
            ? c.subcategories
                .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
                .map((s) => s.trim().slice(0, 60))
            : [],
        }));
      if (validCats.length > 0) db.categories = validCats;
    }
    if (Array.isArray(payload.orders)) {
      db.orders = payload.orders.filter(
        (o) =>
          o &&
          typeof o === 'object' &&
          typeof o.id === 'string' &&
          typeof o.trackingCode === 'string' &&
          Array.isArray(o.items)
      );
    }
    if (Array.isArray(payload.discountCodes)) {
      const rules = payload.discountCodes
        .map((r) => sanitizeDiscountRule(r))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      if (rules.length > 0) db.discountCodes = rules;
    }
    if (
      payload.shippingSettings &&
      Array.isArray(payload.shippingSettings.methods) &&
      payload.shippingSettings.methods.length > 0
    ) {
      db.shippingSettings = {
        freeShippingThreshold: Math.max(
          0,
          Math.round(Number(payload.shippingSettings.freeShippingThreshold) || 0)
        ),
        methods: payload.shippingSettings.methods.map((m) => ({
          id: m.id,
          title: String(m.title || '').trim().slice(0, 80),
          subtitle: String(m.subtitle || '').trim().slice(0, 180),
          cost: Math.max(0, Math.round(Number(m.cost) || 0)),
          enabled: Boolean(m.enabled),
        })),
      };
    }
    if (payload.heroBanner && typeof payload.heroBanner.title === 'string') {
      const img = sanitizeImageUrl(payload.heroBanner.imageUrl);
      db.heroBanner = {
        imageUrl: img || db.heroBanner.imageUrl,
        title: String(payload.heroBanner.title).trim().slice(0, 160),
        subtitle: String(payload.heroBanner.subtitle || '').trim().slice(0, 400),
        ctaLabel: String(payload.heroBanner.ctaLabel || 'مشاهده محصولات')
          .trim()
          .slice(0, 60),
      };
    }
    if (payload.footerSettings) {
      const f = sanitizeFooterSettings(
        payload.footerSettings,
        DEFAULT_FOOTER_SETTINGS
      );
      if (f) db.footerSettings = f;
    }
    if (Array.isArray(payload.enabledPaymentIds)) {
      const ids = payload.enabledPaymentIds.filter(isValidPaymentId);
      if (ids.length > 0) db.enabledPaymentIds = Array.from(new Set(ids));
    }
    if (
      payload.cardToCardInfo &&
      typeof payload.cardToCardInfo.cardNumber === 'string' &&
      typeof payload.cardToCardInfo.bankName === 'string' &&
      typeof payload.cardToCardInfo.cardHolder === 'string'
    ) {
      db.cardToCardInfo = {
        bankName: payload.cardToCardInfo.bankName.trim().slice(0, 80),
        cardNumber: payload.cardToCardInfo.cardNumber.trim().slice(0, 40),
        cardHolder: payload.cardToCardInfo.cardHolder.trim().slice(0, 120),
      };
    }
    if (payload.gatewayConfigs && typeof payload.gatewayConfigs === 'object') {
      const cleanedConfigs: typeof db.gatewayConfigs = {};
      for (const [key, cfg] of Object.entries(payload.gatewayConfigs)) {
        if (!isValidPaymentId(key)) continue;
        const clean = sanitizeGatewayConfig(cfg);
        if (clean) cleanedConfigs[key] = clean;
      }
      db.gatewayConfigs = cleanedConfigs;
    }
    if (Array.isArray(payload.reviews)) {
      db.reviews = payload.reviews.filter(
        (r) =>
          r &&
          typeof r === 'object' &&
          typeof r.id === 'string' &&
          typeof r.productId === 'string' &&
          typeof r.comment === 'string' &&
          isValidReviewStatus(r.status)
      );
    }
    if (Array.isArray(payload.stockAlerts)) {
      db.stockAlerts = payload.stockAlerts.filter(
        (a) =>
          a &&
          typeof a === 'object' &&
          typeof a.id === 'string' &&
          typeof a.productId === 'string' &&
          typeof a.mobile === 'string'
      );
    }
    await externalizeImagesInDb(db);
    return {
      ...getPublicStoreSnapshot(db),
      ...getAdminStateSnapshot(db),
    };
  });
  res.json(restored);
});

// ========================
// Admin Telegram Bot & Proxy/V2Ray API
// ========================

app.get('/api/admin/telegram/config', requireAdmin, async (_req, res) => {
  const db = await loadDb();
  const parsedProxy = parseProxyUrl(
    db.telegramBot.proxyUrl,
    db.telegramBot.useDirectConnection
  );
  res.json({
    config: db.telegramBot,
    parsedProxy,
    status: getLiveStatusSnapshot(),
    logs: (db.telegramLogs || []).slice(0, 10),
  });
});

app.put('/api/admin/telegram/config', requireAdmin, async (req, res) => {
  const raw = req.body || {};
  const botToken = typeof raw.botToken === 'string' ? raw.botToken.trim().slice(0, 220) : '';
  if (botToken && !botToken.includes(':')) {
    res.status(400).json({
      error:
        'فرمت توکن ربات تلگرام معتبر نیست (ممکن است مرورگر رمز پنل مدیریت را خودکار در کادر توکن پر کرده باشد).',
    });
    return;
  }
  const channelId = typeof raw.channelId === 'string' ? raw.channelId.trim().slice(0, 120) : '';
  const enabled = Boolean(raw.enabled);
  const publishMode = raw.publishMode === 'published' ? 'published' : 'draft';
  const proxyUrl = typeof raw.proxyUrl === 'string' ? raw.proxyUrl.trim().slice(0, 2048) : '';
  const useDirectConnection = Boolean(raw.useDirectConnection);
  const adminChatId =
    typeof raw.adminChatId === 'string' ? raw.adminChatId.trim().slice(0, 80) : '';
  if (
    adminChatId &&
    !/^(?:-?\d{5,20}|@[A-Za-z0-9_]{4,64})$/.test(adminChatId)
  ) {
    res.status(400).json({
      error:
        'فرمت آیدی عددی چت مدیر (Admin Chat ID) معتبر نیست. مثلاً 123456789 یا -1001234567890.',
    });
    return;
  }
  const notifyNewOrders = Boolean(raw.notifyNewOrders);
  const notifyPartnerRequests = Boolean(raw.notifyPartnerRequests);
  const autoBackupEnabled = Boolean(raw.autoBackupEnabled);
  const parsedHour = Number(raw.autoBackupHour);
  const autoBackupHour =
    Number.isFinite(parsedHour) && parsedHour >= 0 && parsedHour <= 23
      ? Math.floor(parsedHour)
      : 3;

  const saved = await mutateDb((db) => {
    db.telegramBot = {
      ...db.telegramBot,
      botToken,
      channelId,
      enabled,
      publishMode,
      proxyUrl,
      useDirectConnection,
      adminChatId,
      notifyNewOrders,
      notifyPartnerRequests,
      autoBackupEnabled,
      autoBackupHour,
    };
    return db.telegramBot;
  });

  await restartTelegramBot();
  const latestDb = await loadDb();
  res.json({
    config: saved,
    parsedProxy: parseProxyUrl(saved.proxyUrl, saved.useDirectConnection),
    status: getLiveStatusSnapshot(),
    logs: (latestDb.telegramLogs || []).slice(0, 10),
  });
});

app.post('/api/admin/telegram/parse-proxy', requireAdmin, (req, res) => {
  const proxyUrl = typeof req.body?.proxyUrl === 'string' ? req.body.proxyUrl : '';
  const useDirectConnection = Boolean(req.body?.useDirectConnection);
  res.json({
    parsedProxy: parseProxyUrl(proxyUrl, useDirectConnection),
  });
});

app.post('/api/admin/telegram/diagnostics', requireAdmin, async (req, res) => {
  const raw = req.body && typeof req.body === 'object' ? req.body : undefined;
  const override = raw
    ? {
        botToken: typeof raw.botToken === 'string' ? raw.botToken : undefined,
        channelId: typeof raw.channelId === 'string' ? raw.channelId : undefined,
        proxyUrl: typeof raw.proxyUrl === 'string' ? raw.proxyUrl : undefined,
        useDirectConnection:
          typeof raw.useDirectConnection === 'boolean'
            ? raw.useDirectConnection
            : undefined,
      }
    : undefined;

  const diagnostics = await runTelegramDiagnostics(override);
  const latestDb = await loadDb();
  res.json({
    diagnostics,
    status: getLiveStatusSnapshot(),
    logs: (latestDb.telegramLogs || []).slice(0, 10),
  });
});

app.post('/api/admin/telegram/restart', requireAdmin, async (_req, res) => {
  await restartTelegramBot();
  const latestDb = await loadDb();
  res.json({
    config: latestDb.telegramBot,
    parsedProxy: parseProxyUrl(
      latestDb.telegramBot.proxyUrl,
      latestDb.telegramBot.useDirectConnection
    ),
    status: getLiveStatusSnapshot(),
    logs: (latestDb.telegramLogs || []).slice(0, 10),
  });
});

app.post('/api/admin/telegram/test-order-notify', requireAdmin, async (req, res) => {
  const raw = req.body && typeof req.body === 'object' ? req.body : undefined;
  const override = raw
    ? {
        botToken: typeof raw.botToken === 'string' ? raw.botToken : undefined,
        adminChatId:
          typeof raw.adminChatId === 'string' ? raw.adminChatId : undefined,
        proxyUrl: typeof raw.proxyUrl === 'string' ? raw.proxyUrl : undefined,
        useDirectConnection:
          typeof raw.useDirectConnection === 'boolean'
            ? raw.useDirectConnection
            : undefined,
      }
    : undefined;

  const result = await sendTestAdminNotification(override);
  const latestDb = await loadDb();
  res.json({
    ok: result.ok,
    message: result.message,
    logs: (latestDb.telegramLogs || []).slice(0, 10),
  });
});

app.post('/api/admin/telegram/send-backup', requireAdmin, async (req, res) => {
  const raw = req.body && typeof req.body === 'object' ? req.body : undefined;
  const override = raw
    ? {
        botToken: typeof raw.botToken === 'string' ? raw.botToken : undefined,
        adminChatId:
          typeof raw.adminChatId === 'string' ? raw.adminChatId : undefined,
        proxyUrl: typeof raw.proxyUrl === 'string' ? raw.proxyUrl : undefined,
        useDirectConnection:
          typeof raw.useDirectConnection === 'boolean'
            ? raw.useDirectConnection
            : undefined,
      }
    : undefined;

  const result = await sendDatabaseBackupToAdmin(override, 'manual');
  const latestDb = await loadDb();
  res.json({
    ok: result.ok,
    message: result.message,
    lastBackupDate: result.lastBackupDate,
    logs: (latestDb.telegramLogs || []).slice(0, 10),
  });
});

app.delete('/api/admin/telegram/logs', requireAdmin, async (_req, res) => {
  const logs = await clearTelegramLogs();
  res.json({ logs });
});

// Unknown API route handler
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'مسیر API یافت نشد.' });
});

async function startServer(): Promise<void> {
  // Ensure database file is created on first boot
  const db = await loadDb();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir, { index: false }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(503).send('فایل‌های ساخته شده (dist) پیدا نشدند. ابتدا npm run build را اجرا کنید.');
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CaseLine server listening on http://0.0.0.0:${PORT}`);
    startBackupScheduler();
    if (db.telegramBot.enabled && db.telegramBot.botToken) {
      void restartTelegramBot();
    }
  });
}

const handleShutdown = () => {
  stopBackupScheduler();
  void stopTelegramBot().finally(() => {
    process.exit(0);
  });
};
process.once('SIGINT', handleShutdown);
process.once('SIGTERM', handleShutdown);

startServer().catch((err) => {
  console.error('Failed to start CaseLine server:', err);
  process.exit(1);
});
