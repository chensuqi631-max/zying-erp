'use strict';
/**
 * sp-api.js —— Amazon SP-API 官方直连模块（零第三方依赖）
 *
 * 能力：
 *   1. 多账号 AES-256-GCM 本地加密存储（spapi-accounts.json + .spapi-acct.key，原子写 0600）
 *   2. LWA OAuth2 Token 单飞缓存（POST https://api.amazon.com/auth/o2/token，无 AWS SigV4）
 *   3. Listings Restrictions API (2021-08-01)：BG 门控五态检测，完全兼容现有 bgProbeMulti / bgCheck 口径
 *   4. Sellers API (v1)：marketplaceParticipations 连通性测试
 *   5. Catalog Items API (2022-04-01)：官方商品目录/BSR/变体关系查询
 *   6. Product Pricing API (v0)：官方竞品定价/BuyBox/卖家数查询（单次上限 20 ASIN）
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const zlib = require('zlib');

const SPAPI_MAX_BODY_BYTES = 5 * 1024 * 1024;
const SPAPI_MAX_DECOMPRESSED_BYTES = 10 * 1024 * 1024;

const DEFAULT_LWA_URL = 'https://api.amazon.com/auth/o2/token';
const DEFAULT_REGION_ENDPOINTS = Object.freeze({
  EU: 'https://sellingpartnerapi-eu.amazon.com',
  NA: 'https://sellingpartnerapi-na.amazon.com',
  FE: 'https://sellingpartnerapi-fe.amazon.com',
});

const VALID_PROVIDER_MODES = Object.freeze(['auto', 'spapi', 'zying']);

/** 官方站点与 Marketplace ID 映射表（uk/gb 同指向英国站点 A1F83G8C2ARO7P，Object.create(null) 隔离原型链） */
const REGION_SITES = Object.freeze(Object.assign(Object.create(null), {
  EU: Object.freeze(['uk', 'de', 'fr', 'it', 'es', 'nl', 'be', 'se', 'pl', 'ae', 'sa', 'in']),
  NA: Object.freeze(['us', 'ca', 'mx', 'br']),
  FE: Object.freeze(['au', 'jp', 'sg']),
}));

const MARKETPLACES = Object.freeze(Object.assign(Object.create(null), {
  // EU
  uk: Object.freeze({ site: 'uk', id: 'A1F83G8C2ARO7P', abbr: 'GB', region: 'EU', currency: 'GBP' }),
  gb: Object.freeze({ site: 'uk', id: 'A1F83G8C2ARO7P', abbr: 'GB', region: 'EU', currency: 'GBP' }),
  de: Object.freeze({ site: 'de', id: 'A1PA6795UKMFR9', abbr: 'DE', region: 'EU', currency: 'EUR' }),
  fr: Object.freeze({ site: 'fr', id: 'A13V1IB3VIYZZH', abbr: 'FR', region: 'EU', currency: 'EUR' }),
  it: Object.freeze({ site: 'it', id: 'APJ6JRA9NG5V4', abbr: 'IT', region: 'EU', currency: 'EUR' }),
  es: Object.freeze({ site: 'es', id: 'A1RKKUPIHCS9HS', abbr: 'ES', region: 'EU', currency: 'EUR' }),
  nl: Object.freeze({ site: 'nl', id: 'A1805IZSGTT6HS', abbr: 'NL', region: 'EU', currency: 'EUR' }),
  be: Object.freeze({ site: 'be', id: 'AMEN7PMS3EDWL', abbr: 'BE', region: 'EU', currency: 'EUR' }),
  se: Object.freeze({ site: 'se', id: 'A2NODRKZP88ZB9', abbr: 'SE', region: 'EU', currency: 'SEK' }),
  pl: Object.freeze({ site: 'pl', id: 'A1C3SOZRARQ6R3', abbr: 'PL', region: 'EU', currency: 'PLN' }),
  ae: Object.freeze({ site: 'ae', id: 'A2VIGQ35RCS4UG', abbr: 'AE', region: 'EU', currency: 'AED' }),
  sa: Object.freeze({ site: 'sa', id: 'A17E79C6D8DWNP', abbr: 'SA', region: 'EU', currency: 'SAR' }),
  in: Object.freeze({ site: 'in', id: 'A21TJRUUN4KGV', abbr: 'IN', region: 'EU', currency: 'INR' }),
  // NA
  us: Object.freeze({ site: 'us', id: 'ATVPDKIKX0DER', abbr: 'US', region: 'NA', currency: 'USD' }),
  ca: Object.freeze({ site: 'ca', id: 'A2EUQ1WTGCTBG2', abbr: 'CA', region: 'NA', currency: 'CAD' }),
  mx: Object.freeze({ site: 'mx', id: 'A1AM78C64UM0Y8', abbr: 'MX', region: 'NA', currency: 'MXN' }),
  br: Object.freeze({ site: 'br', id: 'A2Q3Y263D00KWC', abbr: 'BR', region: 'NA', currency: 'BRL' }),
  // FE
  au: Object.freeze({ site: 'au', id: 'A39IBJ37TRP1C6', abbr: 'AU', region: 'FE', currency: 'AUD' }),
  jp: Object.freeze({ site: 'jp', id: 'A1VC38T7YXB528', abbr: 'JP', region: 'FE', currency: 'JPY' }),
  sg: Object.freeze({ site: 'sg', id: 'A19VAU5U5O7RUS', abbr: 'SG', region: 'FE', currency: 'SGD' }),
}));

const MARKETPLACE_BY_ID = Object.freeze(
  Object.values(MARKETPLACES).reduce((acc, mp) => {
    if (!acc[mp.id]) acc[mp.id] = mp;
    return acc;
  }, Object.create(null))
);

/* ---------- 模块级共享 HTTP/HTTPS 连接池 ---------- */
const spHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 16,
  maxFreeSockets: 8,
  scheduling: 'lifo',
});
const spHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 16,
  maxFreeSockets: 8,
  scheduling: 'lifo',
});

function destroyAgent() {
  try { spHttpsAgent.destroy(); } catch (_) {}
  try { spHttpAgent.destroy(); } catch (_) {}
}

function isZlibSizeLimitError(e) {
  return !!(e && (
    e.code === 'ERR_BUFFER_TOO_LARGE' ||
    e.code === 'ERR_DECOMPRESS_TOO_LARGE' ||
    /maxOutputLength|cannot create a Buffer larger/i.test(String(e.message || ''))
  ));
}

