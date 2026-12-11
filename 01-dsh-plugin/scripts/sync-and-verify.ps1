# 一键同步源码 -> 运行目录（参数化，不写死作者本机路径）
# 用法: pwsh -File scripts/sync-and-verify.ps1 -Dst '<运行目录>'
#   或先设环境变量 ZYING_DST_DIR
param(
  [string]$Src = (Resolve-Path "$PSScriptRoot\..").Path,
  [string]$Dst = $env:ZYING_DST_DIR,
  [switch]$SkipRestart,
  [switch]$SkipTest
)

$ErrorActionPreference = 'Stop'
if (-not $Dst) {
  throw "缺少目标目录：请传 -Dst '<运行目录>' 或设置环境变量 ZYING_DST_DIR（例如你的运行目录）"
}
if (-not (Test-Path $Src)) { throw "源码目录不存在: $Src" }
if (-not (Test-Path $Dst)) { throw "目标目录不存在: $Dst" }
if ((Resolve-Path $Src).Path -eq (Resolve-Path $Dst).Path) { throw "源码目录与目标目录是同一个: $Src" }

Write-Host "=== 1) 同步 $Src -> $Dst ===" -ForegroundColor Cyan
function Copy-IfExists([string]$from, [string]$to) {
  if (Test-Path $from) {
    $dir = Split-Path $to -Parent
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
    Copy-Item $from $to -Recurse -Force
    Write-Host "  ✓ $(Split-Path $from -Leaf)"
  } else { Write-Host "  - 跳过（不存在）: $from" -ForegroundColor DarkGray }
}
# 主入口与元数据
foreach ($f in @('index.js', 'package.json', 'cordis.patch.yml', 'README.md', 'LICENSE')) { Copy-IfExists (Join-Path $Src $f) (Join-Path $Dst $f) }
# 前端
foreach ($f in @('client.js', 'erp-launcher.js')) { Copy-IfExists (Join-Path $Src "lib\$f") (Join-Path $Dst "lib\$f") }
# 后端（排除备份）
Copy-IfExists (Join-Path $Src 'erp\*.js') (Join-Path $Dst 'erp\')
# ★ erp\*.json 必须同步：license.config.json 决定授权闸门（开源版 enforce=false），漏同步会让运行目录继续 403
Copy-IfExists (Join-Path $Src 'erp\*.json') (Join-Path $Dst 'erp\')
if (Test-Path (Join-Path $Src 'erp\modules')) { Copy-IfExists (Join-Path $Src 'erp\modules\*.js') (Join-Path $Dst 'erp\modules\') }
# ★ erp\vendor（crypto-js 等第三方库）也必须同步，否则运行目录的 vendor 会与源码脱节
if (Test-Path (Join-Path $Src 'erp\vendor')) { Copy-IfExists (Join-Path $Src 'erp\vendor\*.js') (Join-Path $Dst 'erp\vendor\') }
if (Test-Path (Join-Path $Src 'erp\scripts')) { Copy-IfExists (Join-Path $Src 'erp\scripts\*') (Join-Path $Dst 'erp\scripts\') }
# 顶层脚本/自检
if (Test-Path (Join-Path $Src 'scripts')) { Copy-IfExists (Join-Path $Src 'scripts\*') (Join-Path $Dst 'scripts\') }
# 清掉目标里的备份/临时文件
Get-ChildItem -Path $Dst -Recurse -Force -ErrorAction SilentlyContinue |
  Where-Object { $_.Name -match '\.bak|\.deleted-' } |
  ForEach-Object { Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue }

Write-Host "=== 2) 重启 ERP 3088 ===" -ForegroundColor Cyan
if (-not $SkipRestart) {
  $listen = $null
  try { $listen = Get-NetTCPConnection -LocalPort 3088 -State Listen -ErrorAction SilentlyContinue } catch { $listen = $null }
  $pid3088 = $null
  if ($listen) { $pid3088 = $listen.OwningProcess }
  if (-not $pid3088) {
    # 受限环境下 Get-NetTCPConnection 可能拿不到，退用 netstat
    $line = (netstat -ano -p TCP 2>$null | Select-String ':3088' | Select-String 'LISTENING' | Select-Object -First 1)
    if ($line) { $pid3088 = [int](($line.Line.Trim() -split '\s+')[-1]) }
  }
  if ($pid3088) {
    try { Invoke-WebRequest -UseBasicParsing -Method POST 'http://127.0.0.1:3088/api/admin/shutdown' -TimeoutSec 8 | Out-Null } catch {}
    Start-Sleep -Seconds 3
  }
  $env:ZYING_DATA = "$env:USERPROFILE\.zying-erp\data"
  Start-Process -FilePath 'node' -ArgumentList (Join-Path $Dst 'erp\server.js'), '3088' -WorkingDirectory (Join-Path $Dst 'erp') -WindowStyle Hidden | Out-Null
  $ok = $false
  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Milliseconds 800
    try { $h = (Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:3088/api/health' -TimeoutSec 2).Content; $ok = $true; break } catch {}
  }
  if ($ok) { Write-Host "  ✓ ERP 就绪: $h" -ForegroundColor Green } else { Write-Warning 'ERP 25 秒内未就绪，请检查端口/数据目录' }
}

Write-Host "=== 3) 自检 ===" -ForegroundColor Cyan
if (-not $SkipTest) {
  Push-Location $Src
  try {
    npm run verify
    if ($LASTEXITCODE -ne 0) { throw "npm run verify 失败 (exit $LASTEXITCODE)" }
    node (Join-Path $Src 'erp\scripts\smoke-test.cjs') 3088
    if ($LASTEXITCODE -ne 0) { throw "smoke-test 失败 (exit $LASTEXITCODE)" }
  } finally { Pop-Location }
}
Write-Host '同步 + 验证完成' -ForegroundColor Green
