param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [string]$OutDir = "D:\智赢erp\apkstart",
  [int]$WaitResultSec = 12
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
if (-not ('PddBg2' -as [type])) {
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class PddBg2 {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT p);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x,int y,int cx,int cy,uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr hdc, uint flags);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public static uint GetPid(IntPtr h){ uint p; GetWindowThreadProcessId(h, out p); return p; }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l);
  public struct RECT { public int L,T,R,B; }
  public struct POINT { public int X,Y; }
  public static void PostClickRel(IntPtr h, int relX, int relY){
    RECT wr; GetWindowRect(h, out wr); POINT po; po.X=0; po.Y=0; ClientToScreen(h, ref po);
    int cx = relX - (po.X - wr.L); int cy = relY - (po.Y - wr.T);
    IntPtr lp=(IntPtr)((cy<<16)|(cx&0xFFFF));
    PostMessage(h,0x0200,IntPtr.Zero,lp); System.Threading.Thread.Sleep(60);
    PostMessage(h,0x0201,(IntPtr)1,lp); System.Threading.Thread.Sleep(50);
    PostMessage(h,0x0202,IntPtr.Zero,lp);
  }
  public static IntPtr FindMini(){ IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ var t=new StringBuilder(64); GetWindowText(h,t,64); var c=new StringBuilder(64); GetClassName(h,c,64); if(t.ToString()=="拼多多" && c.ToString()=="Chrome_WidgetWin_0"){ f=h; return false; } return true; }, IntPtr.Zero); return f; }
  public static IntPtr FindEdit(IntPtr dlg){ IntPtr found=IntPtr.Zero; EnumChildWindows(dlg,(h,l)=>{ var sb=new StringBuilder(64); GetClassName(h,sb,64); if(sb.ToString().Contains("Edit")){ found=h; return false; } return true; }, IntPtr.Zero); return found; }
  public static void SetText(IntPtr edit, string s){ SendMessage(edit, 0x000C, IntPtr.Zero, s); }
  public static void ClickOk(IntPtr dlg){ PostMessage(dlg, 0x0111, (IntPtr)1, IntPtr.Zero); }
  public static IntPtr FindDialog(){ IntPtr f=IntPtr.Zero; EnumWindows((h,l)=>{ if(!IsWindowVisible(h)) return true; var t=new StringBuilder(64); GetWindowText(h,t,64); var c=new StringBuilder(64); GetClassName(h,c,64); if(c.ToString()=="#32770" && t.ToString()=="打开"){ f=h; return false; } return true; }, IntPtr.Zero); return f; }
}
"@
}
function Say($m){ Write-Host "[pdd-wx-bg] $m" -ForegroundColor Cyan }
if(-not (Test-Path -LiteralPath $ImagePath)) { throw "图片不存在: $ImagePath" }
$resolved = (Resolve-Path -LiteralPath $ImagePath).Path

# 1) 找已打开的拼多多小程序窗口（最小化/隐藏也能找到）→ 恢复并归位 1065,302 430x788
$h = [PddBg2]::FindMini()
if($h -eq [IntPtr]::Zero){ throw '没找到拼多多小程序窗口：请先在微信里打开拼多多小程序（可最小化）' }
Say "找到拼多多小程序窗口: $h"
[PddBg2]::ShowWindow($h, 9) | Out-Null
Start-Sleep -Milliseconds 200
[PddBg2]::SetWindowPos($h, [IntPtr]::Zero, 1065, 302, 430, 788, 0x0040) | Out-Null
Start-Sleep -Milliseconds 500
Say '小程序窗口已恢复并归位（未动鼠标）'

