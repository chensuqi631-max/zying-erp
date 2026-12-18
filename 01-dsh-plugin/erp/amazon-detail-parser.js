'use strict';

/**
 * Multi-site Amazon /dp/ASIN HTML detail parser.
 * Extracts title, mainImage, brand, price, currency, rating, reviews,
 * bsr, rankParent, rankChild, cat1, cat2, weight (g), dims, fulfill,
 * amazonSell, mainSeller, sellerId, aplus, bullets, firstAvailable.
 */

const SITE_CURRENCY = {
  us: 'USD', com: 'USD',
  uk: 'GBP', 'co.uk': 'GBP',
  de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', nl: 'EUR', be: 'EUR', se: 'SEK', pl: 'PLN',
  ca: 'CAD', au: 'AUD', jp: 'JPY', sg: 'SGD', ae: 'AED', sa: 'SAR', mx: 'MXN', br: 'BRL', in: 'INR'
};

const DOLLAR_CURRENCIES = new Set(['USD', 'CAD', 'AUD', 'SGD', 'MXN', 'HKD', 'TWD', 'BRL']);

function decodeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&(rlm|lrm|zwnj|zwj);/gi, '')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) ? String.fromCharCode(code) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : _;
    });
}

function cleanText(str) {
  return decodeHtml(String(str || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseLocaleNumber(raw) {
  if (raw == null) return null;
  let s = String(raw).replace(/[^\d.,]/g, '').trim();
  if (!s) return null;
  const hasDot = s.includes('.');
  const hasComma = s.includes(',');
  if (hasDot && hasComma) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      // e.g. 1.299,00
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // e.g. 1,299.00
      s = s.replace(/,/g, '');
    }
  } else if (hasComma) {
    // e.g. 19,99 vs 1,234
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      s = parts[0] + '.' + parts[1];
    } else {
      s = s.replace(/,/g, '');
    }
  }
  const num = parseFloat(s);
  return Number.isFinite(num) ? num : null;
}

function parseLocaleInt(raw) {
  if (raw == null) return null;
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : null;
}

function detectCurrency(text, site) {
  const s = String(text || '');
  const st = String(site || '').toLowerCase();
  if (/(?:^|[^A-Za-z])(?:CNY|RMB)(?![A-Za-z])|CN[¥￥]|人民币/i.test(s)) return 'CNY';
  if (/(?:^|[^A-Za-z])USD(?![A-Za-z])|(?:^|[^A-Za-z])US\$/i.test(s)) return 'USD';
  if (/(?:^|[^A-Za-z])GBP(?![A-Za-z])|£/i.test(s)) return 'GBP';
  if (/(?:^|[^A-Za-z])EUR(?![A-Za-z])|€/i.test(s)) return 'EUR';
  if (/(?:^|[^A-Za-z])AUD(?![A-Za-z])|(?:^|[^A-Za-z])AU?\$/i.test(s)) return 'AUD';
  if (/(?:^|[^A-Za-z])CAD(?![A-Za-z])|(?:^|[^A-Za-z])CA\$/i.test(s)) return 'CAD';
  if (/(?:^|[^A-Za-z])HKD(?![A-Za-z])|(?:^|[^A-Za-z])HK\$/i.test(s)) return 'HKD';
  if (/(?:^|[^A-Za-z])TWD(?![A-Za-z])|(?:^|[^A-Za-z])NT\$/i.test(s)) return 'TWD';
  if (/(?:^|[^A-Za-z])SGD(?![A-Za-z])|(?:^|[^A-Za-z])S\$/i.test(s)) return 'SGD';
  if (/(?:^|[^A-Za-z])JPY(?![A-Za-z])/i.test(s)) return 'JPY';
  if (/(?:^|[^A-Za-z])SEK(?![A-Za-z])/i.test(s)) return 'SEK';
  if (/(?:^|[^A-Za-z])PLN(?![A-Za-z])|zł/i.test(s)) return 'PLN';
  // CN¥ / CNY 已在首行判为 CNY；裸 ¥/￥ 在 jp 站或无显式 CNY 时按现有符号推断判 JPY
  if (/[¥￥]/.test(s)) return 'JPY';
  if (/\$/.test(s)) return DOLLAR_CURRENCIES.has(SITE_CURRENCY[st]) ? SITE_CURRENCY[st] : 'USD';
  return SITE_CURRENCY[st] || 'USD';
}

