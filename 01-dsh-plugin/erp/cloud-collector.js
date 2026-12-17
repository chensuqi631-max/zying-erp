'use strict';
/**
 * cloud-collector.js —— 云端 6 国分布式采集节点接入模块（零第三方依赖）
 *
 * 能力：
 *   1. AES-256-GCM 加密配置存储（cloud-collector.json + .cloud-collector.key，原子写 0600）
 *   2. 安全 HTTP 传输层（共享 keepAlive Agent、响应体 10MB / 解压 20MB 双上限、断流快失败、严格超时）
 *   3. 远端 /v1/* 契约对接：testConnection / submitJob / pollJob / stopJob
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const zlib = require('zlib');

const CLOUD_MAX_BODY_BYTES = 10 * 1024 * 1024;
const CLOUD_MAX_DECOMPRESSED_BYTES = 20 * 1024 * 1024;
const DEFAULT_ENRICH_SITES = Object.freeze(['uk', 'de', 'fr', 'it', 'es', 'au']);
const VALID_ENRICH_SITES = Object.freeze(['uk', 'de', 'fr', 'it', 'es', 'au']);
const VALID_ENRICH_SET = new Set(VALID_ENRICH_SITES);

/* ---------- 模块级共享 HTTP/HTTPS 连接池 ---------- */
const cloudHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 8,
  maxFreeSockets: 4,
  scheduling: 'lifo',
});
const cloudHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 8,
  maxFreeSockets: 4,
  scheduling: 'lifo',
});

function destroyAgent() {
  try { cloudHttpsAgent.destroy(); } catch (_) {}
  try { cloudHttpAgent.destroy(); } catch (_) {}
}

function isZlibSizeLimitError(e) {
  return !!(e && (
    e.code === 'ERR_BUFFER_TOO_LARGE' ||
    e.code === 'ERR_DECOMPRESS_TOO_LARGE' ||
    /maxOutputLength|cannot create a Buffer larger/i.test(String(e.message || ''))
  ));
}

