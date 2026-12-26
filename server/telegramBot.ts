import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';
import type {
  CategoryDefinition,
  CategoryId,
  Order,
  ParsedProxyInfo,
  Product,
  ProductBrand,
  ProductColor,
  TelegramActivityLog,
  TelegramBotConfig,
  TelegramDiagnosticsResult,
  TelegramLiveStatus,
  TelegramLogLevel,
  TelegramProxyProtocol,
  UserAccount,
} from '../src/types/store.ts';
import {
  assertSafeDataPath,
  DATA_DIR,
  loadDb,
  mutateDb,
  saveUploadedBuffer,
} from './storeDb.ts';
import {
  detectBrandsFromProductData,
  getVariantStockKey,
} from '../src/utils/productHelpers.ts';

const execFileAsync = promisify(execFile);

const XRAY_LOCAL_HOST = '127.0.0.1';
const XRAY_LOCAL_PORT = 10808;
const XRAY_LOCAL_SOCKS_URL = `socks5h://${XRAY_LOCAL_HOST}:${XRAY_LOCAL_PORT}`;
const XRAY_CONFIG_FILE = path.resolve(DATA_DIR, 'xray-config.json');
const XRAY_CONFIG_TEMP = path.resolve(DATA_DIR, 'xray-config.json.tmp');
const TELEGRAM_API_HOST = 'api.telegram.org';
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const MAX_LOGS = 20;
const ALBUM_FLUSH_DELAY_MS = 2800;

const MISSING_XRAY_MESSAGE =
  'برای لینک‌های VLESS/VMess/Trojan لازم است xray-core روی سرور نصب شود.';

// ==========================================
// Internal Runtime State
// ==========================================

let xrayProcess: ChildProcess | null = null;
let xrayActiveProxyUrl = '';
let cachedXrayBinary: string | null | undefined;
let pollingTimer: NodeJS.Timeout | null = null;
let pollingActive = false;
let pollingGeneration = 0;
let currentAbortController: AbortController | null = null;

interface TelegramPhotoSize {
  file_id: string;
  file_size?: number;
  width: number;
  height: number;
}

interface TelegramChannelPost {
  message_id: number;
  date: number;
  chat: {
    id: number;
    title?: string;
    username?: string;
    type: string;
  };
  caption?: string;
  text?: string;
  photo?: TelegramPhotoSize[];
  media_group_id?: string;
}

interface TelegramUpdate {
  update_id: number;
  channel_post?: TelegramChannelPost;
  edited_channel_post?: TelegramChannelPost;
}

interface PendingAlbum {
  timer: NodeJS.Timeout;
  posts: TelegramChannelPost[];
  configSnapshot: TelegramBotConfig;
}

const pendingAlbums = new Map<string, PendingAlbum>();

const liveStatus: TelegramLiveStatus = {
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
};

// ==========================================
// Helpers & Secret Masking
// ==========================================

function maskSecrets(input: string, config?: Partial<TelegramBotConfig>): string {
  let out = input;
  if (config?.botToken && config.botToken.length > 6) {
    out = out.split(config.botToken).join('***');
  }
  out = out.replace(/bot\d+:[A-Za-z0-9_-]{20,}/g, 'bot***');
  return out;
}

function toEnglishDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

function getCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

async function appendLog(
  level: TelegramLogLevel,
  message: string,
  config?: Partial<TelegramBotConfig>
): Promise<TelegramActivityLog[]> {
  const safeMessage = maskSecrets(String(message || '').trim(), config).slice(0, 320);
  const entry: TelegramActivityLog = {
    id: `tglog-${Date.now()}-${randomBytes(3).toString('hex')}`,
    timestamp: `${getCurrentTimeLabel()} · ${new Date().toLocaleDateString('fa-IR')}`,
    level,
    message: safeMessage,
  };
  return mutateDb((db) => {
    db.telegramLogs = [entry, ...(db.telegramLogs || [])].slice(0, MAX_LOGS);
    return db.telegramLogs;
  });
}

export async function clearTelegramLogs(): Promise<TelegramActivityLog[]> {
  return mutateDb((db) => {
    db.telegramLogs = [];
    return [];
  });
}

export function getLiveStatusSnapshot(): TelegramLiveStatus {
  return {
    ...liveStatus,
    pollingActive,
    xrayRunning: Boolean(xrayProcess && xrayProcess.exitCode === null && !xrayProcess.killed),
  };
}

// ==========================================
// Proxy / V2Ray Link Parser & Xray Config Builder
// ==========================================

interface VmessJsonPayload {
  v?: string | number;
  ps?: string;
  add?: string;
  port?: string | number;
  id?: string;
  aid?: string | number;
  scy?: string;
  net?: string;
  type?: string;
  host?: string;
  path?: string;
  tls?: string;
  sni?: string;
  alpn?: string;
  fp?: string;
}

const PROTOCOL_LABELS: Record<TelegramProxyProtocol, string> = {
  direct: 'اتصال مستقیم (بدون پروکسی)',
  socks5: 'SOCKS5',
  socks5h: 'SOCKS5H (DNS از پروکسی)',
  http: 'HTTP Proxy',
  https: 'HTTPS Proxy',
  vless: 'VLESS (Xray-core)',
  vmess: 'VMess (Xray-core)',
  trojan: 'Trojan (Xray-core)',
  unknown: 'نامعتبر',
};

function decodeBase64Flexible(raw: string): string {
  const cleaned = raw.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padLen = cleaned.length % 4;
  const padded = padLen === 0 ? cleaned : cleaned + '='.repeat(4 - padLen);
  return Buffer.from(padded, 'base64').toString('utf8');
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535;
}

function parseVmessPayload(rawUrl: string): {
  info: ParsedProxyInfo;
  outbound?: Record<string, unknown>;
} {
  try {
    const encoded = rawUrl.trim().slice('vmess://'.length);
    const decoded = decodeBase64Flexible(encoded);
    const data = JSON.parse(decoded) as VmessJsonPayload;
    const host = String(data.add || '').trim();
    const port = Number(data.port);
    const id = String(data.id || '').trim();

    if (!host || !isValidPort(port) || !id) {
      return {
        info: {
          protocol: 'vmess',
          host,
          port: isValidPort(port) ? port : null,
          valid: false,
          label: PROTOCOL_LABELS.vmess,
          needsXray: true,
          error: 'لینک VMess ناقص است (آدرس، پورت یا UUID یافت نشد).',
        },
      };
    }

    const network = String(data.net || 'tcp').toLowerCase();
    const tlsMode = String(data.tls || '').toLowerCase() === 'tls' ? 'tls' : 'none';
    const streamSettings = buildXrayStreamSettings({
      network,
      security: tlsMode,
      sni: data.sni || data.host || host,
      fp: data.fp,
      alpn: data.alpn,
      wsPath: data.path,
      wsHost: data.host,
      grpcServiceName: data.path,
      headerType: data.type,
    });

    return {
      info: {
        protocol: 'vmess',
        host,
        port,
        valid: true,
        label: PROTOCOL_LABELS.vmess,
        needsXray: true,
      },
      outbound: {
        tag: 'proxy',
        protocol: 'vmess',
        settings: {
          address: host,
          port,
          id,
          alterId: Math.max(0, Number(data.aid) || 0),
          security: String(data.scy || 'auto'),
        },
        streamSettings,
      },
    };
  } catch {
    return {
      info: {
        protocol: 'vmess',
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS.vmess,
        needsXray: true,
        error: 'ساختار Base64 یا JSON لینک VMess معتبر نیست.',
      },
    };
  }
}

function buildXrayStreamSettings(params: {
  network: string;
  security: string;
  sni?: string;
  fp?: string;
  alpn?: string;
  pbk?: string;
  sid?: string;
  spx?: string;
  wsPath?: string;
  wsHost?: string;
  grpcServiceName?: string;
  headerType?: string;
  allowInsecure?: boolean;
}): Record<string, unknown> {
  const network =
    params.network === 'ws' ||
    params.network === 'grpc' ||
    params.network === 'tcp' ||
    params.network === 'httpupgrade' ||
    params.network === 'h2' ||
    params.network === 'splithttp' ||
    params.network === 'xhttp'
      ? params.network
      : 'tcp';

  const security =
    params.security === 'tls' || params.security === 'reality'
      ? params.security
      : 'none';

  const stream: Record<string, unknown> = { network, security };

  if (security === 'tls') {
    const tlsSettings: Record<string, unknown> = {};
    if (params.sni) tlsSettings.serverName = params.sni;
    if (params.fp) tlsSettings.fingerprint = params.fp;
    if (params.alpn) {
      tlsSettings.alpn = params.alpn
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
    }
    if (params.allowInsecure) tlsSettings.allowInsecure = true;
    stream.tlsSettings = tlsSettings;
  } else if (security === 'reality') {
    stream.realitySettings = {
      serverName: params.sni || '',
      fingerprint: params.fp || 'chrome',
      publicKey: params.pbk || '',
      shortId: params.sid || '',
      spiderX: params.spx || '/',
    };
  }

  if (network === 'ws') {
    const wsSettings: Record<string, unknown> = {
      path: params.wsPath || '/',
    };
    if (params.wsHost) {
      wsSettings.host = params.wsHost;
    }
    stream.wsSettings = wsSettings;
  } else if (network === 'grpc') {
    stream.grpcSettings = {
      serviceName: params.grpcServiceName || '',
    };
  } else if (network === 'httpupgrade') {
    const huSettings: Record<string, unknown> = {
      path: params.wsPath || '/',
    };
    if (params.wsHost) huSettings.host = params.wsHost;
    stream.httpupgradeSettings = huSettings;
  } else if (network === 'splithttp' || network === 'xhttp') {
    const xSettings: Record<string, unknown> = {
      path: params.wsPath || '/',
    };
    if (params.wsHost) xSettings.host = params.wsHost;
    stream.xhttpSettings = xSettings;
  } else if (network === 'h2') {
    stream.httpSettings = {
      path: params.wsPath || '/',
      ...(params.wsHost ? { host: [params.wsHost] } : {}),
    };
  } else if (network === 'tcp' && params.headerType === 'http') {
    stream.tcpSettings = {
      header: {
        type: 'http',
        request: {
          version: '1.1',
          method: 'GET',
          path: [params.wsPath || '/'],
          headers: params.wsHost ? { Host: [params.wsHost] } : {},
        },
      },
    };
  }

  return stream;
}

function parseVlessOrTrojan(
  rawUrl: string,
  protocol: 'vless' | 'trojan'
): { info: ParsedProxyInfo; outbound?: Record<string, unknown> } {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.trim();
    const port = Number(parsed.port);
    const credential = decodeURIComponent(parsed.username || '').trim();

    if (!host || !isValidPort(port) || !credential) {
      return {
        info: {
          protocol,
          host,
          port: isValidPort(port) ? port : null,
          valid: false,
          label: PROTOCOL_LABELS[protocol],
          needsXray: true,
          error: `لینک ${protocol.toUpperCase()} ناقص است (آدرس، پورت یا شناسه کاربر معتبر نیست).`,
        },
      };
    }

    const q = parsed.searchParams;
    const network = (q.get('type') || 'tcp').toLowerCase();
    const security = (
      q.get('security') || (protocol === 'trojan' ? 'tls' : 'none')
    ).toLowerCase();

    const streamSettings = buildXrayStreamSettings({
      network,
      security,
      sni: q.get('sni') || q.get('peer') || host,
      fp: q.get('fp') || undefined,
      alpn: q.get('alpn') || undefined,
      pbk: q.get('pbk') || undefined,
      sid: q.get('sid') || undefined,
      spx: q.get('spx') || undefined,
      wsPath: q.get('path') || '/',
      wsHost: q.get('host') || undefined,
      grpcServiceName: q.get('serviceName') || q.get('path') || '',
      headerType: q.get('headerType') || undefined,
      allowInsecure: q.get('allowInsecure') === '1' || q.get('insecure') === '1',
    });

    const outbound: Record<string, unknown> =
      protocol === 'vless'
        ? {
            tag: 'proxy',
            protocol: 'vless',
            settings: {
              address: host,
              port,
              id: credential,
              encryption: q.get('encryption') || 'none',
              ...(q.get('flow') ? { flow: q.get('flow') } : {}),
            },
            streamSettings,
          }
        : {
            tag: 'proxy',
            protocol: 'trojan',
            settings: {
              address: host,
              port,
              password: credential,
            },
            streamSettings,
          };

    return {
      info: {
        protocol,
        host,
        port,
        valid: true,
        label: PROTOCOL_LABELS[protocol],
        needsXray: true,
      },
      outbound,
    };
  } catch {
    return {
      info: {
        protocol,
        host: '',
        port: null,
        valid: false,
        label: PROTOCOL_LABELS[protocol],
        needsXray: true,
        error: `ساختار لینک ${protocol.toUpperCase()} معتبر نیست.`,
      },
    };
  }
}

export function parseProxyUrlDetailed(
  rawUrl: string,
  useDirectConnection = false
): { info: ParsedProxyInfo; xrayOutbound?: Record<string, unknown> } {
  if (useDirectConnection) {
    return {
      info: {
        protocol: 'direct',
        host: 'api.telegram.org',
        port: 443,
        valid: true,
        label: PROTOCOL_LABELS.direct,
        needsXray: false,
      },
    };
  }

  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      info: {
        protocol: 'unknown',
        host: '',
        port: null,
        valid: false,
        label: 'لینک پروکسی وارد نشده',
        needsXray: false,
        error: 'لینک پروکسی یا VPN را وارد کنید یا حالت اتصال مستقیم را فعال نمایید.',
      },
    };
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith('vmess://')) {
    const r = parseVmessPayload(trimmed);
    return { info: r.info, xrayOutbound: r.outbound };
  }
  if (lower.startsWith('vless://')) {
    const r = parseVlessOrTrojan(trimmed, 'vless');
    return { info: r.info, xrayOutbound: r.outbound };
  }
  if (lower.startsWith('trojan://')) {
    const r = parseVlessOrTrojan(trimmed, 'trojan');
    return { info: r.info, xrayOutbound: r.outbound };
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
      const port = parsed.port
        ? Number(parsed.port)
        : scheme === 'https'
        ? 443
        : scheme === 'http'
        ? 80
        : NaN;
      const host = parsed.hostname.trim();

      if (!host || !isValidPort(port)) {
        return {
          info: {
            protocol: scheme,
            host,
            port: isValidPort(port) ? port : null,
            valid: false,
            label: PROTOCOL_LABELS[scheme],
            needsXray: false,
            error: 'آدرس سرور یا پورت پروکسی معتبر نیست.',
          },
        };
      }

      return {
        info: {
          protocol: scheme,
          host,
          port,
          valid: true,
          label: PROTOCOL_LABELS[scheme],
          needsXray: false,
        },
      };
    } catch {
      return {
        info: {
          protocol: 'unknown',
          host: '',
          port: null,
          valid: false,
          label: PROTOCOL_LABELS.unknown,
          needsXray: false,
          error: 'فرمت لینک پروکسی معتبر نیست.',
        },
      };
    }
  }

  return {
    info: {
      protocol: 'unknown',
      host: '',
      port: null,
      valid: false,
      label: PROTOCOL_LABELS.unknown,
      needsXray: false,
      error:
        'پروتکل پشتیبانی نمی‌شود. از socks5://، socks5h://، http://، https://، vless://، vmess:// یا trojan:// استفاده کنید.',
    },
  };
}

