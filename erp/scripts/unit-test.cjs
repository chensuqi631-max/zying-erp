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
  } finally {
    if (srv && srv.closeProductsDb) srv.closeProductsDb();
    if (prevData === undefined) delete process.env.ZYING_DATA; else process.env.ZYING_DATA = prevData;
    try { fs.rmSync(srvDir, { recursive: true, force: true }); } catch (e) {}
  }

  console.log('\nSUMMARY: PASS=' + pass + ' FAIL=' + fail);
  process.exit(fail ? 1 : 0);
})();
