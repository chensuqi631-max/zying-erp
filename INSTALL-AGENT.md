# INSTALL-AGENT.md — 给 AI Agent 的安装与验收手册

> **你是谁**：接到「把这个包装到这台 Windows 机器上」的 Agent。
> **你的目标**：让「搞薯条」三件套跑起来并通过第 7 节全部验收；不是你改代码。
> **完成定义**：`doctor.cjs` 零阻塞项 + `npm run verify` 全绿 + 界面上能看到「搞薯条」页签 + 采集浏览器能出 🍟 面板 + 卖家精灵与智赢 Token 就绪。
> **预计耗时**：3–10 分钟（优先跑下面的「一键适配脚本」，不要手工一步步拼路径）。
> **许可**：MIT，开源免费，**不需要任何授权文件**（见第 4 节）。

## ⚡ AI Agent 一键适配入口（推荐第一步直接执行）

从 GitHub 克隆到固定目录后，直接运行仓库自带的跨设备初始化脚本：

```powershell
# 1) 自动检查 Node >= 22.5、创建 ~/.zying-erp/data、注册 DSH 插件、拉起 ERP 3088 与 CDP 采集浏览器
powershell -NoProfile -ExecutionPolicy Bypass -File .\01-dsh-plugin\scripts\setup-env.ps1

# 2) 输出结构化体检报告（供 AI 逐项检查剩余登录项：智赢账号 / 卖家精灵 Token）
node .\01-dsh-plugin\scripts\doctor.cjs --json

# 3) 运行离线代码自检（语法 / 路由 / 单测 / 冒烟）
npm --prefix .\01-dsh-plugin run verify
```

> 跑完 `setup-env.ps1` 后，只剩需要用户本人登录的账号项（第 5 节智赢 + 第 5.5 节卖家精灵）。下面的第 1~6 节是手工细节与排障参考。

---

## 0. 安全与禁忌（先读，违反会直接搞坏环境）

| 禁止 | 原因 |
|---|---|
| 删除/重命名 `01-dsh-plugin` 目录 | DSH profile 用 **junction** 指向它，删了插件直接失效 |
| 重命名/移动 `02-browser-extension` | Edge 用目录路径加载扩展，路径变了扩展失效（需重新加载） |
| 手改 `data\products.db`、`data\machine.json`、`data\.ifast-acct.key` | 分别是商品库（SQLite 单文件） / 设备标识 / 账号加密密钥，改坏不可恢复 |
| 用 `node -e` 跑带中文或嵌套引号的脚本 | PowerShell 会吃掉引号；一律写 `.cjs` 文件再执行 |
| 把采集浏览器开成 `--headless` | Amazon 会立刻风控，采集返回 0 条 |
| 调 `POST /api/products/sync`、`POST /api/collect/run` | 这两个接口会**写假数据**（随机价格/随机商品），除非用户明确要求演示 |
| 未确认就执行 `POST /api/ifast/add`、`/api/ifast/upload` | 会真的上架到 ifast/亚马逊 |

> **Node 版本红线**：本地后端用 Node 内置 `node:sqlite`，必须 **Node.js >= 22.5.0**。
> 优先用 DSH 桌面端自带的 Node（`$env:ELECTRON_RUN_AS_NODE='1'` 以 Node 模式执行脚本）；
> 如果机器上有独立 Node.js，直接 `node <file>` 也可以，但同样要 >= 22.5.0。

---

## 1. 前置条件（缺一不可）

