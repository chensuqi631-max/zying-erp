/**
 * 本地后端 (智赢ERP) 启动器 —— 让"市场一键安装"之后开箱即用
 *
 * 背景: 市场装的是 DSH 插件 (界面 + 工具), 但采集/商品库/利润测算都在本地 Node 后端 (127.0.0.1:3088)。
 *       用户装完插件、重启 DSH 后, 这里自动把后端拉起来, 否则界面上全是"系统未启动"。
 *
 * 设计要点:
 *   · 已在跑 (health 返回 ok) → 什么都不做 (你自己的开发环境就是这种, 绝不会被干扰)
 *   · 未在跑 → 用当前 DSH 的 Node (process.execPath) 启动 `<插件>/erp/server.js 3088`
 *   · 数据目录用 ZYING_DATA 指到用户主目录 (~/.zying-erp/data), 不放 node_modules (升级会被替换掉)
 *   · 绝不在失败时抛异常影响 DSH 启动; 只打日志
 */
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');

export const ERP_PORT = Number(process.env.ZYING_PORT || 3088);
export const ERP_URL = `http://127.0.0.1:${ERP_PORT}`;

/** 后端程序所在目录: 优先插件内置的 erp/, 其次环境变量指定的外部目录 */
export function erpDir() {
  const bundled = path.join(PLUGIN_ROOT, 'erp');
  if (fs.existsSync(path.join(bundled, 'server.js'))) return bundled;
  if (process.env.ZYING_ERP_DIR && fs.existsSync(path.join(process.env.ZYING_ERP_DIR, 'server.js'))) return process.env.ZYING_ERP_DIR;
  // zip 交付布局: 插件目录旁边就是完整的 zying-demo 后端
  const sibling = path.resolve(PLUGIN_ROOT, '..', 'zying-demo');
  if (fs.existsSync(path.join(sibling, 'server.js'))) return sibling;
  return null;
}
/** 数据目录 (放用户主目录, 不随插件升级丢失) */
export function dataDir() {
  if (process.env.ZYING_DATA) return path.resolve(process.env.ZYING_DATA);
  return path.join(os.homedir(), '.zying-erp', 'data');
}

/** 后端健康信息 */
export async function healthInfo(port = ERP_PORT, timeoutMs = 2000) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!r.ok) return null;
    const j = await r.json().catch(() => null);
    return (j && j.ok) ? j : { ok: true };
  } catch (e) { return null; }
}

/** 后端是否在线 */
export async function isUp(timeoutMs = 2000, port = ERP_PORT) {
  return !!(await healthInfo(port, timeoutMs));
}

function pidFileOf(port = ERP_PORT) {
  return path.join(dataDir(), `erp-${port}.pid`);
}

function killPidBestEffort(pid, log) {
  const n = Number(pid);
  if (!n || !Number.isFinite(n) || n === process.pid) return false;
  try { process.kill(n, 'SIGTERM'); } catch (e) {}
  if (process.platform === 'win32') {
    try { execFileSync('taskkill', ['/PID', String(n), '/F'], { stdio: 'ignore', windowsHide: true, timeout: 4000 }); } catch (e) {}
  } else {
    try { process.kill(n, 'SIGKILL'); } catch (e) {}
  }
  if (log) log(`已结束旧后端进程 PID=${n}`);
  return true;
}

function findListeningPidsOnPort(port) {
  if (process.platform !== 'win32') return [];
  try {
    const out = execFileSync('powershell', [
      '-NoProfile', '-Command',
      `Get-NetTCPConnection -LocalPort ${Number(port)} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess`
    ], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
    return [...new Set(String(out || '').split(/\s+/).map((s) => Number(s.trim())).filter((n) => n > 0 && n !== process.pid))];
  } catch (e) { return []; }
}

/** 优雅关闭旧后端进程，超时则强制结束，保证端口释放 */
export async function stopOldErp(port = ERP_PORT, knownPid = null, log = () => {}) {
  try {
    await fetch(`http://127.0.0.1:${port}/api/admin/shutdown`, { method: 'POST', signal: AbortSignal.timeout(1500) });
  } catch (e) {}
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 250));
    if (!(await isUp(600, port))) return true;
  }
  const pids = new Set();
  if (knownPid) pids.add(Number(knownPid));
  try {
    const raw = fs.readFileSync(pidFileOf(port), 'utf8').trim();
    if (raw) pids.add(Number(raw));
  } catch (e) {}
  for (const p of findListeningPidsOnPort(port)) pids.add(p);
  for (const pid of pids) killPidBestEffort(pid, log);
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 300));
    if (!(await isUp(600, port))) return true;
  }
  return !(await isUp(600, port));
}

