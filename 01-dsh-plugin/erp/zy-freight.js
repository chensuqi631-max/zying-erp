'use strict';
/**
 * zy-freight.js —— 实时向智赢数据源取运价（不落地静态表、不需要登录）
 *
 * 实测结论（A 路线逆向）：
 *   · 抓到的 mpush.select(name=ZYWL) 帧可**独立重放**，不需要先登录；
 *   · 服务器直接返回实时渠道费率表（约 176KB，50 个渠道）；
 *   · 价格算法：price = (fee + price_per × ceil(weightG / per)) × 1.14
 *
 * 只需保存一帧（62 字节）。帧失效（响应变小）时提示重新抓包。
 */
const net = require('net');
const fs = require('fs');
const path = require('path');
const os = require('os');

const DATA = process.env.ZYING_DATA || path.join(os.homedir(), '.zying-erp', 'data');
function ensureSurchargeSeed() {
  try {
    const f = path.join(DATA, 'zy-freight-surcharge.json');
    if (!fs.existsSync(f)) {
      fs.mkdirSync(DATA, { recursive: true });
      /* ★ 2026-11-17 默认附加费【按国家】：DE/FR/IT/ES 各 +40（与智赢客户端显示一致），GB/AU 不加。
 *   之前默认全局 '云途普货':40 → 新机器 GB/FR 被统一加价 40（GB 200g 报 70+，本机 30+）。
 *   要调价: POST /api/zy/freight/surcharge {"map":{"云途普货@DE":40}} */
fs.writeFileSync(f, JSON.stringify({ '云途普货@DE': 40, '云途普货@FR': 40, '云途普货@IT': 40, '云途普货@ES': 40 }, null, 1), 'utf8');   // ★ 2026-11-17 智赢客户端对 DE/FR/IT/ES 四个欧盟站点各 +40（GB/AU 不加）
    }
  } catch (e) {}
}
const FRAME_FILE = path.join(DATA, 'zy-zywl-frame.json');
const DISK_CACHE_FILE = path.join(DATA, 'zy-freight-cache.json');
const SERVER = { host: process.env.ZYING_FREIGHT_HOST || '', port: Number(process.env.ZYING_FREIGHT_PORT) || 0 };
const K = 1.14;                    // 校准系数（燃油/服务费 14%）
const TTL_MS = 10 * 60 * 1000;     // 表缓存 10 分钟
const SURCHARGE_FILE = path.join(DATA, 'zy-freight-surcharge.json');

/* ★ 2026-12-06 内置云途普货兜底费率表（仅在智赢 TCP 抓包帧失效且无磁盘缓存时启用，保证利润测算与运费预估不中断） */
const BUILTIN_CHANNELS = [
  {
    id: 90001,
    name: '云途普货',
    nameFull: '云途普货-全球专线挂号（内置参考价）',
    factor: 8000,
    countryCount: 9,
    countries: {
      GB: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 16, price: 6.2, per: 100 }, { max: 30000, fee: 20, price: 5.8, per: 100 }] },
      DE: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 18, price: 6.8, per: 100 }, { max: 30000, fee: 22, price: 6.4, per: 100 }] },
      FR: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 19, price: 7.1, per: 100 }, { max: 30000, fee: 24, price: 6.6, per: 100 }] },
      IT: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 20, price: 7.3, per: 100 }, { max: 30000, fee: 25, price: 6.8, per: 100 }] },
      ES: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 19, price: 7.0, per: 100 }, { max: 30000, fee: 24, price: 6.5, per: 100 }] },
      US: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 22, price: 8.5, per: 100 }, { max: 30000, fee: 28, price: 7.9, per: 100 }] },
      AU: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 18, price: 7.2, per: 100 }, { max: 30000, fee: 24, price: 6.6, per: 100 }] },
      CA: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 21, price: 8.2, per: 100 }, { max: 30000, fee: 26, price: 7.6, per: 100 }] },
      JP: { first: 50, factor: 8000, ws: [{ max: 2000, fee: 15, price: 5.5, per: 100 }, { max: 30000, fee: 20, price: 5.0, per: 100 }] },
    },
  },
];