# 2) PostMessage 后台点 搜索框相机图标 → 从相册选择
#    若没弹出对话框（可能停在结果页/别的页）→ 点左上角「返回」回首页再重试
$dlg=[IntPtr]::Zero
for($try=0; $try -lt 3; $try++){
  [PddBg2]::PostClickRel($h, 265, 43); Start-Sleep -Milliseconds 1200
  [PddBg2]::PostClickRel($h, 215, 367)
  $sw=[Diagnostics.Stopwatch]::StartNew()
  while($sw.ElapsedMilliseconds -lt 2500){ $dlg = [PddBg2]::FindDialog(); if($dlg -ne [IntPtr]::Zero){ break }; Start-Sleep -Milliseconds 250 }
  if($dlg -ne [IntPtr]::Zero){ break }
  Say "第 $($try+1) 次点相机没弹对话框 → 点左上角返回，回到首页再试"
  [PddBg2]::PostClickRel($h, 28, 47); Start-Sleep -Milliseconds 1400
}
if($dlg -eq [IntPtr]::Zero){ throw '没弹「打开」文件对话框（小程序可能不在首页 / 相机菜单点击未命中）' }
Say '文件对话框已弹出'

# 3) Win32 设文件名 + IDOK（不碰键鼠）
$edit = [PddBg2]::FindEdit($dlg)
if($edit -eq [IntPtr]::Zero){ throw '找不到文件对话框 Edit' }
[PddBg2]::SetText($edit, $resolved)
Start-Sleep -Milliseconds 400
[PddBg2]::ClickOk($dlg)
Say '已填写图片路径并提交'

