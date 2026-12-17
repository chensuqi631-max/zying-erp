'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const http = require('http');
const https = require('https');
const zlib = require('zlib');

const SS_MAX_BODY_BYTES = 5 * 1024 * 1024;
const SS_MAX_DECOMPRESSED_BYTES = 10 * 1024 * 1024;

const ssHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 16,
  maxFreeSockets: 8,
  scheduling: 'lifo',
});
const ssHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 16,
  maxFreeSockets: 8,
  scheduling: 'lifo',
});

function isZlibSizeLimitError(e) {
  return !!(e && (e.code === 'ERR_BUFFER_TOO_LARGE' || e.code === 'ERR_DECOMPRESS_TOO_LARGE' || /maxOutputLength|cannot create a Buffer larger/i.test(String(e.message || ''))));
}

function decodeSsBody(buf, encoding, opts) {
  if (!buf || !buf.length) return '';
  const enc = String(encoding || '').trim().toLowerCase();
  const o = opts || {};
  const maxOut = Math.max(1, Number(o.maxDecompressedBytes || o.maxOutputLength) || SS_MAX_DECOMPRESSED_BYTES);
  const zOpts = { maxOutputLength: maxOut };
  try {
    if (enc.includes('br')) return zlib.brotliDecompressSync(buf, zOpts).toString('utf8');
    if (enc.includes('gzip') || enc.includes('x-gzip')) return zlib.gunzipSync(buf, zOpts).toString('utf8');
    if (enc.includes('deflate')) {
      try { return zlib.inflateSync(buf, zOpts).toString('utf8'); }
      catch (eDef) {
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

function destroyAgent() {
  try { ssHttpsAgent.destroy(); } catch (_) {}
  try { ssHttpAgent.destroy(); } catch (_) {}
}

const BASE_URL = 'https://www.sellersprite.com';
const EXT_VER = '5.0.6';
const EXT_ID = 'ecanjpklimgeijdcdpdfoooofephbbln';

const SITE_CURRENCY = {
  uk: 'GBP', gb: 'GBP', de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR',
  au: 'AUD', us: 'USD', ca: 'CAD', jp: 'JPY', mx: 'MXN', in: 'INR',
};

const SITE_MAP = {
  uk: 'UK', gb: 'UK', de: 'DE', fr: 'FR', it: 'IT', es: 'ES',
  au: 'AU', us: 'US', ca: 'CA', jp: 'JP',
};

let _authCache = { path: null, mtimeMs: 0, auth: null };
let _onTokenExpired = null;

function setOnTokenExpired(fn) {
  _onTokenExpired = typeof fn === 'function' ? fn : null;
}

function candidateAuthPaths() {
  const list = [];
  if (process.env.SS_AUTH_FILE) list.push(process.env.SS_AUTH_FILE);
  if (process.env.ZYING_DATA) list.push(path.join(process.env.ZYING_DATA, 'ss-auth.json'));
  const home = process.env.USERPROFILE || process.env.HOME || '';
  if (home) {
    const defData = path.join(home, '.zying-erp', 'data', 'ss-auth.json');
    if (!list.includes(defData)) list.push(defData);
    list.push(path.join(home, 'ss-auth.json'));
  }
  return list;
}

function readAuth() {
  for (const p of candidateAuthPaths()) {
    try {
      const st = fs.statSync(p);
      if (_authCache.path === p && _authCache.mtimeMs === st.mtimeMs && _authCache.auth) {
        return _authCache.auth;
      }
      const j = JSON.parse(fs.readFileSync(p, 'utf8'));
      const token = (j && j.user && j.user.token) || j.token || '';
      const fp = (j && j.fp && j.fp.value) || j.authFp || '';
      if (token && fp) {
        const auth = {
          path: p,
          token: String(token),
          fp: String(fp),
          fpExpire: (j && j.fp && j.fp.expire) || null,
          email: (j && j.user && j.user.email) || null,
          nickname: (j && j.user && j.user.nickname) || null,
          guest: !!(j && j.user && j.user.guest),
          savedAt: (j && j.savedAt) || new Date(st.mtimeMs).toISOString(),
        };
        _authCache = { path: p, mtimeMs: st.mtimeMs, auth };
        return auth;
      }
    } catch (e) {}
  }
  return null;
}

function normalizeItem(raw, site) {
  if (!raw || typeof raw !== 'object') return null;
  const asin = String(raw.asin || raw.ASIN || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(asin)) return null;
  const st = String(site || 'uk').toLowerCase();
  const currency = SITE_CURRENCY[st] || null;

  const priceNum = raw.price != null && raw.price !== '' && isFinite(Number(raw.price)) && Number(raw.price) > 0
    ? Number(raw.price) : null;

  const fulRaw = String(raw.fulfillment || '').trim().toUpperCase();
  let fulfill = null;
  let amazonSell = false;
  if (fulRaw === 'AMZ' || fulRaw === 'AMAZON') {
    fulfill = 'AMZ';
    amazonSell = true;
  } else if (fulRaw === 'FBA') {
    fulfill = 'FBA';
  } else if (fulRaw === 'FBM') {
    fulfill = 'FBM';
  }

  let rankParent = null;
  let rankChild = null;
  let catParent = null;
  let catChild = null;
  const bsrOut = [];
  if (Array.isArray(raw.bsr_list) && raw.bsr_list.length) {
    for (const b of raw.bsr_list) {
      const rk = b && b.rank != null && isFinite(Number(b.rank)) && Number(b.rank) > 0 ? Number(b.rank) : null;
      const cat = (b && (b.label || b.cat || b.title)) ? String(b.label || b.cat || b.title).trim() : '';
      if (rk != null) bsrOut.push({ rank: rk, cat, category: cat, main: !!(b && b.main) });
    }
    const mainB = bsrOut.find((x) => x.main) || bsrOut[0];
    const subB = bsrOut.find((x) => x !== mainB) || null;
    if (mainB) { rankParent = mainB.rank; catParent = mainB.cat || null; }
    if (subB) { rankChild = subB.rank; catChild = subB.cat || null; }
  }
  if (rankParent == null && raw.bsr != null && isFinite(Number(raw.bsr)) && Number(raw.bsr) > 0) {
    rankParent = Number(raw.bsr);
    catParent = raw.bsr_label ? String(raw.bsr_label).trim() : null;
    if (!bsrOut.length) bsrOut.push({ rank: rankParent, cat: catParent || '', category: catParent || '', main: true });
  }

  return {
    asin,
    parent: raw.parent ? String(raw.parent).trim().toUpperCase() : null,
    site: st,
    brand: raw.brand ? String(raw.brand).trim() : null,
    title: raw.title ? String(raw.title).trim() : null,
    image: raw.image || raw.image_zoom || null,
    price: priceNum,
    currency: priceNum != null ? currency : null,
    fulfill,
    amazonSell,
    isFba: fulfill === 'FBA' ? true : (fulfill === 'FBM' ? false : null),
    rankParent,
    rankChild,
    catParent,
    catChild,
    bsr: bsrOut,
    sellers: raw.sellers != null && isFinite(Number(raw.sellers)) ? Number(raw.sellers) : null,
    sellerId: raw.seller_id ? String(raw.seller_id).trim() : null,
    sellerName: raw.seller_name ? String(raw.seller_name).trim() : null,
    unavailable: !!raw.unavailable,
    weight: raw.weight || null,
    dimensions: raw.dimensions || null,
    rating: raw.rating != null && isFinite(Number(raw.rating)) ? Number(raw.rating) : null,
    reviews: raw.reviews != null && isFinite(Number(raw.reviews)) ? Number(raw.reviews) : null,
    firstAvailable: raw.first_available_day || null,
    source: 'sellersprite',
  };
}

/* ★ 2026-12-07 修(P1-7): 限并发的小工具 —— 以前 chunk 全是 Promise.all 无界并发,
 *   一次几万个 ASIN 会瞬间打爆对方接口(限流/封禁)且把本机连接与内存顶满。 */
async function mapLimit(list, limit, fn) {
  const arr = Array.isArray(list) ? list : [];
  const n = Math.max(1, Math.min(Number(limit) || 5, arr.length || 1));
  const out = new Array(arr.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    for (;;) {
      const i = next++;
      if (i >= arr.length) return;
      out[i] = await fn(arr[i], i);
    }
  }));
  return out;
}

/* ★ 2026-12-13 直连卖家精灵（绕过失效系统代理 + 共享 keepAlive 连接池 + gzip/deflate/br 解压 + 响应体/解压上限保护） */
function ssHttpGet(url, headers, timeoutMs, opts) {
  return new Promise((resolve) => {
    let u = null;
    try { u = new URL(url); } catch (e) { return resolve({ status: 0, error: 'bad url', text: '' }); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') {
      return resolve({ status: 0, error: 'unsupported protocol', text: '' });
    }
    const o = opts || {};
    const isHttps = u.protocol === 'https:';
    const mod = isHttps ? https : http;
    const agent = isHttps ? ssHttpsAgent : ssHttpAgent;
    const ms = Math.max(50, Number(timeoutMs) || 8000);
    const maxBodyBytes = Math.max(1, Number(o.maxBodyBytes) || SS_MAX_BODY_BYTES);
    const maxDecompressedBytes = Math.max(1, Number(o.maxDecompressedBytes || o.maxOutputLength) || SS_MAX_DECOMPRESSED_BYTES);
    const reqHeaders = Object.assign({}, headers || {});
    const hasAE = Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'accept-encoding');
    if (!hasAE) reqHeaders['Accept-Encoding'] = 'gzip, deflate, br';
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
      method: 'GET',
      headers: reqHeaders,
      agent,
    }, (r) => {
      activeRes = r;
      r.on('error', (e) => {
        try { r.destroy(); } catch (_) {}
        done({ status: 0, error: String((e && e.message) || e), text: '' });
      });
      if (settled) {
        try { r.destroy(); } catch (_) {}
        return;
      }
      const cl = Number(r.headers && r.headers['content-length']);
      if (Number.isFinite(cl) && cl > maxBodyBytes) {
        done({ status: 0, error: 'body too large', text: '' });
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
          done({ status: 0, error: 'body too large', text: '' });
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
          text = decodeSsBody(buf, r.headers && r.headers['content-encoding'], { maxDecompressedBytes });
        } catch (eDec) {
          return done({ status: 0, error: String((eDec && eDec.message) || 'decompressed body too large'), text: '' });
        }
        done({ status: r.statusCode, text });
      });
    });
    timer = setTimeout(() => {
      try { if (activeRes) activeRes.destroy(); } catch (_) {}
      try { req.destroy(); } catch (_) {}
      done({ status: 0, error: 'timeout', text: '' });
    }, ms);
    if (timer.unref) timer.unref();
    req.on('error', (e) => done({ status: 0, error: String((e && e.message) || e), text: '' }));
    req.end();
  });
}

