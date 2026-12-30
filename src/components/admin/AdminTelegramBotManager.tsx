import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  BellRing,
  Bot,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Handshake,
  Loader2,
  Radio,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type {
  ParsedProxyInfo,
  TelegramActivityLog,
  TelegramDiagnosticsResult,
  TelegramLiveStatus,
  TelegramProxyProtocol,
  TelegramPublishMode,
} from '../../types/store';
import { adminApi } from '../../utils/api';
import { toPersianDigits } from '../../utils/format';

interface AdminTelegramBotManagerProps {
  onRefreshStoreProducts?: () => Promise<void> | void;
}

const PROTOCOL_LABELS_FA: Record<TelegramProxyProtocol, string> = {
  direct: 'اتصال مستقیم (بدون پروکسی)',
  socks5: 'SOCKS5',
  socks5h: 'SOCKS5H',
  http: 'HTTP Proxy',
  https: 'HTTPS Proxy',
  vless: 'VLESS (Xray-core)',
  vmess: 'VMess (Xray-core)',
  trojan: 'Trojan (Xray-core)',
  unknown: 'نامعتبر',
};

function decodeBase64Safe(raw: string): string | null {
  try {
    const cleaned = raw.trim().replace(/-/g, '+').replace(/_/g, '/');
    const pad = cleaned.length % 4;
    const padded = pad === 0 ? cleaned : cleaned + '='.repeat(4 - pad);
    return atob(padded);
  } catch {
    return null;
  }
}

function parseProxyUrlClient(
  rawUrl: string,
  useDirectConnection: boolean
): ParsedProxyInfo {
  if (useDirectConnection) {
    return {
      protocol: 'direct',
      host: 'api.telegram.org',
      port: 443,
      valid: true,
      label: PROTOCOL_LABELS_FA.direct,
      needsXray: false,
    };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      protocol: 'unknown',
      host: '',
      port: null,
      valid: false,
      label: 'وارد نشده',
      needsXray: false,
    };
  }

  const lower = trimmed.toLowerCase();

  if (lower.startsWith('vmess://')) {
    const decoded = decodeBase64Safe(trimmed.slice('vmess://'.length));
    if (!decoded) {
      return {
        protocol: 'vmess',
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS_FA.vmess,
        needsXray: true,
        error: 'کد Base64 لینک VMess معتبر نیست.',
      };
    }
    try {
      const json = JSON.parse(decoded) as { add?: string; port?: string | number };
      const host = String(json.add || '').trim();
      const port = Number(json.port);
      if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
        return {
          protocol: 'vmess',
          host,
          port: null,
          valid: false,
          label: PROTOCOL_LABELS_FA.vmess,
          needsXray: true,
          error: 'آدرس سرور یا پورت در لینک VMess کامل نیست.',
        };
      }
      return {
        protocol: 'vmess',
        host,
        port,
        valid: true,
        label: PROTOCOL_LABELS_FA.vmess,
        needsXray: true,
      };
    } catch {
      return {
        protocol: 'vmess',
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS_FA.vmess,
        needsXray: true,
        error: 'ساختار JSON لینک VMess معتبر نیست.',
      };
    }
  }

  if (lower.startsWith('vless://') || lower.startsWith('trojan://')) {
    const protocol: 'vless' | 'trojan' = lower.startsWith('vless://')
      ? 'vless'
      : 'trojan';
    try {
      const parsed = new URL(trimmed);
      const host = parsed.hostname.trim();
      const port = Number(parsed.port);
      if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
        return {
          protocol,
          host,
          port: null,
          valid: false,
          label: PROTOCOL_LABELS_FA[protocol],
          needsXray: true,
          error: `آدرس یا پورت در لینک ${protocol.toUpperCase()} معتبر نیست.`,
        };
      }
      return {
        protocol,
        host,
        port,
        valid: true,
        label: PROTOCOL_LABELS_FA[protocol],
        needsXray: true,
      };
    } catch {
      return {
        protocol,
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS_FA[protocol],
        needsXray: true,
        error: `ساختار لینک ${protocol.toUpperCase()} معتبر نیست.`,
      };
    }
  }

  if (
    lower.startsWith('socks5://') ||
    lower.startsWith('socks5h://') ||
    lower.startsWith('http://') ||
    lower.startsWith('https://')
  ) {
    try {
      const parsed = new URL(trimmed);
      const scheme = parsed.protocol.replace(':', '') as
        | 'socks5'
        | 'socks5h'
        | 'http'
        | 'https';
      const host = parsed.hostname.trim();
      const port = parsed.port
        ? Number(parsed.port)
        : scheme === 'https'
        ? 443
        : scheme === 'http'
        ? 80
        : NaN;
      if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
        return {
          protocol: scheme,
          host,
          port: null,
          valid: false,
          label: PROTOCOL_LABELS_FA[scheme],
          needsXray: false,
          error: 'آدرس سرور یا پورت پروکسی معتبر نیست.',
        };
      }
      return {
        protocol: scheme,
        host,
        port,
        valid: true,
        label: PROTOCOL_LABELS_FA[scheme],
        needsXray: false,
      };
    } catch {
      return {
        protocol: 'unknown',
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS_FA.unknown,
        needsXray: false,
        error: 'فرمت لینک پروکسی معتبر نیست.',
      };
    }
  }

  return {
    protocol: 'unknown',
    host: '',
    port: null,
    valid: false,
    label: PROTOCOL_LABELS_FA.unknown,
    needsXray: false,
    error:
      'پروتکل پشتیبانی نمی‌شود. از socks5://، socks5h://، http://، https://، vless://، vmess:// یا trojan:// استفاده کنید.',
  };
}