function loadDiskCache() {
  try {
    const j = JSON.parse(fs.readFileSync(DISK_CACHE_FILE, 'utf8'));
    if (j && Array.isArray(j.channels) && j.channels.length) return j;
  } catch (e) {}
  return null;
}
function saveDiskCache(channels) {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(DISK_CACHE_FILE, JSON.stringify({ at: Date.now(), channels }, null, 0), 'utf8');
  } catch (e) {}
}
/** 渠道附加费（元/票）：{"云途普货":40, "云途普货@DE":40} */
let _surMemo = null;   /* ★ 2026-12-07 修(P2): 附加费以前每次算价都同步 readFileSync 一次(单次询价上百次), 加内存缓存 */
function loadSurcharge() {
  if (_surMemo) return _surMemo;
  try { _surMemo = JSON.parse(fs.readFileSync(SURCHARGE_FILE, 'utf8')) || {}; } catch (e) { _surMemo = {}; }
  return _surMemo;
}
function saveSurcharge(obj) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(SURCHARGE_FILE, JSON.stringify(obj, null, 1), 'utf8');
  _surMemo = obj;                       /* ★ 写穿缓存: 修改附加费后立刻生效 */
  cache = { at: 0, channels: null };
  return obj;
}
function surchargeOf(channel, country) {
  const m = loadSurcharge();
  return Number(m[channel + '@' + country] != null ? m[channel + '@' + country] : (m[channel] || 0)) || 0;
}

/* 默认帧（本次抓包所得；可通过 /api/zy/freight/frame 覆盖） */
const DEFAULT_FRAME = Buffer.alloc(0);   /* ★ 2026-12-07 开源脱敏: 抓包帧已移除, 仅支持用户本地帧文件 */

ensureSurchargeSeed();
let cache = { at: 0, channels: null, source: 'live', fallback: false };
let lastError = null;

/* ---------- 帧存取 ---------- */
function loadFrame() {
  try {
    const j = JSON.parse(fs.readFileSync(FRAME_FILE, 'utf8'));
    if (j.frame) return { frame: Buffer.from(j.frame, 'base64'), at: j.at || null };
  } catch (e) {}
  return { frame: DEFAULT_FRAME, at: null };
}
function saveFrame(buf, meta) {
  fs.mkdirSync(DATA, { recursive: true });
  const rec = { frame: Buffer.from(buf).toString('base64'), at: new Date().toISOString(), meta: meta || null };
  fs.writeFileSync(FRAME_FILE, JSON.stringify(rec, null, 1), 'utf8');
  try { fs.chmodSync(FRAME_FILE, 0o600); } catch (e) {}
  cache = { at: 0, channels: null };
  return rec;
}

/* ---------- 帧/解析工具 ---------- */
const wrap = (b) => { const h = Buffer.alloc(5); h[0] = 0x4d; h.writeUInt32LE(b.length, 1); return Buffer.concat([h, b]); };
function splitFrames(buf) {
  const out = []; let i = 0;
  while (i + 6 <= buf.length) {
    const m = buf[i];
    if (m === 0x63 || m === 0x4d) {
      const len = buf.readUInt32LE(i + 2);
      if (len > 0 && len < 3e6 && i + 6 + len <= buf.length) { out.push({ len, payload: buf.slice(i + 6, i + 6 + len) }); i += 6 + len; continue; }
    }
    i++;
  }
  return out;
}
function balanced(text, from) {
  let d = 0, s = -1;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '{') { if (d === 0) s = i; d++; }
    else if (c === '}') { d--; if (d === 0 && s >= 0) return { s: text.slice(s, i + 1), end: i + 1 }; }
  }
  return null;
}
function looseJson(s) {
  const fixed = s
    .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
    .replace(/:\s*([A-Za-z][A-Za-z0-9_]*)\s*([,}\]])/g, ':"$1"$2');
  try { return JSON.parse(fixed); } catch (e) { return null; }
}
function cleanName(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/[^\u4e00-\u9fa5A-Za-z0-9（）()\-\/\.,\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}
/** 短名：去掉开头编码、取第一个 '-' 前、去尾部括号编码 → 云途普货 / CNE普货8 / 4PX标准带电 */
function shortName(longName) {
  let s = String(longName || '').trim();
  const i = s.indexOf('-');
  if (i > 0) s = s.slice(0, i);
  s = s.replace(/\s*\([A-Z0-9]{3,10}\)\s*$/, '').trim();
  return s.slice(0, 24).trim();
}
function parseChannels(body) {
  /* 逐行解析 + 自动重同步：
   *   行 = id(u32) + 名称(u32 len + UTF-8) + 规则(u32 len + JSON) + [可选尾部串]
   *   规则结束后向后最多 400 字节找下一个合法行头，避免字段差异导致错位
   */
  const text = body.toString('latin1');
  const fi = text.indexOf('freetax');
  if (fi < 0) return [];

  function validRowAt(q) {
    if (q + 8 > body.length) return null;
    const nlen = body.readUInt32LE(q + 4);
    if (nlen < 4 || nlen > 300 || q + 8 + nlen > body.length) return null;
    let name;
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(body.slice(q + 8, q + 8 + nlen)); } catch (e) { return null; }
    if (!/[\u4e00-\u9fa5]/.test(name)) return null;
    const rq = q + 8 + nlen;
    if (rq + 4 > body.length) return null;
    const rlen = body.readUInt32LE(rq);
    if (rlen < 8 || rlen > 400000 || rq + 4 + rlen > body.length) return null;
    const rt = body.slice(rq + 4, rq + 4 + rlen).toString('latin1');
    if (rt[0] !== '{') return null;
    return { id: body.readUInt32LE(q), name, rlen, ruleText: rt, next: rq + 4 + rlen };
  }

  const rows = [];
  let p = fi + 8;
  for (let guard = 0; guard < 4000; guard++) {
    let row = validRowAt(p);
    if (!row) {
      /* 重同步：向后 400 字节找下一个合法行头 */
      let found = null;
      for (let off = 1; off <= 400 && p + off + 8 < body.length; off++) {
        const cand = validRowAt(p + off);
        if (cand) { found = { pos: p + off, row: cand }; break; }
      }
      if (!found) break;
      p = found.pos; row = found.row;
    }
    p = row.next;
    const rule = looseJson(row.ruleText);
    if (!rule) continue;
    const countries = {};
    for (const k of Object.keys(rule)) {
      if (['len', 'spec', 'type', 'cur', 'name', 'round', 'total', 'maxsides', 'factor'].includes(k)) continue;
      const v = rule[k];
      if (v && typeof v === 'object' && (v.ws || v.first != null)) countries[k] = v;
    }
    if (!Object.keys(countries).length) continue;
    const first = Object.values(countries)[0] || {};
    rows.push({
      id: row.id,
      name: shortName(cleanName(row.name)) || cleanName(row.name),
      nameFull: cleanName(row.name),
      factor: first.factor || 8000,
      countryCount: Object.keys(countries).length,
      countries,
    });
  }
  const map = new Map();
  for (const c of rows) {
    const prev = map.get(c.name);
    if (!prev) { map.set(c.name, c); continue; }
    prev.countries = Object.assign({}, c.countries, prev.countries);
    prev.countryCount = Object.keys(prev.countries).length;
  }
  return [...map.values()];
}