| 项 | 要求 | 自检 |
|---|---|---|
| 操作系统 | Windows 10/11 x64 | `[Environment]::OSVersion.VersionString` |
| DSH | DeepSeek Harness **桌面端**已安装且能启动 | 能找到 DSH 主程序（安装路径因机器而异，脚本里用变量，不要写死） |
| Node.js | **>= 22.5.0**（或 DSH 自带的 Node） | `node -v` |
| 浏览器 | Microsoft Edge | 存在 `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |
| 端口 | 3088（ERP）、9222（采集浏览器 CDP）空闲 | `Get-NetTCPConnection -LocalPort 3088 -State Listen` 应无输出 |
| 智赢账号 | 已开通、有可用店铺（BG 需要） | 见第 5 节 |

> 包内 **不带** 商品库、token/cookie、账号密码 —— 这些必须由用户首次登录/采集自己生成。

---

## 2. 解压与目录约定

把 zip 解压到**固定路径**（不要放临时目录/会被清理的下载缓存），例如：

```
<你的解压路径>\            ← 本文用 $PKG 表示这个路径
├─ AGENTS.md                 ← 装完后给后续 Agent 的第一入口
├─ INSTALL-AGENT.md          ← 本文件
├─ ARCHITECTURE.md / DESIGN.md / FRONTEND.md / PLANS.md / PRODUCT_SENSE.md
├─ docs\                     ← 全套文档（安装/操作/接口/数据字典/源码地图）
├─ 01-dsh-plugin\            ← DSH 插件 + ERP 后端（包名 zying-erp）
└─ 02-browser-extension\     ← Edge 扩展（MV3）
```

```powershell
$PKG = '<你的解压路径>'      # 改成实际解压路径, 例: Join-Path $env:USERPROFILE '搞薯条'
Set-Location $PKG
Get-ChildItem   # 应看到上面 7 项
```

---

## 3. 安装 DSH 插件（01-dsh-plugin）

### 3.1 建 junction 到当前 profile

```powershell
$PROFILE_DIR = Join-Path $env:USERPROFILE '.dsh\profiles\desktop'
$MODS = Join-Path $PROFILE_DIR 'node_modules'
New-Item -ItemType Directory -Path $MODS -Force | Out-Null
$target = Join-Path $MODS 'zying-erp'
if (Test-Path $target) { (Get-Item $target).Delete() }     # 只删链接，不删源目录
New-Item -ItemType Junction -Path $target -Target (Join-Path $PKG '01-dsh-plugin')
```

### 3.2 让 profile 认识这个包

编辑 `$PROFILE_DIR\package.json`，补齐两处（保留原有内容，只加行）：

```json
{
  "dependencies": { "zying-erp": "link:<你的解压路径>/01-dsh-plugin" },
  "dsh": { "profile": { "bundles": [ /* 原有项 */ , "zying-erp" ] } }
}
```

> 若是通过 DSH 插件管理界面安装（Plugins → Add plugin → 选 `01-dsh-plugin` 目录），DSH 会自动完成 3.1/3.2，**优先用界面方式**。

### 3.3 重启 DSH

**完全退出** DeepSeek Harness（托盘也要退出）再启动。启动即会：
- 注册 `zying_*` 工具（可用 `zying_health` 自检）
- 注册同源代理 `/api/zying-proxy`（给 DSH 界面用）
- 自动拉起 ERP 后端（3088）

### 3.4 确认后端起来

```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/health     # 期望 ok=True
```

没起来就手动拉起：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
$env:ZYING_DATA = "$env:USERPROFILE\.zying-erp\data"
Start-Process -FilePath '<DSH 主程序路径>' `
  -ArgumentList 'server.js','3088' `
  -WorkingDirectory (Join-Path $PKG '01-dsh-plugin\erp') -WindowStyle Hidden
```

---

## 4. 许可（MIT，无需授权文件）

本项目以 **MIT** 协议开源，**不需要任何授权**：

- 没有 `license.key` 这一步，也没有设备指纹 / 到期日 / 功能锁。
- 代码里保留了历史授权模块，但开关是 `01-dsh-plugin/erp/license.config.json` 里的 `enforce: false`，默认不校验。
- 想确认状态（可选）：

```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/license/status   # enforce=False 即视为完全放行
```

> 如果 `enforce` 被改成 `true`（例如你自己做二次分发时想加门禁），才需要授权文件；默认安装请保持 `false`。

---

## 5. 智赢数据源 token（BG/采集的前提）

三种方式，任选其一：