export function parseProxyUrl(
  rawUrl: string,
  useDirectConnection = false
): ParsedProxyInfo {
  return parseProxyUrlDetailed(rawUrl, useDirectConnection).info;
}

// ==========================================
// Xray-core Binary Detection & Process Lifecycle
// ==========================================

async function findXrayBinary(): Promise<string | null> {
  if (cachedXrayBinary !== undefined) {
    if (cachedXrayBinary === null) return null;
    try {
      await fs.access(cachedXrayBinary);
      return cachedXrayBinary;
    } catch {
      cachedXrayBinary = undefined;
    }
  }

  const knownPaths = [
    '/usr/local/bin/xray',
    '/usr/bin/xray',
    '/opt/xray/xray',
  ];
  for (const candidate of knownPaths) {
    try {
      await fs.access(candidate);
      cachedXrayBinary = candidate;
      liveStatus.xrayInstalled = true;
      return candidate;
    } catch {
      // continue
    }
  }

  try {
    const { stdout } = await execFileAsync('which', ['xray'], { timeout: 2500 });
    const found = stdout.trim().split('\n')[0]?.trim();
    if (found) {
      await fs.access(found);
      cachedXrayBinary = found;
      liveStatus.xrayInstalled = true;
      return found;
    }
  } catch {
    // not installed
  }

  cachedXrayBinary = null;
  liveStatus.xrayInstalled = false;
  return null;
}

function waitForTcpPort(host: string, port: number, timeoutMs = 3500): Promise<boolean> {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const attempt = () => {
      const socket = new net.Socket();
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        if (ok) {
          resolve(true);
        } else if (Date.now() - startedAt >= timeoutMs) {
          resolve(false);
        } else {
          setTimeout(attempt, 200);
        }
      };
      socket.setTimeout(600);
      socket.once('connect', () => done(true));
      socket.once('timeout', () => done(false));
      socket.once('error', () => done(false));
      socket.connect(port, host);
    };
    attempt();
  });
}

export async function stopXrayProcess(): Promise<void> {
  const proc = xrayProcess;
  xrayProcess = null;
  xrayActiveProxyUrl = '';
  liveStatus.xrayRunning = false;
  if (!proc || proc.exitCode !== null || proc.killed) return;

  await new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 2000);
    proc.once('exit', () => {
      clearTimeout(timeout);
      resolve();
    });
    try {
      proc.kill('SIGTERM');
    } catch {
      clearTimeout(timeout);
      resolve();
    }
  });
}

async function ensureXrayForConfig(
  proxyUrl: string,
  outbound: Record<string, unknown>
): Promise<{ ok: boolean; error?: string; xrayInstalled: boolean }> {
  const binary = await findXrayBinary();
  if (!binary) {
    await stopXrayProcess();
    return {
      ok: false,
      xrayInstalled: false,
      error: MISSING_XRAY_MESSAGE,
    };
  }

  // If already running with the exact same URL and port responds, reuse it
  if (
    xrayProcess &&
    xrayProcess.exitCode === null &&
    !xrayProcess.killed &&
    xrayActiveProxyUrl === proxyUrl
  ) {
    const alive = await waitForTcpPort(XRAY_LOCAL_HOST, XRAY_LOCAL_PORT, 900);
    if (alive) {
      liveStatus.xrayRunning = true;
      return { ok: true, xrayInstalled: true };
    }
  }

  await stopXrayProcess();

  const xrayConfig = {
    log: {
      loglevel: 'warning',
    },
    inbounds: [
      {
        tag: 'caseline-socks-in',
        listen: XRAY_LOCAL_HOST,
        port: XRAY_LOCAL_PORT,
        protocol: 'socks',
        settings: {
          auth: 'noauth',
          udp: true,
        },
      },
    ],
    outbounds: [
      outbound,
      {
        tag: 'direct',
        protocol: 'freedom',
      },
    ],
  };

  assertSafeDataPath(XRAY_CONFIG_FILE);
  assertSafeDataPath(XRAY_CONFIG_TEMP);
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(XRAY_CONFIG_TEMP, JSON.stringify(xrayConfig, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(XRAY_CONFIG_TEMP, XRAY_CONFIG_FILE);

  let spawnOutput = '';
  const child = spawn(binary, ['run', '-config', XRAY_CONFIG_FILE], {
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  xrayProcess = child;
  xrayActiveProxyUrl = proxyUrl;

  const collectOutput = (chunk: Buffer) => {
    if (spawnOutput.length < 1500) {
      spawnOutput += chunk.toString('utf8');
    }
  };
  child.stdout?.on('data', collectOutput);
  child.stderr?.on('data', collectOutput);

  child.once('exit', () => {
    if (xrayProcess === child) {
      xrayProcess = null;
      xrayActiveProxyUrl = '';
      liveStatus.xrayRunning = false;
    }
  });

  const ready = await waitForTcpPort(XRAY_LOCAL_HOST, XRAY_LOCAL_PORT, 3500);
  if (!ready) {
    await stopXrayProcess();
    const lines = spawnOutput
      .trim()
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const errLine =
      lines.find((l) => l.toLowerCase().includes('failed to start')) ||
      lines.slice(-1)[0];
    return {
      ok: false,
      xrayInstalled: true,
      error: errLine
        ? `اجرای xray-core ناموفق بود: ${maskSecrets(errLine).slice(0, 220)}`
        : 'سرویس xray-core روی پورت محلی 10808 بالا نیامد. تنظیمات لینک VPN را بررسی کنید.',
    };
  }

  liveStatus.xrayRunning = true;
  return { ok: true, xrayInstalled: true };
}

// ==========================================
// Isolated HTTPS Agent (Strictly for Telegram Only)
// ==========================================

async function prepareAgent(
  config: TelegramBotConfig,
  ensureXray = true
): Promise<{
  agent?: https.Agent;
  parsed: ParsedProxyInfo;
  xrayInstalled: boolean;
  error?: string;
}> {
  const xrayInstalled = Boolean(await findXrayBinary());
  if (config.useDirectConnection) {
    return {
      agent: undefined,
      parsed: parseProxyUrl('', true),
      xrayInstalled,
    };
  }

  const { info, xrayOutbound } = parseProxyUrlDetailed(config.proxyUrl, false);
  if (!info.valid) {
    return {
      parsed: info,
      xrayInstalled,
      error: info.error || 'لینک پروکسی معتبر نیست.',
    };
  }

  if (info.needsXray) {
    if (!xrayOutbound) {
      return {
        parsed: info,
        xrayInstalled,
        error: info.error || 'تبدیل لینک V2Ray به تنظیمات Xray ناموفق بود.',
      };
    }
    if (ensureXray) {
      const xrayRes = await ensureXrayForConfig(config.proxyUrl, xrayOutbound);
      if (!xrayRes.ok) {
        return {
          parsed: info,
          xrayInstalled: xrayRes.xrayInstalled,
          error: xrayRes.error,
        };
      }
    }
    return {
      agent: new SocksProxyAgent(XRAY_LOCAL_SOCKS_URL),
      parsed: info,
      xrayInstalled: true,
    };
  }

  if (info.protocol === 'socks5' || info.protocol === 'socks5h') {
    return {
      agent: new SocksProxyAgent(config.proxyUrl.trim()),
      parsed: info,
      xrayInstalled,
    };
  }

  if (info.protocol === 'http' || info.protocol === 'https') {
    return {
      agent: new HttpsProxyAgent(config.proxyUrl.trim()),
      parsed: info,
      xrayInstalled,
    };
  }

  return {
    parsed: info,
    xrayInstalled,
    error: 'پروتکل پروکسی پشتیبانی نمی‌شود.',
  };
}

function translateNetworkError(err: unknown, usingProxy: boolean): string {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code = (err as NodeJS.ErrnoException)?.code || '';
  if (code === 'ABORT_ERR' || msg.includes('aborted')) {
    return 'درخواست لغو شد.';
  }
  if (code === 'ETIMEDOUT' || msg.toLowerCase().includes('timeout')) {
    return usingProxy
      ? 'زمان اتصال از طریق پروکسی به پایان رسید (احتمالاً سرور پروکسی قطع یا کند است).'
      : 'زمان اتصال به سرور تلگرام به پایان رسید (احتمالاً دسترسی مستقیم از ایران مسدود است).';
  }
  if (code === 'ECONNREFUSED') {
    return usingProxy
      ? 'سرور پروکسی اتصال را رد کرد (آدرس یا پورت را بررسی کنید).'
      : 'اتصال به سرور تلگرام رد شد.';
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return 'آدرس سرور پروکسی یا تلگرام پیدا نشد (مشکل DNS).';
  }
  if (msg.includes('Proxy connection ended') || msg.includes('Socks')) {
    return 'پروکسی پاسخ صحیح نداد یا نام کاربری/رمز آن اشتباه است.';
  }
  return usingProxy
    ? `خطا در اتصال از طریق پروکسی: ${maskSecrets(msg).slice(0, 140)}`
    : `خطا در اتصال به تلگرام: ${maskSecrets(msg).slice(0, 140)}`;
}

function httpsJsonRequest<T>(
  requestPath: string,
  options: {
    method?: 'GET' | 'POST';
    body?: Record<string, unknown>;
    agent?: https.Agent;
    timeoutMs?: number;
    signal?: AbortSignal;
  }
): Promise<{ statusCode: number; data: T; latencyMs: number }> {
  const startedAt = Date.now();
  const payload = options.body ? JSON.stringify(options.body) : undefined;
  const timeoutMs = options.timeoutMs ?? 12000;

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: TELEGRAM_API_HOST,
        port: 443,
        path: requestPath,
        method: options.method || (payload ? 'POST' : 'GET'),
        agent: options.agent,
        timeout: timeoutMs,
        headers: payload
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : undefined,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const latencyMs = Date.now() - startedAt;
          const raw = Buffer.concat(chunks).toString('utf8');
          try {
            const parsed = JSON.parse(raw) as T;
            resolve({ statusCode: res.statusCode || 0, data: parsed, latencyMs });
          } catch {
            reject(new Error(`پاسخ نامعتبر از api.telegram.org (کد ${res.statusCode || 0})`));
          }
        });
      }
    );

    const onAbort = () => {
      req.destroy(Object.assign(new Error('Request aborted'), { code: 'ABORT_ERR' }));
    };
    if (options.signal) {
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('timeout', () => {
      req.destroy(Object.assign(new Error('Connection timeout'), { code: 'ETIMEDOUT' }));
    });

    req.on('error', (err) => {
      if (options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
      reject(err);
    });

    req.on('close', () => {
      if (options.signal) {
        options.signal.removeEventListener('abort', onAbort);
      }
    });

    if (payload) req.write(payload);
    req.end();
  });
}

function httpsDownloadBuffer(
  requestPath: string,
  agent?: https.Agent,
  timeoutMs = 20000
): Promise<{ buffer: Buffer; contentType: string }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: TELEGRAM_API_HOST,
        port: 443,
        path: requestPath,
        method: 'GET',
        agent,
        timeout: timeoutMs,
      },
      (res) => {
        if ((res.statusCode || 0) < 200 || (res.statusCode || 0) >= 300) {
          res.resume();
          reject(new Error(`دانلود فایل از تلگرام ناموفق بود (کد ${res.statusCode})`));
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_DOWNLOAD_BYTES) {
            req.destroy(new Error('حجم عکس بیشتر از ۵ مگابایت است.'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            buffer: Buffer.concat(chunks),
            contentType: String(res.headers['content-type'] || ''),
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(Object.assign(new Error('Download timeout'), { code: 'ETIMEDOUT' }));
    });
    req.on('error', reject);
    req.end();
  });
}

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
}

async function telegramApiCall<T>(
  botToken: string,
  method: string,
  params: Record<string, unknown> | undefined,
  agent: https.Agent | undefined,
  timeoutMs = 15000,
  signal?: AbortSignal
): Promise<{ api: TelegramApiResponse<T>; latencyMs: number }> {
  const safeToken = botToken.trim();
  const safeMethod = method.replace(/[^a-zA-Z0-9_]/g, '');
  const res = await httpsJsonRequest<TelegramApiResponse<T>>(
    `/bot${encodeURIComponent(safeToken)}/${safeMethod}`,
    {
      method: params ? 'POST' : 'GET',
      body: params,
      agent,
      timeoutMs,
      signal,
    }
  );
  return { api: res.data, latencyMs: res.latencyMs };
}

