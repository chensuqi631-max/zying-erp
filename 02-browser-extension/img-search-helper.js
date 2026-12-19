// 搞薯条 · 自动以图搜图助手（淘宝 / 1688 / Alibaba / 拼多多）
// 监听来自扩展 background-3.js 存入的 pendingImageSearch，自动点击相机图标并填入商品主图 File
(function () {
  'use strict';

  function platformOfHost(host) {
    var h = String(host || location.hostname || '').toLowerCase();
    if (/taobao\.com$/.test(h)) return 'taobao';
    if (/1688\.com$|alibaba\.com$/.test(h)) return 'alibaba';
    if (/yangkeduo\.com$|pinduoduo\.com$/.test(h)) return 'pdd';
    return '';
  }

  function showToast(text, bg) {
    try {
      var id = '__zyl_img_toast__';
      var el = document.getElementById(id);
      if (!el) {
        el = document.createElement('div');
        el.id = id;
        el.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;padding:8px 14px;border-radius:8px;' +
          'font:12.5px/1.4 -apple-system,"Segoe UI",system-ui,"PingFang SC","Microsoft YaHei",sans-serif;' +
          'color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.22);transition:opacity .25s';
        (document.body || document.documentElement).appendChild(el);
      }
      el.style.background = bg || '#1677ff';
      el.style.opacity = '1';
      el.textContent = text;
    } catch (e) {}
  }

  function hideToast(delay) {
    setTimeout(function () {
      try {
        var el = document.getElementById('__zyl_img_toast__');
        if (el) el.style.opacity = '0';
      } catch (e) {}
    }, delay || 3000);
  }

  function dataUrlToFile(dataUrl, filename) {
    var parts = String(dataUrl || '').split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
    var bin = atob(parts[1] || '');
    var len = bin.length;
    var u8 = new Uint8Array(len);
    for (var i = 0; i < len; i++) u8[i] = bin.charCodeAt(i);
    return new File([u8], filename || 'product.jpg', { type: mime });
  }

  function findFileInput() {
    var inputs = Array.prototype.slice.call(document.querySelectorAll('input[type="file"]'));
    if (!inputs.length) return null;
    return inputs.find(function (el) {
      var acc = String(el.getAttribute('accept') || '').toLowerCase();
      return !acc || acc.indexOf('image') >= 0 || acc.indexOf('jpg') >= 0 || acc.indexOf('png') >= 0;
    }) || inputs[0];
  }

  function clickCameraTrigger() {
    var sels = [
      '.search-imgsearch-icon',
      '[class*="camera" i]',
      '[class*="img-search" i]',
      '[class*="image-search" i]',
      '[class*="imgsearch" i]',
      '[class*="pailitao" i]',
      '[aria-label*="图" i]',
      '[title*="图" i]',
      '[data-spm*="camera" i]',
      '[data-spm*="imgsearch" i]'
    ];
    for (var i = 0; i < sels.length; i++) {
      var list = document.querySelectorAll(sels[i]);
      for (var j = 0; j < list.length; j++) {
        var el = list[j];
        if (!el || el.offsetParent === null) continue;
        try { el.click(); return true; } catch (e) {}
      }
    }
    return false;
  }

  function injectFile(input, file) {
    try {
      var dt = new DataTransfer();
      dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function run() {
    var curPlat = platformOfHost();
    if (!curPlat) return;
    try {
      chrome.storage.local.get(['pendingImageSearch'], function (res) {
        var job = res && res.pendingImageSearch;
        if (!job || !job.dataUrl) return;
        if (job.platform !== curPlat) return;
        if (Date.now() - (job.at || 0) > 90000) {
          chrome.storage.local.remove('pendingImageSearch');
          return;
        }
        chrome.storage.local.remove('pendingImageSearch');
        showToast('搞薯条：正在自动点击以图搜图并填入主图…');

        var file = dataUrlToFile(job.dataUrl, 'amazon-product.jpg');
        var clickedCamera = false;
        var tries = 0;
        var timer = setInterval(function () {
          tries++;
          var inp = findFileInput();
          if (inp && injectFile(inp, file)) {
            /* ★ 2026-12-19 1688：上传完还有一步「搜索图片」按钮（.search-btn），自动点它才会出结果页 */
            if (curPlat === 'alibaba') {
              showToast('搞薯条：✓ 已上传主图，正在提交 1688 以图搜图…', '#237804');
              var t2 = 0;
              var timer2 = setInterval(function () {
                t2++;
                var bodyTxt = (document.body && document.body.innerText) || '';
                var uploaded = /已上传\s*\d+\s*张图片/.test(bodyTxt);
                var btn = document.querySelector('.search-btn');
                if (!btn) {
                  var cands = document.querySelectorAll('button,div,span,a');
                  for (var ci = 0; ci < cands.length; ci++) {
                    if ((cands[ci].textContent || '').trim() === '搜索图片') { btn = cands[ci]; break; }
                  }
                }
                if (btn && uploaded && t2 >= 2) {
                  clearInterval(timer2); clearInterval(timer);
                  try { btn.click(); showToast('搞薯条：✓ 已自动提交 1688 以图搜图', '#237804'); } catch (e) {}
                  hideToast(3000);
                } else if (t2 >= 30) {
                  clearInterval(timer2); clearInterval(timer);
                  showToast('搞薯条：已上传图片，请手动点「搜索图片」', '#d46b08');
                  hideToast(4500);
                }
              }, 500);
              return;
            }
            clearInterval(timer);
            showToast('搞薯条：✓ 已自动填入商品主图', '#237804');
            hideToast(3200);
            return;
          }
          if (!clickedCamera) {
            clickedCamera = clickCameraTrigger();
          }
          if (tries >= 34) {
            clearInterval(timer);
            showToast('搞薯条：未找到图搜上传框（可能需要先登录或手动点击相机图标）', '#d46b08');
            hideToast(4500);
          }
        }, 350);
      });
    } catch (e) {}
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 400); });
  } else {
    setTimeout(run, 400);
  }
})();
