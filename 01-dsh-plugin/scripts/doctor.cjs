'use strict';
/**
 * 搞薯条跨设备环境体检脚本（供 AI Agent 或人工在新电脑安装后一键诊断）
 * 用法：
 *   node 01-dsh-plugin/scripts/doctor.cjs         # 人类可读诊断报告
 *   node 01-dsh-plugin/scripts/doctor.cjs --json  # 供 AI Agent 解析的 JSON 报告
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');

const JSON_OUT = process.argv.includes('--json');
const PLUGIN_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PLUGIN_DIR, '..');
const EXT_DIR = path.join(REPO_ROOT, '02-browser-extension');
const DATA_DIR = process.env.ZYING_DATA || path.join(os.homedir(), '.zying-erp', 'data');
const ERP_URL = process.env.ERP_URL || 'http://127.0.0.1:3088';

const KNOWN_SS_IDS = [
  { id: 'ecanjpklimgeijdcdpdfoooofephbbln', store: 'Edge 商店版' },
  { id: 'lnbmbgocenenhhhdojdielgnmeflbnfb', store: 'Chrome 商店版' },
];

function getJson(urlStr, timeoutMs = 4000) {
  return new Promise((resolve) => {
    const u = new URL(urlStr);
    const req = http.get({ hostname: u.hostname, port: u.port, path: u.pathname + u.search, timeout: timeoutMs }, (res) => {
      let d = '';
      res.on('data', (c) => d += c);
      res.on('end', () => {
        try { resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data: JSON.parse(d) }); }
        catch { resolve({ ok: false, status: res.statusCode, raw: d.slice(0, 120) }); }
      });
    });
    req.on('error', (e) => resolve({ ok: false, error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'TIMEOUT' }); });
  });
}

function findBrowserExe() {
  const localApp = process.env.LOCALAPPDATA || '';
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  const cands = [
    { name: 'Edge', path: path.join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'Edge', path: path.join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'Edge', path: path.join(localApp, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { name: 'Chrome', path: path.join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { name: 'Chrome', path: path.join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { name: 'Chrome', path: path.join(localApp, 'Google', 'Chrome', 'Application', 'chrome.exe') },
  ];
  return cands.find((c) => { try { return fs.existsSync(c.path); } catch { return false; } }) || null;
}

function findInstalledSellerSprite() {
  const localApp = process.env.LOCALAPPDATA || '';
  const roots = [
    path.join(localApp, 'Microsoft', 'Edge', 'User', 'Default', 'Extensions'),
    path.join(localApp, 'Microsoft', 'Edge', 'User Data', 'Default', 'Extensions'),
    path.join(localApp, 'Google', 'Chrome', 'User Data', 'Default', 'Extensions'),
  ];
  const found = [];
  for (const r of roots) {
    for (const s of KNOWN_SS_IDS) {
      try {
        if (fs.existsSync(path.join(r, s.id))) found.push({ id: s.id, store: s.store, dir: path.join(r, s.id) });
      } catch {}
    }
  }
  return found;
}

(async () => {
  const checks = [];
  const add = (id, status, detail, fix) => checks.push({ id, status, detail, fix: fix || null });

  // 1. Node version >= 22.5.0
  const [maj, min] = process.versions.node.split('.').map(Number);
  const nodeOk = maj > 22 || (maj === 22 && min >= 5);
  add('node_version', nodeOk ? 'ok' : 'fail', `Node v${process.versions.node}`, nodeOk ? null : '请安装 Node.js >= 22.5.0（或使用 DSH 自带 Electron Node）');

  // 2. Data dir
  let dataOk = false;
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); dataOk = fs.existsSync(DATA_DIR); } catch {}
  add('data_dir', dataOk ? 'ok' : 'fail', DATA_DIR, dataOk ? null : '无法创建数据目录，请检查磁盘权限');

  // 3. Extension dir
  const extOk = fs.existsSync(path.join(EXT_DIR, 'manifest.json'));
  add('extension_dir', extOk ? 'ok' : 'fail', EXT_DIR, extOk ? null : '缺少 02-browser-extension/manifest.json');

  // 4. Browser binary
  const browser = findBrowserExe();
  add('browser_exe', browser ? 'ok' : 'fail', browser ? `${browser.name}: ${browser.path}` : '未找到 Edge/Chrome', browser ? null : '请安装 Microsoft Edge 或 Google Chrome');

  // 5. DSH profile registration
  const dshProfile = path.join(os.homedir(), '.dsh', 'profiles', 'desktop');
  const dshPkgPath = path.join(dshProfile, 'package.json');
  const dshLink = path.join(dshProfile, 'node_modules', 'zying-erp');
  if (fs.existsSync(dshProfile)) {
    let regOk = false;
    try {
      const pkg = JSON.parse(fs.readFileSync(dshPkgPath, 'utf8'));
      const hasBundle = Array.isArray(pkg?.dsh?.profile?.bundles) && pkg.dsh.profile.bundles.includes('zying-erp');
      regOk = fs.existsSync(dshLink) && hasBundle;
    } catch {}
    add('dsh_plugin', regOk ? 'ok' : 'warn', regOk ? '已注册到 DSH desktop profile' : '未完整注册到 DSH profile', regOk ? null : '运行 powershell -ExecutionPolicy Bypass -File 01-dsh-plugin\\scripts\\setup-env.ps1');
  } else {
    add('dsh_plugin', 'warn', '未检测到 ~/.dsh/profiles/desktop（如未安装 DeepSeek Harness 可忽略）', '安装 DeepSeek Harness 后重跑 setup-env.ps1');
  }

  // 6. ERP 3088 health
  const health = await getJson(ERP_URL + '/api/health', 3000);
  add('erp_health', health.ok && health.data && health.data.ok ? 'ok' : 'fail',
    health.ok && health.data ? `pid=${health.data.pid}, rss=${health.data.rssMB}MB` : (health.error || '3088 未响应'),
    health.ok ? null : '运行 setup-env.ps1 拉起 ERP 3088');

  // 7. CDP collect browser (9222..9226)
  let cdpPort = 0, cdpTabs = null;
  for (const p of [9222, 9223, 9224, 9225, 9226]) {
    const r = await getJson(`http://127.0.0.1:${p}/json/list`, 2000);
    if (r.ok && Array.isArray(r.data)) { cdpPort = p; cdpTabs = r.data; break; }
  }
  add('cdp_browser', cdpPort ? 'ok' : 'fail', cdpPort ? `CDP 端口 ${cdpPort} 在线 (targets=${cdpTabs.length})` : '未检测到 9222~9226 CDP 采集浏览器',
    cdpPort ? null : '运行 setup-env.ps1 自动启动带 CDP 的采集浏览器');

  // 8. SellerSprite extension + live token
  const ssInstalled = findInstalledSellerSprite();
  const ssSt = health.ok ? await getJson(ERP_URL + '/api/sprite/status?verify=1', 6000) : { ok: false };
  const ssLive = !!(ssSt.ok && ssSt.data && ssSt.data.configured && ssSt.data.liveOk);
  add('sellersprite', ssLive ? 'ok' : 'warn',
    ssLive ? `Token 有效 (${ssSt.data.nickname || ssSt.data.email || 'ok'}, ${ssSt.data.liveMs}ms)` : `未就绪（本机已安装卖家精灵扩展: ${ssInstalled.length ? ssInstalled.map((x) => x.store).join('/') : '无'}）`,
    ssLive ? null : (ssInstalled.length
      ? '在采集浏览器登录卖家精灵插件后，点击「设置 → 卖家精灵 Token → 获取/刷新」'
      : '在采集浏览器（Edge/Chrome 商店）安装并登录“卖家精灵”扩展后再同步 Token；或调用 POST /api/sprite/set-token 导入 token+fp'));

  // 9. ZYing token & usable stores
  const zySt = health.ok ? await getJson(ERP_URL + '/api/zy/status', 6000) : { ok: false };
  const zyOk = !!(zySt.ok && zySt.data && zySt.data.tokenValid && (zySt.data.usable || 0) > 0);
  add('zying_bg', zyOk ? 'ok' : 'warn',
    zyOk ? `Token 有效，可用店铺 ${zySt.data.usable}/${zySt.data.accounts}` : (zySt.data && zySt.data.error ? zySt.data.error : '未登录或 Token 已过期'),
    zyOk ? null : '在「设置 → 智赢账号」登录智赢账号（BG 检测与采集需要）');

  // 10. iFast status
  const ifSt = health.ok ? await getJson(ERP_URL + '/api/ifast/status', 5000) : { ok: false };
  const ifOk = !!(ifSt.ok && ifSt.data && ifSt.data.ok);
  add('ifast', ifOk ? 'ok' : 'warn', ifOk ? '接口就绪' : '未配置（仅一键上架时需要）', null);

  const failCount = checks.filter((c) => c.status === 'fail').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;

  if (JSON_OUT) {
    console.log(JSON.stringify({ ok: failCount === 0, failCount, warnCount, repoRoot: REPO_ROOT, dataDir: DATA_DIR, checks }, null, 2));
    process.exit(failCount > 0 ? 1 : 0);
  }

  console.log('=== 搞薯条跨设备环境体检报告 ===');
  for (const c of checks) {
    const icon = c.status === 'ok' ? '✅' : (c.status === 'warn' ? '⚠️' : '❌');
    console.log(`${icon} [${c.id.padEnd(14)}] ${c.detail}`);
    if (c.fix) console.log(`    ↳ 修复建议: ${c.fix}`);
  }
  console.log(`\n汇总: ${checks.length - failCount - warnCount} 正常 / ${warnCount} 待登录配置 / ${failCount} 阻塞项`);
  process.exit(failCount > 0 ? 1 : 0);
})();