/* ---------- 实时取表 ---------- */
let inflight = null;
function fetchChannels(opts) {
  const o = opts || {};
  if (!o.refresh && cache.channels && Date.now() - cache.at < (cache.ttlMs || TTL_MS)) return Promise.resolve(cache.channels);
  if (inflight) return inflight;
  const lf = loadFrame();
  /* ★ 2026-12-07 修: 没有抓包帧 / 上游地址就不要再发空连接 (原来每次白等 15s 超时) —— 直接走缓存/磁盘/内置费率 */
  if (!lf || !Buffer.isBuffer(lf.frame) || !lf.frame.length || !SERVER.host || !SERVER.port) {
    const e0 = new Error('未配置上游运价地址或抓包帧' + (lf && lf.frame && lf.frame.length ? '' : '(抓包帧为空, 需重新抓一次)'));
    lastError = String(e0.message);
    if (o.fallback === false) return Promise.reject(e0);
    if (cache.channels && cache.channels.length) return Promise.resolve(cache.channels);
    const disk0 = loadDiskCache();
    if (disk0 && disk0.channels && disk0.channels.length) {
      cache = { at: Date.now(), ttlMs: 2 * 60 * 1000, channels: disk0.channels, source: 'disk-cache', fallback: true };
      return Promise.resolve(disk0.channels);
    }
    cache = { at: Date.now(), channels: BUILTIN_CHANNELS, source: 'builtin-fallback', fallback: true };
    return Promise.resolve(BUILTIN_CHANNELS);
  }
  inflight = new Promise((resolve, reject) => {
    const sock = net.connect({ host: SERVER.host, port: SERVER.port });
    let acc = Buffer.alloc(0), done = false, idleTimer = null, hardTimer = null;
    const clearTimers = () => {
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      if (hardTimer) { clearTimeout(hardTimer); hardTimer = null; }
    };
    const finish = (err, val) => {
      if (done) return;
      done = true;
      clearTimers();
      try { sock.destroy(); } catch (e) {}
      if (err) {
        lastError = String(err.message || err);
        if (o.fallback !== false) {
          if (cache.channels && cache.channels.length) return resolve(cache.channels);
          const disk = loadDiskCache();
          if (disk) {
            /* ★ 2026-12-07 修(P2): 用 disk-cache 兜底后 2 分钟内不再重连上游 —— 帧已失效时每次重试都会白等 15s */
            cache = { at: Date.now(), ttlMs: 2 * 60 * 1000, channels: disk.channels, source: 'disk-cache', fallback: true };
            return resolve(disk.channels);
          }
          cache = { at: Date.now(), channels: BUILTIN_CHANNELS, source: 'builtin-fallback', fallback: true };
          return resolve(BUILTIN_CHANNELS);
        }
        return reject(err);
      }
      cache = { at: Date.now(), channels: val, source: 'live', fallback: false };
      lastError = null;
      saveDiskCache(val);
      resolve(val);
    };
    const tryParse = () => {
      const fr = splitFrames(acc);
      if (!fr.length) return false;
      const body = fr[fr.length - 1].payload.slice(36);
      const channels = parseChannels(body);
      if (channels.length < 3) return false;
      finish(null, channels);
      return true;
    };
    hardTimer = setTimeout(() => finish(new Error('智赢服务器超时（帧可能失效）')), 15000);
    sock.on('error', (e) => finish(new Error('连接智赢失败: ' + e.message)));
    sock.on('close', () => { if (!done && !tryParse()) finish(new Error('智赢无响应（抓包帧已失效，需要重新抓一次）')); });
    sock.on('data', (d) => {
      acc = Buffer.concat([acc, d]);
      /* ★ 2026-12-07 修(P2): 缓冲上限 4MB, 防止畸形/超长响应把内存顶爆 */
      if (acc.length > 4 * 1024 * 1024) { finish(new Error('智赢响应过大(>4MB)，已中止以免内存暴涨')); return; }
      if (tryParse()) return;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (tryParse()) return;
        finish(new Error('智赢无响应（抓包帧已失效，需要重新抓一次）'));
      }, 800);
    });
    sock.on('connect', () => { sock.write(wrap(lf.frame)); });
  }).finally(() => { inflight = null; });
  return inflight;
}