```powershell
# ① 从浏览器插件取（需第 6 步的采集浏览器 + 智赢选品插件已登录）
Invoke-RestMethod http://127.0.0.1:3088/api/zy/token -Method POST -Body '{"bootstrap":true}' -ContentType 'application/json'

# ② 手动贴 token
$b = @{ token = '<token>' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:3088/api/zy/token -Method POST -Body $b -ContentType 'application/json'

# ③ 账号密码登录（可能要短信验证码，按返回提示继续）
$b = @{ name='账号'; pwd='密码' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:3088/api/zy/login -Method POST -Body $b -ContentType 'application/json'
```

验收：

```powershell
$st = Invoke-RestMethod http://127.0.0.1:3088/api/zy/status
$st.hasToken; $st.tokenValid; $st.accounts; $st.usable      # 期望 True / True / 5 / 5
```

---

## 5.5 卖家精灵 Token（基础数据主通道：价格 / 排名 / 配送 / 品牌）

> **重要**：不配置卖家精灵 Token 时，面板和采集会自动降级走智赢接口或 `/dp/` 页面抓取（速度更慢且部分站点缺数据）。新电脑务必配好卖家精灵 Token！

三种方式，任选其一（**方式 A 最快，不需要装扩展也不需要开浏览器**）：

### 方式 A（最推荐，v1.4.0+ 内置）：在插件里直接扫码登录
1. 打开「搞薯条」插件 →「⚙️ 设置」→「🔑 卖家精灵 Token」→ 点 **「📱 扫码登录卖家精灵」**（浏览器扩展面板的「设置 → 🔮 卖家精灵 Token」里也有同样的按钮）。
2. 二维码会直接显示在面板里，用微信扫码（120 秒有效，过期点按钮重新出码）。
3. 扫完自动完成：换取扩展 token → 写入本地凭据 → 立刻用真实数据接口验证，成功后状态显示 ✅（失败会给出具体原因）。

对应后端接口（可脚本化，用于无界面环境）：
```powershell
$qr = Invoke-RestMethod 'http://127.0.0.1:3088/api/sprite/qr'          # {ok, ticket, qrUrl, expireSec}
# 浏览器/终端里显示 $qr.qrUrl 的二维码，用微信扫；然后轮询：
Invoke-RestMethod ('http://127.0.0.1:3088/api/sprite/qr-state?ticket=' + $qr.ticket)
#   state = waiting / expired / done；done 时带 user 与 probe(接口实测结果)
```

> 原理：走卖家精灵**官方扩展通道** `/v2/extension/wechat/getQrCodeTicket` → `getQrState` → `/v2/extension/wechat/signin?ticket=`，请求必须带 `language=cn`（英文会返回 `WeChat login is only available in Chinese`）与固定的 `Auth-FP` 设备指纹。

### 本地配置说明（AI 安装 / 换电脑必读）
- **凭据文件**：`%USERPROFILE%\.zying-erp\data\ss-auth.json`（JSON，权限按当前用户）：
```json
{
  "user": { "token": "<74 位左右的 token>", "nickname": "…", "email": "…" },
  "fp":   { "value": "<32 位十六进制设备指纹>", "expire": 1797254651884 },
  "savedAt": "2026-12-12T13:24:11.000Z"
}
```
- **token 有效期 48 小时**：过期后 `GET /api/sprite/status` 的 `fpExpired=true`，重新扫码即可；面板顶部会有黄色提示。
- **`fp.value` 必须固定**：它是登录时绑定的设备指纹，之后每次请求都用同一个 `Auth-FP`。**不要每次请求重新生成**，否则服务端会判 token 失效。扫码登录会自动沿用并保存它。
- **校验命令**（安装后必须跑）：
```powershell
$sp = Invoke-RestMethod 'http://127.0.0.1:3088/api/sprite/status?verify=1'
$sp.configured   # True
$sp.liveOk       # True  ← 为 False 时看 $sp.liveError
```
- **手动导入**（已有别的电脑的凭据时）：`POST /api/sprite/set-token`，body `{"token":"…","fp":"…"}`。
- **代理注意**：如果系统里设置了 `HTTP_PROXY/HTTPS_PROXY` 而代理本身不可用，卖家精灵请求会直接 `ECONNREFUSED 127.0.0.1:<代理端口>`。本项目已把卖家精灵请求改成**独立 https Agent 直连**（绕过系统代理），所以代理挂了不影响卖家精灵；但其它走全局代理的请求仍会受影响，建议把代理软件恢复正常。
- **常见报错**：
  | 现象 | 原因 / 处理 |
  |---|---|
  | `TOKEN expired. please sign out and login again.` | token 过期 → 重新扫码 |
  | `WeChat login is only available in Chinese` | 客户端 `language` 不是 `cn`（内置实现已固定 cn） |
  | `r is not defined` | 老版本 bug，v1.4.0 之后的 commit 已修 → 更新代码并重启 ERP |
  | `fetch failed` / `ECONNREFUSED` | 系统代理不可用 → 更新到已直连的版本，或修好代理 |

