param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [string]$OutDir = "D:\智赢erp\apkstart",
  [int]$WaitResultSec = 12
)
# 优先「后台版」：检测到已打开的拼多多小程序窗口 → 全程 PostMessage/Win32 消息，不碰鼠标
# 若没检测到窗口（或后台版失败）→ 回退「鼠标版」：自动微信搜索打开小程序再图搜
$bg = Join-Path $PSScriptRoot 'pdd-wx-search-bg.ps1'
$mouse = Join-Path $PSScriptRoot 'pdd-wx-search-mouse.ps1'
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $bg -ImagePath $ImagePath -OutDir $OutDir -WaitResultSec $WaitResultSec
if ($LASTEXITCODE -eq 0) { exit 0 }
Write-Host '[pdd-wx] 后台版失败 → 回退鼠标版（会短暂占用鼠标）' -ForegroundColor Yellow
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File $mouse -ImagePath $ImagePath -OutDir $OutDir -WaitResultSec $WaitResultSec
exit $LASTEXITCODE