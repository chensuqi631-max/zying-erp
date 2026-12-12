# 搞薯条跨设备一键环境适配与初始化脚本（供 AI Agent 或人工在新电脑 clone 后直接运行）
# 用法：
#   powershell -ExecutionPolicy Bypass -File .\01-dsh-plugin\scripts\setup-env.ps1
#   powershell -ExecutionPolicy Bypass -File .\01-dsh-plugin\scripts\setup-env.ps1 -SkipBrowser
param(
  [switch]$SkipBrowser,
  [switch]$SkipDsh,
  [int]$Port = 3088,
  [int]$CdpPort = 9222
)

$ErrorActionPreference = 'Stop'
$PluginDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$RepoRoot  = (Resolve-Path (Join-Path $PluginDir '..')).Path
$ExtDir    = Join-Path $RepoRoot '02-browser-extension'
$DataDir   = if ($env:ZYING_DATA) { $env:ZYING_DATA } else { Join-Path $env:USERPROFILE '.zying-erp\data' }

Write-Host "=== 1) 检查 Node.js 版本 (>= 22.5.0) ===" -ForegroundColor Cyan
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "未检测到 node 命令，请先安装 Node.js >= 22.5.0（https://nodejs.org/）"
}
$verStr = (& node -v).Trim().TrimStart('v')
$parts = $verStr.Split('.')
$maj = [int]$parts[0]; $min = [int]$parts[1]
if ($maj -lt 22 -or ($maj -eq 22 -and $min -lt 5)) {
  throw "当前 Node.js v$verStr 过低，本项目的 node:sqlite 要求 >= 22.5.0"
}
Write-Host "  OK Node.js v$verStr" -ForegroundColor Green

Write-Host "=== 2) 初始化本地数据目录 ===" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
Write-Host "  OK 数据目录: $DataDir" -ForegroundColor Green

if (-not $SkipDsh) {
  Write-Host "=== 3) 自动适配 DeepSeek Harness 插件注册 ===" -ForegroundColor Cyan
  $DshProfile = Join-Path $env:USERPROFILE '.dsh\profiles\desktop'
  if (Test-Path $DshProfile) {
    $ModsDir = Join-Path $DshProfile 'node_modules'
    New-Item -ItemType Directory -Force -Path $ModsDir | Out-Null
    $LinkPath = Join-Path $ModsDir 'zying-erp'
    if (Test-Path $LinkPath) {
      $item = Get-Item $LinkPath -Force
      if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        $item.Delete()
      } else {
        Write-Host "  WARN $LinkPath 是实体目录，跳过覆盖（如需替换为当前仓库请手动移除后重跑）" -ForegroundColor Yellow
      }
    }
    if (-not (Test-Path $LinkPath)) {
      New-Item -ItemType Junction -Path $LinkPath -Target $PluginDir | Out-Null
      Write-Host "  OK 已建立 Junction: $LinkPath -> $PluginDir" -ForegroundColor Green
    }
    $PkgPath = Join-Path $DshProfile 'package.json'
    if (Test-Path $PkgPath) {
      & node -e "
        const fs = require('fs');
        const p = process.argv[1], target = process.argv[2].replace(/\\\\/g, '/');
        const j = JSON.parse(fs.readFileSync(p, 'utf8'));
        j.dependencies = j.dependencies || {};
        j.dependencies['zying-erp'] = 'link:' + target;
        j.dsh = j.dsh || {};
        j.dsh.profile = j.dsh.profile || {};
        j.dsh.profile.bundles = Array.isArray(j.dsh.profile.bundles) ? j.dsh.profile.bundles : [];
        if (!j.dsh.profile.bundles.includes('zying-erp')) j.dsh.profile.bundles.push('zying-erp');
        fs.writeFileSync(p, JSON.stringify(j, null, 2) + '\n', 'utf8');
      " $PkgPath $PluginDir
      Write-Host "  OK 已更新 $PkgPath（重启 DeepSeek Harness 生效）" -ForegroundColor Green
    }
  } else {
    Write-Host "  INFO 未检测到 $DshProfile，跳过 DSH 注册（如已装在自定义路径可手工建 junction）" -ForegroundColor Yellow
  }
}

Write-Host "=== 4) 确保 ERP 后端 ($Port) 运行 ===" -ForegroundColor Cyan
$erpUp = $false
try {
  $h = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
  if ($h.ok) { $erpUp = $true; Write-Host "  OK ERP 已在线 (pid=$($h.pid))" -ForegroundColor Green }
} catch {}
if (-not $erpUp) {
  $serverJs = Join-Path $PluginDir 'erp\server.js'
  Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
    CommandLine = "cmd /c set `"ZYING_DATA=$DataDir`" && node `"$serverJs`" $Port"
  } | Out-Null
  for ($i = 0; $i -lt 10; $i++) {
    Start-Sleep -Seconds 1
    try {
      $h = Invoke-RestMethod "http://127.0.0.1:$Port/api/health" -TimeoutSec 2
      if ($h.ok) { $erpUp = $true; Write-Host "  OK ERP 启动成功 (pid=$($h.pid))" -ForegroundColor Green; break }
    } catch {}
  }
  if (-not $erpUp) { throw "ERP $Port 启动超时，请检查 $DataDir\crash.log" }
}

if (-not $SkipBrowser) {
  Write-Host "=== 5) 检查并启动带 CDP ($CdpPort) 的采集浏览器 ===" -ForegroundColor Cyan
  $cdpUp = $false
  try {
    $v = Invoke-RestMethod "http://127.0.0.1:$CdpPort/json/version" -TimeoutSec 2
    if ($v.Browser) { $cdpUp = $true; Write-Host "  OK 采集浏览器已在线: $($v.Browser)" -ForegroundColor Green }
  } catch {}
  if (-not $cdpUp) {
    $cands = @(
      (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
      (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
      (Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe'),
      (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
      (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe')
    )
    $exe = $cands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    if ($exe) {
      $userDir = if ($exe -match 'msedge') { Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\User' } else { Join-Path $env:LOCALAPPDATA 'Google\Chrome\CollectUser' }
      Start-Process -FilePath $exe -ArgumentList @(
        "--remote-debugging-port=$CdpPort",
        "--user-data-dir=$userDir",
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-features=DisableLoadExtensionCommandLineSwitch',
        "--load-extension=$ExtDir",
        'https://www.amazon.co.uk/'
      )
      Start-Sleep -Seconds 3
      Write-Host "  OK 已启动采集浏览器: $exe (CDP=$CdpPort, 已挂载 02-browser-extension)" -ForegroundColor Green
    } else {
      Write-Host "  WARN 未自动找到 Edge/Chrome，请手动启动带 --remote-debugging-port=$CdpPort 的浏览器" -ForegroundColor Yellow
    }
  }
}

Write-Host "=== 6) 运行跨设备环境体检 (doctor.cjs) ===" -ForegroundColor Cyan
& node (Join-Path $PSScriptRoot 'doctor.cjs')
exit $LASTEXITCODE