function StatusIndicatorDot({ ok }: { ok: boolean | null }) {
  if (ok === true) {
    return (
      <span
        className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15 shrink-0"
        aria-hidden="true"
      />
    );
  }
  if (ok === false) {
    return (
      <span
        className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/15 shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-white/20 ring-4 ring-slate-200/50 shrink-0"
      aria-hidden="true"
    />
  );
}

export function AdminTelegramBotManager({
  onRefreshStoreProducts,
}: AdminTelegramBotManagerProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable form state
  const [botToken, setBotToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [channelId, setChannelId] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [publishMode, setPublishMode] = useState<TelegramPublishMode>('draft');
  const [proxyUrl, setProxyUrl] = useState('');
  const [useDirectConnection, setUseDirectConnection] = useState(false);
  const [adminChatId, setAdminChatId] = useState('');
  const [notifyNewOrders, setNotifyNewOrders] = useState(false);
  const [notifyPartnerRequests, setNotifyPartnerRequests] = useState(false);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [autoBackupHour, setAutoBackupHour] = useState(3);
  const [lastBackupDate, setLastBackupDate] = useState<string | null>(null);

  // Live state from backend
  const [status, setStatus] = useState<TelegramLiveStatus>({
    proxyOk: null,
    proxyPingMs: null,
    proxyMessage: 'هنوز بررسی نشده است.',
    xrayInstalled: false,
    xrayRunning: false,
    botOk: null,
    botName: null,
    botUsername: null,
    botMessage: 'هنوز بررسی نشده است.',
    channelOk: null,
    channelTitle: null,
    channelMessage: 'هنوز بررسی نشده است.',
    pollingActive: false,
    lastCheckedAt: null,
  });
  const [logs, setLogs] = useState<TelegramActivityLog[]>([]);
  const [diagnostics, setDiagnostics] = useState<TelegramDiagnosticsResult | null>(
    null
  );

  // Action states
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSendingTestOrder, setIsSendingTestOrder] = useState(false);
  const [isSendingBackup, setIsSendingBackup] = useState(false);
  const [testNotifyFeedback, setTestNotifyFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [isClearingLogs, setIsClearingLogs] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const detectedProxy = useMemo(
    () => parseProxyUrlClient(proxyUrl, useDirectConnection),
    [proxyUrl, useDirectConnection]
  );

  const loadConfig = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setIsRefreshing(true);
    try {
      const data = await adminApi.getTelegramConfig();
      if (!silent) {
        setBotToken(data.config.botToken || '');
        setChannelId(data.config.channelId || '');
        setEnabled(Boolean(data.config.enabled));
        setPublishMode(data.config.publishMode === 'published' ? 'published' : 'draft');
        setProxyUrl(data.config.proxyUrl || '');
        setUseDirectConnection(Boolean(data.config.useDirectConnection));
        setAdminChatId(data.config.adminChatId || '');
        setNotifyNewOrders(Boolean(data.config.notifyNewOrders));
        setNotifyPartnerRequests(Boolean(data.config.notifyPartnerRequests));
        setAutoBackupEnabled(Boolean(data.config.autoBackupEnabled));
        setAutoBackupHour(
          typeof data.config.autoBackupHour === 'number'
            ? data.config.autoBackupHour
            : 3
        );
        setLastBackupDate(data.config.lastBackupDate || null);
      }
      setStatus(data.status);
      setLogs(data.logs || []);
      setLoadError(null);
    } catch (err) {
      if (!silent) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'بارگذاری تنظیمات ربات تلگرام ناموفق بود.'
        );
      }
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig(false);
  }, [loadConfig]);

  // Periodically refresh live status & logs while this tab stays open
  useEffect(() => {
    const timer = window.setInterval(() => {
      void loadConfig(true);
    }, 20000);
    return () => window.clearInterval(timer);
  }, [loadConfig]);

  const handleSaveAndRestart = async () => {
    setFeedback(null);
    const trimmedToken = botToken.trim();
    if (trimmedToken && !trimmedToken.includes(':')) {
      setFeedback({
        type: 'error',
        text: 'فرمت توکن ربات تلگرام معتبر نیست (ممکن است مرورگر رمز پنل مدیریت را خودکار در این کادر پر کرده باشد).',
      });
      return;
    }
    if (!useDirectConnection && proxyUrl.trim() && !detectedProxy.valid) {
      setFeedback({
        type: 'error',
        text: detectedProxy.error || 'لینک پروکسی واردشده معتبر نیست.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const data = await adminApi.saveTelegramConfig({
        botToken: botToken.trim(),
        channelId: channelId.trim(),
        enabled,
        publishMode,
        proxyUrl: proxyUrl.trim(),
        useDirectConnection,
        adminChatId: adminChatId.trim(),
        notifyNewOrders,
        notifyPartnerRequests,
        autoBackupEnabled,
        autoBackupHour,
      });
      setBotToken(data.config.botToken || '');
      setChannelId(data.config.channelId || '');
      setEnabled(Boolean(data.config.enabled));
      setPublishMode(data.config.publishMode === 'published' ? 'published' : 'draft');
      setProxyUrl(data.config.proxyUrl || '');
      setUseDirectConnection(Boolean(data.config.useDirectConnection));
      setAdminChatId(data.config.adminChatId || '');
      setNotifyNewOrders(Boolean(data.config.notifyNewOrders));
      setNotifyPartnerRequests(Boolean(data.config.notifyPartnerRequests));
      setAutoBackupEnabled(Boolean(data.config.autoBackupEnabled));
      setAutoBackupHour(
        typeof data.config.autoBackupHour === 'number'
          ? data.config.autoBackupHour
          : 3
      );
      setLastBackupDate(data.config.lastBackupDate || null);
      setStatus(data.status);
      setLogs(data.logs || []);
      setFeedback({
        type: 'success',
        text: 'تنظیمات ذخیره شد و ربات با موفقیت راه‌اندازی مجدد گردید.',
      });
      if (onRefreshStoreProducts) {
        void onRefreshStoreProducts();
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ذخیره تنظیمات ربات ناموفق بود.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setFeedback(null);
    setIsTesting(true);
    try {
      const res = await adminApi.runTelegramDiagnostics({
        botToken: botToken.trim(),
        channelId: channelId.trim(),
        proxyUrl: proxyUrl.trim(),
        useDirectConnection,
      });
      setDiagnostics(res.diagnostics);
      setStatus(res.status);
      setLogs(res.logs || []);
      const allOk =
        res.diagnostics.proxy.ok &&
        res.diagnostics.bot.ok &&
        res.diagnostics.channel.ok;
      setFeedback({
        type: allOk ? 'success' : 'error',
        text: allOk
          ? 'تست کامل اتصال با موفقیت انجام شد. همه مراحل سبز هستند.'
          : 'تست کامل اتصال انجام شد؛ لطفاً جزئیات خطای هر مرحله را بررسی کنید.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'اجرای تست اتصال ناموفق بود.',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSendTestOrderNotify = async () => {
    setTestNotifyFeedback(null);
    setIsSendingTestOrder(true);
    try {
      const res = await adminApi.testTelegramOrderNotify({
        botToken: botToken.trim(),
        adminChatId: adminChatId.trim(),
        proxyUrl: proxyUrl.trim(),
        useDirectConnection,
      });
      setLogs(res.logs || []);
      setTestNotifyFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } catch (err) {
      setTestNotifyFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'ارسال پیام تست ناموفق بود.',
      });
    } finally {
      setIsSendingTestOrder(false);
    }
  };

  const handleSendManualBackup = async () => {
    setBackupFeedback(null);
    setIsSendingBackup(true);
    try {
      const res = await adminApi.sendTelegramBackup({
        botToken: botToken.trim(),
        adminChatId: adminChatId.trim(),
        proxyUrl: proxyUrl.trim(),
        useDirectConnection,
      });
      setLogs(res.logs || []);
      if (res.lastBackupDate) {
        setLastBackupDate(res.lastBackupDate);
      }
      setBackupFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.message,
      });
    } catch (err) {
      setBackupFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ارسال فایل بکاپ به تلگرام ناموفق بود.',
      });
    } finally {
      setIsSendingBackup(false);
    }
  };

  const handleClearLogs = async () => {
    setIsClearingLogs(true);
    try {
      const res = await adminApi.clearTelegramLogs();
      setLogs(res.logs || []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'پاک کردن گزارش ناموفق بود.',
      });
    } finally {
      setIsClearingLogs(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-10 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600 dark:text-indigo-400" />
        <span>در حال بارگذاری تنظیمات ربات تلگرام...</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-rose-200 dark:border-rose-500/25 p-6 space-y-3">
        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-semibold text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
        <button
          type="button"
          onClick={() => void loadConfig(false)}
          className="h-9 px-4 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
        >
          تلاش مجدد
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            ربات تلگرام و مدیریت پروکسی
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            دریافت خودکار محصولات از کانال تلگرام با ترافیک ایزوله و پشتیبانی از
            SOCKS5، HTTP و V2Ray (مخصوص سرور ایران).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadConfig(true);
            if (onRefreshStoreProducts) void onRefreshStoreProducts();
          }}
          disabled={isRefreshing}
          className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          <span>بروزرسانی وضعیت</span>
        </button>
      </div>

      {/* Live Status Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Proxy Status */}
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {status.proxyOk === true ? (
                <Wifi className="w-4 h-4 text-emerald-600" />
              ) : status.proxyOk === false ? (
                <WifiOff className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              ) : (
                <Wifi className="w-4 h-4 text-slate-400 dark:text-slate-500" />
              )}
              <span>وضعیت پروکسی / فیلترشکن</span>
            </div>
            <StatusIndicatorDot ok={status.proxyOk} />
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {status.proxyOk === true
              ? `متصل${
                  status.proxyPingMs !== null
                    ? ` · ${toPersianDigits(status.proxyPingMs)} میلی‌ثانیه`
                    : ''
                }`
              : status.proxyOk === false
              ? 'قطع'
              : 'بررسی نشده'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
            {status.proxyMessage}
          </p>
        </div>

        {/* Bot Status */}
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Bot className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
              <span>وضعیت ربات تلگرام</span>
            </div>
            <StatusIndicatorDot ok={status.botOk} />
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {status.botOk === true
              ? status.botUsername
                ? `@${status.botUsername}`
                : status.botName || 'متصل'
              : status.botOk === false
              ? 'توکن نامعتبر یا قطع'
              : 'بررسی نشده'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
            {status.botOk === true && status.botName
              ? `نام ربات: ${status.botName}`
              : status.botMessage}
          </p>
        </div>

        {/* Channel Status */}
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Radio className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
              <span>وضعیت دسترسی به کانال</span>
            </div>
            <StatusIndicatorDot ok={status.channelOk} />
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {status.channelOk === true
              ? 'ادمین است و آماده دریافت'
              : status.channelOk === false
              ? 'عدم دسترسی'
              : 'بررسی نشده'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
            {status.channelTitle
              ? `کانال: ${status.channelTitle}`
              : status.channelMessage}
          </p>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-500/12 border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Main Settings Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Card 1: Bot & Channel Settings */}
        <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تنظیمات ربات و کانال
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              توکن ربات فقط روی سرور ذخیره می‌شود و در APIهای عمومی سایت نمایش
              داده نمی‌شود.
            </p>
          </div>

          {/* Bot Token */}
          <div className="space-y-1.5">
            <label
              htmlFor="tg-bot-token"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              توکن ربات (Bot Token)
            </label>
            <div className="relative">
              <input
                id="tg-bot-token"
                name="caseline_tg_bot_token"
                type={showToken ? 'text' : 'password'}
                dir="ltr"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="123456789:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                autoComplete="new-password"
                spellCheck={false}
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full h-10 pl-10 pr-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-500 dark:focus:border-[#6366F1] focus:outline-none text-xs sm:text-sm font-mono text-left text-slate-800 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? 'مخفی کردن توکن' : 'نمایش توکن'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 hover:text-slate-700 cursor-pointer"
              >
                {showToken ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Channel ID / Username */}
          <div className="space-y-1.5">
            <label
              htmlFor="tg-channel-id"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              آیدی عددی یا یوزرنیم کانال
            </label>
            <input
              id="tg-channel-id"
              type="text"
              dir="ltr"
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              placeholder="@caseline_shop یا -1001234567890"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-500 dark:focus:border-[#6366F1] focus:outline-none text-xs sm:text-sm font-mono text-left text-slate-800 dark:text-slate-100"
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              ربات باید در این کانال عضو و به‌عنوان ادمین ثبت شده باشد.
            </p>
          </div>

          {/* Auto Receive Toggle */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/80 dark:border-white/[0.08]">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                دریافت خودکار پست‌های کانال
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                پست‌های جدید (تک‌عکس یا آلبوم) را با تحلیل هوشمند کپشن ثبت می‌کند.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => setEnabled((prev) => !prev)}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  enabled ? '-translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Publish Mode */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              وضعیت انتشار پست‌های جدید
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPublishMode('published')}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                  publishMode === 'published'
                    ? 'border-blue-600 dark:border-[#6366F1] bg-blue-50/70 dark:bg-indigo-500/15 text-blue-900 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">انتشار مستقیم روی سایت</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  محصول بلافاصله در فروشگاه نمایش داده می‌شود.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPublishMode('draft')}
                className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                  publishMode === 'draft'
                    ? 'border-blue-600 dark:border-[#6366F1] bg-blue-50/70 dark:bg-indigo-500/15 text-blue-900 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                }`}
              >
                <p className="text-xs font-bold">ذخیره به‌عنوان پیش‌نویس</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  نیاز به بررسی و تایید ادمین پیش از نمایش.
                </p>
              </button>
            </div>
          </div>
        </section>

        {/* Card 2: Proxy & VPN Settings */}
        <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              تنظیمات پروکسی و لینک VPN (مخصوص سرور ایران)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              فقط ترافیک ربات تلگرام و دانلود عکس‌های کانال از این مسیر عبور
              می‌کند و سرعت عادی سایت تغییری نمی‌کند.
            </p>
          </div>

          {/* Direct Connection Toggle */}
          <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200/80 dark:border-white/[0.08]">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                استفاده از اتصال مستقیم (بدون پروکسی)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                مناسب برای تست یا سرورهای خارج از ایران.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={useDirectConnection}
              onClick={() => setUseDirectConnection((prev) => !prev)}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                useDirectConnection ? 'bg-blue-600 dark:bg-[#6366F1]' : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  useDirectConnection ? '-translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Proxy / VPN Link Textarea */}
          <div className="space-y-2">
            <label
              htmlFor="tg-proxy-url"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              لینک اتصال پروکسی یا کانفیگ V2Ray
            </label>
            <textarea
              id="tg-proxy-url"
              dir="ltr"
              rows={3}
              disabled={useDirectConnection}
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              placeholder="socks5://user:pass@1.2.3.4:1080  |  http://...  |  vless://...  |  vmess://...  |  trojan://..."
              className="w-full p-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-500 dark:focus:border-[#6366F1] focus:outline-none text-xs font-mono text-left text-slate-800 dark:text-slate-100 resize-none disabled:opacity-50"
            />
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              پروتکل‌های پشتیبانی‌شده: socks5:// ، socks5h:// ، http:// ، https://
              ، vless:// ، vmess:// ، trojan://
            </p>
          </div>

          {/* Auto-detected Proxy Info */}
          <div
            className={`rounded-xl border p-3.5 space-y-2 text-xs ${
              useDirectConnection
                ? 'bg-blue-50/50 border-blue-200/80 text-blue-900'
                : !proxyUrl.trim()
                ? 'bg-slate-50 dark:bg-[#0B0F19] border-slate-200 dark:border-white/[0.09] text-slate-500 dark:text-slate-400'
                : detectedProxy.valid
                ? 'bg-emerald-50/60 border-emerald-200 dark:border-emerald-500/25 text-emerald-900'
                : 'bg-rose-50/60 border-rose-200 dark:border-rose-500/25 text-rose-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">تشخیص خودکار لینک:</span>
              <span
                className="font-semibold"
                dir={
                  detectedProxy.protocol === 'unknown' ||
                  detectedProxy.protocol === 'direct'
                    ? 'rtl'
                    : 'ltr'
                }
              >
                {detectedProxy.label}
              </span>
            </div>

            {detectedProxy.valid && !useDirectConnection && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-emerald-200/70">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">آدرس سرور: </span>
                  <span className="font-mono font-semibold" dir="ltr">
                    {detectedProxy.host}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">پورت: </span>
                  <span className="font-mono font-semibold tabular-nums" dir="ltr">
                    {detectedProxy.port ?? '-'}
                  </span>
                </div>
              </div>
            )}

            {detectedProxy.error && !useDirectConnection && (
              <p className="text-rose-700 dark:text-rose-300 font-medium">{detectedProxy.error}</p>
            )}

            {detectedProxy.needsXray && !useDirectConnection && (
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-white/[0.07] flex items-center gap-1.5 text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-blue-600 dark:text-indigo-400" />
                <span>
                  {status.xrayInstalled
                    ? 'هسته xray-core روی سرور شناسایی شد و به‌صورت خودکار روی پورت 127.0.0.1:10808 اجرا می‌شود.'
                    : 'برای لینک‌های VLESS/VMess/Trojan لازم است xray-core روی سرور نصب شود.'}
                </span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Card 3: Instant New Order Notifications to Admin Telegram */}
      <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                اعلان آنی سفارش جدید به تلگرام مدیر
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              به محض اینکه مشتری روی سایت سفارشی ثبت کند، خلاصه کامل سفارش (مبلغ،
              آدرس، موبایل و لیست کالاها) فوراً از طریق همین ربات برای شما ارسال
              می‌شود.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={notifyNewOrders}
            onClick={() => setNotifyNewOrders((prev) => !prev)}
            className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
              notifyNewOrders ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                notifyNewOrders ? '-translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
          <div className="space-y-1.5">
            <label
              htmlFor="tg-admin-chat-id"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              آیدی عددی چت یا گروه خصوصی مدیر (Admin Chat ID)
            </label>
            <input
              id="tg-admin-chat-id"
              type="text"
              dir="ltr"
              value={adminChatId}
              onChange={(e) => setAdminChatId(e.target.value)}
              placeholder="123456789 یا -1001234567890"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-500 dark:focus:border-[#6366F1] focus:outline-none text-xs sm:text-sm font-mono text-left text-slate-800 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleSendTestOrderNotify()}
            disabled={isSendingTestOrder || isSaving}
            className="h-10 px-4 rounded-lg border border-blue-200 dark:border-indigo-500/30 bg-blue-50 dark:bg-indigo-500/15 hover:bg-blue-100 dark:hover:bg-indigo-500/25 text-blue-800 dark:text-indigo-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {isSendingTestOrder ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>ارسال پیام تست</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          راهنما: یک بار ربات خود را در تلگرام باز کنید و دکمه{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-300" dir="ltr">
            Start
          </span>{' '}
          را بزنید (یا ربات را به یک گروه خصوصی اضافه کنید). برای گرفتن آیدی عددی
          خودتان می‌توانید به ربات{' '}
          <span className="font-mono font-semibold text-blue-700 dark:text-indigo-300" dir="ltr">
            @userinfobot
          </span>{' '}
          پیام دهید. پس از زدن پیام تست، حتماً روی «ذخیره و راه‌اندازی مجدد ربات»
          کلیک کنید.
        </p>

        {testNotifyFeedback && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
              testNotifyFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-500/12 border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300'
            }`}
          >
            {testNotifyFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{testNotifyFeedback.text}</span>
          </div>
        )}

        {/* Partner Request Alert & Database Backup Controls */}
        <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] space-y-4">
          {/* Partner Request Notification Toggle */}
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Handshake className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  اطلاع‌رسانی درخواست همکاری جدید در تلگرام
                </h4>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                با ثبت هر درخواست همکاری از صفحه حساب کاربری، مشخصات فروشگاه و
                موبایل کاربر به تلگرام مدیر ارسال می‌شود.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={notifyPartnerRequests}
              onClick={() => setNotifyPartnerRequests((prev) => !prev)}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                notifyPartnerRequests ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  notifyPartnerRequests ? '-translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Daily Auto Backup Toggle + Hour Selector + Manual Backup Button */}
          <div className="pt-4 border-t border-slate-100 dark:border-white/[0.06] space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    بکاپ خودکار روزانه دیتابیس به تلگرام
                  </h4>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  هر روز در ساعت انتخاب‌شده (به وقت تهران)، نسخه کامل فایل
                  دیتابیس به‌صورت خودکار به تلگرام مدیر ارسال می‌شود.
                  {lastBackupDate && (
                    <span className="mr-1.5 text-emerald-700 dark:text-emerald-300 font-medium tabular-nums">
                      (آخرین ارسال: {lastBackupDate})
                    </span>
                  )}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={autoBackupEnabled}
                onClick={() => setAutoBackupEnabled((prev) => !prev)}
                className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                  autoBackupEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-white/20'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    autoBackupEnabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1 sm:w-56">
                <label
                  htmlFor="tg-auto-backup-hour"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  ساعت ارسال خودکار (تهران)
                </label>
                <select
                  id="tg-auto-backup-hour"
                  value={autoBackupHour}
                  onChange={(e) => setAutoBackupHour(Number(e.target.value))}
                  disabled={!autoBackupEnabled}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-slate-50 dark:bg-[#0B0F19] focus:bg-white dark:focus:bg-[#0F172A] focus:border-blue-500 dark:focus:border-[#6366F1] focus:outline-none text-xs sm:text-sm text-slate-800 dark:text-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      ساعت {toPersianDigits(String(h).padStart(2, '0'))}:۰۰
                      {h === 3 ? ' (پیشنهادی)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => void handleSendManualBackup()}
                disabled={isSendingBackup || isSaving}
                className="h-10 px-4 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isSendingBackup ? (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-indigo-400" />
                ) : (
                  <Database className="w-4 h-4 text-blue-600 dark:text-indigo-400" />
                )}
                <span>ارسال بکاپ دستی به تلگرام</span>
              </button>
            </div>

            {backupFeedback && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                  backupFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-50 dark:bg-rose-500/12 border-rose-200 dark:border-rose-500/25 text-rose-700 dark:text-rose-300'
                }`}
              >
                {backupFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{backupFeedback.text}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              status.pollingActive ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/20'
            }`}
          />
          <span>
            {status.pollingActive
              ? 'دریافت خودکار در پس‌زمینه فعال است.'
              : 'دریافت خودکار در حال حاضر متوقف است.'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => void handleRunDiagnostics()}
            disabled={isTesting || isSaving}
            className="flex-1 sm:flex-initial h-10 px-4 rounded-lg border border-blue-200 dark:border-indigo-500/30 bg-blue-50 dark:bg-indigo-500/15 hover:bg-blue-100 dark:hover:bg-indigo-500/25 text-blue-800 dark:text-indigo-300 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isTesting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Activity className="w-4 h-4" />
            )}
            <span>تست کامل اتصال</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveAndRestart()}
            disabled={isSaving || isTesting}
            className="flex-1 sm:flex-initial h-10 px-5 rounded-lg bg-blue-600 dark:bg-[#6366F1] hover:bg-blue-700 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>ذخیره و راه‌اندازی مجدد ربات</span>
          </button>
        </div>
      </div>

      {/* Diagnostics Results (3 Separate Steps) */}
      {diagnostics && (
        <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 space-y-3.5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            نتیجه تست کامل اتصال (۳ مرحله)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              {
                title: '۱. سلامت پروکسی / Xray',
                ok: diagnostics.proxy.ok,
                detail: diagnostics.proxy.message,
                extra:
                  diagnostics.proxy.pingMs !== null
                    ? `پینگ: ${toPersianDigits(diagnostics.proxy.pingMs)} ms`
                    : null,
              },
              {
                title: '۲. اعتبار توکن ربات (getMe)',
                ok: diagnostics.bot.ok,
                detail: diagnostics.bot.message,
                extra: diagnostics.bot.username
                  ? `@${diagnostics.bot.username}`
                  : null,
              },
              {
                title: '۳. دسترسی ادمین در کانال',
                ok: diagnostics.channel.ok,
                detail: diagnostics.channel.message,
                extra: diagnostics.channel.title || null,
              },
            ].map((step) => (
              <div
                key={step.title}
                className={`rounded-xl border p-3.5 space-y-1.5 ${
                  step.ok
                    ? 'bg-emerald-50/50 border-emerald-200 dark:border-emerald-500/25'
                    : 'bg-rose-50/50 border-rose-200 dark:border-rose-500/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{step.title}</p>
                  {step.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    step.ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {step.detail}
                </p>
                {step.extra && (
                  <p
                    className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 pt-1"
                    dir="auto"
                  >
                    {step.extra}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Activity Log */}
      <section className="bg-white dark:bg-[#111827] rounded-xl border border-slate-200/90 dark:border-white/[0.08] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              گزارش عملکرد (۱۰ رویداد آخر)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              پست‌های دریافت‌شده، محصولات ثبت‌شده و خطاهای احتمالی با زمان دقیق.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleClearLogs()}
            disabled={isClearingLogs || logs.length === 0}
            className="h-8 px-3 rounded-lg border border-slate-200 dark:border-white/[0.09] bg-white dark:bg-[#111827] hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-200 dark:hover:border-rose-500/35 hover:text-rose-700 text-xs font-medium text-slate-600 dark:text-slate-400 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>پاک کردن لاگ</span>
          </button>
        </div>

        {logs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-white/[0.09] py-8 text-center text-xs text-slate-400 dark:text-slate-500">
            هنوز رویدادی ثبت نشده است.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06] border border-slate-100 dark:border-white/[0.06] rounded-xl overflow-hidden">
            {logs.slice(0, 10).map((entry) => (
              <li
                key={entry.id}
                className="px-4 py-3 flex items-start justify-between gap-3 bg-white dark:bg-[#111827] hover:bg-slate-50/70 dark:hover:bg-white/[0.04]"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      entry.level === 'success'
                        ? 'bg-emerald-500'
                        : entry.level === 'error'
                        ? 'bg-rose-500'
                        : entry.level === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-blue-500'
                    }`}
                  />
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                    {entry.message}
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap tabular-nums shrink-0 mt-0.5">
                  {entry.timestamp}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
