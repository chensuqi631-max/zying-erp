'use strict';

const fs = require('fs');

/**
 * 轻量 BG 结果缓存模块（72h TTL + 10,000 上限 + 防抖异步落盘）。
 */
function createBgCache(filePath, opts) {
  const o = opts || {};
  const ttlMs = Number(o.ttlMs) > 0 ? Number(o.ttlMs) : (72 * 3600 * 1000);
  const maxEntries = Number(o.maxEntries) > 0 ? Number(o.maxEntries) : 10000;
  const debounceMs = Number(o.debounceMs) >= 0 ? Number(o.debounceMs) : 800;

  let store = {};
  if (filePath) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (raw && typeof raw === 'object') store = raw;
    } catch (e) {
      store = {};
    }
  }

  let saveTimer = null;

  function isFresh(entry, nowMs) {
    if (!entry || !entry.status || String(entry.status).toUpperCase() === 'ERROR') return false;
    if (!entry.at) return true;
    const ts = Date.parse(String(entry.at).replace(' ', 'T') + (String(entry.at).includes('T') ? '' : 'Z'));
    /* ★ 2026-12-07 修(P2): 非法时间戳以前被当成"过期=false 的永不过期"(返回 true), 会一直命中脏缓存;
       现在视为过期, 重新探测。 */
    if (!Number.isFinite(ts)) return false;
    const cur = nowMs != null ? nowMs : Date.now();
    return (cur - ts) < ttlMs;
  }

  function trim() {
    const keys = Object.keys(store);
    if (keys.length <= maxEntries) return 0;
    const dropCount = keys.length - Math.floor(maxEntries * 0.8);
    for (let i = 0; i < dropCount; i++) delete store[keys[i]];
    return dropCount;
  }

  function scheduleSave() {
    if (!filePath || saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        trim();
        /* ★ 2026-12-07 修(P2): 先写临时文件再 rename —— 直接写目标文件时进程被杀会留下半截 JSON,
           下次启动 parse 失败就把整个缓存清空。 */
        const tmp = filePath + '.tmp-' + process.pid;
        fs.promises.writeFile(tmp, JSON.stringify(store), 'utf8')
          .then(() => fs.promises.rename(tmp, filePath))
          .catch((e) => { try { fs.promises.unlink(tmp).catch(() => {}); } catch (e2) {} try { console.error('[bg-cache] 落盘失败: ' + ((e && e.message) || e)); } catch (e3) {} });
      } catch (e) { try { console.error('[bg-cache] 落盘异常: ' + ((e && e.message) || e)); } catch (e2) {} }
    }, debounceMs);
  }

  function get(asin, shopAbbr, nowMs) {
    const k = String(asin || '').toUpperCase() + '|' + String(shopAbbr || '').toUpperCase();
    const entry = store[k];
    return isFresh(entry, nowMs) ? entry : null;
  }

  function set(asin, shopAbbr, status, at) {
    const ab = String(shopAbbr || '').toUpperCase();
    const stUp = String(status || '').toUpperCase();
    if (!asin || !ab || !stUp || stUp === 'ERROR') return false;
    const k = String(asin).toUpperCase() + '|' + ab;
    store[k] = { status: status, at: at || new Date().toISOString(), abbr: ab };
    return true;
  }

  function size() {
    return Object.keys(store).length;
  }

  return {
    raw: store,
    isFresh,
    get,
    set,
    trim,
    save: scheduleSave,
    size,
  };
}

module.exports = { createBgCache };