function decodeCloudBody(buf, encoding, opts) {
  if (!buf || !buf.length) return '';
  const enc = String(encoding || '').trim().toLowerCase();
  const o = opts || {};
  const maxOut = Math.max(1, Number(o.maxDecompressedBytes || o.maxOutputLength) || CLOUD_MAX_DECOMPRESSED_BYTES);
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

function maskToken(tok) {
  const s = String(tok || '').trim();
  if (!s) return '';
  if (s.length > 10) return s.slice(0, 4) + '***' + s.slice(-4);
  if (s.length > 4) return s.slice(0, 2) + '***' + s.slice(-2);
  return '***';
}

function redactSecrets(text, secrets, opts) {
  let out = String(text == null ? '' : text);
  if (!out) return out;
  const includeShort = !!(opts && opts.includeShort);
  for (const sec of (secrets || [])) {
    if (!sec || typeof sec !== 'string') continue;
    const escaped = sec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // 无论长短，先替换 Bearer <token> 形式，避免破坏 JSON 键名
    out = out.replace(new RegExp('Bearer\\s+' + escaped, 'gi'), 'Bearer [REDACTED]');
    if (sec.length >= 4 || includeShort) {
      out = out.split(sec).join('[REDACTED]');
    }
  }
  return out;
}

const JOB_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
function isValidJobId(id) {
  if (typeof id !== 'string') return false;
  const s = id.trim();
  if (!s || s !== id) return false;
  if (s === '.' || s === '..' || s.includes('..')) return false;
  return JOB_ID_RE.test(s);
}

function parseJsonSafe(text) {
  if (!text) return null;
  try { return JSON.parse(text); } catch (_) { return null; }
}

function isDisallowedPrivateHost(hostname) {
  const h = String(hostname || '').trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return false;
  if (h === '0.0.0.0' || h === '::' || /^0{1,4}(?::0{1,4}){7}$/.test(h)) return true;
  // IPv4 RFC1918 / link-local / CGNAT / unspecified
  const m4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m4) {
    const a = Number(m4[1]), b = Number(m4[2]), c = Number(m4[3]), d = Number(m4[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;
    if (a === 0 || a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  // IPv6 link-local / unique-local / IPv4-mapped private（含 WHATWG 规范化后的十六进制双 16-bit 组）
  if (/^fe[89ab][0-9a-f]:/i.test(h) || /^f[cd][0-9a-f]{2}:/i.test(h)) return true;
  if (h.startsWith('::ffff:')) {
    const mapped = h.slice(7);
    if (!mapped) return true;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(mapped)) {
      return isDisallowedPrivateHost(mapped);
    }
    const mHex = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (mHex) {
      const hi = parseInt(mHex[1], 16);
      const lo = parseInt(mHex[2], 16);
      const ipv4 = ((hi >> 8) & 0xff) + '.' + (hi & 0xff) + '.' + ((lo >> 8) & 0xff) + '.' + (lo & 0xff);
      return isDisallowedPrivateHost(ipv4);
    }
    // 任何无法识别的 ::ffff: 形态默认拒绝
    return true;
  }
  return false;
}

function normalizeEndpoint(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return '';
  if (/[\r\n\t\s]/.test(s)) throw new Error('云端服务地址不能包含空白或控制字符');
  let u = null;
  try { u = new URL(s); } catch (_) {
    throw new Error('云端服务地址格式不合法（示例：https://xxxx.instabox.tech）');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new Error('云端服务地址仅支持 https:// 或 http:// 协议');
  }
  if (u.username || u.password) {
    throw new Error('云端服务地址不允许在 URL 中内嵌用户名或密码');
  }
  if (u.search || u.hash) {
    throw new Error('云端服务地址请填写基地址，不要包含查询参数或锚点');
  }
  if (!u.hostname || isDisallowedPrivateHost(u.hostname)) {
    throw new Error('云端服务地址拒绝私网/保留地址，请填写公网 HTTPS 地址或本机回环地址');
  }
  const cleanPath = (u.pathname || '').replace(/\/+$/, '');
  return u.origin + cleanPath;
}

function normalizeEnrichSites(input, fallbackToDefault) {
  if (input === undefined || input === null) {
    return fallbackToDefault ? DEFAULT_ENRICH_SITES.slice() : null;
  }
  const rawList = Array.isArray(input)
    ? input
    : (typeof input === 'string' ? input.split(/[,\s]+/) : []);
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    let s = String(item || '').trim().toLowerCase();
    if (s === 'gb') s = 'uk';
    if (!s || !VALID_ENRICH_SET.has(s)) continue;
    if (!seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  return out;
}

function cloudHttpRequest(params) {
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
    const agent = isHttps ? cloudHttpsAgent : cloudHttpAgent;
    const method = String(p.method || 'GET').toUpperCase();
    const ms = Math.max(50, Number(p.timeoutMs) || 20000);
    const maxBodyBytes = Math.max(1, Number(p.maxBodyBytes) || CLOUD_MAX_BODY_BYTES);
    const maxDecompressedBytes = Math.max(1, Number(p.maxDecompressedBytes) || CLOUD_MAX_DECOMPRESSED_BYTES);

    const reqHeaders = {};
    if (p.headers && typeof p.headers === 'object') {
      for (const [k, v] of Object.entries(p.headers)) {
        if (v == null) continue;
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

    let req = null;
    try {
      req = mod.request({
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
            text = decodeCloudBody(buf, r.headers && r.headers['content-encoding'], { maxDecompressedBytes });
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
    } catch (eReq) {
      return done({ status: 0, headers: {}, text: '', error: String((eReq && eReq.message) || eReq) });
    }

    timer = setTimeout(() => {
      try { if (activeRes) activeRes.destroy(); } catch (_) {}
      try { if (req) req.destroy(); } catch (_) {}
      done({ status: 0, headers: {}, text: '', error: 'timeout' });
    }, ms);
    if (timer.unref) timer.unref();

    req.on('error', (e) => done({ status: 0, headers: {}, text: '', error: String((e && e.message) || e) }));
    try {
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    } catch (eSend) {
      done({ status: 0, headers: {}, text: '', error: String((eSend && eSend.message) || eSend) });
    }
  });
}

function extractCloudError(json, status, safeText) {
  if (json && typeof json === 'object') {
    const msg = json.error || json.message || json.detail || json.reason;
    if (msg && typeof msg === 'string') return msg;
  }
  if (status === 401 || status === 403) {
    return '鉴权失败 (HTTP ' + status + ')：请检查访问密钥是否正确';
  }
  if (status) {
    return 'HTTP ' + status + (safeText ? (': ' + String(safeText).slice(0, 140)) : '');
  }
  return '云端节点请求失败';
}

function createCloudCollector(options) {
  const opts = options || {};
  const dataDir = opts.dataDir || process.env.ZYING_DATA || path.join(os.homedir(), '.zying-erp', 'data');
  const FILE = path.join(dataDir, 'cloud-collector.json');
  const KEY_FILE = path.join(dataDir, '.cloud-collector.key');
  const defaultTimeoutMs = Math.max(100, Number(opts.defaultTimeoutMs) || 20000);
  const defaultMaxBodyBytes = Math.max(1, Number(opts.maxBodyBytes) || CLOUD_MAX_BODY_BYTES);
  const defaultMaxDecompressedBytes = Math.max(1, Number(opts.maxDecompressedBytes) || CLOUD_MAX_DECOMPRESSED_BYTES);

  /* ---------- AES-256-GCM 密钥与加解密（严格仅 ENOENT 时 wx 创建，绝不覆写损坏密钥） ---------- */
  function getKey() {
    try {
      const b = fs.readFileSync(KEY_FILE);
      if (b.length !== 32) {
        throw new Error('云端采集密钥文件损坏（期望 32 字节，实际 ' + b.length + ' 字节），拒绝自动覆盖以防已有密钥失效');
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
          throw new Error('云端采集密钥文件损坏（期望 32 字节，实际 ' + existing.length + ' 字节）');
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
    if (b.length < 29) throw new Error('云端采集密钥密文损坏');
    const iv = b.subarray(0, 12);
    const tag = b.subarray(12, 28);
    const ct = b.subarray(28);
    const d = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
  }

  /* ---------- 原子读写配置 ---------- */
  function defaultRawConfig() {
    return {
      enabled: false,
      endpoint: '',
      tokenEnc: '',
      tokenPreview: '',
      defaultEnrichSites: DEFAULT_ENRICH_SITES.slice(),
      updatedAt: null,
      lastTestAt: null,
      lastTestOk: null,
      lastTestErr: null,
    };
  }

  function loadRawConfig() {
    let raw = '';
    try {
      raw = fs.readFileSync(FILE, 'utf8');
    } catch (eRead) {
      if (eRead && eRead.code === 'ENOENT') return defaultRawConfig();
      console.warn('[cloud-collector] 读取配置文件失败:', eRead && eRead.message);
      throw new Error('读取云端采集配置文件失败: ' + String((eRead && eRead.message) || eRead));
    }
    let j = null;
    try {
      j = JSON.parse(raw);
    } catch (eJson) {
      console.warn('[cloud-collector] 配置文件 JSON 损坏，拒绝静默覆写:', FILE, eJson && eJson.message);
      throw new Error('云端采集配置文件损坏（cloud-collector.json 非合法 JSON），拒绝自动覆盖，请先检查或手工修复');
    }
    if (!j || typeof j !== 'object' || Array.isArray(j)) {
      console.warn('[cloud-collector] 配置文件结构非法，拒绝静默覆写:', FILE);
      throw new Error('云端采集配置文件结构非法（期望 JSON 对象），拒绝自动覆盖');
    }
    const def = defaultRawConfig();
    return {
      enabled: !!j.enabled,
      endpoint: typeof j.endpoint === 'string' ? j.endpoint : '',
      tokenEnc: typeof j.tokenEnc === 'string' ? j.tokenEnc : '',
      tokenPreview: typeof j.tokenPreview === 'string' ? j.tokenPreview : '',
      defaultEnrichSites: Array.isArray(j.defaultEnrichSites)
        ? normalizeEnrichSites(j.defaultEnrichSites, false)
        : def.defaultEnrichSites,
      updatedAt: j.updatedAt || null,
      lastTestAt: j.lastTestAt || null,
      lastTestOk: typeof j.lastTestOk === 'boolean' ? j.lastTestOk : null,
      lastTestErr: j.lastTestErr ? String(j.lastTestErr) : null,
    };
  }

  function saveRawConfig(cfg) {
    fs.mkdirSync(dataDir, { recursive: true });
    const payload = JSON.stringify({
      enabled: !!cfg.enabled,
      endpoint: cfg.endpoint || '',
      tokenEnc: cfg.tokenEnc || '',
      tokenPreview: cfg.tokenPreview || '',
      defaultEnrichSites: Array.isArray(cfg.defaultEnrichSites)
        ? cfg.defaultEnrichSites.slice()
        : DEFAULT_ENRICH_SITES.slice(),
      updatedAt: cfg.updatedAt || null,
      lastTestAt: cfg.lastTestAt || null,
      lastTestOk: typeof cfg.lastTestOk === 'boolean' ? cfg.lastTestOk : null,
      lastTestErr: cfg.lastTestErr || null,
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
    return cfg;
  }

  function sanitizeConfig(cfg) {
    const c = cfg || defaultRawConfig();
    return {
      enabled: !!c.enabled,
      endpoint: c.endpoint || '',
      hasToken: !!c.tokenEnc,
      tokenPreview: c.tokenPreview || '',
      configured: !!(c.endpoint && c.tokenEnc),
      defaultEnrichSites: Array.isArray(c.defaultEnrichSites)
        ? c.defaultEnrichSites.slice()
        : DEFAULT_ENRICH_SITES.slice(),
      updatedAt: c.updatedAt || null,
      lastTestAt: c.lastTestAt || null,
      lastTestOk: typeof c.lastTestOk === 'boolean' ? c.lastTestOk : null,
      lastTestErr: c.lastTestErr || null,
    };
  }

  function getConfig() {
    return sanitizeConfig(loadRawConfig());
  }

  function saveConfig(input) {
    const p = input || {};
    const cur = loadRawConfig();
    const next = Object.assign({}, cur);

    if (p.endpoint !== undefined) {
      const epRaw = String(p.endpoint == null ? '' : p.endpoint).trim();
      next.endpoint = epRaw ? normalizeEndpoint(epRaw) : '';
    }
    if (p.token !== undefined && p.token !== null) {
      const tok = String(p.token).trim();
      if (tok) {
        if (!/^[\x21-\x7E]+$/.test(tok)) {
          throw new Error('访问密钥仅允许可见 ASCII 字符（不能包含空格、中文或控制字符）');
        }
        next.tokenEnc = encryptSecret(tok);
        next.tokenPreview = maskToken(tok);
      }
      // 留空时严格保留原密文与脱敏预览
    }
    if (p.defaultEnrichSites !== undefined) {
      const normSites = normalizeEnrichSites(p.defaultEnrichSites, false);
      next.defaultEnrichSites = normSites != null ? normSites : DEFAULT_ENRICH_SITES.slice();
    }
    if (p.enabled !== undefined) {
      next.enabled = !!p.enabled;
    }

    if (next.enabled && (!next.endpoint || !next.tokenEnc)) {
      throw new Error('启用云端采集节点前请先填写服务地址与访问密钥');
    }

    if (next.endpoint !== cur.endpoint || next.tokenEnc !== cur.tokenEnc) {
      next.lastTestAt = null;
      next.lastTestOk = null;
      next.lastTestErr = null;
    }
    next.updatedAt = new Date().toISOString();
    saveRawConfig(next);
    return sanitizeConfig(next);
  }

  function recordTestResult(okFlag, errMsg) {
    try {
      const cur = loadRawConfig();
      cur.lastTestAt = new Date().toISOString();
      cur.lastTestOk = !!okFlag;
      cur.lastTestErr = okFlag ? null : String(errMsg || '连接失败').slice(0, 240);
      saveRawConfig(cur);
    } catch (_) {}
  }

  async function callCloudApi(method, apiPath, bodyObj, reqOpts) {
    const ro = reqOpts || {};
    const cur = loadRawConfig();
    if (!cur.endpoint) {
      return { ok: false, status: 0, json: null, text: '', error: '云端采集节点尚未配置服务地址' };
    }
    if (!cur.tokenEnc) {
      return { ok: false, status: 0, json: null, text: '', error: '云端采集节点尚未配置访问密钥' };
    }
    let token = '';
    try {
      token = decryptSecret(cur.tokenEnc);
    } catch (eDec) {
      return { ok: false, status: 0, json: null, text: '', error: String((eDec && eDec.message) || '密钥解密失败') };
    }
    const secrets = [token];
    const headers = {
      Authorization: 'Bearer ' + token,
      Accept: 'application/json',
      'Accept-Encoding': 'gzip, deflate, br',
    };
    let bodyStr = null;
    if (bodyObj != null) {
      headers['Content-Type'] = 'application/json';
      bodyStr = JSON.stringify(bodyObj);
    }
    const res = await cloudHttpRequest({
      url: cur.endpoint + apiPath,
      method,
      headers,
      body: bodyStr,
      timeoutMs: ro.timeoutMs || defaultTimeoutMs,
      maxBodyBytes: ro.maxBodyBytes || defaultMaxBodyBytes,
      maxDecompressedBytes: ro.maxDecompressedBytes || defaultMaxDecompressedBytes,
    });
    // 铁律：先脱敏再 JSON 解析，防止远端错误回显泄漏明文 Token；解析后对错误文案再做含短 Token 二次脱敏
    const safeText = redactSecrets(res.text || '', secrets);
    const safeErr = res.error ? redactSecrets(res.error, secrets, { includeShort: true }) : null;
    const json = parseJsonSafe(safeText);
    if (safeErr) {
      return { ok: false, status: res.status || 0, json: null, text: safeText, error: safeErr, _secrets: secrets };
    }
    if (res.status < 200 || res.status >= 300) {
      const msg = redactSecrets(extractCloudError(json, res.status, safeText), secrets, { includeShort: true });
      return { ok: false, status: res.status, json, text: safeText, error: msg, _secrets: secrets };
    }
    if (json == null) {
      return { ok: false, status: res.status, json: null, text: safeText, error: '云端返回非 JSON 响应', _secrets: secrets };
    }
    if (json && typeof json === 'object') {
      if (typeof json.error === 'string') json.error = redactSecrets(json.error, secrets, { includeShort: true });
      if (typeof json.message === 'string') json.message = redactSecrets(json.message, secrets, { includeShort: true });
    }
    return { ok: true, status: res.status, json, text: safeText, error: null, _secrets: secrets };
  }

  /* ---------- 对接远端 /v1/* 契约 ---------- */
  async function testConnection(reqOpts) {
    const t0 = Date.now();
    const r = await callCloudApi('GET', '/v1/health', null, Object.assign({ timeoutMs: 12000 }, reqOpts || {}));
    const ms = Date.now() - t0;
    if (!r.ok) {
      recordTestResult(false, r.error);
      return {
        ok: false,
        ms,
        service: null,
        version: null,
        sites: [],
        activeJobs: 0,
        memory: null,
        error: r.error || '连接失败',
      };
    }
    const j = r.json || {};
    if (j.ok === false) {
      const err = redactSecrets(String(j.error || j.message || '云端健康检查返回异常'), r._secrets, { includeShort: true });
      recordTestResult(false, err);
      return {
        ok: false,
        ms,
        service: j.service || null,
        version: j.version || null,
        sites: Array.isArray(j.sites) ? j.sites : [],
        activeJobs: Number(j.activeJobs) || 0,
        memory: j.memory || j.mem || null,
        error: err,
      };
    }
    recordTestResult(true, null);
    return {
      ok: true,
      ms,
      service: j.service || 'cloud-collector',
      version: j.version || null,
      sites: Array.isArray(j.sites) ? j.sites : [],
      activeJobs: Number(j.activeJobs) || 0,
      memory: j.memory || j.mem || null,
      error: null,
    };
  }

  async function submitJob(payload, reqOpts) {
    const p = payload || {};
    const cur = loadRawConfig();
    if (!cur.enabled) {
      return {
        ok: false,
        jobId: null,
        status: null,
        createdAt: null,
        error: '云端采集节点未启用，请先在「设置 → 云端采集节点」开启启用开关',
        statusCode: 400,
      };
    }
    const urls = Array.isArray(p.urls) ? p.urls.map((u) => String(u || '').trim()).filter(Boolean) : [];
    const asins = Array.isArray(p.asins)
      ? p.asins.map((a) => String(a || '').trim().toUpperCase()).filter((a) => /^[A-Z0-9]{10}$/.test(a))
      : [];
    if (!urls.length && !asins.length) {
      return { ok: false, jobId: null, status: null, createdAt: null, error: '至少需要提供 urls 或 asins', statusCode: 400 };
    }
    const enrichSites = p.enrichSites !== undefined
      ? normalizeEnrichSites(p.enrichSites, false)
      : (Array.isArray(cur.defaultEnrichSites) ? cur.defaultEnrichSites.slice() : DEFAULT_ENRICH_SITES.slice());

    const body = {
      urls,
      asins,
      site: p.site ? String(p.site).trim().toLowerCase() : undefined,
      maxPages: p.maxPages != null ? Math.max(1, Number(p.maxPages) || 1) : 1,
      maxItems: p.maxItems != null ? Math.max(0, Number(p.maxItems) || 0) : 0,
      fetchDetails: p.fetchDetails !== false,
      collectBrands: p.collectBrands !== undefined ? !!p.collectBrands : false,
      brandPages: p.brandPages != null ? Math.max(1, Number(p.brandPages) || 1) : 1,
      enrichSites: enrichSites || [],
    };
    const r = await callCloudApi('POST', '/v1/jobs', body, reqOpts);
    if (!r.ok) {
      return { ok: false, jobId: null, status: null, createdAt: null, error: r.error, statusCode: r.status };
    }
    const j = r.json || {};
    const jobId = j.jobId || j.id || null;
    if (j.ok === false || !jobId) {
      return {
        ok: false,
        jobId: null,
        status: j.status || null,
        createdAt: j.createdAt || null,
        error: redactSecrets(String(j.error || j.message || '云端未返回 jobId'), r._secrets, { includeShort: true }),
        statusCode: r.status,
      };
    }
    const jobIdStr = String(jobId).trim();
    if (!isValidJobId(jobIdStr)) {
      return {
        ok: false,
        jobId: null,
        status: null,
        createdAt: null,
        error: '云端返回了非法 jobId',
        statusCode: 502,
      };
    }
    return {
      ok: true,
      jobId: jobIdStr,
      status: String(j.status || 'queued'),
      createdAt: j.createdAt || new Date().toISOString(),
      error: null,
      statusCode: r.status,
    };
  }

  async function pollJob(jobId, cursor, limit, reqOpts) {
    const id = String(jobId == null ? '' : jobId).trim();
    if (!isValidJobId(id)) {
      return {
        ok: false, jobId: '', status: null, phase: null, progress: null,
        cursor: 0, nextCursor: 0, hasMore: false, items: [],
        error: id ? '非法 jobId（仅允许字母/数字/._-，且禁止 . / ..）' : '缺少 jobId',
        statusCode: 400,
      };
    }
    const cur = Math.max(0, Math.floor(Number(cursor) || 0));
    const lim = Math.min(500, Math.max(1, Math.floor(Number(limit) || 100)));
    const r = await callCloudApi(
      'GET',
      '/v1/jobs/' + encodeURIComponent(id) + '?cursor=' + cur + '&limit=' + lim,
      null,
      reqOpts
    );
    if (!r.ok) {
      return {
        ok: false,
        jobId: id,
        status: null,
        phase: null,
        progress: null,
        cursor: cur,
        nextCursor: cur,
        hasMore: false,
        items: [],
        error: r.error,
        startedAt: null,
        updatedAt: null,
        finishedAt: null,
        statusCode: r.status,
      };
    }
    const j = r.json || {};
    if (j.ok === false) {
      return {
        ok: false,
        jobId: id,
        status: j.status || 'error',
        phase: j.phase || null,
        progress: j.progress || null,
        cursor: cur,
        nextCursor: cur,
        hasMore: false,
        items: [],
        error: redactSecrets(String(j.error || j.message || '查询云端任务失败'), r._secrets, { includeShort: true }),
        startedAt: j.startedAt || null,
        updatedAt: j.updatedAt || null,
        finishedAt: j.finishedAt || null,
        statusCode: r.status,
      };
    }
    const items = Array.isArray(j.items) ? j.items : [];
    const nextCursor = Number.isFinite(Number(j.nextCursor))
      ? Math.max(cur, Math.floor(Number(j.nextCursor)))
      : (cur + items.length);
    return {
      ok: true,
      jobId: String(j.jobId || id),
      status: String(j.status || 'running'),
      phase: j.phase || null,
      progress: j.progress || null,
      cursor: Number.isFinite(Number(j.cursor)) ? Math.floor(Number(j.cursor)) : cur,
      nextCursor,
      hasMore: !!j.hasMore,
      items,
      error: j.error ? redactSecrets(String(j.error), r._secrets, { includeShort: true }) : null,
      startedAt: j.startedAt || null,
      updatedAt: j.updatedAt || null,
      finishedAt: j.finishedAt || null,
      statusCode: r.status,
    };
  }

  async function stopJob(jobId, reqOpts) {
    const id = String(jobId == null ? '' : jobId).trim();
    if (!isValidJobId(id)) {
      return {
        ok: false,
        jobId: '',
        status: null,
        error: id ? '非法 jobId（仅允许字母/数字/._-，且禁止 . / ..）' : '缺少 jobId',
        statusCode: 400,
      };
    }
    const r = await callCloudApi('POST', '/v1/jobs/' + encodeURIComponent(id) + '/stop', {}, reqOpts);
    if (!r.ok) {
      return { ok: false, jobId: id, status: null, error: r.error, statusCode: r.status };
    }
    const j = r.json || {};
    return {
      ok: j.ok !== false,
      jobId: String(j.jobId || id),
      status: String(j.status || 'stopped'),
      error: j.ok === false ? redactSecrets(String(j.error || j.message || '停止失败'), r._secrets, { includeShort: true }) : null,
      statusCode: r.status,
    };
  }

  return {
    dataDir,
    configFile: FILE,
    keyFile: KEY_FILE,
    getConfig,
    saveConfig,
    testConnection,
    submitJob,
    pollJob,
    stopJob,
    isValidJobId,
    normalizeEnrichSites,
    destroyAgent,
    // 仅供离线单测校验密钥行为
    _getKey: getKey,
    _encryptSecret: encryptSecret,
    _decryptSecret: decryptSecret,
  };
}

const defaultClient = createCloudCollector();

module.exports = Object.assign(defaultClient, {
  createCloudCollector,
  destroyAgent,
  cloudHttpRequest,
  decodeCloudBody,
  maskToken,
  redactSecrets,
  isValidJobId,
  isDisallowedPrivateHost,
  normalizeEndpoint,
  normalizeEnrichSites,
  DEFAULT_ENRICH_SITES,
  VALID_ENRICH_SITES,
  CLOUD_MAX_BODY_BYTES,
  CLOUD_MAX_DECOMPRESSED_BYTES,
});
