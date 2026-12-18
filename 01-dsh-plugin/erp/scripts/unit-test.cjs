'use strict';
/**
 * 纯内存单元测试（无网络、无副作用）
 * 用法: node erp/scripts/unit-test.cjs
 * 覆盖: products-db 事务回滚不污染快照 / filter-engine reviewsMax(null) / bg-cache 非法时间戳 / sell-state 重算 / sellerId 正则(防 {8 } 回归)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');   // .../01-dsh-plugin
let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); console.log('  PASS  ' + name); pass++; }
  catch (e) { console.log('  FAIL  ' + name + '  →  ' + (e && e.message)); fail++; }
}
function ok(c, m) { if (!c) throw new Error(m || '断言失败'); }
function eq(a, b, m) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || '不相等') + ': ' + JSON.stringify(a) + ' !== ' + JSON.stringify(b)); }

/* ---------- 1) products-db：事务失败不得污染内存快照 ---------- */
t('products-db: 事务失败后快照不变（不静默丢数）', () => {
  const { createProductsStore } = require(path.join(ROOT, 'erp', 'products-db.js'));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-db-'));
  try {
    const store = createProductsStore(dir);
    store.loadAll();
    store.syncAll([{ asin: 'AAA', site: 'de', title: 'A' }]);
    eq(store._snapshotKeys(), ['AAA@de'], '首次写入后快照');
    // 关闭底层库，制造事务失败
    store.close();
    let threw = false;
    try { store.syncAll([{ asin: 'AAA', site: 'de', title: 'A' }, { asin: 'BBB', site: 'de', title: 'B' }]); }
    catch (e) { threw = true; }
    ok(threw, '关闭库后 syncAll 应抛错');
    eq(store._snapshotKeys(), ['AAA@de'], '事务失败后快照不得包含未提交的 BBB');
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {}
  }
});

/* ---------- 2) filter-engine：reviews 未采到(null) 不能当 0 ---------- */
t('filter-engine: reviewsMax 遇到 reviews=null 返回 reviews_missing', () => {
  const fe = require(path.join(ROOT, 'erp', 'modules', 'filter-engine.js'));
  const noData = { asin: 'X', site: 'de', price: 10 };
  eq(fe.explainCollectFilterReject(noData, { reviewsMax: 1000 }), 'reviews_missing', 'null 评论数');
  eq(fe.explainCollectFilterReject(noData, { reviewsMin: 10 }), 'reviews_missing', 'null 评论数(min)');
  const withData = { asin: 'X', site: 'de', price: 10, reviews: 5 };
  ok(fe.explainCollectFilterReject(withData, { reviewsMax: 1000 }) !== 'reviews' && fe.explainCollectFilterReject(withData, { reviewsMax: 1000 }) !== 'reviews_missing', '有数据时不应命中 reviews');
  eq(fe.explainCollectFilterReject(withData, { reviewsMax: 3 }), 'reviews', '超过上限');
});

/* ---------- 3) bg-cache：非法时间戳视为过期 ---------- */
t('bg-cache: 非法时间戳 isFresh 返回 false', () => {
  const { createBgCache } = require(path.join(ROOT, 'erp', 'modules', 'bg-cache.js'));
  const c = createBgCache(null, { ttlMs: 3600 * 1000 });
  eq(c.isFresh({ status: 'OK', at: 'not-a-date' }), false, '非法时间戳');
  eq(c.isFresh({ status: 'OK', at: new Date().toISOString() }), true, '合法时间戳');
  eq(c.isFresh({ status: 'ERROR', at: new Date().toISOString() }), false, 'ERROR 不缓存');
  eq(c.isFresh(null), false, '空 entry');
});

/* ---------- 4) 语法巡检：本包非 vendor 的 JS/CJS ---------- */
t('syntax: erp/modules 与关键文件可被 require', () => {
  require(path.join(ROOT, 'erp', 'modules', 'bg-cache.js'));
  require(path.join(ROOT, 'erp', 'modules', 'filter-engine.js'));
  require(path.join(ROOT, 'erp', 'modules', 'collect-reports.js'));
});

/* ---------- 5) sell-state：可售状态重算（OK / RESTRICTED / 未知 混合） ---------- */
t('sell-state: 混合 BG 状态重算 sellable/unsellable/unknown', () => {
  const ss = require(path.join(ROOT, 'erp', 'modules', 'sell-state.js'));
  const siteOf = (ab) => ({ DE: 'DE', GB: 'GB', FR: 'FR' }[ab] || null);
  // 有 OK：可售
  let r = ss.computeSellState({ DE: { status: 'OK' }, GB: { status: 'RESTRICTED' } }, siteOf);
  eq(r.sellableStoreAbbrs, ['DE'], 'OK 店铺缩写');
  eq(r.sellableSites, ['DE'], '可售站点');
  eq(r.sellableStoreCount, 1, '可售站点数');
  eq(r.sellState, 'sellable', '有可售');
  // 全是明确不可售：unsellable
  r = ss.computeSellState({ DE: { status: 'RESTRICTED' }, GB: { status: 'NOT_ELIGIBLE' } }, siteOf);
  eq(r.sellableSites, [], '无 OK');
  eq(r.sellState, 'unsellable', '明确不可售');
  // 完全没记录：unknown
  r = ss.computeSellState({}, siteOf);
  eq(r.sellState, 'unknown', '无记录');
  // 多店铺同站点去重
  r = ss.computeSellState({ DE: { status: 'OK' }, GB: { status: 'OK' } }, (ab) => (ab === 'GB' ? 'DE' : ab));
  eq(r.sellableStoreCount, 1, '同站点去重');
  eq(r.sellableStoreAbbrs.length, 2, '店铺缩写不去重');
});

/* ---------- 6) sellerId 正则：店铺链接解析（防 {8 } 笔误回归） ---------- */
t('seller-regex: 店铺链接 sellerId 解析（{8 } 回归防护）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'erp', 'server.js'), 'utf8');
  ok(src.indexOf('{8 }') < 0, 'server.js 里不得出现带空格的 {8 } 正则（会让店铺采集完全失效）');
  ok(src.indexOf('([A-Z0-9]{8,})') >= 0, 'sellerId 正则必须是 {8,}');
  const pick = (su) => (su.match(/[?&](?:seller|me)=([A-Z0-9]{8,})/i) || [])[1];
  eq(pick('https://www.amazon.co.uk/sp?seller=A3HLSOKB3W8O88'), 'A3HLSOKB3W8O88', '/sp?seller= 解析');
  eq(pick('https://www.amazon.co.uk/s?me=A3HLSOKB3W8O88'), 'A3HLSOKB3W8O88', '/s?me= 解析');
  eq(pick('https://www.amazon.co.uk/s?i=merchant-items&me=A3HLSOKB3W8O88'), 'A3HLSOKB3W8O88', '&me= 解析');
  eq(pick('https://www.amazon.co.uk/s?me=A3HLSOKB3W8O88&page=2'), 'A3HLSOKB3W8O88', '带其它 query 也能解析');
  eq(pick('https://www.amazon.co.uk/dp/B0CXLY71HT'), undefined, '商品链接不应被判成店铺');
});

/* ---------- 7) amazonListParser.detectPagination ---------- */
t('amazon-list-parser: detectPagination（有下一页 / 末页 / 挑战页 / 空 HTML）', () => {
  const alp = require(path.join(ROOT, 'erp', 'amazon-list-parser.js'));
  const hasNextHtml = '<div class="s-pagination-strip">' +
    '<span class="s-pagination-item s-pagination-selected">2</span>' +
    '<a class="s-pagination-item s-pagination-button" href="/s?page=3">3</a>' +
    '<span class="s-pagination-item s-pagination-disabled" aria-disabled="true">7</span>' +
    '<a href="/s?page=3" class="s-pagination-item s-pagination-next s-pagination-button">Next</a></div>';
  eq(alp.detectPagination(hasNextHtml), { isChallenge: false, hasNext: true, pageNo: 2, pageMax: 7 }, '有下一页');

  const lastPageHtml = '<div class="s-pagination-strip">' +
    '<span class="s-pagination-item s-pagination-selected">7</span>' +
    '<span class="s-pagination-item s-pagination-next s-pagination-disabled" aria-disabled="true">Next</span></div>';
  eq(alp.detectPagination(lastPageHtml), { isChallenge: false, hasNext: false, pageNo: 7, pageMax: 7 }, 's-pagination-disabled 末页');

  const ariaDisabledHtml = '<a class="s-pagination-item s-pagination-next" aria-disabled="true">Next</a>';
  eq(alp.detectPagination(ariaDisabledHtml).hasNext, false, 'aria-disabled="true" 末页');

  const challengeHtml = '<html><head><title>Robot Check</title></head><body>Enter the characters you see below / errors/validateCaptcha</body></html>';
  eq(alp.detectPagination(challengeHtml).isChallenge, true, '挑战页识别');

  const deChallengeHtml = '<html><body>Bitte bestätigen Sie, dass Sie kein Roboter sind</body></html>';
  eq(alp.detectPagination(deChallengeHtml).isChallenge, true, '德语挑战页识别');

  eq(alp.detectPagination(''), { isChallenge: false, hasNext: null, pageNo: null, pageMax: null }, '空 HTML');
});

/* ---------- 8-11) server.js 核心 P0 单元测试（隔离临时 ZYING_DATA，纯内存无网络） ---------- */
async function ta(name, fn) {
  try { await fn(); console.log('  PASS  ' + name); pass++; }
  catch (e) { console.log('  FAIL  ' + name + '  →  ' + (e && e.message)); fail++; }
}

