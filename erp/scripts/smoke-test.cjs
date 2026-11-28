'use strict';
/**
 * 搞薯条 ERP 自动化冒烟测试（可在任意环境运行：node erp/scripts/smoke-test.cjs [port]）
 */
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.argv[2] || 3088);
const BASE = `http://127.0.0.1:${PORT}`;
const PLUGIN_ROOT = path.resolve(__dirname, '../..');

async function req(method, p, body) {
  const t0 = Date.now();
  const opt = { method, headers: {} };
  if (body !== undefined) {
    opt.headers['Content-Type'] = 'application/json';
    opt.body = JSON.stringify(body);
  }
  const r = await fetch(BASE + p, { ...opt, signal: AbortSignal.timeout(10000) });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch (e) {}
  return { status: r.status, ok: r.ok, ms: Date.now() - t0, json, text };
}

(async () => {
  let pass = 0, fail = 0;
  function check(name, cond, detail = '') {
    if (cond) { pass++; console.log(`PASS | ${name} ${detail}`); }
    else { fail++; console.log(`FAIL | ${name} ${detail}`); }
  }

  // 1. 静态路由契约检查
  const serverTxt = fs.readFileSync(path.join(PLUGIN_ROOT, 'erp/server.js'), 'utf8');
  const callers = [
    path.join(PLUGIN_ROOT, 'index.js'),
    path.join(PLUGIN_ROOT, 'lib/client.js'),
  ];
  let missing = [];
  for (const f of callers) {
    if (!fs.existsSync(f)) continue;
    const txt = fs.readFileSync(f, 'utf8');
    const eps = [...new Set([...txt.matchAll(/['"](\/api\/[a-zA-Z0-9_\/-]+)['"]/g)].map(m => m[1]))];
    for (const ep of eps) {
      if (!ep.endsWith('/') && !serverTxt.includes(ep)) missing.push(`${path.basename(f)} -> ${ep}`);
    }
  }
  check('Static route contract (index.js & client.js -> server.js)', missing.length === 0, missing.join(', '));

  // 2. 在线接口回归
  const cases = [
    ['Health', 'GET', '/api/health', undefined, (r) => r.ok && r.json?.ok === true],
    ['License', 'GET', '/api/license/status', undefined, (r) => r.ok && 'valid' in (r.json || {})],
    ['Products Slim', 'GET', '/api/products?limit=2&slim=1', undefined, (r) => r.ok && typeof r.json?.total === 'number'],
    ['Products Listed Set', 'GET', '/api/products/listed-set', undefined, (r) => r.ok && r.json?.ok === true],
    ['Collect Status', 'GET', '/api/collect/status', undefined, (r) => r.ok && r.json && 'stopRequested' in r.json],
    ['Freight Quote (GB 300g)', 'GET', '/api/zy/freight/quote?country=GB&weight=300', undefined, (r) => r.ok && r.json?.count > 0],
    ['Rates', 'GET', '/api/rates', undefined, (r) => r.ok && r.json?.ok === true],
    ['ifast Status', 'GET', '/api/ifast/status', undefined, (r) => r.ok && r.json?.ok === true],
    ['Market List', 'GET', '/api/market/list?format=json', undefined, (r) => r.ok && r.json?.ok === true],
    ['Browser Status', 'GET', '/api/browser/status', undefined, (r) => r.ok && r.json?.ok === true],
  ];

  for (const [name, method, ep, body, pred] of cases) {
    try {
      const r = await req(method, ep, body);
      check(name, pred(r), `[${r.status}, ${r.ms}ms]`);
    } catch (e) {
      check(name, false, e.message);
    }
  }

  console.log(`\nSMOKE SUMMARY: PASS=${pass}, FAIL=${fail}`);
  process.exit(fail ? 1 : 0);
})();
