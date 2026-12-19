// 搞薯条 · 平台商品详情页「🛒 加入货源车」按钮（淘宝 / 天猫 / 1688 / 拼多多）
// 用途：从 Amazon 商品页点「找货-淘宝/1688/拼多多」跳到平台后，在货源商品详情页点按钮，
//       把 链接 / 标题 / 型号规格 / 价格 / 数量 / 运费 / 备注 保存到 ERP 货源车（SQLite），
//       并自动带上刚才那个 Amazon 商品的 ASIN（关联），可在 Amazon 商品页搞薯条面板「🛒 货源」里查看。
(function () {
  'use strict';
  if (window.__ZY_SRC_SAVE__) return;
  window.__ZY_SRC_SAVE__ = true;

  function host() { return location.hostname || ''; }
  function platform() {
    var h = host();
    if (/1688\.com$|alibaba\.com$/i.test(h)) return '1688';
    if (/taobao\.com$|tmall\.com$/i.test(h)) return '淘宝';
    if (/yangkeduo\.com$|pinduoduo\.com$/i.test(h)) return '拼多多';
    return '';
  }
  function isDetailPage() {
    var h = host(), path = location.pathname || '', search = location.search || '';
    if (/1688\.com$/i.test(h)) return /^detail\./i.test(h) || /\/offer\/\d+\.html/i.test(path);
    if (/taobao\.com$|tmall\.com$/i.test(h)) return /^item\./i.test(h) || /^detail\./i.test(h) || /\/item\.htm/i.test(path);
    if (/yangkeduo\.com$|pinduoduo\.com$/i.test(h)) return /goods2?\.html/i.test(path);
    return false;
  }
  function pickText(sel) {
    try { var el = document.querySelector(sel); return el ? String(el.innerText || el.textContent || '').trim() : ''; } catch (e) { return ''; }
  }
  /* ★ 2026-12-19 已选型号/规格：淘宝/天猫新版 (.valueItem--xx.isSelected--xx)、1688 (.sku-filter-button.active)，通用兜底 */
  function grabModel() {
    var out = [];
    function add(t) {
      t = String(t || '').replace(/\s+/g, ' ').trim();
      if (t && t.length <= 40 && out.indexOf(t) < 0) out.push(t);
    }
    try {
      var vels = document.querySelectorAll('[class*="valueItem"]');
      for (var i = 0; i < vels.length; i++) { if (/isSelected/i.test(String(vels[i].className || ''))) add(vels[i].textContent); }
    } catch (e1) {}
    try {
      var fels = document.querySelectorAll('.sku-filter-button.active, [class*="sku-filter-button"][class*="active"]');
      for (var j = 0; j < fels.length; j++) add(fels[j].textContent);
    } catch (e2) {}
    if (!out.length) {
      var sels = ['[class*="sku"] [class*="selected"]', '[class*="sku"] [class*="active"]', '[class*="skuItem"] [class*="selected"]', '[class*="sku-item"] [class*="selected"]', '.sku-item-name.selected', '[class*="Sku"] [class*="selected"]', '[class*="sku"] [class*="isSelected"]'];
      for (var k = 0; k < sels.length && !out.length; k++) {
        try {
          var els = document.querySelectorAll(sels[k]);
          for (var m = 0; m < els.length && out.length < 3; m++) add(els[m].textContent);
        } catch (e3) {}
      }
    }
    return out.slice(0, 3).join(' / ');
  }
  /* ★ 2026-12-19 运费：1688「运费¥8起」/ 淘宝「快递: 免运费」等，取不到就留空让用户填 */
  function parseFreight(body) {
    var b = String(body || '');
    var m1 = b.match(/(?:运费|快递费|物流费)\s*[：:]?\s*[¥￥]\s*(\d+(?:\.\d+)?)/);
    if (m1) return m1[1];
    if (/(?:快递|物流)\s*[：:]\s*免运费/.test(b)) return '0';
    if (/(?:运费|快递费|物流费)\s*[：:]\s*0(?:\.0+)?\s*元?/.test(b)) return '0';
    if (/(?:^|\s)包邮(?:\s|$)/.test(b.slice(0, 3000))) return '0';
    return '';
  }
  /* ★ 2026-12-19 标题：优先 og:title → document.title 去掉「- 阿里巴巴 / -淘宝网」等后缀 → h1
     （1688 详情页第一个 h1 是店铺公司名「永康市麦果日用品有限公司」，不能拿它当商品标题） */
  function grabTitle() {
    var cand = '';
    var ogt = document.querySelector('meta[property="og:title"]');
    if (ogt && ogt.getAttribute('content')) cand = String(ogt.getAttribute('content')).trim();
    if (!cand) {
      var dt = String(document.title || '').replace(/\s*[-_|–—]\s*(阿里巴巴|1688\.com|淘宝网|淘宝|天猫|拼多多).*$/i, '').trim();
      if (dt) cand = dt;
    }
    if (!cand) cand = pickText('h1');
    return String(cand).replace(/\s+/g, ' ').trim().slice(0, 120);
  }
  /* ★ 2026-12-19 价格：只认带 ¥/￥ 的（或 xx.xx 两位小数）文本，避免把角落里「1件」「1」当价格
     1688 详情页：.price-comp / .price-info（¥38.00）；淘宝：.price-text / [class*="Price--priceText"] / .tb-rmb-num */
  function grabPrice() {
    var sels = ['.price-text', '[class*="priceText"]', '[class*="Price--priceText"]', '.tb-rmb-num', '.price-current', '#J_StrPrice', '.price-comp', '.price-info', '.item-price', '.price', '[class*="price" i]'];
    var fallback = '';
    for (var i = 0; i < sels.length; i++) {
      var els;
      try { els = document.querySelectorAll(sels[i]); } catch (e) { continue; }
      for (var j = 0; j < els.length; j++) {
        var el = els[j];
        if (el.children.length > 3) continue;                 // 太大块（整个价格区）跳过
        var txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 40) continue;
        if (el.offsetParent === null) continue;               // 隐藏元素跳过
        var m = txt.match(/[¥￥]\s*\d+(?:\.\d+)?(?:\s*[-~]\s*[¥￥]?\s*\d+(?:\.\d+)?)?/);
        if (m) return m[0].replace(/\s+/g, ' ').trim();
        if (!fallback) {
          var m2 = txt.match(/^(\d+\.\d{1,2})(?:\s*元)?$/);
          if (m2) fallback = m2[1];
        }
      }
    }
    /* ★ 2026-12-19 兜底：新版淘宝详情页类名是哈希（block2--xxx），没有 price 字样 → 扫可见小文本里的 ¥ 价格，取屏幕最上方那个 */
    try {
      var all = document.querySelectorAll('div,span,b,strong,p,em,i');
      var best = null;
      for (var k = 0; k < all.length; k++) {
        var e2 = all[k];
        if (e2.children.length > 2) continue;
        if (e2.offsetParent === null) continue;
        var t2 = String(e2.textContent || '').replace(/\s+/g, ' ').trim();
        if (!t2 || t2.length > 24) continue;
        var mm = t2.match(/[¥￥]\s*\d+(?:\.\d+)?(?:\s*[-~]\s*[¥￥]?\s*\d+(?:\.\d+)?)?/);
        if (!mm) continue;
        var rc = e2.getBoundingClientRect();
        if (rc.width <= 0 || rc.height <= 0) continue;
        if (!best || rc.top < best.top - 1 || (Math.abs(rc.top - best.top) <= 1 && rc.left < best.left)) best = { top: rc.top, left: rc.left, txt: mm[0].replace(/\s+/g, ' ').trim() };
      }
      if (best) return best.txt;
    } catch (e9) {}
    return fallback;
  }
  /* ★ 2026-12-19 1688 规格列表页（每行：型号 + 单价 + 库存 + 数量步进器）→ 读已选行（数量>0）的型号/数量/单价 */
  function grab1688SkuList() {
    var rows = [];
    try {
      var items = document.querySelectorAll('.expand-view-item');
      for (var i = 0; i < items.length; i++) {
        var row = items[i];
        var inp = row.querySelector('input.ant-input-number-input') || row.querySelector('input');
        var qty = inp ? parseInt(String(inp.value || '0'), 10) : 0;
        if (!(qty > 0)) continue;
        var nameEl = row.querySelector('.item-label');
        var priceEl = row.querySelector('.item-price-stock');
        rows.push({ name: nameEl ? String(nameEl.textContent || '').trim() : '', price: priceEl ? String(priceEl.textContent || '').trim() : '', qty: qty });
      }
    } catch (e) {}
    return rows;
  }
  /* ★ 2026-12-19 1688 底部汇总：「已选N款N件 商品金额：¥xx 另需运费：¥x」（用户选完数量后出现） */
  function parse1688Summary() {
    var body = document.body ? String(document.body.innerText || '') : '';
    var out = { amount: '', ship: '', count: 0, kinds: 0 };
    var m1 = body.match(/商品金额\s*[：:]\s*[¥￥]?\s*(\d+(?:\.\d+)?)/);
    if (m1) out.amount = m1[1];
    var m2 = body.match(/另需运费\s*[：:]\s*[¥￥]?\s*(\d+(?:\.\d+)?)/);
    if (m2) out.ship = m2[1];
    var m3 = body.match(/已选\s*(\d+)\s*款\s*(\d+)\s*件/);
    if (m3) { out.kinds = Number(m3[1]); out.count = Number(m3[2]); }
    return out;
  }
  function grab() {
    var out = { title: '', price: '', image: '', model: '', freight: '', qty: '' };
    var ogi = document.querySelector('meta[property="og:image"]');
    out.title = grabTitle();
    var imgEl = document.querySelector('#J_ImgBooth, img[class*="preview"], img[class*="main"], img[class*="goods-img"], img[class*="mainPic"]');
    out.image = (ogi && ogi.getAttribute('content')) || (imgEl && (imgEl.currentSrc || imgEl.src)) || '';
    out.price = grabPrice();
    out.model = grabModel();
    out.freight = parseFreight(document.body ? document.body.innerText : '');
    /* ★ 2026-12-19 淘宝：数量取详情页「数量」步进器（countValue--xxx 输入框）里的最终数量；价格 = 当前选中 SKU 显示价；运费取页面快递/运费文案 */
    if (platform() === '淘宝') {
      try {
        var qInp = document.querySelector('input[class*="countValue"]');
        if (qInp) {
          var qv = parseInt(String(qInp.value || '').trim(), 10);
          if (qv > 0) out.qty = String(qv);
        }
      } catch (eq) {}
    }
    /* ★ 2026-12-19 1688 规格列表页：以「我选的型号 / 已选N款N件 / 商品金额 / 另需运费」为准 */
    if (platform() === '1688') {
      try {
        var rows = grab1688SkuList();
        if (rows.length) {
          var names = [];
          var tq = 0;
          var sumP = 0;
          for (var ri = 0; ri < rows.length; ri++) {
            if (rows[ri].name) names.push(rows[ri].name);
            tq += rows[ri].qty;
            var pm = String(rows[ri].price || '').match(/(\d+(?:\.\d+)?)/);
            if (pm) sumP += Number(pm[1]) * rows[ri].qty;
          }
          if (names.length) out.model = names.slice(0, 4).join(' / ').slice(0, 120);
          var sm = parse1688Summary();
          if (sm.count) tq = sm.count;
          if (tq) out.qty = String(tq);
          if (sm.amount) out.price = '¥' + sm.amount;
          else if (sumP > 0) out.price = '¥' + (Math.round(sumP * 100) / 100);
          if (sm.ship !== '') out.freight = sm.ship;
        } else {
          var sm2 = parse1688Summary();
          if (sm2.count) out.qty = String(sm2.count);
          if (sm2.amount) out.price = '¥' + sm2.amount;
          if (sm2.ship !== '') out.freight = sm2.ship;
        }
      } catch (e1688) {}
    }
    return out;
  }

  function toast(text, color) {
    try {
      var el = document.getElementById('__zy_src_toast');
      if (!el) {
        el = document.createElement('div'); el.id = '__zy_src_toast';
        el.style.cssText = 'position:fixed;right:18px;bottom:150px;z-index:2147483647;padding:9px 14px;border-radius:8px;color:#fff;font:13px/1.4 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);transition:opacity .25s';
        document.body.appendChild(el);
      }
      el.style.background = color || '#2f6feb';
      el.style.opacity = '1';
      el.textContent = text;
      clearTimeout(el.__t);
      el.__t = setTimeout(function () { el.style.opacity = '0'; }, 3200);
    } catch (e) {}
  }

  var PANEL_ID = '__zy_src_panel';
  function closePanel() { var p = document.getElementById(PANEL_ID); if (p) p.remove(); }

  function openPanel() {
    if (document.getElementById(PANEL_ID)) { closePanel(); return; }
    var info = grab();
    var st = { lastSourcingAsin: '', lastSourcingTitle: '' };
    try {
      chrome.storage.local.get(['lastSourcingAsin', 'lastSourcingSite', 'lastSourcingTitle', 'lastSourcingAt'], function (res) {
        if (res && res.lastSourcingAsin && Date.now() - (res.lastSourcingAt || 0) < 1000 * 60 * 60 * 3) {
          st.lastSourcingAsin = res.lastSourcingAsin;
          st.lastSourcingTitle = res.lastSourcingTitle || '';
          var el = document.getElementById(PANEL_ID + '_asin');
          if (el && !el.value) {
            el.value = st.lastSourcingAsin;
            el.title = '来自 Amazon 商品: ' + st.lastSourcingTitle;
          }
          var hint = document.getElementById(PANEL_ID + '_asin_hint');
          if (hint) hint.textContent = st.lastSourcingTitle ? ('（来自商品：' + st.lastSourcingTitle.slice(0, 40) + '）') : '';
        }
      });
    } catch (e) {}

    var p = document.createElement('div');
    p.id = PANEL_ID;
    p.style.cssText = 'position:fixed;right:18px;bottom:150px;z-index:2147483646;width:348px;max-width:92vw;background:#17171c;border:1px solid #3a3a44;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.5);color:#ddd;font:12.5px/1.5 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;padding:12px';
    function field(label, id, val, ph) {
      return '<div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">'
        + '<span style="width:74px;flex:none;color:#9aa0a8;font-size:12px">' + label + '</span>'
        + '<input id="' + PANEL_ID + '_' + id + '" value="' + String(val == null ? '' : val).replace(/"/g, '&quot;') + '" placeholder="' + String(ph || '') + '" style="flex:1;min-width:0;background:#0f1014;border:1px solid #33343c;border-radius:6px;color:#e6e6e6;padding:4px 7px;font-size:12.5px">'
        + '</div>';
    }
    p.innerHTML =
      '<div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:13.5px">🛒 加入搞薯条货源车</b>'
      + '<span style="margin-left:auto;cursor:pointer;color:#7aa2ff;padding:0 6px" id="' + PANEL_ID + '_re" title="重新读取页面上的型号/价格/运费">⟳ 重读</span>'
      + '<span style="cursor:pointer;color:#888;padding:0 4px" id="' + PANEL_ID + '_x">✕</span></div>'
      + field('平台', 'plat', platform(), '')
      + field('标题', 'title', info.title, '货源标题')
      + field('型号/规格', 'model', info.model, '未读到可手填：如 A款-黑色 / 30x40cm')
      + field('价格', 'price', info.price, '如 ¥35-42')
      + field('数量', 'qty', info.qty || '1', '1')
      + field('运费¥', 'ship', info.freight, '未读到可手填，如 8')
      + field('备注', 'note', '', '时效/起订量/账期…')
      + field('关联ASIN', 'asin', '', '可选：对应 Amazon 商品 ASIN')
      + '<div id="' + PANEL_ID + '_asin_hint" style="color:#8a8f98;font-size:11px;margin:-2px 0 6px 80px"></div>'
      + '<div style="color:#8a8f98;font-size:11px;word-break:break-all;margin-bottom:8px">链接：' + location.href.slice(0, 120) + '</div>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end">'
      + '<button id="' + PANEL_ID + '_cancel" style="background:#22232a;border:1px solid #3a3a44;border-radius:7px;color:#ccc;padding:5px 12px;cursor:pointer">取消</button>'
      + '<button id="' + PANEL_ID + '_save" style="background:#2f6feb;border:1px solid #2f6feb;border-radius:7px;color:#fff;padding:5px 14px;cursor:pointer;font-weight:600">🛒 加入货源车</button>'
      + '</div>';
    document.body.appendChild(p);
    /* ★ 2026-12-19 面板开着时，用户切换 SKU / 改数量导致价格·型号·运费变化 → 自动跟随刷新（用户手改过的字段不动） */
    var lastAuto = { model: info.model || '', price: info.price || '', freight: info.freight || '', qty: info.qty || '1' };
    var reTick = 0;
    var reTimer = setInterval(function () {
      if (!document.getElementById(PANEL_ID)) { clearInterval(reTimer); return; }
      if (++reTick % 2) return;
      var g2 = grab();
      var pairs = [['model', 'model'], ['price', 'price'], ['ship', 'freight'], ['qty', 'qty']];
      for (var pi = 0; pi < pairs.length; pi++) {
        var fid = pairs[pi][0], key = pairs[pi][1];
        var el = document.getElementById(PANEL_ID + '_' + fid);
        if (!el) continue;
        var cur = String(el.value || '').trim();
        var la = String(lastAuto[key] || '').trim();
        var nv = String(g2[key] || '').trim();
        if ((cur === '' || cur === la) && nv && nv !== cur) el.value = nv;
        lastAuto[key] = nv;
      }
    }, 600);
    p.querySelector('#' + PANEL_ID + '_re').onclick = function () {
      var g3 = grab();
      function setv(id, val) { var el = document.getElementById(PANEL_ID + '_' + id); if (el != null && val) el.value = val; }
      setv('model', g3.model); setv('price', g3.price); setv('ship', g3.freight); setv('qty', g3.qty);
      lastAuto = { model: g3.model || '', price: g3.price || '', freight: g3.freight || '', qty: g3.qty || '1' };
      toast('⟳ 已重新读取页面上的型号/价格/运费', '#2f6feb');
    };
    p.querySelector('#' + PANEL_ID + '_x').onclick = closePanel;
    p.querySelector('#' + PANEL_ID + '_cancel').onclick = closePanel;
    p.querySelector('#' + PANEL_ID + '_save').onclick = function () {
      function v(id) { var el = document.getElementById(PANEL_ID + '_' + id); return el ? el.value.trim() : ''; }
      var item = {
        platform: v('plat') || platform(),
        url: location.href.split('#')[0],
        title: v('title') || info.title,
        model: v('model'),
        priceRaw: v('price'),
        qty: Number(v('qty')) || 1,
        shipFee: v('ship') === '' ? null : Number(v('ship')),
        note: v('note'),
        img: info.image || '',
        asin: v('asin') ? v('asin').toUpperCase() : '',
        source: platform() + '详情页',
      };
      var btn = document.getElementById(PANEL_ID + '_save');
      btn.disabled = true; btn.textContent = '保存中…';
      try {
        chrome.runtime.sendMessage({ type: 'ZY_API', method: 'POST', path: '/api/sourcing/cart/add', body: { item: item } }, function (res) {
          btn.disabled = false; btn.textContent = '🛒 加入货源车';
          if (res && res.ok && res.item) {
            toast('✔ 已加入货源车' + (res.item.model ? ' · ' + res.item.model : '') + (res.item.asin ? ' · →' + res.item.asin : ''), '#237804');
            closePanel();
          } else {
            toast('✗ 保存失败: ' + ((res && res.error) || 'ERP 未响应'), '#c0392b');
          }
        });
      } catch (e) { btn.disabled = false; btn.textContent = '🛒 加入货源车'; toast('✗ 保存失败: ' + e.message, '#c0392b'); }
    };
  }

  function ensureBtn() {
    if (document.getElementById('__zy_src_btn')) return;
    var b = document.createElement('div');
    b.id = '__zy_src_btn';
    b.textContent = '🛒 加入货源车';
    b.title = '把这个货源（链接/型号/价格/数量/运费）保存到搞薯条货源车';
    b.style.cssText = 'position:fixed;right:18px;bottom:96px;z-index:2147483646;background:#2f6feb;color:#fff;padding:9px 14px;border-radius:22px;font:13px/1.2 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.35);user-select:none';
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
    document.body.appendChild(b);
  }

  var lastHref = location.href;
  function tick() {
    if (!platform() || !isDetailPage()) {
      var bb = document.getElementById('__zy_src_btn'); if (bb) bb.remove();
      closePanel();
      return;
    }
    ensureBtn();
  }
  tick();
  try {
    setInterval(function () { if (location.href !== lastHref) { lastHref = location.href; closePanel(); } tick(); }, 1200);
    document.addEventListener('DOMContentLoaded', tick);
  } catch (e) {}
})();
