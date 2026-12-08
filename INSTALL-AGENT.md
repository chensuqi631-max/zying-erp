# INSTALL-AGENT.md — 给 AI Agent 的安装与验收手册

> **你是谁**：接到「把这个包装到这台 Windows 机器上」的 Agent。
> **你的目标**：让「搞薯条」三件套跑起来并通过第 7 节全部验收；不是你改代码。
> **完成定义**：验收命令全部返回期望值 + 界面上能看到「搞薯条」页签 + 采集浏览器能出 🍟 面板。
> **预计耗时**：15–30 分钟（取决于是否已有智赢账号与可用的 Node.js）。
> **许可**：MIT，开源免费，**不需要任何授权文件**（见第 4 节）。

---

## 0. 安全与禁忌（先读，违反会直接搞坏环境）

| 禁止 | 原因 |
|---|---|
| 删除/重命名本仓库根目录 | DSH profile 用 **junction** 指向它，删了插件直接失效 |
| 重命名/移动 `extension/` 目录 | Edge 用目录路径加载扩展，路径变了扩展失效（需重新加载） |
| 手改 `%USERPROFILE%\.zying-erp\data` 下的 `products.db`、`machine.json`、`.ifast-acct.key` | 分别是商品库（SQLite 单文件） / 设备标识 / 账号加密密钥，改坏不可恢复 |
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

> 仓库内 **不带** 商品库、token/cookie、账号密码 —— 这些必须由用户首次登录/采集自己生成。

---

## 2. 克隆/解压与目录约定

把仓库克隆或解压到**固定路径**（不要放临时目录/会被清理的下载缓存），例如：

```
<你的仓库路径>\              ← 本文用 $PKG 表示这个路径（本身即 DSH 插件根）
├─ index.js                  ← DSH 插件入口（包名 zying-erp v1.4.0）
├─ package.json / cordis.patch.yml / LICENSE
├─ INSTALL-AGENT.md          ← 本文件
├─ lib\                      ← DSH 界面与 ERP 启动器
├─ erp\                      ← ERP 后端（127.0.0.1:3088）
├─ scripts\                  ← 语法/路由/卫生/ESM 自检门禁
├─ extension\                ← Edge 扩展（MV3 v2.11.27）
└─ docs\                     ← 全套文档（含 AGENTS.md、架构、接口、数据字典、运维）
```

```powershell
$PKG = '<你的仓库路径>'      # 改成实际路径, 例: Join-Path $env:USERPROFILE 'zying-erp'
Set-Location $PKG
Get-ChildItem   # 应看到 index.js、lib、erp、extension、docs、package.json 等
```

---

## 3. 安装 DSH 插件（三选一）

### 3.A 插件市场（推荐）

DSH → **插件 → 插件市场** → 搜索「搞薯条」或「智赢ERP」→ 安装 → 重启 DSH。

### 3.B 命令行安装（GitHub Release tarball）

```powershell
# 需 v1.4.0 Release 附件已上传；若返回 404，请改用下方 3.C 从源码仓库直接克隆安装
dsh plugin --profile web add "https://github.com/chensuqi631-max/zying-erp/releases/download/v1.4.0/zying-erp-1.4.0.tgz"
```

### 3.C 从源码仓库直接克隆并安装（任意时刻可用）

```powershell
# 1) 若尚未获取源码，先直接克隆到固定目录
$PKG = Join-Path $env:USERPROFILE 'zying-erp'
git clone https://github.com/chensuqi631-max/zying-erp.git $PKG

# 2) 建 junction 到当前 profile（或直接在 DSH 插件管理界面选 $PKG）
$PROFILE_DIR = Join-Path $env:USERPROFILE '.dsh\profiles\desktop'
$MODS = Join-Path $PROFILE_DIR 'node_modules'
New-Item -ItemType Directory -Path $MODS -Force | Out-Null
$target = Join-Path $MODS 'zying-erp'
if (Test-Path $target) { (Get-Item $target -Force).Delete() }     # 只删链接，不删源目录
New-Item -ItemType Junction -Path $target -Target $PKG
```

