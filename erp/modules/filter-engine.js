'use strict';

/**
 * 采集筛选归因与辅助工具（独立纯函数模块，支持直接单元测试）。
 */
function explainCollectFilterReject(item, filter, deps) {
  if (!filter || !Object.keys(filter).length) return 'none';
  const d = deps || {};
  const rankParentOf = d.rankParentOf || ((x) => (x && x.rankParent != null ? Number(x.rankParent) : null));
  const parseMoneyText = d.parseMoneyText || ((v) => { const n = Number(v); return Number.isFinite(n) ? n : null; });
  const catMatchText = d.catMatchText || ((x) => String((x && (x.category || x.cat1)) || '').toLowerCase());
  const itemMatchesBadge = d.itemMatchesBadge || (() => false);

  const f = filter;
  if (f.fulfill === 'AMZ' && !item.amazonSell) return 'fulfill_amz';
  if (f.fulfill && f.fulfill !== 'AMZ' && item.fulfill && item.fulfill !== f.fulfill) return 'fulfill_mismatch';
  if (f.rankMin != null || f.rankMax != null) {
    const bigR = rankParentOf(item);
    if (bigR == null) return 'rank_missing';
    if (f.rankMin != null && bigR < f.rankMin) return 'rank_min';
    if (f.rankMax != null && bigR > f.rankMax) return 'rank_max';
  }
  const pr = (typeof item.price === 'number') ? item.price : parseMoneyText(item.price, item.site);
  if (f.priceMin != null && !(pr != null && pr >= f.priceMin)) return pr == null ? 'price_missing' : 'price_min';
  if (f.priceMax != null && !(pr != null && pr <= f.priceMax)) return pr == null ? 'price_missing' : 'price_max';
  const rt = (typeof item.rating === 'number') ? item.rating : parseFloat(String(item.rating || '').match(/[\d.]+/)?.[0]);
  if (f.ratingMin != null && !(rt != null && rt >= f.ratingMin)) return 'rating';
  if (f.ratingMax != null && !(rt != null && rt <= f.ratingMax)) return 'rating';
  /* ★ 2026-12-07 修(P2, 对齐 AGENTS.md 规则): reviews 未采到是 null/空, 不能当成 0 处理 ——
     那样"评论数 ≤ N"的排除条件会把没数据的商品全部放行, 而"≥ N"又会全判死。 */
  const rv = (item.reviews == null || item.reviews === '') ? null : Number(item.reviews);
  const rvNum = Number.isFinite(rv) ? rv : null;
  if ((f.reviewsMin != null || f.reviewsMax != null) && rvNum == null) return 'reviews_missing';
  if (f.reviewsMin != null && !(rvNum >= f.reviewsMin)) return 'reviews';
  if (f.reviewsMax != null && !(rvNum <= f.reviewsMax)) return 'reviews';
  if (f.china === true && item.chinaSeller !== true) return 'china_seller';
  if (f.hasRankOnly === true && rankParentOf(item) == null) return 'rank_missing';
  if (f.sites && f.sites.length && item.site && !f.sites.includes(item.site)) return 'site_mismatch';
  if (f.site && item.site && item.site !== f.site) return 'site_mismatch';
  if (f.categoryNot && f.categoryNot.length) {
    const c = catMatchText(item);
    if (f.categoryNot.some((k) => c.includes(String(k).toLowerCase()))) return 'category_not';
  }
  if (f.badgeNot && f.badgeNot.length && f.badgeNot.some((b) => itemMatchesBadge(item, b))) return 'badge_not';
  return 'other_filter';
}

/**
 * 多链接采集时剥离 filter.sites / filter.site，避免默认站点勾选误杀 FR/UK/IT/ES 链接。
 */
function stripSiteFilterForLinks(filter) {
  if (!filter || typeof filter !== 'object') return {};
  const out = Object.assign({}, filter);
  delete out.sites;
  delete out.site;
  return out;
}

function mergeCountMap(dst, src) {
  if (!dst || !src || typeof src !== 'object') return dst;
  for (const [k, v] of Object.entries(src)) {
    dst[k] = (dst[k] || 0) + (Number(v) || 0);
  }
  return dst;
}

module.exports = {
  explainCollectFilterReject,
  stripSiteFilterForLinks,
  mergeCountMap,
};