function decodeSpBody(buf, encoding, opts) {
  if (!buf || !buf.length) return '';
  const enc = String(encoding || '').trim().toLowerCase();
  const o = opts || {};
  const maxOut = Math.max(1, Number(o.maxDecompressedBytes || o.maxOutputLength) || SPAPI_MAX_DECOMPRESSED_BYTES);
  const zOpts = { maxOutputLength: maxOut };
  try {
    if (enc.includes('br')) return zlib.brotliDecompressSync(buf, zOpts).toString('utf8');
    if (enc.includes('gzip') || enc.includes('x-gzip')) return zlib.gunzipSync(buf, zOpts).toString('utf8');
    if (enc.includes('deflate')) {
      try {
        return zlib.inflateSync(buf, zOpts).toString('utf8');
      } catch (eDef) {
        if (isZlibSizeLimitError(eDef)) throw eDef;
        return zlib.inflateRawSync(buf, zOpts).toString('utf8');
      }
    }
  } catch (e) {
    if (isZlibSizeLimitError(e)) {
      const err = new Error('decompressed body too large');
      err.code = 'ERR_DECOMPRESS_TOO_LARGE';
      throw err;
    }
    return buf.toString('utf8');
  }
  return buf.toString('utf8');
}

function spHttpRequest(params) {
  const p = params || {};
  return new Promise((resolve) => {
    let u = null;
    try { u = new URL(String(p.url || '')); } catch (_) {
      return resolve({ status: 0, headers: {}, text: '', error: 'bad url' });
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return resolve({ status: 0, headers: {}, text: '', error: 'unsupported protocol' });
    }
    const isHttps = u.protocol === 'https:';
    const mod = isHttps ? https : http;
    const agent = isHttps ? spHttpsAgent : spHttpAgent;
    const method = String(p.method || 'GET').toUpperCase();
    const ms = Math.max(50, Number(p.timeoutMs) || 15000);
    const maxBodyBytes = Math.max(1, Number(p.maxBodyBytes) || SPAPI_MAX_BODY_BYTES);
    const maxDecompressedBytes = Math.max(1, Number(p.maxDecompressedBytes) || SPAPI_MAX_DECOMPRESSED_BYTES);

    const reqHeaders = {};
    if (p.headers && typeof p.headers === 'object') {
      for (const [k, v] of Object.entries(p.headers)) {
        if (v == null) continue;
        // 防御性禁止发送 AWS SigV4 Authorization 头（SP-API 自 2023-10 已取消 SigV4）
        if (k.toLowerCase() === 'authorization' && /^AWS4-/i.test(String(v).trim())) continue;
        reqHeaders[k] = String(v);
      }
    }
    const hasAE = Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'accept-encoding');
    if (!hasAE) reqHeaders['Accept-Encoding'] = 'gzip, deflate, br';

    let bodyBuf = null;
    if (p.body != null && p.body !== '') {
      bodyBuf = Buffer.isBuffer(p.body) ? p.body : Buffer.from(String(p.body), 'utf8');
      const hasCL = Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'content-length');
      if (!hasCL) reqHeaders['Content-Length'] = String(bodyBuf.length);
    }

    let settled = false;
    let activeRes = null;
    let timer = null;
    const done = (val) => {
      if (settled) return;
      settled = true;
      if (timer) { clearTimeout(timer); timer = null; }
      resolve(val);
    };

    const req = mod.request({
      protocol: u.protocol,
      hostname: u.hostname,
      port: u.port || (isHttps ? 443 : 80),
      path: u.pathname + u.search,
      method,
      headers: reqHeaders,
      agent,
    }, (r) => {
      activeRes = r;
      r.on('error', (e) => {
        try { r.destroy(); } catch (_) {}
        done({ status: 0, headers: {}, text: '', error: String((e && e.message) || e) });
      });
      r.on('close', () => {
        if (!settled && !r.complete) {
          done({ status: 0, headers: r.headers || {}, text: '', error: 'response aborted' });
        }
      });
      if (settled) {
        try { r.destroy(); } catch (_) {}
        return;
      }
      const cl = Number(r.headers && r.headers['content-length']);
      if (Number.isFinite(cl) && cl > maxBodyBytes) {
        done({ status: 0, headers: r.headers || {}, text: '', error: 'body too large' });
        try { r.destroy(); } catch (_) {}
        try { req.destroy(); } catch (_) {}
        return;
      }
      const chunks = [];
      let totalBytes = 0;
      r.on('data', (c) => {
        if (settled) return;
        const b = Buffer.isBuffer(c) ? c : Buffer.from(c);
        totalBytes += b.length;
        if (totalBytes > maxBodyBytes) {
          done({ status: 0, headers: r.headers || {}, text: '', error: 'body too large' });
          try { r.destroy(); } catch (_) {}
          try { req.destroy(); } catch (_) {}
          return;
        }
        chunks.push(b);
      });
      r.on('end', () => {
        if (settled) return;
        const buf = chunks.length ? Buffer.concat(chunks) : Buffer.alloc(0);
        let text = '';
        try {
          text = decodeSpBody(buf, r.headers && r.headers['content-encoding'], { maxDecompressedBytes });
        } catch (eDec) {
          return done({
            status: 0,
            headers: r.headers || {},
            text: '',
            error: String((eDec && eDec.message) || 'decompressed body too large'),
          });
        }
        done({ status: r.statusCode || 0, headers: r.headers || {}, text, error: null });
      });
    });

    timer = setTimeout(() => {
      try { if (activeRes) activeRes.destroy(); } catch (_) {}
      try { req.destroy(); } catch (_) {}
      done({ status: 0, headers: {}, text: '', error: 'timeout' });
    }, ms);
    if (timer.unref) timer.unref();

    req.on('error', (e) => done({ status: 0, headers: {}, text: '', error: String((e && e.message) || e) }));
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

function getMarketplace(site) {
  const k = String(site || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(MARKETPLACES, k) ? MARKETPLACES[k] : null;
}

function maskClientId(cid) {
  const s = String(cid || '').trim();
  if (!s) return '';
  if (s.length > 10) return s.slice(0, 5) + '***' + s.slice(-4);
  if (s.length > 4) return s.slice(0, 2) + '***' + s.slice(-2);
  return '***';
}

function redactSecrets(text, secrets) {
  let out = String(text == null ? '' : text);
  if (!out) return out;
  for (const sec of (secrets || [])) {
    if (sec && typeof sec === 'string' && sec.length >= 4) {
      out = out.split(sec).join('[REDACTED]');
    }
  }
  return out;
}

function parseRetryAfterMs(headerVal, fallbackMs) {
  const fb = fallbackMs === undefined ? null : fallbackMs;
  if (headerVal != null) {
    const s = String(headerVal).trim();
    if (!s) return fb;
    const num = Number(s);
    if (Number.isFinite(num) && num >= 0) {
      return Math.min(5000, Math.max(20, Math.round(num * 1000)));
    }
    const dt = Date.parse(s);
    if (Number.isFinite(dt)) {
      const diff = dt - Date.now();
      if (diff > 0) return Math.min(5000, diff);
    }
  }
  return fb;
}

function parseJsonSafe(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch (_) { return null; }
}

function extractSpError(json, status, text) {
  if (json && Array.isArray(json.errors) && json.errors.length) {
    const e0 = json.errors[0] || {};
    const parts = [];
    if (e0.code) parts.push(String(e0.code));
    if (e0.message) parts.push(String(e0.message));
    if (parts.length) return parts.join(': ');
  }
  if (json && (json.error_description || json.error || json.message)) {
    return String(json.error_description || json.message || json.error);
  }
  if (status) return 'HTTP ' + status + (text ? (': ' + String(text).slice(0, 120)) : '');
  return 'SP-API 请求失败';
}

function normalizeSitesForRegion(sites, region) {
  const reg = String(region || '').trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(REGION_SITES, reg)) {
    throw new Error('不支持的地区: ' + reg + '（仅支持 EU / NA / FE）');
  }
  const rawList = Array.isArray(sites) ? sites : (typeof sites === 'string' ? sites.split(/[,\s]+/) : []);
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    const s = String(item || '').trim().toLowerCase();
    if (!s) continue;
    const mp = getMarketplace(s);
    if (!mp) throw new Error('不支持的站点代码: ' + s);
    if (mp.region !== reg) throw new Error('站点 ' + mp.site + ' 属于 ' + mp.region + ' 区，不属于所选地区 ' + reg);
    if (!seen.has(mp.site)) {
      seen.add(mp.site);
      out.push(mp.site);
    }
  }
  if (!out.length) throw new Error('请至少选择一个属于 ' + reg + ' 区的站点');
  return out;
}