function parseWeightGrams(raw) {
  const s = cleanText(raw);
  if (!s) return null;
  const m = s.match(/([\d.,]+)\s*(kg|kilograms?|g|grams?|lbs?|pounds?|oz|ounces?|mg)\b/i);
  if (!m) return null;
  const val = parseLocaleNumber(m[1]);
  if (val == null || val <= 0) return null;
  const unit = m[2].toLowerCase();
  if (unit === 'kg' || unit.startsWith('kilogram')) return Math.round(val * 1000);
  if (unit === 'g' || unit.startsWith('gram')) return Math.round(val);
  if (unit.startsWith('lb') || unit.startsWith('pound')) return Math.round(val * 453.592);
  if (unit === 'oz' || unit.startsWith('ounce')) return Math.round(val * 28.3495);
  if (unit === 'mg') return Math.round(val / 1000);
  return null;
}

function extractTitle(html) {
  const m = html.match(/<span[^>]*id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i)
    || html.match(/<h1[^>]*id=["']title["'][^>]*>([\s\S]*?)<\/h1>/i);
  if (m) {
    const t = cleanText(m[1]);
    if (t) return t;
  }
  const meta = html.match(/<meta[^>]*name=["']title["'][^>]*content=["']([^"']+)["']/i);
  if (meta) return cleanText(meta[1]).replace(/\s*:\s*Amazon\.[^:]+$/i, '').trim();
  return null;
}

function extractMainImage(html) {
  const imgTag = html.match(/<img[^>]*id=["'](?:landingImage|imgBlkFront|main-image)["'][^>]*>/i);
  if (imgTag) {
    const tag = imgTag[0];
    const dyn = tag.match(/data-a-dynamic-image=["']([^"']+)["']/i);
    if (dyn) {
      try {
        const obj = JSON.parse(decodeHtml(dyn[1]));
        let bestUrl = null;
        let bestArea = -1;
        for (const [u, dims] of Object.entries(obj)) {
          const area = Array.isArray(dims) ? (Number(dims[0]) || 0) * (Number(dims[1]) || 0) : 0;
          if (area >= bestArea) {
            bestArea = area;
            bestUrl = u;
          }
        }
        if (bestUrl) return bestUrl;
      } catch (_) {}
    }
    const hires = tag.match(/data-old-hires=["']([^"']+)["']/i);
    if (hires && hires[1]) return decodeHtml(hires[1]);
    const src = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (src && src[1] && !src[1].startsWith('data:')) return decodeHtml(src[1]);
  }
  const hiResMatch = html.match(/"hiRes"\s*:\s*"(https?:[^"]+)"/i)
    || html.match(/"large"\s*:\s*"(https?:[^"]+)"/i);
  if (hiResMatch) return hiResMatch[1].replace(/\\u002F/g, '/');
  return null;
}

function extractBrand(html, detailMap) {
  const dm = detailMap || {};
  const byline = html.match(/<a[^>]*id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/a>/i)
    || html.match(/<span[^>]*id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/span>/i);
  if (byline) {
    let b = cleanText(byline[1]);
    const storePrefixRe = /^(?:Visit the\s+|Besuche(?:n\s+Sie)?\s+den\s+|Visite[rz]\s+la\s+boutique\s+|Visita\s+la\s+tienda\s+de\s+|Visita\s+lo\s+Store\s+di\s+|Bezoek\s+de\s+)/i;
    if (storePrefixRe.test(b)) {
      b = b
        .replace(storePrefixRe, '')
        .replace(/(?:\s*-\s*Store|\s+Store|\s+Shop)$/i, '')
        .trim();
    } else {
      b = b
        .replace(/^Brand:\s*/i, '')
        .replace(/^Marke:\s*/i, '')
        .replace(/^Marque\s*:\s*/i, '')
        .replace(/^Marca\s*:\s*/i, '')
        .replace(/^Merk\s*:\s*/i, '')
        .replace(/^ブランド\s*[:：]\s*/i, '')
        .replace(/のストアを表示$/, '')
        .trim();
    }
    if (b) return b;
  }
  for (const k of ['brand', 'marke', 'marque', 'marca', 'ブランド', 'manufacturer']) {
    if (dm[k]) return dm[k];
  }
  return null;
}

function finalizePriceResult(val, detectedCurrency, site) {
  const st = String(site || '').toLowerCase();
  const expectedCurrency = SITE_CURRENCY[st] || 'USD';
  const actualCurrency = detectedCurrency || expectedCurrency;
  if (SITE_CURRENCY[st] && actualCurrency !== expectedCurrency) {
    return {
      price: null,
      currency: expectedCurrency,
      rawCurrency: actualCurrency,
      rawPrice: val,
      currencyMismatch: true
    };
  }
  return {
    price: val,
    currency: actualCurrency,
    currencyMismatch: false
  };
}

function extractPrice(html, site) {
  const st = String(site || '').toLowerCase();
  const defaultCurrency = SITE_CURRENCY[st] || 'USD';
  /* ★ 2026-12-12 首选 Amazon 自己的无障碍价格标签（完整带小数，如 "£19.99"）：
   *   页面结构变体多（a-price-whole 里嵌 a-price-decimal、fraction 可能缺失），
   *   这个标签最稳定，先取它。 */
  const apexLbl = html.match(/id=["']apex-pricetopay-accessibility-label["'][^>]*>([\s\S]*?)<\/span>/i);
  if (apexLbl) {
    const txt = cleanText(apexLbl[1]);
    /* 标签里可能带 "with 15 percent savings" 之类的附加数字 → 只取第一个价格形态的数字 */
    const numM = txt.match(/[0-9]+(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?/);
    const v = parseLocaleNumber(numM ? numM[0] : txt);
    if (v != null && v > 0) return finalizePriceResult(v, detectCurrency(txt, site), site);
  }
  const blockIds = [
    'corePriceDisplay_desktop_feature_div',
    'corePrice_feature_div',
    'apex_desktop',
    'tp_price_block_total_price_ww',
    'price_inside_buybox',
    'priceblock_ourprice',
    'priceblock_dealprice'
  ];
  for (const id of blockIds) {
    const idx = html.indexOf(`id="${id}"`) >= 0 ? html.indexOf(`id="${id}"`) : html.indexOf(`id='${id}'`);
    if (idx < 0) continue;
    const slice = html.slice(idx, idx + 8000);
    /* ★ 2026-12-12 修：页面上常有【空的 a-offscreen】(占位/隐藏)，原来的单个 match 会选中空串
     *   → 落到 whole/fraction 分支，而该块里 fraction 可能缺失 → 价格被截成整数（12.99 → 12）。
     *   现在遍历所有 offscreen，跳过空值取第一个能解析的价格。 */
    const offs = slice.match(/<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi) || [];
    for (const rawSpan of offs) {
      const txt = cleanText(rawSpan.replace(/^<span[^>]*>/i, '').replace(/<\/span>$/i, ''));
      const val = parseLocaleNumber(txt);
      if (val != null && val > 0) {
        return finalizePriceResult(val, detectCurrency(txt, site), site);
      }
    }
    const whole = slice.match(/<span[^>]*class=["'][^"']*a-price-whole[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const frac = slice.match(/<span[^>]*class=["'][^"']*a-price-fraction[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    const sym = slice.match(/<span[^>]*class=["'][^"']*a-price-symbol[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (whole && frac) {
      const w = cleanText(whole[1]).replace(/[.,]/g, '');
      const f = cleanText(frac[1]).replace(/[^\d]/g, '');
      const val = parseFloat(`${w}.${f || '00'}`);
      if (Number.isFinite(val) && val > 0) {
        return finalizePriceResult(val, detectCurrency(sym ? cleanText(sym[1]) : '', site), site);
      }
    }
    /* 只有 whole 没有 fraction：再看 a-price 整块的可见文本（例如 "12.99" 在一个 span 里） */
    if (whole) {
      const priceBlock = slice.match(/<span[^>]*class=["'][^"']*\ba-price\b(?!-)[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
      const rawTxt = cleanText(priceBlock ? priceBlock[1] : whole[1]);
      const val2 = parseLocaleNumber(rawTxt);
      if (val2 != null && val2 > 0) {
        return finalizePriceResult(val2, detectCurrency(sym ? cleanText(sym[1]) : rawTxt, site), site);
      }
    }
  }
  // ★ 2026-12-05 P1 修复：先判定缺货/不可售，避免全页 JSON 兜底误抓推荐轮播里无关商品的 priceAmount
  const outOfStockIdx = html.indexOf('id="availability"') >= 0 ? html.indexOf('id="availability"') : html.indexOf("id='availability'");
  const availSlice = outOfStockIdx >= 0 ? cleanText(html.slice(outOfStockIdx, outOfStockIdx + 800)) : '';
  const isUnavailable = /currently unavailable|out of stock|derzeit nicht verfügbar|nicht auf lager|actuellement indisponible|en rupture|attualmente non disponibile|non disponibile|no disponible|niet op voorraad/i.test(availSlice);
  if (isUnavailable) {
    return { price: null, currency: defaultCurrency, currencyMismatch: false };
  }
  /* ★ 2026-11-28 兜底: twister 隐藏价格 / 限定 BuyBox 区域 JSON priceAmount / 跟卖最低价 (olp_feature_div) */
  const twister = html.match(/id=["']twister-plus-price-data-price["'][^>]*value=["']([0-9.,]+)["']/i);
  if (twister) {
    const val = parseLocaleNumber(twister[1]);
    if (val != null && val > 0) {
      const unit = html.match(/id=["']twister-plus-price-data-price-unit["'][^>]*value=["']([^"']+)["']/i);
      return finalizePriceResult(val, detectCurrency(unit ? unit[1] : '', site), site);
    }
  }
  const bbIdx = html.indexOf('id="twister-plus-inline-twister-card"') >= 0
    ? html.indexOf('id="twister-plus-inline-twister-card"')
    : (html.indexOf('id="desktop_buybox"') >= 0 ? html.indexOf('id="desktop_buybox"') : html.indexOf('id="apex_desktop"'));
  if (bbIdx >= 0) {
    const bbSlice = html.slice(bbIdx, bbIdx + 12000);
    const jsonAmt = bbSlice.match(/"priceAmount"\s*:\s*"?([0-9]+(?:[.,][0-9]+)?)"?/);
    if (jsonAmt) {
      const val = parseLocaleNumber(jsonAmt[1]);
      if (val != null && val > 0) {
        const curM = bbSlice.match(/"currencyCode"\s*:\s*"([A-Z]{3})"/);
        return finalizePriceResult(val, curM ? curM[1].toUpperCase() : defaultCurrency, site);
      }
    }
  }
  const olpIdx = html.indexOf('id="olp_feature_div"') >= 0 ? html.indexOf('id="olp_feature_div"') : html.indexOf("id='olp_feature_div'");
  if (olpIdx >= 0) {
    const olpSlice = cleanText(html.slice(olpIdx, olpIdx + 1500));
    const olpM = olpSlice.match(/(CN[¥￥]|US\$|CA\$|AU?\$|HK\$|NT\$|S\$|[£€$¥￥]|(?:CNY|RMB|EUR|GBP|USD|AUD|CAD|JPY|HKD|TWD|SGD|SEK|PLN)(?![A-Za-z]))\s*([0-9]+(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?)|([0-9]+(?:[.,][0-9]{3})*(?:[.,][0-9]{1,2})?)\s*(CN[¥￥]|US\$|CA\$|AU?\$|HK\$|NT\$|S\$|[£€$¥￥]|(?:CNY|RMB|EUR|GBP|USD|AUD|CAD|JPY|HKD|TWD|SGD|SEK|PLN)(?![A-Za-z]))/i);
    if (olpM) {
      const numStr = olpM[2] || olpM[3];
      const symStr = olpM[1] || olpM[4] || '';
      const val = parseLocaleNumber(numStr);
      if (val != null && val > 0) return finalizePriceResult(val, detectCurrency(symStr, site), site);
    }
  }
  return { price: null, currency: defaultCurrency, currencyMismatch: false };
}

function extractRatingAndReviews(html) {
  let rating = null;
  let reviews = null;

  const revMatch = html.match(/<span[^>]*id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i)
    || html.match(/<span[^>]*data-hook=["']total-review-count["'][^>]*>([\s\S]*?)<\/span>/i)
    || html.match(/id=["']acrCustomerReviewLink["'][^>]*aria-label=["']([^"']+)["']/i)
    || html.match(/"totalReviewCount"\s*:\s*(\d+)/i);
  if (revMatch) {
    const n = parseLocaleInt(cleanText(revMatch[1]));
    if (n != null && n >= 0) reviews = n;
  }

  // ★ 2026-12-13 修：0 评新品直接返回 rating=null，避免任何星标污染
  if (reviews === 0) {
    return { rating: null, reviews: 0 };
  }

  const parseStarVal = (raw) => {
    const txt = cleanText(raw);
    const m = txt.match(/(\d+(?:[.,]\d+)?)/);
    if (!m) return null;
    const r = parseLocaleNumber(m[1]);
    return (r != null && r > 0 && r <= 5) ? r : null;
  };

  // 1) 主头部 acrPopover 标签的 title 属性（兼容 id/title 任意顺序）
  const popTag = html.match(/<span\b[^>]*\bid=["']acrPopover["'][^>]*>/i);
  if (popTag) {
    const titleM = popTag[0].match(/\btitle=["']([^"']+)["']/i);
    if (titleM) {
      const r = parseStarVal(titleM[1]);
      if (r != null) rating = r;
    }
  }

  // 2) 严格限定在主评价区切片内匹配星标，严禁对整页 HTML 做 a-icon-star 全局匹配
  if (rating == null) {
    const regionSpecs = [
      { re: /\bid=["']acrPopover["']/i, len: 1500 },
      { re: /\bid=["']averageCustomerReviews["']/i, len: 3000 },
      { re: /\bid=["']cm_cr_dp_d_rating_histogram["']/i, len: 3000 }
    ];
    for (const spec of regionSpecs) {
      const mIdx = html.search(spec.re);
      if (mIdx < 0) continue;
      const slice = html.slice(mIdx, mIdx + spec.len);
      const starM = slice.match(/<i[^>]*class=["'][^"']*a-icon-star[^"']*["'][^>]*>\s*<span[^>]*class=["']a-icon-alt["'][^>]*>([\s\S]*?)<\/span>/i)
        || slice.match(/<span[^>]*data-hook=["']rating-out-of-text["'][^>]*>([\s\S]*?)<\/span>/i);
      if (starM) {
        const r = parseStarVal(starM[1]);
        if (r != null) {
          rating = r;
          break;
        }
      }
    }
  }

  return { rating, reviews };
}

function extractDetailMap(html) {
  const map = {};
  // 1) Table rows: <th class="...prodDetSectionEntry...">Key</th><td class="...prodDetAttrValue...">Val</td>
  const trRegex = /<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi;
  let m;
  while ((m = trRegex.exec(html)) !== null) {
    const k = cleanText(m[1]).replace(/[:：]$/, '').toLowerCase();
    const v = cleanText(m[2]);
    if (k && v && !map[k]) map[k] = v;
  }
  // 2) Detail bullets: <li><span class="a-list-item"><span class="a-text-bold">Key :</span><span>Val</span></span></li>
  const bulletIdx = html.indexOf('id="detailBullets_feature_div"') >= 0
    ? html.indexOf('id="detailBullets_feature_div"')
    : html.indexOf('id="detailBulletsWrapper_feature_div"');
  if (bulletIdx >= 0) {
    const slice = html.slice(bulletIdx, bulletIdx + 35000);
    const liRegex = /<li[^>]*>\s*<span[^>]*class=["'][^"']*a-list-item[^"']*["'][^>]*>\s*<span[^>]*class=["'][^"']*a-text-bold[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>/gi;
    while ((m = liRegex.exec(slice)) !== null) {
      const k = cleanText(m[1]).replace(/\s*[:：]\s*$/g, '').trim().toLowerCase();
      const v = cleanText(m[2]);
      if (k && v && !map[k]) map[k] = v;
    }
  }
  return map;
}

function extractBsr(html) {
  const bsr = [];
  const seen = new Set();
  const anchors = [
    'Best Sellers Rank',
    'Bestsellers Rank',
    'Amazon Bestseller-Rang',
    'Bestseller-Rang',
    'Classement des meilleures ventes',
    'Posizione nella classifica Bestseller',
    'Clasificación en los más vendidos',
    'Amazon 売れ筋ランキング',
    'productDetails_detailBullets_sections1',
    'SalesRank'
  ];
  let searchSlice = '';
  for (const a of anchors) {
    const idx = html.indexOf(a);
    if (idx >= 0) {
      searchSlice += '\n' + html.slice(Math.max(0, idx - 100), idx + 5000);
      break;
    }
  }
  if (!searchSlice) return bsr;

  // Replace tags with pipe separators so each rank/category stays isolated
  // ★ 2026-12-05 P1 修复：支持法国站空格千分位（如 "1 234 en Cuisine et Maison"）及德/英/意/西千分位
  const text = cleanText(searchSlice.replace(/<\/?(?:li|tr|div|td|th)\b[^>]*>/gi, ' | '));
  const re = /(?:^|\||:|\))\s*(?:#|Nr\.?\s*|n[°º.]\s*)?(\d{1,3}(?:[.,\s]\d{3})+|\d+)\s+(?:in|en)\s+([^|(\n]{2,100})|(\d{1,3}(?:[.,\s]\d{3})+|\d+)位\s*(?:-\s*)?([^|(\n]{2,100})/gi;
  let m;
  while ((m = re.exec(text)) !== null) {
    const rankStr = m[1] || m[3];
    const rank = parseLocaleInt(rankStr);
    let cat = (m[2] || m[4] || '').replace(/\s*\((?:See|Siehe|Voir|Visualizza|Ver)[^)]*\).*$/i, '').trim();
    cat = cat.replace(/^[-:：\s]+|[-:：\s|]+$/g, '').trim();
    if (!rank || rank <= 0 || !cat || cat.length < 2) continue;
    if (/^\d+$/.test(cat) || /customer reviews/i.test(cat)) continue;
    const key = `${rank}::${cat}`;
    if (seen.has(key)) continue;
    seen.add(key);
    bsr.push({ rank, category: cat });
    if (bsr.length >= 4) break;
  }
  return bsr;
}

function extractWeightAndDims(detailMap) {
  let weight = null;
  let dims = null;

  const weightKeys = [
    'item weight', 'package weight', 'product weight',
    'artikelgewicht', 'paketgewicht', 'verpackungsgewicht',
    'poids de l\'article', 'peso articolo', 'peso del producto', '商品の重量'
  ];
  const dimKeys = [
    'package dimensions', 'product dimensions', 'item dimensions lxwxh', 'item dimensions',
    'verpackungsabmessungen', 'produktabmessungen',
    'dimensions du colis', 'dimensions du produit',
    'dimensioni prodotto', 'dimensioni del collo',
    'dimensiones del paquete', 'dimensiones del producto',
    '梱包サイズ', '製品サイズ'
  ];

  for (const k of weightKeys) {
    if (detailMap[k]) {
      const w = parseWeightGrams(detailMap[k]);
      if (w != null) { weight = w; break; }
    }
  }
  for (const k of dimKeys) {
    if (detailMap[k]) {
      const val = detailMap[k];
      const parts = val.split(';').map(s => s.trim()).filter(Boolean);
      for (const p of parts) {
        if (!weight) {
          const w = parseWeightGrams(p);
          if (w != null) weight = w;
        }
        if (!dims && /\d+.*x.*\d+/i.test(p)) {
          dims = p;
        }
      }
      if (!dims && parts.length) dims = parts[0];
      if (dims) break;
    }
  }
  return { weight, dims };
}

/* ★ 2026-12-18 各国 Amazon 自营 Merchant ID（卖家精灵与筛选器统一口径：自营 → fulfill='AMZ'、amazonSell=true） */
const AMAZON_SELF_MERCHANT_IDS = {
  uk: 'A3P5ROKL5A1OLE', de: 'A3JWKAKR8XB7XF', fr: 'A1X6FK5RDHNB96',
  it: 'A11IL2PNWYJU7H', es: 'A1AT7YVPFBWXBL', au: 'ANEGB3WVEVKZB',
  us: 'ATVPDKIKX0DER', jp: 'AN1VRQENFRJN5', ca: 'A3DWYIK6Y9EEQB'
};

/* ★ 2026-12-18 严格自营卖家名判定（审查 P2：拒绝 "Amazon Bargains Store" 之类以 Amazon 开头的第三方店铺名）：
 *   只接受 Amazon / Amazon.<域名> / Amazon EU S.a.r.L. / Amazon US / Amazon.com Services LLC 等官方形态。 */
function isAmazonSelfName(raw) {
  const t = cleanText(String(raw || '')).trim();
  if (!t) return false;
  if (/^amazon$/i.test(t)) return true;
  if (/^amazon\.(?:co\.uk|de|fr|it|es|com\.au|com|ca|co\.jp|nl|se|pl|sg|ae|sa|in|com\.mx|com\.br)$/i.test(t)) return true;
  if (/^amazon\.com\s+services/i.test(t)) return true;
  return /^amazon\s+(?:eu|us|uk|de|fr|it|es|jp|ca|nl|se|pl|sg|ae|sa|in|mx|br)(?:\s+(?:s\.a\.r\.l\.?|s\.à\s*r\.l\.?|services.*|logistics.*|export.*|retail.*))?$/i.test(t);
}

/* ★ 2026-12-18 提取父 ASIN（变体子页 BSR 缺失时用于父 ASIN 排名兜底） */
function extractParentAsin(html, asin) {
  const a = String(asin || '').trim().toUpperCase();
  const re1 = html.match(/"parentAsin"\s*:\s*"([A-Z0-9]{10})"/);
  const re2 = html.match(/data-parent-asin=["']([A-Z0-9]{10})["']/i);
  const re3 = html.match(/["']parentAsin["']\s*[:=]\s*["']([A-Z0-9]{10})["']/);
  const p = (re1 && re1[1]) || (re2 && re2[1]) || (re3 && re3[1]) || null;
  if (!p || !/^[A-Z0-9]{10}$/.test(p)) return null;
  if (a && p.toUpperCase() === a) return null;
  return p.toUpperCase();
}

function extractFulfillAndSeller(html, site) {
  let fulfill = null;
  let amazonSell = false;
  let mainSeller = null;
  let sellerId = null;
  const stLow = String(site || '').toLowerCase();

  const mid = html.match(/id=["']merchantID["'][^>]*value=["']([A-Z0-9]+)["']/i);
  if (mid) sellerId = mid[1];

  const odfFulfill = html.match(/offer-display-feature-name=["']desktop-fulfiller-info["'][\s\S]{0,600}?offer-display-feature-text-message[^>]*>([\s\S]*?)<\/(?:span|a|div)>/i);
  const odfMerchant = html.match(/offer-display-feature-name=["']desktop-merchant-info["'][\s\S]{0,600}?offer-display-feature-text-message[^>]*>([\s\S]*?)<\/(?:span|a|div)>/i);

  let shipsFrom = odfFulfill ? cleanText(odfFulfill[1]) : '';
  let soldBy = odfMerchant ? cleanText(odfMerchant[1]) : '';

  if (!shipsFrom || !soldBy) {
    const boxIdx = html.indexOf('id="tabular-buybox"') >= 0
      ? html.indexOf('id="tabular-buybox"')
      : html.indexOf('id="merchant-info"');
    if (boxIdx >= 0) {
      const slice = html.slice(Math.max(0, boxIdx - 200), boxIdx + 8000);
      if (!shipsFrom) {
        const shipsBlock = slice.match(/(?:Ships from|Dispatches from|Versandt durch|Expédié par|Spedito da|Envío desde|発送元)[\s\S]{0,600}?(?:tabular-buybox-text|offer-display-feature-text-message)[^>]*>([\s\S]*?)<\/(?:span|a|div)>/i);
        if (shipsBlock) shipsFrom = cleanText(shipsBlock[1]);
      }
      if (!soldBy) {
        const soldBlock = slice.match(/(?:Sold by|Verkauft von|Vendu par|Venduto da|Vendido por|販売元)[\s\S]{0,600}?(?:tabular-buybox-text|offer-display-feature-text-message)[^>]*>([\s\S]*?)<\/(?:span|a|div)>/i);
        if (soldBlock) soldBy = cleanText(soldBlock[1]);
      }
      if (!sellerId) {
        const sp = slice.match(/seller=([A-Z0-9]+)/i);
        if (sp) sellerId = sp[1];
      }
    }
  }

  if (soldBy) mainSeller = soldBy;
  /* ★ 2026-12-18 统一口径：亚马逊自营 → amazonSell=true 且 fulfill='AMZ'（原来是 'FBA'，与卖家精灵/筛选项「AMZ 自营」冲突）
   *   审查 P2：判定改用 isAmazonSelfName 严格匹配（拒绝 "Amazon xxx Store" 这类第三方店名） */
  const selfMid = AMAZON_SELF_MERCHANT_IDS[stLow] || null;
  if (isAmazonSelfName(soldBy)) {
    amazonSell = true;
  } else if (selfMid && sellerId && String(sellerId).toUpperCase() === selfMid) {
    amazonSell = true;
    mainSeller = 'Amazon';
  }
  if (amazonSell) {
    fulfill = 'AMZ';
  } else if (shipsFrom || soldBy) {
    fulfill = 'FBM';
  }

  if (!fulfill) {
    const mInfo = html.match(/<div[^>]*id=["']merchant-info["'][^>]*>([\s\S]*?)<\/div>/i);
    if (mInfo) {
      const txt = cleanText(mInfo[1]);
      if (/dispatched from and sold by amazon|ships from and sold by amazon|verkauf und versand durch amazon|expédié et vendu par amazon/i.test(txt)) {
        amazonSell = true;
        fulfill = 'AMZ';
        mainSeller = mainSeller || 'Amazon';
      } else if (/fulfilled by amazon|versand durch amazon|expédié par amazon/i.test(txt)) {
        fulfill = 'FBA';
      } else if (txt) {
        fulfill = 'FBM';
      }
    }
  }
  /* ★ 2026-12-18 兜底：shipsFrom 是 Amazon 但 soldBy 为空/未识别时按 FBA（第三方卖家，亚马逊配送）；
   *   自营判定已在上方通过 soldBy / sellerId 完成 */
  if (!amazonSell && fulfill === 'FBM' && isAmazonSelfName(shipsFrom)) fulfill = 'FBA';
  /* ★ 2026-12-18 自营但卖家名没匹配语种文案时：soldBy 为空但 sellerId 命中自营名单也已置为 AMZ */
  return { fulfill, amazonSell, mainSeller, sellerId };
}

function extractBullets(html) {
  const idx = html.indexOf('id="feature-bullets"');
  if (idx < 0) return [];
  const slice = html.slice(idx, idx + 15000);
  const out = [];
  const re = /<li[^>]*>\s*<span[^>]*class=["'][^"']*a-list-item[^"']*["'][^>]*>([\s\S]*?)<\/span>\s*<\/li>/gi;
  let m;
  while ((m = re.exec(slice)) !== null) {
    const t = cleanText(m[1]);
    if (!t || /make sure this fits|geben sie ihr modell ein/i.test(t)) continue;
    out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

function parseDetailHtml(html, asin, site) {
  if (!html || typeof html !== 'string' || html.length < 1000) return null;
  const title = extractTitle(html);
  const mainImage = extractMainImage(html);
  if (!title && !mainImage) return null;

  const detailMap = extractDetailMap(html);
  const brand = extractBrand(html, detailMap);
  const priceInfo = extractPrice(html, site);
  const { price, currency } = priceInfo;
  const { rating, reviews } = extractRatingAndReviews(html);
  const bsr = extractBsr(html);
  const { weight, dims } = extractWeightAndDims(detailMap);
  const { fulfill, amazonSell, mainSeller, sellerId } = extractFulfillAndSeller(html, site);
  const parentAsin = extractParentAsin(html, asin);
  const bullets = extractBullets(html);
  const aplus = /id=["']aplus["']|id=["']aplus_feature_div["']/i.test(html);
  /* ★ 2026-12-07 修(P2): 只在 #availability 附近 800 字符里找"不可售"文案 ——
     以前对整页 1.3MB HTML 跑正则, 既慢又会被页面其它区域的同款文案误判。 */
  const _availIdx = html.search(/id=["']availability["']/i);
  const _availSlice = _availIdx >= 0 ? cleanText(html.slice(_availIdx, _availIdx + 800)) : '';
  const unavailable = (price == null && !fulfill && /currently unavailable|out of stock|derzeit nicht verfügbar|nicht auf lager|actuellement indisponible|en rupture|attualmente non disponibile|non disponibile|no disponible|niet op voorraad/i.test(_availSlice));

  let firstAvailable = null;
  for (const k of ['date first available', 'release date', 'im angebot von amazon.de seit', 'date de mise en ligne', 'disponibile su amazon.it a partire dal', 'producto en amazon.es desde']) {
    if (detailMap[k]) { firstAvailable = detailMap[k]; break; }
  }

  const result = {
    asin: String(asin || '').toUpperCase(),
    site: String(site || 'us').toLowerCase(),
    title: title || null,
    mainImage: mainImage || null,
    brand: brand || null,
    price,
    currency,
    currencyMismatch: Boolean(priceInfo.currencyMismatch),
    ...(priceInfo.currencyMismatch ? {
      rawCurrency: priceInfo.rawCurrency,
      rawPrice: priceInfo.rawPrice
    } : {}),
    unavailable,
    rating,
    reviews,
    bsr,
    rankParent: bsr[0] ? bsr[0].rank : null,
    cat1: bsr[0] ? bsr[0].category : null,
    rankChild: bsr[1] ? bsr[1].rank : null,
    cat2: bsr[1] ? bsr[1].category : null,
    weight,
    dims,
    fulfill,
    amazonSell,
    mainSeller,
    sellerId,
    parentAsin,
    rankFromParent: false,
    aplus,
    bullets,
    firstAvailable,
    source: 'amazon-detail-html'
  };
  // ★ 2026-12-04 切断 V8 SlicedString 对 1.3MB 原始 HTML 的父串引用，防止大批量采集 OOM
  const detach = (v) => {
    if (typeof v === 'string') return Buffer.from(v, 'utf8').toString('utf8');
    if (Array.isArray(v)) return v.map(detach);
    if (v && typeof v === 'object') {
      const o = {};
      for (const k of Object.keys(v)) o[k] = detach(v[k]);
      return o;
    }
    return v;
  };
  return detach(result);
}

module.exports = {
  parseDetailHtml,
  parseWeightGrams,
  parseLocaleNumber,
  detectCurrency,
  extractPrice,
  extractBrand,
  extractRatingAndReviews,
  extractBsr,
  extractFulfillAndSeller,
  extractParentAsin,
  isAmazonSelfName,
  AMAZON_SELF_MERCHANT_IDS,
  SITE_CURRENCY
};
