'use strict';

/**
 * 采集记录归并与去重模块：保证「1 次任务 = 1 条记录，记录包含单次全部商品」。
 */
function mergeOrInsertReport(collectReports, rep, opts) {
  const o = opts || {};
  const at = o.at || new Date().toISOString().replace('T', ' ').slice(0, 19);
  const runIdNow = (rep && rep.runId) || o.runId || null;
  const maxReports = Number(o.maxReports) > 0 ? Number(o.maxReports) : 300;
  const mergeWindowMs = Number(o.mergeWindowMs) || 0;
  const asinsList = Array.isArray(o.asins) ? [...new Set(o.asins)] : [];

  // ① 同 runId 严格合并为 1 条记录
  if (runIdNow) {
    const existIdx = collectReports.findIndex((x) => x && x.runId && String(x.runId) === String(runIdNow));
    if (existIdx >= 0) {
      const old = collectReports[existIdx];
      const mergedAsins = [...new Set([].concat(old.asins || [], asinsList))];
      const next = Object.assign({}, old, rep, {
        id: old.id,
        runId: old.runId,
        at: old.at,
        updatedAt: at,
        fromUtc: old.fromUtc || (rep && rep.fromUtc) || old.at,
        toUtc: (rep && rep.toUtc) || at,
        asins: mergedAsins,
        summary: Object.assign(
          {},
          old.summary || {},
          (rep && rep.summary) || {},
          mergedAsins.length
            ? { productCount: Math.max(mergedAsins.length, Number((rep && rep.summary && rep.summary.productCount) || 0)) }
            : {}
        ),
      });
      collectReports[existIdx] = next;
      return { record: next, merged: true, list: collectReports };
    }
  }

  // ② 短时间窗合并（兼容无 runId 的旧路径）
  const prev = collectReports[0];
  const canMerge = mergeWindowMs > 0 && prev && prev.at
    && (Date.now() - new Date(prev.at.replace(' ', 'T') + 'Z').getTime() < mergeWindowMs);
  if (canMerge) {
    const mergedAsins = [...new Set([].concat(prev.asins || [], asinsList))];
    collectReports[0] = Object.assign({}, prev, rep, { at: prev.at, updatedAt: at, id: prev.id, asins: mergedAsins });
    return { record: collectReports[0], merged: true, list: collectReports };
  }

  const r = Object.assign({
    id: 'R-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
    at,
    mode: '',
    name: '采集',
    filters: '无过滤',
    fromUtc: at,
    toUtc: at,
    summary: {},
    shops: [],
    brands: [],
    errors: [],
  }, rep);
  if (!r.fromUtc) r.fromUtc = r.at;
  if (!r.toUtc) r.toUtc = r.at;
  if (!r.runId && runIdNow) r.runId = runIdNow;
  if (asinsList.length) r.asins = asinsList;
  collectReports.unshift(r);
  const trimmed = collectReports.slice(0, maxReports);
  return { record: r, merged: false, list: trimmed };
}

/**
 * 合并「按商品时间聚类的历史批次」与「按任务落盘的报告」：
 * 使用区间重叠 + runId 去重，避免长任务被拆出重复行。
 */
function dedupeCollectLogs(batchLogs, repRows, toMs) {
  const wins = (repRows || []).map((r) => [toMs(r.fromUtc) - 60000, toMs(r.toUtc) + 60000]);
  const batchKeep = (batchLogs || []).filter((l) => {
    const lf = toMs(l.from);
    const lt = toMs(l.to || l.from);
    return !wins.some((w) => lt >= w[0] && lf <= w[1]);
  });
  const seenRepRun = new Set();
  const uniqReps = (repRows || []).filter((r) => {
    if (!r.runId) return true;
    if (seenRepRun.has(r.runId)) return false;
    seenRepRun.add(r.runId);
    return true;
  });
  return batchKeep.concat(uniqReps).sort((a, z) => ((a.at || a.from || '') < (z.at || z.from || '') ? 1 : -1));
}

module.exports = {
  mergeOrInsertReport,
  dedupeCollectLogs,
};