async function fetchAsinsChunk(chunk, site, opts) {
  const auth = readAuth();
  if (!auth) return { ok: false, error: 'NO_SS_AUTH', items: {} };
  const st = String(site || 'uk').toLowerCase();
  const stUp = SITE_MAP[st] || st.toUpperCase();
  const timeoutMs = (opts && opts.timeoutMs) || 8000;
  const qs = new URLSearchParams({
    asins: chunk.join(','),
    version: EXT_VER,
    language: 'en',
    extension: EXT_ID,
    source: 'extension',
  });
  const url = `${BASE_URL}/v2/extension/asin/${stUp}?${qs.toString()}`;
  const t0 = Date.now();
  try {
    const rr = await ssHttpGet(url, {
      'Auth-Token': auth.token,
      'Auth-FP': auth.fp,
      'Random-Token': crypto.randomUUID(),
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    }, timeoutMs);
    const text = rr.text || '';
    let json = null;
    try { json = JSON.parse(text); } catch (e) {}
    const ms = Date.now() - t0;
    if (rr.status !== 200 || !json) {
      return { ok: false, status: rr.status, ms, error: (json && json.message) || rr.error || ('HTTP ' + rr.status), items: {} };
    }
    if (json.code && String(json.code) !== 'OK' && String(json.code) !== '200') {
      const errMsg = json.message || String(json.code);
      if (/token\s*expired|invalid\s*token|unauthorized|sign\s*out/i.test(errMsg) && typeof _onTokenExpired === 'function') {
        try { _onTokenExpired(errMsg); } catch (e) {}
      }
      return { ok: false, status: rr.status, code: json.code, ms, error: errMsg, items: {} };
    }
    const list = Array.isArray(json.data) ? json.data : (Array.isArray(json) ? json : []);
    const items = {};
    for (const raw of list) {
      const n = normalizeItem(raw, st);
      if (n) items[n.asin] = n;
    }
    return { ok: true, status: rr.status, ms, count: Object.keys(items).length, items };
  } catch (e) {
    return { ok: false, status: 0, ms: Date.now() - t0, error: String((e && e.message) || e), items: {} };
  }
}

