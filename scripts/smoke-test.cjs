'use strict';
/**
 * 搞薯条 ERP 常驻自动化回归测试脚本
 * 用法：
 *   node scripts/smoke-test.js                  # 快速全套回归（单测 + 实时 API + 补采，约 10 秒）
 *   node scripts/smoke-test.js --live-collect   # 额外加跑真实 1 页多链接采集端到端测试（约 30 秒）
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const PLUGIN_ROOT = path.resolve(__dirname, '..');
const EXT_ROOT = path.resolve(PLUGIN_ROOT, '..', '02-browser-extension');
const ERP_URL = process.env.ERP_URL || 'http://127.0.0.1:3088';
const LIVE_COLLECT = process.argv.includes('--live-collect');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  const t0 = Date.now();
  try {
    await fn();
    passed++;
    console.log(`  ✅ PASS  ${name} (${Date.now() - t0}ms)`);
  } catch (e) {
    failed++;
    console.error(`  ❌ FAIL  ${name} (${Date.now() - t0}ms)\n     ${e && e.message ? e.message : e}`);
  }
}

(async () => {
  console.log('=== 搞薯条 ERP 自动化回归测试 ===');

  // 1) 语法检查
  await test('核心 JS 文件语法检查 (node --check)', () => {
    const files = [
      path.join(PLUGIN_ROOT, 'erp', 'server.js'),
      path.join(PLUGIN_ROOT, 'erp', 'amazon-detail-parser.js'),
      path.join(PLUGIN_ROOT, 'erp', 'modules', 'bg-cache.js'),
      path.join(PLUGIN_ROOT, 'erp', 'modules', 'filter-engine.js'),
      path.join(PLUGIN_ROOT, 'erp', 'modules', 'collect-reports.js'),
      path.join(PLUGIN_ROOT, 'lib', 'client.js'),
      path.join(EXT_ROOT, 'zy-panel.js'),
    ];
    for (const f of files) execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  });

  // 2) 详情页解析器单测
  await test('amazon-detail-parser: 法国站空格千分位 BSR + 缺货隔离轮播价', () => {
    const parser = require(path.join(PLUGIN_ROOT, 'erp', 'amazon-detail-parser.js'));
    const frHtml = '<html><body>' + ' '.repeat(1200)
      + '<span id="productTitle">Produit Test FR</span>'
      + '<div id="detailBulletsWrapper_feature_div">Classement des meilleures ventes d\'Amazon : 1 234 en Cuisine et Maison (Voir les 100 premiers) <li>12 345 en Ustensiles</li></div>'
      + '</body></html>';
    const fr = parser.parseDetailHtml(frHtml, 'B0TESTFR01', 'fr');
    assert.strictEqual(fr.rankParent, 1234);
    assert.strictEqual(fr.rankChild, 12345);

    const unHtml = '<html><body>' + ' '.repeat(1200)
      + '<span id="productTitle">Out of Stock Item</span>'
      + '<div id="availability"><span>Currently unavailable.</span></div>'
      + '<div id="sp_detail_carousel">{"priceAmount":99.99,"currencyCode":"GBP"}</div>'
      + '</body></html>';
    const un = parser.parseDetailHtml(unHtml, 'B0TESTUN01', 'uk');
    assert.strictEqual(un.price, null);
    assert.strictEqual(un.unavailable, true);
  });

  // 3) 筛选归因与多链接站点剥离单测
  await test('modules/filter-engine: 剔除归因 & stripSiteFilterForLinks', () => {
    const fe = require(path.join(PLUGIN_ROOT, 'erp', 'modules', 'filter-engine.js'));
    assert.strictEqual(fe.explainCollectFilterReject({ asin: 'B01', site: 'fr', rankParent: null }, { rankMax: 300000 }), 'rank_missing');
    assert.strictEqual(fe.explainCollectFilterReject({ asin: 'B01', site: 'fr', rankParent: 500000 }, { rankMax: 300000 }), 'rank_max');
    assert.strictEqual(fe.explainCollectFilterReject({ asin: 'B01', site: 'fr', price: 5 }, { priceMin: 10 }), 'price_min');
    assert.strictEqual(fe.explainCollectFilterReject({ asin: 'B01', site: 'fr' }, { sites: ['de'] }), 'site_mismatch');
    const stripped = fe.stripSiteFilterForLinks({ sites: ['de'], site: 'de', rankMax: 200000 });
    assert.strictEqual(stripped.sites, undefined);
    assert.strictEqual(stripped.site, undefined);
    assert.strictEqual(stripped.rankMax, 200000);
  });

  // 4) BG 缓存模块单测
  await test('modules/bg-cache: 72h TTL / ERROR 拒存 / 上限裁剪', () => {
    const { createBgCache } = require(path.join(PLUGIN_ROOT, 'erp', 'modules', 'bg-cache.js'));
    const c = createBgCache(null, { ttlMs: 1000, maxEntries: 5 });
    assert.strictEqual(c.set('B000000001', 'DE', 'ERROR'), false);
    assert.strictEqual(c.set('B000000001', 'DE', 'OK', '2026-12-06 00:00:00'), true);
    const tFresh = Date.parse('2026-12-06T00:00:00.500Z');
    const tExpired = Date.parse('2026-12-06T00:00:05.000Z');
    assert.ok(c.get('B000000001', 'DE', tFresh));
    assert.strictEqual(c.get('B000000001', 'DE', tExpired), null);
    for (let i = 2; i <= 8; i++) c.set('B00000000' + i, 'DE', 'OK', '2026-12-06 00:00:00');
    c.trim();
    assert.ok(c.size() <= 5, 'Expected size <= 5 after trim, got ' + c.size());
  });

  // 5) 采集记录单次任务合并与去重单测
  await test('modules/collect-reports: 1 次任务 = 1 条记录 & 区间重叠去重', () => {
    const { mergeOrInsertReport, dedupeCollectLogs } = require(path.join(PLUGIN_ROOT, 'erp', 'modules', 'collect-reports.js'));
    let list = [];
    const r1 = mergeOrInsertReport(list, { mode: 'links', runId: 'run-1', name: 'A', summary: { added: 5 } }, { asins: ['B01@uk', 'B02@uk'] });
    list = r1.list;
    const r2 = mergeOrInsertReport(list, { mode: 'links', runId: 'run-1', name: 'A', summary: { added: 10 } }, { asins: ['B02@uk', 'B03@uk'] });
    list = r2.list;
    assert.strictEqual(list.length, 1);
    assert.deepStrictEqual(list[0].asins.sort(), ['B01@uk', 'B02@uk', 'B03@uk']);

    const toMs = (s) => Date.parse(String(s).replace(' ', 'T') + 'Z');
    const merged = dedupeCollectLogs(
      [{ from: '2026-12-06 01:10:00', to: '2026-12-06 01:45:00', name: '历史批次' }],
      [{ at: '2026-12-06 02:00:00', fromUtc: '2026-12-06 01:00:00', toUtc: '2026-12-06 02:00:00', runId: 'run-1', name: '任务1' }],
      toMs
    );
    assert.strictEqual(merged.length, 1);
    assert.strictEqual(merged[0].runId, 'run-1');
  });

  // 6) 实时 ERP 服务健康检查 + 独立网页版已下线校验
  await test('实时 ERP /api/health & 独立网页版已移除 (/)', async () => {
    const h = await (await fetch(ERP_URL + '/api/health')).json();
    assert.strictEqual(h.ok, true);
    assert.ok(h.rssMB < 1500, 'ERP RSS too high: ' + h.rssMB + 'MB');
    const root = await (await fetch(ERP_URL + '/')).json();
    assert.strictEqual(root.ok, true);
    assert.strictEqual(root.service, 'zying-erp-api');
  });

  // 7) 实时 BG 站点隔离校验
  await test('实时 /api/bg/auto siteOnly=1 严格站点隔离', async () => {
    const r = await (await fetch(ERP_URL + '/api/bg/auto?site=us&siteOnly=1&limit=3&asins=B0FK4BP45B')).json();
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.noSiteAccount, true);
    assert.strictEqual(r.probed, 0);
  });

  // 8) 实时采集记录 runId 唯一性校验
  await test('实时 /api/collect/logs 无重复 runId', async () => {
    const r = await (await fetch(ERP_URL + '/api/collect/logs?limit=250')).json();
    const seen = new Set();
    for (const lg of (r.logs || [])) {
      if (!lg.runId) continue;
      assert.strictEqual(seen.has(lg.runId), false, 'Duplicate runId in collect/logs: ' + lg.runId);
      seen.add(lg.runId);
    }
  });

  // 9) 实时异步全量补采回归
  await test('实时异步 /api/products/backfill-all (items + result 轮询)', async () => {
    const st = await (await fetch(ERP_URL + '/api/products/backfill-all', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items: [{ asin: 'B0FK4BP45B', site: 'uk' }], async: true }),
    })).json();
    assert.strictEqual(st.ok, true);
    assert.strictEqual(st.started, true);
    let res = null;
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const rr = await (await fetch(ERP_URL + '/api/products/backfill-all/result')).json();
      if (rr.ready) { res = rr; break; }
    }
    assert.ok(res && res.ok && res.updated >= 1 && res.bgChecked >= 1, 'Backfill failed: ' + JSON.stringify(res));
  });

  // 10) 浏览器扩展语法 + 前后端路由对齐校验
  await test('浏览器扩展 02-browser-extension 全部 JS 语法 + 路由零缺失', () => {
    if (!fs.existsSync(EXT_ROOT)) return;
    const extFiles = fs.readdirSync(EXT_ROOT).filter((f) => f.endsWith('.js'));
    assert.ok(extFiles.length >= 4, 'Expected >=4 extension JS files');
    const serverSrc = fs.readFileSync(path.join(PLUGIN_ROOT, 'erp', 'server.js'), 'utf8');
    for (const f of extFiles) {
      const full = path.join(EXT_ROOT, f);
      const r = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
      assert.strictEqual(r.status, 0, `${f}: ${r.stderr}`);
      const src = fs.readFileSync(full, 'utf8');
      const re = /['"`](\/api\/[a-zA-Z0-9_\/-]+)(?:\?|['"`\$])/g;
      let m;
      while ((m = re.exec(src))) {
        const p = m[1];
        const ok = serverSrc.includes(p) || (p.split('/').length >= 4 && serverSrc.includes(p.split('/').slice(0, 3).join('/') + '/'));
        assert.ok(ok, `Extension ${f} calls missing route: ${p}`);
      }
    }
  });

  // 11) 运费预估（含实时失败自动兜底）、汇率、利润测算、类目分析、上架/精灵状态
  await test('核心业务接口: freight / rates / profit / market / ifast / sprite', async () => {
    const frCh = await (await fetch(ERP_URL + '/api/zy/freight/channels')).json();
    assert.strictEqual(frCh.ok, true, 'freight/channels failed: ' + JSON.stringify(frCh));
    assert.ok(frCh.count >= 1, 'Expected >=1 freight channel');

    const frQ = await (await fetch(ERP_URL + '/api/zy/freight/quote?country=GB&weight=300')).json();
    assert.strictEqual(frQ.ok, true, 'freight/quote GET failed');
    assert.ok(frQ.picked && frQ.picked.price > 0, 'Expected positive freight price');

    const frPost = await (await fetch(ERP_URL + '/api/zy/freight/quote', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ country: 'DE', weightG: 300 }),
    })).json();
    assert.strictEqual(frPost.ok, true, 'freight/quote POST failed');
    assert.ok(frPost.picked && frPost.picked.price > 0);

    const rates = await (await fetch(ERP_URL + '/api/rates')).json();
    assert.strictEqual(rates.ok, true);
    assert.ok(rates.rates && rates.rates.GBP > 0 && rates.rates.EUR > 0);

    const market = await (await fetch(ERP_URL + '/api/market/list?format=json')).json();
    assert.strictEqual(market.ok, true);
    assert.ok(Array.isArray(market.rows));

    const ifast = await (await fetch(ERP_URL + '/api/ifast/status')).json();
    assert.strictEqual(ifast.ok, true);
    const sprite = await (await fetch(ERP_URL + '/api/sprite/status')).json();
    assert.strictEqual(sprite.ok, true);
  });

  // 12) 采集接口空参数防误触发（必须返回 400，不得静默启动全库扫描或写空报告）
  await test('采集接口空参数 400 校验 (direct / follow-shop-aod / follow-shop-batch)', async () => {
    for (const [ep, body] of [
      ['/api/collect/direct', { url: '' }],
      ['/api/collect/follow-shop-aod', { url: '' }],
      ['/api/collect/follow-shop-batch', { urls: [] }],
    ]) {
      const r = await fetch(ERP_URL + ep, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.strictEqual(r.status, 400, `${ep} with empty input should return 400, got ${r.status}`);
    }
  });

  // 13) /api/zy/asin-sites 负缓存加速验证（二次查询 < 1000ms，优化前为 14,495ms）
  await test('/api/zy/asin-sites 缓存命中加速 (< 1000ms)', async () => {
    const u = ERP_URL + '/api/zy/asin-sites?asin=B000000000&sites=uk,de';
    await fetch(u); // warm (may hit negative cache)
    const t0 = Date.now();
    const r = await (await fetch(u)).json();
    const ms = Date.now() - t0;
    assert.strictEqual(r.ok, true);
    assert.ok(ms < 1000, `Expected cached asin-sites < 1000ms, got ${ms}ms`);
  });

  // 14) 可选：真实 1 页多链接采集端到端回归（验证跨站过滤剥离 + 1任务1记录）
  if (LIVE_COLLECT) {
    await test('端到端真实采集 /api/collect/shop-links (UK 1页 + 故意带 filter.sites=[de])', async () => {
      const start = await (await fetch(ERP_URL + '/api/collect/shop-links', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          urls: ['https://www.amazon.co.uk/s?me=A3SPBLF7LMQ31X'],
          shopPages: 1,
          collectBrands: false,
          withBG: true,
          bgExcludeUnsellable: true,
          filter: { sites: ['de'] },
        }),
      })).json();
      assert.strictEqual(start.ok, true);
      assert.strictEqual(start.started, true);
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const p = await (await fetch(ERP_URL + '/api/collect/progress')).json();
        if (!p.running) break;
      }
      const lr = await (await fetch(ERP_URL + '/api/collect/links-result')).json();
      assert.strictEqual(lr.ready, true);
      assert.ok(lr.shopProducts >= 10, 'Expected >=10 shopProducts, got ' + lr.shopProducts);
      assert.strictEqual(lr.filteredOut, 0, 'filter.sites=[de] leaked! filteredOut=' + lr.filteredOut);
      assert.ok((lr.added + lr.updated) > 0, 'Expected persisted > 0');
    });
  }

  console.log(`\n=== 回归结果: ${passed} 通过 / ${failed} 失败 ===`);
  process.exit(failed > 0 ? 1 : 0);
})();
