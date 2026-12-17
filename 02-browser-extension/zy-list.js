// 搞薯条 · 列表页卡片信息（Amazon 搜索/品牌/类目列表页）
// ★ 2026-11-14: 在每张商品卡片下面加一行「BG 状态 + 品牌/价格/BSR/上架天数/月销」
//   数据来自我们自己的 ERP（直连智赢库），不经过智赢插件。
//   与详情页面板互不干扰：详情页由 zy-panel.js 负责，这里只在列表页工作。
(function () {
  'use strict';
  if (window.__ZYL_INJECTED__) return;
  window.__ZYL_INJECTED__ = true;

  var SITES = {
    'amazon.com': 'us', 'amazon.de': 'de', 'amazon.co.uk': 'uk', 'amazon.fr': 'fr',
    'amazon.it': 'it', 'amazon.es': 'es', 'amazon.co.jp': 'jp', 'amazon.ca': 'ca',
    'amazon.in': 'in', 'amazon.com.au': 'au', 'amazon.nl': 'nl', 'amazon.se': 'se',
    'amazon.pl': 'pl', 'amazon.com.mx': 'mx', 'amazon.com.br': 'br', 'amazon.sg': 'sg',
    'amazon.ae': 'ae', 'amazon.sa': 'sa',
  };
  var BG = {
    OK: { t: '可售', c: '#237804', bg: '#f6ffed', b: '#b7eb8f' },
    APPROVAL_REQUIRED: { t: '需批准', c: '#d46b08', bg: '#fffbe6', b: '#ffd591' },
    NOT_ELIGIBLE: { t: '不可售', c: '#cf1322', bg: '#fff1f0', b: '#ffa39e' },
    ASIN_NOT_FOUND: { t: '无此ASIN', c: '#595959', bg: '#f5f5f5', b: '#d9d9d9' },
    ERROR: { t: '失败', c: '#cf1322', bg: '#fff1f0', b: '#ffa39e' },
  };

  /* ★ 2026-11-14 卡片底色：AMZ 蓝 / FBA 红 / FBM 绿（可在扩展设置页自定义） */
  var DEF_COLORS = { amz: '#1677ff', fba: '#cf1322', fbm: '#237804', other: '#8c8c8c' };
  var COLORS = Object.assign({}, DEF_COLORS);
  function loadColors() {
    try {
      chrome.storage.local.get(['settings'], function (o) {
        var c = o && o.settings && o.settings.zylColors;
        COLORS = Object.assign({}, DEF_COLORS, (c && typeof c === 'object') ? c : {});
        recolorAll();
      });
    } catch (e) {}
  }
  function hexToRgba(hex, a) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var v = parseInt(h, 16);
    if (isNaN(v)) return 'rgba(140,140,140,' + a + ')';
    return 'rgba(' + ((v >> 16) & 255) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')';
  }
  /** 判断配送类型 → 颜色 */
  function typeOf(info) {
    if (!info) return { key: 'other', label: '', color: COLORS.other };
    if (info.shipByAmazon === true) return { key: 'amz', label: 'AMZ', color: COLORS.amz };
    if (info.isFba === true) return { key: 'fba', label: 'FBA', color: COLORS.fba };
    if (info.isFba === false) return { key: 'fbm', label: 'FBM', color: COLORS.fbm };
    return { key: 'other', label: '', color: COLORS.other };
  }
  function paintBlock(el, info) {
    if (!el) return;
    var t = typeOf(info);
    el.style.background = hexToRgba(t.color, 0.10);
    el.style.borderColor = hexToRgba(t.color, 0.45);
    el.style.borderLeft = '3px solid ' + t.color;
    el.setAttribute('data-zyl-type', t.key);
  }
  function recolorAll() {
    var nodes = document.querySelectorAll('.zyl-b[data-zyl="1"]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var asin = el.getAttribute('data-asin');
      var info = asin ? cacheGet(asin) : null;
      if (info) paintBlock(el, info);
    }
  }

  function siteOf() {
    var h = location.hostname.replace(/^www\./, '');
    return SITES[h] || 'de';
  }
  function isListPage() { return /\/s(\?|\/|$)|\?k=|\/stores\/|\/b\?|\/gp\/bestsellers|\/gp\/new-releases|\/gp\/movers-and-shakers|\/stylesnap/i.test(location.pathname + location.search); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function send(type, payload, cb) {
    try {
      chrome.runtime.sendMessage(Object.assign({ type: type }, payload || {}), function (res) {
        if (chrome.runtime.lastError) { if (cb) cb({ ok: false, error: chrome.runtime.lastError.message }); return; }
        if (cb) cb(res);
      });
    } catch (e) { if (cb) cb({ ok: false, error: String(e && e.message || e) }); }
  }

  /* ---------- 样式（注入一次） ---------- */
  var CSS = '' +
    '.zyl-b{margin:6px 0 2px;padding:6px 7px;border:1px solid #e3e3e3;border-radius:8px;background:#fafafa;' +
    'width:100%;max-width:100%;box-sizing:border-box;overflow:hidden;' +
    'font:11px/1.45 -apple-system,"Segoe UI",system-ui,"PingFang SC","Microsoft YaHei",sans-serif;color:#333;display:block}' +
    '.zyl-top{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center}' +
    '.zyl-btns{display:grid;grid-template-columns:repeat(auto-fit,minmax(76px,1fr));gap:4px;margin-top:5px}' +
    '.zyl-btn{display:inline-flex;align-items:center;justify-content:center;padding:2px 5px;border-radius:4px;border:1px solid #d0d7de;background:#fff;color:#1677ff;font-size:10.5px;text-decoration:none;cursor:pointer;white-space:nowrap;line-height:16px}' +
    '.zyl-btn:hover{background:#e6f4ff;border-color:#91caff}' +
    '.zyl-cp{cursor:pointer;border:none;background:transparent;color:#888;font-size:11px;padding:0 2px}' +
    '.zyl-cp:hover{color:#1677ff}' +
    '.zyl-bsr{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}' +
    '.zyl-bsr-tag{background:#e6f4ff;color:#1677ff;border-radius:3px;padding:0 4px;font-weight:700;font-size:10px;line-height:15px}' +
    '.zyl-mx-wrap{margin-top:5px;padding-top:5px;border-top:1px dashed rgba(0,0,0,.08)}' +
    '.zyl-mx-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;font-size:10px;color:#666}' +
    '.zyl-mx-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:5px}' +
    '.zyl-mx-tbl{width:100%;border-collapse:collapse;font-size:10px;font-variant-numeric:tabular-nums;background:rgba(255,255,255,.78)}' +
    '.zyl-mx-tbl th{font-weight:600;color:#888;text-align:left;padding:2px 4px;border-bottom:1px solid rgba(0,0,0,.07);font-size:9.5px;background:rgba(0,0,0,.02);white-space:nowrap}' +
    '.zyl-mx-tbl td{padding:2px 4px;border-bottom:1px solid rgba(0,0,0,.04);white-space:nowrap}' +
    '.zyl-mx-tbl tr:last-child td{border-bottom:none}' +
    '.zyl-mx-cur{background:rgba(22,119,255,.07);font-weight:600}' +
    '.zyl-mx-st{display:inline-block;padding:0 3px;border-radius:3px;font-size:9.5px;font-weight:700;line-height:14px}' +
    '.zyl-b .bg{font-weight:700;padding:0 6px;border-radius:5px;border:1px solid #ddd;line-height:17px;white-space:nowrap}' +
    '.zyl-b .kv{color:#555;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.zyl-b .kv b{color:#111;font-weight:600}' +
    '.zyl-b .lbl{color:#999;font-size:10.5px;margin-right:2px}' +
    '.zyl-b .ld{color:#999}' +
    '.zyl-b .er{color:#c41d7f}' +
    '.zyl-b .tag{font-size:10px;font-weight:700;color:#fff;background:#2f6fd0;border-radius:4px;padding:0 5px;line-height:16px;letter-spacing:.3px}' +
    '.zyl-b .dt{font-weight:700;font-size:10.5px;padding:0 5px;border-radius:4px;line-height:16px;color:#fff}';
  function injectCss() {
    if (document.getElementById('__zyl_style__')) return;
    var st = document.createElement('style');
    st.id = '__zyl_style__';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- 缓存 ---------- */
  var TTL = 10 * 60 * 1000;
  function cacheKey(a) { return 'zyl3_' + siteOf() + '_' + a; }
  function hasAnyBg(v) {
    if (!v) return false;
    if (v.bg && v.bg.status && v.bg.status !== 'ERROR') return true;
    var bs = v.bgSites || {};
    for (var k in bs) { if (bs[k] && bs[k].status && bs[k].status !== 'ERROR') return true; }
    var mx = v.siteMatrix || {};
    for (var s in mx) { if (mx[s] && mx[s].bg && mx[s].bg !== 'ERROR') return true; }
    return false;
  }
  /* ★ 2026-12-12 面板基础数据全部实时获取，不再读写 sessionStorage 本地缓存 */
  function cacheGet() { return null; }
  function cacheSet() {}

  function cardDomMeta(node) {
    var title = '', img = '';
    try {
      var tEl = node.querySelector('h2 span, h2 a span, .a-text-normal, [class*="title" i], [class*="brand" i]');
      if (tEl) title = (tEl.textContent || '').replace(/\s+/g, ' ').trim();
      var imgEl = node.querySelector('img.s-image, img[src*="media-amazon.com/images/I/"], img[src*="ssl-images-amazon.com/images/I/"], img');
      if (imgEl) img = imgEl.getAttribute('src') || '';
    } catch (e) {}
    return { title: title, img: img };
  }

  /* ★ 2026-11-29 列表页 DOM 0ms 直读：当前站 售价 / Prime(FBA) / 品牌，先渲染，后台再补齐 */
  var CUR_BY_SITE = { uk: 'GBP', de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', au: 'AUD', us: 'USD' };
  function parseDomPrice(txt) {
    var s = String(txt || '').replace(/[^\d.,]/g, '');
    if (!s) return null;
    var lastC = s.lastIndexOf(','), lastD = s.lastIndexOf('.');
    if (lastC > lastD) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
    var n = parseFloat(s);
    return isFinite(n) && n > 0 ? n : null;
  }
  function domInfo(node, asin) {
    var st = siteOf();
    var info = { asin: asin, _fromDom: true, siteMatrix: {} };
    try {
      var pEl = node.querySelector('.a-price:not(.a-text-price) .a-offscreen') || node.querySelector('.a-price .a-offscreen');
      var price = pEl ? parseDomPrice(pEl.textContent) : null;
      var prime = !!node.querySelector('i.a-icon-prime, .a-icon-prime, [aria-label*="Prime" i], .s-prime');
      var bEl = node.querySelector('[data-cy="title-recipe"] h2.a-size-mini span, .s-title-instructions-style h2 span, h5 .a-size-base-plus');
      var brand = bEl ? String(bEl.textContent || '').replace(/^\s*(by|von|de|di|par)\s+/i, '').trim() : '';
      if (brand && brand.length <= 40) info.brand = brand;
      if (price != null) { info.price = price; info.currency = CUR_BY_SITE[st] || null; }
      if (prime) info.isFba = true;
      info.siteMatrix[st] = {
        site: st, abbr: st === 'uk' ? 'GB' : st.toUpperCase(), label: st.toUpperCase(),
        exists: true, price: price, currency: price != null ? (CUR_BY_SITE[st] || null) : null,
        fulfill: prime ? 'FBA' : null, rankParent: null, _dom: true,
      };
    } catch (e) {}
    return info;
  }
  /* 后端结果与 DOM 结果合并：后端有值优先，后端缺失时保留 DOM 值 */
  function mergeDomInfo(info, dom) {
    if (!dom) return info;
    if (!info) return dom;
    if (!info.brand && dom.brand) info.brand = dom.brand;
    if (info.price == null && dom.price != null) { info.price = dom.price; info.currency = info.currency || dom.currency; }
    if (info.isFba == null && dom.isFba != null) info.isFba = dom.isFba;
    var st = siteOf();
    var d = dom.siteMatrix && dom.siteMatrix[st];
    if (d) {
      info.siteMatrix = info.siteMatrix || {};
      var r = info.siteMatrix[st] || { site: st, abbr: d.abbr, label: d.label, exists: true };
      if (r.price == null && d.price != null) { r.price = d.price; r.currency = r.currency || d.currency; }
      if (!r.fulfill && !r.amazonSell && d.fulfill) r.fulfill = d.fulfill;
      info.siteMatrix[st] = r;
    }
    return info;
  }

  function buildSearchUrls(asin, meta) {
    var kw = String((meta && meta.title) || asin || '').replace(/[^\w\u4e00-\u9fa5\s-]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 6).join(' ');
    var img = (meta && meta.img) ? meta.img : '';
    var host = location.origin || ('https://www.amazon.' + (siteOf() === 'uk' ? 'co.uk' : siteOf()));
    return {
      taobao: img
        ? ('https://s.taobao.com/search?tab=imageSearch&imgUrl=' + encodeURIComponent(img) + '&q=' + encodeURIComponent(kw))
        : ('https://s.taobao.com/search?q=' + encodeURIComponent(kw)),
      amazon: img
        ? ('https://www.amazon.com/stylesnap?q=' + encodeURIComponent(img))
        : (host + '/s?k=' + encodeURIComponent(kw)),
      alibaba: img
        ? ('https://s.1688.com/youyuan/index.htm?tab=imageSearch&imageAddress=' + encodeURIComponent(img))
        : ('https://www.alibaba.com/trade/search?SearchText=' + encodeURIComponent(kw)),
      pdd: 'https://mobile.yangkeduo.com/search_result.html?search_key=' + encodeURIComponent(kw),
      keyword: host + '/s?k=' + encodeURIComponent(kw),
    };
  }

  /* ---------- 渲染卡片增强区（不含尺寸/重量/登录/近30天销量/卖点/概要） ---------- */
  function renderBlock(el, info) {
    if (!el || !info) return;
    var asin = info.asin || el.getAttribute('data-asin') || '';
    var meta = { title: el.getAttribute('data-title') || '', img: el.getAttribute('data-img') || '' };
    var urls = buildSearchUrls(asin, meta);
    var brandUrl = info.brand ? ((location.origin || ('https://www.amazon.' + (siteOf() === 'uk' ? 'co.uk' : siteOf()))) + '/s?k=' + encodeURIComponent(info.brand)) : '';
    var mainCat = info.bsrMainCat || (Array.isArray(info.bsrList) && info.bsrList[0] && info.bsrList[0].cat) || info.bsrCat || '';

    /* 顶部紧凑信息条：只保留表格里没有的数据（品牌链接 / 大类目名 / 跟卖 / 上架天数 / 备案） */
    var topParts = [];
    topParts.push('<span class="kv"><span class="lbl">品牌</span>' +
      (info.brand ? ('<a href="' + esc(brandUrl) + '" target="_blank" rel="noopener" style="color:#1677ff;font-weight:600;text-decoration:none" title="打开品牌搜索页">' + esc(info.brand) + '</a>') : '<b>-</b>') +
      (info.brand ? '<button type="button" class="zyl-cp" data-copy="' + esc(info.brand) + '" title="复制品牌">📋</button>' : '') + '</span>');
    if (mainCat) topParts.push('<span class="kv"><span class="lbl">类目</span><b>' + esc(mainCat) + '</b></span>');
    topParts.push('<span class="kv"><span class="lbl">跟卖</span><b>' + (info.offers != null && info.offers > 0 ? esc(info.offers + ' 家') : '-') + '</b></span>');
    if (info.firstDays != null) topParts.push('<span class="kv"><span class="lbl">上架</span><b>' + info.firstDays + '</b> 天</span>');
    if (info.brandHasRecord) topParts.push('<span class="kv" style="color:#237804">品牌已备案</span>');
    if (info._batchErr) topParts.push('<span class="er" style="margin-left:auto" title="可点击下方「补全数据」重试">✗ ' + esc(info._batchErr) + '</span>');

    /* 找货按钮栏（自适应 4 列/2x2，兼容窄网格卡片） */
    var btnsHtml = '<div class="zyl-btns">' +
      '<a class="zyl-btn" data-img-search="taobao" target="_blank" rel="noopener" href="' + esc(urls.taobao) + '">找货-淘宝</a>' +
      '<a class="zyl-btn" data-img-search="amazon" target="_blank" rel="noopener" href="' + esc(urls.amazon) + '">找货-Amazon</a>' +
      '<a class="zyl-btn" data-img-search="alibaba" target="_blank" rel="noopener" href="' + esc(urls.alibaba) + '">找货-Alibaba</a>' +
      '<a class="zyl-btn" data-img-search="pdd" target="_blank" rel="noopener" href="' + esc(urls.pdd) + '">找货-拼多多</a>' +
    '</div>';

    /* 全站点国家矩阵表：ASIN | 国家 | BG | 配送 | 排名 | 售价 | 商标 | ifast上架 */
    var SITES_ORDER = ['uk', 'de', 'fr', 'it', 'es', 'au'];
    var SITE_DOMAINS = { uk: 'amazon.co.uk', de: 'amazon.de', fr: 'amazon.fr', it: 'amazon.it', es: 'amazon.es', au: 'amazon.com.au', us: 'amazon.com' };
    var curSite = siteOf();
    var mx = info.siteMatrix || {};
    var IF_MAP = { 0: '待上传', 10: '检查中', 20: '已上架', 30: '失败', 40: '暂停' };
    var mxRows = SITES_ORDER.map(function (st) {
      var row = mx[st] || { site: st, label: st.toUpperCase(), abbr: st === 'uk' ? 'GB' : st.toUpperCase() };
      var isCur = st === curSite;
      var abbr = row.abbr || (st === 'uk' ? 'GB' : st.toUpperCase());
      var bgSrc = row.bg ? { status: row.bg, title: row.bgTitle || '' } : ((info.bgSites && info.bgSites[abbr]) || (info.bg && String(info.bg.abbr || '').toUpperCase() === abbr ? info.bg : null));
      var bgStatusVal = bgSrc && bgSrc.status ? bgSrc.status : null;
      var hasAnyLive = !!(row.price != null || row.fulfill || row.amazonSell || row.rankParent != null || (bgStatusVal && bgStatusVal !== 'ASIN_NOT_FOUND' && bgStatusVal !== 'ERROR'));
      var missingAsin = !hasAnyLive && ((row.exists === false) || (bgStatusVal === 'ASIN_NOT_FOUND'));
      var asinCell = missingAsin
        ? '<span style="color:#999">无ASIN</span>'
        : ('<a href="' + esc('https://www.' + (SITE_DOMAINS[st] || ('amazon.' + st)) + '/dp/' + asin) + '" target="_blank" rel="noopener" style="color:#1677ff;text-decoration:none">' + esc(asin) + '</a>');

      var bgHtml = '<span style="color:#aaa">—</span>';
      if (bgStatusVal) {
        var bm = BG[bgStatusVal] || { t: bgStatusVal, c: '#666', bg: '#f5f5f5', b: '#ddd' };
        var bTtl = bgSrc.title || ((bgSrc.name ? bgSrc.name + ' ' : '') + (bgSrc.at || bgSrc.error || ''));
        bgHtml = '<span class="zyl-mx-st" style="color:' + bm.c + ';background:' + bm.bg + ';border:1px solid ' + bm.b + '" title="' + esc(bTtl) + '">● ' + esc(bm.t) + '</span>';
      }
      var fulTxt = row.amazonSell ? 'AMZ' : (row.fulfill || '—');
      var fulCol = fulTxt === 'AMZ' ? '#1677ff' : (fulTxt === 'FBA' ? '#cf1322' : (fulTxt === 'FBM' ? '#237804' : '#999'));
      var siteChecked = !!(row.noRank || row.price != null || row.fulfill || row.amazonSell || info._mxDone);
      var rkHtml = row.rankParent != null
        ? (esc('#' + Number(row.rankParent).toLocaleString('en-US')) + (row.rankFromParent ? '<span style="color:#888;font-size:9px;margin-left:1px" title="子变体无独立排名，已借用父体排名">(父)</span>' : ''))
        : ((!missingAsin && !row.unavailable && siteChecked) ? '<span style="color:#aaa">无排名</span>' : '—');
      var prTxt = row.price != null ? (esc(row.price) + ' ' + esc(row.currency || '')) : (row.unavailable ? '<span style="color:#999">无货</span>' : '—');

      var tmHtml = '<span style="color:#aaa">—</span>';
      if (row.tm && row.tm.text) {
        var tmCol = row.tm.status === 'registered' ? '#d46b08' : (row.tm.status === 'alive' ? '#cf1322' : '#237804');
        var tmBg = row.tm.status === 'registered' ? '#fffbe6' : (row.tm.status === 'alive' ? '#fff1f0' : '#f6ffed');
        var tmBd = row.tm.status === 'registered' ? '#ffd591' : (row.tm.status === 'alive' ? '#ffa39e' : '#b7eb8f');
        tmHtml = '<span class="zyl-mx-st" style="color:' + tmCol + ';background:' + tmBg + ';border:1px solid ' + tmBd + '" title="' + esc(row.tm.source || '') + '">' + esc(row.tm.text) + '</span>';
      }

      var ifo = row.ifast;
      var ifTxt = '未上架';
      var ifCol = '#999';
      if (ifo) {
        ifTxt = ifo.statusText || IF_MAP[ifo.itemStatus] || '已上架';
        if (ifo.storeName) ifTxt += '·' + ifo.storeName;
        ifCol = ifo.itemStatus === 20 ? '#237804' : (ifo.itemStatus === 30 ? '#cf1322' : '#d46b08');
      }
      return '<tr class="' + (isCur ? 'zyl-mx-cur' : '') + '">' +
        '<td>' + asinCell + '</td>' +
        '<td><b>' + esc(row.label || st.toUpperCase()) + '</b>' + (isCur ? '<span style="color:#1677ff;font-size:9px;margin-left:2px">●</span>' : '') + '</td>' +
        '<td>' + bgHtml + '</td>' +
        '<td style="color:' + fulCol + ';font-weight:600">' + esc(fulTxt) + '</td>' +
        '<td>' + rkHtml + '</td>' +
        '<td>' + prTxt + '</td>' +
        '<td>' + tmHtml + '</td>' +
        '<td style="color:' + ifCol + '">' + esc(ifTxt) + '</td>' +
      '</tr>';
    }).join('');
    var ALL6_BTN = ['uk', 'de', 'fr', 'it', 'es', 'au'];
    var _missSites = ALL6_BTN.filter(function (st) {
      var r = mx[st];
      if (!r) return true;
      if (r.exists === false || r.unavailable) return false;
      return r.price == null || (!r.fulfill && !r.amazonSell) || (r.rankParent == null && !r.noRank);
    });
    var _missBg = ['uk', 'de', 'fr', 'it', 'es'].some(function (st) {
      var r = mx[st];
      return !r || !r.bg || r.bg === 'ERROR';
    });
    var _btnLabel = info._mxLoading
      ? '补全中…'
      : ((_missSites.length || _missBg) ? '⟳ 补全数据' : '✓ 数据完整');
    var mxHtml = '<div class="zyl-mx-wrap">' +
      '<div class="zyl-mx-hd"><span>各国家站点实时数据</span>' +
      '<button type="button" class="zyl-btn" data-mx-refresh="' + esc(asin) + '" title="二次补全缺失/获取失败的站点数据与BG（已完整时点击可强制重拉）" style="padding:0 6px;line-height:15px;font-size:10px">' + _btnLabel + '</button></div>' +
      '<div class="zyl-mx-scroll"><table class="zyl-mx-tbl"><thead><tr><th>ASIN</th><th>国家</th><th>BG</th><th>配送</th><th>排名</th><th>售价</th><th>商标</th><th>ifast上架</th></tr></thead><tbody>' + mxRows + '</tbody></table></div>' +
    '</div>';

    el.innerHTML = '<div class="zyl-top"><span class="tag">搞薯条</span>' + topParts.join('') + '</div>' +
      btnsHtml + mxHtml;
    el.style.display = 'block';
    if (asin) el.setAttribute('data-asin', asin);
    paintBlock(el, info);

    el.querySelectorAll('.zyl-cp[data-copy]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var val = btn.getAttribute('data-copy') || '';
        try { navigator.clipboard.writeText(val); } catch (e) {}
        var old = btn.textContent;
        btn.textContent = '✓';
        setTimeout(function () { btn.textContent = old; }, 900);
      });
    });
    el.querySelectorAll('a[data-img-search]').forEach(function (lnk) {
      lnk.addEventListener('click', function (ev) {
        if (!meta.img) return;
        ev.preventDefault(); ev.stopPropagation();
        var plat = lnk.getAttribute('data-img-search');
        var oldTxt = lnk.textContent;
        lnk.textContent = '搜图中…';
        send('IMAGE_SEARCH', { platform: plat, imgUrl: meta.img, title: meta.title, host: location.hostname }, function () {
          setTimeout(function () { lnk.textContent = oldTxt; }, 900);
        });
      });
    });
    el.querySelectorAll('button[data-mx-refresh]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault(); ev.stopPropagation();
        var a = btn.getAttribute('data-mx-refresh');
        if (!a) return;
        var mxCur = info.siteMatrix || {};
        var ALL6 = ['uk', 'de', 'fr', 'it', 'es', 'au'];
        /* ★ 2026-11-29 仅补全获取失败或缺失的站点数据 + 缺失/失败的 BG */
        var failedSites = ALL6.filter(function (st) {
          var r = mxCur[st];
          if (!r) return true;
          if (r.exists === false || r.unavailable) return false;
          return r.price == null || (!r.fulfill && !r.amazonSell) || (r.rankParent == null && !r.noRank);
        });
        var needBg = ['uk', 'de', 'fr', 'it', 'es'].some(function (st) {
          var r = mxCur[st];
          return !r || !r.bg || r.bg === 'ERROR';
        });
        var reqSites = failedSites.length ? failedSites : ALL6;
        var reqBg = failedSites.length ? needBg : true;
        btn.disabled = true;
        btn.textContent = '补全中…';
        send('ZY_ASIN_SITES_FULL', { asin: a, sites: reqSites.join(','), brand: info.brand || '', fresh: true, nocache: true, withBg: reqBg }, function (res) {
          btn.disabled = false;
          if (!res || !res.ok) { btn.textContent = '⟳ 重试补全'; return; }
          info._batchErr = '';
          var mx0 = info.siteMatrix || {};
          var ss0 = res.siteStats || {};
          var bg0 = res.bgSites || {};
          var if0 = res.ifast || {};
          var tm0 = res.tm || {};
          info.bgSites = Object.assign({}, info.bgSites || {}, bg0);
          ALL6.forEach(function (st) {
            var abbr = st === 'uk' ? 'GB' : st.toUpperCase();
            var cur = mx0[st] || { site: st, abbr: abbr, label: st.toUpperCase() };
            var sv = ss0[st];
            if (sv && sv.error === '无数据') {
              cur.exists = false;
            } else if (sv && !sv.error) {
              cur.exists = true;
              cur.unavailable = !!sv.unavailable;
              if (sv.rankParent != null) { cur.rankParent = sv.rankParent; cur.rankFromParent = !!sv.rankFromParent; cur.noRank = false; }
              else if (sv.noRank) { cur.noRank = true; }
              if (sv.price != null) { cur.price = sv.price; cur.currency = sv.currency || cur.currency; cur.unavailable = false; }
              if (sv.amazonSell) cur.amazonSell = true;
              if (sv.fulfill || sv.amazonSell) { cur.fulfill = sv.amazonSell ? 'AMZ' : sv.fulfill; cur.unavailable = false; }
            }
            var bv = bg0[abbr];
            if (bv && bv.status && bv.status !== 'ERROR') {
              cur.bg = bv.status;
              cur.bgTitle = (bv.name ? bv.name + ' ' : '') + (bv.at || '');
            }
            if (if0[st]) cur.ifast = if0[st];
            if (tm0[st]) cur.tm = tm0[st];
            mx0[st] = cur;
          });
          info.siteMatrix = mx0;
          info._mxDone = true;
          cacheSet(a, info);
          renderBlock(el, info);
        });
      });
    });
  }

  /* ---------- 自动队列：打开网页自动补全各国家(6站)排名/售价/配送 + ifast上架 ---------- */
  var mxQueue = [];
  var mxQueued = {};
  var mxActive = 0;
  var MX_CONCURRENCY = 6;

  function needsFullMatrix(info) {
    if (!info || info._mxDone || info._mxLoading) return false;
    if ((info._mxTries || 0) >= 2) return false;
    var mx = info.siteMatrix || {};
    var missing = 0;
    ['uk', 'de', 'fr', 'it', 'es'].forEach(function (st) {
      var r = mx[st];
      if (!r || (r.exists !== false && !r.unavailable && r.rankParent == null && r.price == null && !r.fulfill)) missing++;
    });
    return missing > 0;
  }

  function hydrateOneAsin(asin, el, info, doneCb) {
    if (!asin || !el || !info) { if (doneCb) doneCb(); return; }
    info._mxLoading = true;
    info._mxTries = (info._mxTries || 0) + 1;
    var btn0 = el.querySelector('button[data-mx-refresh]');
    if (btn0) { btn0.disabled = true; btn0.textContent = '自动补全中…'; }
    send('ZY_ASIN_SITES_FULL', { asin: asin, sites: 'uk,de,fr,it,es,au', brand: info.brand || '' }, function (res) {
      info._mxLoading = false;
      if (res && res.ok) {
        var mx0 = info.siteMatrix || {};
        var ss0 = res.siteStats || {};
        var if0 = res.ifast || {};
        var tm0 = res.tm || {};
        var stillEmpty = 0;
        ['uk', 'de', 'fr', 'it', 'es', 'au'].forEach(function (st) {
          var cur = mx0[st] || { site: st, abbr: st === 'uk' ? 'GB' : st.toUpperCase(), label: st.toUpperCase() };
          var sv = ss0[st];
          if (sv && sv.error === '无数据') {
            cur.exists = false;
          } else if (sv && !sv.error) {
            cur.exists = true;
            cur.unavailable = !!sv.unavailable;
            if (sv.rankParent != null) { cur.rankParent = sv.rankParent; cur.rankFromParent = !!sv.rankFromParent; cur.noRank = false; }
            else if (sv.noRank) { cur.noRank = true; }
            if (sv.price != null) { cur.price = sv.price; cur.currency = sv.currency || cur.currency; cur.unavailable = false; }
            if (sv.amazonSell) cur.amazonSell = true;
            if (sv.fulfill || sv.amazonSell) { cur.fulfill = sv.amazonSell ? 'AMZ' : sv.fulfill; cur.unavailable = false; }
            if (!cur.unavailable && cur.price == null && cur.rankParent == null && !cur.fulfill) stillEmpty++;
          } else {
            stillEmpty++;
          }
          if (if0[st]) cur.ifast = if0[st];
          if (tm0[st]) cur.tm = tm0[st];
          mx0[st] = cur;
        });
        info.siteMatrix = mx0;
        /* ★ 仅当所有非“无数据”站点均拿到有效字段或已尝试 >= 2 次时才锁定 _mxDone */
        info._mxDone = (stillEmpty === 0) || (info._mxTries >= 2);
        cacheSet(asin, info);
      }
      renderBlock(el, info);
      if (doneCb) doneCb();
    });
  }

  function pumpMxQueue() {
    while (mxActive < MX_CONCURRENCY && mxQueue.length) {
      var job = mxQueue.shift();
      mxActive++;
      (function (j) {
        hydrateOneAsin(j.asin, j.el, j.info, function () {
          mxActive--;
          setTimeout(pumpMxQueue, 180);
        });
      })(job);
    }
  }

  function scheduleMatrixHydrate(asin, el, info) {
    if (!asin || !el || !info || mxQueued[asin] || !needsFullMatrix(info)) return;
    mxQueued[asin] = true;
    mxQueue.push({ asin: asin, el: el, info: info });
    pumpMxQueue();
  }

  /* ---------- 主流程 ---------- */
  var processed = {};    // asin -> true
  var MAX_CARDS = 200;

  function cardRoots() {
    var sels = [
      '[data-component-type="s-search-result"][data-asin]',
      'div.s-result-item[data-asin]',
      'div[data-asin][data-index]',
      '[data-asin].s-card-container',
      'div#gridItemRoot',
      'article.cellContainer',
    ];
    var out = [];
    var seen = {};
    sels.forEach(function (sel) {
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var asin = (n.getAttribute('data-asin') || '').toUpperCase();
        if (!/^[A-Z0-9]{10}$/.test(asin)) {
          var da = n.querySelector('[data-asin]');
          if (da) asin = (da.getAttribute('data-asin') || '').toUpperCase();
        }
        if (!/^[A-Z0-9]{10}$/.test(asin)) {
          var lnk = n.querySelector('a[href*="/dp/"]');
          var lm = lnk && String(lnk.getAttribute('href') || '').match(/\/dp\/([A-Z0-9]{10})/i);
          if (lm) asin = lm[1].toUpperCase();
        }
        if (!/^[A-Z0-9]{10}$/.test(asin)) continue;
        if (seen[asin]) continue;
        // 只要"看起来像卡片"的（有价格、标题或商品图）
        if (!n.querySelector('.a-price, [data-cy="price-recipe"], h2, .a-text-normal, a[href*="/dp/"]')) continue;
        seen[asin] = 1;
        out.push({ asin: asin, node: n });
      }
    });
    return out;
  }

  /* 统一由底部单套 throttledRun + MutationObserver + scroll 调度（已清理重复轮询） */

  function run() {
    if (!isListPage()) return;
    injectCss();
    var cards = cardRoots().slice(0, MAX_CARDS);
    if (!cards.length) return;

    var todo = [];
    cards.forEach(function (c) {
      var cached = cacheGet(c.asin);
      if (cached) { ensureBlock(c, cached); return; }
      if (processed[c.asin]) return;
      processed[c.asin] = true;
      ensureBlock(c, null);
      /* ★ 0ms 首屏：先用页面 DOM 已有的 售价/Prime/品牌 渲染当前站这一行 */
      c.dom = domInfo(c.node, c.asin);
      try { var b0 = blockOf(c.node); if (b0) { renderBlock(b0, c.dom); b0.setAttribute('data-zyl', '1'); } } catch (eDom) {}
      todo.push(c);
    });

    if (!todo.length) return;
    // 分批：每批 6 个 ASIN（匹配后端 6-worker HTTP 池），逐批请求 + 逐批立即渲染，单批失败只标该批不影响其余批次
    var ZY_CARDS_BATCH_SIZE = 6;
    var chunks = [];
    for (var i = 0; i < todo.length; i += ZY_CARDS_BATCH_SIZE) chunks.push(todo.slice(i, i + ZY_CARDS_BATCH_SIZE));
    function runBatch(idx) {
      if (idx >= chunks.length) return;
      var chunk = chunks[idx];
      send('ZY_CARDS', { asins: chunk.map(function (x) { return x.asin; }), site: siteOf() }, function (res) {
        if (!res || !res.ok || !res.items) {
          var errTxt = (res && (res.error || res.message)) || '批次取数失败';
          chunk.forEach(function (c) {
            var b = blockOf(c.node);
            if (!b) return;
            if (c.dom) {
              var fallbackInfo = Object.assign({}, c.dom, { _batchErr: errTxt });
              renderBlock(b, fallbackInfo);
              b.setAttribute('data-zyl', '1');
            } else {
              b.innerHTML = '<span class="er">✗ ' + esc(errTxt) + '</span>';
            }
          });
          runBatch(idx + 1);
          return;
        }
        chunk.forEach(function (c) {
          var info = res.items[c.asin];
          if (!info) {
            var b0 = blockOf(c.node);
            if (b0 && c.dom) {
              renderBlock(b0, Object.assign({}, c.dom, { _batchErr: '未返回该商品数据' }));
            } else if (b0) {
              b0.innerHTML = '<span class="er">✗ 未返回该商品数据</span>';
            }
            return;
          }
          info = mergeDomInfo(info, c.dom);
          info._batchErr = '';
          cacheSet(c.asin, info);
          var b = blockOf(c.node);
          renderBlock(b, info);
          if (b) {
            b.setAttribute('data-zyl', '1');
            scheduleMatrixHydrate(c.asin, b, info);
          }
        });
        runBatch(idx + 1);
      });
    }
    runBatch(0);
  }

  function blockOf(card) {
    var b = card.querySelector('.zyl-b');
    if (b) return b;
    b = document.createElement('div');
    b.className = 'zyl-b';
    b.innerHTML = '<span class="ld">搞薯条：检测中…</span>';
    /* ★ 2026-11-14 恢复原位置：插在标题/价格这一块之后（智赢面板之上，视觉最自然） */
    if (card.classList && card.classList.contains('cellContainer')) {
      card.appendChild(b);
      return b;
    }
    var anchor = card.querySelector('.a-row.a-size-base.a-color-secondary, .a-price, .a-row') || null;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling);
    else card.appendChild(b);
    return b;
  }

  function ensureBlock(card, info) {
    var b = blockOf(card.node);
    if (!b) return;
    var dm = cardDomMeta(card.node);
    if (card.asin) b.setAttribute('data-asin', card.asin);
    if (dm.title) b.setAttribute('data-title', dm.title);
    if (dm.img) b.setAttribute('data-img', dm.img);
    if (info) {
      renderBlock(b, info);
      b.setAttribute('data-zyl', '1');
      scheduleMatrixHydrate(card.asin, b, info);
    }
  }

  /* 首次 + 滚动加载更多时增量处理 */
  loadColors();
  try {
    chrome.storage.onChanged.addListener(function (ch, area) {
      if (area === 'local' && ch.settings) {
        var c = ch.settings.newValue && ch.settings.newValue.zylColors;
        COLORS = Object.assign({}, DEF_COLORS, (c && typeof c === 'object') ? c : {});
        recolorAll();
      }
    });
  } catch (e) {}
  setTimeout(run, 300);
  var lastRun = 0;
  function throttledRun() {
    var now = Date.now();
    if (now - lastRun < 2500) return;
    lastRun = now;
    run();
  }
  try {
    var obs = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) { if (muts[i].addedNodes && muts[i].addedNodes.length) { throttledRun(); return; } }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  window.addEventListener('scroll', throttledRun, { passive: true });
})();