### 方式 B（推荐备选）：在采集浏览器安装并登录卖家精灵扩展，自动同步
1. 在第 6 节启动的**采集浏览器**（Edge 或 Chrome 均可）中，打开扩展商店搜索并安装官方 **「卖家精灵 SellerSprite」** 扩展（同时兼容 Edge 商店版 `ecanjpklimgeijdcdpdfoooofephbbln` 与 Chrome 商店版 `lnbmbgocenenhhhdojdielgnmeflbnfb`，无需写死 ID）。
2. 在采集浏览器中登录卖家精灵账号（也可调 `POST /api/sprite/open-login` 自动打开登录页）。
3. 触发同步并验证：
```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/sprite/sync-token -Method POST -Body '{}' -ContentType 'application/json'
```

### 方式 C（免装卖家精灵扩展）：直接导入 Token / 复用其他已登录电脑的 `ss-auth.json`
如果当前电脑不想装卖家精灵扩展，可直接把已登录电脑 `%USERPROFILE%\.zying-erp\data\ss-auth.json` 的内容提交给接口：
```powershell
$b = @{ token = '<user.token>'; fp = '<fp.value>' } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:3088/api/sprite/set-token -Method POST -Body $b -ContentType 'application/json'
```

验收：
```powershell
$sp = Invoke-RestMethod 'http://127.0.0.1:3088/api/sprite/status?verify=1'
$sp.configured; $sp.liveOk                                  # 期望 True / True
```

---

## 6. 采集浏览器 + Edge 扩展

### 6.1 启动带 CDP 的采集浏览器

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$ext  = Join-Path $PKG '02-browser-extension'
Start-Process $edge -ArgumentList @(
  '--remote-debugging-port=9222',
  "--user-data-dir=$env:LOCALAPPDATA\Microsoft\Edge\User",
  '--no-first-run','--no-default-browser-check',
  '--disable-features=DisableLoadExtensionCommandLineSwitch',
  "--load-extension=$ext",
  'https://www.amazon.co.uk/'
)
```

验收：`Invoke-RestMethod http://127.0.0.1:9222/json/version` → 返回 `Browser: Edg/...`

> **必须 headed**（不要 `--headless`）。这个 profile 里需要登录：Amazon 站点、智赢选品插件（如果要用 token bootstrap）。

### 6.2 如果扩展没随浏览器加载

`edge://extensions` → 打开「开发人员模式」→「加载解压缩的扩展」→ 选 `$PKG\02-browser-extension`。

验收：打开任意 Amazon 商品详情页 → 右侧出现 **🍟 圆球**（默认收起，点开是面板）。

### 6.3 采集浏览器「不弹窗」与后端「后台静默」（AI 安装时必须配置）

搞薯条会在两种情况下**自动拉起采集浏览器**：卖家精灵 Token 快到期自动续期（48h TTL，提前 4h）、以及面板里点「获取 Token / 登录卖家精灵」。如果每次都以普通窗口启动，用户会被反复弹窗打扰。安装时请配好下面两项，并把结论写进给用户的说明。

**① 采集浏览器启动模式**（环境变量，由 ERP 进程读取，改完要重启 ERP）

| `ZYING_COLLECT_BROWSER_MODE` | 行为 | 适用 |
|---|---|---|
| `minimized`（**默认**） | 每次拉起都是**任务栏最小化**窗口（`--start-minimized` + `-WindowStyle Minimized`） | 日常使用，不打扰用户 |
| `offscreen` | 窗口放在 `-32000,-32000`（**有头但完全离屏**，风控更友好） | 想彻底看不见窗口 |
| `visible` | 老行为：完整可见窗口 | 首次登录卖家精灵 / 排查问题 |

