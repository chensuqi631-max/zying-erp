import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
/**
 * ESM 冒烟：真实加载 index.js，并用 index.js 导出的 isAllowedProxyPath 做路径断言
 * （测试与实现同源，避免"测试里复制一份逻辑"）。
 * 用法: node scripts/test-esm-proxy.mjs
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
let passed = 0, failed = 0;
function ok(c, m) { if (c) { passed++; console.log('  PASS  ' + m); } else { failed++; console.log('  FAIL  ' + m); } }

let mod = null;
try {
  mod = await import(pathToFileURL(path.join(root, 'index.js')).href);
  ok(!!mod && (typeof mod.apply === 'function' || typeof mod.default === 'function' || typeof mod.name === 'string'), 'index.js ESM 可加载');
} catch (e) {
  ok(false, 'index.js ESM 加载失败: ' + (e && e.message));
}

const allow = mod && typeof mod.isAllowedProxyPath === 'function' ? mod.isAllowedProxyPath : null;
ok(typeof allow === 'function', 'index.js 导出 isAllowedProxyPath');
if (allow) {
  const cases = [
    ['/api/open?url=https://example.com', true, '放行 /api/open?url=https://...'],
    ['/api/products?limit=1&slim=1', true, '放行带普通 query 的路径'],
    ['/api/../admin', false, '拦截 /api/../admin'],
    ['/api/%2e%2e/admin', false, '拦截 %2e 编码穿越'],
    ['/api/a%2f..%2fadmin', false, '拦截 %2f 编码'],
    ['/api/%252e%252e/admin', false, '拦截双重编码 %25'],
    ['/api/a\\..\\admin', false, '拦截裸反斜杠'],
    ['/api/%5c..%5cadmin', false, '拦截 %5c 编码'],
    ['/admin', false, '拦截非 /api/ 开头'],
    ['/api//products', false, '拦截双斜杠路径'],
  ];
  for (const [p, want, label] of cases) ok(allow(p) === want, label);
}

console.log('\nSUMMARY: PASS=' + passed + ' FAIL=' + failed);
process.exit(failed ? 1 : 0);