/** 批量拉取单个站点（自动按 20/批并发分片） */
async function fetchAsins(asins, site, opts) {
  const list = [...new Set((asins || []).map((a) => String(a || '').trim().toUpperCase()).filter((a) => /^[A-Z0-9]{10}$/.test(a)))];
  if (!list.length) return { ok: true, site: String(site || 'uk').toLowerCase(), ms: 0, count: 0, items: {} };
  const t0 = Date.now();
  const chunks = [];
  for (let i = 0; i < list.length; i += 20) chunks.push(list.slice(i, i + 20));
  const results = await mapLimit(chunks, Number(process.env.SS_CONCURRENCY) || 5, (c) => fetchAsinsChunk(c, site, opts));
  const items = {};
  let anyOk = false;
  let lastErr = null;
  for (const r of results) {
    if (r.ok) anyOk = true;
    else if (r.error) lastErr = r.error;
    if (r.items) Object.assign(items, r.items);
  }
  /* ★ 2026-11-29 子变体无独立 BSR 时，自动批量查父 ASIN(parent) 借用大类排名 */
  if (!opts || opts.parentFallback !== false) {
    const needParent = [];
    const parentSet = new Set();
    for (const it of Object.values(items)) {
      if (it && it.rankParent == null && it.parent && /^[A-Z0-9]{10}$/.test(it.parent) && it.parent !== it.asin) {
        needParent.push(it);
        if (!items[it.parent]) parentSet.add(it.parent);
      }
    }
    if (needParent.length) {
      const pMap = {};
      for (const it of Object.values(items)) if (it && it.rankParent != null) pMap[it.asin] = it;
      const pList = [...parentSet];
      if (pList.length) {
        const pChunks = [];
        for (let i = 0; i < pList.length; i += 20) pChunks.push(pList.slice(i, i + 20));
        const pRes = await mapLimit(pChunks, Number(process.env.SS_CONCURRENCY) || 5, (c) => fetchAsinsChunk(c, site, opts));
        for (const pr of pRes) if (pr && pr.items) Object.assign(pMap, pr.items);
      }
      for (const it of needParent) {
        const pIt = pMap[it.parent];
        if (pIt && pIt.rankParent != null) {
          it.rankParent = pIt.rankParent;
          it.catParent = it.catParent || pIt.catParent || null;
          if (it.rankChild == null && pIt.rankChild != null) { it.rankChild = pIt.rankChild; it.catChild = it.catChild || pIt.catChild || null; }
          if ((!it.bsr || !it.bsr.length) && Array.isArray(pIt.bsr) && pIt.bsr.length) it.bsr = pIt.bsr;
          it.rankFromParent = true;
        }
      }
    }
  }
  return {
    ok: anyOk,
    site: String(site || 'uk').toLowerCase(),
    ms: Date.now() - t0,
    requested: list.length,
    count: Object.keys(items).length,
    error: anyOk ? null : lastErr,
    items,
  };
}