(async () => {
  const srvDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-srv-'));
  const prevData = process.env.ZYING_DATA;
  process.env.ZYING_DATA = srvDir;
  let srv = null;
  try {
    srv = require(path.join(ROOT, 'erp', 'server.js'));

    /* 8) URL 解析：&me= / /s?me= / /sp?seller= / /dp/ASIN / marketplaceID */
    t('url-parse: parseShopLinkMeta 兼容 &me= / /s?me= / /sp?seller= / /dp/ASIN / marketplaceID', () => {
      eq(srv.parseShopLinkMeta('https://www.amazon.de/s?i=merchant-items&me=A3HLSOKB3W8O88'), {
        sellerId: 'A3HLSOKB3W8O88', asin: null, marketplaceId: null
      }, '&me= 店铺链接');
      eq(srv.parseShopLinkMeta('https://www.amazon.co.uk/s?marketplaceID=A1F83G8C2ARO7P&me=A1BCDEF23456'), {
        sellerId: 'A1BCDEF23456', asin: null, marketplaceId: 'A1F83G8C2ARO7P'
      }, 'marketplaceID + &me=');
      eq(srv.parseShopLinkMeta('https://www.amazon.co.uk/s?me=A3HLSOKB3W8O88&marketplaceID=A1F83G8C2ARO7P'), {
        sellerId: 'A3HLSOKB3W8O88', asin: null, marketplaceId: 'A1F83G8C2ARO7P'
      }, '/s?me= + marketplaceID');
      eq(srv.parseShopLinkMeta('https://www.amazon.de/sp?ie=UTF8&seller=A9XYZ1234567&marketplaceID=A1PA6795UKMFR9'), {
        sellerId: 'A9XYZ1234567', asin: null, marketplaceId: 'A1PA6795UKMFR9'
      }, '/sp?seller=');
      eq(srv.parseShopLinkMeta('https://www.amazon.co.uk/dp/B0CXLY71HT?th=1'), {
        sellerId: null, asin: 'B0CXLY71HT', marketplaceId: null
      }, '/dp/ASIN 商品链接');
    });

    /* 9) hcFetchListPages：首遇 202/空页重试成功、3 次失败精确 stopReason、真实末页 reached-end、brandSourcePages=1 */
    await ta('hcFetchListPages: 退避重试 / 精确 stopReason / reached-end / brandSourcePages=1', async () => {
      const mkPage = (asins, nextDisabled, pNo, pMax) =>
        asins.map((a) => '<div data-asin="' + a + '"></div>').join('') +
        '<span class="s-pagination-item s-pagination-selected">' + pNo + '</span>' +
        '<span class="s-pagination-item">' + pMax + '</span>' +
        (nextDisabled
          ? '<span class="s-pagination-item s-pagination-next s-pagination-disabled" aria-disabled="true">Next</span>'
          : '<a class="s-pagination-item s-pagination-next s-pagination-button" href="#">Next</a>');

      // 9a) 第 1 页首遇 202、第 2 次空页、第 3 次成功（刷新 cookie）；第 2 页有末页标记 → reached-end，brandSourcePages=1 只收第 1 页
      let calls = 0;
      let refreshed = 0;
      const delays = [];
      const meta1 = { brandSourcePages: 1 };
      const got1 = await srv.hcFetchListPages({
        buildUrl: (p) => '/s?me=ATEST123456&page=' + p,
        site: 'de', pages: 5, maxItems: 0, metaOut: meta1, label: '单测店铺',
        sleepFn: async (ms) => { delays.push(ms); },
        refreshCookies: async () => { refreshed++; return { count: 5 }; },
        isStopped: () => false,
        onProgress: () => {},
        cacheCards: () => {},
        fetcher: async (_site, url) => {
          calls++;
          if (url.endsWith('page=1')) {
            if (calls === 1) return { status: 202, html: '' };
            if (calls === 2) return { status: 200, html: '<div>empty</div>' };
            return { status: 200, html: mkPage(['B000000001', 'B000000002'], false, 1, 2) };
          }
          if (url.endsWith('page=2')) {
            return { status: 200, html: mkPage(['B000000003', 'B000000004'], true, 2, 2) };
          }
          throw new Error('不应继续请求第 3 页: ' + url);
        }
      });
      eq(got1, ['B000000001', 'B000000002', 'B000000003', 'B000000004'], '两页全部 ASIN');
      eq(meta1.pagesFetched, 2, '实际翻页数=2');
      eq(meta1.stopReason, 'reached-end', '真实末页 stopReason');
      eq(meta1.brandSourceAsins, ['B000000001', 'B000000002'], 'brandSourcePages=1 精确只收第 1 页 ASIN');
      ok(refreshed === 1, '第 2 次重试前强刷 cookie 1 次，实际=' + refreshed);
      ok(delays[0] >= 1500 && delays[1] >= 3500, '前两次退避分别为 1500+ / 3500+ms');

      // 9b) 3 次重试全部失败（HTTP 202 / 挑战页 / 空页）→ 精确 stopReason，第 3 次重试切 forceNodeFetch
      const nodeFlags = [];
      const meta202 = { brandSourcePages: 1 };
      const got202 = await srv.hcFetchListPages({
        buildUrl: (p) => '/s?me=AFAIL202&page=' + p,
        site: 'de', pages: 3, maxItems: 0, metaOut: meta202, label: '失败202',
        sleepFn: async () => {}, refreshCookies: async () => ({}), isStopped: () => false, onProgress: () => {}, cacheCards: () => {},
        fetcher: async (_s, _u, opts) => { nodeFlags.push(!!(opts && opts.forceNodeFetch)); return { status: 202, html: '' }; }
      });
      eq(got202, [], '202 失败返回空');
      eq(meta202.stopReason, 'http-202', '精确返回 http-202');
      eq(nodeFlags, [false, false, false, true], '1 次初试 + 3 次重试，第 3 次重试强制切 Node fetch');

      const metaCap = { brandSourcePages: 1 };
      await srv.hcFetchListPages({
        buildUrl: (p) => '/s?me=ACAP&page=' + p,
        site: 'de', pages: 2, maxItems: 0, metaOut: metaCap, label: '挑战页',
        sleepFn: async () => {}, refreshCookies: async () => ({}), isStopped: () => false, onProgress: () => {}, cacheCards: () => {},
        fetcher: async () => ({ status: 200, html: '<html>Robot Check / validateCaptcha</html>' })
      });
      eq(metaCap.stopReason, 'challenge-page', '精确返回 challenge-page');

      const metaEmpty = { brandSourcePages: 1 };
      await srv.hcFetchListPages({
        buildUrl: (p) => '/s?me=AEMPTY&page=' + p,
        site: 'de', pages: 2, maxItems: 0, metaOut: metaEmpty, label: '空页',
        sleepFn: async () => {}, refreshCookies: async () => ({}), isStopped: () => false, onProgress: () => {}, cacheCards: () => {},
        fetcher: async () => ({ status: 200, html: '<html><body>nothing here</body></html>' })
      });
      eq(metaEmpty.stopReason, 'empty-page', '精确返回 empty-page');
    });

    /* 10) cdpConnect：断线立即 reject pending、不泄漏定时器、握手超时与非法 JSON 容错 */
    await ta('cdpConnect: 断线立刻 reject pending / 握手超时 / readyState 检查 / 非法 JSON 容错', async () => {
      class MockWS {
        constructor() {
          this.readyState = 0;
          this.closed = false;
          this.sent = [];
        }
        send(data) { this.sent.push(data); }
        close() { this.closed = true; this.readyState = 3; }
        triggerOpen() { this.readyState = 1; if (this.onopen) this.onopen(); }
        triggerMessage(raw) { if (this.onmessage) this.onmessage({ data: raw }); }
        triggerClose(code) { this.readyState = 3; if (this.onclose) this.onclose({ code }); }
      }

      // 10a) 正常握手 → 非法 JSON 不崩 → 发两个挂起请求 → 断线立刻 reject 且 pending 归零
      let wsInst = null;
      const connP = srv.cdpConnect('ws://mock/1', {
        WebSocketCtor: class extends MockWS { constructor(u) { super(u); wsInst = this; } },
        handshakeTimeoutMs: 500,
        sendTimeoutMs: 30000
      });
      wsInst.triggerOpen();
      const conn = await connP;
      wsInst.triggerMessage('not-valid-json{{{'); // 不得抛错
      const p1 = conn.send('Runtime.evaluate', { expression: '1' });
      const p2 = conn.send('Page.navigate', { url: 'https://example.com' });
      eq(conn._pendingCount(), 2, '挂起 2 个请求');

      const t0 = Date.now();
      wsInst.triggerClose(1006);
      const r1 = await p1.then(() => 'ok', (e) => e.message);
      const r2 = await p2.then(() => 'ok', (e) => e.message);
      ok(Date.now() - t0 < 500, '断线应立刻 reject（不得空等 30s）');
      ok(r1.includes('关闭') && r2.includes('关闭'), '断线错误消息清晰');
      eq(conn._pendingCount(), 0, '断线后 pending 清空无泄漏');

      // 断线后再次 send 立刻 reject
      const r3 = await conn.send('Runtime.evaluate', {}).then(() => 'ok', (e) => e.message);
      ok(r3.includes('未就绪'), 'readyState !== 1 立刻 reject');

      // 10b) 握手超时主动 close 并 reject
      let wsSlow = null;
      const slowErr = await srv.cdpConnect('ws://mock/slow', {
        WebSocketCtor: class extends MockWS { constructor(u) { super(u); wsSlow = this; } },
        handshakeTimeoutMs: 60
      }).then(() => 'ok', (e) => e.message);
      ok(slowErr.includes('握手超时'), '握手超时 reject');
      ok(wsSlow && wsSlow.closed === true, '握手超时主动 ws.close()');
    });

    /* 11) 详情缓存保护：风控空壳页不入 hcDetailCache */
    await ta('fetchAndParseDetailHttp: 风控页与全空壳页不写入 hcDetailCache', async () => {
      srv.hcDetailCache.clear();
      const pad = '<!-- ' + 'x'.repeat(1200) + ' -->';
      const capRes = await srv.fetchAndParseDetailHttp('B0CAPTEST1', 'de', {
        fresh: true,
        fetcher: async () => ({
          status: 200,
          html: '<html><title>Robot Check</title><body>validateCaptcha<span id="productTitle">Fake</span>' + pad + '</body></html>'
        })
      });
      eq(capRes, null, '挑战页返回 null');
      eq(srv.hcDetailCache.has('B0CAPTEST1@de'), false, '挑战页严禁入缓存');

      // 带占位主图但 title/brand/price 全空的壳页（parseDetailHtml 会返回非 null 对象，必须由防毒门禁拦截）
      const emptyRes = await srv.fetchAndParseDetailHttp('B0EMPTEST2', 'de', {
        fresh: true,
        fetcher: async () => ({
          status: 200,
          html: '<html><body><img id="landingImage" src="https://m.media-amazon.com/images/I/placeholder.jpg"/>' + pad + '</body></html>'
        })
      });
      eq(emptyRes, null, 'title/brand/price 全空壳页返回 null');
      eq(srv.hcDetailCache.has('B0EMPTEST2@de'), false, '全空壳页严禁入缓存');

      const okRes = await srv.fetchAndParseDetailHttp('B0GOODTST3', 'de', {
        fresh: true,
        fetcher: async () => ({
          status: 200,
          html: '<html><body><span id="productTitle">Test Widget Pro</span><a id="bylineInfo">Brand: AcmeCo</a><span class="a-price"><span class="a-offscreen">€19.99</span></span>' + pad + '</body></html>'
        })
      });
      ok(okRes && okRes.title && okRes.title.includes('Test Widget Pro'), '正常详情页解析成功');
      eq(srv.hcDetailCache.has('B0GOODTST3@de'), true, '正常详情页正常入缓存');
    });

    /* 12) updateRateState：6→4→2 降档 + 12 连胜恢复 + 清零计数 */
    t('updateRateState: 站点风控 6→4→2 降档与 12 连胜恢复', () => {
      const rs = { throttledUntil: 0, gapMs: 0, cleanStreak: 0, warmedAt: 0, maxConc: 6 };
      srv.updateRateState(rs, { healthy: false, status: 202, nowMs: 1000, randMs: 100 });
      eq(rs.maxConc, 4, '首遇 202 从 6 降到 4');
      eq(rs.cleanStreak, 0, '命中风控 cleanStreak 归零');
      ok(rs.gapMs > 0 && rs.throttledUntil > 1000, '写入冷却与间隔');

      srv.updateRateState(rs, { healthy: false, status: 200, challenge: true, nowMs: 2000, randMs: 100 });
      eq(rs.maxConc, 2, '再遇挑战页从 4 降到 2');

      srv.updateRateState(rs, { healthy: false, status: 503, nowMs: 3000, randMs: 100 });
      eq(rs.maxConc, 2, '503 下限保护为 2');

      srv.updateRateState(rs, { healthy: false, status: 429, nowMs: 4000, randMs: 100 });
      eq(rs.maxConc, 2, '429 下限保护为 2');

      for (let i = 0; i < 11; i++) srv.updateRateState(rs, { healthy: true, status: 200 });
      eq(rs.maxConc, 2, '连胜 11 次尚未升档');
      eq(rs.cleanStreak, 11, 'cleanStreak 累计到 11');
      eq(rs.gapMs, 0, '连胜 >=8 清除 gapMs');

      srv.updateRateState(rs, { healthy: true, status: 200 });
      eq(rs.maxConc, 3, '第 12 次连胜升档 2→3');
      eq(rs.cleanStreak, 0, '升档后 cleanStreak 清零');

      for (let step = 4; step <= 6; step++) {
        for (let i = 0; i < 12; i++) srv.updateRateState(rs, { healthy: true, status: 200 });
        eq(rs.maxConc, step, '继续 12 连胜恢复到 ' + step);
      }
      for (let i = 0; i < 12; i++) srv.updateRateState(rs, { healthy: true, status: 200 });
      eq(rs.maxConc, 6, '上限封顶 6');
    });

    /* 13) classifyBgSkipReason：missing_wasm / no_token / no_usable_store */
    t('classifyBgSkipReason: 精准区分 missing_wasm / no_token / no_usable_store', () => {
      eq(srv.classifyBgSkipReason({ error: '缺少签名模块: zy-security.wasm', wasmExists: true, hasToken: true, usableCount: 0 }), 'missing_wasm', '错误含缺少签名模块');
      eq(srv.classifyBgSkipReason({ wasmExists: false, hasToken: true, usableCount: 0 }), 'missing_wasm', 'wasm 文件不存在');
      eq(srv.classifyBgSkipReason({ wasmExists: true, hasToken: false, usableCount: 0 }), 'no_token', '无登录 token');
      eq(srv.classifyBgSkipReason({ wasmExists: true, hasToken: true, usableCount: 0 }), 'no_usable_store', '有 token 但 0 可用店铺');
      eq(srv.classifyBgSkipReason({ wasmExists: true, hasToken: true, usableCount: 2 }), null, '有可用店铺返回 null');
    });

    /* 14) HTTP linkJobStore 续跑：跳过已完成单元 + 保留已登记品牌 + 失败重跑 */
    await ta('hcCollectMode(links): linkJobStore 断点续跑跳过 done 单元并保留已登记品牌', async () => {
      const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-ljob-'));
      try {
        const store = new srv.linkJobs.JobStore(jobDir);
        const u1 = 'https://www.amazon.co.uk/s?me=ASELLER00001';
        const u2 = 'https://www.amazon.co.uk/s?me=ASELLER00002';
        const job = srv.linkJobs.newJob([u1, u2], { shopPages: 2, brandSourcePages: 1, brandPages: 1, collectBrands: true });
        job.status = 'running';
        store.save(job, true);

        // 第 1 轮：店铺 1 跑完并登记 BrandAlpha；到店铺 2 时收到停止信号
        let stopFlag = false;
        const shopCalls1 = [];
        const brandCalls1 = [];
        const r1 = await srv.hcCollectMode('links', { urls: [u1, u2], shopPages: 2, brandSourcePages: 1, brandPages: 1, collectBrands: true }, {
          job, store,
          hooks: {
            collectStopRequested: () => stopFlag,
            localeFixHttp: async () => ({ ok: true }),
            hcWatchOpen: async () => {},
            bringCollectBrowserFront: async () => {},
            bumpCollectProgress: () => {},
            sleep: async () => {},
            hcShopAsins: async (sellerId, _site, _pages, _max, metaOut) => {
              shopCalls1.push(sellerId);
              if (sellerId === 'ASELLER00001') {
                metaOut.pagesFetched = 1;
                metaOut.stopReason = 'reached-end';
                metaOut.brandSourceAsins = ['B0SHOP1001'];
                return ['B0SHOP1001'];
              }
              stopFlag = true;
              metaOut.pagesFetched = 0;
              metaOut.stopReason = 'stopped';
              metaOut.brandSourceAsins = [];
              return [];
            },
            hcStreamCollectAndPersist: async (asins) => {
              const map = {};
              if (asins.includes('B0SHOP1001')) map.B0SHOP1001 = 'BrandAlpha';
              if (asins.includes('B0SHOP2001')) map.B0SHOP2001 = 'BrandBeta';
              return { created: asins.length, updated: 0, failed: 0, discoveredBrandByAsin: map, discoveredBrands: Object.values(map) };
            },
            hcBrandAsins: async (b) => { brandCalls1.push(b); return ['B0BRAND001']; }
          }
        });
        eq(r1.taskStatus, 'stopped', '第 1 轮中途停止落盘 stopped');
        eq(shopCalls1, ['ASELLER00001', 'ASELLER00002'], '第 1 轮跑了店 1 后在店 2 停止');
        eq(brandCalls1, [], '停止后不进入品牌阶段');

        // 从磁盘重读任务：核验店 1 done、店 2 pending、BrandAlpha 已提前登记为 pending
        const reloaded = store.get(job.id);
        ok(reloaded && reloaded.status === 'stopped', '磁盘文件为 stopped');
        eq(reloaded.links.find((x) => x.url === u1).status, 'done', '链接 1 已 done');
        eq(reloaded.links.find((x) => x.url === u2).status, 'pending', '链接 2 保持 pending');
        eq(reloaded.brands.map((b) => [b.brand, b.status]), [['BrandAlpha', 'pending']], 'BrandAlpha 已提前登记且为 pending');

        // 第 2 轮续跑：店 1 必须跳过、店 2 跑完并登记 BrandBeta；BrandAlpha 和 BrandBeta 都跑完
        const shopCalls2 = [];
        const brandCalls2 = [];
        const r2 = await srv.hcCollectMode('links', { urls: [u1, u2], shopPages: 2, brandSourcePages: 1, brandPages: 1, collectBrands: true }, {
          job: reloaded, store,
          hooks: {
            collectStopRequested: () => false,
            localeFixHttp: async () => ({ ok: true }),
            hcWatchOpen: async () => {},
            bringCollectBrowserFront: async () => {},
            bumpCollectProgress: () => {},
            sleep: async () => {},
            hcShopAsins: async (sellerId, _site, _pages, _max, metaOut) => {
              shopCalls2.push(sellerId);
              metaOut.pagesFetched = 1;
              metaOut.stopReason = 'reached-end';
              metaOut.brandSourceAsins = ['B0SHOP2001'];
              return ['B0SHOP2001'];
            },
            hcStreamCollectAndPersist: async (asins) => {
              const map = {};
              if (asins.includes('B0SHOP2001')) map.B0SHOP2001 = 'BrandBeta';
              return { created: asins.length, updated: 0, failed: 0, discoveredBrandByAsin: map, discoveredBrands: Object.values(map) };
            },
            hcBrandAsins: async (b, _site, _pages, _max, metaOut) => {
              brandCalls2.push(b);
              metaOut.pagesFetched = 1;
              metaOut.stopReason = 'reached-end';
              return [b === 'BrandAlpha' ? 'B0BRALPHA1' : 'B0BRBETA01'];
            }
          }
        });
        eq(shopCalls2, ['ASELLER00002'], '续跑严格跳过已完成的店 1，只跑店 2');
        eq(brandCalls2.sort(), ['BrandAlpha', 'BrandBeta'], '续跑同时补采已登记的 BrandAlpha 与新发现的 BrandBeta');
        eq(r2.taskStatus, 'done', '续跑完成后任务状态为 done');
        eq(r2.pending, 0, '续跑完成后待办归零');
        eq(r2.failed, 0, '续跑完成后失败归零');
      } finally {
        try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 15) 报告过滤摘要生成：describeCollectFilter / buildReportFilterSummary */
    t('report-filter-summary: 站点 + 实际生效过滤摘要 + 规则名', () => {
      eq(srv.describeCollectFilter({}), '无过滤', '空过滤');
      eq(srv.describeCollectFilter({ priceMin: 10, priceMax: 50, reviewsMax: 500 }), '价:10-50 + 评论:≤500', '多条件过滤');
      eq(srv.buildReportFilterSummary('uk', {}, ''), '站点:uk · 无过滤', '无过滤无规则');
      eq(srv.buildReportFilterSummary('de', { rankMax: 100000, priceMin: 15 }, 'DE高潜'), '站点:de · 大排名:≤100000 + 价:≥15 · 规则:DE高潜', '带过滤与规则名');
    });

    /* 16) P1-1: /dp/ASIN 2 卖家（1 成 1 败）+ onlyFailed=1 续跑 & 历史 done 父链接兜底 */
    await ta('P1-1: /dp/ASIN 部分卖家失败不误标 done，onlyFailed=1 续跑不重跑已完成卖家', async () => {
      const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-dp-'));
      try {
        const store = new srv.linkJobs.JobStore(jobDir);
        const dpUrl = 'https://www.amazon.co.uk/dp/B0TESTDP01';
        const job = srv.linkJobs.newJob([dpUrl], { shopPages: 1, collectBrands: false });
        job.status = 'running';
        store.save(job, true);

        const mkHooks = (failSet, callsOut) => ({
          collectStopRequested: () => false,
          localeFixHttp: async () => ({ ok: true }),
          hcWatchOpen: async () => {},
          bringCollectBrowserFront: async () => {},
          bumpCollectProgress: () => {},
          sleep: async () => {},
          hcSellersOf: async () => [
            { sellerId: 'ASELDP000001', name: 'SellerOne' },
            { sellerId: 'ASELDP000002', name: 'SellerTwo' }
          ],
          hcShopAsins: async (sellerId, _site, _pages, _max, metaOut) => {
            callsOut.push(sellerId);
            if (failSet.has(sellerId)) {
              metaOut.pagesFetched = 0;
              metaOut.stopReason = 'http-202';
              return [];
            }
            metaOut.pagesFetched = 1;
            metaOut.stopReason = 'reached-end';
            return [sellerId === 'ASELDP000001' ? 'B0DPITEM01' : 'B0DPITEM02'];
          },
          hcStreamCollectAndPersist: async (asins) => ({ created: asins.length, updated: 0, failed: 0, discoveredBrandByAsin: {}, discoveredBrands: [] }),
          hcBrandAsins: async () => []
        });

        // 第 1 轮：卖家 1 成功、卖家 2 失败 → 父级 link 必须标 failed（严禁 done），任务为 partial
        const calls1 = [];
        const r1 = await srv.hcCollectMode('links', { urls: [dpUrl], shopPages: 1, collectBrands: false }, {
          job, store, hooks: mkHooks(new Set(['ASELDP000002']), calls1)
        });
        eq(calls1, ['ASELDP000001', 'ASELDP000002'], '第 1 轮依次抓取 2 个卖家');
        const j1 = store.get(job.id);
        eq(j1.links[0].status, 'failed', '部分卖家失败时父级 link 必须为 failed');
        eq(j1.sellers.find((s) => s.sellerId === 'ASELDP000001').status, 'done', '卖家 1 已 done');
        eq(j1.sellers.find((s) => s.sellerId === 'ASELDP000002').status, 'failed', '卖家 2 为 failed');
        eq(r1.taskStatus, 'partial', '任务状态为 partial');
        eq(j1.batches[0].status, 'pending', '未全部完成时 batch 为 pending');

        // onlyFailed=1 重置：父级 link 与失败卖家重置为 pending，已完成卖家保留 done
        const resetN = srv.linkJobs.resetFailed(j1);
        ok(resetN >= 2, 'resetFailed 至少重置失败 link + 失败 seller，实际=' + resetN);
        eq(j1.links[0].status, 'pending', 'resetFailed 后父级 link 置回 pending');
        eq(j1.sellers.find((s) => s.sellerId === 'ASELDP000001').status, 'done', '已完成卖家保持 done');
        eq(j1.sellers.find((s) => s.sellerId === 'ASELDP000002').status, 'pending', '失败卖家置回 pending');

        // 第 2 轮续跑：卖家 1 不重复跑，卖家 2 补采成功 → 父级 link done、batch done、任务 done
        const calls2 = [];
        const r2 = await srv.hcCollectMode('links', { urls: [dpUrl], shopPages: 1, collectBrands: false }, {
          job: j1, store, hooks: mkHooks(new Set(), calls2)
        });
        eq(calls2, ['ASELDP000002'], '续跑严禁重复抓已完成卖家，只补抓卖家 2');
        const j2 = store.get(job.id);
        eq(j2.links[0].status, 'done', '全部卖家成功后父级 link 才标 done');
        eq(j2.batches[0].status, 'done', '完成后 batch 状态闭环为 done');
        eq(r2.taskStatus, 'done', '续跑完成任务为 done');
        eq(r2.pending, 0, 'pending 归零');
        eq(r2.failed, 0, 'failed 归零');

        // 历史遗留场景兜底：即使旧 job 父级 link 被错误标成 done，只要同 ASIN 下仍有 failed 卖家也不能跳过
        j2.links[0].status = 'done';
        j2.sellers.find((s) => s.sellerId === 'ASELDP000002').status = 'failed';
        const calls3 = [];
        const r3 = await srv.hcCollectMode('links', { urls: [dpUrl], shopPages: 1, collectBrands: false }, {
          job: j2, store, hooks: mkHooks(new Set(), calls3)
        });
        eq(calls3, ['ASELDP000002'], '旧 job 父级为 done 但存在 failed 卖家时不得跳过，且只补抓未完成卖家');
        eq(r3.taskStatus, 'done', '补抓后任务收敛为 done');
      } finally {
        try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 17) P1-2 + P2-1/P2-5: 品牌去重键一致性（跨站不互跳 + 同站大小写归一 + 翻页统计 + mark 持久化 sellerId） */
    await ta('P1-2: 品牌去重键跨站独立追踪 + 同站大小写变体归一不卡 partial + 品牌翻页计入统计', async () => {
      // 17a) 纯 link-jobs API 校验
      eq(srv.linkJobs.normBrandKey('UK', ' Anker '), 'uk::anker', 'normBrandKey 归一化');
      const uShop = 'https://www.amazon.co.uk/s?me=ASELBRAND001';
      const jApi = srv.linkJobs.newJob([uShop], { brandSourcePages: '' });
      eq(jApi.opts.brandSourcePages, 1, '空串 brandSourcePages 默认回退 1');
      srv.linkJobs.mark(jApi, 'link', 'done', { url: uShop, kind: 'shop', sellerId: 'ASELBRAND001', site: 'uk' });
      eq(jApi.links[0].sellerId, 'ASELBRAND001', 'mark(link) 持久化 sellerId');

      srv.linkJobs.upsertBrand(jApi, { brand: 'Anker', site: 'uk' });
      srv.linkJobs.upsertBrand(jApi, { brand: 'ANKER', site: 'uk' });
      srv.linkJobs.upsertBrand(jApi, { brand: 'Anker', site: 'de' });
      eq(jApi.brands.length, 2, '同站大小写合并为 1 条，跨站 uk/de 保留 2 条');
      srv.linkJobs.mark(jApi, 'brand', 'done', { brand: 'ANKER', site: 'uk', collected: 5 });
      eq(jApi.brands.find((b) => b.site === 'uk').status, 'done', 'uk:Anker 标记 done');
      eq(jApi.brands.find((b) => b.site === 'de').status, 'pending', 'de:Anker 不受 uk 影响仍为 pending');
      // 兼容旧条目无 site
      jApi.brands.push({ seq: 99, brand: 'Sony', site: null, status: 'pending', attempts: 0 });
      srv.linkJobs.mark(jApi, 'brand', 'done', { brand: 'sony', site: 'fr', collected: 3 });
      eq(jApi.brands.find((b) => b.brand === 'Sony').status, 'done', '兼容历史无 site 品牌条目按 lower(brand) 兜底匹配');

      // 17b) 端到端 hcCollectMode(links)：uk 发现 Anker + ANKER，de 发现 Anker
      const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-brand-'));
      try {
        const store = new srv.linkJobs.JobStore(jobDir);
        const uUk = 'https://www.amazon.co.uk/s?me=ASELUK000001';
        const uDe = 'https://www.amazon.de/s?me=ASELDE000002';
        const job = srv.linkJobs.newJob([uUk, uDe], { shopPages: 1, brandSourcePages: 1, brandPages: 2, collectBrands: true });
        // 预先塞入历史同站大小写重复条目，验证构建阶段自动归一不卡 partial
        job.brands.push({ seq: 101, brand: 'Anker', site: 'uk', status: 'pending', attempts: 0 });
        job.brands.push({ seq: 102, brand: 'ANKER', site: 'uk', status: 'pending', attempts: 0 });
        store.save(job, true);

        const brandCalls = [];
        const r = await srv.hcCollectMode('links', { urls: [uUk, uDe], shopPages: 1, brandSourcePages: 1, brandPages: 2, collectBrands: true }, {
          job, store,
          hooks: {
            collectStopRequested: () => false,
            localeFixHttp: async () => ({ ok: true }),
            hcWatchOpen: async () => {},
            bringCollectBrowserFront: async () => {},
            bumpCollectProgress: () => {},
            sleep: async () => {},
            hcShopAsins: async (sellerId, _site, _pages, _max, metaOut) => {
              metaOut.pagesFetched = 1;
              metaOut.stopReason = 'reached-end';
              if (sellerId === 'ASELUK000001') {
                metaOut.brandSourceAsins = ['B0UKITEM01', 'B0UKITEM02'];
                return ['B0UKITEM01', 'B0UKITEM02'];
              }
              metaOut.brandSourceAsins = ['B0DEITEM01'];
              return ['B0DEITEM01'];
            },
            hcStreamCollectAndPersist: async (asins) => {
              const map = {};
              if (asins.includes('B0UKITEM01')) map.B0UKITEM01 = 'Anker';
              if (asins.includes('B0UKITEM02')) map.B0UKITEM02 = 'ANKER';
              if (asins.includes('B0DEITEM01')) map.B0DEITEM01 = 'Anker';
              return { created: asins.length, updated: 0, failed: 0, discoveredBrandByAsin: map, discoveredBrands: Object.values(map) };
            },
            hcBrandAsins: async (b, bSite, _pages, _max, metaOut) => {
              brandCalls.push(bSite + '::' + b.toLowerCase());
              metaOut.pagesFetched = 2;
              metaOut.stopReason = 'reached-end';
              return [bSite === 'uk' ? 'B0BRUK0001' : 'B0BRDE0001'];
            }
          }
        });
        eq(brandCalls.sort(), ['de::anker', 'uk::anker'], 'uk/de 同名品牌独立各采 1 次，同站大小写不重复采');
        eq(r.taskStatus, 'done', '全部品牌完成后任务为 done（不卡 partial）');
        eq(r.pending, 0, '无残留大小写 pending 品牌');
        eq(r.brandPagesFetched, 4, '2 个品牌各翻 2 页 → brandPagesFetched=4');
        eq(r.pagesFetched, 6, '总翻页数包含店铺 2 页 + 品牌 4 页 = 6');
        const savedJob = store.get(job.id);
        eq(savedJob.brands.length, 2, '落盘 job.brands 精确保留 uk/de 两条');
        eq(savedJob.batches[0].status, 'done', '落盘 batches[0].status === done');
      } finally {
        try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 18) P1-3: hcRateState 冷启动并发初始化共享同一对象，200 不覆写 202/429 降档 */
    await ta('P1-3: hcRateState 冷启动并发初始化共享同一引用，并发 200 不覆写 202/429 降档', async () => {
      const testSite = 'unit_cold_nl';
      srv.hcRateState.delete(testSite);
      const refs = await Promise.all(Array.from({ length: 6 }, async () => srv.getOrInitRateState(testSite)));
      const stored = srv.hcRateState.get(testSite);
      ok(!!stored, '首次取出为空立刻写回 Map');
      for (const r of refs) ok(r === stored, '所有并发冷启动请求必须共享同一 rs 对象引用');

      // 请求 A 触发 202 降档 6→4，请求 B 紧随其后返回 200 → 不得抹平降档
      srv.updateRateState(refs[0], { healthy: false, status: 202, nowMs: 10000, randMs: 100 });
      srv.updateRateState(refs[1], { healthy: true, status: 200 });
      eq(stored.maxConc, 4, '并发 200 不得覆写 202 降档（maxConc 保持 4）');
      ok(stored.throttledUntil > 10000 && stored.gapMs > 0, '冷却与间隔保留不被清零');
      eq(stored.cleanStreak, 1, '200 在同一引用上累加 cleanStreak=1');

      // 再遇 429 降档 4→2
      srv.updateRateState(refs[2], { healthy: false, status: 429, nowMs: 20000, randMs: 100 });
      eq(stored.maxConc, 2, '429 继续在同一引用上降档到 2');
      srv.hcRateState.delete(testSite);
    });

    /* 19) P1-4 + P2-4: 409 防误清 collectProgress 锁 + __filterResolved 空过滤不被残留条件覆写 */
    await ta('P1-4 & P2-4: send(409) 不触发 clearCollectProgress；__filterResolved=true 保护空原过滤', async () => {
      // 19a) 409 防误清锁
      eq(srv.shouldClearCollectProgressOnSend(409, 'POST', '/api/collect/links', true), false, '409 严禁清除运行锁');
      eq(srv.shouldClearCollectProgressOnSend(409, 'POST', '/api/collect/shop-links', true), false, 'shop-links 409 严禁清除运行锁');
      eq(srv.shouldClearCollectProgressOnSend(400, 'POST', '/api/collect/links', true), true, '400 参数校验失败需释放自身锁');
      eq(srv.shouldClearCollectProgressOnSend(500, 'POST', '/api/collect/links', true), true, '500 失败需释放自身锁');
      eq(srv.shouldClearCollectProgressOnSend(400, 'POST', '/api/collect/stop', true), false, '/api/collect/stop 例外');
      eq(srv.shouldClearCollectProgressOnSend(400, 'GET', '/api/collect/links', true), false, 'GET 不触发清锁');
      eq(srv.shouldClearCollectProgressOnSend(200, 'POST', '/api/collect/links', true), false, '200 不触发清锁');
      eq(srv.shouldClearCollectProgressOnSend(400, 'POST', '/api/collect/links', false), false, '未运行时不触发清锁');

      // 19b) __filterResolved=true + filter={} 不被残留 filterPriceMin 等覆写
      let capturedFilter = null;
      await srv.hcCollectMode('links', {
        urls: ['https://www.amazon.de/s?me=AFILTER00001'],
        shopPages: 1, collectBrands: false,
        filter: {}, __filterResolved: true,
        priceMin: 99, filterPriceMin: 88
      }, {
        hooks: {
          collectStopRequested: () => false,
          localeFixHttp: async () => ({ ok: true }),
          hcWatchOpen: async () => {},
          bringCollectBrowserFront: async () => {},
          bumpCollectProgress: () => {},
          sleep: async () => {},
          hcShopAsins: async (_s, _st, _p, _m, metaOut) => { metaOut.pagesFetched = 1; metaOut.stopReason = 'reached-end'; return ['B0FLT00001']; },
          hcStreamCollectAndPersist: async (asins, _st, opts) => {
            capturedFilter = opts && opts.filter;
            return { created: asins.length, updated: 0, failed: 0 };
          }
        }
      });
      eq(capturedFilter, {}, '__filterResolved=true 时空 filter 保持 {} 不被残留 priceMin 覆写');
    });

    /* 20) withSiteHttpSlot: 动态并发 6→2→6 + 回调抛错释放槽位压测 */
    await ta('withSiteHttpSlot: 动态并发 6→2→6 + 回调抛错释放槽位无死锁且最终归零', async () => {
      const testSite = 'unit_slot_dyn';
      srv.hcSiteLocks.delete(testSite);
      let limit = 6;
      const delay = (ms) => new Promise((r) => setTimeout(r, ms));

      // Phase 1: limit=6，12 并发（含 3 个抛错）
      let cur = 0, peak1 = 0, errCnt1 = 0, okCnt1 = 0;
      await Promise.all(Array.from({ length: 12 }, (_, idx) =>
        srv.withSiteHttpSlot(testSite, () => limit, async () => {
          cur++;
          if (cur > peak1) peak1 = cur;
          await delay(15);
          try {
            if (idx % 4 === 0) throw new Error('boom-' + idx);
            okCnt1++;
          } finally { cur--; }
        }).catch(() => { errCnt1++; })
      ));
      eq(peak1, 6, 'Phase 1 峰值等于 6');
      eq(okCnt1, 9, 'Phase 1 成功 9 个');
      eq(errCnt1, 3, 'Phase 1 抛错 3 个全部正常释放槽位');
      eq(srv.hcSiteLocks.get(testSite).active, 0, 'Phase 1 结束 active 归零');

      // Phase 2: 降档 limit=2，10 并发（含 2 个抛错）
      limit = 2;
      let peak2 = 0, errCnt2 = 0, okCnt2 = 0;
      await Promise.all(Array.from({ length: 10 }, (_, idx) =>
        srv.withSiteHttpSlot(testSite, () => limit, async () => {
          cur++;
          if (cur > peak2) peak2 = cur;
          await delay(12);
          try {
            if (idx === 1 || idx === 5) throw new Error('err2-' + idx);
            okCnt2++;
          } finally { cur--; }
        }).catch(() => { errCnt2++; })
      ));
      eq(peak2, 2, 'Phase 2 降档后峰值严守 ≤2');
      eq(okCnt2, 8, 'Phase 2 成功 8 个');
      eq(errCnt2, 2, 'Phase 2 抛错 2 个正常释放');
      eq(srv.hcSiteLocks.get(testSite).active, 0, 'Phase 2 结束 active 归零');

      // Phase 3: 运行中动态升档 2→6
      limit = 2;
      let peak3 = 0;
      const tasks3 = Array.from({ length: 12 }, (_, idx) =>
        srv.withSiteHttpSlot(testSite, () => limit, async () => {
          cur++;
          if (cur > peak3) peak3 = cur;
          if (idx === 0) { await delay(10); limit = 6; }
          else await delay(25);
          cur--;
        })
      );
      await Promise.all(tasks3);
      ok(peak3 > 2 && peak3 <= 6, 'Phase 3 动态升档 2→6 后并发提升且不超上限，实际 peak3=' + peak3);
      eq(srv.hcSiteLocks.get(testSite).active, 0, '最终 active 归零');
      eq(srv.hcSiteLocks.get(testSite).waiters.length, 0, '最终 waiters 队列清空无死锁');
      srv.hcSiteLocks.delete(testSite);
    });

    /* 21) P2-3 & P2-5: maxItems 截断品牌交集 + 品牌失败仅看 __bMeta.stopReason */
    await ta('P2-3 & P2-5: maxItems 截断时品牌来源取交集；品牌失败判定仅依赖 __bMeta.stopReason', async () => {
      const jobDir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-p2-'));
      try {
        const store = new srv.linkJobs.JobStore(jobDir);
        const u1 = 'https://www.amazon.de/s?me=AP2TEST00001';
        const job = srv.linkJobs.newJob([u1], { shopPages: 1, brandSourcePages: 1, brandPages: 1, maxItems: 1, collectBrands: true });
        store.save(job, true);

        const brandCalls = [];
        const r = await srv.hcCollectMode('links', { urls: [u1], shopPages: 1, brandSourcePages: 1, brandPages: 1, maxItems: 1, collectBrands: true }, {
          job, store,
          hooks: {
            collectStopRequested: () => false,
            localeFixHttp: async () => ({ ok: true }),
            hcWatchOpen: async () => {},
            bringCollectBrowserFront: async () => {},
            bumpCollectProgress: () => {},
            sleep: async () => {},
            hcShopAsins: async (_s, _st, _p, _m, metaOut) => {
              metaOut.pagesFetched = 1;
              metaOut.stopReason = 'max-items';
              // 模拟翻页记录了 2 个 ASIN，但 maxItems=1 截断只返回 B0KEEP0001
              metaOut.brandSourceAsins = ['B0KEEP0001', 'B0DROP0002'];
              return ['B0KEEP0001'];
            },
            hcStreamCollectAndPersist: async (asins) => ({
              created: asins.length, updated: 0, failed: 0,
              discoveredBrandByAsin: { B0KEEP0001: 'KeptBrand', B0DROP0002: 'DroppedBrand' },
              discoveredBrands: ['KeptBrand', 'DroppedBrand']
            }),
            hcBrandAsins: async (b, _st, _p, _m, metaOut) => {
              brandCalls.push(b);
              metaOut.pagesFetched = 0;
              metaOut.stopReason = 'http-202';
              return [];
            }
          }
        });
        eq(brandCalls, ['KeptBrand'], 'maxItems 截断后只提取留存 ASIN 的品牌，不提取被截断 ASIN 的品牌');
        const jOut = store.get(job.id);
        eq(jOut.brands.length, 1, '只登记 KeptBrand');
        eq(jOut.brands[0].status, 'failed', '__bMeta.stopReason=http-202 精准判 failed');
        ok(String(jOut.brands[0].err || '').includes('http-202'), '错误信息来自 __bMeta.stopReason');
        eq(r.taskStatus, 'partial', '品牌失败时任务为 partial');
      } finally {
        try { fs.rmSync(jobDir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 22) buildBgSummary: 部分分片跳过不误报 skippedNoAccount / 全跳过原样带 skipReason / total=0 边界 */
    t('buildBgSummary: 部分跳过 skippedNoAccount=false / 全跳过带出 skipReason / total=0 边界', () => {
      const partial = srv.buildBgSummary({
        total: 1229, checked: 1089, skipped: 140, sellable: 85, excluded: 1004, skipReason: 'no_usable_store'
      });
      eq(partial.skippedNoAccount, false, '有已查分片时 skippedNoAccount 必须为 false');
      eq(partial.skipReason, null, '部分跳过时不带 skipReason');
      eq(partial.checked, 1089, 'checked=1089');
      eq(partial.filled, 1089, 'filled 兼容保留等于 checked');
      eq(partial.skipped, 140, 'skipped=140');
      eq(partial.excluded, 1004, 'excluded=1004');
      eq(partial.sellable, 85, 'sellable=85');
      eq(partial.total, 1229, 'total=1229');

      const allSkipped = srv.buildBgSummary({
        total: 50, checked: 0, skipped: 50, sellable: 0, excluded: 0, skipReason: 'no_usable_store'
      });
      eq(allSkipped.skippedNoAccount, true, 'checked=0 且 skipped>0 时 skippedNoAccount=true');
      eq(allSkipped.skipReason, 'no_usable_store', '全跳过原样带出 skipReason');
      eq(allSkipped.checked, 0, 'checked=0');
      eq(allSkipped.skipped, 50, 'skipped=50');

      const empty = srv.buildBgSummary({ total: 0 });
      eq(empty, {
        filled: 0, checked: 0, skipped: 0, total: 0, sellable: 0, excluded: 0,
        skippedNoAccount: false, skipReason: null
      }, 'total=0 边界不报错且全归零');
    });

    /* 23) 滑动窗口防木桶：25 ASIN (第1条 300ms，其余24条各 15ms)，无 20-ASIN 批间屏障、全量入库、峰值 ≤ 上限 */
    await ta('hcStreamCollectAndPersist: 纯HTTP全量滑动窗口消除20-ASIN批间木桶效应', async () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      const prevEnrich = process.env.ZYING_ENRICH_SITES;
      delete process.env.ZYING_SPRITE_MODE;
      process.env.ZYING_ENRICH_SITES = 'off';   // 本测试只验证滑动窗口并发；6 国补全会额外抓 5 站页面
      try {
        const asins25 = Array.from({ length: 25 }, (_, i) => 'B0SLIDE' + String(i + 1).padStart(3, '0'));
        let active = 0;
        let peak = 0;
        let firstFinishedAt = 0;
        let asin20StartedAt = 0;
        let asin24FinishedAt = 0;
        const delay = (ms) => new Promise((r) => setTimeout(r, ms));
        const t0 = Date.now();
        const out = await srv.hcStreamCollectAndPersist(asins25, 'uk', {
          concurrency: 6,
          withBG: false,
          isStopped: () => false,
          detailFetcher: async (asin) => {
            const idx = asins25.indexOf(asin);
            active++;
            if (active > peak) peak = active;
            if (idx === 20) asin20StartedAt = Date.now();
            try {
              await delay(idx === 0 ? 300 : 15);
              if (idx === 0) firstFinishedAt = Date.now();
              if (idx === 24) asin24FinishedAt = Date.now();
              return {
                title: 'Sliding Widget ' + asin,
                brand: 'SlideBrand',
                price: 19.99,
                currency: 'GBP',
                fulfill: 'FBA',
                rankParent: 1000 + idx,
                bsr: [{ rank: 1000 + idx, category: 'Home & Kitchen' }]
              };
            } finally {
              active--;
            }
          }
        });
        const elapsed = Date.now() - t0;
        eq(out.perf.mode, 'http-sliding-window', '纯 HTTP 模式标记为 http-sliding-window');
        eq(out.perf.concurrency, 6, 'perf.concurrency=6');
        eq(out.created, 25, '25 条全部入库');
        eq(out.failed, 0, '0 失败');
        eq(out.perf.spriteHit, 0, '不走卖家精灵');
        eq(out.perf.detailHit, 25, '25 条全部命中详情解析');
        eq(out.perf.detailSources['amazon-detail-html'], 25, 'detailSource 全为 amazon-detail-html');
        ok(out.items.length === 25 && out.items.every((x) => x.detailSource === 'amazon-detail-html'), '每条 item 的 detailSource 均为 amazon-detail-html');
        ok(peak <= 6 && peak >= 4, '并发峰值不超过上限 6 且充分并行，实际 peak=' + peak);
        ok(asin20StartedAt > 0 && firstFinishedAt > 0 && asin20StartedAt < firstFinishedAt, '第 21 条必须在第 1 条结束前启动（无 20-ASIN 批间屏障）');
        ok(asin24FinishedAt > 0 && asin24FinishedAt < firstFinishedAt, '第 25 条应在第 1 条慢请求完成前即已结束');
        ok(elapsed < 480, '总耗时应接近最慢单条 300ms 而无额外批间阻塞，实际=' + elapsed + 'ms');
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE;
        else process.env.ZYING_SPRITE_MODE = prevMode;
        if (prevEnrich === undefined) delete process.env.ZYING_ENRICH_SITES;
        else process.env.ZYING_ENRICH_SITES = prevEnrich;
      }
    });

    /* 23b) 6 国补全按请求控制：默认单国；enrichSites 数组才补其它站点（2026-12-18 单国默认改造） */
    await ta('hcStreamCollectAndPersist: 未传 enrichSites 默认只采单国，传数组才补其它站点', async () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      const prevEnrich = process.env.ZYING_ENRICH_SITES;
      delete process.env.ZYING_SPRITE_MODE;
      delete process.env.ZYING_ENRICH_SITES;       // 模拟未配置环境变量的默认状态
      try {
        const mkRun = async (asins, site, enrichOpt) => {
          const fetched = [];
          const o = { concurrency: 3, withBG: false, isStopped: () => false };
          if (enrichOpt !== undefined) o.enrichSites = enrichOpt;
          const out = await srv.hcStreamCollectAndPersist(asins, site, Object.assign(o, {
            /* 主站与补全站点共用注入：补全站点（s2 !== site）返回不同价格，证明写入的是补全数据 */
            detailFetcher: async (asin, s2) => {
              fetched.push(asin + '@' + s2);
              const isOther = s2 && s2 !== site;
              const rank = isOther ? 900 : 500;
              return { title: 'Enrich ' + asin, brand: 'EB', price: isOther ? 12.99 : 9.99, currency: isOther ? 'EUR' : 'GBP', fulfill: 'FBM', rankParent: rank, bsr: [{ rank, category: 'Home' }] };
            },
          }));
          return { out, fetched };
        };
        // ① 默认：只抓页面所属站点（uk），不应触发任何其它站点抓取
        const r1 = await mkRun(['B0ENRICH01'], 'uk');
        eq(r1.out.perf.enrichSiteHit, 0, '默认不补其它站点');
        eq(r1.fetched.filter((x) => x.endsWith('@uk')).length, 1, '默认只请求本页站点 1 次');
        eq(r1.fetched.length, 1, '默认没有其它站点请求（总请求 = 1）');
        const prod1 = srv.getProducts().find((p) => p.asin === 'B0ENRICH01');
        eq(Object.keys((prod1 && prod1.siteStats) || {}), ['uk'], '默认入库 siteStats 只有本页站点');
        // ② 传数组：补齐指定站点
        const r2 = await mkRun(['B0ENRICH02'], 'uk', ['uk', 'de', 'fr']);
        eq(r2.out.perf.enrichSiteHit, 2, '传数组时补 de/fr 两站');
        const prod2 = srv.getProducts().find((p) => p.asin === 'B0ENRICH02');
        eq(Object.keys(prod2.siteStats).sort(), ['de', 'fr', 'uk'], 'siteStats 含指定站点');
        eq(prod2.siteStats.de.price, 12.99, '补全站点价格写入');
        // ③ 传 '' / false / 'off'：显式关闭
        const r3 = await mkRun(['B0ENRICH03'], 'uk', '');
        eq(r3.out.perf.enrichSiteHit, 0, "传 '' 关闭补全");
        const r4 = await mkRun(['B0ENRICH04'], 'uk', false);
        eq(r4.out.perf.enrichSiteHit, 0, '传 false 关闭补全');
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE;
        else process.env.ZYING_SPRITE_MODE = prevMode;
        if (prevEnrich === undefined) delete process.env.ZYING_ENRICH_SITES;
        else process.env.ZYING_ENRICH_SITES = prevEnrich;
      }
    });

    /* 24) hcNodeHttpGet：keepAlive TCP socket 复用 / gzip+br 解压 / 302 跳转 / 超时返回 status=0 */
    await ta('hcNodeHttpGet: keepAlive 复用 socket / gzip+br 解压 / 302 跳转 / 防死循环 / 超时 status=0', async () => {
      const http = require('http');
      const zlib = require('zlib');
      const seenSockets = new Set();
      let plainHits = 0;
      const slowTimers = [];
      const testSrv = http.createServer((req, res) => {
        if (req.url === '/plain') {
          seenSockets.add(req.socket);
          plainHits++;
          res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Connection': 'keep-alive' });
          res.end('plain-ok-' + plainHits);
          return;
        }
        if (req.url === '/gzip') {
          const payload = zlib.gzipSync(Buffer.from('<h1>Gzip 解压成功 搞薯条</h1>', 'utf8'));
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Encoding': 'gzip', 'Content-Length': payload.length });
          res.end(payload);
          return;
        }
        if (req.url === '/br') {
          const payload = zlib.brotliCompressSync(Buffer.from('<h1>Brotli 解压成功</h1>', 'utf8'));
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Encoding': 'br', 'Content-Length': payload.length });
          res.end(payload);
          return;
        }
        if (req.url === '/redir') {
          res.writeHead(302, { Location: '/gzip' });
          res.end('redirecting');
          return;
        }
        if (req.url === '/loop') {
          res.writeHead(302, { Location: '/loop' });
          res.end('loop');
          return;
        }
        if (req.url === '/slow') {
          const tid = setTimeout(() => {
            if (!res.destroyed && !res.writableEnded) {
              res.writeHead(200, { 'Content-Type': 'text/plain' });
              res.end('too-late');
            }
          }, 500);
          slowTimers.push(tid);
          res.on('close', () => clearTimeout(tid));
          return;
        }
        res.writeHead(404);
        res.end('not found');
      });
      testSrv.keepAliveTimeout = 5000;
      await new Promise((resolve) => testSrv.listen(0, '127.0.0.1', resolve));
      const port = testSrv.address().port;
      const base = 'http://127.0.0.1:' + port;
      try {
        // 连续 4 次串行请求，验证 keepAlive 复用同一 TCP socket
        for (let i = 1; i <= 4; i++) {
          const r = await srv.hcNodeHttpGet(base + '/plain', {}, 3000);
          eq(r.status, 200, 'plain 请求 ' + i + ' status=200');
          eq(r.html, 'plain-ok-' + i, 'plain 请求 ' + i + ' body 正确');
          eq(r.via, 'node-pool', 'via 标记为 node-pool');
        }
        eq(seenSockets.size, 1, '4 次串行请求应复用同一 TCP socket（实际连接数=' + seenSockets.size + '）');

        const rg = await srv.hcNodeHttpGet(base + '/gzip', {}, 3000);
        eq(rg.status, 200, 'gzip status=200');
        eq(rg.html, '<h1>Gzip 解压成功 搞薯条</h1>', 'gzip 正确解码');
        eq(rg.via, 'node-pool', 'gzip via=node-pool');

        const rb = await srv.hcNodeHttpGet(base + '/br', {}, 3000);
        eq(rb.status, 200, 'br status=200');
        eq(rb.html, '<h1>Brotli 解压成功</h1>', 'br 正确解码');

        const rr = await srv.hcNodeHttpGet(base + '/redir', {}, 3000, 3);
        eq(rr.status, 200, '302 跳转后 status=200');
        eq(rr.html, '<h1>Gzip 解压成功 搞薯条</h1>', '302 跳转目标 gzip 正确解码');
        ok(String(rr.url || '').endsWith('/gzip'), '跳转后最终 url 指向 /gzip');

        const rl = await srv.hcNodeHttpGet(base + '/loop', {}, 3000, 3);
        eq(rl.error, 'redirect loop', '302 死循环拦截');

        const rt = await srv.hcNodeHttpGet(base + '/slow', {}, 80, 0);
        eq(rt.status, 0, '超时返回 status=0');
        eq(rt.error, 'timeout', '超时 error=timeout');
        eq(rt.via, 'node-pool', '超时 via=node-pool');
      } finally {
        slowTimers.forEach((tid) => clearTimeout(tid));
        srv.destroyHttpAgents();
        await new Promise((resolve) => testSrv.close(() => resolve()));
      }
    });

    /* 25) 开关语义与连接池卫生：默认 off 时 isSpriteModeEnabled()===false；sellersprite-api.js 不再含 keepAlive: false */
    t('sprite-mode & pool-hygiene: 默认 off 关闭卖家精灵；显式 auto+auth 开启；无 keepAlive: false', () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      const prevAuthFile = process.env.SS_AUTH_FILE;
      const tmpAuth = path.join(srvDir, 'unit-ss-auth.json');
      try {
        fs.writeFileSync(tmpAuth, JSON.stringify({ user: { token: 'tok-unit-test' }, fp: { value: 'fp-unit-test' } }), 'utf8');
        process.env.SS_AUTH_FILE = tmpAuth;

        delete process.env.ZYING_SPRITE_MODE;
        eq(srv.isSpriteModeEnabled(), false, '未设 ZYING_SPRITE_MODE（默认 off）即使有 auth 也返回 false');

        process.env.ZYING_SPRITE_MODE = 'off';
        eq(srv.isSpriteModeEnabled(), false, 'ZYING_SPRITE_MODE=off 返回 false');

        process.env.ZYING_SPRITE_MODE = 'auto';
        eq(srv.isSpriteModeEnabled(), true, 'ZYING_SPRITE_MODE=auto 且存在 auth 时返回 true');

        const ssSrc = fs.readFileSync(path.join(ROOT, 'erp', 'sellersprite-api.js'), 'utf8');
        ok(!/keepAlive\s*:\s*false/.test(ssSrc), 'sellersprite-api.js 不得再包含 keepAlive: false');
        ok(/keepAlive\s*:\s*true/.test(ssSrc), 'sellersprite-api.js 必须使用 keepAlive: true 共享连接池');

        const srvSrc = fs.readFileSync(path.join(ROOT, 'erp', 'server.js'), 'utf8');
        ok(!/keepAlive\s*:\s*false/.test(srvSrc), 'server.js 不得再包含 keepAlive: false');
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE;
        else process.env.ZYING_SPRITE_MODE = prevMode;
        if (prevAuthFile === undefined) delete process.env.SS_AUTH_FILE;
        else process.env.SS_AUTH_FILE = prevAuthFile;
        try { fs.unlinkSync(tmpAuth); } catch (_) {}
      }
    });

    /* 26) hcNodeHttpGet：跨源(跨端口)重定向剥离敏感头 / 非法 Location 与 URL 规范化循环区分 */
    await ta('hcNodeHttpGet: 跨源重定向剥离 Cookie+Authorization+Proxy-Authorization+Host 及非法 Location 区分', async () => {
      const http = require('http');
      let rootHits = 0;
      const srvB = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(req.headers));
      });
      await new Promise((resolve) => srvB.listen(0, '127.0.0.1', resolve));
      const portB = srvB.address().port;

      const srvA = http.createServer((req, res) => {
        if (req.url === '/to-b') {
          res.writeHead(302, { Location: 'http://127.0.0.1:' + portB + '/echo' });
          res.end('go-b');
          return;
        }
        if (req.url === '/same') {
          res.writeHead(302, { Location: '/echo-same' });
          res.end('go-same');
          return;
        }
        if (req.url === '/echo-same') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(req.headers));
          return;
        }
        if (req.url === '/bad-loc') {
          res.writeHead(302, { Location: 'http://[::1' });
          res.end('bad');
          return;
        }
        if (req.url === '/') {
          rootHits++;
          res.writeHead(302, { Location: '/' });
          res.end('loop-root');
          return;
        }
        res.writeHead(404);
        res.end('404');
      });
      await new Promise((resolve) => srvA.listen(0, '127.0.0.1', resolve));
      const portA = srvA.address().port;
      try {
        const rx = await srv.hcNodeHttpGet('http://127.0.0.1:' + portA + '/to-b', {
          Cookie: 'sid=secret-cookie',
          Authorization: 'Bearer secret-token',
          'Proxy-Authorization': 'Basic secret-proxy',
          Host: 'orig.example.com',
          'X-Trace': 'keep-me',
        }, 3000, 3);
        eq(rx.status, 200, '跨端口重定向后 status=200');
        const hdrB = JSON.parse(rx.html);
        eq(hdrB.cookie, undefined, '跨源重定向必须剥离 Cookie');
        eq(hdrB.authorization, undefined, '跨源重定向必须剥离 Authorization');
        eq(hdrB['proxy-authorization'], undefined, '跨源重定向必须剥离 Proxy-Authorization');
        ok(hdrB.host !== 'orig.example.com', '跨源重定向必须剥离原 Host，实际 host=' + hdrB.host);
        eq(hdrB['x-trace'], 'keep-me', '跨源重定向保留非敏感自定义头');

        const rs = await srv.hcNodeHttpGet('http://127.0.0.1:' + portA + '/same', {
          Cookie: 'sid=same-origin',
          Authorization: 'Bearer same-tok',
        }, 3000, 3);
        eq(rs.status, 200, '同源重定向 status=200');
        const hdrA = JSON.parse(rs.html);
        eq(hdrA.cookie, 'sid=same-origin', '同源重定向保留 Cookie');
        eq(hdrA.authorization, 'Bearer same-tok', '同源重定向保留 Authorization');

        const rBad = await srv.hcNodeHttpGet('http://127.0.0.1:' + portA + '/bad-loc', {}, 3000, 3);
        eq(rBad.error, 'invalid redirect location', '非法 Location 返回 invalid redirect location');

        const rNorm = await srv.hcNodeHttpGet('http://127.0.0.1:' + portA, {}, 3000, 3);
        eq(rNorm.error, 'redirect loop', 'URL 规范化后识别自循环');
        eq(rootHits, 1, '起始 URL 规范化使首次 302 即命中 visited 无需多跳');
      } finally {
        srv.destroyHttpAgents();
        await new Promise((resolve) => srvA.close(() => resolve()));
        await new Promise((resolve) => srvB.close(() => resolve()));
      }
    });

    /* 27) hcNodeHttpGet：3xx 排空期对端连接 reset 不抛未捕获异常、不挂起；非 3xx reset 正常返回 status=0 */
    await ta('hcNodeHttpGet: 3xx 排空期连接 reset 不抛 uncaught 且不挂起', async () => {
      const http = require('http');
      const net = require('net');
      const okSrv = http.createServer((req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('redirect-target-ok');
      });
      await new Promise((resolve) => okSrv.listen(0, '127.0.0.1', resolve));
      const okPort = okSrv.address().port;

      const rstSrv = net.createServer((socket) => {
        socket.once('data', (chunk) => {
          const head = chunk.toString('latin1');
          if (head.includes('GET /302-rst ')) {
            socket.write(
              'HTTP/1.1 302 Found\r\n' +
              'Location: http://127.0.0.1:' + okPort + '/ok\r\n' +
              'Content-Length: 4096\r\n\r\npartial',
              () => { try { socket.destroy(); } catch (_) {} }
            );
          } else {
            socket.write(
              'HTTP/1.1 200 OK\r\n' +
              'Content-Length: 4096\r\n\r\npartial',
              () => { try { socket.destroy(); } catch (_) {} }
            );
          }
        });
        socket.on('error', () => {});
      });
      await new Promise((resolve) => rstSrv.listen(0, '127.0.0.1', resolve));
      const rstPort = rstSrv.address().port;

      const uncaught = [];
      const onUncaught = (e) => uncaught.push(e);
      process.on('uncaughtException', onUncaught);
      try {
        const r302 = await srv.hcNodeHttpGet('http://127.0.0.1:' + rstPort + '/302-rst', {}, 3000, 3);
        await new Promise((r) => setTimeout(r, 30));
        eq(r302.status, 200, '3xx 排空期对端 reset 后仍成功完成重定向');
        eq(r302.html, 'redirect-target-ok', '3xx 重定向目标内容完整');
        eq(uncaught.length, 0, '3xx 排空期 reset 不得抛出 uncaughtException');

        const r200 = await srv.hcNodeHttpGet('http://127.0.0.1:' + rstPort + '/200-rst', {}, 3000, 0);
        await new Promise((r) => setTimeout(r, 30));
        eq(r200.status, 0, '非 3xx 响应中途 reset 返回 status=0');
        ok(Boolean(r200.error), '非 3xx 响应中途 reset 返回明确 error');
        eq(uncaught.length, 0, '非 3xx reset 不得抛出 uncaughtException');
      } finally {
        process.removeListener('uncaughtException', onUncaught);
        srv.destroyHttpAgents();
        await new Promise((resolve) => rstSrv.close(() => resolve()));
        await new Promise((resolve) => okSrv.close(() => resolve()));
      }
    });

    /* 28) hcNodeHttpGet & ssHttpGet：超大响应体上限与 gzip 解压膨胀保护 */
    await ta('hcNodeHttpGet & ssHttpGet: 超大响应体与 gzip 解压膨胀均被拦成明确错误', async () => {
      const http = require('http');
      const zlib = require('zlib');
      const sellerSprite = require(path.join(ROOT, 'erp', 'sellersprite-api.js'));
      const bigRaw = Buffer.alloc(128 * 1024, 'X');
      const gzBomb = zlib.gzipSync(Buffer.alloc(512 * 1024, 'A'));
      const limSrv = http.createServer((req, res) => {
        if (req.url === '/big-cl') {
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Length': bigRaw.length });
          res.end(bigRaw);
          return;
        }
        if (req.url === '/big-chunked') {
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Transfer-Encoding': 'chunked' });
          for (let off = 0; off < bigRaw.length; off += 16 * 1024) {
            res.write(bigRaw.subarray(off, off + 16 * 1024));
          }
          res.end();
          return;
        }
        if (req.url === '/gzip-bomb') {
          res.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Encoding': 'gzip', 'Content-Length': gzBomb.length });
          res.end(gzBomb);
          return;
        }
        res.writeHead(404);
        res.end('404');
      });
      await new Promise((resolve) => limSrv.listen(0, '127.0.0.1', resolve));
      const port = limSrv.address().port;
      const base = 'http://127.0.0.1:' + port;
      const limOpts = { maxBodyBytes: 64 * 1024, maxDecompressedBytes: 64 * 1024 };
      try {
        const h1 = await srv.hcNodeHttpGet(base + '/big-cl', {}, 3000, 0, limOpts);
        eq(h1.status, 0, 'hcNodeHttpGet Content-Length 超限 status=0');
        eq(h1.error, 'body too large', 'hcNodeHttpGet Content-Length 超限 error=body too large');
        eq(h1.html, '', 'hcNodeHttpGet 超限 html 为空');
        eq(h1.via, 'node-pool', 'hcNodeHttpGet 超限 via=node-pool');

        const h2 = await srv.hcNodeHttpGet(base + '/big-chunked', {}, 3000, 0, limOpts);
        eq(h2.status, 0, 'hcNodeHttpGet chunked 超限 status=0');
        eq(h2.error, 'body too large', 'hcNodeHttpGet chunked 超限 error=body too large');
        eq(h2.html, '', 'hcNodeHttpGet chunked 超限 html 为空');

        const h3 = await srv.hcNodeHttpGet(base + '/gzip-bomb', {}, 3000, 0, limOpts);
        eq(h3.status, 0, 'hcNodeHttpGet gzip 膨胀超限 status=0');
        eq(h3.error, 'decompressed body too large', 'hcNodeHttpGet gzip 膨胀超限返回明确错误');
        eq(h3.html, '', 'hcNodeHttpGet gzip 膨胀超限 html 为空');

        const s1 = await sellerSprite.ssHttpGet(base + '/big-cl', {}, 3000, limOpts);
        eq(s1.status, 0, 'ssHttpGet Content-Length 超限 status=0');
        eq(s1.error, 'body too large', 'ssHttpGet Content-Length 超限 error=body too large');
        eq(s1.text, '', 'ssHttpGet 超限 text 为空');

        const s2 = await sellerSprite.ssHttpGet(base + '/big-chunked', {}, 3000, limOpts);
        eq(s2.status, 0, 'ssHttpGet chunked 超限 status=0');
        eq(s2.error, 'body too large', 'ssHttpGet chunked 超限 error=body too large');
        eq(s2.text, '', 'ssHttpGet chunked 超限 text 为空');

        const s3 = await sellerSprite.ssHttpGet(base + '/gzip-bomb', {}, 3000, limOpts);
        eq(s3.status, 0, 'ssHttpGet gzip 膨胀超限 status=0');
        eq(s3.error, 'decompressed body too large', 'ssHttpGet gzip 膨胀超限返回明确错误');
        eq(s3.text, '', 'ssHttpGet gzip 膨胀超限 text 为空');
      } finally {
        srv.destroyHttpAgents();
        sellerSprite.destroyAgent();
        await new Promise((resolve) => limSrv.close(() => resolve()));
      }
    });

    /* 29) ZYING_SPRITE_MODE=off（默认）时 zyStandalone.moreAboutAsinRaw 不触发卖家精灵调用 */
    await ta('zyStandalone.moreAboutAsinRaw: ZYING_SPRITE_MODE=off(默认) 彻底关闭隐式卖家精灵调用', async () => {
      const sellerSprite = require(path.join(ROOT, 'erp', 'sellersprite-api.js'));
      const zyStandalone = require(path.join(ROOT, 'erp', 'zy-standalone.js'));
      const prevMode = process.env.ZYING_SPRITE_MODE;
      const origFetchAsins = sellerSprite.fetchAsins;
      let spriteCalls = 0;
      sellerSprite.fetchAsins = async () => {
        spriteCalls++;
        return { ok: true, items: {} };
      };
      try {
        delete process.env.ZYING_SPRITE_MODE;
        await zyStandalone.moreAboutAsinRaw(['B0UNIT0001'], 'uk', { retries: 0, timeoutMs: 200 });
        eq(spriteCalls, 0, '默认未设 ZYING_SPRITE_MODE 时 moreAboutAsinRaw 不得调用卖家精灵');

        process.env.ZYING_SPRITE_MODE = 'off';
        await zyStandalone.moreAboutAsinRaw(['B0UNIT0001'], 'uk', { retries: 0, timeoutMs: 200 });
        eq(spriteCalls, 0, '显式 ZYING_SPRITE_MODE=off 时 moreAboutAsinRaw 不得调用卖家精灵');

        process.env.ZYING_SPRITE_MODE = 'auto';
        await zyStandalone.moreAboutAsinRaw(['B0UNIT0001'], 'uk', { retries: 0, timeoutMs: 200 });
        eq(spriteCalls, 1, '显式 ZYING_SPRITE_MODE=auto 时允许调用卖家精灵');

        await zyStandalone.moreAboutAsinRaw(['B0UNIT0001'], 'uk', { retries: 0, timeoutMs: 200, skipSprite: true });
        eq(spriteCalls, 1, 'skipSprite=true 时即使 auto 也不调用卖家精灵');
      } finally {
        sellerSprite.fetchAsins = origFetchAsins;
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE;
        else process.env.ZYING_SPRITE_MODE = prevMode;
      }
    });

    /* 30) hcStreamCollectAndPersist：小数并发向下取整与单品异常容错不炸断并发池 */
    await ta('hcStreamCollectAndPersist: concurrency 向下取整且单条异常不炸断并发池', async () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      delete process.env.ZYING_SPRITE_MODE;
      try {
        const out1 = await srv.hcStreamCollectAndPersist(['B0CONC0001', 'B0CONC0002', 'B0CONC0003'], 'uk', {
          concurrency: 2.9,
          withBG: false,
          isStopped: () => false,
          detailFetcher: (a) => {
            if (a === 'B0CONC0002') throw new Error('simulated worker sync throw');
            return Promise.resolve({ title: 'Conc ' + a, brand: 'CB', price: 12, currency: 'GBP', fulfill: 'FBA', rankParent: 500 });
          }
        });
        eq(out1.perf.concurrency, 2, 'concurrency=2.9 向下取整为 2');
        eq(out1.created, 2, '其余 2 条正常入库');
        eq(out1.failed, 1, '单条异常计入 failed=1 且不炸断 Promise.all');

        const out2 = await srv.hcStreamCollectAndPersist(['B0CONC0004'], 'uk', {
          concurrency: 0.4,
          withBG: false,
          isStopped: () => false,
          detailFetcher: async (a) => ({ title: 'Conc ' + a, brand: 'CB', price: 12, currency: 'GBP', fulfill: 'FBA', rankParent: 500 })
        });
        eq(out2.perf.concurrency, 1, 'concurrency=0.4 收敛为 1');
        eq(out2.created, 1, '第 4 条正常入库');
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE;
        else process.env.ZYING_SPRITE_MODE = prevMode;
      }
    });

    /* 31) hcFetchViaChromeTab：Runtime.evaluate 永不返回时必须在 ~5s 内释放连接池并返回 null */
    await ta('hcFetchViaChromeTab: Runtime.evaluate 挂起时默认 ~5s 硬超时释放连接池并返回 null', async () => {
      const siteKey = 'zz';
      const tabId = 'stub-cdp-hang-tab';
      let wsClosed = false;
      let sendCalls = 0;
      const stubEntry = {
        tabId,
        wsUrl: 'ws://127.0.0.1:0/stub-hang',
        conn: {
          ws: { readyState: 1, close: () => { wsClosed = true; } },
          send: () => { sendCalls++; return new Promise(() => {}); }
        }
      };
      try {
        eq(srv.HC_CDP_EVAL_TIMEOUT_MS, 5000, '默认 evaluate 硬超时上限为 5000ms');

        // 1) 覆盖参数快速验证释放逻辑
        srv.hcTabPool.set(siteKey, stubEntry);
        srv.hcProtectedTabIds.add(tabId);
        const tFast = Date.now();
        const rFast = await srv.hcFetchViaChromeTab(siteKey, 'www.amazon.co.uk', 'https://www.amazon.co.uk/dp/B0TEST0001', { evalTimeoutMs: 120 });
        const msFast = Date.now() - tFast;
        eq(rFast, null, '自定义 120ms 硬超时返回 null');
        ok(msFast < 1000, '自定义 120ms 超时应迅速结束，实际=' + msFast + 'ms');
        eq(wsClosed, true, '超时后关闭并释放 WS 连接');
        eq(srv.hcTabPool.has(siteKey), false, '超时后从 hcTabPool 移除该站点连接');
        eq(srv.hcProtectedTabIds.has(tabId), false, '超时后释放受保护 Tab ID');
        eq(sendCalls, 1, '超时后不再二次重试 evaluate');

        // 2) 默认 ~5s 硬超时验证（真实跑完 5000ms，绝不拖到 30s）
        wsClosed = false;
        sendCalls = 0;
        srv.hcTabPool.set(siteKey, stubEntry);
        srv.hcProtectedTabIds.add(tabId);
        const tDef = Date.now();
        const rDef = await srv.hcFetchViaChromeTab(siteKey, 'www.amazon.co.uk', 'https://www.amazon.co.uk/dp/B0TEST0001');
        const msDef = Date.now() - tDef;
        eq(rDef, null, '默认 5000ms 硬超时返回 null');
        ok(msDef >= 4800 && msDef < 6500, '默认硬超时应在 ~5s 内结束，实际=' + msDef + 'ms');
        eq(wsClosed, true, '默认超时后关闭 WS 连接');
        eq(srv.hcTabPool.has(siteKey), false, '默认超时后清空站点连接池条目');
        eq(sendCalls, 1, '默认超时只触发 1 次 evaluate 不二次空等');
      } finally {
        srv.hcTabPool.delete(siteKey);
        srv.hcProtectedTabIds.delete(tabId);
        srv.hcCdpCircuitUntil.delete(siteKey);
      }
    });

    /* 36) hcStreamCollectAndPersist：sync-http 刷新保护旧价不被 currencyMismatch 覆盖 & 失败准确计数 */
    await ta('hcStreamCollectAndPersist: sync-http 刷新与 currencyMismatch 不写假价/不覆盖旧价', async () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      process.env.ZYING_SPRITE_MODE = 'off';
      try {
        const asinM = 'B0CMIS0001';
        const rSeed = await srv.hcStreamCollectAndPersist([asinM], 'de', {
          source: 'unit-seed',
          withBG: false,
          concurrency: 1,
          detailFetcher: async () => ({
            title: 'Lifewit Box',
            brand: 'Lifewit',
            price: 19.99,
            currency: 'EUR',
            currencyMismatch: false,
            fulfill: 'FBA',
            rankParent: 1200,
            bsr: [{ rank: 1200, category: 'Küche' }],
          }),
        });
        eq(rSeed.created, 1, '首次写入 1 条');
        eq(rSeed.items[0].price, 19.99, '初始正确 EUR 价格 19.99');

        const rMis = await srv.hcStreamCollectAndPersist([asinM], 'de', {
          source: 'sync-http',
          withBG: false,
          concurrency: 1,
          forceDetailIfMissingCore: true,
          detailFetcher: async () => ({
            title: 'Lifewit Box',
            brand: 'Lifewit',
            price: null,
            currency: 'EUR',
            rawCurrency: 'CNY',
            rawPrice: 87.94,
            currencyMismatch: true,
            fulfill: 'FBA',
          }),
        });
        eq(rMis.updated, 1, '异币种时其余字段更新计数为 1');
        eq(rMis.items[0].price, 19.99, '异币种时保留旧价 19.99（绝不写 87.94 也不以 null 覆盖）');
        eq(rMis.items[0].currencyMismatch, true, '向调用方暴露 currencyMismatch=true');
        eq(rMis.items[0].rawCurrency, 'CNY', '向调用方暴露 rawCurrency=CNY');
        eq(rMis.items[0].rawPrice, 87.94, '向调用方暴露 rawPrice=87.94');

        const rFail = await srv.hcStreamCollectAndPersist([asinM], 'de', {
          source: 'sync-http',
          withBG: false,
          concurrency: 1,
          forceDetailIfMissingCore: true,
          detailFetcher: async () => null,
        });
        eq(rFail.failed, 1, 'sync-http 抓详情失败应计入 failed=1');
        eq(rFail.updated, 0, 'sync-http 抓详情失败不得误计 updated');
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE; else process.env.ZYING_SPRITE_MODE = prevMode;
      }
    });

    /* 43) hcStreamCollectAndPersist：sync-http 刷新清洗历史假 5 星 & 显式 isStopped 行为验证 */
    await ta('hcStreamCollectAndPersist: sync-http 刷新清洗旧假 5 星(不误伤有评商品)且 isStopped:false 不空跑', async () => {
      const prevMode = process.env.ZYING_SPRITE_MODE;
      process.env.ZYING_SPRITE_MODE = 'off';
      try {
        const asinFake1 = 'B0FAKERAT1';
        const asinFake2 = 'B0FAKERAT2';
        const asinReal = 'B0REALRAT1';

        await srv.hcStreamCollectAndPersist([asinFake1, asinFake2, asinReal], 'uk', {
          source: 'unit-seed-rating',
          withBG: false,
          concurrency: 1,
          isStopped: () => false,
          detailFetcher: async (a) => {
            if (a === asinReal) {
              return { title: 'Real Rated', brand: 'Lifewit', price: 14.99, currency: 'GBP', rating: 4.3, reviews: 5011, fulfill: 'FBA' };
            }
            return { title: 'Old Fake 5 Star', brand: 'LYCFC', price: 45, currency: 'GBP', rating: 5, reviews: null, fulfill: 'FBM' };
          },
        });

        // 显式 isStopped: () => true 时提前退出（模拟全局 collectStop=true 的空跑根因）
        const rStopped = await srv.hcStreamCollectAndPersist([asinFake1], 'uk', {
          source: 'sync-http',
          withBG: false,
          concurrency: 1,
          forceDetailIfMissingCore: true,
          isStopped: () => true,
          detailFetcher: async () => ({ title: 'Should Not Run', brand: 'LYCFC', price: 50, currency: 'GBP', rating: null, reviews: null }),
        });
        eq(rStopped.updated, 0, 'isStopped=true 时应直接退出不执行');

        // 显式 isStopped: () => false 时正常刷新，并洗掉无评/0评旧假 5 星，保留有评商品 4.3/5011
        const rClean = await srv.hcStreamCollectAndPersist([asinFake1, asinFake2, asinReal], 'uk', {
          source: 'sync-http',
          withBG: false,
          concurrency: 1,
          forceDetailIfMissingCore: true,
          isStopped: () => false,
          detailFetcher: async (a) => {
            if (a === asinFake1) return { title: 'No Review Block', brand: 'LYCFC', price: 50.35, currency: 'GBP', rating: null, reviews: null, fulfill: 'FBM' };
            if (a === asinFake2) return { title: 'Zero Reviews', brand: 'LYCFC', price: 36, currency: 'GBP', rating: null, reviews: 0, fulfill: 'FBM' };
            return { title: 'Real Rated', brand: 'Lifewit', price: 14.99, currency: 'GBP', rating: 4.3, reviews: 5011, fulfill: 'FBA' };
          },
        });
        eq(rClean.updated, 3, 'isStopped:false 刷新 3 条全部 updated=3');
        eq(rClean.fieldMissing.rating, 2, '2 条无评/0评商品清洗后 rating 计入缺失(=null)');
        const { DatabaseSync } = require('node:sqlite');
        const dbChk = new DatabaseSync(path.join(srvDir, 'products.db'));
        try {
          const rows = dbChk.prepare('SELECT asin, data FROM products WHERE asin IN (?, ?, ?)').all(asinFake1, asinFake2, asinReal);
          const byA = Object.fromEntries(rows.map((r) => [r.asin, JSON.parse(r.data)]));
          eq(byA[asinFake1].rating, null, '无主评价块(reviews=null,rating=null)清洗旧假 5 星回 null');
          eq(byA[asinFake2].rating, null, '0 评(reviews=0,rating=null)清洗旧假 5 星回 null');
          eq(byA[asinFake2].reviews, 0, '0 评 reviews=0 正确写入');
          eq(byA[asinReal].rating, 4.3, '有评商品 rating=4.3 保持不受影响');
          eq(byA[asinReal].reviews, 5011, '有评商品 reviews=5011 保持不受影响');
        } finally {
          dbChk.close();
        }
      } finally {
        if (prevMode === undefined) delete process.env.ZYING_SPRITE_MODE; else process.env.ZYING_SPRITE_MODE = prevMode;
      }
    });

    /* 58) cloud-ingest: 增量游标自动回写 SQLite products.db（主站 + 6 国 siteStats + 异币种/amazonSell/rawPrice/bsr 防护） */
    await ta('cloud-ingest: 增量游标自动回写 SQLite products.db（主站 + 6 国 siteStats + 异币种/amazonSell/bsr 防护）', async () => {
      const http = require('http');
      const { DatabaseSync } = require('node:sqlite');
      const cloudMod = require(path.join(ROOT, 'erp', 'cloud-collector.js'));
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-ingest-'));
      const tok = 'cloud_ingest_tok_00112233';
      const prods = srv.getProducts();
      const addedAsins = new Set(['B0ING00001', 'B0ING00002', 'B0ING00003']);

      const mockSrv = http.createServer((req, res) => {
        if (req.headers.authorization !== 'Bearer ' + tok) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
          return;
        }
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname === '/v1/jobs' && req.method === 'POST') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, jobId: 'cjob_ing_01', status: 'running' }));
          return;
        }
        if (u.pathname === '/v1/jobs/cjob_ing_01' && req.method === 'GET') {
          const cur = Number(u.searchParams.get('cursor') || 0);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          if (cur === 0) {
            res.end(JSON.stringify({
              ok: true, jobId: 'cjob_ing_01', status: 'running', phase: 'enrich',
              cursor: 0, nextCursor: 2, hasMore: true,
              items: [
                {
                  asin: 'B0ING00001', site: 'uk', title: 'Ingest Kettle UK', brand: 'IngBrand',
                  price: 39.99, currency: 'GBP', rankParent: 2300, rankChild: 18,
                  bsr: [{ rank: 2300, category: 'Home & Kitchen' }, { rank: 18, category: 'Electric Kettles' }],
                  fulfill: 'FBA', amazonSell: true, mainSeller: 'BestSellerUK', sellerId: 'A1BESTUK001',
                  rating: 4.7, reviews: 512, mainImage: 'https://m.media-amazon.com/images/I/ing1.jpg',
                  bullets: ['Stainless steel', '1.7L capacity'], firstAvailable: '5 Mar 2023',
                  siteStats: {
                    uk: { price: 39.99, currency: 'GBP', rankParent: 2300, fulfill: 'FBA', amazonSell: true },
                    de: { price: 44.99, currency: 'EUR', rankParent: 1800, fulfill: 'FBA' },
                    fr: { price: 46.50, currency: 'EUR', rankParent: 3200, fulfill: 'FBM' },
                    it: { price: 45.00, currency: 'EUR', rankParent: 4100, fulfill: 'FBA' },
                    es: { price: 43.90, currency: 'EUR', rankParent: 3900, fulfill: 'FBA' },
                    au: { price: 79.00, currency: 'AUD', rankParent: 1200, fulfill: 'FBA' },
                  },
                },
                {
                  // 异币种新商品 + 空串 rawPrice 绝不转 0
                  asin: 'B0ING00002', site: 'uk', title: 'Mismatch New Item', brand: 'MisBrand',
                  price: '', currency: 'CNY', currencyMismatch: true, rawCurrency: 'CNY', rawPrice: '',
                  rankParent: 5100, fulfill: 'FBM',
                },
              ],
            }));
          } else {
            res.end(JSON.stringify({
              ok: true, jobId: 'cjob_ing_01', status: 'done', phase: 'done',
              cursor: 2, nextCursor: 3, hasMore: false,
              items: [
                {
                  // 第二批未传 amazonSell(undefined) 不覆盖旧 true；异币种不覆盖旧价 39.99
                  asin: 'B0ING00001', site: 'uk', title: 'Ingest Kettle UK',
                  price: 360.00, currency: 'CNY', currencyMismatch: true, rawCurrency: 'CNY', rawPrice: 360.00,
                  siteStats: { de: { rankChild: 12 } },
                },
              ],
            }));
          }
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
      await new Promise((resolve) => mockSrv.listen(0, '127.0.0.1', resolve));
      const baseUrl = 'http://127.0.0.1:' + mockSrv.address().port;

      try {
        const c = cloudMod.createCloudCollector({ dataDir: dir });
        c.saveConfig({ enabled: true, endpoint: baseUrl, token: tok });
        srv.setCloudCollector(c);

        // P2-5: 旧单条 bsrShop=9999 被新云端 2 条 bsr(1500/20) 覆盖
        srv.ingestCloudItems([{ asin: 'B0ING00003', site: 'uk', title: 'Old BSR Shop', rankParent: 9999 }], { defaultSite: 'uk' });
        srv.ingestCloudItems([{
          asin: 'B0ING00003', site: 'uk', title: 'New 2-Entry BSR',
          bsr: [{ rank: 1500, category: 'Home' }, { rank: 20, category: 'Mugs' }],
        }], { defaultSite: 'uk' });

        const started = await srv.startCloudCollectJob({
          urls: ['https://www.amazon.co.uk/s?me=A1BESTUK001'],
          site: 'uk',
          enrichSites: ['uk', 'de', 'fr', 'it', 'es', 'au'],
          withBG: false,
        }, { pollIntervalMs: 50 });
        eq(started.ok, true, 'startCloudCollectJob 启动成功');
        eq(started.executor, 'cloud', 'executor=cloud');
        eq(started.jobId, 'cjob_ing_01', '返回云端 jobId');

        const deadline = Date.now() + 5000;
        let jobSnap = null;
        while (Date.now() < deadline) {
          const list = srv.listCloudJobs(5);
          jobSnap = list.find((x) => x.jobId === 'cjob_ing_01');
          if (jobSnap && jobSnap.status === 'done' && jobSnap.cursor >= 3 && jobSnap.finalized) break;
          await new Promise((r) => setTimeout(r, 40));
        }
        ok(jobSnap && jobSnap.status === 'done', '云任务自动拉完并转为 done');
        eq(jobSnap.cursor, 3, '云任务游标推进到 3');
        eq(jobSnap.receivedCount, 3, '累计拉取 3 条');

        const dbChk = new DatabaseSync(path.join(srvDir, 'products.db'));
        try {
          const rows = dbChk.prepare('SELECT asin, site, data FROM products WHERE asin IN (?, ?, ?)').all('B0ING00001', 'B0ING00002', 'B0ING00003');
          const byA = Object.fromEntries(rows.map((r) => [r.asin, JSON.parse(r.data)]));
          const p1 = byA.B0ING00001;
          ok(Boolean(p1), 'B0ING00001 已真实落盘到 SQLite products.db');
          eq(p1.source, 'cloud-chromium', 'source 为 cloud-chromium');
          eq(p1.brand, 'IngBrand', 'brand 落库');
          eq(p1.price, 39.99, '异币种第二批不覆盖原有正确旧价 39.99');
          eq(p1.currencyMismatch, true, '保留 currencyMismatch 标记');
          eq(p1.rankParent, 2300, 'rankParent=2300');
          eq(p1.rankChild, 18, 'rankChild=18');
          eq(p1.fulfill, 'FBA', 'fulfill=FBA');
          eq(p1.amazonSell, true, '未传 amazonSell 不覆盖已有 true');
          eq(p1.siteStats.uk.amazonSell, true, 'siteStats.uk.amazonSell 保留已有 true');
          eq(p1.mainSeller, 'BestSellerUK', 'mainSeller 落库');
          eq(p1.sellerId, 'A1BESTUK001', 'sellerId 落库');
          eq(p1.rating, 4.7, 'rating 落库');
          eq(p1.reviews, 512, 'reviews 落库');
          eq(p1.bullets, ['Stainless steel', '1.7L capacity'], 'bullets 落库');
          eq(p1.firstAvailable, '5 Mar 2023', 'firstAvailable 落库');
          eq(Object.keys(p1.siteStats || {}).sort(), ['au', 'de', 'es', 'fr', 'it', 'uk'], 'SQLite 中包含全部 6 国 siteStats');
          eq(p1.siteStats.de.price, 44.99, 'DE siteStats 保留旧价 44.99');
          eq(p1.siteStats.de.rankChild, 12, 'DE siteStats 合并新非空字段 rankChild=12');
          eq(p1.siteStats.au.price, 79, 'AU siteStats 价格 79');

          const p2 = byA.B0ING00002;
          ok(Boolean(p2), 'B0ING00002 已真实落盘到 SQLite products.db');
          eq(p2.price, null, '异币种新商品 price 保持 null');
          eq(p2.currencyMismatch, true, '异币种新商品标记 currencyMismatch=true');
          eq(p2.rawCurrency, 'CNY', '记录 rawCurrency=CNY');
          eq(p2.rawPrice, null, '空串 rawPrice 归一为 null 绝不转 0');

          const p3 = byA.B0ING00003;
          eq(p3.rankParent, 1500, '新 2 条 bsr 覆盖旧单条 bsrShop(9999 -> 1500)');
          eq(p3.rankChild, 20, '新 2 条 bsr 计算 rankChild=20');
        } finally {
          dbChk.close();
        }
      } finally {
        srv.stopAllCloudPollers();
        srv.setCloudCollector(null);
        for (let i = prods.length - 1; i >= 0; i--) {
          if (prods[i] && addedAsins.has(prods[i].asin)) prods.splice(i, 1);
        }
        srv.rebuildProductIndex(prods);
        mockSrv.close();
        cloudMod.destroyAgent();
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 59) cloud-concurrency-and-routes: 并发 syncCloudJobCursor 竞态(游标单调/终态保护/不重计) + /api/cloud/* Origin/PNA/405/415/jobId拦截/stop失败不假报/enabled开关 + shop-links 云端与本地无回归 */
    await ta('cloud-concurrency-and-routes: 并发 sync 竞态 + /api/cloud/* 安全护栏(Origin/PNA/405/415/jobId/stop/enabled) + shop-links 回归', async () => {
      const http = require('http');
      const cloudMod = require(path.join(ROOT, 'erp', 'cloud-collector.js'));
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-http-'));
      const tok = 'cloud_route_secret_998877';
      const prods = srv.getProducts();
      const addedAsins = new Set(['B0RACE0001', 'B0RACE0002']);
      let racePollCount = 0;
      let badJobHits = 0;
      let stopFailMode = false;

      const mockCloud = http.createServer((req, res) => {
        if (req.headers.authorization !== 'Bearer ' + tok) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
          return;
        }
        const u = new URL(req.url, 'http://127.0.0.1');
        if (u.pathname.includes('..') || u.pathname.endsWith('/.')) {
          badJobHits++;
        }
        if (u.pathname === '/v1/health') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, service: 'mock-cloud', version: '2.0', sites: ['uk', 'de', 'fr', 'it', 'es', 'au'], activeJobs: 0, memory: { freeMB: 1800, totalMB: 4096 } }));
          return;
        }
        if (u.pathname === '/v1/jobs' && req.method === 'POST') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, jobId: 'cjob_route_01', status: 'queued' }));
          return;
        }
        if (u.pathname === '/v1/jobs/cjob_race_01' && req.method === 'GET') {
          racePollCount++;
          const cur = Number(u.searchParams.get('cursor') || 0);
          const callNo = racePollCount;
          // 模拟第 1 次慢响应返回 2 条 done，后续即便远端返回倒退 cursor=0/status=running 也绝不倒退或重计
          setTimeout(() => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            if (callNo === 1 && cur === 0) {
              res.end(JSON.stringify({
                ok: true, jobId: 'cjob_race_01', status: 'done', phase: 'done',
                cursor: 0, nextCursor: 2, hasMore: false,
                items: [
                  { asin: 'B0RACE0001', site: 'uk', title: 'Race Item 1', price: 19.99, currency: 'GBP' },
                  { asin: 'B0RACE0002', site: 'uk', title: 'Race Item 2', price: 24.99, currency: 'GBP' },
                ],
              }));
            } else {
              res.end(JSON.stringify({
                ok: true, jobId: 'cjob_race_01', status: 'running', phase: 'list',
                cursor: 0, nextCursor: 1, hasMore: false,
                items: [{ asin: 'B0RACE0001', site: 'uk', title: 'Stale Duplicate', price: 19.99, currency: 'GBP' }],
              }));
            }
          }, callNo === 1 ? 60 : 5);
          return;
        }
        if (u.pathname === '/v1/jobs/cjob_route_01' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, jobId: 'cjob_route_01', status: 'running', phase: 'list', cursor: 0, nextCursor: 0, hasMore: false, items: [] }));
          return;
        }
        if (u.pathname === '/v1/jobs/cjob_route_01/stop' && req.method === 'POST') {
          if (stopFailMode) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'remote stop busy' }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, jobId: 'cjob_route_01', status: 'stopped' }));
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
      await new Promise((resolve) => mockCloud.listen(0, '127.0.0.1', resolve));
      const mockCloudUrl = 'http://127.0.0.1:' + mockCloud.address().port;

      const erpSrv = http.createServer(srv.opHandler);
      await new Promise((resolve) => erpSrv.listen(0, '127.0.0.1', resolve));
      const erpBase = 'http://127.0.0.1:' + erpSrv.address().port;

      const reqErp = (method, urlPath, headers, bodyRaw, ct) => cloudMod.cloudHttpRequest({
        url: erpBase + urlPath,
        method,
        headers: Object.assign(
          bodyRaw != null ? { 'Content-Type': ct || 'application/json' } : {},
          headers || {}
        ),
        body: bodyRaw == null ? null : (typeof bodyRaw === 'string' ? bodyRaw : JSON.stringify(bodyRaw)),
        timeoutMs: 5000,
      });

      try {
        const c = cloudMod.createCloudCollector({ dataDir: dir });
        srv.setCloudCollector(c);

        // 1) 外部 Origin（淘宝 + PNA 预检 / 扩展）访问 /api/cloud/* -> 403 且无 ACAO/PNA
        const rTbGet = await reqErp('GET', '/api/cloud/config', { Origin: 'https://www.taobao.com' });
        eq(rTbGet.status, 403, '淘宝 Origin GET /api/cloud/config -> 403');
        eq(rTbGet.headers['access-control-allow-origin'], undefined, '403 无 ACAO 头');
        eq(rTbGet.headers['access-control-allow-private-network'], undefined, '403 无 PNA 头');

        const rTbOpt = await reqErp('OPTIONS', '/api/cloud/config', {
          Origin: 'https://www.taobao.com',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Private-Network': 'true',
        });
        eq(rTbOpt.status, 403, '淘宝 Origin OPTIONS+PNA /api/cloud/config -> 403');
        eq(rTbOpt.headers['access-control-allow-origin'], undefined, 'OPTIONS 403 无 ACAO 头');
        eq(rTbOpt.headers['access-control-allow-private-network'], undefined, 'OPTIONS 403 无 PNA 头');

        const rExt = await reqErp('GET', '/api/cloud/jobs', { Origin: 'chrome-extension://abcdefghijklmnop' });
        eq(rExt.status, 403, '扩展 Origin GET /api/cloud/jobs -> 403');

        const rLoc = await reqErp('GET', '/api/cloud/config', { Origin: 'http://127.0.0.1:5173' });
        eq(rLoc.status, 200, '本机 Origin GET /api/cloud/config -> 200');
        eq(rLoc.headers['access-control-allow-origin'], 'http://127.0.0.1:5173', '本机 Origin 返回匹配 ACAO');

        // 2) 405/415 写方法与 Content-Type 校验
        const r405 = await reqErp('GET', '/api/cloud/test', {});
        eq(r405.status, 405, 'GET /api/cloud/test -> 405');
        const r415 = await reqErp('POST', '/api/cloud/config', {}, 'plain-text', 'text/plain');
        eq(r415.status, 415, 'POST /api/cloud/config text/plain -> 415');

        // 3) P2-1: enabled=false 时拒绝云任务提交（但允许 testConnection）
        const rSaveOff = await reqErp('POST', '/api/cloud/config', {}, {
          enabled: false,
          endpoint: mockCloudUrl,
          token: tok,
          defaultEnrichSites: ['uk', 'de', 'fr', 'it', 'es', 'au'],
        });
        eq(rSaveOff.status, 200, 'POST /api/cloud/config(enabled=false) -> 200');
        ok(!rSaveOff.text.includes(tok), 'POST /api/cloud/config 响应绝不含明文 token');

        const rTestOff = await reqErp('POST', '/api/cloud/test', {}, {});
        eq(JSON.parse(rTestOff.text).ok, true, '未启用开关前仍可测试连通性');

        const rJobOff = await reqErp('POST', '/api/cloud/jobs', {}, { urls: ['https://www.amazon.co.uk/s?me=ATEST01'] });
        eq(rJobOff.status, 400, 'enabled=false 时 POST /api/cloud/jobs -> 400');
        ok(/未启用/.test(rJobOff.text), 'enabled=false 返回明确未启用提示');

        const rShopOff = await reqErp('POST', '/api/collect/shop-links', {}, { executor: 'cloud', urls: ['https://www.amazon.co.uk/s?me=ATEST01'] });
        eq(rShopOff.status, 400, 'enabled=false 时 shop-links(executor:cloud) -> 400');

        // 启用云端节点
        const rSaveOn = await reqErp('POST', '/api/cloud/config', {}, { enabled: true });
        eq(rSaveOn.status, 200, '开启 enabled=true -> 200');

        // 4) P1-2: 非法 jobId（.. / . / a..b）在 sync 与 stop 入口全部 400 拦截，0 请求达远端
        for (const badId of ['..', '.', 'a..b', 'job/escape']) {
          const rs = await reqErp('POST', '/api/cloud/jobs/sync', {}, { jobId: badId });
          eq(rs.status, 400, 'sync 拦截非法 jobId=' + badId);
          const rp = await reqErp('POST', '/api/cloud/jobs/stop', {}, { jobId: badId });
          eq(rp.status, 400, 'stop 拦截非法 jobId=' + badId);
        }
        eq(badJobHits, 0, '非法 jobId 绝不发往远端云服务');

        // 5) P1-1: 并发 syncCloudJobCursor 竞态（串行锁 + 游标单调 + 终态保护 + 不重复计数 + 锁空闲清理）
        const [sr1, sr2, sr3] = await Promise.all([
          srv.syncCloudJobCursor('cjob_race_01', { drain: false, site: 'uk' }),
          srv.syncCloudJobCursor('cjob_race_01', { drain: false, site: 'uk' }),
          srv.syncCloudJobCursor('cjob_race_01', { drain: false, site: 'uk', forceAfterFinalized: true }),
        ]);
        eq(sr1.ok, true, '并发 sync #1 成功');
        eq(sr2.ok, true, '并发 sync #2 成功');
        eq(sr3.ok, true, '并发 sync #3（强制发往返回倒退 cursor/running 的远端）仍安全');
        eq(sr3.cursor, 2, '游标严格单调保持 2，绝不倒退回 1');
        eq(sr3.status, 'done', '终态 done 绝不被迟到响应覆写回 running');
        eq(sr3.receivedCount, 2, '并发 sync 绝不重复计数（receivedCount=2）');
        eq(srv.cloudJobLocks.has('cjob_race_01'), false, '串行锁空闲后自动从 Map 清理');

        // 6) shop-links(executor:cloud) 分流 + stop 远端失败不假报 + stop 成功收尾
        const rShop = await reqErp('POST', '/api/collect/shop-links', {}, {
          executor: 'cloud',
          urls: ['https://www.amazon.co.uk/s?me=ATESTCLOUD01'],
          enrichSites: ['uk', 'de', 'fr', 'it', 'es', 'au'],
        });
        const jShop = JSON.parse(rShop.text);
        eq(rShop.status, 200, 'shop-links executor:cloud -> 200');
        eq(jShop.started, true, 'shop-links 返回 started:true');
        eq(jShop.executor, 'cloud', 'shop-links 返回 executor:cloud');
        eq(jShop.jobId, 'cjob_route_01', 'shop-links 返回云端 jobId');
        eq(jShop.taskId, 'cjob_route_01', 'shop-links 兼容返回 taskId');

        // P2-5: 远端 stop 失败返回 503 且保留真实错误、不假报 ok:true、不强改本地状态为 stopped
        stopFailMode = true;
        const rStopFail = await reqErp('POST', '/api/cloud/jobs/stop', {}, { jobId: 'cjob_route_01' });
        const jStopFail = JSON.parse(rStopFail.text);
        eq(rStopFail.status, 503, '远端 stop 503 时保留 503 不假报 200');
        eq(jStopFail.ok, false, '远端 stop 失败 ok=false');
        ok(/remote stop busy/.test(String(jStopFail.error || '')), '透传远端真实错误');
        ok(jStopFail.job && jStopFail.job.status !== 'stopped', '远端失败时不误将本地状态改为 stopped');

        // 恢复远端 stop 成功 -> 停止 poller、落盘 stopped 并 finalize
        stopFailMode = false;
        const rStopOk = await reqErp('POST', '/api/cloud/jobs/stop', {}, { jobId: 'cjob_route_01' });
        const jStopOk = JSON.parse(rStopOk.text);
        eq(rStopOk.status, 200, '远端 stop 成功 -> 200');
        eq(jStopOk.ok, true, 'stop ok:true');
        eq(jStopOk.job.status, 'stopped', '本地状态更新为 stopped');
        eq(jStopOk.job.finalized, true, 'stop 成功调用 finalizeCloudJob 收尾');
        eq(srv.activeCloudPollers.has('cjob_route_01'), false, 'stop 后移除活跃 poller');

        // 7) shop-links 不传 executor:'cloud' 仍走原本地路径（不触发云端分流）
        const rLocalShop = await reqErp('POST', '/api/collect/shop-links', {}, { urls: [] });
        ok(rLocalShop.status === 400 || rLocalShop.status === 503, '不传 executor:cloud 走原本地链路（空链接 400 或无本机浏览器 503）');
        ok(!/云端采集节点/.test(rLocalShop.text), '不传 executor:cloud 绝不进入云端错误分支');
      } finally {
        srv.stopAllCloudPollers();
        srv.setCloudCollector(null);
        for (let i = prods.length - 1; i >= 0; i--) {
          if (prods[i] && addedAsins.has(prods[i].asin)) prods.splice(i, 1);
        }
        srv.rebuildProductIndex(prods);
        erpSrv.close();
        mockCloud.close();
        cloudMod.destroyAgent();
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
      }
    });

    /* 60) cloud-poller-backoff: scheduleCloudJobPoll catch(eTick) 异常累加 errStreak 退避并最终收尾释放锁 */
    await ta('cloud-poller-backoff: scheduleCloudJobPoll catch(eTick) 累加 errStreak 退避并在达上限后收尾释放进度锁', async () => {
      const cloudMod = require(path.join(ROOT, 'erp', 'cloud-collector.js'));
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-backoff-'));
      let pollThrows = 0;
      try {
        const fakeCollector = {
          dataDir: dir,
          isValidJobId: cloudMod.isValidJobId,
          getConfig: () => ({ enabled: true, configured: true, endpoint: 'http://127.0.0.1:1', defaultEnrichSites: ['uk'] }),
          submitJob: async () => ({ ok: true, jobId: 'cjob_err_01', status: 'running', createdAt: new Date().toISOString() }),
          pollJob: async () => {
            pollThrows++;
            throw new Error('simulated unexpected tick explosion #' + pollThrows);
          },
          stopJob: async () => ({ ok: true, jobId: 'cjob_err_01', status: 'stopped' }),
          destroyAgent: () => {},
        };
        srv.setCloudCollector(fakeCollector);
        const started = await srv.startCloudCollectJob({
          urls: ['https://www.amazon.co.uk/s?me=AERRTEST01'],
          site: 'uk',
          withBG: false,
        }, { pollIntervalMs: 20 });
        eq(started.ok, true, '启动异常轮询测试任务');
        ok(srv.activeCloudPollers.has('cjob_err_01'), '已注册活跃 poller');
        ok(Boolean(srv.getCollectProgress()), '已持有全局 collectProgress 锁');

        const deadline = Date.now() + 5000;
        let snap = null;
        while (Date.now() < deadline) {
          snap = srv.listCloudJobs(5).find((x) => x.jobId === 'cjob_err_01');
          if (snap && snap.status === 'error' && !srv.activeCloudPollers.has('cjob_err_01')) break;
          await new Promise((r) => setTimeout(r, 30));
        }
        eq(pollThrows, 5, 'catch(eTick) 累计重试达到 5 次上限后终止');
        ok(snap && snap.status === 'error', '任务标记为 error');
        ok(/simulated unexpected tick explosion/.test(String(snap.lastError || '')), '记录最后一次异常信息');
        eq(srv.activeCloudPollers.has('cjob_err_01'), false, '达上限后清理 activeCloudPollers');
        eq(srv.getCollectProgress(), null, '达上限后调用 finalizeCloudJob 释放全局 collectProgress 锁');
      } finally {
        srv.stopAllCloudPollers();
        srv.setCloudCollector(null);
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
      }
    });
  } finally {
    if (srv && srv.closeProductsDb) srv.closeProductsDb();
    if (prevData === undefined) delete process.env.ZYING_DATA; else process.env.ZYING_DATA = prevData;
    try { fs.rmSync(srvDir, { recursive: true, force: true }); } catch (e) {}
  }

  /* ---------- 32-35) amazon-detail-parser 离线回归单测（评分防污染 / 币种错标防护 / 多语种品牌清洗 / 正常页回归） ---------- */
  const adp = require(path.join(ROOT, 'erp', 'amazon-detail-parser.js'));

  /* 32) Bug 1: 0 评新品页主评价区缺失时不得误抓底部推荐商品星级 */
  t('amazon-detail-parser: 0 评商品页无主评价区时不误抓推荐商品 5 星', () => {
    const pad = '<!-- ' + 'a'.repeat(1200) + ' -->';
    const zeroReviewHtml =
      '<html><body>' +
      '<span id="productTitle">Brand New Unreviewed Mug</span>' +
      '<div id="averageCustomerReviews_feature_div"></div>' +
      '<div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">£14.99</span></span></div>' +
      pad +
      '<div id="sp_detail" class="sponsored-carousel">' +
      '<i class="a-icon a-icon-star a-star-5"><span class="a-icon-alt">5.0 out of 5 stars</span></i>' +
      '</div></body></html>';
    const rr = adp.extractRatingAndReviews(zeroReviewHtml);
    eq(rr.rating, null, '主评价区缺失时 rating 必须为 null（不得抓推荐商品 5 星）');
    eq(rr.reviews, null, '主评价区缺失时 reviews 必须为 null');

    const parsed = adp.parseDetailHtml(zeroReviewHtml, 'B0ZERO0001', 'uk');
    ok(parsed !== null, 'parseDetailHtml 正常返回对象');
    eq(parsed.rating, null, 'parseDetailHtml 透传 rating=null');
    eq(parsed.reviews, null, 'parseDetailHtml 透传 reviews=null');

    // 明确标注 0 条评论时，即使页面带星标也不得返回非 null rating
    const explicitZeroHtml =
      '<div id="averageCustomerReviews">' +
      '<i class="a-icon a-icon-star a-star-5"><span class="a-icon-alt">5.0 out of 5 stars</span></i>' +
      '<span data-hook="total-review-count">0 global ratings</span>' +
      '</div>';
    eq(adp.extractRatingAndReviews(explicitZeroHtml), { rating: null, reviews: 0 }, 'reviews===0 时 rating 必须强制为 null');
  });

  /* 33) Bug 2: 德站返回 CNY 价格时识别为 CNY 并标记 currencyMismatch，绝不冒充 EUR */
  t('amazon-detail-parser: 德站 87,94 CNY 识别为 CNY 并标记 currencyMismatch 不冒充 EUR', () => {
    eq(adp.detectCurrency('87,94 CNY', 'de'), 'CNY', '显式 CNY 优先识别为 CNY');
    eq(adp.detectCurrency('87,94 CNY (€14,43)', 'de'), 'CNY', '含 € 干扰文本时仍优先识别为 CNY');
    eq(adp.detectCurrency('RMB 87.94', 'uk'), 'CNY', 'RMB 识别为 CNY');
    eq(adp.detectCurrency('人民币 87.94', 'uk'), 'CNY', '人民币 识别为 CNY');
    eq(adp.detectCurrency('US$19.99', 'de'), 'USD', 'US$ 识别为 USD');
    eq(adp.detectCurrency('£12.50', 'uk'), 'GBP', '£ 识别为 GBP');
    eq(adp.detectCurrency('€14,43', 'de'), 'EUR', '€ 识别为 EUR');
    eq(adp.detectCurrency('A$29.99', 'au'), 'AUD', 'A$ 识别为 AUD');
    eq(adp.detectCurrency('CA$29.99', 'ca'), 'CAD', 'CA$ 识别为 CAD（不被 A$ 误抢）');
    eq(adp.detectCurrency('￥1,980', 'jp'), 'JPY', 'jp 站 ￥ 识别为 JPY');
    eq(adp.detectCurrency('199 SEK', 'se'), 'SEK', 'SEK 识别');
    eq(adp.detectCurrency('89,99 PLN', 'pl'), 'PLN', 'PLN 识别');
    eq(adp.detectCurrency('19.99 Audio', 'de'), 'EUR', '英文单词 Audio 不被误判为 AUD');

    const pad = '<!-- ' + 'p'.repeat(1200) + ' -->';
    const cnyOnDeHtml =
      '<html><body>' +
      '<span id="productTitle">Lifewit Aufbewahrungsbox</span>' +
      '<div id="corePriceDisplay_desktop_feature_div">' +
      '<span class="a-price"><span class="a-offscreen">87,94 CNY</span></span>' +
      '<span class="basisPrice"><span class="a-offscreen">€14,43</span></span>' +
      '</div>' +
      '<div>UVP: €14,43</div>' +
      pad + '</body></html>';
    const pr = adp.extractPrice(cnyOnDeHtml, 'de');
    ok(!(pr.price === 87.94 && pr.currency === 'EUR'), '绝不返回 price:87.94 && currency:EUR');
    eq(pr.price, null, '币种不匹配时 price 必须为 null');
    eq(pr.currency, 'EUR', 'currency 保持目标站点法定币种 EUR');
    eq(pr.rawCurrency, 'CNY', 'rawCurrency 记录实际抓取到的 CNY');
    eq(pr.rawPrice, 87.94, 'rawPrice 保留原始解析数值 87.94');
    eq(pr.currencyMismatch, true, 'currencyMismatch 必须为 true');

    // apex-pricetopay-accessibility-label 通道也走同一币种校验契约
    const apexCnyHtml = '<span id="apex-pricetopay-accessibility-label">87,94 CNY</span><span>€14,43</span>';
    eq(adp.extractPrice(apexCnyHtml, 'de'), {
      price: null, currency: 'EUR', rawCurrency: 'CNY', rawPrice: 87.94, currencyMismatch: true
    }, 'apex 无障碍标签 CNY 同样触发 currencyMismatch 契约');

    // parseDetailHtml 透传 mismatch 字段
    const parsed = adp.parseDetailHtml(cnyOnDeHtml, 'B0CJQWNQ6P', 'de');
    eq(parsed.price, null, 'parseDetailHtml price=null');
    eq(parsed.currency, 'EUR', 'parseDetailHtml currency=EUR');
    eq(parsed.rawCurrency, 'CNY', 'parseDetailHtml rawCurrency=CNY');
    eq(parsed.rawPrice, 87.94, 'parseDetailHtml rawPrice=87.94');
    eq(parsed.currencyMismatch, true, 'parseDetailHtml currencyMismatch=true');

    // 正常匹配币种不受影响
    const okEurHtml = '<div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">14,43 €</span></span></div>';
    eq(adp.extractPrice(okEurHtml, 'de'), { price: 14.43, currency: 'EUR', currencyMismatch: false }, '德站正常 EUR 价格正常返回');
  });

  /* 34) Bug 3: 德/法/意/西语种品牌前后缀完整清洗 */
  t('amazon-detail-parser: extractBrand 完整清洗德/法/意/西多语种店铺前后缀', () => {
    eq(adp.extractBrand('<a id="bylineInfo">Besuche den Lifewit-Store</a>', {}), 'Lifewit', 'DE 非敬语 Besuche den ...-Store');
    eq(adp.extractBrand('<a id="bylineInfo">Besuchen Sie den Anker-Store</a>', {}), 'Anker', 'DE 敬语 Besuchen Sie den ...-Store');
    eq(adp.extractBrand('<a id="bylineInfo">Besuche den Lifewit Shop</a>', {}), 'Lifewit', 'DE 结尾 Shop 清洗');
    eq(adp.extractBrand('<a id="bylineInfo">Besuche den Lifewit - Store</a>', {}), 'Lifewit', 'DE 空格连字符 - Store 清洗');
    eq(adp.extractBrand('<a id="bylineInfo">Visiter la boutique XYZ</a>', {}), 'XYZ', 'FR Visiter la boutique');
    eq(adp.extractBrand('<a id="bylineInfo">Visitez la boutique XYZ</a>', {}), 'XYZ', 'FR Visitez la boutique');
    eq(adp.extractBrand('<a id="bylineInfo">Visita lo Store di ABC</a>', {}), 'ABC', 'IT Visita lo Store di');
    eq(adp.extractBrand('<a id="bylineInfo">Visita la tienda de DEF</a>', {}), 'DEF', 'ES Visita la tienda de');
    eq(adp.extractBrand('<a id="bylineInfo">Visit the Sony Store</a>'), 'Sony', 'EN Visit the ... Store（省略 detailMap 不报错）');
  });

  /* 35) 正常商品页不被误伤：acrPopover 4.5 星 + 1234 评 */
  t('amazon-detail-parser: 正常有评商品页(acrPopover 4.5星 1234评)提取不受影响', () => {
    const pad = '<!-- ' + 'n'.repeat(1200) + ' -->';
    const normalHtml =
      '<html><body>' +
      '<span id="productTitle">Normal Rated Product</span>' +
      '<a id="bylineInfo">Besuche den Lifewit-Store</a>' +
      '<div id="averageCustomerReviews">' +
      '<span id="acrPopover" class="reviewCountTextLinkedHistogram" title="4.5 out of 5 stars">' +
      '<i class="a-icon a-icon-star a-star-4-5"><span class="a-icon-alt">4.5 out of 5 stars</span></i>' +
      '</span>' +
      '<span id="acrCustomerReviewText">1,234 ratings</span>' +
      '</div>' +
      '<div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">€24,99</span></span></div>' +
      pad + '</body></html>';
    const rr = adp.extractRatingAndReviews(normalHtml);
    eq(rr.rating, 4.5, '正常 acrPopover 提取 4.5 星');
    eq(rr.reviews, 1234, '正常 acrCustomerReviewText 提取 1234 评');

    const parsed = adp.parseDetailHtml(normalHtml, 'B0NORM0001', 'de');
    eq(parsed.rating, 4.5, 'parseDetailHtml rating=4.5');
    eq(parsed.reviews, 1234, 'parseDetailHtml reviews=1234');
    eq(parsed.brand, 'Lifewit', 'parseDetailHtml brand=Lifewit');
    eq(parsed.price, 24.99, 'parseDetailHtml price=24.99');
    eq(parsed.currency, 'EUR', 'parseDetailHtml currency=EUR');
    eq(parsed.currencyMismatch, false, 'parseDetailHtml currencyMismatch=false');

    // 无 acrPopover title 属性但主评价区 averageCustomerReviews 内含星标时仍能提取
    const noTitlePopHtml =
      '<div id="averageCustomerReviews">' +
      '<i class="a-icon a-icon-star a-star-4-5"><span class="a-icon-alt">4,3 von 5 Sternen</span></i>' +
      '<span id="acrCustomerReviewText">88 Sternebewertungen</span>' +
      '</div>';
    eq(adp.extractRatingAndReviews(noTitlePopHtml), { rating: 4.3, reviews: 88 }, 'averageCustomerReviews 切片兜底提取德语星标');
  });

  /* ---------- 37-42) Batch 2 HTTP 入口统一改造源码级回归单测 ---------- */
  const serverSrc = fs.readFileSync(path.join(ROOT, 'erp', 'server.js'), 'utf8');
  const clientSrc = fs.readFileSync(path.join(ROOT, 'lib', 'client.js'), 'utf8');
  const extDir = fs.existsSync(path.join(ROOT, 'extension'))
    ? path.join(ROOT, 'extension')
    : path.resolve(ROOT, '..', '02-browser-extension');
  const sliceBetween = (src, startMarker, endMarker) => {
    const sIdx = src.indexOf(startMarker);
    ok(sIdx >= 0, '未找到起始标记: ' + startMarker);
    const eIdx = endMarker ? src.indexOf(endMarker, sIdx + startMarker.length) : -1;
    ok(eIdx > sIdx, '未找到结束标记: ' + endMarker);
    return src.slice(sIdx, eIdx);
  };

  /* 37) POST /api/products/sync：无 Math.random() 造假，改走 hcStreamCollectAndPersist(sync-http) */
  t('batch2-src: POST /api/products/sync 无 Math.random 造假且走 hcStreamCollectAndPersist(sync-http)', () => {
    const blk = sliceBetween(serverSrc, "if (p === '/api/products/sync' && req.method === 'POST')", "if (p === '/api/collect/list-direct'");
    ok(!blk.includes('Math.random'), '/api/products/sync 严禁残留 Math.random() 假数据');
    ok(blk.includes('hcStreamCollectAndPersist'), '/api/products/sync 必须调用 hcStreamCollectAndPersist');
    ok(/source\s*:\s*['"]sync-http['"]/.test(blk), '/api/products/sync 必须传入 source: sync-http');
    ok(blk.includes('failed') && blk.includes('updated'), '/api/products/sync 返回体必须含真实 updated 与 failed 计数');
  });

  /* 38) POST /api/collect/direct：无 readToken 400 硬门槛，优先 hcListAsins + hcStreamCollectAndPersist(direct-http) */
  t('batch2-src: POST /api/collect/direct 无 readToken 400 硬门槛且走纯 HTTP(direct-http)', () => {
    const blk = sliceBetween(serverSrc, "if (p === '/api/collect/direct' && req.method === 'POST')", "if (p === '/api/collect/direct/status'");
    ok(!/if\s*\(\s*!zyStandalone\.readToken\(\)\s*\)\s*return\s+send\(\s*400/.test(blk), '/api/collect/direct 不得存在 readToken() 400 硬门槛');
    ok(blk.includes('hcListAsins'), '/api/collect/direct 列表找品必须优先复用 hcListAsins');
    ok(blk.includes('hcStreamCollectAndPersist'), '/api/collect/direct 单品采集必须调用 hcStreamCollectAndPersist');
    ok(/source\s*:\s*['"]direct-http['"]/.test(blk), '/api/collect/direct 必须传入 source: direct-http');
    const idxHttpList = blk.indexOf('hcListAsins');
    const idxHeadless = blk.indexOf('headlessFinder.findAsins');
    ok(idxHeadless < 0 || idxHttpList < idxHeadless, 'hcListAsins 必须位于 headlessFinder 之前作为主路径');
  });

  /* 39) GET /api/zy/asin-sites：HTTP 分支支持 withBg=1 并行探测返回 bgSites 且支持 nocache=1 */
  t('batch2-src: GET /api/zy/asin-sites HTTP 分支支持 withBg=1(8s 超时)输出 bgSites 及 nocache=1', () => {
    const blk = sliceBetween(serverSrc, "if (p === '/api/zy/asin-sites' && req.method === 'GET')", 'const nowMs = Date.now();');
    ok(/searchParams\.get\(['"]withBg['"]\)\s*===\s*['"]1['"]/.test(blk), 'HTTP 分支必须读取 withBg === 1');
    ok(/searchParams\.get\(['"]nocache['"]\)\s*===\s*['"]1['"]/.test(blk), 'HTTP 分支必须支持 nocache === 1');
    ok(blk.includes('bgProbeMultiUnified'), 'HTTP 分支 withBg=1 必须并行调用 bgProbeMultiUnified');
    ok(blk.includes('8000'), 'HTTP 分支 withBg=1 必须具备 8s(8000ms) 超时保护');
    ok(/bgSites\s*:/.test(blk), 'HTTP 分支返回 JSON 必须包含 bgSites 字段');
  });

  /* 40) product-enrich / enrich-filtered / fetchVariantsHttp / zy-cards / zy-panel 默认走 HTTP 通道 */
  t('batch2-src: product-enrich / enrich-filtered / fetchVariantsHttp / zy-cards / zy-panel 默认走 HTTP 通道', () => {
    // product-enrich
    const peBlk = sliceBetween(serverSrc, "if (p === '/api/zy/product-enrich' && req.method === 'POST')", "if (p === '/api/zy/refresh-library'");
    ok(peBlk.includes('Promise.all(sites.map('), 'product-enrich 必须并发执行 6 站点基础数据');
    ok(peBlk.includes('isSpriteModeEnabled()'), 'product-enrich 必须按 isSpriteModeEnabled() 分流');
    ok(/src\s*:\s*['"]http-enrich['"]/.test(peBlk), 'product-enrich 默认 HTTP 结果必须标记 src: http-enrich');
    ok(peBlk.indexOf('fetchAndParseDetailHttp') < peBlk.indexOf('zyStandalone.moreAboutAsinRaw'), 'product-enrich 默认先走 fetchAndParseDetailHttp 而非 moreAboutAsinRaw');

    // enrich-filtered
    const efBlk = sliceBetween(serverSrc, "if (p === '/api/zy/enrich-filtered' && req.method === 'POST')", "if (p === '/api/zy/raw-fields'");
    ok(efBlk.includes('isSpriteModeEnabled()'), 'enrich-filtered 必须按 isSpriteModeEnabled() 分流');
    ok(/src\s*:\s*['"]http-enrich-filtered['"]/.test(efBlk), 'enrich-filtered 默认 HTTP 结果必须标记 src: http-enrich-filtered');
    ok(efBlk.indexOf('fetchAndParseDetailHttp') < efBlk.indexOf('zyStandalone.moreAboutAsinRaw'), 'enrich-filtered 默认先走 fetchAndParseDetailHttp 并发池而非 moreAboutAsinRaw');

    // fetchVariantsHttp
    const fvBlk = sliceBetween(serverSrc, 'async function fetchVariantsHttp(', 'async function localeFixHttp(');
    ok(fvBlk.includes("hcFetch(stLow, '/dp/' + asinU)"), 'fetchVariantsHttp 必须复用 hcFetch 通道');
    ok(!/\bawait\s+fetch\s*\(/.test(fvBlk), 'fetchVariantsHttp 不得残留裸 fetch()');
    ok(!fvBlk.includes('zyStandalone.moreAboutAsin'), 'fetchVariantsHttp 不得残留 zyStandalone.moreAboutAsin 回落');

    // /api/zy/cards
    const cardsBlk = sliceBetween(serverSrc, "if (p === '/api/zy/cards' && req.method === 'POST')", "if (p === '/api/zy/panel'");
    ok(cardsBlk.includes('hcDetailCache.get('), '/api/zy/cards 必须优先命中 hcDetailCache');
    ok(/Math\.min\(\s*45000\s*,\s*Math\.max\(\s*18000\s*,\s*needDetail\.length\s*\*\s*2500\s*\)\s*\)/.test(cardsBlk), '/api/zy/cards 必须按 needDetail.length 自适应超时预算');
    ok(cardsBlk.includes('global.__zypHttpSites'), '/api/zy/cards siteMatrix 必须读取实时 HTTP 缓存 global.__zypHttpSites');
    ok(!cardsBlk.includes('lp.price') && !cardsBlk.includes('ss.price'), '/api/zy/cards siteMatrix 不得再从本地 products(lp/ss) 回填历史价格');

    // /api/zy/panel
    const panelBlk = sliceBetween(serverSrc, "if (p === '/api/zy/panel' && req.method === 'POST')", "if (!global.__zybCacheInst)");
    ok(panelBlk.includes('fetchAndParseDetailHttp(asin, site, { fresh: true })'), '/api/zy/panel 必须以 fetchAndParseDetailHttp 为主数据源');
    ok(!panelBlk.includes('zyStandalone.titlesImages') && !panelBlk.includes('zyStandalone.moreAboutAsin'), '/api/zy/panel 不得再强依赖 titlesImages / moreAboutAsin');
  });

  /* 41) zy-list.js：ZY_CARDS 批次大小为 6~8 且补全数据传 nocache: true */
  t('batch2-src: zy-list.js ZY_CARDS 批次大小为 6~8 且补全按钮传 nocache: true', () => {
    const listSrc = fs.readFileSync(path.join(extDir, 'zy-list.js'), 'utf8');
    const m = listSrc.match(/ZY_CARDS_BATCH_SIZE\s*=\s*(\d+)/);
    ok(m && Number(m[1]) >= 6 && Number(m[1]) <= 8, 'ZY_CARDS_BATCH_SIZE 必须在 6~8 之间，实际=' + (m && m[1]));
    ok(/send\(\s*['"]ZY_ASIN_SITES_FULL['"][^;]*nocache\s*:\s*true/.test(listSrc), '「⟳ 补全数据」按钮调用 ZY_ASIN_SITES_FULL 时必须传 nocache: true');
  });

  /* 42) nocache=1 接线：zy-panel.js / background-3.js / client.js 三处均拼出 nocache=1 */
  t('batch2-src: nocache=1 接线覆盖 zy-panel.js / background-3.js / client.js 三处', () => {
    const panelJs = fs.readFileSync(path.join(extDir, 'zy-panel.js'), 'utf8');
    const bgJs = fs.readFileSync(path.join(extDir, 'background-3.js'), 'utf8');

    const panelMatches = panelJs.match(/\/api\/zy\/asin-sites[^;\n]*manual\s*===\s*true[^;\n]*&nocache=1/g) || [];
    ok(panelMatches.length >= 2, 'zy-panel.js 两处 /api/zy/asin-sites 均需按 manual === true 拼 &nocache=1，实际=' + panelMatches.length);

    const bgBlk = sliceBetween(bgJs, "if (t === 'ZY_ASIN_SITES_FULL')", "if (t === 'IMAGE_SEARCH')");
    ok(/msg\.nocache[^;\n]*&nocache=1/.test(bgBlk), 'background-3.js ZY_ASIN_SITES_FULL 必须在 msg.nocache 为真时拼 &nocache=1');

    ok(/\/api\/zy\/asin-sites[^;\n]*&nocache=1/.test(clientSrc), 'client.js 手动刷新 /api/zy/asin-sites 必须能拼出 &nocache=1');
    ok(/batchSync[\s\S]{0,450}j\.failed/.test(clientSrc), 'client.js batchSync 必须展示真实刷新成功与失败数');
  });

  /* ---------- 44-47) 星辰审查返修回归单测（P1-1 裸$/olp前缀 / P1-2 isStopped / P2 品牌&batchSync失败分支） ---------- */

  /* 44) P1-1a: 非美元站点裸 $19.99 识别为 USD 并触发 currencyMismatch；美元系站点正常 */
  t('review-fix: 非美元站点裸 $19.99 判 USD 并拦截 currencyMismatch（美元系站点不误杀）', () => {
    eq(adp.detectCurrency('$19.99', 'de'), 'USD', 'de 站裸 $ 必须判为 USD');
    eq(adp.detectCurrency('$19.99', 'uk'), 'USD', 'uk 站裸 $ 必须判为 USD');
    eq(adp.detectCurrency('$19.99', 'us'), 'USD', 'us 站裸 $ 仍为 USD');
    eq(adp.detectCurrency('$19.99', 'au'), 'AUD', 'au 站裸 $ 仍为 AUD');
    eq(adp.detectCurrency('$19.99', 'ca'), 'CAD', 'ca 站裸 $ 仍为 CAD');

    const bareDollarHtml = '<div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">$19.99</span></span></div>';
    eq(adp.extractPrice(bareDollarHtml, 'de'), {
      price: null, currency: 'EUR', rawCurrency: 'USD', rawPrice: 19.99, currencyMismatch: true
    }, 'de 站裸 $19.99 必须拦截为 currencyMismatch');
    eq(adp.extractPrice(bareDollarHtml, 'uk'), {
      price: null, currency: 'GBP', rawCurrency: 'USD', rawPrice: 19.99, currencyMismatch: true
    }, 'uk 站裸 $19.99 必须拦截为 currencyMismatch');
    eq(adp.extractPrice(bareDollarHtml, 'us'), {
      price: 19.99, currency: 'USD', currencyMismatch: false
    }, 'us 站正常裸 $19.99 不得误判为 mismatch');
  });

  /* 45) P1-1b: olp_feature_div 多字符币种前缀(US$/CA$/CN¥)不被截断且触发 currencyMismatch */
  t('review-fix: olp_feature_div 多字符币种前缀(US$/CA$/CN¥)保留完整币种并触发 currencyMismatch', () => {
    const mkOlp = (txt) => '<div id="olp_feature_div"><span>2 new from ' + txt + '</span></div>';
    eq(adp.extractPrice(mkOlp('US$19.99'), 'de'), {
      price: null, currency: 'EUR', rawCurrency: 'USD', rawPrice: 19.99, currencyMismatch: true
    }, 'de 站 olp US$19.99 -> rawCurrency=USD');
    eq(adp.extractPrice(mkOlp('CA$29.99'), 'uk'), {
      price: null, currency: 'GBP', rawCurrency: 'CAD', rawPrice: 29.99, currencyMismatch: true
    }, 'uk 站 olp CA$29.99 -> rawCurrency=CAD');
    eq(adp.extractPrice(mkOlp('CN¥87.94'), 'de'), {
      price: null, currency: 'EUR', rawCurrency: 'CNY', rawPrice: 87.94, currencyMismatch: true
    }, 'de 站 olp CN¥87.94 -> rawCurrency=CNY');
    eq(adp.extractPrice(mkOlp('CN￥87,94'), 'uk'), {
      price: null, currency: 'GBP', rawCurrency: 'CNY', rawPrice: 87.94, currencyMismatch: true
    }, 'uk 站 olp 全角 CN￥87,94 -> rawCurrency=CNY');
    eq(adp.extractPrice(mkOlp('14,43 €'), 'de'), {
      price: 14.43, currency: 'EUR', currencyMismatch: false
    }, 'de 站 olp 原生 EUR 正常通过');
  });

  /* 46) P2-3.1: extractBrand 仅在命中店铺前缀时剥离 Store/Shop 尾缀，保护 The Body Shop */
  t('review-fix: extractBrand 保留 Brand: The Body Shop 且继续清洗 Besuche den Lifewit-Store', () => {
    eq(adp.extractBrand('<a id="bylineInfo">Brand: The Body Shop</a>', {}), 'The Body Shop', 'Brand: The Body Shop 不得被截成 The Body');
    eq(adp.extractBrand('<a id="bylineInfo">Marke: The Body Shop</a>', {}), 'The Body Shop', 'Marke: The Body Shop 保持完整');
    eq(adp.extractBrand('<a id="bylineInfo">Besuche den Lifewit-Store</a>', {}), 'Lifewit', 'Besuche den Lifewit-Store 仍清洗为 Lifewit');
    eq(adp.extractBrand('<a id="bylineInfo">Visit the Sony Store</a>', {}), 'Sony', 'Visit the Sony Store 仍清洗为 Sony');
  });

  /* 47) P1-2 & P2-3.3: POST /api/products/sync 显式传 isStopped: () => false；client.js batchSync 报错分支 */
  t('review-fix: POST /api/products/sync 显式传 isStopped: () => false 且 client.js batchSync 展示失败错误', () => {
    const syncBlk = sliceBetween(serverSrc, "if (p === '/api/products/sync' && req.method === 'POST')", "if (p === '/api/collect/list-direct'");
    ok(/isStopped\s*:\s*\(\)\s*=>\s*false/.test(syncBlk), '/api/products/sync 必须显式传 isStopped: () => false 防止历史 collectStop 导致空跑');

    const batchSyncBlk = sliceBetween(clientSrc, 'const batchSync = function ()', 'const batchDelete = function ()');
    ok(/if\s*\(\s*!r\s*\|\|\s*!r\.ok\s*\|\|\s*j\.ok\s*===\s*false\s*\)/.test(batchSyncBlk), 'client.js batchSync 必须检查 !r || !r.ok || j.ok === false');
    ok(batchSyncBlk.includes('j.error') && batchSyncBlk.includes('return;'), 'client.js batchSync 失败分支必须展示 j.error 并提前 return 不误报已刷新');
  });

  /* ---------- 48-52) Amazon SP-API 官方直连模块离线行为单测（本地 mock HTTP server） ---------- */
  const http = require('http');
  const zlib = require('zlib');
  const spApiMod = require(path.join(ROOT, 'erp', 'sp-api.js'));
  const sellStateMod = require(path.join(ROOT, 'erp', 'modules', 'sell-state.js'));

  const startMockServer = (handler) => new Promise((resolve, reject) => {
    const s = http.createServer(handler);
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      resolve({ server: s, baseUrl: 'http://127.0.0.1:' + addr.port });
    });
    s.on('error', reject);
  });

  /* 48) AES-256-GCM 加密多账号存储：新增 / 脱敏 / 地区校验 / 编辑留空保留旧密文 / 重载 / 密文篡改报错 / 删除 */
  await ta('sp-api: AES-256-GCM 加密存储 / 列表脱敏 / 编辑保留密文 / 重载 / 篡改报错 / 删除', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-store-'));
    try {
      const client = spApiMod.createSpApiClient({ dataDir: dir });
      const created = client.upsertAccount({
        label: '欧洲主店',
        sellerId: 'ASELLER001EU',
        region: 'EU',
        sites: ['uk', 'de', 'gb'],
        clientId: 'amzn1.application-oa2-client.secretid1234',
        clientSecret: 'SUPER_SECRET_VALUE_999',
        refreshToken: 'Atzr|REFRESH_TOKEN_SECRET_888',
      });
      ok(created.ok && !created.updated && String(created.id).startsWith('sp_'), '新增返回 sp_ 前缀 id');
      eq(created.account.sites, ['uk', 'de'], 'uk/gb 去重归一化为 uk');

      // 列表绝不暴露明文凭证或密文字段
      const listed = client.listAccounts();
      eq(listed.accounts.length, 1, '账号数为 1');
      const a0 = listed.accounts[0];
      ok(a0.clientIdPreview.includes('***') && !a0.clientIdPreview.includes('secretid1234'), 'clientIdPreview 正确脱敏');
      ok(a0.hasSecret === true && a0.hasRefreshToken === true, '展示 hasSecret / hasRefreshToken');
      const listedJson = JSON.stringify(listed);
      ok(!listedJson.includes('SUPER_SECRET_VALUE_999'), '绝不泄露 clientSecret');
      ok(!listedJson.includes('Atzr|REFRESH_TOKEN_SECRET_888'), '绝不泄露 refreshToken');
      ok(!listedJson.includes('clientSecretEnc') && !listedJson.includes('refreshTokenEnc'), '绝不泄露密文字段名');

      // 磁盘文件不存明文凭证
      const rawDisk = fs.readFileSync(client.FILE, 'utf8');
      ok(!rawDisk.includes('SUPER_SECRET_VALUE_999'), '磁盘不存 clientSecret 明文');
      ok(!rawDisk.includes('Atzr|REFRESH_TOKEN_SECRET_888'), '磁盘不存 refreshToken 明文');

      // 站点与地区不匹配必须拒绝
      let badRegionThrew = false;
      try {
        client.upsertAccount({
          label: '错配店', sellerId: 'ASELLER002', region: 'EU', sites: ['us'],
          clientId: 'cid', clientSecret: 'sec', refreshToken: 'rt',
        });
      } catch (e) { badRegionThrew = /不属于所选地区/.test(String(e.message)); }
      ok(badRegionThrew, 'EU 地区传 us 站点必须报错');

      // 编辑留空敏感字段保留原密文
      const rawBefore = JSON.parse(fs.readFileSync(client.FILE, 'utf8')).accounts[0];
      const upd = client.upsertAccount({
        id: created.id,
        label: '欧洲主店-更新',
        sellerId: 'ASELLER001EU',
        region: 'EU',
        sites: ['uk', 'de', 'fr'],
        clientId: '',
        clientSecret: '',
        refreshToken: '',
      });
      ok(upd.updated === true && upd.account.label === '欧洲主店-更新', '更新 label 成功');
      const rawAfter = JSON.parse(fs.readFileSync(client.FILE, 'utf8')).accounts[0];
      eq(rawAfter.clientIdEnc, rawBefore.clientIdEnc, '编辑留空 clientId 保留原密文');
      eq(rawAfter.clientSecretEnc, rawBefore.clientSecretEnc, '编辑留空 clientSecret 保留原密文');
      eq(rawAfter.refreshTokenEnc, rawBefore.refreshTokenEnc, '编辑留空 refreshToken 保留原密文');

      // 重载自新实例仍能完整读取
      client.setProviderMode('spapi');
      const client2 = spApiMod.createSpApiClient({ dataDir: dir });
      eq(client2.getProviderMode(), 'spapi', '重载保留 providerMode');
      eq(client2.listAccounts().accounts.length, 1, '重载保留账号');

      // 篡改密文后解密必须抛错（AES-GCM AuthTag 防篡改）
      const tampered = JSON.parse(fs.readFileSync(client.FILE, 'utf8'));
      const buf = Buffer.from(tampered.accounts[0].refreshTokenEnc, 'base64');
      buf[buf.length - 1] ^= 0xff;
      tampered.accounts[0].refreshTokenEnc = buf.toString('base64');
      fs.writeFileSync(client.FILE, JSON.stringify(tampered), 'utf8');
      let tamperFailed = false;
      try { await client2.getAccessToken(created.id, { forceRefresh: true }); }
      catch (e) { tamperFailed = true; }
      ok(tamperFailed, '篡改密文必须解密报错');

      // 删除账号
      const rm = client2.removeAccount(created.id);
      ok(rm.ok && rm.removed === created.id, '删除账号成功');
      eq(client2.listAccounts().accounts.length, 0, '删除后列表为空');
    } finally {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 49) LWA Token 换取 / 内存缓存命中 / 5 并发单飞锁 / 401 自动刷新重试 1 次 */
  await ta('sp-api: LWA Token 换取 / 缓存命中 / 5 并发单飞锁 / 401 自动换新重试 1 次', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-lwa-'));
    let lwaCalls = 0;
    let spCalls = 0;
    let lastLwaBody = '';
    const seenTokens = [];
    const mock = await startMockServer((req, res) => {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        if (req.url === '/auth/o2/token') {
          lwaCalls++;
          lastLwaBody = body;
          setTimeout(() => {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ access_token: 'Atza|TOKEN_' + lwaCalls, expires_in: 3600, token_type: 'bearer' }));
          }, 40);
          return;
        }
        if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
          spCalls++;
          const tok = req.headers['x-amz-access-token'] || '';
          seenTokens.push(tok);
          // 第一次用 TOKEN_1 时返回 401 模拟过期，换 TOKEN_2 后返回 200 OK
          if (tok === 'Atza|TOKEN_1') {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ errors: [{ code: 'Unauthorized', message: 'Access token expired' }] }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ restrictions: [] }));
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
    });
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
        retryBaseMs: 10,
      });
      const acc = client.upsertAccount({
        label: 'LWA测试店', sellerId: 'ALWA123456', region: 'EU', sites: ['uk'],
        clientId: 'cid_lwa_test', clientSecret: 'csec_lwa_test', refreshToken: 'rtok_lwa_test',
      });

      // 5 并发同时换 token：mock server 仅收到 1 次 LWA 请求
      const toks = await Promise.all([
        client.getAccessToken(acc.id),
        client.getAccessToken(acc.id),
        client.getAccessToken(acc.id),
        client.getAccessToken(acc.id),
        client.getAccessToken(acc.id),
      ]);
      eq(lwaCalls, 1, '5 并发单飞锁仅触发 1 次 LWA 请求');
      ok(toks.every((x) => x === 'Atza|TOKEN_1'), '5 并发均拿到相同 TOKEN_1');
      ok(lastLwaBody.includes('grant_type=refresh_token') && lastLwaBody.includes('client_id=cid_lwa_test'), 'LWA form-urlencoded 参数正确');

      // 再次调用命中内存缓存，不增发 LWA 请求
      const cachedTok = await client.getAccessToken(acc.id);
      eq(cachedTok, 'Atza|TOKEN_1', '命中内存缓存');
      eq(lwaCalls, 1, '缓存命中不重复请求 LWA');

      // SP-API 返回 401 -> 自动清缓存换 TOKEN_2 重试 1 次成功
      const r = await client.getListingsRestrictions(acc.id, 'B0SPAPI001', 'uk');
      eq(r.ok, true, '401 自动换新 token 后成功');
      eq(r.status, 'OK', '重试后状态为 OK');
      eq(lwaCalls, 2, '401 触发强制刷新 LWA 一次');
      eq(spCalls, 2, 'SP-API 请求共 2 次（首 401 + 重试 200）');
      eq(seenTokens, ['Atza|TOKEN_1', 'Atza|TOKEN_2'], '先后使用旧新 token');
    } finally {
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 50) getListingsRestrictions 五态映射 / 429 重试 / 无 SigV4 头 / 体积与 gzip 膨胀拦截 */
  await ta('sp-api: Listings Restrictions 五态 / 429 重试 / x-amz-access-token 无 SigV4 / body & gzip 限流保护', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-bg-'));
    let rate429Attempts = 0;
    const capturedHeaders = [];
    const mock = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|VALID_BG_TOK', expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
        capturedHeaders.push(Object.assign({}, req.headers));
        const u = new URL(req.url, 'http://127.0.0.1');
        const asin = u.searchParams.get('asin');
        if (asin === 'B0TEST0001') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ restrictions: [] }));
          return;
        }
        if (asin === 'B0TEST0002') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            restrictions: [{
              marketplaceId: 'A1F83G8C2ARO7P',
              conditionType: 'new_new',
              reasons: [{
                reasonCode: 'APPROVAL_REQUIRED',
                message: 'You need approval to list this brand.',
                links: [{ resource: 'https://sellercentral.amazon.co.uk/hz/approvalrequest?asin=B0TEST0002', verb: 'GET' }],
              }],
            }],
          }));
          return;
        }
        if (asin === 'B0TEST0003') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            restrictions: [{ reasons: [{ reasonCode: 'NOT_ELIGIBLE', message: 'Not eligible' }] }],
          }));
          return;
        }
        if (asin === 'B0TEST0004') {
          // 混合 NOT_ELIGIBLE + APPROVAL_REQUIRED -> NOT_ELIGIBLE 优先
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            restrictions: [{
              reasons: [
                { reasonCode: 'APPROVAL_REQUIRED', message: 'Need approval' },
                { reasonCode: 'NOT_ELIGIBLE', message: 'Blocked' },
              ],
            }],
          }));
          return;
        }
        if (asin === 'B0TEST0005') {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ errors: [{ code: 'InvalidInput', message: 'ASIN_NOT_FOUND in catalog' }] }));
          return;
        }
        if (asin === 'B0TEST0429') {
          rate429Attempts++;
          if (rate429Attempts === 1) {
            res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '0.02' });
            res.end(JSON.stringify({ errors: [{ code: 'QuotaExceeded', message: 'Too many requests' }] }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ restrictions: [] }));
          return;
        }
        if (asin === 'B0TESTBIG1') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{"restrictions":[],"pad":"' + 'X'.repeat(4096) + '"}');
          return;
        }
        if (asin === 'B0TESTGZIP') {
          const gz = zlib.gzipSync(Buffer.from('{"restrictions":[],"pad":"' + 'A'.repeat(20000) + '"}'));
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' });
          res.end(gz);
          return;
        }
      }
      res.writeHead(404);
      res.end('{}');
    });
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
        retryBaseMs: 10,
      });
      const acc = client.upsertAccount({
        label: 'BG测试店', sellerId: 'ABG1234567', region: 'EU', sites: ['uk'],
        clientId: 'cid_bg', clientSecret: 'csec_bg', refreshToken: 'rtok_bg',
      });

      const r1 = await client.getListingsRestrictions(acc.id, 'B0TEST0001', 'uk');
      eq(r1.status, 'OK', '[] -> OK');

      const r2 = await client.getListingsRestrictions(acc.id, 'B0TEST0002', 'uk');
      eq(r2.status, 'APPROVAL_REQUIRED', 'APPROVAL_REQUIRED');
      eq(r2.approvalLinks, ['https://sellercentral.amazon.co.uk/hz/approvalrequest?asin=B0TEST0002'], '提取 approvalLinks');

      const r3 = await client.getListingsRestrictions(acc.id, 'B0TEST0003', 'uk');
      eq(r3.status, 'NOT_ELIGIBLE', 'NOT_ELIGIBLE');

      const r4 = await client.getListingsRestrictions(acc.id, 'B0TEST0004', 'uk');
      eq(r4.status, 'NOT_ELIGIBLE', '混合 NOT_ELIGIBLE + APPROVAL_REQUIRED -> NOT_ELIGIBLE');

      const r5 = await client.getListingsRestrictions(acc.id, 'B0TEST0005', 'uk');
      eq(r5.status, 'ASIN_NOT_FOUND', '404 ASIN_NOT_FOUND');

      const r429 = await client.getListingsRestrictions(acc.id, 'B0TEST0429', 'uk');
      eq(r429.status, 'OK', '429 Retry-After 退避重试后成功');
      eq(rate429Attempts, 2, '429 重试 1 次即成功');

      const rBig = await client.getListingsRestrictions(acc.id, 'B0TESTBIG1', 'uk', { maxBodyBytes: 512 });
      eq(rBig.ok, false, '超限响应体返回 ok:false');
      eq(rBig.error, 'body too large', '超限响应体报 body too large');

      const rGz = await client.getListingsRestrictions(acc.id, 'B0TESTGZIP', 'uk', { maxDecompressedBytes: 1024 });
      eq(rGz.ok, false, 'gzip 解压膨胀返回 ok:false');
      eq(rGz.error, 'decompressed body too large', 'gzip 解压膨胀报 decompressed body too large');

      // 校验所有请求头：准确发送 x-amz-access-token 且绝对不含 AWS SigV4 Authorization 头
      ok(capturedHeaders.length >= 6, '捕获到足够请求头');
      for (const hdr of capturedHeaders) {
        eq(hdr['x-amz-access-token'], 'Atza|VALID_BG_TOK', '准确发送 x-amz-access-token');
        ok(!hdr.authorization || !/^AWS4-/i.test(String(hdr.authorization)), '禁止发送 Authorization: AWS4-...');
      }
    } finally {
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 51) testConnection / getCatalogItem / getCompetitivePricing 归一化输出校验 */
  await ta('sp-api: testConnection / getCatalogItem / getCompetitivePricing 归一化输出校验', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-cat-'));
    const mock = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|CAT_TOK', expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/sellers/v1/marketplaceParticipations')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          payload: [
            { marketplace: { id: 'A1F83G8C2ARO7P', countryCode: 'GB', name: 'Amazon.co.uk', domainName: 'www.amazon.co.uk' }, participation: { isParticipating: true, hasSuspendedListings: false } },
            { marketplace: { id: 'A1PA6795UKMFR9', countryCode: 'DE', name: 'Amazon.de', domainName: 'www.amazon.de' }, participation: { isParticipating: true, hasSuspendedListings: false } },
          ],
        }));
        return;
      }
      if (req.url.startsWith('/catalog/2022-04-01/items/B0CAT00001')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          asin: 'B0CAT00001',
          summaries: [{ marketplaceId: 'A1F83G8C2ARO7P', itemName: 'Test Stainless Kettle', brand: 'KettlePro' }],
          images: [{ marketplaceId: 'A1F83G8C2ARO7P', images: [{ variant: 'MAIN', link: 'https://m.media-amazon.com/images/I/test-main.jpg', width: 1200 }] }],
          salesRanks: [{
            marketplaceId: 'A1F83G8C2ARO7P',
            displayGroupRanks: [{ websiteDisplayGroup: 'kitchen_display_on_website', title: 'Home & Kitchen', rank: 1250 }],
            classificationRanks: [{ classificationId: '3147411', title: 'Electric Kettles', rank: 18 }],
          }],
          relationships: [{ marketplaceId: 'A1F83G8C2ARO7P', relationships: [{ type: 'VARIATION', parentAsins: ['B0PARENT01'] }] }],
        }));
        return;
      }
      if (req.url.startsWith('/products/pricing/v0/competitivePrice')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          payload: [{
            ASIN: 'B0CAT00001',
            status: 'Success',
            Product: {
              CompetitivePricing: {
                CompetitivePrices: [{
                  CompetitivePriceId: '1',
                  condition: 'New',
                  subcondition: 'new',
                  belongsToRequester: false,
                  Price: {
                    LandedPrice: { Amount: 29.99, CurrencyCode: 'GBP' },
                    ListingPrice: { Amount: 29.99, CurrencyCode: 'GBP' },
                    Shipping: { Amount: 0, CurrencyCode: 'GBP' },
                  },
                }],
                NumberOfOfferListings: [
                  { condition: 'New', Count: 7 },
                  { condition: 'Any', Count: 9 },
                ],
              },
            },
          }],
        }));
        return;
      }
      res.writeHead(404);
      res.end('{}');
    });
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
      });
      const acc = client.upsertAccount({
        label: '目录测试店', sellerId: 'ACAT123456', region: 'EU', sites: ['uk', 'de'],
        clientId: 'cid_cat', clientSecret: 'csec_cat', refreshToken: 'rtok_cat',
      });

      const tc = await client.testConnection(acc.id);
      ok(tc.ok === true && tc.marketplaces.length === 2, 'testConnection 返回 2 个参与站点');
      eq(tc.marketplaces[0].abbr, 'GB', '解析 UK -> GB');
      const afterTest = client.listAccounts().accounts[0];
      ok(!!afterTest.lastOkAt && afterTest.lastErr === null, 'testConnection 更新 lastOkAt');

      const cat = await client.getCatalogItem(acc.id, 'B0CAT00001', 'uk');
      eq(cat.ok, true, 'getCatalogItem 成功');
      eq(cat.title, 'Test Stainless Kettle', 'catalog title');
      eq(cat.brand, 'KettlePro', 'catalog brand');
      eq(cat.mainImage, 'https://m.media-amazon.com/images/I/test-main.jpg', 'catalog mainImage');
      eq(cat.rankParent, 1250, 'catalog rankParent=1250');
      eq(cat.rankChild, 18, 'catalog rankChild=18');
      eq(cat.parentAsin, 'B0PARENT01', 'catalog parentAsin');

      const pr = await client.getCompetitivePricing(acc.id, ['B0CAT00001'], 'uk');
      eq(pr.ok, true, 'getCompetitivePricing 成功');
      eq(pr.items.length, 1, 'pricing 返回 1 条');
      eq(pr.items[0].buyBoxPrice, 29.99, 'buyBoxPrice=29.99');
      eq(pr.items[0].currency, 'GBP', 'currency=GBP');
      eq(pr.items[0].sellers, 7, 'sellers=7');

      // 超过 20 ASIN 拒绝
      let over20Threw = false;
      const tooMany = Array.from({ length: 21 }, (_, idx) => 'B0OVER' + String(idx).padStart(4, '0'));
      try { await client.getCompetitivePricing(acc.id, tooMany, 'uk'); }
      catch (e) { over20Threw = /最多查询 20 个/.test(String(e.message)); }
      ok(over20Threw, '超过 20 个 ASIN 必须报错');
    } finally {
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 52) 统一 BG 路由与 siteOfAbbrCode：auto 优先 SP-API / 无账号回退智赢 / spapi 模式报 no_spapi_account / GB#2 映射 uk */
  await ta('sp-api-routing: auto 优先 SP-API / 无账号回退智赢 / spapi 报 no_spapi_account / GB#2->uk sellable', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-route-'));
    const prevEnvProv = process.env.ZYING_BG_PROVIDER;
    delete process.env.ZYING_BG_PROVIDER;
    const mock = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|ROUTE_TOK', expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
        const u = new URL(req.url, 'http://127.0.0.1');
        const sellerId = u.searchParams.get('sellerId');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        // 店铺 1 不可售，店铺 2 可售
        if (sellerId === 'AROUTE0001') {
          res.end(JSON.stringify({ restrictions: [{ reasons: [{ reasonCode: 'NOT_ELIGIBLE', message: 'No' }] }] }));
        } else {
          res.end(JSON.stringify({ restrictions: [] }));
        }
        return;
      }
      res.writeHead(404);
      res.end('{}');
    });
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
      });
      srv.setSpApiClient(client);

      // a) spapi 模式下无账号 -> 返回 [] 且 skipReason === 'no_spapi_account'
      client.setProviderMode('spapi');
      const spEmpty = await srv.ensureZyBgAccounts(false);
      eq(spEmpty.length, 0, 'spapi 无账号返回空数组');
      eq(spEmpty.skipReason, 'no_spapi_account', 'spapi 无账号 skipReason=no_spapi_account');
      eq(srv.classifyBgSkipReason({ reason: 'no_spapi_account' }), 'no_spapi_account', 'classifyBgSkipReason 识别 no_spapi_account');

      // b) auto 模式下无 SP-API 账号 -> 回退智赢链路（临时目录无 wasm，返回 missing_wasm 证明走了回退）
      client.setProviderMode('auto');
      const fbEmpty = await srv.ensureZyBgAccounts(false);
      eq(fbEmpty.length, 0, 'auto 无 SP-API 回退智赢');
      eq(fbEmpty.skipReason, 'missing_wasm', '回退智赢链路触发 missing_wasm（而非 no_spapi_account）');

      // c) auto 模式下配置 2 个 EU(uk) SP-API 账号 -> 直走 SP-API（无需 wasm），生成 GB 与 GB#2
      client.upsertAccount({
        label: '英一店', sellerId: 'AROUTE0001', region: 'EU', sites: ['uk'],
        clientId: 'cid_r1', clientSecret: 'csec_r1', refreshToken: 'rtok_r1',
      });
      client.upsertAccount({
        label: '英二店', sellerId: 'AROUTE0002', region: 'EU', sites: ['uk'],
        clientId: 'cid_r2', clientSecret: 'csec_r2', refreshToken: 'rtok_r2',
      });
      const activeAccs = await srv.ensureZyBgAccounts(false);
      eq(activeAccs.length, 2, 'auto 优先走 SP-API 返回 2 个虚拟店铺（无需 wasm）');
      eq(activeAccs.map((a) => a.abbr), ['GB', 'GB#2'], '同站多店生成 GB 与 GB#2');
      ok(activeAccs.every((a) => a.provider === 'spapi' && String(a.id).startsWith('spapi:')), '虚拟店铺 ID 以 spapi: 开头');

      // 走 bgProbeMultiUnified 直连 mock SP-API
      const probed = await srv.bgProbeMultiUnified('B0ROUTE001');
      eq(probed.length, 2, 'bgProbeMultiUnified 返回 2 条');
      const byAcc = {};
      for (const r of probed) byAcc[r.abbr] = { status: r.status };
      eq(byAcc.GB.status, 'NOT_ELIGIBLE', 'GB 店铺不可售');
      eq(byAcc['GB#2'].status, 'OK', 'GB#2 店铺可售');

      // siteOfAbbrCode 与 sellState.computeSellState 联动验证
      eq(srv.siteOfAbbrCode('GB'), 'uk', 'siteOfAbbrCode(GB) === uk');
      eq(srv.siteOfAbbrCode('GB#2'), 'uk', 'siteOfAbbrCode(GB#2) === uk');
      eq(srv.siteOfAbbrCode('DE#3'), 'de', 'siteOfAbbrCode(DE#3) === de');
      const ss = sellStateMod.computeSellState(byAcc, srv.siteOfAbbrCode);
      eq(ss.sellState, 'sellable', 'GB#2 可售 -> sellState=sellable');
      eq(ss.sellableSites, ['uk'], 'sellableSites=[uk]');
      eq(ss.sellableStoreAbbrs, ['GB#2'], 'sellableStoreAbbrs=[GB#2]');
      eq(ss.sellableStoreCount, 1, 'sellableStoreCount=1');

      // 环境变量 ZYING_BG_PROVIDER 优先覆盖
      process.env.ZYING_BG_PROVIDER = 'zying';
      eq(client.getProviderMode(), 'zying', 'ZYING_BG_PROVIDER 覆盖 providerMode');
      const forcedZy = await srv.ensureZyBgAccounts(false);
      eq(forcedZy.skipReason, 'missing_wasm', 'ZYING_BG_PROVIDER=zying 强制走智赢');
    } finally {
      if (prevEnvProv === undefined) delete process.env.ZYING_BG_PROVIDER;
      else process.env.ZYING_BG_PROVIDER = prevEnvProv;
      srv.setSpApiClient(null);
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* ---------- 53-57) 星辰第 1 轮审查返修回归单测（3 项 P1 + 7 项 P2 全部覆盖） ---------- */

  /* 53) P1-1: 纯 SP-API（无智赢 Token 且 sprite=off）下 enqueuePostCollect / runPostCollect 放行并走通 BG + HTTP 补齐 */
  await ta('spapi-review-P1-1: 纯 SP-API(无智赢 Token)下 postCollect 放行并走通 BG 与 HTTP 站点补齐', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p11-'));
    const prevEnvProv = process.env.ZYING_BG_PROVIDER;
    const prevSprite = process.env.ZYING_SPRITE_MODE;
    delete process.env.ZYING_BG_PROVIDER;
    process.env.ZYING_SPRITE_MODE = 'off';
    const zyMod = require(path.join(ROOT, 'erp', 'zy-standalone.js'));
    const origReadToken = zyMod.readToken;
    const mock = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|POST_TOK', expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ restrictions: [] }));
        return;
      }
      res.writeHead(404);
      res.end('{}');
    });
    const prods = srv.getProducts();
    const seedAsin = 'B0POSTSP01';
    const seedItem = { asin: seedAsin, site: 'uk', title: 'SP Post Test', price: 19.99, currency: 'GBP' };
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
      });
      srv.setSpApiClient(client);
      // 1) 无 SP-API 账号且无智赢 Token 时拒绝入队
      eq(srv.hasSpApiBg(), false, '无 SP-API 账号时 hasSpApiBg=false');
      const skipRes = await srv.runPostCollect([seedAsin], { progress: false });
      eq(skipRes && skipRes.skipped, true, '无智赢 Token 且无 SP-API 时 runPostCollect 跳过');

      // 2) 配置 SP-API 账号后：即使无智赢 Token，hasSpApiBg=true 且 enqueuePostCollect / runPostCollect 放行
      client.upsertAccount({
        label: '后处理英店', sellerId: 'APOST00001', region: 'EU', sites: ['uk'],
        clientId: 'cid_post', clientSecret: 'csec_post', refreshToken: 'rtok_post',
      });
      eq(srv.hasSpApiBg(), true, '配置 SP-API 后 hasSpApiBg=true');
      prods.push(seedItem);
      srv.rebuildProductIndex(prods);

      let detailCalls = 0;
      const job = await srv.runPostCollect([seedAsin], {
        progress: false,
        bgCacheH: 0,
        detailFetcher: async (a, s) => {
          detailCalls++;
          return { asin: a, site: s, price: 21.5, currency: 'GBP', rankParent: 321, fulfill: 'FBA', brand: 'SpBrand' };
        },
      });
      ok(job && !job.skipped, '纯 SP-API 下 runPostCollect 不再因 no-token 跳过');
      eq(job.bgFilled, 1, 'BG 阶段完成 1 条');
      eq(job.sellable, 1, '分类得出 1 条可售');
      eq(detailCalls, 1, '可售站点走 HTTP detailFetcher 补齐');
      eq(seedItem.sellState, 'sellable', '商品写回 sellState=sellable');
      eq(seedItem.bgByAccount.GB.status, 'OK', '商品写回 bgByAccount.GB=OK');
      eq(seedItem.siteStats.uk.src, 'post-collect-html', 'siteStats 标记 post-collect-html');

      // 3) 校验 enqueuePostCollect 放行（使用不会触网的未入库 ASIN 即可验证 queued:true）
      const qRes = srv.enqueuePostCollect(['B0POSTSP99'], { progress: false, detailFetcher: async () => null });
      eq(qRes && qRes.queued, true, '纯 SP-API 下 enqueuePostCollect 正常入队');
      await new Promise((r) => setTimeout(r, 60));

      // 4) zying 模式下 hasSpApiBg=false
      client.setProviderMode('zying');
      eq(srv.hasSpApiBg(), false, 'zying 模式下 hasSpApiBg=false');
    } finally {
      const idx = prods.indexOf(seedItem);
      if (idx >= 0) prods.splice(idx, 1);
      srv.rebuildProductIndex(prods);
      zyMod.readToken = origReadToken;
      if (prevEnvProv === undefined) delete process.env.ZYING_BG_PROVIDER; else process.env.ZYING_BG_PROVIDER = prevEnvProv;
      if (prevSprite === undefined) delete process.env.ZYING_SPRITE_MODE; else process.env.ZYING_SPRITE_MODE = prevSprite;
      srv.setSpApiClient(null);
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 54) P1-2: 慢速 LWA inflight 刷新期间更新/删除凭证，旧刷新完成后绝不回写进 tokenCache */
  await ta('spapi-review-P1-2: 凭证更新/删除与 LWA inflight 并发时 epoch 隔离，旧 Token 绝不回写缓存', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p12-'));
    let releaseOld = null;
    const oldGate = new Promise((r) => { releaseOld = r; });
    const mock = await startMockServer((req, res) => {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', async () => {
        if (req.url === '/auth/o2/token') {
          if (body.includes('RTOK_OLD')) {
            await oldGate;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ access_token: 'Atza|STALE_OLD_TOKEN', expires_in: 3600 }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ access_token: 'Atza|FRESH_NEW_TOKEN', expires_in: 3600 }));
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
    });
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
      });
      const acc = client.upsertAccount({
        label: '竞态店', sellerId: 'ARACE12345', region: 'EU', sites: ['uk'],
        clientId: 'cid_race', clientSecret: 'csec_race', refreshToken: 'RTOK_OLD',
      });

      // 发起慢速旧刷新（挂在 oldGate 上）
      const slowOldPromise = client.getAccessToken(acc.id);
      await new Promise((r) => setTimeout(r, 30));

      // 在旧刷新 inflight 期间更新凭证 -> 递增 epoch 并清 inflight/cache
      client.upsertAccount({ id: acc.id, refreshToken: 'RTOK_NEW' });

      // 新请求立即拿到 FRESH_NEW_TOKEN（不复用旧 inflight）
      const newTok = await client.getAccessToken(acc.id);
      eq(newTok, 'Atza|FRESH_NEW_TOKEN', '更新凭证后立刻拿到新 Token，不复用旧 inflight');

      // 放行旧刷新完成，验证旧结果绝不覆盖 tokenCache
      releaseOld();
      await slowOldPromise;
      const afterOldTok = await client.getAccessToken(acc.id);
      eq(afterOldTok, 'Atza|FRESH_NEW_TOKEN', '旧刷新晚到后缓存仍保持 FRESH_NEW_TOKEN');

      // 再测 removeAccount 期间清 epoch：删除后再无该账号，且不会遗留缓存
      client.removeAccount(acc.id);
      let afterRmThrew = false;
      try { await client.getAccessToken(acc.id); } catch (_) { afterRmThrew = true; }
      ok(afterRmThrew, '删除账号后不得命中残留缓存');
    } finally {
      if (releaseOld) releaseOld();
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 55) P1-3: getKey() 损坏密钥/非 ENOENT 错误直接抛错绝不覆写，且新建走 flag:'wx' 原子排他 */
  await ta('spapi-review-P1-3: getKey 损坏密钥/非 ENOENT 拒绝覆写 + flag:wx 原子排他创建', async () => {
    const dirBad = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p13a-'));
    const dirEisdir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p13b-'));
    const dirWx = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p13c-'));
    try {
      // a) 损坏密钥（非 32 字节）必须抛错且原文件字节保持不变
      const badKeyPath = path.join(dirBad, '.spapi-acct.key');
      const badContent = Buffer.from('SHORT_BROKEN');
      fs.writeFileSync(badKeyPath, badContent);
      const cBad = spApiMod.createSpApiClient({ dataDir: dirBad });
      let badThrew = false;
      try {
        cBad.upsertAccount({
          label: '坏密钥', sellerId: 'ABADKEY001', region: 'EU', sites: ['uk'],
          clientId: 'cid', clientSecret: 'sec', refreshToken: 'rtok',
        });
      } catch (e) { badThrew = /损坏/.test(String(e.message)); }
      ok(badThrew, '长度非 32B 密钥必须明确抛错');
      eq(fs.readFileSync(badKeyPath).toString('utf8'), 'SHORT_BROKEN', '损坏密钥文件绝不被覆写');

      // b) KEY_FILE 读取遇到非 ENOENT（用同名目录制造 EISDIR）直接抛错不覆写
      fs.mkdirSync(path.join(dirEisdir, '.spapi-acct.key'));
      const cDir = spApiMod.createSpApiClient({ dataDir: dirEisdir });
      let dirThrew = false;
      try {
        cDir.upsertAccount({
          label: '目录阻断', sellerId: 'ADIRKEY001', region: 'EU', sites: ['uk'],
          clientId: 'cid', clientSecret: 'sec', refreshToken: 'rtok',
        });
      } catch (e) { dirThrew = e && e.code !== 'ENOENT'; }
      ok(dirThrew, '非 ENOENT 读取异常必须直接抛错');
      ok(fs.statSync(path.join(dirEisdir, '.spapi-acct.key')).isDirectory(), '原目录绝不被替换');

      // c) 源码断言使用 flag:'wx' 且正常初始化后两实例共享同一 32B 密钥不覆写
      const spSrc = fs.readFileSync(path.join(ROOT, 'erp', 'sp-api.js'), 'utf8');
      ok(/writeFileSync\(\s*KEY_FILE\s*,\s*k\s*,\s*\{\s*flag:\s*['"]wx['"]/.test(spSrc), 'getKey 必须使用 flag: wx 原子排他创建');
      const c1 = spApiMod.createSpApiClient({ dataDir: dirWx });
      const r1 = c1.upsertAccount({
        label: '正常店1', sellerId: 'AWXKEY0001', region: 'EU', sites: ['uk'],
        clientId: 'cid1', clientSecret: 'sec1', refreshToken: 'rtok1',
      });
      const keySnap = fs.readFileSync(c1.KEY_FILE).toString('hex');
      eq(keySnap.length, 64, '新生成密钥恰好 32 字节(64 hex)');
      const c2 = spApiMod.createSpApiClient({ dataDir: dirWx });
      c2.upsertAccount({
        label: '正常店2', sellerId: 'AWXKEY0002', region: 'EU', sites: ['de'],
        clientId: 'cid2', clientSecret: 'sec2', refreshToken: 'rtok2',
      });
      eq(fs.readFileSync(c1.KEY_FILE).toString('hex'), keySnap, '后续写入绝不覆写已有 32B 密钥');
      ok(r1.ok && c2.listAccounts().accounts.length === 2, '共享密钥正常加解密两账号');
    } finally {
      try { fs.rmSync(dirBad, { recursive: true, force: true }); } catch (_) {}
      try { fs.rmSync(dirEisdir, { recursive: true, force: true }); } catch (_) {}
      try { fs.rmSync(dirWx, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 56) P2-1/P2-2/P2-6: 原型链隔离 / JSON 脱敏前置 / 401+429 仅刷 1 次 LWA / 403 / 503 / Retry-After / 超时 / br+deflate 膨胀 / 断流快失败 */
  await ta('spapi-review-P2-1-2-6: 原型链隔离 / 脱敏前置 / 401+429 单刷 / 403 / 503 / Retry-After / br+deflate / 断流快失败', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p2-'));
    let lwaCount = 0;
    let comboCalls = 0;
    let s403Calls = 0;
    let s503Calls = 0;
    const mock = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        lwaCount++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|TOK_SEQ_' + lwaCount, expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
        const u = new URL(req.url, 'http://127.0.0.1');
        const asin = u.searchParams.get('asin');
        const tok = req.headers['x-amz-access-token'] || '';
        if (asin === 'B0LEAK0001') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ errors: [{ code: 'BadReq', message: 'echoed token ' + tok }] }));
          return;
        }
        if (asin === 'B0COMBO401') {
          comboCalls++;
          if (comboCalls === 1) {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ errors: [{ code: 'Unauthorized', message: 'expired' }] }));
            return;
          }
          if (comboCalls === 2) {
            res.writeHead(429, { 'Content-Type': 'application/json', 'Retry-After': '   ' });
            res.end(JSON.stringify({ errors: [{ code: 'QuotaExceeded', message: 'slow down' }] }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ restrictions: [] }));
          return;
        }
        if (asin === 'B0TEST0403') {
          s403Calls++;
          if (s403Calls === 1) {
            res.writeHead(403, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ errors: [{ code: 'Forbidden', message: 'stale token' }] }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ restrictions: [] }));
          return;
        }
        if (asin === 'B0TEST0503') {
          s503Calls++;
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ errors: [{ code: 'ServiceUnavailable', message: 'down' }] }));
          return;
        }
        if (asin === 'B0TIMEOUT1') {
          setTimeout(() => {
            if (!res.writableEnded) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ restrictions: [] }));
            }
          }, 400);
          return;
        }
        if (asin === 'B0BOMBBR01') {
          const br = zlib.brotliCompressSync(Buffer.from('{"restrictions":[],"p":"' + 'B'.repeat(20000) + '"}'));
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'br' });
          res.end(br);
          return;
        }
        if (asin === 'B0BOMBDEF1') {
          const df = zlib.deflateSync(Buffer.from('{"restrictions":[],"p":"' + 'D'.repeat(20000) + '"}'));
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'deflate' });
          res.end(df);
          return;
        }
        if (asin === 'B0ABORT001') {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
          res.write('{"restrictions":[');
          setTimeout(() => { try { req.socket.destroy(); } catch (_) {} }, 15);
          return;
        }
      }
      if (req.url.startsWith('/products/pricing/v0/competitivePrice')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          payload: [{
            ASIN: 'B0PROTO001',
            status: 'Success',
            Product: {
              CompetitivePricing: {
                CompetitivePrices: [],
                NumberOfOfferListings: [
                  { condition: '__proto__', Count: 99 },
                  { condition: 'constructor', Count: 88 },
                  { condition: 'New', Count: 3 },
                ],
              },
            },
          }],
        }));
        return;
      }
      res.writeHead(404);
      res.end('{}');
    });
    try {
      // P2-1: 原型链键隔离
      eq(spApiMod.getMarketplace('constructor'), null, 'getMarketplace(constructor) === null');
      eq(spApiMod.getMarketplace('__proto__'), null, 'getMarketplace(__proto__) === null');
      eq(spApiMod.getMarketplace('toString'), null, 'getMarketplace(toString) === null');

      // P2-2: parseRetryAfterMs 空白/数字/HTTP-date
      eq(spApiMod.parseRetryAfterMs('   ', 777), 777, '空白 Retry-After 回退 fallback');
      eq(spApiMod.parseRetryAfterMs('   '), null, '空白 Retry-After 无 fallback 返回 null');
      eq(spApiMod.parseRetryAfterMs('0.05', 777), 50, '数字 Retry-After 正确换算 ms');
      const futureDate = new Date(Date.now() + 2000).toUTCString();
      const parsedDateMs = spApiMod.parseRetryAfterMs(futureDate, 777);
      ok(parsedDateMs > 0 && parsedDateMs <= 5000, 'HTTP-date Retry-After 正确解析: ' + parsedDateMs);

      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mock.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mock.baseUrl, NA: mock.baseUrl, FE: mock.baseUrl },
        throttleMs: 0,
        retryBaseMs: 15,
      });
      const acc = client.upsertAccount({
        label: '边界店', sellerId: 'AEDGE12345', region: 'EU', sites: ['uk'],
        clientId: 'cid_edge', clientSecret: 'csec_edge', refreshToken: 'rtok_edge',
      });

      // P2-1: constructor 作为站点名不抛 TypeError
      const rProto = await client.getListingsRestrictions(acc.id, 'B0PROTO001', 'constructor');
      eq(rProto.ok, false, 'constructor 站点优雅返回 ok:false');
      ok(/不支持的站点/.test(rProto.error), 'constructor 站点返回明确错误文案');
      const prProto = await client.getCompetitivePricing(acc.id, ['B0PROTO001'], 'uk');
      eq(prProto.items[0].sellers, 3, 'offerCounts 忽略原型链键并保留 New=3');
      ok(Object.getPrototypeOf(prProto.items[0].offerCounts) === null, 'offerCounts 使用 null 原型');

      // P2-2: 上游错误 JSON 回显 token -> 脱敏前置，错误文案绝不含 token
      const rLeak = await client.getListingsRestrictions(acc.id, 'B0LEAK0001', 'uk');
      eq(rLeak.ok, false, '400 错误返回 ok:false');
      ok(!String(rLeak.error).includes('Atza|TOK_SEQ_'), '上游错误 JSON 回显的 access_token 已被脱敏');
      ok(String(rLeak.error).includes('[REDACTED]'), '脱敏替换为 [REDACTED]');

      // P2-2: 401 后遇 429 只触发 1 次 LWA 换新（不再每次退避重刷 LWA）
      const lwaBeforeCombo = lwaCount;
      const rCombo = await client.getListingsRestrictions(acc.id, 'B0COMBO401', 'uk');
      eq(rCombo.status, 'OK', '401 -> 429 -> 200 最终成功');
      eq(comboCalls, 3, 'SP-API 共请求 3 次');
      eq(lwaCount - lwaBeforeCombo, 1, '401+429 组合仅重刷 LWA 1 次');

      // 403 换 token 重试成功
      const lwaBefore403 = lwaCount;
      const r403 = await client.getListingsRestrictions(acc.id, 'B0TEST0403', 'uk');
      eq(r403.status, 'OK', '403 换新 token 重试成功');
      eq(lwaCount - lwaBefore403, 1, '403 触发 1 次 LWA 刷新');

      // 503 重试 2 次耗尽（共 3 次请求）
      const r503 = await client.getListingsRestrictions(acc.id, 'B0TEST0503', 'uk');
      eq(r503.ok, false, '503 耗尽重试返回 ok:false');
      eq(s503Calls, 3, '503 初次 + 2 次退避重试 = 3 次');

      // 请求超时
      const rTo = await client.getListingsRestrictions(acc.id, 'B0TIMEOUT1', 'uk', { timeoutMs: 80 });
      eq(rTo.ok, false, '超时返回 ok:false');
      eq(rTo.error, 'timeout', '超时 error=timeout');

      // br 与 deflate 解压膨胀拦截
      const rBr = await client.getListingsRestrictions(acc.id, 'B0BOMBBR01', 'uk', { maxDecompressedBytes: 1024 });
      eq(rBr.error, 'decompressed body too large', 'br 解压膨胀拦截');
      const rDef = await client.getListingsRestrictions(acc.id, 'B0BOMBDEF1', 'uk', { maxDecompressedBytes: 1024 });
      eq(rDef.error, 'decompressed body too large', 'deflate 解压膨胀拦截');

      // P2-6: 断流快失败（超时设 5000ms，断流应在 < 500ms 内返回 response aborted 或 socket hang up）
      const tAb0 = Date.now();
      const rAb = await client.getListingsRestrictions(acc.id, 'B0ABORT001', 'uk', { timeoutMs: 5000 });
      const abMs = Date.now() - tAb0;
      eq(rAb.ok, false, '断流返回 ok:false');
      ok(abMs < 1500, '断流快失败不干等超时（实际 ' + abMs + 'ms）');
      ok(/response aborted|hang up|reset|aborted/i.test(String(rAb.error)), '断流错误明确: ' + rAb.error);
    } finally {
      mock.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 57) P2-3 & P2-4: /api/spapi/* 收紧 Origin 403 且无 ACAO + /api/bg/probe-multi 站点不匹配短路 + /api/bg/by-asin & /api/bg/auto 多店 GB#2 */
  await ta('spapi-review-P2-3-4: /api/spapi/* 外部 Origin 403 无 ACAO + probe-multi 短路 + by-asin/auto 支持 GB#2', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-spapi-p234-'));
    const prevEnvProv = process.env.ZYING_BG_PROVIDER;
    delete process.env.ZYING_BG_PROVIDER;
    let spRestrictionHits = 0;
    const mockSp = await startMockServer((req, res) => {
      if (req.url === '/auth/o2/token') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ access_token: 'Atza|HTTP_TOK', expires_in: 3600 }));
        return;
      }
      if (req.url.startsWith('/listings/2021-08-01/restrictions')) {
        spRestrictionHits++;
        const u = new URL(req.url, 'http://127.0.0.1');
        const sellerId = u.searchParams.get('sellerId');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (sellerId === 'AMULTI0001') {
          res.end(JSON.stringify({ restrictions: [{ reasons: [{ reasonCode: 'NOT_ELIGIBLE', message: 'Blocked' }] }] }));
        } else {
          res.end(JSON.stringify({ restrictions: [] }));
        }
        return;
      }
      res.writeHead(404);
      res.end('{}');
    });
    const erpSrv = await startMockServer(srv.opHandler);
    const prods = srv.getProducts();
    const testItem = { asin: 'B0MULTI001', site: 'uk', title: 'Multi UK Test' };
    try {
      const client = spApiMod.createSpApiClient({
        dataDir: dir,
        lwaUrl: mockSp.baseUrl + '/auth/o2/token',
        regionEndpoints: { EU: mockSp.baseUrl, NA: mockSp.baseUrl, FE: mockSp.baseUrl },
        throttleMs: 0,
      });
      client.upsertAccount({
        label: 'UK店1', sellerId: 'AMULTI0001', region: 'EU', sites: ['uk'],
        clientId: 'cid_m1', clientSecret: 'csec_m1', refreshToken: 'rtok_m1',
      });
      client.upsertAccount({
        label: 'UK店2', sellerId: 'AMULTI0002', region: 'EU', sites: ['uk'],
        clientId: 'cid_m2', clientSecret: 'csec_m2', refreshToken: 'rtok_m2',
      });
      srv.setSpApiClient(client);
      prods.push(testItem);
      srv.rebuildProductIndex(prods);

      // P2-3: 外部 Origin（淘宝 / 扩展）访问 GET & OPTIONS /api/spapi/status 被 403 且无 ACAO / PNA 头
      const reqLocal = (method, urlPath, headers, bodyObj) => spApiMod.spHttpRequest({
        url: erpSrv.baseUrl + urlPath,
        method,
        headers: Object.assign(bodyObj ? { 'Content-Type': 'application/json' } : {}, headers || {}),
        body: bodyObj ? JSON.stringify(bodyObj) : null,
        timeoutMs: 5000,
      });

      const rTbGet = await reqLocal('GET', '/api/spapi/status', { Origin: 'https://www.taobao.com' });
      eq(rTbGet.status, 403, '淘宝 Origin GET /api/spapi/status -> 403');
      eq(rTbGet.headers['access-control-allow-origin'], undefined, '403 绝不返回 ACAO');
      eq(rTbGet.headers['access-control-allow-private-network'], undefined, '403 绝不返回 PNA');

      const rTbOpt = await reqLocal('OPTIONS', '/api/spapi/status', { Origin: 'https://www.taobao.com' });
      eq(rTbOpt.status, 403, '淘宝 Origin OPTIONS /api/spapi/status -> 403');
      eq(rTbOpt.headers['access-control-allow-origin'], undefined, 'OPTIONS 403 绝不返回 ACAO');

      const rExt = await reqLocal('GET', '/api/spapi/status', { Origin: 'chrome-extension://abcdefghijklmnop' });
      eq(rExt.status, 403, '扩展 Origin 访问 /api/spapi/status -> 403');

      const rLoc = await reqLocal('GET', '/api/spapi/status', { Origin: 'http://127.0.0.1:5173' });
      eq(rLoc.status, 200, '本机 Origin 访问 /api/spapi/status -> 200');
      eq(rLoc.headers['access-control-allow-origin'], 'http://127.0.0.1:5173', '本机 Origin 返回正确 ACAO');

      // P2-4a: /api/bg/probe-multi 显式传不匹配站点 ['de']（仅有 UK 账号）-> 短路返回空数组，0 次 SP-API 请求
      spRestrictionHits = 0;
      const rPm = await reqLocal('POST', '/api/bg/probe-multi', {}, { asin: 'B0MULTI001', sites: ['de'] });
      const jPm = JSON.parse(rPm.text);
      eq(rPm.status, 200, 'probe-multi 返回 200');
      eq(jPm.ok, true, 'probe-multi ok:true');
      eq(jPm.results, [], 'probe-multi 无匹配站点短路返回空 results');
      eq(spRestrictionHits, 0, 'probe-multi 短路未误查其他站点');

      // P2-4b: /api/bg/by-asin 合并 GB(NOT_ELIGIBLE) + GB#2(OK) 回写商品库并置 sellable
      const rBy = await reqLocal('POST', '/api/bg/by-asin', {}, { asin: 'B0MULTI001' });
      const jBy = JSON.parse(rBy.text);
      eq(jBy.ok, true, 'by-asin ok:true');
      eq(testItem.bgByAccount.GB.status, 'NOT_ELIGIBLE', 'by-asin 保留 GB 状态');
      eq(testItem.bgByAccount['GB#2'].status, 'OK', 'by-asin 保留 GB#2 状态');
      eq(testItem.bgStatus, 'OK', 'by-asin 同站多店优先选取 OK');
      eq(testItem.bgAbbr, 'GB#2', 'by-asin bgAbbr 为可售店 GB#2');
      eq(testItem.sellState, 'sellable', 'by-asin 更新 sellState=sellable');

      // P2-4c: /api/bg/auto?site=uk&siteOnly=1&force=1 纳入 GB#2 并优选 OK
      const rAu = await reqLocal('GET', '/api/bg/auto?site=uk&siteOnly=1&force=1&asins=B0MULTI001', {});
      const jAu = JSON.parse(rAu.text);
      eq(jAu.ok, true, 'bg/auto ok:true');
      eq(jAu.noSiteAccount, false, 'bg/auto siteOnly=1 识别 UK 账号');
      eq(jAu.items.B0MULTI001.status, 'OK', 'bg/auto 命中 GB#2 返回 OK');
      eq(jAu.items.B0MULTI001.abbr, 'GB#2', 'bg/auto abbr=GB#2');
    } finally {
      const idx = prods.indexOf(testItem);
      if (idx >= 0) prods.splice(idx, 1);
      srv.rebuildProductIndex(prods);
      if (prevEnvProv === undefined) delete process.env.ZYING_BG_PROVIDER; else process.env.ZYING_BG_PROVIDER = prevEnvProv;
      srv.setSpApiClient(null);
      erpSrv.server.close();
      mockSp.server.close();
      spApiMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 61) cloud-collector-config: AES-256-GCM 加密/篡改报错/脱敏/留空保密/损坏密钥与JSON拒覆写/非ASCII拒收/变更重置lastTest/IPv4-mapped IPv6 SSRF */
  await ta('cloud-collector-config: AES-256-GCM 加密/篡改报错/脱敏/留空保密/损坏密钥与JSON拒覆写/IPv4-mapped IPv6 SSRF 拦截', async () => {
    const cloudMod = require(path.join(ROOT, 'erp', 'cloud-collector.js'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-cfg-'));
    try {
      const src = fs.readFileSync(path.join(ROOT, 'erp', 'cloud-collector.js'), 'utf8');
      ok(src.includes("flag: 'wx'"), 'cloud-collector.js 密钥创建必须使用 flag: wx');
      ok(!/require\(['"]undici['"]\)/.test(src), 'cloud-collector.js 不得依赖 undici');

      const c = cloudMod.createCloudCollector({ dataDir: dir });
      const initCfg = c.getConfig();
      eq(initCfg.enabled, false, '初始未启用');
      eq(initCfg.configured, false, '初始未配置');
      eq(initCfg.hasToken, false, '初始无密钥');
      eq(initCfg.defaultEnrichSites, ['uk', 'de', 'fr', 'it', 'es', 'au'], '默认 6 国补齐站点');

      // P2-4: 非 ASCII / 含空格 token 拒收
      for (const badTok of ['token 中文', 'tok with space', 'tok\x00bad']) {
        let threwTok = false;
        try { c.saveConfig({ enabled: false, endpoint: 'http://127.0.0.1:18999', token: badTok }); }
        catch (_) { threwTok = true; }
        ok(threwTok, '应拒绝非法非 ASCII token: ' + JSON.stringify(badTok));
      }

      const plainTok = 'cloud_secret_token_9876543210_xyz';
      const saved = c.saveConfig({
        enabled: true,
        endpoint: 'https://demo-node.example.com///',
        token: plainTok,
        defaultEnrichSites: ['uk', 'de', 'fr', 'it', 'es', 'au'],
      });
      eq(saved.enabled, true, '保存后 enabled=true');
      eq(saved.endpoint, 'https://demo-node.example.com', 'endpoint 去除尾部斜杠');
      eq(saved.hasToken, true, '保存后 hasToken=true');
      eq(saved.configured, true, '保存后 configured=true');
      ok(saved.tokenPreview.includes('***'), 'tokenPreview 脱敏含 ***');
      ok(!JSON.stringify(saved).includes(plainTok), '返回值绝不含明文 token');

      const diskCfgRaw = fs.readFileSync(c.configFile, 'utf8');
      ok(!diskCfgRaw.includes(plainTok), 'cloud-collector.json 落盘密文绝不含明文 token');
      const diskCfg = JSON.parse(diskCfgRaw);
      ok(typeof diskCfg.tokenEnc === 'string' && diskCfg.tokenEnc.length > 20, '落盘含 AES-256-GCM 密文');
      eq(fs.readFileSync(c.keyFile).length, 32, '.cloud-collector.key 长度恰好 32 字节');
      eq(c._decryptSecret(diskCfg.tokenEnc), plainTok, 'AES-256-GCM 可正确解密还原');

      // P1-5: AES-256-GCM 密文篡改必须抛错
      const tamBuf = Buffer.from(diskCfg.tokenEnc, 'base64');
      tamBuf[tamBuf.length - 1] ^= 0xff;
      let threwTamper = false;
      try { c._decryptSecret(tamBuf.toString('base64')); } catch (_) { threwTamper = true; }
      ok(threwTamper, 'AES-256-GCM 密文被篡改后解密必须抛错');

      // P2-2: 写入模拟测试状态后，更改 endpoint 必须清空 lastTestAt / lastTestOk / lastTestErr
      const withTest = Object.assign({}, diskCfg, { lastTestAt: '2026-12-16T00:00:00Z', lastTestOk: true, lastTestErr: null });
      fs.writeFileSync(c.configFile, JSON.stringify(withTest, null, 2));
      const updated = c.saveConfig({
        enabled: true,
        endpoint: 'http://127.0.0.1:18999/',
        token: '',
        defaultEnrichSites: ['uk', 'de', 'au'],
      });
      eq(updated.endpoint, 'http://127.0.0.1:18999', '允许本机回环地址并规整斜杠');
      eq(updated.defaultEnrichSites, ['uk', 'de', 'au'], '更新默认站点');
      eq(updated.hasToken, true, '留空保留原密钥');
      eq(updated.lastTestAt, null, '变更 endpoint 后重置 lastTestAt=null');
      eq(updated.lastTestOk, null, '变更 endpoint 后重置 lastTestOk=null');
      eq(updated.lastTestErr, null, '变更 endpoint 后重置 lastTestErr=null');
      const diskCfg2 = JSON.parse(fs.readFileSync(c.configFile, 'utf8'));
      eq(diskCfg2.tokenEnc, diskCfg.tokenEnc, 'token 留空时原密文完全不变');

      // P1-3: 非法协议 / 畸形 URL / 私网 / 内嵌凭证 / IPv4-mapped IPv6 十六进制 SSRF 全部拦截
      const badUrls = [
        'ftp://demo.example.com',
        'file:///etc/passwd',
        'not-a-valid-url',
        'https://user:pass@demo.example.com',
        'https://demo.example.com?a=1',
        'http://169.254.169.254',
        'http://192.168.1.10:8080',
        'http://10.0.0.5:3000',
        'http://[::ffff:169.254.169.254]',
        'http://[::ffff:10.0.0.1]',
        'http://[::ffff:192.168.1.1]',
        'http://[::ffff:172.16.0.1]',
        'http://[::ffff:0.0.0.0]',
      ];
      for (const bu of badUrls) {
        let threw = false;
        try { cloudMod.normalizeEndpoint(bu); } catch (_) { threw = true; }
        ok(threw, '应拒绝非法/私网/IPv4-mapped IPv6 endpoint: ' + bu);
      }

      // 损坏密钥文件（非 32 字节）-> getKey 抛错且绝不覆写
      const dirBad = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-badkey-'));
      try {
        const badKeyPath = path.join(dirBad, '.cloud-collector.key');
        fs.writeFileSync(badKeyPath, Buffer.from('corrupt123'));
        const cBad = cloudMod.createCloudCollector({ dataDir: dirBad });
        let threwKey = false;
        try { cBad.saveConfig({ enabled: true, endpoint: 'http://127.0.0.1:18999', token: 'tok_new_123456' }); }
        catch (e) { threwKey = /密钥文件损坏/.test(String(e && e.message)); }
        ok(threwKey, '损坏密钥文件必须直接抛错');
        eq(fs.readFileSync(badKeyPath).toString('utf8'), 'corrupt123', '损坏密钥文件绝不被自动覆写');
      } finally {
        try { fs.rmSync(dirBad, { recursive: true, force: true }); } catch (_) {}
      }

      // P2-4: 损坏 cloud-collector.json 绝不静默覆写
      const dirBadJson = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-badjson-'));
      try {
        const badJsonPath = path.join(dirBadJson, 'cloud-collector.json');
        fs.writeFileSync(badJsonPath, '{broken-json');
        const cBadJ = cloudMod.createCloudCollector({ dataDir: dirBadJson });
        let threwJson = false;
        try { cBadJ.saveConfig({ enabled: false, endpoint: 'http://127.0.0.1:18999' }); }
        catch (e) { threwJson = /配置文件损坏/.test(String(e && e.message)); }
        ok(threwJson, '损坏 cloud-collector.json 必须抛错');
        eq(fs.readFileSync(badJsonPath, 'utf8'), '{broken-json', '损坏 cloud-collector.json 绝不被自动覆写');
      } finally {
        try { fs.rmSync(dirBadJson, { recursive: true, force: true }); } catch (_) {}
      }
    } finally {
      cloudMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* 62) cloud-collector-v1-and-transport: /v1/* 全契约、游标分页、401、短/长 Token 脱敏、jobId 路径穿越拦截 + 超时/10MB 体积/20MB gzip+deflate+br 膨胀/断流快失败 */
  await ta('cloud-collector-v1-and-transport: /v1/* 契约、jobId 穿越拦截、短/长 Token 脱敏 + 超时/体积/三压缩膨胀/断流快失败', async () => {
    const zlib = require('zlib');
    const cloudMod = require(path.join(ROOT, 'erp', 'cloud-collector.js'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zy-unit-cloud-v1-'));
    const validTok = 'bearer_cloud_secret_token_alpha_9999';
    const shortTok = 's7x';
    let lastSubmitBody = null;
    let stopCalled = false;
    let remoteBadIdHits = 0;

    const batch1Items = [
      {
        asin: 'B0CLD00001', site: 'uk', title: 'Cloud Kettle 1', brand: 'CloudBrand',
        price: 29.99, currency: 'GBP', rankParent: 1500, rankChild: 32,
        bsr: [{ rank: 1500, category: 'Home & Kitchen' }, { rank: 32, category: 'Kettles' }],
        fulfill: 'FBA', amazonSell: false, mainSeller: 'SellerUK', sellerId: 'A1SELLERUK01',
        rating: 4.6, reviews: 320, mainImage: 'https://m.media-amazon.com/images/I/cld1.jpg',
        bullets: ['Fast boil', 'BPA free'], firstAvailable: '12 Jan 2024',
        siteStats: {
          uk: { price: 29.99, currency: 'GBP', rankParent: 1500, fulfill: 'FBA' },
          de: { price: 34.50, currency: 'EUR', rankParent: 2100, fulfill: 'FBA' },
          fr: { price: 35.00, currency: 'EUR', rankParent: 2600, fulfill: 'FBM' },
          it: { price: 33.90, currency: 'EUR', rankParent: 3100, fulfill: 'FBA' },
          es: { price: 32.80, currency: 'EUR', rankParent: 2900, fulfill: 'FBA' },
          au: { price: 59.95, currency: 'AUD', rankParent: 980, fulfill: 'FBA' },
        },
      },
      {
        asin: 'B0CLD00002', site: 'uk', title: 'Cloud Mug 2', brand: 'CloudBrand',
        price: 14.50, currency: 'GBP', rankParent: 4200, fulfill: 'FBM',
      },
    ];
    const batch2Items = [
      { asin: 'B0CLD00003', site: 'uk', title: 'Cloud Filter 3', brand: 'CloudBrand', price: 9.99, currency: 'GBP', rankParent: 880, fulfill: 'FBA' },
    ];

    const bigRaw = Buffer.alloc(64 * 1024, 'Z');
    const bombPlain = Buffer.from('{"ok":true,"p":"' + 'A'.repeat(24 * 1024) + '"}');
    const gzBomb = zlib.gzipSync(bombPlain);
    const defBomb = zlib.deflateSync(bombPlain);
    const brBomb = zlib.brotliCompressSync(bombPlain);

    const mockCloud = await startMockServer((req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      // 传输保护端点（无需鉴权）
      if (u.pathname === '/t/timeout') {
        setTimeout(() => { if (!res.writableEnded) { res.writeHead(200); res.end('late'); } }, 400);
        return;
      }
      if (u.pathname === '/t/big-cl') {
        res.writeHead(200, { 'Content-Type': 'text/plain', 'Content-Length': bigRaw.length });
        res.end(bigRaw);
        return;
      }
      if (u.pathname === '/t/big-chunked') {
        res.writeHead(200, { 'Content-Type': 'text/plain', 'Transfer-Encoding': 'chunked' });
        for (let off = 0; off < bigRaw.length; off += 8192) res.write(bigRaw.subarray(off, off + 8192));
        res.end();
        return;
      }
      if (u.pathname === '/t/bomb-gz') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' });
        res.end(gzBomb);
        return;
      }
      if (u.pathname === '/t/bomb-def') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'deflate' });
        res.end(defBomb);
        return;
      }
      if (u.pathname === '/t/bomb-br') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'br' });
        res.end(brBomb);
        return;
      }
      if (u.pathname === '/t/abort') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': '500' });
        res.write('{"partial":');
        setTimeout(() => { try { req.socket.destroy(); } catch (_) {} }, 15);
        return;
      }

      if (u.pathname.includes('..') || u.pathname.endsWith('/.')) remoteBadIdHits++;
      const auth = String(req.headers.authorization || '');
      if (auth === 'Bearer ' + shortTok && u.pathname === '/v1/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'short key failed: ' + shortTok }));
        return;
      }
      if (auth !== 'Bearer ' + validTok) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Unauthorized: bad token ' + auth }));
        return;
      }
      if (u.pathname === '/v1/health' && req.method === 'GET') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: true, service: 'cloud-6site-collector', version: '1.0.0',
          sites: ['uk', 'de', 'fr', 'it', 'es', 'au'], activeJobs: 1, memory: { freeMB: 2400, totalMB: 4096 },
        }));
        return;
      }
      if (u.pathname === '/v1/jobs' && req.method === 'POST') {
        const chunks = [];
        req.on('data', (c) => chunks.push(c));
        req.on('end', () => {
          lastSubmitBody = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          if (lastSubmitBody.urls && lastSubmitBody.urls[0] === 'https://www.amazon.co.uk/leak-test') {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Rejected request with token ' + validTok }));
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, jobId: 'cjob_unit_01', status: 'queued', createdAt: '2026-12-16T10:00:00.000Z' }));
        });
        return;
      }
      if (u.pathname === '/v1/jobs/cjob_unit_01' && req.method === 'GET') {
        const cur = Number(u.searchParams.get('cursor') || 0);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (cur === 0) {
          res.end(JSON.stringify({
            ok: true, jobId: 'cjob_unit_01', status: 'running', phase: 'enrich',
            cursor: 0, nextCursor: 2, hasMore: true, items: batch1Items,
          }));
        } else {
          res.end(JSON.stringify({
            ok: true, jobId: 'cjob_unit_01', status: 'done', phase: 'done',
            cursor: 2, nextCursor: 3, hasMore: false, items: batch2Items,
          }));
        }
        return;
      }
      if (u.pathname === '/v1/jobs/cjob_unit_01/stop' && req.method === 'POST') {
        stopCalled = true;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, jobId: 'cjob_unit_01', status: 'stopped' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'not found' }));
    });

    try {
      // 1) 传输层上限常量 + 超时 + 响应体双上限 + gzip/deflate/br 解压膨胀 + 断流快失败
      eq(cloudMod.CLOUD_MAX_BODY_BYTES, 10 * 1024 * 1024, '默认响应体上限 10MB');
      eq(cloudMod.CLOUD_MAX_DECOMPRESSED_BYTES, 20 * 1024 * 1024, '默认解压上限 20MB');

      const rTo = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/timeout', timeoutMs: 80 });
      eq(rTo.status, 0, '超时 status=0');
      eq(rTo.error, 'timeout', '超时 error=timeout');

      const rCl = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/big-cl', maxBodyBytes: 16 * 1024 });
      eq(rCl.error, 'body too large', 'Content-Length 超限拦截');

      const rCh = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/big-chunked', maxBodyBytes: 16 * 1024 });
      eq(rCh.error, 'body too large', '流式累计超限拦截');

      const rGz = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/bomb-gz', maxDecompressedBytes: 2048 });
      eq(rGz.error, 'decompressed body too large', 'gzip 解压膨胀拦截');
      const rDf = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/bomb-def', maxDecompressedBytes: 2048 });
      eq(rDf.error, 'decompressed body too large', 'deflate 解压膨胀拦截');
      const rBr = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/bomb-br', maxDecompressedBytes: 2048 });
      eq(rBr.error, 'decompressed body too large', 'br 解压膨胀拦截');

      const tAb0 = Date.now();
      const rAb = await cloudMod.cloudHttpRequest({ url: mockCloud.baseUrl + '/t/abort', timeoutMs: 5000 });
      const abMs = Date.now() - tAb0;
      eq(rAb.status, 0, '断流 status=0');
      ok(abMs < 1500, 'r.on(close) 断流快失败（实际 ' + abMs + 'ms）');
      ok(/response aborted|hang up|reset|aborted/i.test(String(rAb.error)), '断流错误明确: ' + rAb.error);

      const c = cloudMod.createCloudCollector({ dataDir: dir });

      // 2) 短 Token(3 字符) 解析后 j.error 二次脱敏
      c.saveConfig({ enabled: true, endpoint: mockCloud.baseUrl, token: shortTok });
      const rShort = await c.testConnection();
      eq(rShort.ok, false, '短 Token 业务失败返回 ok:false');
      ok(!String(rShort.error).includes(shortTok), '短 Token 在 j.error 中也被脱敏');
      ok(String(rShort.error).includes('[REDACTED]'), '短 Token 替换为 [REDACTED]');

      // 3) 401 鉴权失败 + 脱敏
      const wrongTok = 'wrong_secret_tok_777777';
      c.saveConfig({ enabled: true, endpoint: mockCloud.baseUrl, token: wrongTok });
      const r401 = await c.testConnection();
      eq(r401.ok, false, '错误 Token 返回 ok:false');
      ok(!String(r401.error).includes(wrongTok), '401 错误不含明文 Token');
      eq(c.getConfig().lastTestOk, false, '记录 lastTestOk=false');

      // 4) 正确 Token -> health + 400 脱敏 + jobId 路径穿越拦截 + submit/poll/stop
      c.saveConfig({ enabled: true, endpoint: mockCloud.baseUrl, token: validTok });
      const rOk = await c.testConnection();
      eq(rOk.ok, true, '正确 Token health 成功');
      eq(rOk.sites, ['uk', 'de', 'fr', 'it', 'es', 'au'], '返回 6 国站点');
      eq(rOk.memory.freeMB, 2400, '返回云机可用内存');

      const rLeak = await c.submitJob({ urls: ['https://www.amazon.co.uk/leak-test'], site: 'uk' });
      eq(rLeak.ok, false, '400 返回 ok:false');
      ok(!String(rLeak.error).includes(validTok), 'submitJob 错误绝不含明文 Token');
      ok(String(rLeak.error).includes('[REDACTED]'), 'submitJob 回显 Token 替换为 [REDACTED]');

      for (const badId of ['..', '.', 'a..b', 'x/y']) {
        const bp = await c.pollJob(badId, 0, 10);
        eq(bp.ok, false, 'pollJob 拦截非法 jobId=' + badId);
        eq(bp.statusCode, 400, 'pollJob 非法 jobId 返回 400');
        const bs = await c.stopJob(badId);
        eq(bs.ok, false, 'stopJob 拦截非法 jobId=' + badId);
        eq(bs.statusCode, 400, 'stopJob 非法 jobId 返回 400');
      }
      eq(remoteBadIdHits, 0, '非法 jobId 绝不发往远端');

      const sub = await c.submitJob({
        urls: ['https://www.amazon.co.uk/s?me=ATESTSELLER1'],
        site: 'uk', maxPages: 2, enrichSites: ['uk', 'de', 'fr', 'it', 'es', 'au'],
      });
      eq(sub.ok, true, 'submitJob 成功');
      eq(sub.jobId, 'cjob_unit_01', '返回 jobId');
      eq(lastSubmitBody.enrichSites, ['uk', 'de', 'fr', 'it', 'es', 'au'], '透传 6 国 enrichSites');

      const p1 = await c.pollJob('cjob_unit_01', 0, 100);
      eq(p1.ok, true, '第 1 批拉取成功');
      eq(p1.items.length, 2, '第 1 批 2 条');
      eq(p1.nextCursor, 2, '第 1 批 nextCursor=2');
      eq(p1.hasMore, true, '第 1 批 hasMore=true');

      const p2 = await c.pollJob('cjob_unit_01', p1.nextCursor, 100);
      eq(p2.ok, true, '第 2 批拉取成功');
      eq(p2.items.length, 1, '第 2 批 1 条');
      eq(p2.nextCursor, 3, '第 2 批 nextCursor=3');
      eq(p2.hasMore, false, '第 2 批 hasMore=false');
      eq(p2.status, 'done', '第 2 批 status=done');

      const stp = await c.stopJob('cjob_unit_01');
      eq(stp.ok, true, 'stopJob 成功');
      eq(stopCalled, true, '远端收到 /stop 请求');
    } finally {
      mockCloud.server.close();
      cloudMod.destroyAgent();
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
    }
  });

  /* ---------- 解析器 3 项修复（2026-12-18）：自营 AMZ / UK 漏价防护 / DE 变体父 ASIN 排名兜底 ---------- */
  t('detail-parser: 亚马逊自营统一输出 fulfill=AMZ（文案 & 各国自营 MerchantID），第三方仍 FBA/FBM', () => {
    const dp = require(path.join(ROOT, 'erp', 'amazon-detail-parser.js'));
    const mk = (soldBy, shipsFrom, mid) =>
      '<span offer-display-feature-name="desktop-merchant-info"><span class="offer-display-feature-text-message">' + soldBy + '</span></span>' +
      '<span offer-display-feature-name="desktop-fulfiller-info"><span class="offer-display-feature-text-message">' + shipsFrom + '</span></span>' +
      '<input id="merchantID" value="' + mid + '">';
    const r1 = dp.extractFulfillAndSeller(mk('Amazon', 'Amazon', 'A3P5ROKL5A1OLE'), 'uk');
    eq(r1.amazonSell, true, 'UK soldBy=Amazon → amazonSell');
    eq(r1.fulfill, 'AMZ', 'UK 自营 → fulfill=AMZ');
    const r2 = dp.extractFulfillAndSeller(mk('Some Seller Name', 'Amazon', 'A3JWKAKR8XB7XF'), 'de');
    eq(r2.amazonSell, true, 'DE 自营 MerchantID 命中 → amazonSell');
    eq(r2.fulfill, 'AMZ', 'DE 自营 MerchantID → fulfill=AMZ');
    eq(r2.mainSeller, 'Amazon', 'DE 自营 MerchantID → mainSeller=Amazon');
    const r3 = dp.extractFulfillAndSeller(mk('Some Seller', 'Amazon', 'A1B2C3D4E5F6G7'), 'uk');
    eq(r3.amazonSell, false, '第三方 FBA 非自营');
    eq(r3.fulfill, 'FBA', '第三方 + Amazon 配送 → FBA');
    const r4 = dp.extractFulfillAndSeller(mk('Some Seller', 'Some Seller', 'A1B2C3D4E5F6G7'), 'uk');
    eq(r4.fulfill, 'FBM', '第三方自发货 → FBM');
    // 审查 P2-8：Amazon.co.uk 形态、merchant-info 文案兜底、以及「Amazon xxx Store」第三方不得误判
    const r5 = dp.extractFulfillAndSeller(mk('Amazon.co.uk', 'Amazon', 'A3P5ROKL5A1OLE'), 'uk');
    eq(r5.amazonSell, true, 'soldBy=Amazon.co.uk → amazonSell');
    eq(r5.fulfill, 'AMZ', 'soldBy=Amazon.co.uk → AMZ');
    const r6 = dp.extractFulfillAndSeller(mk('Amazon EU S.a.r.L.', 'Amazon EU S.a.r.L.', ''), 'de');
    eq(r6.amazonSell, true, 'soldBy=Amazon EU S.a.r.L. → amazonSell');
    eq(r6.fulfill, 'AMZ', 'Amazon EU S.a.r.L. → AMZ');
    const r7 = dp.extractFulfillAndSeller(mk('Amazon Bargains Store', 'Amazon Bargains Store', 'A1B2C3D4E5F6G7'), 'uk');
    eq(r7.amazonSell, false, '第三方店名以 Amazon 开头不得误判为自营');
    eq(r7.fulfill, 'FBM', '第三方店（Amazon Bargains Store）→ FBM');
    eq(r7.mainSeller, 'Amazon Bargains Store', '第三方店名保持原样');
    // merchant-info 文案兜底（无 odf 结构）
    const hMi = '<div id="merchant-info">Dispatched from and sold by Amazon.</div>';
    const r8 = dp.extractFulfillAndSeller(hMi, 'uk');
    eq(r8.amazonSell, true, 'merchant-info 文案自营 → amazonSell');
    eq(r8.fulfill, 'AMZ', 'merchant-info 文案自营 → AMZ');
    eq(dp.isAmazonSelfName('Amazon US'), true, 'isAmazonSelfName(Amazon US)');
    eq(dp.isAmazonSelfName('Amazon.de'), true, 'isAmazonSelfName(Amazon.de)');
    eq(dp.isAmazonSelfName('Amazon Bargains Store'), false, 'isAmazonSelfName 拒绝第三方店名');
  });

  t('detail-parser: extractParentAsin 只在父 ASIN 与自身不同时返回（变体子页识别）', () => {
    const dp = require(path.join(ROOT, 'erp', 'amazon-detail-parser.js'));
    eq(dp.extractParentAsin('<script>var x={"parentAsin":"B0CFLFX2DB"};</script>', 'B0CFLFX2DB'), null, '父=自身 → null');
    eq(dp.extractParentAsin('<script>var x={"parentAsin":"B0CJJBBZKQ"};</script>', 'B0CFLFX2DB'), 'B0CJJBBZKQ', '父≠自身 → 返回父 ASIN');
    eq(dp.extractParentAsin('<div data-parent-asin="B0CJJBBZKQ"></div>', 'B0CFLFX2DB'), 'B0CJJBBZKQ', 'data-parent-asin 兜底');
    eq(dp.extractParentAsin('no parent here', 'B0CFLFX2DB'), null, '无父 ASIN → null');
  });

  t('detail-parser: 含父 ASIN 与 BSR 的 HTML 解析（英国/德国 fixture 排名可解）', () => {
    const dp = require(path.join(ROOT, 'erp', 'amazon-detail-parser.js'));
    const pad = '<!--' + 'x'.repeat(1200) + '-->';
    const ukHtml = pad +
      '<span id="productTitle">Widget</span><img id="landingImage" src="https://x/y.jpg">' +
      '<span class="a-price"><span class="a-offscreen">£19.99</span></span>' +
      '<div id="productDetails_feature_div"><table id="productDetails_detailBullets_sections1"><tr><th>Best Sellers Rank</th><td>' +
      '<span>#12,345 in Home &amp; Kitchen (<a href="#">See Top 100</a>)</span><br><span>#678 in Towels</span></td></tr></table></div>' +
      '<script>var x={"parentAsin":"B0CJJBBZKQ"};</script>';
    const r = dp.parseDetailHtml(ukHtml, 'B0CFLFX2DB', 'uk');
    eq(r.rankParent, 12345, '英国 BSR 大排名');
    eq(r.rankChild, 678, '英国 BSR 小排名');
    eq(r.parentAsin, 'B0CJJBBZKQ', '解析出 parentAsin');
    eq(r.parentAsin === 'B0CFLFX2DB', false, 'parentAsin 不等于自身');
    const deHtml = pad +
      '<span id="productTitle">Widget DE</span><img id="landingImage" src="https://x/y.jpg">' +
      '<div id="detailBullets_feature_div"><ul><li><span>Amazon Bestseller-Rang:</span> Nr. 3.230 in Küche &amp; Haushalt ' +
      '(Siehe Top 100 in Küche &amp; Haushalt) Nr. 56 in Handtücher</li></ul></div>';
    const rde = dp.parseDetailHtml(deHtml, 'B0AAAAAAAA', 'de');
    eq(rde.rankParent, 3230, '德国 BSR 大排名');
    eq(rde.rankChild, 56, '德国 BSR 小排名');
    // 审查 P2-8：新增锚点 'Bestsellers Rank' / 'Bestseller-Rang' 也需要 fixture 覆盖
    const enNew = pad +
      '<span id="productTitle">Widget EN2</span><img id="landingImage" src="https://x/y.jpg">' +
      '<div id="detailBullets_feature_div"><ul><li>Bestsellers Rank: 4,567 in Kitchen &amp; Dining (See Top 100) 89 in Mugs</li></ul></div>';
    eq(dp.extractBsr(enNew).length > 0, true, '新锚点 Bestsellers Rank 可命中');
    eq(dp.extractBsr(enNew)[0].rank, 4567, 'Bestsellers Rank 大排名');
    const deNew = pad +
      '<span id="productTitle">Widget DE2</span><img id="landingImage" src="https://x/y.jpg">' +
      '<div id="detailBullets_feature_div"><ul><li>Bestseller-Rang: Nr. 2.100 in Küche &amp; Haushalt Nr. 34 in Tassen</li></ul></div>';
    eq(dp.extractBsr(deNew).length > 0, true, '新锚点 Bestseller-Rang（无 Amazon 前缀）可命中');
    eq(dp.extractBsr(deNew)[0].rank, 2100, 'Bestseller-Rang 大排名');
  });

  await ta('detail-http: 变体子页无 BSR → 父 ASIN 排名兜底（只回填排名/类目，带防递归保护）', async () => {
    const pad = '<!--' + 'x'.repeat(1200) + '-->';
    const mkPage = (title, extra, o) => {
      const oo = o || {};
      const price = oo.price || '£19.99';
      const seller = oo.seller || 'Some Seller';
      const shipper = oo.shipper || 'Some Seller';
      return pad +
        '<span id="productTitle">' + title + '</span><img id="landingImage" src="https://x/y.jpg">' +
        '<div id="corePrice_feature_div"><span class="a-price"><span class="a-offscreen">' + price + '</span></span></div>' +
        '<input id="merchantID" value="A1B2C3D4E5F6G7">' +
        '<span offer-display-feature-name="desktop-merchant-info"><span class="offer-display-feature-text-message">' + seller + '</span></span>' +
        '<span offer-display-feature-name="desktop-fulfiller-info"><span class="offer-display-feature-text-message">' + shipper + '</span></span>' +
        (extra || '');
    };
    const bsrTbl = '<div id="productDetails_feature_div"><table><tr><th>Best Sellers Rank</th><td>' +
      '<span>#12,345 in Home &amp; Kitchen (See Top 100)</span><br><span>#678 in Towels</span></td></tr></table></div>';
    const childHtml = mkPage('Child Variant', '<script>var x={"parentAsin":"B0PARENT01"};</script>');
    /* 父页刻意用不同价格/卖家（£88.88 + Amazon 自营）—— 兜底后子体价格/配送/卖家必须仍是子页自己的 */
    const parentHtml = mkPage('Parent Product', bsrTbl + '<script>var x={"parentAsin":"B0PARENT01"};</script>', { price: '£88.88', seller: 'Amazon', shipper: 'Amazon' });
    const calledPaths = [];
    const fakeFetcher = async (site, p) => {
      calledPaths.push(p);
      if (p.indexOf('B0CHILD001') >= 0) return { status: 200, html: childHtml, url: 'https://www.amazon.co.uk/dp/B0CHILD001' };
      if (p.indexOf('B0PARENT01') >= 0) return { status: 200, html: parentHtml, url: 'https://www.amazon.co.uk/dp/B0PARENT01' };
      return { status: 404, html: '' };
    };
    const out = await srv.fetchAndParseDetailHttp('B0CHILD001', 'uk', { fresh: true, fetcher: fakeFetcher });
    ok(out && out.rankParent === 12345, '父 ASIN 大排名回填（期望 12345，实际 ' + (out && out.rankParent) + '）');
    eq(out.rankChild, 678, '父 ASIN 小排名回填');
    eq(out.rankFromParent, true, 'rankFromParent=true 标记');
    eq(out.price, 19.99, '子体自身价格不变');
    eq(out.fulfill, 'FBM', '子体自身配送不变');
    eq(out.amazonSell, false, '子体自身非自营（不被父页 Amazon 影响）');
    eq(out.sellerId, 'A1B2C3D4E5F6G7', '子体自身卖家不变');
    eq(calledPaths.length, 2, '只抓子页 + 父页（各 1 次，防递归）');
    // 审查 P2-6：同父体并发 inflight 去重（两个变体同时缺 BSR → 父页只抓 1 次）
    const calledC = [];
    const fake3 = async (site, p) => {
      calledC.push(p);
      if (p.indexOf('B0CHILD003') >= 0) return { status: 200, html: mkPage('Child 3', '<script>var x={"parentAsin":"B0PARENT03"};</script>'), url: '' };
      if (p.indexOf('B0CHILD004') >= 0) return { status: 200, html: mkPage('Child 4', '<script>var x={"parentAsin":"B0PARENT03"};</script>'), url: '' };
      if (p.indexOf('B0PARENT03') >= 0) { await new Promise((r) => setTimeout(r, 50)); return { status: 200, html: mkPage('Parent 3', bsrTbl + '<script>var x={"parentAsin":"B0PARENT03"};</script>'), url: '' }; }
      return { status: 404, html: '' };
    };
    const [c3, c4] = await Promise.all([
      srv.fetchAndParseDetailHttp('B0CHILD003', 'uk', { fresh: true, fetcher: fake3 }),
      srv.fetchAndParseDetailHttp('B0CHILD004', 'uk', { fresh: true, fetcher: fake3 }),
    ]);
    ok(c3 && c3.rankParent === 12345 && c4 && c4.rankParent === 12345, '两变体都拿到父排名');
    eq(calledC.filter((p) => p.indexOf('B0PARENT03') >= 0).length, 1, '父页只抓 1 次（inflight 去重）');
    // 父页也缺 BSR 且 parentAsin 指回自身 → 不得无限递归
    const parentNoBsr = mkPage('Parent No BSR', '<script>var x={"parentAsin":"B0PARENT01"};</script>');
    const called2 = [];
    const fake2 = async (site, p) => {
      called2.push(p);
      if (p.indexOf('B0CHILD002') >= 0) return { status: 200, html: mkPage('Child 2', '<script>var x={"parentAsin":"B0PARENT02"};</script>'), url: '' };
      if (p.indexOf('B0PARENT02') >= 0) return { status: 200, html: parentNoBsr, url: '' };
      return { status: 404, html: '' };
    };
    const out2 = await srv.fetchAndParseDetailHttp('B0CHILD002', 'uk', { fresh: true, fetcher: fake2 });
    ok(out2 && out2.rankParent === null, '父页也无 BSR → 排名保持 null（不伪造）');
    ok(called2.length <= 2, '不得超过 2 次抓取（防递归，实际 ' + called2.length + '）');
  });

  console.log('\nSUMMARY: PASS=' + pass + ' FAIL=' + fail);
  process.exit(fail ? 1 : 0);
})();
