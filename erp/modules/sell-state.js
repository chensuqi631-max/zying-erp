'use strict';
/**
 * sell-state.js —— 商品「可售状态」重算（纯函数，无 IO，可单测）
 *
 * 口径（三处调用必须一致）：
 *   · 遍历 item.bgByAccount = { 店铺缩写: { status: 'OK'|'RESTRICTED'|..., abbr, aid, name } }
 *   · status === 'OK' 的店铺算「可售店铺」，其缩写进 sellableStoreAbbrs
 *   · 店铺缩写 → 站点码（如 DE/GB）后去重进 sellableSites；sellableStoreCount = sellableSites.length
 *   · sellState：有可售站点 = 'sellable'；没有任何可售但存在明确记录 = 'unsellable'；完全没记录 = 'unknown'
 *
 * @param {object} bgByAccount  { abbr: { status, ... } }
 * @param {(abbr:string)=>string|null} siteOfAbbrCode  店铺缩写 → 站点码
 * @param {boolean} [hasDefinitive] 是否"有明确检测结果"（默认按 bgByAccount 非空判断）
 */
function computeSellState(bgByAccount, siteOfAbbrCode, hasDefinitive) {
  const by = (bgByAccount && typeof bgByAccount === 'object') ? bgByAccount : {};
  const keys = Object.keys(by);
  const okAbbrs = [];
  const okSites = [];
  for (const ab of keys) {
    const rec = by[ab] || {};
    if (String(rec.status || '').toUpperCase() !== 'OK') continue;
    const abU = String(ab || '').toUpperCase();
    okAbbrs.push(abU);
    let sc = null;
    try { sc = siteOfAbbrCode ? siteOfAbbrCode(abU) : null; } catch (e) { sc = null; }
    if (sc && okSites.indexOf(sc) < 0) okSites.push(sc);
  }
  const definitive = (hasDefinitive === undefined) ? (keys.length > 0) : !!hasDefinitive;
  return {
    sellableStoreAbbrs: okAbbrs,
    sellableSites: okSites,
    sellableStoreCount: okSites.length,
    sellState: okSites.length ? 'sellable' : (definitive ? 'unsellable' : 'unknown'),
  };
}

/** 把重算结果写回 item（原地修改并返回 item，方便 Object.assign 之外的调用风格） */
function applySellState(item, siteOfAbbrCode, hasDefinitive) {
  const st = computeSellState(item && item.bgByAccount, siteOfAbbrCode, hasDefinitive);
  if (item && typeof item === 'object') Object.assign(item, st);
  return st;
}

module.exports = { computeSellState, applySellState };