/** 并发拉取多个站点 */
async function fetchMultiSites(asins, sites, opts) {
  const stList = (sites || ['uk', 'de', 'fr', 'it', 'es']).map((s) => String(s || '').trim().toLowerCase()).filter(Boolean);
  const t0 = Date.now();
  const perSite = {};
  const byAsin = {};
  await mapLimit(stList, Math.min(Number(process.env.SS_CONCURRENCY) || 5, 5), async (st) => {
    const r = await fetchAsins(asins, st, opts);
    perSite[st] = { ok: r.ok, ms: r.ms, count: r.count, error: r.error || null };
    for (const [asin, item] of Object.entries(r.items || {})) {
      byAsin[asin] = byAsin[asin] || {};
      byAsin[asin][st] = item;
    }
  });
  return { ok: Object.values(perSite).some((x) => x.ok), ms: Date.now() - t0, perSite, byAsin };
}

function maskToken(t) {
  const s = String(t || '');
  if (s.length <= 12) return s ? s.slice(0, 4) + '***' : '';
  return s.slice(0, 8) + '...' + s.slice(-4);
}

function status() {
  const auth = readAuth();
  if (!auth) return { configured: false };
  return {
    configured: true,
    path: auth.path,
    email: auth.email,
    nickname: auth.nickname,
    guest: auth.guest,
    fpExpire: auth.fpExpire,
    fpExpired: auth.fpExpire ? Date.now() > Number(auth.fpExpire) : false,
    tokenPreview: maskToken(auth.token),
    tokenLen: auth.token ? auth.token.length : 0,
    savedAt: auth.savedAt || null,
  };
}

function saveAuth(payload) {
  const paths = candidateAuthPaths();
  const target = (paths && paths[0]) || path.join(process.env.USERPROFILE || process.env.HOME || '.', 'ss-auth.json');
  const data = {
    user: (payload && payload.user) || {},
    fp: (payload && payload.fp) || {},
    savedAt: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(data, null, 2), 'utf8');
  _authCache = { path: null, mtimeMs: 0, auth: null };
  return status();
}

module.exports = { readAuth, saveAuth, fetchAsins, fetchMultiSites, status, setOnTokenExpired, destroyAgent, ssHttpsAgent, ssHttpAgent, ssHttpGet, decodeSsBody };