# 4) 轮询结果页（加载中白屏 → 出商品即停），比固定等 12s 快很多
$r = New-Object PddBg2+RECT
[PddBg2]::GetWindowRect($h, [ref]$r) | Out-Null
$w = $r.R - $r.L; $ht = $r.B - $r.T
function Grab { $bmp = New-Object System.Drawing.Bitmap $w, $ht; $g=[System.Drawing.Graphics]::FromImage($bmp); $hdc=$g.GetHdc(); [PddBg2]::PrintWindow($h, $hdc, 2) | Out-Null; $g.ReleaseHdc($hdc); $g.Dispose(); return $bmp }
function Whiteness($bmp) { $cnt=0; $tot=0; for($y=40; $y -lt ($ht-100); $y+=24){ for($x=10; $x -lt ($w-10); $x+=24){ $c=$bmp.GetPixel($x,$y); $tot++; if($c.R -gt 235 -and $c.G -gt 235 -and $c.B -gt 235){ $cnt++ } } }; return ($cnt / [double]$tot) }
$sw=[Diagnostics.Stopwatch]::StartNew(); $lastHash=''; $stable=0; $final=$null; $md5=[System.Security.Cryptography.MD5]::Create()
while($sw.ElapsedMilliseconds -lt ($WaitResultSec * 1000)){
  Start-Sleep -Milliseconds 350
  $bmp = Grab
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $hash = [BitConverter]::ToString($md5.ComputeHash($ms.ToArray())); $ms.Dispose()
  $white = Whiteness $bmp
  if($white -lt 0.80 -and $hash -eq $lastHash){ $stable++ } else { $stable = 0 }
  $lastHash = $hash
  if($stable -ge 1){ $final = $bmp; break }
  $bmp.Dispose()
}
if(-not $final){ $final = Grab }
Say ("结果页就绪，用时 {0:n1}s" -f ($sw.ElapsedMilliseconds/1000.0))
$outFile = Join-Path $OutDir ("pdd-wx-result-{0}.png" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
$final.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png); $final.Dispose()
# 5) 用 .NET UIAutomation 扒小程序结果页的商品信息（标题/价格/销量…）→ pdd-wx-items.json（不依赖 orca CLI）
try {
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $ae = [System.Windows.Automation.AutomationElement]::FromHandle($h)
  $all = $ae.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
  $lines = @()
  foreach ($e in $all) {
    try {
      $nm = $e.Current.Name
      if ($nm) { $lines += (($e.Current.ControlType.ProgrammaticName -replace '^ControlType\.', '') + ' ' + ($nm -replace "`r|`n", ' ')) }
    } catch {}
  }
  $items = New-Object System.Collections.ArrayList
  $cur = $null
  $skip = '^(先用后付|退货包运费|发货前可快速退款|.*老店$|.*收藏$|.*好评$|.*已拼.*件$|.*总售.*件$|券后|已售.*件$|.*包邮$|官方补贴|旗舰店|品牌|退货包退|.*天无理由.*|.*发货.*|.*小时发.*|¥)$'
  foreach ($ln in $lines) {
    $mm = [regex]::Match($ln, '^(Text|Button)\s+(.*)$')
    if (-not $mm.Success) { continue }
    $tx = $mm.Groups[2].Value.Trim()
    if (-not $tx -or $tx -eq '¥') { continue }
    if ($tx -match '^\d+(\.\d+)?$') { if ($cur -and -not $cur.price) { $cur.price = $tx }; continue }
    if ($tx -match '(已拼|总售|已售|收藏|好评)') { if ($cur) { $cur.sales = ($(if($cur.sales){$cur.sales + ' · '}else{''}) + $tx) }; continue }
    if ($tx -match $skip) { continue }
    if ($tx.Length -ge 8) {
      if ($cur -and -not $cur.price -and $tx -eq $cur.title) { continue }
      $cur = [ordered]@{ title = $tx; price = ''; sales = '' }
      [void]$items.Add($cur)
      continue
    }
  }
  $slim = @()
  foreach ($it in $items) { if ($it.price -or $it.sales) { $slim += [pscustomobject]@{ title = $it.title; price = $it.price; sales = $it.sales } } }
  $slim = @($slim | Select-Object -First 24)
  # 5.5) 从截图里按 UIA 的图片元素矩形裁剪商品缩略图（dataURL JPEG，前 12 个）
try {
  $shotBmp = Grab
  $imgEls = @()
  foreach ($e in $all) { try { if ($e.Current.ControlType -eq [System.Windows.Automation.ControlType]::Image) { $b=$e.Current.BoundingRectangle; if ($b.Width -ge 150 -and $b.Width -le 260 -and $b.Height -ge 150 -and $b.Height -le 260) { $imgEls += [pscustomobject]@{ x=[int]($b.X - $r.L); y=[int]($b.Y - $r.T); w=[int]$b.Width; h=[int]$b.Height } } } } catch {} }
  $imgEls = @($imgEls | Sort-Object y, x)
  for ($k=0; $k -lt $imgEls.Count -and $k -lt $slim.Count -and $k -lt 12; $k++) {
    $ir = $imgEls[$k]
    if ($ir.x -lt 0 -or $ir.y -lt 0 -or ($ir.x + $ir.w) -gt $w -or ($ir.y + $ir.h) -gt $ht) { continue }
    $cr = New-Object System.Drawing.Rectangle $ir.x, $ir.y, $ir.w, $ir.h
    $cb = $shotBmp.Clone($cr, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $ms = New-Object System.IO.MemoryStream
    $cb.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg)
    $slim[$k] | Add-Member -NotePropertyName img -NotePropertyValue ("data:image/jpeg;base64," + [Convert]::ToBase64String($ms.ToArray())) -Force
    $ms.Dispose(); $cb.Dispose()
  }
  $shotBmp.Dispose()
  Write-Host ("[pdd-wx-bg] 裁剪商品图: " + [Math]::Min($imgEls.Count, [Math]::Min($slim.Count, 12)) + " 张")
} catch { Write-Host ("[pdd-wx-bg] 裁剪商品图失败: " + $_.Exception.Message) }
$itemsFile = Join-Path $OutDir 'pdd-wx-items.json'
  $json = $slim | ConvertTo-Json -Depth 4
  [System.IO.File]::WriteAllText($itemsFile, $json, (New-Object System.Text.UTF8Encoding($false)))
  Write-Host ("[pdd-wx-bg] 扒到商品数: " + $slim.Count)
} catch { Write-Host ("[pdd-wx-bg] 扒商品信息失败: " + $_.Exception.Message) }
Say "完成，结果截图: $outFile"
Write-Output $outFile