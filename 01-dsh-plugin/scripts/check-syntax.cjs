'use strict';
/* 全量语法自检：扫描 01-dsh-plugin（含 ../02-browser-extension，若存在）里所有非 vendor 的 JS/CJS/MJS。
   无副作用、跨平台、无本机硬编码路径。用法: node scripts/check-syntax.cjs */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const EXT = path.resolve(ROOT, '..', '02-browser-extension');
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', 'data', 'vendor', 'backups']);
const EXTS = new Set(['.js', '.cjs', '.mjs']);
const files = [];

function walk(dir, depth) {
  if (depth > 8) return;
  let ents = [];
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p, depth + 1); continue; }
    if (!e.isFile()) continue;
    if (!EXTS.has(path.extname(e.name).toLowerCase())) continue;
    if (/\.bak|\.deleted-|\.min\./i.test(e.name)) continue;
    files.push(p);
  }
}
walk(ROOT, 0);
if (fs.existsSync(EXT)) walk(EXT, 0);

let fail = 0;
for (const f of files) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fail++;
    const rel = path.relative(process.cwd(), f);
    console.error('SYNTAX FAIL  ' + rel + '\n  ' + String((e && (e.stderr || e.message)) || e).split('\n').slice(0, 4).join('\n  '));
  }
}
console.log('check-syntax: ' + files.length + ' 个文件, 失败 ' + fail);
process.exit(fail ? 1 : 0);
