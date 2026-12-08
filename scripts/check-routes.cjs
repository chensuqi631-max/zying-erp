'use strict';
/* 静态路由契约自检：index.js / lib/client.js / 扩展脚本里出现的每个 /api/* 都必须存在于 erp/server.js。
   宿主侧路由（/api/zying-proxy、/api/zying-download）在白名单里，后端本来就没有。
   用法: node scripts/check-routes.cjs */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SERVER = path.join(ROOT, 'erp', 'server.js');
const EXT = fs.existsSync(path.join(ROOT, 'extension'))
  ? path.join(ROOT, 'extension')
  : path.resolve(ROOT, '..', '02-browser-extension');
const HOST_ONLY = new Set(['/api/zying-proxy', '/api/zying-download']);

if (!fs.existsSync(SERVER)) { console.error('找不到 erp/server.js'); process.exit(2); }
const serverTxt = fs.readFileSync(SERVER, 'utf8');

const callers = [path.join(ROOT, 'index.js'), path.join(ROOT, 'lib', 'client.js')];
if (fs.existsSync(EXT)) {
  for (const n of fs.readdirSync(EXT)) {
    if (/\.js$/i.test(n) && !/\.bak|\.min\.|\.deleted-/i.test(n)) callers.push(path.join(EXT, n));
  }
}

const missing = [];
let checked = 0;
for (const f of callers) {
  if (!fs.existsSync(f)) continue;
  const txt = fs.readFileSync(f, 'utf8');
  const eps = [...new Set([...txt.matchAll(/['"`](\/api\/[a-zA-Z0-9_\/-]+)['"`]/g)].map((m) => m[1]))];
  for (const ep of eps) {
    if (ep.endsWith('/')) continue;
    if (HOST_ONLY.has(ep)) continue;
    checked++;
    if (!serverTxt.includes(ep)) missing.push(path.relative(ROOT, f) + ' -> ' + ep);
  }
}
if (missing.length) {
  console.error('ROUTE CONTRACT FAIL (' + missing.length + '):');
  for (const m of missing) console.error('  ' + m);
  process.exit(1);
}
console.log('check-routes: ' + checked + ' 处引用, 0 缺失');
