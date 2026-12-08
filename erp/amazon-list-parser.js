'use strict';

/**
 * Universal Amazon product listing page HTML parser.
 * Adapts to:
 *  - Search / Storefront / Brand pages (/s?k=..., /s?me=..., /s?rh=...)
 *  - Best Sellers / New Releases / Movers & Shakers / Most Wished For (/gp/bestsellers, /zgbs, etc., including 31-50 lazy items in data-client-recs-list)
 *  - Category / Department / Deals / Brand Store pages (/b?node=..., /gp/goldbox, /stores/...)
 */

const SITE_CURRENCY = {
  us: 'USD', com: 'USD',
  uk: 'GBP', 'co.uk': 'GBP',
  de: 'EUR', fr: 'EUR', it: 'EUR', es: 'EUR', nl: 'EUR', be: 'EUR',
  ca: 'CAD', au: 'AUD', jp: 'JPY', sg: 'SGD', ae: 'AED', sa: 'SAR', mx: 'MXN', br: 'BRL', in: 'INR'
};

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function parsePriceText(raw, site) {
  const curMap = { '£': 'GBP', '$': 'USD', '€': 'EUR', '¥': 'JPY', '￥': 'JPY', 'CA$': 'CAD', 'A$': 'AUD' };
  const st = String(site || 'de').toLowerCase();
  let currency = SITE_CURRENCY[st] || null;
  const pt = decodeHtml(raw);
  if (!pt) return { price: null, currency };
  let hasCurrency = false;
  for (const sym of Object.keys(curMap)) {
    if (pt.includes(sym)) {
      currency = sym === '$' ? (SITE_CURRENCY[st] || 'USD') : curMap[sym];
      hasCurrency = true;
      break;
    }
  }
  if (!hasCurrency && !/(?:GBP|EUR|USD|CAD|AUD|JPY)/i.test(pt) && !/[.,]\d{1,2}\b/.test(pt)) {
    return { price: null, currency };
  }
  let s = pt.replace(/[^\d.,]/g, '');
  if (!s) return { price: null, currency };
  if (s.includes('.') && s.includes(',')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    const parts = s.split(',');
    s = (parts.length === 2 && parts[1].length <= 2) ? (parts[0] + '.' + parts[1]) : s.replace(/,/g, '');
  }
  const n = Number(s);
  return { price: (Number.isFinite(n) && n > 0) ? n : null, currency };
}

function parseClientRecsList(html) {
  const out = [];
  const re = /data-client-recs-list=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    try {
      const arr = JSON.parse(decodeHtml(m[1]));
      if (Array.isArray(arr)) {
        for (const item of arr) {
          const asin = String((item && (item.id || item.asin)) || '').trim().toUpperCase();
          if (!/^[A-Z0-9]{10}$/.test(asin)) continue;
          const rankRaw = item.metadataMap && item.metadataMap['render.zg.rank'];
          const zgRank = rankRaw != null && /^\d+$/.test(String(rankRaw)) ? Number(rankRaw) : null;
          out.push({ asin, zgRank });
        }
      }
    } catch (_) {}
  }
  return out;
}