再编辑 `$PROFILE_DIR\package.json`，补齐两处（保留原有内容，只加行）：

```json
{
  "dependencies": { "zying-erp": "link:<你的仓库路径>" },
  "dsh": { "profile": { "bundles": [ /* 原有项 */ , "zying-erp" ] } }
}
```

> 若是通过 DSH 插件管理界面安装（Plugins → Add plugin → 选 `$PKG` 目录），DSH 会自动完成上述配置，**优先用界面方式**。

### 3.D 重启 DSH 并确认后端起来

**完全退出** DeepSeek Harness（托盘也要退出）再启动。启动即会：
- 注册 `zying_*` 工具（可用 `zying_health` 自检）
- 注册同源代理 `/api/zying-proxy`（给 DSH 界面用）
- 自动拉起 ERP 后端（3088）

```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/health     # 期望 ok=True
```

没起来就手动拉起：

```powershell
$env:ELECTRON_RUN_AS_NODE='1'
$env:ZYING_DATA = "$env:USERPROFILE\.zying-erp\data"
Start-Process -FilePath '<DSH 主程序路径>' `
  -ArgumentList 'server.js','3088' `
  -WorkingDirectory (Join-Path $PKG 'erp') -WindowStyle Hidden
```

---

## 4. 许可（MIT，无需授权文件）

本项目以 **MIT** 协议开源，**不需要任何授权**：

- 没有 `license.key` 这一步，也没有设备指纹 / 到期日 / 功能锁。
- 代码里保留了历史授权模块，但开关是 `erp/license.config.json` 里的 `enforce: false`，默认不校验。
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
$st.hasToken; $st.tokenValid; $st.accounts; $st.usable      # 期望 True / True / >0 / >0
```

---

## 6. 采集浏览器 + Edge 扩展

### 6.1 启动带 CDP 的采集浏览器

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$ext  = Join-Path $PKG 'extension'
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

`edge://extensions` → 打开「开发人员模式」→「加载解压缩的扩展」→ 选 `$PKG\extension`。

验收：打开任意 Amazon 商品详情页 → 右侧出现 **🍟 圆球**（默认收起，点开是面板）。

---

## 7. 验收清单（必须全过）

```powershell
# 1 后端
(Invoke-RestMethod http://127.0.0.1:3088/api/health).ok                       # True
# 2 数据源
$st = Invoke-RestMethod http://127.0.0.1:3088/api/zy/status
$st.tokenValid; $st.usable                                                    # True; >0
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
| 采集报「还没有 token」 | `GET /api/zy/status` | 第 5 节；token 过期用 `{bootstrap:true}` 重新取 |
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
4. 采集浏览器必须保持这个窗口开着（关了就采不了页）。
5. 重启矩阵：改 `erp/*.js` → 重启 ERP；改 `lib/client.js` → 重启 DSH；改 `extension/*` → 重载扩展 + F5。

---

## 10. 深度文档（装完后按需读）

| 你的下一步 | 读这个 |
|---|---|
| 日常怎么用（采集/筛选/上架/导出） | `docs/operations/runbook.md` |
| 后端接口清单 | `docs/generated/api-reference.md` |
| 数据文件与字段字典 | `docs/generated/db-schema.md` |
| DSH 工具清单 | `docs/generated/tool-reference.md` |
| 源码怎么分层、改哪里 | `docs/AGENTS.md`、`docs/generated/source-map.md` |
| 算价口径 / 采集后流水线 | `docs/design-docs/*.md` |
| 已知问题与后续计划 | `docs/PLANS.md`、`docs/exec-plans/` |

---

**版本**：插件 `zying-erp` 1.4.0（MIT）/ 浏览器扩展 2.11.27。
**许可**：MIT，见仓库根目录 `LICENSE`。
