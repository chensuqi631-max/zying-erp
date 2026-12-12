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
  if (/£|GBP/i.test(s)) return 'GBP';
  if (/€|EUR/i.test(s)) return 'EUR';
  if (/¥|￥|JPY/i.test(s)) return 'JPY';
  if (/CA\$|CAD/i.test(s)) return 'CAD';
  if (/AU\$|A\$|AUD/i.test(s)) return 'AUD';
  if (/\$|USD/i.test(s)) return SITE_CURRENCY[String(site || '').toLowerCase()] || 'USD';
  return SITE_CURRENCY[String(site || '').toLowerCase()] || 'USD';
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
  const byline = html.match(/<a[^>]*id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/a>/i)
    || html.match(/<span[^>]*id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/span>/i);
  if (byline) {
    let b = cleanText(byline[1]);
    b = b
      .replace(/^Visit the\s+/i, '')
      .replace(/\s+Store$/i, '')
      .replace(/^Brand:\s*/i, '')
      .replace(/^Besuchen Sie den\s+/i, '')
      .replace(/-Store$/i, '')
      .replace(/^Marke:\s*/i, '')
      .replace(/^Visiter la boutique\s+/i, '')
      .replace(/^Marque\s*:\s*/i, '')
      .replace(/^Visita la tienda de\s+/i, '')
      .replace(/^Marca\s*:\s*/i, '')
      .replace(/^Visita lo Store di\s+/i, '')
      .replace(/^ブランド:\s*/i, '')
      .trim();
    if (b) return b;
  }
  for (const k of ['brand', 'marke', 'marque', 'marca', 'ブランド', 'manufacturer']) {
    if (detailMap[k]) return detailMap[k];
  }
  return null;
}