/** 读授权状态 (未授权时返回含设备指纹的说明, 便于让用户转给授权方) */
export async function license() {
  try {
    const r = await fetch(ERP_URL + '/api/license/status', { signal: AbortSignal.timeout(3000) });
    return await r.json();
  } catch (e) { return null; }
}

/**
 * 确保后端在跑。返回 { started, dir, port, reason }
 * ctx 参数保留给 Cordis 用 (目前不需要), 传 null 也能工作。
 */
let _ensureInflight = null;

/** 优先使用系统 Node 启动后端（不要用 DSH 的 Electron 可执行文件：它会让 DSH 安装目录被占用，升级时安装器无法改目录名 → 卡在重启/更新失败） */
function resolveNodeExe() {
  const candidates = [];
  if (process.env.ZYING_NODE) candidates.push(process.env.ZYING_NODE);
  const pathDirs = String(process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const d of pathDirs) candidates.push(path.join(d, process.platform === 'win32' ? 'node.exe' : 'node'));
  if (process.platform === 'win32') {
    candidates.push('C:\\Program Files\\nodejs\\node.exe', 'D:\\node.exe', 'C:\\node.exe');
  }
  for (const c of candidates) {
    try { if (c && fs.existsSync(c)) return c; } catch (e) {}
  }
  return null;
}

export async function ensureErp(ctx, opts = {}) {
  if (_ensureInflight) return _ensureInflight;
  _ensureInflight = _ensureErpInner(ctx, opts).finally(() => { _ensureInflight = null; });
  return _ensureInflight;
}
async function _ensureErpInner(ctx, opts = {}) {
  const port = opts.port || ERP_PORT;
  const timeoutMs = opts.timeoutMs || 25000;
  const log = (s) => console.log('[zying-erp] ' + s);
  const dir = opts.dir || erpDir();
  const serverFile = dir ? path.join(dir, 'server.js') : null;
  const expectedMtime = serverFile && fs.existsSync(serverFile) ? Math.floor(fs.statSync(serverFile).mtimeMs) : 0;

  const h = await healthInfo(port, 1500);
  if (h) {
    const isStale = !!opts.forceRestart || (expectedMtime > 0 && Number(h.serverMtimeMs || 0) !== expectedMtime);
    if (!isStale) {
      log(`本地后端已是最新版本 (PID=${h.pid || '?'}, http://127.0.0.1:${port})`);
      return { started: false, reason: 'already-running', port, pid: h.pid || null };
    }
    log(`检测到旧版本后端进程 (PID=${h.pid || '未知'})，正在自动关闭并切换新进程…`);
    await stopOldErp(port, h.pid || null, log);
  }
  if (!dir) {
    log('未找到内置后端 (erp/server.js) —— 跳过自动启动; 请手动运行 node server.js 3088');
    return { started: false, reason: 'no-erp-dir', port };
  }
  const data = opts.data || dataDir();
  try { fs.mkdirSync(data, { recursive: true }); } catch (e) { /* ignore */ }
  log(`正在启动本地后端 (端口 ${port}, 数据目录 ${data})…`);
  try {
    const __sysNode = resolveNodeExe();
    const __exe = __sysNode || process.execPath;
    if (__sysNode) log('使用系统 Node 启动后端: ' + __sysNode);
    const child = spawn(__exe, ['server.js', String(port)], {
      cwd: dir,
      env: { ...process.env, ...(__sysNode ? {} : { ELECTRON_RUN_AS_NODE: '1' }), ZYING_DATA: data },
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.on('error', (e) => log('启动失败: ' + e.message));
    try { if (child.pid) fs.writeFileSync(pidFileOf(port), String(child.pid), 'utf8'); } catch (e) {}
    if (ctx && typeof ctx.on === 'function') {
      ctx.on('dispose', () => { stopOldErp(port, child.pid, log).catch(() => {}); });
    }
    child.unref();
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 700));
      if (await isUp(1500, port)) {
        const lic = await license();
        log(`后端已就绪: http://127.0.0.1:${port} (PID=${child.pid || '?'})` + (lic ? ' | 授权: ' + (lic.summary || '') : ''));
        return { started: true, dir, data, port, pid: child.pid || null };
      }
    }
    log('后端启动超时 —— 可手动执行: cd "' + dir + '" && node server.js ' + port);
    return { started: false, reason: 'timeout', dir, port };
  } catch (e) {
    log('启动异常: ' + (e && e.message));
    return { started: false, reason: 'error', error: String(e && e.message) };
  }
}
