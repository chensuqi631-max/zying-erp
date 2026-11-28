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
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      k TEXT PRIMARY KEY,
      asin TEXT NOT NULL,
      site TEXT NOT NULL,
      data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_asin ON products(asin);
    CREATE INDEX IF NOT EXISTS idx_products_site ON products(site);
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
    try {
      for (const item of toUpsert) {
        stmtUpsert.run(item[0], item[1], item[2], item[3]);
        snapshotMap.set(item[0], item[3]);
      }
      for (const k of toDelete) {
        stmtDelete.run(k);
        snapshotMap.delete(k);
      }
      db.exec('COMMIT');
    } catch (e) {
      try { db.exec('ROLLBACK'); } catch (e2) {}
      throw e;
    }
    return { upserted: toUpsert.length, deleted: toDelete.length };
  }

  function close() {
    try { db.close(); } catch (e) {}
  }

  return { dbPath, loadAll, syncAll, close };
}

module.exports = { createProductsStore };
