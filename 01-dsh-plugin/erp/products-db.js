'use strict';
/**
 * products-db.js —— 基于 Node 内置 node:sqlite 的商品库增量持久化引擎
 *
 * 解决痛点：
 *   10k+ 商品时 products.json 达 48MB，每次 save() 全量 JSON.stringify + writeFileSync 会阻塞事件循环。
 *   本模块将商品库存入 DATA/products.db (WAL 模式)，仅对新增/变更/删除的行做增量事务写入，
 *   并在首次启动时自动从 products.json 无缝迁移。
 */
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function rowKey(p, idx) {
  if (p && p.id) return String(p.id);
  const asin = String((p && p.asin) || '').toUpperCase();
  const site = String((p && p.site) || '').toLowerCase();
  if (asin) return site ? `${asin}@${site}` : asin;
  return `__row_${idx}`;
}

function createProductsStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'products.db');
  const jsonPath = path.join(dataDir, 'products.json');
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA wal_autocheckpoint = 1000;');
  try { db.exec('PRAGMA wal_checkpoint(TRUNCATE);'); } catch {}
  const __walTimer = setInterval(() => { try { db.exec('PRAGMA wal_checkpoint(PASSIVE);'); } catch {} }, 30 * 60 * 1000);
  if (__walTimer.unref) __walTimer.unref();
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      k TEXT PRIMARY KEY,
      asin TEXT NOT NULL,
      site TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_asin ON products(asin);
    CREATE INDEX IF NOT EXISTS idx_products_site ON products(site);
    CREATE TABLE IF NOT EXISTS sourcing_cart (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL
    );
  `);

  const stmtUpsert = db.prepare('INSERT INTO products (k, asin, site, data) VALUES (?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET asin = excluded.asin, site = excluded.site, data = excluded.data');
  const stmtDelete = db.prepare('DELETE FROM products WHERE k = ?');
  const stmtCount = db.prepare('SELECT COUNT(*) AS cnt FROM products');
  const stmtAll = db.prepare('SELECT k, data FROM products');

  let snapshotMap = new Map();

  function loadAll() {
    const cnt = stmtCount.get().cnt;
    if (cnt === 0 && fs.existsSync(jsonPath)) {
      try {
        const arr = JSON.parse(fs.readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, ''));
        if (Array.isArray(arr) && arr.length > 0) {
          syncAll(arr);
          console.log(`[products-db] 已从 products.json 自动迁移 ${arr.length} 条商品到 SQLite`);
          return arr;
        }
      } catch (e) {
        console.error('[products-db] 迁移 products.json 失败，回退空库:', e && e.message);
      }
    }
    const rows = stmtAll.all();
    const out = [];
    snapshotMap = new Map();
    for (const r of rows) {
      try {
        const obj = JSON.parse(r.data);
        out.push(obj);
        snapshotMap.set(r.k, r.data);
      } catch (e) {}
    }
    return out;
  }

  function syncAll(arr) {
    if (!Array.isArray(arr)) return { upserted: 0, deleted: 0 };
    const nextKeys = new Set();
    const toUpsert = [];
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const k = rowKey(p, i);
      nextKeys.add(k);
      const s = JSON.stringify(p);
      if (snapshotMap.get(k) !== s) {
        toUpsert.push([k, String((p && p.asin) || '').toUpperCase(), String((p && p.site) || '').toLowerCase(), s]);
      }
    }
    const toDelete = [];
    for (const k of snapshotMap.keys()) {
      if (!nextKeys.has(k)) toDelete.push(k);
    }
    if (!toUpsert.length && !toDelete.length) return { upserted: 0, deleted: 0 };

    db.exec('BEGIN');
    let committed = false;
    try {
      for (const item of toUpsert) stmtUpsert.run(item[0], item[1], item[2], item[3]);
      for (const k of toDelete) stmtDelete.run(k);
      db.exec('COMMIT');
      committed = true;
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch (e2) {}
      throw e;
    }
    /* ★ 2026-12-07 修(外部审查 P1-1): 事务成功提交后才更新内存快照。
     *   以前在 BEGIN..COMMIT 之间就改 snapshotMap, 一旦 ROLLBACK, 快照会"以为已落盘",
     *   下一次 syncAll 因快照相同而跳过写入 → 静默丢数。 */
    if (committed) {
      for (const item of toUpsert) snapshotMap.set(item[0], item[3]);
      for (const k of toDelete) snapshotMap.delete(k);
    }
    return { upserted: toUpsert.length, deleted: toDelete.length };
  }

  function upsertOne(p, idx) {
    if (!p || typeof p !== 'object') return false;
    const k = rowKey(p, idx || 0);
    const s = JSON.stringify(p);
    if (snapshotMap.get(k) === s) return false;
    stmtUpsert.run(k, String(p.asin || '').toUpperCase(), String(p.site || '').toLowerCase(), s);
    snapshotMap.set(k, s);
    return true;
  }

  function close() {
    /* ★ 2026-12-07 修(外部审查 P1-1): 关库时清掉 30 分钟的 WAL checkpoint 定时器, 否则进程退出被拖住。 */
    try { clearInterval(__walTimer); } catch (e) {}
    try { db.close(); } catch (e) {}
  }

  /* ★ 2026-12-12 商品库清理后压缩文件（VACUUM），把删掉的行真正从磁盘收回来 */
  function vacuum() {
    try { db.exec('VACUUM'); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }

  /* ★ 2026-12-19 货源车（sourcing_cart）：独立于 Amazon 商品的货源记录（型号/价格/数量/链接） */
  const stmtCartAll = db.prepare('SELECT id, data FROM sourcing_cart');
  const stmtCartUpsert = db.prepare('INSERT INTO sourcing_cart (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data');
  const stmtCartDelete = db.prepare('DELETE FROM sourcing_cart WHERE id = ?');
  function cartList() {
    const out = [];
    for (const r of stmtCartAll.all()) {
      try { out.push(JSON.parse(r.data)); } catch (e) {}
    }
    return out;
  }
  function cartUpsert(item) {
    if (!item || typeof item !== 'object' || !item.id) return false;
    stmtCartUpsert.run(String(item.id), JSON.stringify(item));
    return true;
  }
  function cartDelete(id) {
    stmtCartDelete.run(String(id));
    return true;
  }

  return { dbPath, loadAll, syncAll, upsertOne, vacuum, close, _snapshotKeys: () => Array.from(snapshotMap.keys()), cartList, cartUpsert, cartDelete };
}

module.exports = { createProductsStore };