function createSpApiClient(options) {
  const opts = options || {};
  const dataDir = opts.dataDir || process.env.ZYING_DATA || path.join(os.homedir(), '.zying-erp', 'data');
  const FILE = path.join(dataDir, 'spapi-accounts.json');
  const KEY_FILE = path.join(dataDir, '.spapi-acct.key');
  const lwaUrl = String(opts.lwaUrl || DEFAULT_LWA_URL);
  const regionEndpoints = Object.assign(Object.create(null), DEFAULT_REGION_ENDPOINTS, opts.regionEndpoints || {});
  const defaultTimeoutMs = Math.max(100, Number(opts.defaultTimeoutMs) || 15000);
  const defaultMaxBodyBytes = Math.max(1, Number(opts.maxBodyBytes) || SPAPI_MAX_BODY_BYTES);
  const defaultMaxDecompressedBytes = Math.max(1, Number(opts.maxDecompressedBytes) || SPAPI_MAX_DECOMPRESSED_BYTES);
  const defaultThrottleMs = opts.throttleMs != null ? Math.max(0, Number(opts.throttleMs)) : 120;
  const retryBaseMs = opts.retryBaseMs != null ? Math.max(5, Number(opts.retryBaseMs)) : 350;

  const tokenCache = new Map();     // accountId -> { accessToken, expiresAt }
  const tokenInflight = new Map();  // accountId -> Promise<string>
  const tokenEpoch = new Map();     // accountId -> number（凭证变更/清除代际号，防旧 inflight 回写）
  let globalTokenEpoch = 0;

  /* ---------- AES-256-GCM 密钥与加解密 ---------- */
  function getKey() {
    try {
      const b = fs.readFileSync(KEY_FILE);
      if (b.length !== 32) {
        throw new Error('SP-API 密钥文件损坏（期望 32 字节，实际 ' + b.length + ' 字节），拒绝自动覆盖以防已有凭证失效');
      }
      return b;
    } catch (e) {
      if (!e || e.code !== 'ENOENT') throw e;
    }
    fs.mkdirSync(dataDir, { recursive: true });
    const k = crypto.randomBytes(32);
    try {
      fs.writeFileSync(KEY_FILE, k, { flag: 'wx', mode: 0o600 });
      try { fs.chmodSync(KEY_FILE, 0o600); } catch (_) {}
      return k;
    } catch (eWrite) {
      if (eWrite && eWrite.code === 'EEXIST') {
        const existing = fs.readFileSync(KEY_FILE);
        if (existing.length !== 32) {
          throw new Error('SP-API 密钥文件损坏（期望 32 字节，实际 ' + existing.length + ' 字节）');
        }
        return existing;
      }
      throw eWrite;
    }
  }

  function encryptSecret(plain) {
    const iv = crypto.randomBytes(12);
    const c = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
    const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64');
  }

  function decryptSecret(b64) {
    const b = Buffer.from(String(b64 || ''), 'base64');
    if (b.length < 29) throw new Error('SP-API 密文损坏');
    const iv = b.subarray(0, 12);
    const tag = b.subarray(12, 28);
    const ct = b.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
  }

  /* ---------- 原子读写存储 ---------- */
  function loadDb() {
    try {
      const raw = fs.readFileSync(FILE, 'utf8');
      const j = JSON.parse(raw);
      if (j && typeof j === 'object' && Array.isArray(j.accounts)) {
        const pm = VALID_PROVIDER_MODES.includes(j.providerMode) ? j.providerMode : 'auto';
        return { providerMode: pm, accounts: j.accounts };
      }
    } catch (_) {}
    return { providerMode: 'auto', accounts: [] };
  }

  function saveDb(db) {
    fs.mkdirSync(dataDir, { recursive: true });
    const payload = JSON.stringify({
      providerMode: VALID_PROVIDER_MODES.includes(db.providerMode) ? db.providerMode : 'auto',
      accounts: Array.isArray(db.accounts) ? db.accounts : [],
    }, null, 2);
    const tmp = FILE + '.write.' + process.pid + '.' + Date.now() + '.' + crypto.randomBytes(4).toString('hex');
    try {
      fs.writeFileSync(tmp, payload, { encoding: 'utf8', mode: 0o600 });
      try { fs.chmodSync(tmp, 0o600); } catch (_) {}
      fs.renameSync(tmp, FILE);
      try { fs.chmodSync(FILE, 0o600); } catch (_) {}
    } finally {
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch (_) {}
    }
    return db;
  }

  function sanitizeAccount(a) {
    return {
      id: a.id,
      label: a.label,
      sellerId: a.sellerId,
      region: a.region,
      sites: Array.isArray(a.sites) ? a.sites.slice() : [],
      enabled: a.enabled !== false,
      clientIdPreview: a.clientIdPreview || '',
      hasClientId: !!a.clientIdEnc,
      hasSecret: !!a.clientSecretEnc,
      hasRefreshToken: !!a.refreshTokenEnc,
      createdAt: a.createdAt || null,
      updatedAt: a.updatedAt || null,
      lastTestAt: a.lastTestAt || null,
      lastOkAt: a.lastOkAt || null,
      lastErr: a.lastErr || null,
    };
  }

  function getEnvProviderMode() {
    const envVal = String(process.env.ZYING_BG_PROVIDER || '').trim().toLowerCase();
    return VALID_PROVIDER_MODES.includes(envVal) ? envVal : null;
  }

  function getProviderMode() {
    const envMode = getEnvProviderMode();
    if (envMode) return envMode;
    return loadDb().providerMode;
  }

  function setProviderMode(mode) {
    const m = String(mode || '').trim().toLowerCase();
    if (!VALID_PROVIDER_MODES.includes(m)) {
      throw new Error('不支持的 BG 模式: ' + mode + '（仅支持 auto / spapi / zying）');
    }
    const db = loadDb();
    db.providerMode = m;
    saveDb(db);
    return {
      providerMode: getProviderMode(),
      storedProviderMode: m,
      envProviderMode: getEnvProviderMode(),
    };
  }

  function clearTokenCache(accountId) {
    if (accountId) {
      const id = String(accountId);
      tokenEpoch.set(id, (tokenEpoch.get(id) || 0) + 1);
      tokenCache.delete(id);
      tokenInflight.delete(id);
    } else {
      globalTokenEpoch++;
      tokenCache.clear();
      tokenInflight.clear();
    }
  }

  function listAccounts() {
    const db = loadDb();
    return {
      providerMode: getProviderMode(),
      storedProviderMode: db.providerMode,
      envProviderMode: getEnvProviderMode(),
      accounts: db.accounts.map(sanitizeAccount),
    };
  }

  function getRawAccount(accountId) {
    const id = String(accountId || '').trim();
    const db = loadDb();
    const hit = db.accounts.find((a) => a.id === id);
    if (!hit) throw new Error('SP-API 账号不存在: ' + id);
    return hit;
  }

  function upsertAccount(input) {
    const p = input || {};
    const db = loadDb();
    const idIn = p.id != null ? String(p.id).trim() : '';
    const existing = idIn ? db.accounts.find((a) => a.id === idIn) : null;
    if (idIn && !existing) throw new Error('SP-API 账号不存在: ' + idIn);

    const sellerId = String(p.sellerId != null ? p.sellerId : (existing ? existing.sellerId : '')).trim();
    if (!sellerId || !/^[A-Za-z0-9]{6,32}$/.test(sellerId)) {
      throw new Error('Seller ID 格式不合法（需为 6~32 位字母/数字，如 A1BCDEF2345678）');
    }

    const region = String(p.region != null ? p.region : (existing ? existing.region : '')).trim().toUpperCase();
    const sites = normalizeSitesForRegion(p.sites != null ? p.sites : (existing ? existing.sites : []), region);

    const labelRaw = p.label != null ? String(p.label).trim() : (existing ? existing.label : '');
    const label = (labelRaw || (region + ' 店铺 ' + sellerId.slice(-4))).slice(0, 60);
    const enabled = p.enabled !== undefined ? !!p.enabled : (existing ? existing.enabled !== false : true);

    const cidIn = p.clientId != null ? String(p.clientId).trim() : '';
    const csecIn = p.clientSecret != null ? String(p.clientSecret).trim() : '';
    const rtokIn = p.refreshToken != null ? String(p.refreshToken).trim() : '';

    if (!existing) {
      if (!cidIn) throw new Error('LWA Client ID 不能为空');
      if (!csecIn) throw new Error('LWA Client Secret 不能为空');
      if (!rtokIn) throw new Error('LWA Refresh Token 不能为空');
    }

    const nowIso = new Date().toISOString();
    if (existing) {
      existing.label = label;
      existing.sellerId = sellerId;
      existing.region = region;
      existing.sites = sites;
      existing.enabled = enabled;
      if (cidIn) {
        existing.clientIdEnc = encryptSecret(cidIn);
        existing.clientIdPreview = maskClientId(cidIn);
      }
      if (csecIn) existing.clientSecretEnc = encryptSecret(csecIn);
      if (rtokIn) existing.refreshTokenEnc = encryptSecret(rtokIn);
      existing.updatedAt = nowIso;
      existing.lastErr = null;
      saveDb(db);
      clearTokenCache(existing.id);
      return { ok: true, id: existing.id, updated: true, account: sanitizeAccount(existing) };
    }

    const newId = 'sp_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex');
    const acct = {
      id: newId,
      label,
      sellerId,
      region,
      sites,
      enabled,
      clientIdEnc: encryptSecret(cidIn),
      clientSecretEnc: encryptSecret(csecIn),
      refreshTokenEnc: encryptSecret(rtokIn),
      clientIdPreview: maskClientId(cidIn),
      createdAt: nowIso,
      updatedAt: nowIso,
      lastTestAt: null,
      lastOkAt: null,
      lastErr: null,
    };
    db.accounts.push(acct);
    saveDb(db);
    clearTokenCache(newId);
    return { ok: true, id: newId, updated: false, account: sanitizeAccount(acct) };
  }

  function removeAccount(accountId) {
    const id = String(accountId || '').trim();
    const db = loadDb();
    const idx = db.accounts.findIndex((a) => a.id === id);
    if (idx < 0) throw new Error('SP-API 账号不存在: ' + id);
    const [removed] = db.accounts.splice(idx, 1);
    saveDb(db);
    clearTokenCache(id);
    return { ok: true, removed: removed.id, label: removed.label };
  }

  function markTestResult(accountId, okFlag, errMsg) {
    const db = loadDb();
    const acct = db.accounts.find((a) => a.id === accountId);
    if (!acct) return;
    const ts = new Date().toISOString();
    acct.lastTestAt = ts;
    if (okFlag) {
      acct.lastOkAt = ts;
      acct.lastErr = null;
    } else {
      acct.lastErr = String(errMsg || '连接测试失败').slice(0, 200);
    }
    saveDb(db);
  }

  /* ---------- LWA Token 单飞缓存 ---------- */
  function decryptAccountSecrets(acct) {
    return {
      clientId: decryptSecret(acct.clientIdEnc),
      clientSecret: decryptSecret(acct.clientSecretEnc),
      refreshToken: decryptSecret(acct.refreshTokenEnc),
    };
  }

  async function getAccessToken(accountId, callOpts) {
    const id = String(accountId || '').trim();
    const o = callOpts || {};
    const forceRefresh = !!o.forceRefresh;

    if (!forceRefresh) {
      const cached = tokenCache.get(id);
      if (cached && cached.accessToken && (cached.expiresAt - Date.now()) > 60 * 1000) {
        return cached.accessToken;
      }
    }

    if (tokenInflight.has(id)) {
      return tokenInflight.get(id);
    }

    const gen = tokenEpoch.get(id) || 0;
    const gGen = globalTokenEpoch;

    const p = (async () => {
      const acct = getRawAccount(id);
      const sec = decryptAccountSecrets(acct);
      const secretList = [sec.clientSecret, sec.refreshToken];
      const formBody = new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: sec.refreshToken,
        client_id: sec.clientId,
        client_secret: sec.clientSecret,
      }).toString();

      const resp = await spHttpRequest({
        url: lwaUrl,
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'Accept': 'application/json',
          'User-Agent': 'zying-erp-spapi/1.0 (Language=Node.js)',
        },
        body: formBody,
        timeoutMs: Number(o.timeoutMs) || defaultTimeoutMs,
        maxBodyBytes: Number(o.maxBodyBytes) || defaultMaxBodyBytes,
        maxDecompressedBytes: Number(o.maxDecompressedBytes) || defaultMaxDecompressedBytes,
      });

      if (resp.error) {
        throw new Error('LWA 请求失败: ' + redactSecrets(resp.error, secretList));
      }
      const safeText = redactSecrets(resp.text, secretList);
      const json = parseJsonSafe(safeText);
      if (resp.status !== 200 || !json || !json.access_token) {
        const msg = redactSecrets(extractSpError(json, resp.status, safeText), secretList);
        const err = new Error('LWA 换取令牌失败: ' + msg);
        err.httpStatus = resp.status;
        throw err;
      }
      const expiresIn = Math.max(60, Number(json.expires_in) || 3600);
      if ((tokenEpoch.get(id) || 0) === gen && globalTokenEpoch === gGen) {
        tokenCache.set(id, {
          accessToken: String(json.access_token),
          expiresAt: Date.now() + expiresIn * 1000,
        });
      }
      return String(json.access_token);
    })();

    tokenInflight.set(id, p);
    try {
      return await p;
    } finally {
      if (tokenInflight.get(id) === p) tokenInflight.delete(id);
    }
  }

  /* ---------- SP-API 请求封装（401/403 换 token 重试 1 次；429/503 退避重试 2 次；含跨重试总 deadline） ---------- */
  async function spApiRequest(accountId, method, apiPath, queryObj, callOpts) {
    const o = callOpts || {};
    const acct = getRawAccount(accountId);
    const base = regionEndpoints[acct.region];
    if (!base) throw new Error('未知地区端点: ' + acct.region);

    const qs = queryObj ? new URLSearchParams(queryObj).toString() : '';
    const fullUrl = base.replace(/\/+$/, '') + apiPath + (qs ? ('?' + qs) : '');

    let authRetried = false;
    let needForceRefresh = false;
    let rateRetries = 0;
    const t0 = Date.now();
    const reqTimeoutMs = Math.max(50, Number(o.timeoutMs) || defaultTimeoutMs);
    const totalBudgetMs = Number(o.totalTimeoutMs) > 0
      ? Math.max(50, Number(o.totalTimeoutMs))
      : Math.min(45000, Math.max(reqTimeoutMs * 2, 30000));
    const deadline = t0 + totalBudgetMs;

    for (;;) {
      const remainBeforeTok = deadline - Date.now();
      if (remainBeforeTok <= 0) {
        return { status: 0, headers: {}, json: null, text: '', error: 'timeout', ms: Date.now() - t0 };
      }

      const doForce = needForceRefresh && !o._skipForce;
      needForceRefresh = false;
      let token = '';
      try {
        token = await getAccessToken(acct.id, { forceRefresh: doForce, timeoutMs: Math.min(reqTimeoutMs, remainBeforeTok) });
      } catch (eTok) {
        return {
          status: eTok.httpStatus || 0,
          headers: {},
          json: null,
          text: '',
          error: String((eTok && eTok.message) || eTok),
          ms: Date.now() - t0,
        };
      }

      const remainBeforeReq = deadline - Date.now();
      if (remainBeforeReq <= 0) {
        return { status: 0, headers: {}, json: null, text: '', error: 'timeout', ms: Date.now() - t0 };
      }

      const resp = await spHttpRequest({
        url: fullUrl,
        method,
        headers: {
          'x-amz-access-token': token,
          'Accept': 'application/json',
          'User-Agent': 'zying-erp-spapi/1.0 (Language=Node.js)',
        },
        body: o.body || null,
        timeoutMs: Math.min(reqTimeoutMs, remainBeforeReq),
        maxBodyBytes: Number(o.maxBodyBytes) || defaultMaxBodyBytes,
        maxDecompressedBytes: Number(o.maxDecompressedBytes) || defaultMaxDecompressedBytes,
      });

      if (resp.error) {
        return {
          status: 0,
          headers: resp.headers || {},
          json: null,
          text: '',
          error: redactSecrets(resp.error, [token]),
          ms: Date.now() - t0,
        };
      }

      // 401 / 403：可能是 access_token 过期，清缓存强制换一次 token 重试 1 次
      if ((resp.status === 401 || resp.status === 403) && !authRetried) {
        authRetried = true;
        needForceRefresh = true;
        clearTokenCache(acct.id);
        continue;
      }

      // 429 / 503：读取 Retry-After 或指数退避 + 抖动，最多重试 2 次（不超总 deadline）
      if ((resp.status === 429 || resp.status === 503) && rateRetries < 2) {
        const remainBeforeWait = deadline - Date.now();
        if (remainBeforeWait <= 20) {
          return { status: 0, headers: resp.headers || {}, json: null, text: '', error: 'timeout', ms: Date.now() - t0 };
        }
        rateRetries++;
        const fallback = retryBaseMs * Math.pow(2, rateRetries - 1) + Math.floor(Math.random() * Math.min(80, retryBaseMs));
        const waitMs = parseRetryAfterMs(resp.headers && resp.headers['retry-after'], fallback);
        if (waitMs >= remainBeforeWait) {
          return { status: 0, headers: resp.headers || {}, json: null, text: '', error: 'timeout', ms: Date.now() - t0 };
        }
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      const safeText = redactSecrets(resp.text, [token]);
      const json = parseJsonSafe(safeText);
      return {
        status: resp.status,
        headers: resp.headers || {},
        json,
        text: safeText,
        error: null,
        ms: Date.now() - t0,
      };
    }
  }

  /* ---------- 1) testConnection ---------- */
  async function testConnection(accountId, callOpts) {
    const id = String(accountId || '').trim();
    const t0 = Date.now();
    try {
      const acct = getRawAccount(id);
      clearTokenCache(acct.id);
      await getAccessToken(acct.id, Object.assign({ forceRefresh: true }, callOpts || {}));
      const r = await spApiRequest(acct.id, 'GET', '/sellers/v1/marketplaceParticipations', null, callOpts);
      if (r.error || r.status !== 200 || !r.json) {
        const msg = r.error || extractSpError(r.json, r.status, r.text);
        markTestResult(acct.id, false, msg);
        return { ok: false, ms: Date.now() - t0, marketplaces: [], error: msg };
      }
      const payload = Array.isArray(r.json.payload) ? r.json.payload : [];
      const marketplaces = payload.map((entry) => {
        const m = (entry && entry.marketplace) || {};
        const part = (entry && entry.participation) || {};
        const known = MARKETPLACE_BY_ID[String(m.id || '')] || null;
        return {
          id: m.id || null,
          site: known ? known.site : null,
          abbr: known ? known.abbr : (m.countryCode || null),
          countryCode: m.countryCode || null,
          name: m.name || null,
          domainName: m.domainName || null,
          isParticipating: part.isParticipating !== false,
          hasSuspendedListings: !!part.hasSuspendedListings,
        };
      });
      markTestResult(acct.id, true, null);
      return { ok: true, ms: Date.now() - t0, marketplaces, error: null };
    } catch (e) {
      const msg = String((e && e.message) || e).slice(0, 200);
      try { markTestResult(id, false, msg); } catch (_) {}
      return { ok: false, ms: Date.now() - t0, marketplaces: [], error: msg };
    }
  }

  /* ---------- 2) getListingsRestrictions ---------- */
  async function getListingsRestrictions(accountId, asin, site, callOpts) {
    const o = callOpts || {};
    const t0 = Date.now();
    const asinU = String(asin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(asinU)) {
      return { ok: false, status: 'ERROR', error: 'asin 不合法', accountDisabled: false, ms: 0, reasons: [], approvalLinks: [] };
    }
    const mp = getMarketplace(site);
    if (!mp) {
      return { ok: false, status: 'ERROR', error: '不支持的站点: ' + site, accountDisabled: false, ms: 0, reasons: [], approvalLinks: [] };
    }
    let acct;
    try {
      acct = getRawAccount(accountId);
    } catch (e) {
      return { ok: false, status: 'ERROR', error: String(e.message || e), accountDisabled: false, ms: Date.now() - t0, reasons: [], approvalLinks: [] };
    }
    if (acct.region !== mp.region) {
      return {
        ok: false,
        status: 'ERROR',
        error: '账号地区(' + acct.region + ')与站点(' + mp.site + '/' + mp.region + ')不匹配',
        accountDisabled: false,
        ms: Date.now() - t0,
        reasons: [],
        approvalLinks: [],
      };
    }

    const conditionType = String(o.conditionType || 'new_new').trim() || 'new_new';
    const r = await spApiRequest(
      acct.id,
      'GET',
      '/listings/2021-08-01/restrictions',
      {
        asin: asinU,
        sellerId: acct.sellerId,
        marketplaceIds: mp.id,
        conditionType,
      },
      o
    );

    if (r.error) {
      return {
        ok: false,
        status: 'ERROR',
        error: r.error,
        accountDisabled: r.status === 401 || r.status === 403,
        ms: Date.now() - t0,
        reasons: [],
        approvalLinks: [],
      };
    }

    if (r.status === 200 && r.json && Array.isArray(r.json.restrictions)) {
      if (r.json.restrictions.length === 0) {
        return {
          ok: true,
          status: 'OK',
          error: null,
          accountDisabled: false,
          ms: Date.now() - t0,
          reasons: [],
          approvalLinks: [],
          raw: r.json,
        };
      }
      const codes = new Set();
      const reasons = [];
      const linkSet = new Set();
      for (const rest of r.json.restrictions) {
        const rList = Array.isArray(rest && rest.reasons) ? rest.reasons : [];
        for (const rsn of rList) {
          if (!rsn || typeof rsn !== 'object') continue;
          const code = String(rsn.reasonCode || '').trim().toUpperCase();
          if (code) codes.add(code);
          reasons.push({
            reasonCode: code || null,
            message: rsn.message != null ? String(rsn.message) : null,
          });
          const links = Array.isArray(rsn.links) ? rsn.links : [];
          for (const lk of links) {
            if (lk && lk.resource) linkSet.add(String(lk.resource));
          }
        }
      }
      let status = 'NOT_ELIGIBLE';
      if (codes.has('NOT_ELIGIBLE')) status = 'NOT_ELIGIBLE';
      else if (codes.has('ASIN_NOT_FOUND')) status = 'ASIN_NOT_FOUND';
      else if (codes.has('APPROVAL_REQUIRED')) status = 'APPROVAL_REQUIRED';
      else status = 'NOT_ELIGIBLE';

      return {
        ok: true,
        status,
        error: null,
        accountDisabled: false,
        ms: Date.now() - t0,
        reasons,
        approvalLinks: Array.from(linkSet),
        raw: r.json,
      };
    }

    if (r.status === 404) {
      const errTxt = (r.json ? JSON.stringify(r.json) : '') + ' ' + String(r.text || '');
      if (/ASIN_NOT_FOUND/i.test(errTxt)) {
        return {
          ok: true,
          status: 'ASIN_NOT_FOUND',
          error: null,
          accountDisabled: false,
          ms: Date.now() - t0,
          reasons: [],
          approvalLinks: [],
          raw: r.json,
        };
      }
    }

    const msg = extractSpError(r.json, r.status, r.text);
    return {
      ok: false,
      status: 'ERROR',
      error: msg,
      accountDisabled: r.status === 401 || r.status === 403,
      ms: Date.now() - t0,
      reasons: [],
      approvalLinks: [],
    };
  }

  /* ---------- 3) virtualAccounts ---------- */
  function virtualAccounts() {
    const db = loadDb();
    const out = [];
    const abbrCount = new Map();
    for (const acct of db.accounts) {
      if (!acct || acct.enabled === false) continue;
      const sites = Array.isArray(acct.sites) ? acct.sites : [];
      for (const s of sites) {
        const mp = getMarketplace(s);
        if (!mp || mp.region !== acct.region) continue;
        const baseAbbr = mp.abbr;
        const seq = (abbrCount.get(baseAbbr) || 0) + 1;
        abbrCount.set(baseAbbr, seq);
        const abbr = seq === 1 ? baseAbbr : (baseAbbr + '#' + seq);
        out.push({
          id: 'spapi:' + acct.id + ':' + mp.site,
          provider: 'spapi',
          accountId: acct.id,
          sellerId: acct.sellerId,
          region: acct.region,
          site: mp.site,
          abbr,
          name: acct.label + ' (' + abbr + '·SP-API)',
          usable: true,
        });
      }
    }
    return out;
  }

  function parseVirtualId(virtualId) {
    const raw = String(virtualId || '').trim();
    if (!raw.startsWith('spapi:')) return null;
    const parts = raw.split(':');
    if (parts.length < 3) return null;
    const site = parts[parts.length - 1];
    const accountId = parts.slice(1, parts.length - 1).join(':');
    if (!accountId || !site) return null;
    return { accountId, site };
  }

  /* ---------- 4) bgCheck & bgProbeMulti ---------- */
  async function bgCheck(virtualId, asin, callOpts) {
    const parsed = parseVirtualId(virtualId);
    if (!parsed) {
      return {
        ok: false,
        status: 'ERROR',
        message: '无效的 SP-API 虚拟店铺 ID: ' + virtualId,
        error: '无效的 SP-API 虚拟店铺 ID: ' + virtualId,
        accountDisabled: false,
        ms: 0,
        provider: 'spapi',
        reasons: [],
        approvalLinks: [],
      };
    }
    const r = await getListingsRestrictions(parsed.accountId, asin, parsed.site, callOpts);
    return {
      ok: r.ok,
      status: r.status,
      message: r.error || null,
      error: r.error || null,
      accountDisabled: !!r.accountDisabled,
      ms: r.ms,
      provider: 'spapi',
      reasons: r.reasons || [],
      approvalLinks: r.approvalLinks || [],
      raw: r.raw,
    };
  }

  async function bgProbeMulti(asin, virtualIds, callOpts) {
    const o = callOpts || {};
    const asinU = String(asin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(asinU)) throw new Error('asin 不合法');

    const all = virtualAccounts();
    let list = [];
    if (Array.isArray(virtualIds) && virtualIds.length) {
      const byId = new Map(all.map((a) => [a.id, a]));
      list = virtualIds.map((vid) => {
        const key = String(vid || '');
        const hit = byId.get(key);
        if (hit) return hit;
        const parsed = parseVirtualId(key);
        const mp = parsed ? getMarketplace(parsed.site) : null;
        return {
          id: key,
          provider: 'spapi',
          accountId: parsed ? parsed.accountId : null,
          site: mp ? mp.site : (parsed ? parsed.site : null),
          abbr: mp ? mp.abbr : null,
          name: null,
          usable: false,
        };
      });
    } else {
      list = all;
    }

    const conc = Math.max(1, Math.min(5, Number(o.concurrency) || 3));
    const throttle = o.throttleMs != null ? Math.max(0, Number(o.throttleMs)) : defaultThrottleMs;
    const out = new Array(list.length);
    let cursor = 0;

    const worker = async () => {
      for (;;) {
        const i = cursor++;
        if (i >= list.length) return;
        const a = list[i];
        const t0 = Date.now();
        try {
          const r = await bgCheck(a.id, asinU, o);
          out[i] = {
            aid: a.id,
            abbr: a.abbr || null,
            name: a.name || null,
            status: r.ok ? r.status : 'ERROR',
            error: r.ok ? null : (r.error || r.message || '检测失败'),
            accountDisabled: !r.ok && !!r.accountDisabled,
            usable: a.usable,
            ms: Date.now() - t0,
            provider: 'spapi',
            reasons: Array.isArray(r.reasons) ? r.reasons : [],
            approvalLinks: Array.isArray(r.approvalLinks) ? r.approvalLinks : [],
          };
        } catch (e) {
          out[i] = {
            aid: a.id,
            abbr: a.abbr || null,
            name: a.name || null,
            status: 'ERROR',
            error: String((e && e.message) || e).slice(0, 160),
            accountDisabled: false,
            usable: a.usable,
            ms: Date.now() - t0,
            provider: 'spapi',
            reasons: [],
            approvalLinks: [],
          };
        }
        if (throttle > 0 && cursor < list.length) {
          await new Promise((res) => setTimeout(res, throttle));
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(conc, list.length) }, worker));
    return out.filter(Boolean);
  }

  function pickAccountForSite(accountId, mp) {
    if (accountId) {
      const acct = getRawAccount(accountId);
      if (acct.region !== mp.region) {
        throw new Error('所选账号地区(' + acct.region + ')与站点(' + mp.site + '/' + mp.region + ')不匹配');
      }
      return acct;
    }
    const db = loadDb();
    const enabled = db.accounts.filter((a) => a && a.enabled !== false && a.region === mp.region);
    const exact = enabled.find((a) => Array.isArray(a.sites) && a.sites.includes(mp.site));
    const pick = exact || enabled[0] || null;
    if (!pick) throw new Error('没有适用于 ' + mp.site.toUpperCase() + '(' + mp.region + ') 站点的已启用 SP-API 账号');
    return pick;
  }

  /* ---------- 5) getCatalogItem ---------- */
  async function getCatalogItem(accountId, asin, site, callOpts) {
    const t0 = Date.now();
    const asinU = String(asin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(asinU)) throw new Error('asin 不合法');
    const mp = getMarketplace(site);
    if (!mp) throw new Error('不支持的站点: ' + site);
    const acct = pickAccountForSite(accountId, mp);

    const r = await spApiRequest(
      acct.id,
      'GET',
      '/catalog/2022-04-01/items/' + encodeURIComponent(asinU),
      {
        marketplaceIds: mp.id,
        includedData: 'summaries,images,salesRanks,dimensions,identifiers,relationships',
      },
      callOpts
    );

    if (r.error || r.status !== 200 || !r.json) {
      const msg = r.error || extractSpError(r.json, r.status, r.text);
      return { ok: false, asin: asinU, site: mp.site, error: msg, httpStatus: r.status, ms: Date.now() - t0 };
    }

    const j = r.json;
    const pickMp = (arr) => {
      if (!Array.isArray(arr) || !arr.length) return null;
      return arr.find((x) => x && x.marketplaceId === mp.id) || arr[0];
    };

    const sum = pickMp(j.summaries) || {};
    const imgEntry = pickMp(j.images) || {};
    const imgList = Array.isArray(imgEntry.images) ? imgEntry.images : [];
    const mainImgs = imgList.filter((im) => im && String(im.variant || '').toUpperCase() === 'MAIN' && im.link);
    mainImgs.sort((a, b) => (Number(b.width) || 0) - (Number(a.width) || 0));
    const mainImage = (mainImgs[0] && mainImgs[0].link) || (imgList[0] && imgList[0].link) || null;

    const srEntry = pickMp(j.salesRanks) || {};
    const dgRanks = Array.isArray(srEntry.displayGroupRanks) ? srEntry.displayGroupRanks : [];
    const clRanks = Array.isArray(srEntry.classificationRanks) ? srEntry.classificationRanks : [];
    const bsr = [];
    for (const d of dgRanks) {
      const rk = Number(d && d.rank);
      if (Number.isFinite(rk) && rk > 0) {
        bsr.push({ rank: rk, cat: d.title || d.websiteDisplayGroup || null, type: 'displayGroup', main: true });
      }
    }
    for (const c of clRanks) {
      const rk = Number(c && c.rank);
      if (Number.isFinite(rk) && rk > 0) {
        bsr.push({ rank: rk, cat: c.title || c.classificationId || null, type: 'classification', main: false });
      }
    }
    const firstParent = bsr.find((x) => x.type === 'displayGroup') || null;
    const firstChild = bsr.find((x) => x.type === 'classification') || null;

    const relEntry = pickMp(j.relationships) || {};
    const rels = Array.isArray(relEntry.relationships) ? relEntry.relationships : [];
    let parentAsin = null;
    for (const rel of rels) {
      if (rel && Array.isArray(rel.parentAsins) && rel.parentAsins.length) {
        parentAsin = String(rel.parentAsins[0]).trim().toUpperCase();
        break;
      }
    }

    return {
      ok: true,
      asin: asinU,
      site: mp.site,
      marketplaceId: mp.id,
      title: sum.itemName || null,
      brand: sum.brand || sum.brandName || null,
      mainImage,
      rankParent: firstParent ? firstParent.rank : null,
      rankChild: firstChild ? firstChild.rank : null,
      bsr,
      parentAsin,
      ms: Date.now() - t0,
      raw: j,
    };
  }

  /* ---------- 6) getCompetitivePricing ---------- */
  async function getCompetitivePricing(accountId, asins, site, callOpts) {
    const t0 = Date.now();
    const rawList = Array.isArray(asins) ? asins : [asins];
    const asinList = [...new Set(
      rawList.map((a) => String(a || '').trim().toUpperCase()).filter((a) => /^[A-Z0-9]{10}$/.test(a))
    )];
    if (!asinList.length) throw new Error('请至少提供 1 个合法 ASIN');
    if (asinList.length > 20) throw new Error('SP-API 竞品定价单次最多查询 20 个 ASIN');
    const mp = getMarketplace(site);
    if (!mp) throw new Error('不支持的站点: ' + site);
    const acct = pickAccountForSite(accountId, mp);

    const r = await spApiRequest(
      acct.id,
      'GET',
      '/products/pricing/v0/competitivePrice',
      {
        MarketplaceId: mp.id,
        ItemType: 'Asin',
        Asins: asinList.join(','),
      },
      callOpts
    );

    if (r.error || r.status !== 200 || !r.json) {
      const msg = r.error || extractSpError(r.json, r.status, r.text);
      return { ok: false, site: mp.site, items: [], error: msg, httpStatus: r.status, ms: Date.now() - t0 };
    }

    const payload = Array.isArray(r.json.payload) ? r.json.payload : [];
    const items = payload.map((entry) => {
      const cp = (entry && entry.Product && entry.Product.CompetitivePricing) || {};
      const cpList = Array.isArray(cp.CompetitivePrices) ? cp.CompetitivePrices : [];
      const prices = cpList.map((p) => {
        const pr = (p && p.Price) || {};
        const landed = pr.LandedPrice && pr.LandedPrice.Amount != null ? Number(pr.LandedPrice.Amount) : null;
        const listing = pr.ListingPrice && pr.ListingPrice.Amount != null ? Number(pr.ListingPrice.Amount) : null;
        const shipping = pr.Shipping && pr.Shipping.Amount != null ? Number(pr.Shipping.Amount) : null;
        const currency = (pr.LandedPrice && pr.LandedPrice.CurrencyCode) ||
          (pr.ListingPrice && pr.ListingPrice.CurrencyCode) ||
          mp.currency;
        return {
          competitivePriceId: p && p.CompetitivePriceId != null ? String(p.CompetitivePriceId) : null,
          condition: (p && p.condition) || null,
          subcondition: (p && p.subcondition) || null,
          belongsToRequester: !!(p && p.belongsToRequester),
          landedPrice: Number.isFinite(landed) ? landed : null,
          listingPrice: Number.isFinite(listing) ? listing : null,
          shipping: Number.isFinite(shipping) ? shipping : null,
          currency,
        };
      });

      const buyBox = prices.find((x) => x.competitivePriceId === '1') || prices[0] || null;
      const offerList = Array.isArray(cp.NumberOfOfferListings) ? cp.NumberOfOfferListings : [];
      const offerCounts = Object.create(null);
      for (const ol of offerList) {
        if (!ol || !ol.condition) continue;
        const cnt = Number(ol.Count);
        const condKey = String(ol.condition).toLowerCase();
        if (Number.isFinite(cnt) && condKey && condKey !== '__proto__' && condKey !== 'constructor' && condKey !== 'prototype') {
          offerCounts[condKey] = cnt;
        }
      }
      const sellers = offerCounts.new != null
        ? offerCounts.new
        : (offerCounts.any != null ? offerCounts.any : null);

      return {
        asin: entry && entry.ASIN ? String(entry.ASIN).toUpperCase() : null,
        status: (entry && entry.status) || null,
        buyBoxPrice: buyBox ? (buyBox.landedPrice != null ? buyBox.landedPrice : buyBox.listingPrice) : null,
        buyBoxListingPrice: buyBox ? buyBox.listingPrice : null,
        buyBoxShipping: buyBox ? buyBox.shipping : null,
        currency: (buyBox && buyBox.currency) || mp.currency,
        sellers,
        offerCounts,
        competitivePrices: prices,
      };
    });

    return {
      ok: true,
      site: mp.site,
      marketplaceId: mp.id,
      items,
      ms: Date.now() - t0,
      raw: r.json,
    };
  }

  /* ---------- 状态总览 ---------- */
  function getStatus() {
    const db = loadDb();
    const providerMode = getProviderMode();
    const accounts = db.accounts.map(sanitizeAccount);
    const enabledCount = accounts.filter((a) => a.enabled).length;
    const vAccs = virtualAccounts();
    const sites = [...new Set(vAccs.map((v) => v.site))];
    let effectiveProvider = 'zying';
    if (providerMode === 'spapi') effectiveProvider = 'spapi';
    else if (providerMode === 'zying') effectiveProvider = 'zying';
    else effectiveProvider = vAccs.length > 0 ? 'spapi' : 'zying';

    return {
      ok: true,
      providerMode,
      storedProviderMode: db.providerMode,
      envProviderMode: getEnvProviderMode(),
      effectiveProvider,
      accountCount: accounts.length,
      enabledCount,
      virtualAccountCount: vAccs.length,
      sites,
      accounts,
    };
  }

  return {
    FILE,
    KEY_FILE,
    getProviderMode,
    setProviderMode,
    listAccounts,
    upsertAccount,
    removeAccount,
    clearTokenCache,
    getAccessToken,
    testConnection,
    getListingsRestrictions,
    virtualAccounts,
    bgCheck,
    bgProbeMulti,
    getCatalogItem,
    getCompetitivePricing,
    getStatus,
    destroyAgent,
  };
}

const defaultClient = createSpApiClient();

module.exports = Object.assign({}, defaultClient, {
  createSpApiClient,
  destroyAgent,
  decodeSpBody,
  spHttpRequest,
  parseRetryAfterMs,
  getMarketplace,
  maskClientId,
  MARKETPLACES,
  MARKETPLACE_BY_ID,
  REGION_SITES,
  DEFAULT_LWA_URL,
  DEFAULT_REGION_ENDPOINTS,
  SPAPI_MAX_BODY_BYTES,
  SPAPI_MAX_DECOMPRESSED_BYTES,
  VALID_PROVIDER_MODES,
  spHttpsAgent,
  spHttpAgent,
});
