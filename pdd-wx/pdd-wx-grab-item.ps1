param([string]$ApiBase = 'http://127.0.0.1:3088', [switch]$DryRun)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
if (-not ('PddGrabWin' -as [type])) {
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public class PddGrabWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  public static IntPtr Find(){ IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ var t=new StringBuilder(64); GetWindowText(h,t,64); var c=new StringBuilder(64); GetClassName(h,c,64); if(t.ToString()=="拼多多" && c.ToString()=="Chrome_WidgetWin_0"){ f=h; return false; } return true; }, IntPtr.Zero); return f; }
}
"@
}
$h = [PddGrabWin]::Find()
if($h -eq [IntPtr]::Zero){ Write-Host '没找到拼多多小程序窗口' -ForegroundColor Red; exit 1 }
$ae = [System.Windows.Automation.AutomationElement]::FromHandle($h)
$all = $ae.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$names = New-Object System.Collections.ArrayList
foreach($e in $all){ try { $nm=$e.Current.Name; if($nm){ [void]$names.Add(($nm -replace "`r|`n",' ').Trim()) } } catch {} }
# 详情页区块：从后往前找「发起拼单/单独购买」附近
$i1 = -1
for($i=$names.Count-1; $i -ge 0; $i--){ if($names[$i] -match '发起拼单|单独购买|已选[：:]'){ $i1=$i; break } }
if($i1 -lt 0){ Write-Host '当前页面不是拼多多商品详情页（没找到 发起拼单/已选 等字段）' -ForegroundColor Red; exit 2 }
$s = [Math]::Max(0, $i1-70); $e2 = [Math]::Min($names.Count-1, $i1+60)
$seg = @(); for($k=$s; $k -le $e2; $k++){ $seg += $names[$k] }
$joined = $seg -join ' | '
$price = ''; $m=[regex]::Match($joined,'券后\s*¥?\s*([0-9.]+)\s*发起拼单'); if($m.Success){ $price=$m.Groups[1].Value } else { $m=[regex]::Match($joined,'¥\s*([0-9.]+)\s*单独购买'); if($m.Success){ $price=$m.Groups[1].Value } }
$spec = ''; $m=[regex]::Match($joined,'已选[：:]\s*([^|]+)'); if($m.Success){ $spec=$m.Groups[1].Value.Trim() }
$qty = ''; $m=[regex]::Match($joined,'当前数量为\s*(\d+)\s*件'); if($m.Success){ $qty=$m.Groups[1].Value }
$title = ''
foreach($t in $seg){ if($t.Length -ge 10 -and $t.Length -le 120 -and $t -notmatch '券后|单独购买|已选|数量|大促|点击|关闭|减少|增加|确定|打开|顶部|收藏|客服|\d+件|件券后'){ if($t.Length -gt $title.Length){ $title = $t } } }
$title = ($title -replace '\s*¥.*$','').Trim()
Write-Host ("标题: " + $title)
Write-Host ("已选规格: " + $spec)
Write-Host ("价格: " + $price)
Write-Host ("数量: " + $qty)
if(-not $price -and -not $spec){ Write-Host '没解析到价格/规格' -ForegroundColor Red; exit 3 }
$item = [ordered]@{ platform='拼多多'; title=$title; model=$spec; priceRaw=$price; qty=([int]($(if($qty){$qty}else{'1'}))); url=''; note='微信拼多多小程序·热键抓取'; source='拼多多小程序' }
if($DryRun){ $item | ConvertTo-Json -Depth 3; exit 0 }
$body = @{ item = $item } | ConvertTo-Json -Depth 4
try { $r = Invoke-RestMethod -Uri ($ApiBase + '/api/sourcing/cart/add') -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 15; Write-Host ('已加入货源车: ' + ($r.ok)) ; Write-Host ($r | ConvertTo-Json -Depth 3 -Compress) } catch { Write-Host ('加入货源车失败: ' + $_.Exception.Message) -ForegroundColor Red; exit 4 }