function extractPrice(html, site) {
  /* ★ 2026-12-12 首选 Amazon 自己的无障碍价格标签（完整带小数，如 "£19.99"）：
   *   页面结构变体多（a-price-whole 里嵌 a-price-decimal、fraction 可能缺失），
   *   这个标签最稳定，先取它。 */
  const apexLbl = html.match(/id=["']apex-pricetopay-accessibility-label["'][^>]*>([\s\S]*?)<\/span>/i);
  if (apexLbl) {
    const txt = cleanText(apexLbl[1]);
    /* 标签里可能带 "with 15 percent savings" 之类的附加数字 → 只取第一个价格形态的数字 */
    const numM = txt.match(/[0-9]+(?:[.,][0-9]{1,2})?/);
    const v = parseLocaleNumber(numM ? numM[0] : txt);
    if (v != null && v > 0) return { price: v, currency: detectCurrency(txt, site) };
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
        return { price: val, currency: detectCurrency(txt, site) };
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
        return { price: val, currency: detectCurrency(sym ? cleanText(sym[1]) : '', site) };
      }
    }
    /* 只有 whole 没有 fraction：再看 a-price 整块的可见文本（例如 "12.99" 在一个 span 里） */
    if (whole) {
      const priceBlock = slice.match(/<span[^>]*class=["'][^"']*\ba-price\b(?!-)[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
      const rawTxt = cleanText(priceBlock ? priceBlock[1] : whole[1]);
      const val2 = parseLocaleNumber(rawTxt);
      if (val2 != null && val2 > 0) {
        return { price: val2, currency: detectCurrency(sym ? cleanText(sym[1]) : rawTxt, site) };
      }
    }
  }
  // ★ 2026-12-05 P1 修复：先判定缺货/不可售，避免全页 JSON 兜底误抓推荐轮播里无关商品的 priceAmount
  const outOfStockIdx = html.indexOf('id="availability"') >= 0 ? html.indexOf('id="availability"') : html.indexOf("id='availability'");
  const availSlice = outOfStockIdx >= 0 ? cleanText(html.slice(outOfStockIdx, outOfStockIdx + 800)) : '';
  const isUnavailable = /currently unavailable|out of stock|derzeit nicht verfügbar|nicht auf lager|actuellement indisponible|en rupture|attualmente non disponibile|non disponibile|no disponible|niet op voorraad/i.test(availSlice);
  if (isUnavailable) {
    return { price: null, currency: SITE_CURRENCY[String(site || '').toLowerCase()] || 'USD' };
  }
  /* ★ 2026-11-28 兜底: twister 隐藏价格 / 限定 BuyBox 区域 JSON priceAmount / 跟卖最低价 (olp_feature_div) */
  const twister = html.match(/id=["']twister-plus-price-data-price["'][^>]*value=["']([0-9.,]+)["']/i);
  if (twister) {
    const val = parseLocaleNumber(twister[1]);
    if (val != null && val > 0) {
      const unit = html.match(/id=["']twister-plus-price-data-price-unit["'][^>]*value=["']([^"']+)["']/i);
      return { price: val, currency: detectCurrency(unit ? unit[1] : '', site) };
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
        return { price: val, currency: (curM && curM[1]) || (SITE_CURRENCY[String(site || '').toLowerCase()] || 'USD') };
      }
    }
  }
  const olpIdx = html.indexOf('id="olp_feature_div"') >= 0 ? html.indexOf('id="olp_feature_div"') : html.indexOf("id='olp_feature_div'");
  if (olpIdx >= 0) {
    const olpSlice = cleanText(html.slice(olpIdx, olpIdx + 1500));
    const olpM = olpSlice.match(/([£€$¥]|EUR|GBP|USD|AUD|CAD|JPY)\s*([0-9]+(?:[.,][0-9]{1,2})?)|([0-9]+(?:[.,][0-9]{1,2})?)\s*([£€$¥]|EUR|GBP|USD|AUD|CAD|JPY)/);
    if (olpM) {
      const numStr = olpM[2] || olpM[3];
      const symStr = olpM[1] || olpM[4] || '';
      const val = parseLocaleNumber(numStr);
      if (val != null && val > 0) return { price: val, currency: detectCurrency(symStr, site) };
    }
  }
  return { price: null, currency: SITE_CURRENCY[String(site || '').toLowerCase()] || 'USD' };
}

function extractRatingAndReviews(html) {
  let rating = null;
  let reviews = null;
  const acrPop = html.match(/<span[^>]*id=["']acrPopover["'][^>]*title=["']([^"']+)["']/i)
    || html.match(/<i[^>]*class=["'][^"']*a-icon-star[^"']*["'][^>]*>\s*<span[^>]*class=["']a-icon-alt["'][^>]*>([\s\S]*?)<\/span>/i);
  if (acrPop) {
    const txt = cleanText(acrPop[1]);
    const m = txt.match(/(\d+(?:[.,]\d+)?)/);
    if (m) {
      const r = parseLocaleNumber(m[1]);
      if (r != null && r > 0 && r <= 5) rating = r;
    }
  }
  const revMatch = html.match(/<span[^>]*id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i)
    || html.match(/<span[^>]*data-hook=["']total-review-count["'][^>]*>([\s\S]*?)<\/span>/i)
    || html.match(/id=["']acrCustomerReviewLink["'][^>]*aria-label=["']([^"']+)["']/i)
    || html.match(/"totalReviewCount"\s*:\s*(\d+)/i);
  if (revMatch) {
    const n = parseLocaleInt(cleanText(revMatch[1]));
    if (n != null && n >= 0) reviews = n;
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
    'Amazon Bestseller-Rang',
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

function extractFulfillAndSeller(html) {
  let fulfill = null;
  let amazonSell = false;
  let mainSeller = null;
  let sellerId = null;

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
  if (/^amazon(?:\.|$|\s)/i.test(soldBy)) {
    amazonSell = true;
    fulfill = 'FBA';
  } else if (/^amazon(?:\.|$|\s)/i.test(shipsFrom)) {
    fulfill = 'FBA';
  } else if (shipsFrom || soldBy) {
    fulfill = 'FBM';
  }

  if (!fulfill) {
    const mInfo = html.match(/<div[^>]*id=["']merchant-info["'][^>]*>([\s\S]*?)<\/div>/i);
    if (mInfo) {
      const txt = cleanText(mInfo[1]);
      if (/dispatched from and sold by amazon|ships from and sold by amazon|verkauf und versand durch amazon|expédié et vendu par amazon/i.test(txt)) {
        amazonSell = true;
        fulfill = 'FBA';
        mainSeller = mainSeller || 'Amazon';
      } else if (/fulfilled by amazon|versand durch amazon|expédié par amazon/i.test(txt)) {
        fulfill = 'FBA';
      } else if (txt) {
        fulfill = 'FBM';
      }
    }
  }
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
  const { price, currency } = extractPrice(html, site);
  const { rating, reviews } = extractRatingAndReviews(html);
  const bsr = extractBsr(html);
  const { weight, dims } = extractWeightAndDims(detailMap);
  const { fulfill, amazonSell, mainSeller, sellerId } = extractFulfillAndSeller(html);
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

module.exports = { parseDetailHtml, parseWeightGrams, parseLocaleNumber };