Windows 持久化（当前用户，重启后仍生效）：

```powershell
[Environment]::SetEnvironmentVariable('ZYING_COLLECT_BROWSER_MODE','minimized','User')
```

> 注意：**不要**用 `--headless` 代替。采集浏览器必须是有头（headed）的，否则 Amazon 风控与卖家精灵登录都会失败；「不弹窗」靠最小化/离屏，不靠无头。

**② 后端（网关 3088）后台运行，不弹终端**

- 插件自带启动器 `lib/erp-launcher.js` 已经是 `detached + windowsHide + stdio:'ignore' + unref()`，**正常由 DSH 拉起时不会出现控制台窗口**；此时 `3088` 的监听进程就是 `DeepSeek Harness.exe` 本体（验证：`Get-NetTCPConnection -LocalPort 3088` 的 OwningProcess 是 DSH）。
- 如果你是**手动**启动 ERP（例如自己写脚本），务必用隐藏方式并落日志，不要留一个黑窗口：

```powershell
$pkg = '<你的安装目录>'
Start-Process -FilePath 'node' -ArgumentList @('erp/server.js','3088') `
  -WorkingDirectory (Join-Path $pkg 'erp') -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $pkg 'erp/logs/erp.out.log') `
  -RedirectStandardError  (Join-Path $pkg 'erp/logs/erp.err.log')
```

- 日志目录不存在时先 `New-Item -ItemType Directory -Force (Join-Path $pkg 'erp/logs')`；出问题先看这两个日志，别去翻有没有窗口。

**③ 验收（装完必须逐项确认）**

```powershell
# 只应存在一个采集浏览器、且 CDP 可用
Invoke-RestMethod http://127.0.0.1:9222/json/version
(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" |
  Where-Object { $_.CommandLine -like '*remote-debugging-port=9222*' }).Count   # 1
# 后端健康
(Invoke-RestMethod http://127.0.0.1:3088/api/health).ok                        # True
```

**④ 给用户的说明里要写清**：采集浏览器会常驻（最小化/离屏），**关掉它就采不了页**；它由插件按需拉起，不需要用户自己点。若用户希望「完全看不见」，把上面的环境变量改成 `offscreen` 后重启 ERP。

---

## 7. 验收清单（必须全过）

```powershell
# 1 后端
(Invoke-RestMethod http://127.0.0.1:3088/api/health).ok                       # True
# 2 数据源
$st = Invoke-RestMethod http://127.0.0.1:3088/api/zy/status
$st.tokenValid; $st.usable                                                    # True; 5
# 3 采集浏览器
(Invoke-RestMethod http://127.0.0.1:9222/json/version).Browser                # Edg/...
# 4 HTTP 抓取链路（不产生副作用）
$p = Invoke-RestMethod 'http://127.0.0.1:3088/api/collect/hc-probe?site=uk&url=https://www.amazon.co.uk/s%3Fk%3Dtest'
$p.ok; $p.status; $p.asinCount                                                # True; 200; >0
# 5 商品库(可选, 空库也正常)
(Invoke-RestMethod http://127.0.0.1:3088/api/products?limit=1).ok              # True
# 6 DSH 界面：打开「搞薯条」页签，应能看到各个业务页签
#   采集面板 / 商品管理 / 知产查重 / 选品归档
```

**可选功能验收**（会真的写数据，先问用户）：

```powershell
# 采一个列表页（异步，30~90 秒）
$b = @{ url='https://www.amazon.co.uk/s?k=phone+case'; maxItems=5; maxPages=1 } | ConvertTo-Json
Invoke-RestMethod http://127.0.0.1:3088/api/collect/direct -Method POST -Body $b -ContentType 'application/json'
# 进度 → 采集后流水线（BG→分类→可售站点取数）
Invoke-RestMethod http://127.0.0.1:3088/api/collect/direct/status
Invoke-RestMethod http://127.0.0.1:3088/api/collect/post-status
# 只看可售
Invoke-RestMethod 'http://127.0.0.1:3088/api/products?limit=5&sellState=sellable'
```