function extractListAsins(html) {
  const s = String(html || '');
  const out = [];
  const seen = new Set();
  const add = (a) => {
    const asin = String(a || '').trim().toUpperCase();
    if (/^[A-Z0-9]{10}$/.test(asin) && !seen.has(asin)) {
      seen.add(asin);
      out.push(asin);
    }
  };

  // 1) Standard data-asin (Search, Storefront, Brand, BestSellers 1-30)
  let m;
  const reDataAsin = /data-asin=["']([A-Z0-9]{10})["']/gi;
  while ((m = reDataAsin.exec(s)) !== null) add(m[1]);

  // 2) Best Sellers / New Releases / Movers & Shakers lazy items (31-50)
  for (const rec of parseClientRecsList(s)) add(rec.asin);

  // 3) P13N metadata attributes
  const reP13n = /data-p13n-asin-metadata=["']([^"']+)["']/gi;
  while ((m = reP13n.exec(s)) !== null) {
    try {
      const obj = JSON.parse(decodeHtml(m[1]));
      if (obj && obj.asin) add(obj.asin);
    } catch (_) {}
  }

  // 4) Fallback for Brand Stores / Deals / Category pages without data-asin
  if (out.length < 5) {
    const reDp = /\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#"']|$)/gi;
    while ((m = reDp.exec(s)) !== null) add(m[1]);
    const reJsonAsin = /"asin"\s*:\s*"([A-Z0-9]{10})"/gi;
    while ((m = reJsonAsin.exec(s)) !== null) add(m[1]);
  }

  return out;
}

function extractListCards(html, site) {
  const s = String(html || '');
  const st = String(site || 'de').toLowerCase();
  const cards = new Map();

  const mergeCard = (asin, patch) => {
    const a = String(asin || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(a)) return;
    const prev = cards.get(a) || { title: null, mainImage: null, image: null, price: null, currency: SITE_CURRENCY[st] || null, rating: null, reviews: null, zgRank: null };
    if (patch.title && !prev.title) prev.title = patch.title;
    if (patch.mainImage && !prev.mainImage) { prev.mainImage = patch.mainImage; prev.image = patch.mainImage; }
    if (patch.price != null && prev.price == null) { prev.price = patch.price; prev.currency = patch.currency || prev.currency; }
    if (patch.rating != null && prev.rating == null) prev.rating = patch.rating;
    if (patch.reviews != null && prev.reviews == null) prev.reviews = patch.reviews;
    if (patch.zgRank != null && prev.zgRank == null) prev.zgRank = patch.zgRank;
    if (prev.title || prev.mainImage || prev.price != null || prev.zgRank != null) {
      cards.set(a, prev);
    }
  };

  // Pass 1: Split by data-asin (works for /s search/storefront AND #gridItemRoot in Best Sellers)
  const parts = s.split(/data-asin=["']([A-Z0-9]{10})["']/i);
  for (let i = 1; i < parts.length; i += 2) {
    const asin = parts[i];
    const blk = (parts[i + 1] || '').slice(0, 14000);
    if (!blk || blk.length < 40) continue;

    const imgM = blk.match(/<img[^>]+class=["'][^"']*s-image[^"']*["'][^>]+src=["']([^"']+)["']/i)
      || blk.match(/<img[^>]+src=["'](https:\/\/m\.media-amazon\.com\/images\/I\/[^"']+)["']/i)
      || blk.match(/src=["'](https:\/\/images-[^"']+\/images\/I\/[^"']+)["']/i);

    const titleM = blk.match(/<h2[^>]*>[\s\S]*?<span[^>]*>([^<]{4,300})<\/span>/i)
      || blk.match(/class=["'][^"']*p13n-sc-css-line-clamp[^"']*["'][^>]*>([^<]{4,300})<\/div>/i)
      || blk.match(/class=["'][^"']*p13n-sc-truncate[^"']*["'][^>]*>([^<]{4,300})</i)
      || blk.match(/alt=["']([^"']{6,300})["']/i);

    const priceM = blk.match(/class=["'][^"']*p13n-sc-price[^"']*["'][^>]*>([^<]{1,28})<\/span>/i)
      || blk.match(/<span[^>]*class=["'][^"']*a-price[^"']*["'][^>]*>[\s\S]{0,120}?<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]{1,28})<\/span>/i)
      || blk.match(/<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]{0,10}[£€$¥￥][^<]{1,20})<\/span>/i);

    const ratM = blk.match(/([0-5](?:[.,][0-9])?)\s*(?:out of 5|von 5|sur 5|su 5|de 5|stars|Sternen|étoiles|stelle|estrellas)/i);
    const revM = blk.match(/a-size-base s-underline-text[^>]*>\s*\(?([0-9,.]+)\)?\s*</i)
      || blk.match(/aria-label=["'][^"']*stars?["'][\s\S]{0,200}?<span[^>]*class=["']a-size-small["'][^>]*>([0-9,.]+)<\/span>/i);

    const zgM = blk.match(/class=["'][^"']*zg-bdg-text[^"']*["'][^>]*>#?(\d+)<\/span>/i);
    const { price, currency } = priceM ? parsePriceText(priceM[1], st) : { price: null, currency: SITE_CURRENCY[st] || null };

    mergeCard(asin, {
      title: titleM ? decodeHtml(titleM[1]) : null,
      mainImage: imgM ? decodeHtml(imgM[1]) : null,
      price,
      currency,
      rating: ratM ? Number(String(ratM[1]).replace(',', '.')) : null,
      reviews: revM ? Number(String(revM[1]).replace(/[^\d]/g, '')) : null,
      zgRank: zgM ? Number(zgM[1]) : null
    });
  }

  // Pass 2: Best Sellers / New Releases lazy items from data-client-recs-list
  for (const rec of parseClientRecsList(s)) {
    mergeCard(rec.asin, { zgRank: rec.zgRank });
  }

  // Pass 3: Fallback for Deals / Brand Store / Category cards using /dp/ASIN without data-asin
  if (cards.size < 3) {
    const dpParts = s.split(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#"']|$)/i);
    for (let i = 1; i < dpParts.length; i += 2) {
      const asin = dpParts[i];
      if (cards.has(String(asin).toUpperCase())) continue;
      const blk = (dpParts[i + 1] || '').slice(0, 4000);
      const imgM = blk.match(/src=["'](https:\/\/m\.media-amazon\.com\/images\/I\/[^"']+)["']/i);
      const priceM = blk.match(/<span[^>]*class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]{1,28})<\/span>/i);
      const { price, currency } = priceM ? parsePriceText(priceM[1], st) : { price: null, currency: SITE_CURRENCY[st] || null };
      if (imgM || price != null) {
        mergeCard(asin, { mainImage: imgM ? decodeHtml(imgM[1]) : null, price, currency });
      }
    }
  }

  return cards;
}

function buildPageUrl(baseUrl, pageNum) {
  const base = String(baseUrl || '').trim();
  const p = Number(pageNum) || 1;
  if (p <= 1) return base;
  const isZg = /\/(?:gp\/(?:bestsellers|new-releases|movers-and-shakers|most-wished-for)|zgbs|Best-Sellers)/i.test(base);
  const param = isZg ? 'pg=' + p : 'page=' + p;
  if (isZg && /[?&]pg=\d+/i.test(base)) return base.replace(/([?&])pg=\d+/i, '$1pg=' + p);
  if (!isZg && /[?&]page=\d+/i.test(base)) return base.replace(/([?&])page=\d+/i, '$1page=' + p);
  return base + (base.includes('?') ? '&' : '?') + param;
}

const CHALLENGE_RE = /captcha|Robot Check|api-services-support|Sicherheitsüberprüfung|Bitte bestätigen|Inserisci i caratteri|validateCaptcha/i;

function detectPagination(html) {
  const s = String(html || '');
  const isChallenge = CHALLENGE_RE.test(s);
  let hasNext = null;
  const nextTagM = s.match(/<(?:a|span|li)\b[^>]*\bs-pagination-next\b[^>]*>/i);
  if (nextTagM) {
    const tag = nextTagM[0];
    const disabled = /\bs-pagination-disabled\b/i.test(tag) || /\baria-disabled\s*=\s*["']true["']/i.test(tag);
    hasNext = !disabled;
  }
  let pageNo = null;
  const selM = s.match(/<(?:span|a|li)\b[^>]*\bs-pagination-selected\b[^>]*>\s*(\d+)\s*</i)
    || s.match(/<(?:span|a|li)\b[^>]*\baria-current\s*=\s*["']page["'][^>]*>\s*(\d+)\s*</i);
  if (selM) pageNo = Number(selM[1]);

  let pageMax = null;
  const rePageNum = /<(?:span|a|li)\b[^>]*\bs-pagination-item\b[^>]*>\s*(\d+)\s*<\/(?:span|a|li)>/gi;
  let pm;
  while ((pm = rePageNum.exec(s)) !== null) {
    const n = Number(pm[1]);
    if (Number.isFinite(n) && n > 0 && (pageMax == null || n > pageMax)) pageMax = n;
  }
  if (pageNo != null && (pageMax == null || pageNo > pageMax)) pageMax = pageNo;

  return { isChallenge, hasNext, pageNo, pageMax };
}

module.exports = {
  extractListAsins,
  extractListCards,
  parseClientRecsList,
  buildPageUrl,
  detectPagination
};
