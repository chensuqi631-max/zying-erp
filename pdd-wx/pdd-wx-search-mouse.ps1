param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [string]$OutDir = "D:\智赢erp\apkstart",
  [int]$WaitResultSec = 12
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
try { Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class PddWxWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x,int y,int cx,int cy,uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f,uint dx,uint dy,uint d,UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk,byte scan,uint flags,UIntPtr e);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint msg, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  public struct RECT { public int L,T,R,B; }
  public class W { public IntPtr h; public uint pid; public string title; public string cls; public bool vis; public RECT r; }
  public static List<W> All(){ var res=new List<W>(); EnumWindows((h,l)=>{ var w=new W(); w.h=h; GetWindowThreadProcessId(h,out w.pid); var sb=new StringBuilder(256); GetWindowText(h,sb,256); w.title=sb.ToString(); var cn=new StringBuilder(128); GetClassName(h,cn,128); w.cls=cn.ToString(); w.vis=IsWindowVisible(h); GetWindowRect(h,out w.r); res.Add(w); return true; }, IntPtr.Zero); return res; }
  public static void Click(int x,int y){ SetCursorPos(x,y); System.Threading.Thread.Sleep(120); mouse_event(2,0,0,0,UIntPtr.Zero); mouse_event(4,0,0,0,UIntPtr.Zero); }
  public static void CtrlV(){ keybd_event(0x11,0,0,UIntPtr.Zero); System.Threading.Thread.Sleep(60); keybd_event(0x56,0,0,UIntPtr.Zero); keybd_event(0x56,0,2,UIntPtr.Zero); keybd_event(0x11,0,2,UIntPtr.Zero); }
  public static void Enter(){ keybd_event(0x0D,0,0,UIntPtr.Zero); keybd_event(0x0D,0,2,UIntPtr.Zero); }
}
"@ } catch {}
[PddWxWin]::SetProcessDPIAware() | Out-Null
try { Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class PddWxDlg {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, EnumProc cb, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder sb, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static IntPtr FindEdit(IntPtr dlg){ IntPtr found=IntPtr.Zero; EnumChildWindows(dlg,(h,l)=>{ var sb=new StringBuilder(64); GetClassName(h,sb,64); if(sb.ToString().Contains("Edit")){ found=h; return false; } return true; }, IntPtr.Zero); return found; }
  public static void SetText(IntPtr edit, string s){ SendMessage(edit, 0x000C, IntPtr.Zero, s); }
  public static void ClickOk(IntPtr dlg){ PostMessage(dlg, 0x0111, (IntPtr)1, IntPtr.Zero); }
}
"@ } catch {}

function Say($m){ Write-Host "[pdd-wx] $m" -ForegroundColor Cyan }
function Get-Wins { [PddWxWin]::All() }
function Find-WeChat {
  $wxPids = @(Get-Process Weixin -ErrorAction SilentlyContinue | ForEach-Object { [uint32]$_.Id })
  Get-Wins | Where-Object { $_.title -eq '微信' -and ($wxPids -contains $_.pid) -and (($_.r.R - $_.r.L) -ge 100) } | Sort-Object { ($_.r.R - $_.r.L) } -Descending | Select-Object -First 1
}
function Find-Mini {
  Get-Wins | Where-Object { $_.title -eq '拼多多' -and $_.cls -eq 'Chrome_WidgetWin_0' -and $_.vis -and (($_.r.R - $_.r.L) -ge 300 -and ($_.r.R - $_.r.L) -le 600) } | Select-Object -First 1
}
function Wait-Until([scriptblock]$cond, [int]$timeoutMs=6000, [int]$stepMs=300){
  $sw=[Diagnostics.Stopwatch]::StartNew()
  while($sw.ElapsedMilliseconds -lt $timeoutMs){ $r = & $cond; if($r){ return $r }; Start-Sleep -Milliseconds $stepMs }
  return $null
}
function Capture-Window($win, $outFile){
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $bmp = New-Object System.Drawing.Bitmap (($win.r.R-$win.r.L)), (($win.r.B-$win.r.T))
  $g=[System.Drawing.Graphics]::FromImage($bmp); $g.CopyFromScreen($win.r.L, $win.r.T, 0, 0, $bmp.Size)
  $bmp.Save($outFile, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $bmp.Dispose()
}
function Click-Rel($win, $rx, $ry){ [PddWxWin]::Click($win.r.L + $rx, $win.r.T + $ry); Start-Sleep -Milliseconds 250 }
function Focus($h){ [PddWxWin]::keybd_event(0x12,0,0,[UIntPtr]::Zero); [PddWxWin]::keybd_event(0x12,0,2,[UIntPtr]::Zero); Start-Sleep -Milliseconds 120; [PddWxWin]::SetForegroundWindow($h) | Out-Null; Start-Sleep -Milliseconds 350 }

if(-not (Test-Path -LiteralPath $ImagePath)) { throw "图片不存在: $ImagePath" }
$resolved = (Resolve-Path -LiteralPath $ImagePath).Path

# 1) 微信主窗口：从托盘恢复并统一到 100,100 1000x700
$wx = Find-WeChat
if(-not $wx){ throw '没找到微信窗口：请确认电脑微信（Weixin 4.x）已登录并运行' }
if($wx.r.L -le -30000){ [PddWxWin]::ShowWindow($wx.h, 9) | Out-Null; Start-Sleep -Milliseconds 200 }
[PddWxWin]::SetWindowPos($wx.h, [IntPtr]::Zero, 100, 100, 1000, 700, 0x0040) | Out-Null
Focus $wx.h
$wx = Find-WeChat
Say "微信窗口: $($wx.r.L),$($wx.r.T) $(($wx.r.R-$wx.r.L))x$(($wx.r.B-$wx.r.T))"

# 2) 关闭已开的拼多多小程序窗口（重新走一次搜索打开）
$old = Find-Mini
if($old){ [PddWxWin]::PostMessage($old.h, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) | Out-Null; Start-Sleep -Milliseconds 800; Say '已关闭旧的拼多多小程序窗口' }

# 3) 微信搜索框输入 拼多多（Win32 点击 + 剪贴板粘贴）
Click-Rel $wx 200 56     # 放大镜
Start-Sleep -Milliseconds 700
Click-Rel $wx 330 58     # 搜索输入框
Start-Sleep -Milliseconds 400
Set-Clipboard -Value '拼多多'
[PddWxWin]::CtrlV()
Start-Sleep -Milliseconds 1500

# [dbg] 保存搜索时截图
Capture-Window $wx (Join-Path $OutDir 'pdd-wx-dbg-search.png')

# 4) 点「最近使用过的小程序」里的拼多多（窗口内 ~220,482）
$mini = $null
foreach($pt in @(@(222,247), @(220,482), @(222,300))){
  Click-Rel $wx $pt[0] $pt[1]
  $mini = Wait-Until { Find-Mini } 3000
  if($mini){ break }
}
if(-not $mini){
  # 兜底：点搜索建议「拼多多小程序」再等
  Say '没等到小程序窗口，试兜底：点搜索建议「拼多多小程序」'
  Click-Rel $wx 230 169
  Start-Sleep -Milliseconds 1500
  # 搜索结果页第一项位置未知，盲点第一项区域尝试
  [PddWxWin]::Click($wx.r.L + 200, $wx.r.T + 160); Start-Sleep -Milliseconds 1500
  $mini = Wait-Until { Find-Mini } 5000
}
if(-not $mini){ throw '没能打开拼多多小程序（微信「最近使用过的小程序」里没有拼多多？请先在微信里搜一次拼多多小程序并打开过）' }
Say "拼多多小程序窗口: $($mini.r.L),$($mini.r.T) $(($mini.r.R-$mini.r.L))x$(($mini.r.B-$mini.r.T))"

# 5) 统一小程序窗口大小/位置并置前
[PddWxWin]::SetWindowPos($mini.h, [IntPtr]::Zero, 1065, 302, 430, 788, 0x0040) | Out-Null
Focus $mini.h
Start-Sleep -Milliseconds 400
$mini = Find-Mini
if(-not $mini){ throw '拼多多小程序窗口消失' }
Say '小程序窗口已归位'

# 6) 点搜索框相机图标 → 从相册选择
Click-Rel $mini 265 43       # 相机图标
Start-Sleep -Milliseconds 1200
Click-Rel $mini 215 367      # 从相册选择
$dlg = Wait-Until { Get-Wins | Where-Object { $_.cls -eq '#32770' -and $_.title -eq '打开' -and $_.vis } | Select-Object -First 1 } 5000
if(-not $dlg){ throw '没弹「打开」文件选择框（相机菜单点击可能未命中）' }
Say "文件对话框已弹出"

# 7) 填图片路径并回车
$edit = [PddWxDlg]::FindEdit($dlg.h)
if($edit -ne [IntPtr]::Zero){
  [PddWxDlg]::SetText($edit, $resolved)
  Start-Sleep -Milliseconds 400
  [PddWxDlg]::ClickOk($dlg.h)
  Say '已用 Win32 设置文件名并点打开'
} else {
  Focus $dlg.h
  Set-Clipboard -Value $resolved
  [PddWxWin]::CtrlV()
  Start-Sleep -Milliseconds 500
  [PddWxWin]::Click($dlg.r.L + 679, $dlg.r.T + 441)
}
Start-Sleep -Milliseconds 800
Start-Sleep -Seconds 2
Say "等待拼多多返回结果 ${WaitResultSec}s ..."
Start-Sleep -Seconds $WaitResultSec
$mini = Find-Mini
if($mini){ Focus $mini.h; $mini = Find-Mini }
if(-not $mini){ throw '结果阶段找不到拼多多小程序窗口' }
$outFile = Join-Path $OutDir ("pdd-wx-result-{0}.png" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
Capture-Window $mini $outFile
Say "完成，结果截图: $outFile"
Write-Output $outFile