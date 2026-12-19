$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
if (-not ('PddHot' -as [type])) {
Add-Type @"
using System; using System.Runtime.InteropServices;
public class PddHot {
  [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x; public int y; }
  [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);
  [DllImport("user32.dll")] public static extern bool GetMessage(out MSG lpMsg, IntPtr hWnd, uint wMsgFilterMin, uint wMsgFilterMax);
  [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hWnd, int id);
}
"@
}
$grab = Join-Path $PSScriptRoot 'pdd-wx-grab-item.ps1'
$ok = [PddHot]::RegisterHotKey([IntPtr]::Zero, 1, 3, 0x41)   # Ctrl+Alt+A
if (-not $ok) { Write-Host '注册热键失败（Ctrl+Alt+A 可能被占用）'; exit 1 }
$notify = New-Object System.Windows.Forms.NotifyIcon
try { $notify.Icon = [System.Drawing.SystemIcons]::Information } catch {}
$notify.Visible = $true
Write-Host '热键已注册: Ctrl+Alt+A → 抓取拼多多小程序当前商品并加入货源车'
$msg = New-Object PddHot+MSG
while ([PddHot]::GetMessage([ref]$msg, [IntPtr]::Zero, 0, 0)) {
  if ($msg.message -eq 0x0312) {
    try {
      $out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $grab 2>&1 | Out-String
      $lines = ($out -split "`r?`n") | Where-Object { $_ -match '标题:|已选规格:|价格:|已加入货源车|失败|没找到|不是拼多多' }
      $tip = ($lines -join "`n")
      if (-not $tip) { $tip = '已触发抓取' }
      if ($tip.Length -gt 250) { $tip = $tip.Substring(0,250) }
      $notify.ShowBalloonTip(2500, '搞薯条 · 拼多多加入货源车', $tip, [System.Windows.Forms.ToolTipIcon]::Info)
    } catch {}
  }
}