---

## 8. 故障对照表

| 症状 | 定位 | 处理 |
|---|---|---|
| 后端启动即退出，报 `node:sqlite` / `No such built-in module` | `node -v` | Node < 22.5.0：升级 Node，或改用 DSH 自带 Node（`ELECTRON_RUN_AS_NODE=1`） |
| 采集报「还没有 token」 | `GET /api/zy/status` | 第 5 节；token 过期用账号密码重登 |
| 获取卖家精灵 Token 失败 / 提示未安装扩展 | `node 01-dsh-plugin/scripts/doctor.cjs` | 第 5.5 节：在采集浏览器装 Edge/Chrome 商店版卖家精灵扩展并登录，或用 `POST /api/sprite/set-token` 直接导入 |
| 面板基础数据走了智赢而不是卖家精灵 | `GET /api/sprite/status?verify=1` | 确认 `configured=True` 且 `liveOk=True`；未配卖家精灵 Token 时系统会自动降级走智赢 |
| 采集抓 0 个商品 | `GET /api/collect/hc-probe?site=uk&url=…` | `challenge=true`/`cookieCount=0` → 浏览器重新登录 Amazon；`asinCount=0` 且 200 → 该链接是 JS 渲染页（换列表页） |
| 3088 `EADDRINUSE` | `Get-NetTCPConnection -LocalPort 3088 -State Listen` | 杀掉旧进程再启动 |
| 9222 连不上 | `GET /api/browser/status` | 用 6.1 命令重开浏览器；确认没开 headless |
| 面板显示「Extension context invalidated」 | — | 扩展重载后必须 F5 刷新页面 |
| 界面空白 / 重复注册告警 | DSH 控制台 | 客户端插件改动后必须**完全重启 DSH**；不要重复注册同一 bundle |
| 插件没出现「搞薯条」页签 | `$PROFILE_DIR\package.json` | 确认 `dependencies` 与 `dsh.profile.bundles` 都有 `zying-erp`，且 junction 存在 |
| 商品库查询总为空 | `GET /api/products?limit=1` | 正常（新装是空库），先按第 6/7 节采集 |

---

## 9. 安装完成后要告诉用户什么

1. 三件套版本：插件 `zying-erp` 1.4.0（MIT）、扩展 2.11.27、ERP 端口 3088（Node.js >= 22.5.0）。
2. 数据目录位置：`%USERPROFILE%\.zying-erp\data`（商品库是其中的 `products.db`，**整个目录才是完整数据**，备份就拷它）。
3. 智赢店铺可用数 / token 状态。
4. 采集浏览器会常驻（默认**任务栏最小化**，可用 `ZYING_COLLECT_BROWSER_MODE=offscreen` 改成完全离屏）；**关掉它就采不了页**，但它由插件按需拉起，不需要用户自己点。
5. ERP（网关 3088）默认由 DSH 插件在后台拉起，**不显示控制台窗口**；手动启动时请用 6.3 里的隐藏方式 + 日志文件。
6. 重启矩阵：改 `erp/*.js` → 重启 ERP；改 `lib/client.js` → 重启 DSH；改扩展 → 重载扩展 + F5。

---

## 10. 深度文档（装完后按需读）

| 你的下一步 | 读这个 |
|---|---|
| 日常怎么用（采集/筛选/上架/导出） | `docs/operations/runbook.md` |
| 后端接口清单 | `docs/generated/api-reference.md` |
| 数据文件与字段字典 | `docs/generated/db-schema.md` |
| DSH 工具清单 | `docs/generated/tool-reference.md` |
| 源码怎么分层、改哪里 | `AGENTS.md`、`docs/generated/source-map.md` |
| 算价口径 / 采集后流水线 | `docs/design-docs/*.md` |
| 已知问题与后续计划 | `PLANS.md`、`docs/exec-plans/` |

---

**版本**：插件 `zying-erp` 1.4.0（MIT）/ 浏览器扩展 2.11.27 / 文档 `docs/` 40 篇。
**许可**：MIT，见仓库根目录 `LICENSE`。
