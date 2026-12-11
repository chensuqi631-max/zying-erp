'use strict';
/* 仓库卫生自检（GitHub CI 红线门禁，`npm run verify` 会调它）
   ① 备份/临时文件残留：*.bak* / *.deleted-* / *~ / *.tmp
   ② Windows 本机个人绝对路径（`C:\Users\<你>` / `C:\Users\<用户名>` 等占位符放行）
   ③ 仓库内不允许任何 *.wasm 文件（开源脱敏，签名模块不再入库）
   ④ 源码/文档里不允许硬编码个人邮箱、公网 IPv4 地址、抓包帧常量（DEFAULT_FRAME）
   ⑤ 不允许出现中国大陆 11 位手机号（排除是更长数字串一部分的情况）
   用法: node scripts/check-hygiene.cjs    （命中即 exit 1）*/
const fs = require('fs');
const path = require('path');

/* 仓库根 = 01-dsh-plugin 的上一级（README / INSTALL-AGENT / AGENTS / docs 都在那）；
   运行目录（插件被单独拷到别处、没有 .github 与 INSTALL-AGENT.md）时，只扫插件自身 + 同级扩展 */
const PLUGIN = path.resolve(__dirname, '..');
const HAS_REPO = fs.existsSync(path.join(PLUGIN, '..', '.github')) || fs.existsSync(path.join(PLUGIN, '..', 'INSTALL-AGENT.md'));
const REPO = HAS_REPO ? path.resolve(PLUGIN, '..') : PLUGIN;
const EXT = path.resolve(PLUGIN, '..', '02-browser-extension');
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'vendor', 'backups', '.vscode', '.idea']);
/* 只在本机存在的内部运维记录，已在 .gitignore 里排除，不参与门禁 */
const SKIP_FILES = new Set(['docs/references/开发纪律与已知坑.md']);
const TEXT_EXT = new Set(['.js', '.cjs', '.mjs', '.json', '.yml', '.yaml', '.md', '.ps1', '.html', '.css', '.txt']);

/* Windows 本机个人绝对路径：匹配单/双反斜杠与正斜杠变体，放行 `C:\Users\<你>` / `C:\Users\<用户名>` 等占位符 */
const ABS_PATH_RE = /(?:^|[^\w])([A-Za-z]:(?:\\\\|\\|\/)Users(?:\\\\|\\|\/)(?![<$%])[^\\/<>"'\s`]+)/i;
/* 中国大陆 11 位手机号（排除 13 位数字串里被截出来的一段） */
const PHONE_RE = /(?<!\d)1[3-9]\d{9}(?!\d)/;
/* 个人邮箱：排除占位/示例与 GitHub noreply 邮箱 */
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const EMAIL_ALLOW_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'noreply.github.com',
  'users.noreply.github.com',
]);
function isAllowedEmail(addr) {
  const lower = addr.toLowerCase();
  const at = lower.lastIndexOf('@');
  const local = lower.slice(0, at);
  const domain = lower.slice(at + 1);
  if (EMAIL_ALLOW_DOMAINS.has(domain)) return true;
  if (domain.endsWith('.example.com') || domain.endsWith('.noreply.github.com')) return true;
  if (local.includes('contributors') || domain.includes('contributors')) return true;
  return false;
}
/* 硬编码公网 IPv4：排除回环、私网、链路本地、RFC 5737 示例网段与浏览器 UA 版本号 */
const IPV4_RE = /\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g;
const UA_PRODUCT_RE = /(?:Chrome|Edg|Edge|Chromium|Firefox|Safari|Version|OPR|Opera|CriOS|FxiOS|Vivaldi)\/$/i;
function isExcludedIpv4(a, b, c, d, line, index) {
  if (a > 255 || b > 255 || c > 255 || d > 255) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 192 && b === 0 && c === 2) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  const before = line.slice(Math.max(0, index - 24), index);
  if (UA_PRODUCT_RE.test(before)) return true;
  return false;
}
/* 其余硬编码敏感常量（开源脱敏红线） */
const SENSITIVE = [
  { name: '抓包帧常量 (DEFAULT_FRAME)', re: /DEFAULT_FRAME\s*=\s*Buffer\.from\(/ },
];

const junk = [];
const wasm = [];
const hardPaths = [];
const sensitive = [];
let scanned = 0;

function walk(dir, depth) {
  if (depth > 12) return;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    const rel = path.relative(REPO, p).replace(/\\/g, '/');
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p, depth + 1); continue; }
    if (!e.isFile()) continue;
    if (SKIP_FILES.has(rel)) continue;
    if (/\.wasm$/i.test(e.name)) { wasm.push(rel); continue; }
    if (/\.bak|\.deleted-|\.tmp$|~$/.test(e.name)) { junk.push(rel); continue; }
    if (!TEXT_EXT.has(path.extname(e.name).toLowerCase())) continue;
    let txt = '';
    try { txt = fs.readFileSync(p, 'utf8'); } catch (e2) { continue; }
    scanned++;
    const lines = txt.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const where = rel + ':' + (i + 1) + '  ' + line.trim().slice(0, 100);
      if (ABS_PATH_RE.test(line)) hardPaths.push(where);
      if (PHONE_RE.test(line)) sensitive.push('疑似手机号 → ' + where);
      EMAIL_RE.lastIndex = 0;
      let em;
      while ((em = EMAIL_RE.exec(line)) !== null) {
        if (!isAllowedEmail(em[0])) {
          sensitive.push('疑似个人邮箱 (' + em[0] + ') → ' + where);
          break;
        }
      }
      IPV4_RE.lastIndex = 0;
      let ipm;
      while ((ipm = IPV4_RE.exec(line)) !== null) {
        const a = Number(ipm[1]), b = Number(ipm[2]), c = Number(ipm[3]), d = Number(ipm[4]);
        if (!isExcludedIpv4(a, b, c, d, line, ipm.index)) {
          sensitive.push('硬编码公网 IPv4 (' + ipm[0] + ') → ' + where);
          break;
        }
      }
      for (const s of SENSITIVE) {
        if (s.re.test(line)) sensitive.push(s.name + ' → ' + where);
      }
    }
  }
}
walk(REPO, 0);
if (!HAS_REPO && fs.existsSync(EXT)) walk(EXT, 0);

let fail = 0;
if (junk.length) { fail++; console.error('HYGIENE FAIL: 备份/临时文件残留 ' + junk.length + ' 个'); junk.slice(0, 20).forEach((j) => console.error('  ' + j)); }
if (wasm.length) { fail++; console.error('HYGIENE FAIL: 仓库里不允许 *.wasm ' + wasm.length + ' 个'); wasm.slice(0, 20).forEach((w) => console.error('  ' + w)); }
if (hardPaths.length) { fail++; console.error('HYGIENE FAIL: 疑似作者本机绝对路径 ' + hardPaths.length + ' 处'); hardPaths.slice(0, 20).forEach((h) => console.error('  ' + h)); }
if (sensitive.length) { fail++; console.error('HYGIENE FAIL: 硬编码敏感常量 ' + sensitive.length + ' 处'); sensitive.slice(0, 20).forEach((s) => console.error('  ' + s)); }
if (!fail) console.log('check-hygiene: OK（' + scanned + ' 个文本文件：无备份残留 / 无 wasm / 无本机绝对路径 / 无个人邮箱 / 无公网 IPv4 / 无硬编码敏感常量 / 无手机号）');
process.exit(fail ? 1 : 0);