/* ---------- 算价 ---------- */
function pickTier(rule, w) {
  const ws = (rule.ws || []).slice().sort((a, b) => a.max - b.max);
  for (const t of ws) if (w <= t.max) return t;
  return ws[ws.length - 1] || null;
}
function priceOf(rule, weightG, channel, country) {
  const t = pickTier(rule, weightG);
  if (!t) return null;
  const per = Number(t.per) || 100;
  const base = (Number(t.fee || 0) + Number(t.price || 0) * Math.ceil(weightG / per)) * K;
  const extra = surchargeOf(channel, country);
  return Math.round((base + extra) * 100) / 100;
}
async function quote(country, weightG, opts) {
  const channels = await fetchChannels(opts);
  const ct = String(country || '').toUpperCase();
  const w = Number(weightG) || 0;
  const list = [];
  for (const c of channels) {
    const rule = c.countries[ct];
    if (!rule) continue;
    const p = priceOf(rule, w, c.name, ct);
    if (p == null) continue;
    const t = pickTier(rule, w);
    list.push({
      channel: c.name, channelFull: c.nameFull || c.name, country: ct, weightG: w, price: p,
      surcharge: surchargeOf(c.name, ct),
      fee: Number(t.fee) || 0, pricePer: Number(t.price) || 0, per: Number(t.per) || 100,
      firstG: rule.first || null, factor: c.factor || 8000,
      maxLength: rule.maxlength || null, maxWidth: rule.maxwidth || null, maxHeight: rule.maxheight || null,
    });
  }
  list.sort((a, b) => a.price - b.price);
  return {
    country: ct, weightG: w, k: K, count: list.length, channels: list,
    fetchedAt: new Date(cache.at || Date.now()).toISOString(),
    source: cache.source || 'live',
    fallback: !!cache.fallback,
    warning: cache.fallback && lastError ? ('实时运价帧已失效，当前使用' + (cache.source === 'disk-cache' ? '历史缓存运价' : '内置云途普货参考价') + '：' + lastError) : null,
  };
}

function status() {
  const lf = loadFrame();
  return {
    ok: !!lf.frame,
    frameAt: lf.at,
    frameBytes: lf.frame ? lf.frame.length : 0,
    cacheAt: cache.at ? new Date(cache.at).toISOString() : null,
    cachedChannels: cache.channels ? cache.channels.length : 0,
    source: cache.source || 'live',
    fallback: !!cache.fallback,
    warning: cache.fallback && lastError ? lastError : null,
    ttlSec: Math.round(TTL_MS / 1000),
    lastError,
  };
}

module.exports = { loadFrame, saveFrame, fetchChannels, quote, priceOf, status, parseChannels, K, DEFAULT_FRAME,
  loadSurcharge, saveSurcharge, surchargeOf, ensureSurchargeSeed };