function normalizeChannelIdentifier(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^-?\d+$/.test(trimmed)) return trimmed;
  const cleaned = trimmed
    .replace(/^https?:\/\/t\.me\//i, '')
    .replace(/^t\.me\//i, '')
    .split(/[/?#]/)[0]
    .trim();
  if (!cleaned) return '';
  return cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
}

function doesPostMatchChannel(
  post: TelegramChannelPost,
  configuredChannel: string
): boolean {
  const norm = normalizeChannelIdentifier(configuredChannel);
  if (!norm) return true;
  if (/^-?\d+$/.test(norm)) {
    return String(post.chat.id) === norm;
  }
  const targetUser = norm.slice(1).toLowerCase();
  return Boolean(post.chat.username && post.chat.username.toLowerCase() === targetUser);
}

// ==========================================
// Smart Persian Caption Parser
// ==========================================

function normalizePersianText(input: string): string {
  return toEnglishDigits(String(input || ''))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip harakat/diacritics e.g. بُرگندی -> برگندی
    .replace(/\u200c/g, '‌');
}

const COLOR_DICTIONARY: Array<{ keywords: string[]; color: ProductColor }> = [
  { keywords: ['خاکستری دارک', 'دارک گری', 'dark gray', 'dark grey'], color: { name: 'خاکستری دارک', hex: '#4B5563' } },
  { keywords: ['تیتانیوم صحرایی', 'صحرایی', 'desert titanium'], color: { name: 'تیتانیوم صحرایی', hex: '#C2A88D' } },
  { keywords: ['تیتانیوم طبیعی', 'natural titanium', 'تیتانیوم'], color: { name: 'تیتانیوم', hex: '#94A3B8' } },
  { keywords: ['آبی کاربنی', 'کاربنی', 'cobalt'], color: { name: 'آبی کاربنی', hex: '#1E3A8A' } },
  { keywords: ['آبی آسمانی', 'sky blue'], color: { name: 'آبی آسمانی', hex: '#38BDF8' } },
  { keywords: ['آبی یخی', 'یخی', 'ice blue'], color: { name: 'آبی یخی', hex: '#93C5FD' } },
  { keywords: ['سرمه‌ای', 'سرمه ای', 'سرمه', 'navy'], color: { name: 'سرمه‌ای', hex: '#1E293B' } },
  { keywords: ['آبی تیره', 'dark blue'], color: { name: 'آبی تیره', hex: '#1D4ED8' } },
  { keywords: ['آبی', 'ابی', 'blue'], color: { name: 'آبی', hex: '#2563EB' } },
  { keywords: ['زغالی', 'نوک مدادی', 'charcoal', 'graphite'], color: { name: 'زغالی', hex: '#374151' } },
  { keywords: ['مشکی', 'سیاه', 'black'], color: { name: 'مشکی', hex: '#111827' } },
  { keywords: ['سفید', 'white'], color: { name: 'سفید', hex: '#F8FAFC' } },
  { keywords: ['شفاف', 'بیرنگ', 'بی رنگ', 'بی‌رنگ', 'کلیر', 'clear'], color: { name: 'شفاف', hex: '#E2E8F0' } },
  { keywords: ['چری', 'آلبالویی', 'الباتویی', 'آلبالو', 'برگندی', 'گیلاسی', 'مارون', 'burgundy', 'maroon', 'wine', 'cherry'], color: { name: 'چری', hex: '#7F1D1D' } },
  { keywords: ['زرشکی'], color: { name: 'زرشکی', hex: '#9F1239' } },
  { keywords: ['قرمز', 'red'], color: { name: 'قرمز', hex: '#DC2626' } },
  { keywords: ['سبز یشمی', 'یشمی', 'emerald', 'teal'], color: { name: 'سبز یشمی', hex: '#0F766E' } },
  { keywords: ['سبز زیتونی', 'زیتونی', 'olive'], color: { name: 'زیتونی', hex: '#4D7C0F' } },
  { keywords: ['سبز سدری', 'نعنایی', 'mint', 'sage'], color: { name: 'سبز سدری', hex: '#6EE7B7' } },
  { keywords: ['سبز', 'green'], color: { name: 'سبز', hex: '#16A34A' } },
  { keywords: ['زرد', 'لیمویی', 'yellow', 'lemon'], color: { name: 'زرد', hex: '#EAB308' } },
  { keywords: ['نارنجی', 'orange'], color: { name: 'نارنجی', hex: '#EA580C' } },
  { keywords: ['هلویی', 'مرجانی', 'peach', 'coral'], color: { name: 'هلویی', hex: '#FB7185' } },
  { keywords: ['صورتی', 'pink-pink', 'pink'], color: { name: 'صورتی', hex: '#EC4899' } },
  { keywords: ['یاسی', 'اسطوخودوس', 'lavender', 'lilac'], color: { name: 'یاسی', hex: '#C084FC' } },
  { keywords: ['بنفش', 'purple', 'violet'], color: { name: 'بنفش', hex: '#7C3AED' } },
  { keywords: ['طوسی', 'خاکستری', 'دودی', 'موشی', 'gray', 'grey'], color: { name: 'خاکستری', hex: '#64748B' } },
  { keywords: ['نقره‌ای', 'نقره ای', 'silver'], color: { name: 'نقره‌ای', hex: '#CBD5E1' } },
  { keywords: ['طلایی', 'گلد', 'gold'], color: { name: 'طلایی', hex: '#D97706' } },
  { keywords: ['کرم', 'بژ', 'نود', 'cream', 'beige', 'nude', 'sand'], color: { name: 'کرم', hex: '#E7D8C9' } },
  { keywords: ['نسکافه‌ای', 'نسکافه ای', 'موکا', 'شتری', 'خاکی', 'khaki', 'mocha', 'camel'], color: { name: 'نسکافه‌ای', hex: '#A67C52' } },
  { keywords: ['قهوه‌ای', 'قهوه ای', 'brown'], color: { name: 'قهوه‌ای', hex: '#78350F' } },
];

const CATEGORY_MAP: Array<{
  key: 'lens' | 'glass' | 'earbuds' | 'charger' | 'storage' | 'accessory' | 'case';
  id: Exclude<CategoryId, 'all'>;
  label: string;
  labelHints: string[];
  keywords: string[];
}> = [
  {
    key: 'lens',
    id: 'glass',
    label: 'محافظ لنز',
    labelHints: ['لنز'],
    keywords: [
      'محافظ لنز',
      'گلس لنز',
      'لنز دوربین',
      'حلقه لنز',
      'lens protector',
      'camera lens',
      'lens',
    ],
  },
  {
    key: 'glass',
    id: 'glass',
    label: 'گلس و محافظ صفحه',
    labelHints: ['گلس', 'محافظ'],
    keywords: [
      'گلس',
      'محافظ صفحه',
      'پرایوسی',
      'سرامیکی',
      'glass',
      'tempered',
    ],
  },
  {
    key: 'earbuds',
    id: 'earbuds',
    label: 'ایرپاد و هندزفری',
    labelHints: ['ایرپاد', 'هندزفری', 'صدا'],
    keywords: [
      'کاور ایرپاد',
      'کیس ایرپاد',
      'قاب ایرپاد',
      'ایرپاد',
      'airpod',
      'airpods',
      'هندزفری',
      'هدفون',
      'هدست',
      'بادز',
      'اسپیکر',
      'earbuds',
      'buds',
    ],
  },
  {
    key: 'charger',
    id: 'charger',
    label: 'کابل و شارژر',
    labelHints: ['کابل', 'شارژر'],
    keywords: [
      'محافظ کابل',
      'شارژر',
      'کابل',
      'آداپتور',
      'ادا‌پتور',
      'کلگی',
      'پاوربانک',
      'فست شارژ',
      'تایپ سی',
      'لایتنینگ',
      'مبدل',
      'تبدیل',
      'charger',
      'cable',
      'powerbank',
      'type-c',
      'usb-c',
      'lightning',
    ],
  },
  {
    key: 'storage',
    id: 'storage',
    label: 'فلش و مموری',
    labelHints: ['فلش', 'مموری', 'حافظه'],
    keywords: [
      'فلش',
      'مموری',
      'کارت حافظه',
      'رم ریدر',
      'هارد',
      'otg',
      'ssd',
      'microsd',
      'sd card',
      'flash',
    ],
  },
  {
    key: 'accessory',
    id: 'accessory',
    label: 'آویز و اکسسوری',
    labelHints: ['آویز', 'اویز', 'اکسسوری', 'جانبی', 'سایر'],
    keywords: [
      'آویز',
      'اویز',
      'پاپ سوکت',
      'پاپ‌سوکت',
      'popsocket',
      'جاکلیدی',
      'جاسوئیچی',
      'استند',
      'هولدر',
      'لانیارد',
      'lanyard',
    ],
  },
  {
    key: 'case',
    id: 'case',
    label: 'قاب گوشی',
    labelHints: ['قاب'],
    keywords: [
      'قاب',
      'کیس',
      'کاور',
      'گارد',
      'سیلیکونی',
      'مگ‌سیف',
      'مگ سیف',
      'مگنتی',
      'بامپر',
      'case',
      'cover',
      'magsafe',
    ],
  },
];

function parseNumericPriceToken(
  rawNum: string,
  unit: string,
  allowShorthandThousand = false
): number | null {
  const normalizedRaw = toEnglishDigits(rawNum).trim().replace(/\s+/g, '');
  if (!normalizedRaw) return null;

  // Handle Iranian dot/comma thousand separators like 798.000 or 1,250,000
  const isGroupedThousands = /^\d{1,3}(?:[.,،_]\d{3})+$/.test(normalizedRaw);
  const cleaned = isGroupedThousands
    ? normalizedRaw.replace(/[.,،_]/g, '')
    : normalizedRaw.replace(/[,،_]/g, '').replace(/\//g, '.');

  const num = Number.parseFloat(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;

  const u = unit.toLowerCase();
  if (u.includes('میلیون') || u.includes('ملیون')) {
    return Math.round(num * 1_000_000);
  }
  if (u.includes('هزار') || u === 'k') {
    return Math.round(num * 1000);
  }
  // Shorthand Iranian shop channel pricing (e.g. "قیمت : 798" => 798,000 Toman, "1250" => 1,250,000)
  if (
    allowShorthandThousand &&
    !isGroupedThousands &&
    num > 0 &&
    num < 10000
  ) {
    return Math.round(num * 1000);
  }
  return Math.round(num);
}

function extractPrices(normalizedText: string): {
  price: number | null;
  originalPrice?: number;
} {
  let originalPrice: number | undefined;
  let price: number | null = null;

  // Look for explicit "قیمت قبل / قیمت اصلی"
  const oldMatch =
    /(?:قیمت\s*(?:قبل|قبلی|اصلی)|قبل\s*از\s*تخفیف)\s*[:：\-]?\s*([0-9][0-9.,،\s/]*)\s*(میلیون|ملیون|هزار|k)?\s*(?:تومان|تومن|ت|t)?/i.exec(
      normalizedText
    );
  if (oldMatch) {
    const val = parseNumericPriceToken(oldMatch[1], oldMatch[2] || '', true);
    if (val && val >= 1000) originalPrice = val;
  }

  // Look for explicit "قیمت" label (supports "قیمت : 798", "قیمت: 798,000", "قیمت 798 هزار", etc.)
  const priceLineRegex =
    /(?:قیمت(?:\s*(?:فعلی|فروش|ویژه|با\s*تخفیف|همکار|تک))?|price)\s*[:：\-]?\s*([0-9][0-9.,،\s/]*)\s*(میلیون|ملیون|هزار|k)?\s*(?:تومان|تومن|ت|t)?/gi;
  for (const m of normalizedText.matchAll(priceLineRegex)) {
    const startIdx = m.index ?? 0;
    const prefix = normalizedText.slice(Math.max(0, startIdx - 12), startIdx);
    if (/قبل|اصلی/.test(prefix)) continue;
    const val = parseNumericPriceToken(m[1], m[2] || '', true);
    if (val && val >= 1000) {
      price = val;
      break;
    }
  }

  // Fallback: any number followed by تومان / تومن / هزار / میلیون
  if (!price) {
    const fallbackMatch =
      /([0-9][0-9.,،/]*)\s*(میلیون|ملیون|هزار|k)?\s*(?:تومان|تومن)/i.exec(
        normalizedText
      );
    if (fallbackMatch) {
      const val = parseNumericPriceToken(
        fallbackMatch[1],
        fallbackMatch[2] || '',
        true
      );
      if (val && val >= 1000) {
        price = val;
      }
    }
  }

  // Fallback: last line ends with "798 : قیمت" or standalone "798" / "798T"
  if (!price) {
    const lines = normalizedText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const lastLine = lines[lines.length - 1] || '';
    const reverseMatch = /^([0-9][0-9.,،/]*)\s*(میلیون|ملیون|هزار|k)?\s*(?:تومان|تومن|ت|t)?\s*[:：\-]?\s*(?:قیمت|price)?$/i.exec(
      lastLine
    );
    if (reverseMatch) {
      const val = parseNumericPriceToken(
        reverseMatch[1],
        reverseMatch[2] || '',
        true
      );
      if (val && val >= 1000) {
        price = val;
      }
    }
  }

  if (originalPrice && price && originalPrice <= price) {
    originalPrice = undefined;
  }

  return { price, originalPrice };
}

function formatIphoneSuffix(rawSuffix: string): string {
  const s = (rawSuffix || '').trim().toLowerCase();
  if (/max|مکس/.test(s)) return ' Pro Max';
  if (/pro|پرو/.test(s)) return ' Pro';
  if (/plus|پلاس/.test(s)) return ' Plus';
  if (/mini|مینی/.test(s)) return ' Mini';
  if (/air|ایر/.test(s)) return ' Air';
  return '';
}

function extractCompatibleModels(normalizedText: string): string[] {
  const models = new Set<string>();
  const lower = normalizedText.toLowerCase();

  // iPhone models including slash pairs like "iPhone 18Promax/17Promax" or "iPhone 13/14"
  const iphonePairRegex =
    /(?:آیفون|ايفون|iphone)\s*(1[1-8]|se)\s*(pro\s*max|پرو\s*مکس|پرومکس|pro|پرو|plus|پلاس|mini|مینی|air|ایر)?(?:\s*\/\s*(?:آیفون|ايفون|iphone)?\s*(1[1-8]|se)\s*(pro\s*max|پرو\s*مکس|پرومکس|pro|پرو|plus|پلاس|mini|مینی|air|ایر)?)?/gi;
  for (const m of normalizedText.matchAll(iphonePairRegex)) {
    const num1 = m[1].toUpperCase();
    const suf1 = formatIphoneSuffix(m[2] || '');
    models.add(`آیفون ${num1}${suf1}`);
    if (m[3]) {
      const num2 = m[3].toUpperCase();
      const suf2 = formatIphoneSuffix(m[4] || '');
      models.add(`آیفون ${num2}${suf2}`);
    }
  }

  // Samsung S / A / Note / Z series
  const samsungSRegex = /(?:سامسونگ\s*)?\b(s2[1-6])\s*(ultra|اولترا|plus|پلاس|fe|edge)?\b/gi;
  for (const m of normalizedText.matchAll(samsungSRegex)) {
    const series = m[1].toUpperCase();
    const rawSuffix = (m[2] || '').toLowerCase();
    let suffix = '';
    if (/ultra|اولترا/.test(rawSuffix)) suffix = ' Ultra';
    else if (/plus|پلاس/.test(rawSuffix)) suffix = ' Plus';
    else if (/fe/.test(rawSuffix)) suffix = ' FE';
    else if (/edge/.test(rawSuffix)) suffix = ' Edge';
    models.add(`سامسونگ ${series}${suffix}`);
  }

  const samsungARegex = /(?:سامسونگ\s*)?\b(a(?:0[5-6]|1[4-7]|2[4-6]|3[4-6]|5[4-6]))\b/gi;
  for (const m of normalizedText.matchAll(samsungARegex)) {
    models.add(`سامسونگ ${m[1].toUpperCase()}`);
  }

  // Xiaomi / Redmi / Poco
  const redmiRegex = /(?:ردمی\s*نوت|redmi\s*note)\s*(1[1-5])\s*(pro\s*\+|pro\s*plus|pro|پرو)?/gi;
  for (const m of normalizedText.matchAll(redmiRegex)) {
    const rawSuffix = (m[2] || '').toLowerCase();
    const suffix = /\+|plus/.test(rawSuffix)
      ? ' Pro+'
      : /pro|پرو/.test(rawSuffix)
      ? ' Pro'
      : '';
    models.add(`شیائومی Note ${m[1]}${suffix}`);
  }

  const pocoRegex = /(?:پوکو|poco)\s*([xfm][4-8])\s*(pro|پرو)?/gi;
  for (const m of normalizedText.matchAll(pocoRegex)) {
    const suffix = m[2] ? ' Pro' : '';
    models.add(`پوکو ${m[1].toUpperCase()}${suffix}`);
  }

  if (models.size === 0) {
    if (lower.includes('آیفون') || lower.includes('iphone')) models.add('آیفون');
    if (lower.includes('سامسونگ') || lower.includes('samsung')) models.add('سامسونگ');
    if (lower.includes('شیائومی') || lower.includes('xiaomi')) models.add('شیائومی');
  }

  return models.size > 0 ? Array.from(models).slice(0, 24) : [];
}

function extractColors(normalizedText: string): ProductColor[] {
  const found: ProductColor[] = [];
  const usedNames = new Set<string>();

  // Priority 1: Explicit line starting with "رنگ :" or "رنگ‌بندی :"
  const lines = normalizedText.split(/\r?\n/);
  for (const rawLine of lines) {
    const cleanLine = stripDecorativeEmojis(rawLine).trim();
    const m = /^(?:رنگ(?:\s*بندی|‌?بندی)?|colors?)\s*[:：\-]\s*(.+)$/i.exec(
      cleanLine
    );
    if (!m) continue;

    const rawTokens = m[1]
      .replace(/[؛;.]/g, ' ')
      .split(/[\s,،/|+]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2 && !/^(و|تا|رنگ|موجود|ندارد|فقط)$/.test(t));

    // Match longest multi-word dictionary phrases first from the raw chunk
    let working = m[1].toLowerCase();
    for (const entry of COLOR_DICTIONARY) {
      if (usedNames.has(entry.color.name)) continue;
      const hasMulti = entry.keywords.some((kw) => kw.includes(' '));
      if (!hasMulti) continue;
      const hit = entry.keywords.find((kw) => working.includes(kw.toLowerCase()));
      if (hit) {
        usedNames.add(entry.color.name);
        found.push(entry.color);
        working = working.split(hit.toLowerCase()).join(' ');
      }
    }

    for (const token of rawTokens) {
      const lowerToken = token.toLowerCase();
      // Skip tokens already consumed by multi-word phrases
      if (!working.includes(lowerToken)) continue;
      const matched = COLOR_DICTIONARY.find((entry) =>
        entry.keywords.some(
          (kw) =>
            kw.toLowerCase() === lowerToken ||
            (lowerToken.length >= 3 && kw.toLowerCase().includes(lowerToken))
        )
      );
      const colorObj: ProductColor = matched
        ? matched.color
        : { name: token, hex: '#94A3B8' };
      if (!usedNames.has(colorObj.name)) {
        usedNames.add(colorObj.name);
        found.push(colorObj);
      }
      if (found.length >= 12) break;
    }

    if (found.length > 0) return found;
  }

  // Priority 2: Scan full text for dictionary keywords
  let remaining = normalizedText.toLowerCase();
  for (const entry of COLOR_DICTIONARY) {
    if (usedNames.has(entry.color.name)) continue;
    const matchedKw = entry.keywords.find((kw) =>
      remaining.includes(kw.toLowerCase())
    );
    if (matchedKw) {
      usedNames.add(entry.color.name);
      found.push(entry.color);
      for (const kw of entry.keywords) {
        remaining = remaining.split(kw.toLowerCase()).join(' ');
      }
      if (found.length >= 8) break;
    }
  }

  return found;
}

function resolveCategoryFromSite(
  entry: (typeof CATEGORY_MAP)[number],
  existingCategories?: CategoryDefinition[]
): { id: Exclude<CategoryId, 'all'>; label: string } {
  if (Array.isArray(existingCategories) && existingCategories.length > 0) {
    const selectable = existingCategories.filter((c) => c.id !== 'all');
    const byLabel = selectable.find((c) => {
      const lbl = c.label.toLowerCase();
      return entry.labelHints.some((hint) => lbl.includes(hint));
    });
    if (byLabel && byLabel.id !== 'all') {
      return { id: byLabel.id, label: byLabel.label };
    }
    const byId = selectable.find((c) => c.id === entry.id);
    if (byId && byId.id !== 'all') {
      return {
        id: byId.id,
        label: entry.key === 'lens' ? 'محافظ لنز' : byId.label,
      };
    }
  }
  return { id: entry.id, label: entry.label };
}

function hasStandalonePersianWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[\\s،,.\\-/:؛()\\[\\]])${escaped}(?:$|[\\s،,.\\-/:؛()\\[\\]])`, 'i').test(
    text
  );
}

function detectCategoryKeyInText(
  text: string,
  allowCaseFallback: boolean
): (typeof CATEGORY_MAP)[number]['key'] | null {
  const lower = text.toLowerCase();
  const hasExplicitCaseWord =
    /(قاب|کیس|کاور|گارد|سیلیکونی|مگ‌سیف|مگ سیف|بامپر|\bcase\b|\bcover\b|\bmagsafe\b)/i.test(
      lower
    );
  const hasAirpodWord =
    /(ایرپاد|airpod|هندزفری|هدفون|هدست|بادز|earbuds|buds)/i.test(lower);

  // AirPod cases/covers must always classify as earbuds, not phone cases
  if (hasAirpodWord) return 'earbuds';

  // Explicit lens protector (exclude descriptive case phrases like "محافظت از لنز")
  const lensCleaned = lower
    .replace(/محافظت\s*از\s*لنز/g, '')
    .replace(/اطراف\s*لنز/g, '')
    .replace(/دور\s*لنز/g, '')
    .replace(/روی\s*لنز/g, '')
    .replace(/لنز\s*برجسته/g, '');
  const lensEntry = CATEGORY_MAP.find((c) => c.key === 'lens')!;
  if (
    lensEntry.keywords.some((kw) => lensCleaned.includes(kw)) ||
    (!hasExplicitCaseWord && hasStandalonePersianWord(lensCleaned, 'لنز'))
  ) {
    return 'lens';
  }

  // Screen glass & protectors (guard against "قاب مات" / "مگ‌سیف مات")
  const glassEntry = CATEGORY_MAP.find((c) => c.key === 'glass')!;
  if (glassEntry.keywords.some((kw) => lower.includes(kw))) {
    return 'glass';
  }
  if (hasStandalonePersianWord(lower, 'مات') && !hasExplicitCaseWord) {
    return 'glass';
  }

  // Cables, chargers, cable protectors
  const chargerEntry = CATEGORY_MAP.find((c) => c.key === 'charger')!;
  if (chargerEntry.keywords.some((kw) => lower.includes(kw))) {
    return 'charger';
  }

  // Flash drives & memory cards (standalone "رم" so "نرم"/"چرم"/"کرم" never false-match)
  const storageEntry = CATEGORY_MAP.find((c) => c.key === 'storage')!;
  if (
    storageEntry.keywords.some((kw) => lower.includes(kw)) ||
    hasStandalonePersianWord(lower, 'رم')
  ) {
    return 'storage';
  }

  // Accessories (straps, charms, popsockets, stands — standalone "بند" so "رنگبندی" never false-match)
  const accEntry = CATEGORY_MAP.find((c) => c.key === 'accessory')!;
  if (
    accEntry.keywords.some((kw) => lower.includes(kw)) ||
    (!hasExplicitCaseWord && hasStandalonePersianWord(lower, 'بند'))
  ) {
    return 'accessory';
  }

  if (allowCaseFallback && hasExplicitCaseWord) {
    return 'case';
  }

  return null;
}

function extractCategory(
  normalizedText: string,
  title = '',
  existingCategories?: CategoryDefinition[]
): {
  id: Exclude<CategoryId, 'all'>;
  label: string;
} {
  // 1. Prioritize the cleaned title so body noise (e.g. "لنز برجسته", "نرم", "مات") doesn't misclassify cases
  const titleKey = title ? detectCategoryKeyInText(title, true) : null;
  if (titleKey) {
    const entry = CATEGORY_MAP.find((c) => c.key === titleKey)!;
    return resolveCategoryFromSite(entry, existingCategories);
  }

  // 2. Fall back to full caption text (ignoring hashtags & mentions)
  const bodyWithoutTags = normalizedText
    .replace(/#[^\s]+/g, ' ')
    .replace(/@[^\s]+/g, ' ');
  const bodyKey = detectCategoryKeyInText(bodyWithoutTags, true) ?? 'case';
  const entry = CATEGORY_MAP.find((c) => c.key === bodyKey)!;
  return resolveCategoryFromSite(entry, existingCategories);
}

function extractStock(normalizedText: string): number {
  if (/ناموجود|تمام\s*شد|اتمام\s*موجودی/.test(normalizedText)) return 0;
  const stockMatch = /موجودی\s*[:：\-]?\s*([0-9]+)/i.exec(normalizedText);
  if (stockMatch) {
    const val = Number.parseInt(stockMatch[1], 10);
    if (Number.isFinite(val) && val >= 0) return Math.min(val, 9999);
  }
  return 5;
}

interface DualPriceResult {
  price: number | null;
  originalPrice?: number;
  iphonePrice: number | null;
  androidPrice: number | null;
}

function extractDualPrices(normalizedText: string): DualPriceResult {
  const base = extractPrices(normalizedText);
  let iphonePrice: number | null = null;
  let androidPrice: number | null = null;

  const iphoneLabel = '(?:آیفون|ایفون|ايفون|آیفونی|ایفونی|iphone)';
  const androidLabel = '(?:اندرویدی|اندروید|انرویدی|انروید|ارنویدی|ارنوید|سامسونگ|شیائومی|شیایومی|android)';
  const priceWord = '(?:قیمت|price)';
  const numPart = '([0-9][0-9.,،\\s/]*)\\s*(میلیون|ملیون|هزار|k)?\\s*(?:تومان|تومن|ت|t)?';

  // Matches both "آیفون قیمت : 1498" and "قیمت آیفون : 1498"
  const iphonePatterns = [
    new RegExp(`${iphoneLabel}\\s*${priceWord}\\s*[:：\\-]?\\s*${numPart}`, 'i'),
    new RegExp(`${priceWord}\\s*${iphoneLabel}\\s*[:：\\-]?\\s*${numPart}`, 'i'),
    new RegExp(`${iphoneLabel}\\s*[:：\\-]\\s*${numPart}`, 'i'),
  ];
  for (const re of iphonePatterns) {
    const m = re.exec(normalizedText);
    if (m) {
      const val = parseNumericPriceToken(m[1], m[2] || '', true);
      if (val && val >= 1000) {
        iphonePrice = val;
        break;
      }
    }
  }

  // Matches both "اندرویدی قیمت : 980" and "قیمت اندروید : 980"
  const androidPatterns = [
    new RegExp(`${androidLabel}\\s*${priceWord}\\s*[:：\\-]?\\s*${numPart}`, 'i'),
    new RegExp(`${priceWord}\\s*${androidLabel}\\s*[:：\\-]?\\s*${numPart}`, 'i'),
    new RegExp(`${androidLabel}\\s*[:：\\-]\\s*${numPart}`, 'i'),
  ];
  for (const re of androidPatterns) {
    const m = re.exec(normalizedText);
    if (m) {
      const val = parseNumericPriceToken(m[1], m[2] || '', true);
      if (val && val >= 1000) {
        androidPrice = val;
        break;
      }
    }
  }

  // Fallback price if only one platform-specific price was given
  const effectivePrice =
    base.price ?? iphonePrice ?? androidPrice ?? null;

  return {
    price: effectivePrice,
    originalPrice: base.originalPrice,
    iphonePrice,
    androidPrice,
  };
}

function findMatchingColorInText(text: string): ProductColor | null {
  const lower = normalizePersianText(text).toLowerCase();
  for (const entry of COLOR_DICTIONARY) {
    if (entry.keywords.some((kw) => lower.includes(kw.toLowerCase()))) {
      return entry.color;
    }
  }
  return null;
}

/**
 * Parses legend lines like:
 *   🩶 Dark Gray
 *   🍒 Burgundy
 *   🌸 Pink-Pink
 * Returns a map from emoji -> ProductColor so per-model emoji lines
 * automatically populate exact `variantStocks`!
 */
function parseColorEmojiLegend(
  lines: string[],
  availableColors: ProductColor[]
): Map<string, ProductColor> {
  const legend = new Map<string, ProductColor>();
  const emojiStartRe = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s+(.+)$/u;

  for (const line of lines) {
    const m = emojiStartRe.exec(line.trim());
    if (!m) continue;
    const emoji = m[1];
    const label = m[2].trim();
    // Skip phone model lines starting with 📱
    if (emoji.startsWith('📱') || /iphone|samsung|redmi|poco|آیفون|سامسونگ|شیائومی/i.test(label)) {
      continue;
    }
    const matchedColor = findMatchingColorInText(label);
    if (matchedColor) {
      // Prefer the matching Persian name if already in availableColors
      const canonical =
        availableColors.find((c) => c.name === matchedColor.name) || matchedColor;
      legend.set(emoji, canonical);
    }
  }

  return legend;
}

function buildVariantStocksFromLegend(
  lines: string[],
  colors: ProductColor[],
  compatibleModels: string[],
  legend: Map<string, ProductColor>,
  defaultStock: number
): Record<string, number> | undefined {
  if (legend.size === 0 || colors.length <= 1 || compatibleModels.length === 0) {
    return undefined;
  }

  const legendEmojis = Array.from(legend.keys());
  const variantStocks: Record<string, number> = {};
  let appliedAny = false;

  for (const line of lines) {
    const lineModels = extractCompatibleModels(line);
    if (
      lineModels.length === 0 ||
      (lineModels.length === 1 && lineModels[0] === 'عمومی')
    ) {
      continue;
    }
    // Check which legend emojis appear on this exact model line
    const presentColors = new Set<string>();
    for (const em of legendEmojis) {
      if (line.includes(em)) {
        const c = legend.get(em);
        if (c) presentColors.add(c.name);
      }
    }
    if (presentColors.size === 0) continue;

    appliedAny = true;
    for (const model of lineModels) {
      if (!compatibleModels.includes(model)) continue;
      for (const color of colors) {
        variantStocks[getVariantStockKey(color.name, model)] = presentColors.has(
          color.name
        )
          ? defaultStock
          : 0;
      }
    }
  }

  return appliedAny ? variantStocks : undefined;
}

function stripDecorativeEmojis(text: string): string {
  return text
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D◾◽▪▫●○■□◆◇•]/gu, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanProductTitle(rawLine: string): string {
  return stripDecorativeEmojis(rawLine)
    .replace(/^[\s\u200f\u200e\-–—_*>|#]+/gu, '')
    .replace(/#\S+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 140);
}

function toFaDigitsServer(num: number): string {
  return String(num).replace(/\d/g, (d) =>
    String.fromCharCode(d.charCodeAt(0) + 1728)
  );
}

function cleanModelLineItem(rawLine: string): string {
  return stripDecorativeEmojis(rawLine)
    .replace(/^[\s\-–—_*>|•▪▫📱🌌🔥⚡✨]+/gu, '')
    .replace(/[؛;]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractNumericModelCount(normalizedText: string): number | undefined {
  const patterns = [
    /تعداد\s*مدل(?:\s*ها)?\s*[:：\-]?\s*([0-9]+)\s*(?:تا|عدد|مدل)?/i,
    /\b([0-9]+)\s*مدل(?:\s*(?:مختلف|جذاب|زیبا|طرح|تا))?\b/i,
  ];
  for (const re of patterns) {
    const m = re.exec(normalizedText);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 2 && n <= 100) {
        return n;
      }
    }
  }
  return undefined;
}

function extractDesignCount(normalizedText: string): {
  designCount?: number;
  designOptions?: string[];
} {
  const patterns = [
    /تعداد\s*طرح(?:\s*ها)?\s*[:：\-]?\s*([0-9]+)\s*(?:تا|عدد|طرح)?/i,
    /(?:در|دارای|شامل)\s*([0-9]+)\s*طرح/i,
    /(?:^|[\s\n\r.,;:!?()[\]{}\-✅✔⭐•▪️▫️▪▫])([0-9]+)\s*طرح(?:\s*(?:مختلف|جذاب|زیبا|متنوع|فانتزی|رنگارنگ|خاص|تا|عدد))?(?=$|[\s\n\r.,;:!?()[\]{}\-!|•])/i,
  ];
  for (const re of patterns) {
    const m = re.exec(normalizedText);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n >= 2 && n <= 100) {
        return {
          designCount: n,
          designOptions: Array.from({ length: n }, (_, idx) => `طرح ${idx + 1}`),
        };
      }
    }
  }
  return {};
}

function extractAirpodModels(lines: string[]): string[] {
  const models: string[] = [];
  const seen = new Set<string>();
  const airpodModelRe =
    /^air\s*pods?\s*(?:pro|max|\d)(?:\s*(?:pro|max|gen|نسل)?\s*[\d,\s/&+-]*)?$/i;
  for (const rawLine of lines) {
    const cleaned = cleanModelLineItem(rawLine);
    if (!cleaned || /^(قیمت|price|رنگ|موجودی|سفارش|ارسال)/i.test(cleaned)) {
      continue;
    }
    if (
      airpodModelRe.test(cleaned) &&
      cleaned.length <= 35 &&
      !seen.has(cleaned.toLowerCase())
    ) {
      seen.add(cleaned.toLowerCase());
      models.push(cleaned);
    }
  }
  return models;
}

function extractModelsByBrand(lines: string[]): {
  modelsByBrand?: {
    iPhone?: string[];
    Samsung?: string[];
    Xiaomi?: string[];
  };
  flatModels: string[];
} {
  const groups: {
    iPhone: string[];
    Samsung: string[];
    Xiaomi: string[];
  } = {
    iPhone: [],
    Samsung: [],
    Xiaomi: [],
  };

  let activeBrand: 'iPhone' | 'Samsung' | 'Xiaomi' | null = null;
  let foundAnyHeader = false;

  const isStopLine = (cleaned: string): boolean =>
    /^(?:قیمت|price|رنگ|color|موجودی|تعداد\s*مدل|سفارش|ارسال|دایرکت|آیدی|#|@)/i.test(
      cleaned
    );

  for (const rawLine of lines) {
    const cleaned = cleanModelLineItem(rawLine);
    if (!cleaned) continue;

    // Detect brand headers such as "iPhone :", "Samsung:", "Xiaomi :"
    const headerMatch =
      /^(?:گوشی\s*)?(iphone|آیفون|ایفون|ايفون|samsung|سامسونگ|xiaomi|شیائومی|شیایومی)\s*[:：]\s*(.*)$/i.exec(
        cleaned
      );
    if (headerMatch) {
      foundAnyHeader = true;
      const b = headerMatch[1].toLowerCase();
      if (/iphone|آیفون|ایفون|ايفون/.test(b)) activeBrand = 'iPhone';
      else if (/samsung|سامسونگ/.test(b)) activeBrand = 'Samsung';
      else activeBrand = 'Xiaomi';

      const inlineRest = headerMatch[2]?.trim();
      if (inlineRest && inlineRest.length >= 2 && !isStopLine(inlineRest)) {
        const parts = inlineRest
          .split(/[,،]+/)
          .map((p) => p.trim())
          .filter((p) => p.length >= 2);
        for (const p of parts) {
          if (!groups[activeBrand].includes(p)) groups[activeBrand].push(p);
        }
      }
      continue;
    }

    if (activeBrand) {
      if (isStopLine(cleaned)) {
        activeBrand = null;
        continue;
      }
      if (cleaned.length >= 2 && cleaned.length <= 50) {
        if (!groups[activeBrand].includes(cleaned)) {
          groups[activeBrand].push(cleaned);
        }
      }
    }
  }

  if (!foundAnyHeader) {
    return { flatModels: [] };
  }

  const result: {
    iPhone?: string[];
    Samsung?: string[];
    Xiaomi?: string[];
  } = {};
  if (groups.iPhone.length > 0) result.iPhone = groups.iPhone;
  if (groups.Samsung.length > 0) result.Samsung = groups.Samsung;
  if (groups.Xiaomi.length > 0) result.Xiaomi = groups.Xiaomi;

  const flatModels = [
    ...(result.iPhone || []),
    ...(result.Samsung || []),
    ...(result.Xiaomi || []),
  ];

  return {
    modelsByBrand: Object.keys(result).length > 0 ? result : undefined,
    flatModels,
  };
}

function buildSmartTitle(lines: string[]): string {
  const candidates: string[] = [];
  for (const line of lines) {
    const cleaned = cleanProductTitle(line).replace(/[؛;]+$/g, '').trim();
    if (cleaned.length < 2) continue;
    if (/^(?:قیمت|price|رنگ|color|موجودی|تعداد\s*مدل|iphone|samsung|xiaomi|آیفون|سامسونگ|شیائومی)\s*[:：]/i.test(cleaned)) {
      break;
    }
    candidates.push(cleaned);
    if (candidates.length >= 2) break;
  }

  if (candidates.length === 0) {
    return `محصول تلگرام ${new Date().toLocaleDateString('fa-IR')}`;
  }

  if (candidates.length === 1) {
    return candidates[0].slice(0, 140);
  }

  const [line1, line2] = candidates;
  const line1IsMostlyLatin =
    /[A-Za-z]/.test(line1) && !/[\u0600-\u06FF]/.test(line1);
  const line2HasPersian = /[\u0600-\u06FF]/.test(line2);
  const line1HasPersian = /[\u0600-\u06FF]/.test(line1);
  const line2IsMostlyLatin =
    /[A-Za-z]/.test(line2) && !/[\u0600-\u06FF]/.test(line2);

  if (line1IsMostlyLatin && line2HasPersian) {
    return `${line2} (${line1})`.slice(0, 150);
  }
  if (line1HasPersian && line2IsMostlyLatin) {
    return `${line1} (${line2})`.slice(0, 150);
  }
  return line1.slice(0, 140);
}

export interface ParsedTelegramCaptionResult {
  name: string;
  price: number;
  priceFound: boolean;
  originalPrice?: number;
  iphonePrice: number | null;
  androidPrice: number | null;
  modelsByBrand?: {
    iPhone?: string[];
    Samsung?: string[];
    Xiaomi?: string[];
  };
  numericModelCount?: number;
  designCount?: number;
  designOptions?: string[];
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  brands: ProductBrand[];
  colors: ProductColor[];
  compatibleModels: string[];
  variantStocks?: Record<string, number>;
  stock: number;
  description: string;
  features: string[];
}

export function parseTelegramCaption(
  rawCaption: string,
  existingCategories?: CategoryDefinition[]
): ParsedTelegramCaptionResult {
  const normalized = normalizePersianText(String(rawCaption || '').trim());
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const name = buildSmartTitle(lines);
  const dualPrices = extractDualPrices(normalized);
  const colors = extractColors(normalized);
  const stock = extractStock(normalized);

  // Detect numeric models, design count, AirPods, or brand-grouped phone models
  const numericModelCount = extractNumericModelCount(normalized);
  const { designCount, designOptions } = extractDesignCount(normalized);
  const airpodModels = extractAirpodModels(lines);
  const brandParsed = extractModelsByBrand(lines);

  let category = extractCategory(normalized, name, existingCategories);
  let compatibleModels: string[];
  let modelsByBrand: ParsedTelegramCaptionResult['modelsByBrand'];

  if (numericModelCount && numericModelCount >= 2) {
    compatibleModels = Array.from(
      { length: numericModelCount },
      (_, idx) => `مدل ${toFaDigitsServer(idx + 1)}`
    );
  } else if (airpodModels.length > 0) {
    const earbudsEntry = CATEGORY_MAP.find((c) => c.key === 'earbuds')!;
    category = resolveCategoryFromSite(earbudsEntry, existingCategories);
    compatibleModels = airpodModels;
  } else if (brandParsed.flatModels.length > 0) {
    modelsByBrand = brandParsed.modelsByBrand;
    compatibleModels = brandParsed.flatModels;
  } else {
    compatibleModels = extractCompatibleModels(normalized);
  }

  // Auto-detect brands strictly according to extracted models & caption text
  let brands: ProductBrand[];
  if (airpodModels.length > 0) {
    brands = ['General'];
  } else if (modelsByBrand && Object.keys(modelsByBrand).length > 0) {
    brands = detectBrandsFromProductData({
      compatibleModels,
      modelsByBrand,
    });
  } else if (
    category.id === 'earbuds' ||
    category.id === 'accessory' ||
    category.id === 'storage'
  ) {
    const modelOnlyBrands = detectBrandsFromProductData({ compatibleModels });
    brands = modelOnlyBrands;
  } else {
    const cleanTextForBrands = normalized
      .replace(/#[^\s]+/g, ' ')
      .replace(/@[^\s]+/g, ' ');
    brands = detectBrandsFromProductData({
      compatibleModels,
      text: cleanTextForBrands,
    });
  }

  const legend = parseColorEmojiLegend(lines, colors);
  for (const legendColor of legend.values()) {
    if (!colors.some((c) => c.name === legendColor.name) && colors.length < 10) {
      colors.push(legendColor);
    }
  }

  const variantStocks = buildVariantStocksFromLegend(
    lines,
    colors,
    compatibleModels,
    legend,
    stock
  );

  // Extract bullet features
  const features: string[] = [];
  for (const line of lines.slice(1)) {
    if (/^[•▪️▫️▪▫✅✔☑⭐\-–—*]\s*/u.test(line)) {
      const cleaned = line
        .replace(/^[•▪️▫️▪▫✅✔☑⭐\-–—*]+\s*/u, '')
        .trim();
      if (
        cleaned.length >= 3 &&
        !/^(قیمت|موجودی|سفارش|ارسال|دایرکت|آیدی|رنگ)/i.test(cleaned)
      ) {
        features.push(cleaned.slice(0, 140));
      }
      if (features.length >= 6) break;
    }
  }
  if (features.length === 0) {
    features.push('دریافت‌شده از کانال تلگرام کیس لاین');
  }

  const descriptionLines = lines
    .slice(1)
    .filter((l) => !/^@/.test(l) && !/^#/.test(l))
    .slice(0, 12);
  const description = (
    descriptionLines.join('\n') || `${name} - موجود در فروشگاه کیس لاین`
  ).slice(0, 1000);

  const effectiveBasePrice =
    dualPrices.iphonePrice && dualPrices.androidPrice
      ? Math.min(dualPrices.iphonePrice, dualPrices.androidPrice)
      : dualPrices.price ?? 1000;

  return {
    name,
    price: effectiveBasePrice,
    priceFound:
      dualPrices.price !== null ||
      dualPrices.iphonePrice !== null ||
      dualPrices.androidPrice !== null,
    originalPrice: dualPrices.originalPrice,
    iphonePrice: dualPrices.iphonePrice,
    androidPrice: dualPrices.androidPrice,
    modelsByBrand,
    numericModelCount,
    designCount,
    designOptions,
    category: category.id,
    categoryLabel: category.label,
    brands,
    colors,
    compatibleModels,
    variantStocks,
    stock,
    description,
    features,
  };
}

// ==========================================
// Live Diagnostics Runner (3 Sequential Steps)
// ==========================================

export async function runTelegramDiagnostics(
  overrideConfig?: Partial<TelegramBotConfig>
): Promise<TelegramDiagnosticsResult> {
  const db = await loadDb();
  const effective: TelegramBotConfig = {
    ...db.telegramBot,
    ...overrideConfig,
    botToken: (overrideConfig?.botToken ?? db.telegramBot.botToken ?? '').trim(),
    channelId: normalizeChannelIdentifier(
      overrideConfig?.channelId ?? db.telegramBot.channelId ?? ''
    ),
    proxyUrl: (overrideConfig?.proxyUrl ?? db.telegramBot.proxyUrl ?? '').trim(),
    useDirectConnection:
      overrideConfig?.useDirectConnection ?? db.telegramBot.useDirectConnection,
  };

  const checkedAt = new Date().toISOString();
  const result: TelegramDiagnosticsResult = {
    checkedAt,
    proxy: {
      ok: false,
      pingMs: null,
      message: 'بررسی انجام نشد.',
      protocol: 'unknown',
      xrayInstalled: false,
    },
    bot: {
      ok: false,
      name: null,
      username: null,
      message: 'به دلیل خطا در مرحله قبل، بررسی نشد.',
    },
    channel: {
      ok: false,
      title: null,
      status: null,
      message: 'به دلیل خطا در مراحل قبل، بررسی نشد.',
    },
  };

  // Step 1: Proxy / Xray & Ping
  const agentRes = await prepareAgent(effective, true);
  result.proxy.protocol = agentRes.parsed.protocol;
  result.proxy.xrayInstalled = agentRes.xrayInstalled;

  if (agentRes.error) {
    result.proxy.ok = false;
    result.proxy.message = agentRes.error;
    liveStatus.proxyOk = false;
    liveStatus.proxyPingMs = null;
    liveStatus.proxyMessage = agentRes.error;
    liveStatus.xrayInstalled = agentRes.xrayInstalled;
    liveStatus.lastCheckedAt = checkedAt;
    await appendLog('error', `تست پروکسی ناموفق: ${agentRes.error}`, effective);
    return result;
  }

  // Ping api.telegram.org through the isolated agent
  let botUserId: number | null = null;
  let proxyReachable = false;

  try {
    // If token exists, step 1 & step 2 can both benefit from getMe; otherwise ping HEAD/GET on api.telegram.org
    if (effective.botToken) {
      const { api, latencyMs } = await telegramApiCall<{
        id: number;
        first_name: string;
        username?: string;
      }>(effective.botToken, 'getMe', undefined, agentRes.agent, 12000);

      proxyReachable = true;
      result.proxy.ok = true;
      result.proxy.pingMs = latencyMs;
      result.proxy.message = effective.useDirectConnection
        ? `اتصال مستقیم برقرار است (${latencyMs}ms)`
        : `پروکسی ${agentRes.parsed.label} متصل است (${latencyMs}ms)`;

      // Step 2: Bot Token validation from getMe response
      if (api.ok && api.result) {
        botUserId = api.result.id;
        result.bot.ok = true;
        result.bot.name = api.result.first_name;
        result.bot.username = api.result.username || null;
        result.bot.message = `ربات «${api.result.first_name}» (${
          api.result.username ? `@${api.result.username}` : 'بدون یوزرنیم'
        }) متصل است.`;
      } else {
        result.bot.ok = false;
        result.bot.message =
          api.error_code === 401
            ? 'توکن ربات نامعتبر است (خطای 401 از تلگرام).'
            : `پاسخ ناموفق تلگرام: ${maskSecrets(api.description || 'نامشخص', effective)}`;
      }
    } else {
      // No bot token yet — test reachability to api.telegram.org root
      const ping = await httpsJsonRequest<unknown>('/botinvalid/getMe', {
        agent: agentRes.agent,
        timeoutMs: 12000,
      });
      proxyReachable = true;
      result.proxy.ok = true;
      result.proxy.pingMs = ping.latencyMs;
      result.proxy.message = effective.useDirectConnection
        ? `اتصال مستقیم به تلگرام برقرار است (${ping.latencyMs}ms)`
        : `پروکسی ${agentRes.parsed.label} متصل است (${ping.latencyMs}ms)`;
      result.bot.ok = false;
      result.bot.message = 'توکن ربات هنوز وارد نشده است.';
    }
  } catch (err) {
    result.proxy.ok = false;
    result.proxy.pingMs = null;
    result.proxy.message = translateNetworkError(err, !effective.useDirectConnection);
    result.bot.ok = false;
    result.bot.message = 'بررسی توکن به دلیل قطع بودن اتصال ممکن نشد.';
  }

  // Update live status for step 1 & 2
  liveStatus.proxyOk = result.proxy.ok;
  liveStatus.proxyPingMs = result.proxy.pingMs;
  liveStatus.proxyMessage = result.proxy.message;
  liveStatus.xrayInstalled = agentRes.xrayInstalled;
  liveStatus.botOk = result.bot.ok;
  liveStatus.botName = result.bot.name;
  liveStatus.botUsername = result.bot.username;
  liveStatus.botMessage = result.bot.message;
  liveStatus.lastCheckedAt = checkedAt;

  // Step 3: Channel access & admin check
  if (!proxyReachable || !result.bot.ok || !botUserId) {
    liveStatus.channelOk = false;
    liveStatus.channelTitle = null;
    liveStatus.channelMessage = result.channel.message;
    await appendLog(
      'warning',
      `نتیجه تست اتصال: پروکسی ${result.proxy.ok ? 'متصل' : 'قطع'} · ربات ${result.bot.ok ? 'معتبر' : 'نامعتبر'}`,
      effective
    );
    return result;
  }

  if (!effective.channelId) {
    result.channel.ok = false;
    result.channel.message = 'آیدی یا یوزرنیم کانال هنوز وارد نشده است.';
    liveStatus.channelOk = false;
    liveStatus.channelTitle = null;
    liveStatus.channelMessage = result.channel.message;
    await appendLog('warning', 'تست اتصال موفق، اما آیدی کانال وارد نشده است.', effective);
    return result;
  }

  try {
    const chatRes = await telegramApiCall<{ id: number; title?: string }>(
      effective.botToken,
      'getChat',
      { chat_id: effective.channelId },
      agentRes.agent,
      12000
    );

    if (!chatRes.api.ok || !chatRes.api.result) {
      result.channel.ok = false;
      result.channel.message =
        chatRes.api.error_code === 400
          ? 'کانال پیدا نشد. آیدی عددی (مثلاً -100...) یا یوزرنیم (@channel) را دقیق بررسی کنید.'
          : chatRes.api.error_code === 403
          ? 'ربات به این کانال دسترسی ندارد. ابتدا ربات را به کانال اضافه و ادمین کنید.'
          : `خطا در بررسی کانال: ${maskSecrets(chatRes.api.description || 'نامشخص', effective)}`;
    } else {
      const chatTitle = chatRes.api.result.title || effective.channelId;
      result.channel.title = chatTitle;

      const memberRes = await telegramApiCall<{ status: string }>(
        effective.botToken,
        'getChatMember',
        { chat_id: chatRes.api.result.id, user_id: botUserId },
        agentRes.agent,
        12000
      );

      if (!memberRes.api.ok || !memberRes.api.result) {
        result.channel.ok = false;
        result.channel.message = `کانال «${chatTitle}» پیدا شد، اما بررسی نقش ادمین ربات ممکن نشد: ${maskSecrets(
          memberRes.api.description || 'خطای دسترسی',
          effective
        )}`;
      } else {
        const status = memberRes.api.result.status;
        result.channel.status = status;
        if (status === 'administrator' || status === 'creator') {
          result.channel.ok = true;
          result.channel.message = `ربات در کانال «${chatTitle}» ادمین است و آماده دریافت پست‌ها می‌باشد.`;
        } else {
          result.channel.ok = false;
          result.channel.message = `ربات در کانال «${chatTitle}» ادمین نیست (نقش فعلی: ${status}). لطفاً دسترسی ادمین بدهید.`;
        }
      }
    }
  } catch (err) {
    result.channel.ok = false;
    result.channel.message = translateNetworkError(err, !effective.useDirectConnection);
  }

  liveStatus.channelOk = result.channel.ok;
  liveStatus.channelTitle = result.channel.title;
  liveStatus.channelMessage = result.channel.message;
  liveStatus.lastCheckedAt = checkedAt;

  await appendLog(
    result.proxy.ok && result.bot.ok && result.channel.ok ? 'success' : 'warning',
    `تست کامل اتصال انجام شد: پروکسی ${result.proxy.ok ? `متصل (${result.proxy.pingMs ?? '-'}ms)` : 'قطع'} · ربات ${
      result.bot.ok ? `@${result.bot.username || 'ok'}` : 'نامعتبر'
    } · کانال ${result.channel.ok ? 'ادمین' : 'عدم دسترسی'}`,
    effective
  );

  return result;
}

// ==========================================
// Post Downloading & Product Creation
// ==========================================

async function downloadTelegramPhoto(
  fileId: string,
  botToken: string,
  agent: https.Agent | undefined
): Promise<string | undefined> {
  const fileInfo = await telegramApiCall<{ file_path?: string }>(
    botToken,
    'getFile',
    { file_id: fileId },
    agent,
    15000
  );
  const filePath = fileInfo.api.result?.file_path;
  if (!fileInfo.api.ok || !filePath) return undefined;

  // Reject suspicious file paths strictly
  if (filePath.includes('..') || filePath.startsWith('/')) return undefined;
  const rawExt = path.extname(filePath).toLowerCase().replace('.', '') || 'jpg';
  const safeExt =
    rawExt === 'jpeg' ? 'jpg' : ['jpg', 'png', 'webp', 'gif'].includes(rawExt) ? rawExt : 'jpg';

  const { buffer } = await httpsDownloadBuffer(
    `/file/bot${encodeURIComponent(botToken.trim())}/${filePath
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`,
    agent,
    25000
  );

  return saveUploadedBuffer(buffer, safeExt, 'tg');
}

async function importChannelPostsAsProduct(
  posts: TelegramChannelPost[],
  config: TelegramBotConfig,
  agent: https.Agent | undefined
): Promise<void> {
  if (posts.length === 0) return;
  const sorted = [...posts].sort((a, b) => a.message_id - b.message_id);
  const primaryPost = sorted.find((p) => (p.caption || p.text || '').trim()) || sorted[0];
  const caption = (primaryPost.caption || primaryPost.text || '').trim();
  const chatIdStr = String(primaryPost.chat.id);
  const sourceId = `${chatIdStr}:${primaryPost.message_id}`;

  // Avoid duplicate imports
  const currentDb = await loadDb();
  if (
    currentDb.products.some(
      (p) =>
        p.telegramSourceMessageId === sourceId ||
        (p.telegramMessageId === primaryPost.message_id &&
          (!p.telegramChatId || p.telegramChatId === chatIdStr))
    )
  ) {
    return;
  }

  // Require at least one photo or caption
  const photoFileIds: string[] = [];
  for (const post of sorted) {
    if (Array.isArray(post.photo) && post.photo.length > 0) {
      const largest = post.photo[post.photo.length - 1];
      if (largest?.file_id) photoFileIds.push(largest.file_id);
    }
  }
  if (photoFileIds.length === 0 && !caption) return;

  const savedImageUrls: string[] = [];
  for (const fileId of photoFileIds.slice(0, 8)) {
    try {
      const savedUrl = await downloadTelegramPhoto(fileId, config.botToken, agent);
      if (savedUrl) savedImageUrls.push(savedUrl);
    } catch (err) {
      await appendLog(
        'warning',
        `خطا در دانلود یکی از عکس‌های پست #${primaryPost.message_id}: ${
          err instanceof Error ? err.message : 'نامشخص'
        }`,
        config
      );
    }
  }

  const parsed = parseTelegramCaption(caption, currentDb.categories);
  const hasDualPrices =
    parsed.iphonePrice !== null &&
    parsed.androidPrice !== null &&
    parsed.iphonePrice !== parsed.androidPrice;

  const isIphoneModel = (m: string) => m.includes('آیفون');
  const buildScopedVariantStocks = (
    models: string[]
  ): Record<string, number> | undefined => {
    if (!parsed.variantStocks) return undefined;
    const filtered: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed.variantStocks)) {
      const modelPart = k.split('__')[1] || '';
      if (models.includes(modelPart)) filtered[k] = v;
    }
    return Object.keys(filtered).length > 0 ? filtered : undefined;
  };

  const productsToInsert: Product[] = [];

  if (hasDualPrices && parsed.iphonePrice !== null && parsed.androidPrice !== null) {
    productsToInsert.push({
      id: `tg-${primaryPost.message_id}-${randomBytes(3).toString('hex')}`,
      name: parsed.name,
      category: parsed.category,
      categoryLabel: parsed.categoryLabel,
      brands: parsed.brands,
      price: Math.min(parsed.iphonePrice!, parsed.androidPrice!),
      originalPrice: parsed.originalPrice,
      iphonePrice: parsed.iphonePrice!,
      androidPrice: parsed.androidPrice!,
      modelsByBrand: parsed.modelsByBrand,
      numericModelCount: parsed.numericModelCount,
      designCount: parsed.designCount,
      designOptions: parsed.designOptions,
      description: parsed.description,
      features: parsed.features,
      stock: parsed.stock,
      variantStocks: parsed.variantStocks,
      colors: parsed.colors,
      compatibleModels: parsed.compatibleModels,
      createdAt: Date.now(),
      imageUrl: savedImageUrls[0],
      galleryImages: savedImageUrls.length > 1 ? savedImageUrls.slice(1) : undefined,
      status: config.publishMode,
      telegramSourceMessageId: sourceId,
      telegramMessageId: primaryPost.message_id,
      telegramChatId: chatIdStr,
    });
  } else {
    // Safety: if price wasn't found in caption, save as draft so admin verifies before live publishing
    const effectiveStatus = !parsed.priceFound ? 'draft' : config.publishMode;
    productsToInsert.push({
      id: `tg-${primaryPost.message_id}-${randomBytes(3).toString('hex')}`,
      name: parsed.name,
      category: parsed.category,
      categoryLabel: parsed.categoryLabel,
      brands: parsed.brands,
      price: parsed.price,
      originalPrice: parsed.originalPrice,
      iphonePrice: parsed.iphonePrice ?? undefined,
      androidPrice: parsed.androidPrice ?? undefined,
      modelsByBrand: parsed.modelsByBrand,
      numericModelCount: parsed.numericModelCount,
      designCount: parsed.designCount,
      designOptions: parsed.designOptions,
      description: parsed.description,
      features: parsed.features,
      stock: parsed.stock,
      variantStocks: parsed.variantStocks,
      colors: parsed.colors,
      compatibleModels: parsed.compatibleModels,
      createdAt: Date.now(),
      imageUrl: savedImageUrls[0],
      galleryImages: savedImageUrls.length > 1 ? savedImageUrls.slice(1) : undefined,
      status: effectiveStatus,
      telegramSourceMessageId: sourceId,
      telegramMessageId: primaryPost.message_id,
      telegramChatId: chatIdStr,
    });
  }

  await mutateDb((db) => {
    for (const item of productsToInsert) {
      if (
        db.products.some(
          (p) =>
            p.telegramSourceMessageId === item.telegramSourceMessageId ||
            (p.telegramMessageId === item.telegramMessageId &&
              (!p.telegramChatId || p.telegramChatId === item.telegramChatId))
        )
      ) {
        continue;
      }
      db.products.unshift(item);
    }
  });

  const designSummary = parsed.designCount
    ? ` · ${parsed.designCount} طرح`
    : '';
  const colorSummary =
    parsed.colors.length > 0 ? ` · ${parsed.colors.length} رنگ` : '';

  if (hasDualPrices) {
    await appendLog(
      'success',
      `محصول دو قیمتی «${parsed.name}» ثبت شد: آیفون (${parsed.iphonePrice!.toLocaleString(
        'fa-IR'
      )} تومان) و اندروید (${parsed.androidPrice!.toLocaleString('fa-IR')} تومان)${colorSummary}${designSummary} · ${savedImageUrls.length} عکس.`,
      config
    );
  } else if (!parsed.priceFound) {
    await appendLog(
      'warning',
      `محصول «${parsed.name}» از پست #${primaryPost.message_id} با ${savedImageUrls.length} عکس${designSummary} به‌صورت پیش‌نویس ثبت شد (قیمت در کپشن پیدا نشد).`,
      config
    );
  } else {
    await appendLog(
      'success',
      `محصول «${parsed.name}» (${parsed.price.toLocaleString('fa-IR')} تومان${colorSummary}${designSummary} · ${savedImageUrls.length} عکس) به‌صورت «${
        config.publishMode === 'published' ? 'منتشرشده' : 'پیش‌نویس'
      }» ثبت شد.`,
      config
    );
  }
}

export function isTelegramDeleteCommand(rawCaption: string): boolean {
  const normalized = normalizePersianText(String(rawCaption || ''));
  return /(?:^|[\s\n\r.,;:!?()[\]{}\-])(?:#حذف|DELETE)(?=$|[\s\n\r.,;:!?()[\]{}\-])/i.test(
    normalized
  );
}

export async function handleEditedChannelPost(
  post: TelegramChannelPost,
  config: TelegramBotConfig,
  agent: https.Agent | undefined
): Promise<{ action: 'deleted' | 'updated' | 'ignored'; productId?: string }> {
  const chatIdStr = String(post.chat.id);
  const sourceId = `${chatIdStr}:${post.message_id}`;
  const caption = (post.caption || post.text || '').trim();

  const matchesPost = (p: Product): boolean =>
    p.telegramSourceMessageId === sourceId ||
    (p.telegramMessageId === post.message_id &&
      (!p.telegramChatId || p.telegramChatId === chatIdStr));

  const currentDb = await loadDb();
  const existing = currentDb.products.find(matchesPost);
  if (!existing) {
    return { action: 'ignored' };
  }

  if (isTelegramDeleteCommand(caption)) {
    const removedName = existing.name;
    const removedId = existing.id;
    await mutateDb((db) => {
      db.products = db.products.filter((p) => !matchesPost(p));
    });
    await appendLog(
      'warning',
      `محصول «${removedName}» به دلیل ویرایش پست کانال (#${post.message_id}) با دستور حذف، از فروشگاه حذف شد.`,
      config
    );
    return { action: 'deleted', productId: removedId };
  }

  if (!caption) {
    return { action: 'ignored' };
  }

  const parsed = parseTelegramCaption(caption, currentDb.categories);
  const hasDualPrices =
    parsed.iphonePrice !== null &&
    parsed.androidPrice !== null &&
    parsed.iphonePrice !== parsed.androidPrice;

  let nextImageUrl = existing.imageUrl;
  if (!nextImageUrl && Array.isArray(post.photo) && post.photo.length > 0 && agent !== null) {
    const largest = post.photo[post.photo.length - 1];
    if (largest?.file_id && config.botToken.trim()) {
      try {
        const downloaded = await downloadTelegramPhoto(
          largest.file_id,
          config.botToken,
          agent
        );
        if (downloaded) nextImageUrl = downloaded;
      } catch {
        // Keep existing image state if download fails
      }
    }
  }

  await mutateDb((db) => {
    const idx = db.products.findIndex(matchesPost);
    if (idx === -1) return;
    const current = db.products[idx];
    db.products[idx] = {
      ...current,
      name: parsed.name,
      category: parsed.category,
      categoryLabel: parsed.categoryLabel,
      brands: parsed.brands,
      price:
        hasDualPrices && parsed.iphonePrice !== null && parsed.androidPrice !== null
          ? Math.min(parsed.iphonePrice, parsed.androidPrice)
          : parsed.priceFound
          ? parsed.price
          : current.price,
      originalPrice: parsed.originalPrice,
      iphonePrice: parsed.iphonePrice ?? undefined,
      androidPrice: parsed.androidPrice ?? undefined,
      modelsByBrand: parsed.modelsByBrand,
      numericModelCount: parsed.numericModelCount,
      designCount: parsed.designCount,
      designOptions: parsed.designOptions,
      description: parsed.description,
      features: parsed.features,
      stock: parsed.stock,
      variantStocks: parsed.variantStocks,
      colors: parsed.colors,
      compatibleModels: parsed.compatibleModels,
      imageUrl: nextImageUrl,
      telegramSourceMessageId: sourceId,
      telegramMessageId: post.message_id,
      telegramChatId: chatIdStr,
    };
  });

  const designSummary = parsed.designCount
    ? ` · ${parsed.designCount} طرح`
    : '';
  await appendLog(
    'info',
    `محصول «${parsed.name}» پس از ویرایش پست کانال (#${post.message_id})${designSummary} به‌صورت خودکار به‌روزرسانی شد.`,
    config
  );
  return { action: 'updated', productId: existing.id };
}

function enqueueChannelPost(
  post: TelegramChannelPost,
  config: TelegramBotConfig,
  agent: https.Agent | undefined
): void {
  if (post.media_group_id) {
    const key = `${post.chat.id}:${post.media_group_id}`;
    const existing = pendingAlbums.get(key);
    if (existing) {
      clearTimeout(existing.timer);
      existing.posts.push(post);
      existing.timer = setTimeout(() => {
        pendingAlbums.delete(key);
        importChannelPostsAsProduct(existing.posts, existing.configSnapshot, agent).catch(
          (err) => {
            void appendLog(
              'error',
              `خطا در ثبت آلبوم تلگرام: ${err instanceof Error ? err.message : 'نامشخص'}`,
              config
            );
          }
        );
      }, ALBUM_FLUSH_DELAY_MS);
      return;
    }
    const timer = setTimeout(() => {
      const entry = pendingAlbums.get(key);
      if (!entry) return;
      pendingAlbums.delete(key);
      importChannelPostsAsProduct(entry.posts, entry.configSnapshot, agent).catch((err) => {
        void appendLog(
          'error',
          `خطا در ثبت آلبوم تلگرام: ${err instanceof Error ? err.message : 'نامشخص'}`,
          config
        );
      });
    }, ALBUM_FLUSH_DELAY_MS);
    pendingAlbums.set(key, {
      timer,
      posts: [post],
      configSnapshot: { ...config },
    });
    return;
  }

  importChannelPostsAsProduct([post], config, agent).catch((err) => {
    void appendLog(
      'error',
      `خطا در ثبت پست #${post.message_id}: ${err instanceof Error ? err.message : 'نامشخص'}`,
      config
    );
  });
}

// ==========================================
// Background Polling Loop Management
// ==========================================

function clearPendingAlbums(): void {
  for (const [, entry] of pendingAlbums.entries()) {
    clearTimeout(entry.timer);
  }
  pendingAlbums.clear();
}

export async function stopTelegramBot(): Promise<void> {
  pollingGeneration += 1;
  pollingActive = false;
  liveStatus.pollingActive = false;
  if (pollingTimer) {
    clearTimeout(pollingTimer);
    pollingTimer = null;
  }
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
  clearPendingAlbums();
  await stopXrayProcess();
}

export async function restartTelegramBot(): Promise<void> {
  await stopTelegramBot();
  const db = await loadDb();
  const config = db.telegramBot;
  await findXrayBinary();

  if (!config.enabled) {
    await appendLog('info', 'دریافت خودکار پست‌های تلگرام غیرفعال است.');
    return;
  }

  if (!config.botToken.trim()) {
    liveStatus.botOk = false;
    liveStatus.botMessage = 'توکن ربات وارد نشده است.';
    await appendLog('warning', 'ربات فعال شد اما توکن ربات وارد نشده است.');
    return;
  }

  const agentRes = await prepareAgent(config, true);
  if (agentRes.error) {
    liveStatus.proxyOk = false;
    liveStatus.proxyMessage = agentRes.error;
    liveStatus.xrayInstalled = agentRes.xrayInstalled;
    await appendLog('error', `راه‌اندازی ربات متوقف شد: ${agentRes.error}`, config);
    return;
  }

  liveStatus.xrayInstalled = agentRes.xrayInstalled;
  const gen = pollingGeneration;
  pollingActive = true;
  liveStatus.pollingActive = true;

  await appendLog(
    'info',
    `ربات تلگرام راه‌اندازی شد (${
      config.useDirectConnection ? 'اتصال مستقیم' : agentRes.parsed.label
    }). در انتظار پست‌های جدید کانال...`,
    config
  );

  const pollLoop = async (errorStreak = 0): Promise<void> => {
    if (gen !== pollingGeneration || !pollingActive) return;

    const latestDb = await loadDb();
    const latestConfig = latestDb.telegramBot;
    if (!latestConfig.enabled || !latestConfig.botToken.trim()) {
      pollingActive = false;
      liveStatus.pollingActive = false;
      return;
    }

    const controller = new AbortController();
    currentAbortController = controller;

    try {
      const { api, latencyMs } = await telegramApiCall<TelegramUpdate[]>(
        latestConfig.botToken,
        'getUpdates',
        {
          offset: latestConfig.lastUpdateId > 0 ? latestConfig.lastUpdateId + 1 : undefined,
          timeout: 18,
          allowed_updates: ['channel_post', 'edited_channel_post'],
        },
        agentRes.agent,
        28000,
        controller.signal
      );

      if (gen !== pollingGeneration) return;

      if (!api.ok) {
        liveStatus.botOk = api.error_code === 401 ? false : liveStatus.botOk;
        liveStatus.botMessage =
          api.error_code === 401
            ? 'توکن ربات نامعتبر است (خطای 401).'
            : maskSecrets(api.description || 'خطا در دریافت آپدیت‌ها', latestConfig);
        if (errorStreak === 0) {
          await appendLog(
            'error',
            `خطای Polling تلگرام: ${liveStatus.botMessage}`,
            latestConfig
          );
        }
        const delayMs = api.error_code === 401 ? 30000 : Math.min(30000, 4000 * (errorStreak + 1));
        pollingTimer = setTimeout(() => void pollLoop(errorStreak + 1), delayMs);
        return;
      }

      liveStatus.proxyOk = true;
      liveStatus.proxyPingMs = latencyMs;
      liveStatus.botOk = true;

      const updates = Array.isArray(api.result) ? api.result : [];
      if (updates.length > 0) {
        let maxUpdateId = latestConfig.lastUpdateId;
        for (const upd of updates) {
          if (upd.update_id > maxUpdateId) maxUpdateId = upd.update_id;
          if (upd.channel_post && doesPostMatchChannel(upd.channel_post, latestConfig.channelId)) {
            enqueueChannelPost(upd.channel_post, latestConfig, agentRes.agent);
          }
          if (
            upd.edited_channel_post &&
            doesPostMatchChannel(upd.edited_channel_post, latestConfig.channelId)
          ) {
            void handleEditedChannelPost(
              upd.edited_channel_post,
              latestConfig,
              agentRes.agent
            ).catch((err) => {
              void appendLog(
                'error',
                `خطا در همگام‌سازی ویرایش پست #${upd.edited_channel_post?.message_id}: ${
                  err instanceof Error ? err.message : 'نامشخص'
                }`,
                latestConfig
              );
            });
          }
        }
        if (maxUpdateId > latestConfig.lastUpdateId) {
          await mutateDb((dbDraft) => {
            dbDraft.telegramBot.lastUpdateId = maxUpdateId;
          });
        }
      }

      pollingTimer = setTimeout(() => void pollLoop(0), 600);
    } catch (err) {
      if (gen !== pollingGeneration) return;
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ABORT_ERR') return;

      const friendly = translateNetworkError(err, !latestConfig.useDirectConnection);
      liveStatus.proxyOk = false;
      liveStatus.proxyMessage = friendly;
      if (errorStreak === 0 || errorStreak % 5 === 0) {
        await appendLog('error', `اختلال در اتصال ربات: ${friendly}`, latestConfig);
      }
      const backoffMs = Math.min(30000, 5000 * (errorStreak + 1));
      pollingTimer = setTimeout(() => void pollLoop(errorStreak + 1), backoffMs);
    }
  };

  void pollLoop(0);
}

// ==========================================
// Instant Admin Order Notifications
// ==========================================

const ADMIN_CHAT_ID_REGEX = /^(?:-?\d{5,20}|@[A-Za-z0-9_]{4,64})$/;

function formatToman(amount: number): string {
  return `${Math.round(amount).toLocaleString('fa-IR')} تومان`;
}

function formatIranDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('fa-IR', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function buildOrderNotificationMessage(order: Order): string {
  const lines: string[] = [
    '🛍 سفارش جدید در کیس لاین',
    '──────────────────',
    `🔖 کد پیگیری: ${order.trackingCode}`,
    `🕒 زمان ثبت: ${formatIranDateTime(order.createdAt)}`,
    `💰 مبلغ کل: ${formatToman(order.totalAmount)}`,
  ];

  if (order.payment) {
    lines.push(`💳 روش پرداخت: ${order.payment.methodTitle}`);
    lines.push(`📌 وضعیت پرداخت: ${order.payment.status}`);
    if (order.payment.receiptRef) {
      lines.push(`🧾 شماره پیگیری رسید: ${order.payment.receiptRef}`);
    }
    if (order.payment.receiptImageUrl) {
      lines.push('📎 تصویر رسید کارت‌به‌کارت پیوست شده (در پنل مدیریت ببینید).');
    }
  }

  if (order.shipping) {
    const costLabel = order.shipping.isFree
      ? 'رایگان'
      : formatToman(order.shipping.cost);
    lines.push(`🚚 روش ارسال: ${order.shipping.methodTitle} (${costLabel})`);
  }

  if (order.discountCode && order.discountAmount > 0) {
    lines.push(
      `🎁 کد تخفیف: ${order.discountCode} (${formatToman(order.discountAmount)})`
    );
  }

  lines.push('──────────────────');
  lines.push(`👤 خریدار: ${order.customer.fullName}`);
  lines.push(`📱 موبایل: ${order.customer.mobile}`);
  lines.push(`📍 آدرس: ${order.customer.address}`);
  if (order.customer.postalCode) {
    lines.push(`📮 کد پستی: ${order.customer.postalCode}`);
  }

  lines.push('──────────────────');
  lines.push('📦 اقلام سفارش:');
  for (const item of order.items) {
    const variantParts = [
      item.selectedModel,
      item.colorName,
      item.selectedDesign,
    ].filter(Boolean);
    const variantText = variantParts.length > 0 ? ` (${variantParts.join(' · ')})` : '';
    lines.push(
      `• ${item.productName}${variantText} — ${item.quantity.toLocaleString('fa-IR')} عدد × ${formatToman(item.unitPrice)}`
    );
  }

  lines.push('──────────────────');
  lines.push('🔗 بررسی و تغییر وضعیت در پنل مدیریت: https://caseline.ir/admin');

  return lines.join('\n').slice(0, 3900);
}

function translateSendMessageError(
  errorCode: number | undefined,
  description: string | undefined,
  config: Partial<TelegramBotConfig>
): string {
  if (errorCode === 401) {
    return 'توکن ربات نامعتبر است (خطای 401).';
  }
  if (errorCode === 403) {
    return 'امکان ارسال پیام نیست. ابتدا ربات را در تلگرام باز کرده و دکمه Start را بزنید (یا اگر گروه است ربات را به گروه اضافه کنید).';
  }
  if (errorCode === 400) {
    const desc = (description || '').toLowerCase();
    if (desc.includes('chat not found')) {
      return 'چت مدیر پیدا نشد. آیدی عددی (Chat ID) را بررسی کنید و مطمئن شوید دکمه Start ربات را زده‌اید.';
    }
    return `درخواست نامعتبر از تلگرام: ${maskSecrets(description || 'خطای 400', config)}`;
  }
  return `خطا در ارسال پیام تلگرام: ${maskSecrets(description || 'نامشخص', config)}`;
}

export async function sendOrderNotificationToAdmin(order: Order): Promise<void> {
  try {
    const db = await loadDb();
    const config = db.telegramBot;
    const token = (config.botToken || '').trim();
    const adminChatId = (config.adminChatId || '').trim();

    if (!config.notifyNewOrders || !token || !adminChatId) {
      return;
    }
    if (!token.includes(':') || !ADMIN_CHAT_ID_REGEX.test(adminChatId)) {
      await appendLog(
        'warning',
        `اعلان سفارش ${order.trackingCode} ارسال نشد: توکن ربات یا Admin Chat ID معتبر نیست.`,
        config
      );
      return;
    }

    const agentRes = await prepareAgent(config, true);
    if (agentRes.error) {
      await appendLog(
        'warning',
        `اعلان سفارش ${order.trackingCode} ارسال نشد: ${agentRes.error}`,
        config
      );
      return;
    }

    const text = buildOrderNotificationMessage(order);
    const { api } = await telegramApiCall<{ message_id?: number }>(
      token,
      'sendMessage',
      {
        chat_id: adminChatId,
        text,
        disable_web_page_preview: true,
      },
      agentRes.agent,
      12000
    );

    if (!api.ok) {
      await appendLog(
        'warning',
        `اعلان سفارش ${order.trackingCode} ارسال نشد: ${translateSendMessageError(
          api.error_code,
          api.description,
          config
        )}`,
        config
      );
      return;
    }

    await appendLog(
      'success',
      `اعلان سفارش جدید (${order.trackingCode}) به تلگرام مدیر ارسال شد.`,
      config
    );
  } catch (err) {
    const friendly = translateNetworkError(err, true);
    await appendLog(
      'warning',
      `خطا در ارسال اعلان سفارش ${order.trackingCode} به تلگرام: ${friendly}`
    );
  }
}

export async function sendTestAdminNotification(
  overrideConfig?: Partial<TelegramBotConfig>
): Promise<{ ok: boolean; message: string }> {
  const db = await loadDb();
  const effective: TelegramBotConfig = {
    ...db.telegramBot,
    ...overrideConfig,
    botToken: (overrideConfig?.botToken ?? db.telegramBot.botToken ?? '').trim(),
    adminChatId: (
      overrideConfig?.adminChatId ??
      db.telegramBot.adminChatId ??
      ''
    ).trim(),
    proxyUrl: (overrideConfig?.proxyUrl ?? db.telegramBot.proxyUrl ?? '').trim(),
    useDirectConnection:
      overrideConfig?.useDirectConnection ?? db.telegramBot.useDirectConnection,
  };

  if (!effective.botToken || !effective.botToken.includes(':')) {
    return {
      ok: false,
      message: 'لطفاً ابتدا توکن معتبر ربات تلگرام را وارد کنید.',
    };
  }
  if (!effective.adminChatId || !ADMIN_CHAT_ID_REGEX.test(effective.adminChatId)) {
    return {
      ok: false,
      message:
        'آیدی عددی چت مدیر (Admin Chat ID) معتبر نیست. مثلاً 123456789 یا برای گروه -1001234567890.',
    };
  }

  const agentRes = await prepareAgent(effective, true);
  if (agentRes.error) {
    await appendLog('error', `تست اعلان سفارش ناموفق: ${agentRes.error}`, effective);
    return { ok: false, message: agentRes.error };
  }

  const testText = [
    '✅ تست اعلان سفارش کیس لاین موفق بود!',
    `🕒 زمان تست: ${formatIranDateTime(new Date().toISOString())}`,
    'از این پس به محض ثبت هر سفارش جدید روی سایت، جزئیات کامل آن فوراً اینجا ارسال می‌شود.',
  ].join('\n');

  try {
    const { api } = await telegramApiCall<{ message_id?: number }>(
      effective.botToken,
      'sendMessage',
      {
        chat_id: effective.adminChatId,
        text: testText,
        disable_web_page_preview: true,
      },
      agentRes.agent,
      12000
    );

    if (!api.ok) {
      const msg = translateSendMessageError(api.error_code, api.description, effective);
      await appendLog('error', `تست اعلان سفارش ناموفق: ${msg}`, effective);
      return { ok: false, message: msg };
    }

    const okMsg = 'پیام تست با موفقیت به تلگرام مدیر ارسال شد. تلگرام خود را چک کنید!';
    await appendLog('success', 'پیام تست اعلان سفارش به تلگرام مدیر ارسال شد.', effective);
    return { ok: true, message: okMsg };
  } catch (err) {
    const friendly = translateNetworkError(err, !effective.useDirectConnection);
    await appendLog('error', `تست اعلان سفارش ناموفق: ${friendly}`, effective);
    return { ok: false, message: friendly };
  }
}

function getTehranDateAndHour(now = new Date()): {
  dateStr: string;
  hour: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value || '00';
    const rawHour = Number.parseInt(get('hour'), 10);
    return {
      dateStr: `${get('year')}-${get('month')}-${get('day')}`,
      hour: Number.isFinite(rawHour) ? rawHour % 24 : 0,
    };
  } catch {
    return {
      dateStr: now.toISOString().slice(0, 10),
      hour: now.getUTCHours(),
    };
  }
}

export async function sendPartnerRequestNotificationToAdmin(user: {
  fullName: string;
  mobile: string;
  partnerRequest?: UserAccount['partnerRequest'];
}): Promise<void> {
  try {
    const db = await loadDb();
    const config = db.telegramBot;
    const token = (config.botToken || '').trim();
    const adminChatId = (config.adminChatId || '').trim();

    if (!config.notifyPartnerRequests || !token || !adminChatId) {
      return;
    }
    if (!token.includes(':') || !ADMIN_CHAT_ID_REGEX.test(adminChatId)) {
      await appendLog(
        'warning',
        'اعلان درخواست همکاری ارسال نشد: توکن ربات یا Admin Chat ID معتبر نیست.',
        config
      );
      return;
    }

    const agentRes = await prepareAgent(config, true);
    if (agentRes.error) {
      await appendLog(
        'warning',
        `اعلان درخواست همکاری ارسال نشد: ${agentRes.error}`,
        config
      );
      return;
    }

    const req = user.partnerRequest;
    const lines = [
      '🤝 درخواست همکاری جدید در کیس لاین',
      `👤 نام: ${user.fullName}`,
      `📱 موبایل: ${user.mobile}`,
      req?.shopName ? `🏪 نام فروشگاه: ${req.shopName}` : null,
      req?.city ? `📍 شهر: ${req.city}` : null,
      req?.description ? `📝 توضیحات: ${req.description}` : null,
      `🕒 زمان ثبت: ${formatIranDateTime(req?.requestedAt || new Date().toISOString())}`,
      'برای تایید یا رد درخواست، وارد تب «کاربران و همکاران» در پنل مدیریت شوید.',
    ].filter(Boolean) as string[];

    const { api } = await telegramApiCall<{ message_id?: number }>(
      token,
      'sendMessage',
      {
        chat_id: adminChatId,
        text: lines.join('\n'),
        disable_web_page_preview: true,
      },
      agentRes.agent,
      12000
    );

    if (!api.ok) {
      await appendLog(
        'warning',
        `اعلان درخواست همکاری ارسال نشد: ${translateSendMessageError(
          api.error_code,
          api.description,
          config
        )}`,
        config
      );
      return;
    }

    await appendLog(
      'success',
      `اعلان درخواست همکاری جدید (${user.fullName}) به تلگرام مدیر ارسال شد.`,
      config
    );
  } catch (err) {
    const friendly = translateNetworkError(err, true);
    await appendLog(
      'warning',
      `خطا در ارسال اعلان درخواست همکاری به تلگرام: ${friendly}`
    );
  }
}

async function telegramSendDocument(
  botToken: string,
  chatId: string,
  filename: string,
  fileBuffer: Buffer,
  caption: string,
  agent: https.Agent | undefined,
  timeoutMs = 30000
): Promise<TelegramApiResponse<{ message_id?: number }>> {
  const boundary = `----CaseLineBackup${randomBytes(12).toString('hex')}`;
  const safeFilename = filename.replace(/["\r\n]/g, '_');

  const parts: Buffer[] = [
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="chat_id"\r\n\r\n${chatId}\r\n`,
      'utf8'
    ),
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="caption"\r\n\r\n${caption}\r\n`,
      'utf8'
    ),
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="${safeFilename}"\r\nContent-Type: application/json\r\n\r\n`,
      'utf8'
    ),
    fileBuffer,
    Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'),
  ];
  const body = Buffer.concat(parts);

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: TELEGRAM_API_HOST,
        port: 443,
        path: `/bot${encodeURIComponent(botToken.trim())}/sendDocument`,
        method: 'POST',
        agent,
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf8');
            resolve(JSON.parse(raw) as TelegramApiResponse<{ message_id?: number }>);
          } catch {
            reject(new Error('پاسخ نامعتبر از سرور تلگرام دریافت شد.'));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('TIMEOUT'));
    });
    req.on('error', (err) => reject(err));
    req.write(body);
    req.end();
  });
}

let isBackupInFlight = false;

export async function sendDatabaseBackupToAdmin(
  overrideConfig?: Partial<TelegramBotConfig>,
  reason: 'manual' | 'auto' = 'manual'
): Promise<{ ok: boolean; message: string; lastBackupDate?: string }> {
  if (isBackupInFlight) {
    return {
      ok: false,
      message: 'یک بکاپ در حال ارسال است؛ لطفاً چند لحظه صبر کنید.',
    };
  }

  isBackupInFlight = true;
  try {
    const db = await loadDb();
    const effective: TelegramBotConfig = {
      ...db.telegramBot,
      ...overrideConfig,
      botToken: (overrideConfig?.botToken ?? db.telegramBot.botToken ?? '').trim(),
      adminChatId: (
        overrideConfig?.adminChatId ??
        db.telegramBot.adminChatId ??
        ''
      ).trim(),
      proxyUrl: (overrideConfig?.proxyUrl ?? db.telegramBot.proxyUrl ?? '').trim(),
      useDirectConnection:
        overrideConfig?.useDirectConnection ?? db.telegramBot.useDirectConnection,
    };

    if (!effective.botToken || !effective.botToken.includes(':')) {
      return {
        ok: false,
        message: 'لطفاً ابتدا توکن معتبر ربات تلگرام را وارد کنید.',
      };
    }
    if (!effective.adminChatId || !ADMIN_CHAT_ID_REGEX.test(effective.adminChatId)) {
      return {
        ok: false,
        message:
          'آیدی عددی چت مدیر (Admin Chat ID) معتبر نیست. مثلاً 123456789 یا برای گروه -1001234567890.',
      };
    }

    const agentRes = await prepareAgent(effective, true);
    if (agentRes.error) {
      await appendLog('error', `ارسال بکاپ دیتابیس ناموفق: ${agentRes.error}`, effective);
      return { ok: false, message: agentRes.error };
    }

    const { dateStr } = getTehranDateAndHour();
    const filename = `caseline-backup-${dateStr}.json`;
    const fileBuffer = Buffer.from(JSON.stringify(db, null, 2), 'utf8');
    const sizeKb = Math.max(1, Math.round(fileBuffer.length / 1024));
    const caption = [
      reason === 'auto'
        ? '🗄 بکاپ خودکار روزانه دیتابیس کیس لاین'
        : '🗄 بکاپ دستی دیتابیس کیس لاین',
      `🕒 زمان: ${formatIranDateTime(new Date().toISOString())}`,
      `📦 محصولات: ${db.products.length} | سفارش‌ها: ${db.orders.length} | کاربران: ${db.users.length}`,
      `💾 حجم فایل: ${sizeKb} کیلوبایت`,
    ].join('\n');

    const api = await telegramSendDocument(
      effective.botToken,
      effective.adminChatId,
      filename,
      fileBuffer,
      caption,
      agentRes.agent,
      35000
    );

    if (!api.ok) {
      const msg = translateSendMessageError(api.error_code, api.description, effective);
      await appendLog('error', `ارسال بکاپ دیتابیس ناموفق: ${msg}`, effective);
      return { ok: false, message: msg };
    }

    await mutateDb((draft) => {
      draft.telegramBot.lastBackupDate = dateStr;
    });

    await appendLog(
      'success',
      reason === 'auto'
        ? `بکاپ خودکار روزانه دیتابیس (${sizeKb} کیلوبایت) به تلگرام مدیر ارسال شد.`
        : `بکاپ دستی دیتابیس (${sizeKb} کیلوبایت) با موفقیت به تلگرام مدیر ارسال شد.`,
      effective
    );

    return {
      ok: true,
      message: `فایل بکاپ (${sizeKb} کیلوبایت) با موفقیت به تلگرام مدیر ارسال شد.`,
      lastBackupDate: dateStr,
    };
  } catch (err) {
    const friendly = translateNetworkError(err, true);
    await appendLog('error', `ارسال بکاپ دیتابیس ناموفق: ${friendly}`);
    return { ok: false, message: friendly };
  } finally {
    isBackupInFlight = false;
  }
}

let backupSchedulerTimer: NodeJS.Timeout | null = null;

export function startBackupScheduler(): void {
  if (backupSchedulerTimer) return;
  backupSchedulerTimer = setInterval(() => {
    void (async () => {
      try {
        const db = await loadDb();
        const cfg = db.telegramBot;
        if (
          !cfg.autoBackupEnabled ||
          !cfg.botToken?.trim() ||
          !cfg.adminChatId?.trim()
        ) {
          return;
        }
        const targetHour =
          typeof cfg.autoBackupHour === 'number' &&
          cfg.autoBackupHour >= 0 &&
          cfg.autoBackupHour <= 23
            ? Math.floor(cfg.autoBackupHour)
            : 3;
        const { dateStr, hour } = getTehranDateAndHour();
        if (hour === targetHour && cfg.lastBackupDate !== dateStr) {
          await sendDatabaseBackupToAdmin(undefined, 'auto');
        }
      } catch {
        // Ignore transient scheduler tick errors
      }
    })();
  }, 60_000);
  if (typeof backupSchedulerTimer.unref === 'function') {
    backupSchedulerTimer.unref();
  }
}

export function stopBackupScheduler(): void {
  if (backupSchedulerTimer) {
    clearInterval(backupSchedulerTimer);
    backupSchedulerTimer = null;
  }
}
