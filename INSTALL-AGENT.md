# 搞薯条 ERP — AI 安装与配置手册

> 面向对象：**AI 助手**（按本文一步步操作即可完成安装/配置/排障）。
> 人也可以读，但文中特意写了很多「为什么」「怎么验证」「失败怎么办」，都是给 AI 用的判据。
>
> 版本：1.4.0+（含 HTTP 实时数据通道、卖家精灵扫码登录、商品库健康度清理）
> 适用系统：Windows 10/11（主力）、macOS/Linux 可用但采集浏览器相关功能需自行改路径

---

## 0. 这份文档怎么用

1. **先读第 1 章**：搞清楚三个组成部分（ERP 后端 / DSH 插件面板 / 浏览器扩展）谁依赖谁。
2. **按第 4 章顺序装**：每一步末尾都有「验收」命令，**没通过不要往下走**。
3. **第 6 章配数据源**：卖家精灵、智赢、ifast、Amazon 是四个独立数据源，缺谁少谁的数据。
4. **第 7/8 章是重点**：采集功能、搞薯条面板的配置与常见坑。
5. 出问题时直接查 **第 10 章故障表**。

AI 执行纪律：
- 改任何配置文件前先备份（`.bak-YYYYMMDD`）。
- 每步「验收」不通过时，**先按该步的「失败排查」处理，不要跳过**。
- 不要把 token/cookie/账号密码写进 git 仓库或聊天记录。

---

## 1. 系统组成与数据流

```
┌──────────────────────────────┐
│ 采集浏览器（Edge，CDP 9222）  │  ← Amazon 登录 Cookie / 页面 DOM / 抓取
│  + 搞薯条浏览器扩展            │  ← Amazon 页面右下角「🍟 搞薯条ERP」面板
└───────────┬──────────────────┘
            │ HTTP 127.0.0.1:3088
┌───────────▼──────────────────┐
│ ERP 后端（node erp/server.js）│  ← 采集/筛选/商品库/BG/利润/上架，SQLite 存库
│ 端口 3088（默认仅本机）        │
└───────────┬──────────────────┘
            │ 同源代理 /api/zying-proxy
┌───────────▼──────────────────┐
│ DSH 插件（01-dsh-plugin）      │  ← DSH 内置面板（采集/商品管理/知产/归档/设置）
└──────────────────────────────┘
```

| 组成 | 位置 | 作用 | 缺了会怎样 |
|---|---|---|---|
| **ERP 后端** | `01-dsh-plugin/erp/server.js` | 所有业务逻辑与数据（采集、筛选、商品库、BG、利润、上架） | 一切功能报 `proxy-unavailable` / 连不上 3088 |
| **DSH 插件面板** | `01-dsh-plugin/lib/client.js` | Orca/DSH 里的中文面板（5 个页签） | DSH 里看不到「搞薯条」页签 |
| **浏览器扩展** | `02-browser-extension/` | Amazon 页面悬浮面板 + 列表页批量信息 + 登录态 | Amazon 页面无悬浮面板；部分采集依赖浏览器 Cookie |

数据流（采集一次）：
```
采集入口（插件面板/扩展/API） → ERP 调度 links-collector
  → 打开采集浏览器（CDP）或直连 HTTP /dp/ 页面
  → amazon-list-parser / amazon-detail-parser 解析
  → filter-engine 过滤 → BG（智赢）判定 → products-db 写 SQLite
  → 面板读 /api/products 等接口展示
```

---

## 2. 环境要求与前置账号

### 2.1 软件

| 项 | 要求 | 检查 |
|---|---|---|
| Node.js | **≥ 22.5**（用 `node:sqlite` 内置模块） | `node -v` |
| Edge 或 Chrome | 任意新版（采集浏览器要求 **headed**） | `msedge --version` |
| Orca / DSH | 已安装并登录（装插件面板用） | DSH 能正常打开 |
| PowerShell | Windows 自带（脚本用） | `pwsh -v` |

> ⚠ **绝不能把采集浏览器设成 headless**：Amazon 会直接判定机器人，采集全部失败。
> 隐藏窗口用「最小化」或「离屏定位」，不要用 `--headless`。

### 2.2 账号（决定哪些功能可用）

| 账号 | 用途 | 缺失影响 |
|---|---|---|
| **卖家精灵**（sellersprite.com） | 市场数据（批量预览、兜底） | 批量数据少一档 |
| **智赢 ERP**（erp.zying.net） | 店铺列表、BG 可售判定、运费、上架 | `BG 检测失败`、无法上架 |
| **ifast**（www.ifast.top） | 上架目标平台 + 已上架商品同步 | `ifast 实时查询失败` |
| **Amazon** | 采集浏览器里登录（Cookie 供 HTTP 抓取） | HTTP 抓取全部失败（验证页） |

四个账号**相互独立**，没配的那个只影响它自己那块数据。

---

## 3. 目录结构

```
搞薯条/                          ← 源码根（不是 git 仓库）
├── 01-dsh-plugin/               ← DSH 插件 + ERP 后端
│   ├── index.js                 ← 插件入口（路由注册、同源代理）
│   ├── lib/client.js            ← 面板 UI（React，5 个页签）
│   ├── cordis.patch.yml         ← 插件补丁
│   ├── package.json             ← npm 脚本（verify 等）
│   ├── erp/                     ← 后端
│   │   ├── server.js            ← 主服务（路由 + 采集 + 筛选 + 商品库）
│   │   ├── links-collector.js   ← 多链接采集调度
│   │   ├── link-jobs.js         ← 采集任务断点续跑
│   │   ├── amazon-list-parser.js / amazon-detail-parser.js
│   │   ├── sellersprite-api.js  ← 卖家精灵接口
│   │   ├── zy-standalone.js / zy-accounts.js / zy-freight.js ← 智赢
│   │   ├── ifast-client.js      ← ifast
│   │   ├── products-db.js       ← SQLite 商品库
│   │   ├── modules/             ← bg-cache / filter-engine / collect-reports / sell-state
│   │   └── scripts/             ← unit-test.cjs / smoke-test.cjs
│   └── scripts/                 ← check-syntax / check-routes / check-hygiene / sync-and-verify
├── 02-browser-extension/        ← 浏览器扩展（manifest v3）
└── docs/                        ← 补充文档
```

### 3.1 数据目录（最重要）

```
%USERPROFILE%\.zying-erp\data\
├── products.db            ← 商品库主存储（SQLite，可能 100MB+）
├── products.json          ← 旧版导出/备份（不再作主存储）
├── selection-archive.json ← 选品归档
├── listing-records.json   ← 上架台账（哪个 ASIN 上了哪个站）
├── listing-claims.json    ← 认领/占用记录
├── collect-reports.json   ← 采集记录
├── ifast-items.json       ← ifast 已上架商品缓存
├── ip-cache.json          ← 知产查重缓存
├── ss-auth.json           ← 卖家精灵凭据（token + 设备指纹，48h）
├── zy-tokens.json         ← 智赢 token
├── zy-accounts.json       ← 智赢账号
├── ifast-cookie.json      ← ifast 登录态
└── bg-cache.json          ← BG 检测结果缓存（72h）
```

**备份就备份整个 `data` 目录**；换机器只拷这一个目录 + 重新登录三方账号。

---

## 4. 安装步骤（按顺序，每步有验收）

### Step 1 — 放代码

```powershell
$PKG = '<搞薯条源码目录>'   # 例如 D:\apps\搞薯条
Test-Path "$PKG\01-dsh-plugin\erp\server.js"   # 期望 True
```

### Step 2 — 检查 Node 与依赖

```powershell
node -v                                          # 期望 v22.5.0 或更高
cd "$PKG\01-dsh-plugin"; npm install             # 无第三方二进制依赖，秒完成
```

**失败排查**：`node:sqlite` 报错 → Node 版本太低，升级 Node。

### Step 3 — 数据目录

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.zying-erp\data" | Out-Null
$env:ZYING_DATA = "$env:USERPROFILE\.zying-erp\data"
```

### Step 4 — 启动 ERP 后端

```powershell
$env:ZYING_DATA = "$env:USERPROFILE\.zying-erp\data"
cd "$PKG\01-dsh-plugin\erp"
node server.js 3088
```

**验收**：
```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/health
# 期望 {"ok":true,…, "port":3088}
```

**失败排查**：
- `EADDRINUSE` → `Get-NetTCPConnection -LocalPort 3088 -State Listen` 找到 PID 结束。
- `⚠ 当前未启用授权校验` → 开发模式，正常；分发前改 `erp/license.config.json`。

### Step 5 — 安装 DSH 插件

1. 把 `01-dsh-plugin` 装进 DSH 插件目录。
2. 重启 DSH。
3. **验收**：DSH 里出现「搞薯条」页签，5 个子页签可见。
4. `proxy-unavailable` → ERP 没起（回到 Step 4）。

### Step 6 — 安装浏览器扩展

**Edge（推荐）**：
1. `edge://extensions` → 打开「开发人员模式」
2. 「加载解压缩的扩展」→ 选 `02-browser-extension`
3. **验收**：Amazon 商品页右下角有橙色「🍟」按钮，点开有面板

**ego lite / Chrome**：地址换成 `ego://extensions` / `chrome://extensions`。

**注意**：手动加载的扩展**重启浏览器后可能需要重新启用**。

### Step 7 — 启动采集浏览器（带 CDP）

```powershell
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$prof = "$env:LOCALAPPDATA\Microsoft\Edge\User"
$ext  = "$PKG\02-browser-extension"
Start-Process $edge -ArgumentList @(
  '--remote-debugging-port=9222',
  "--user-data-dir=$prof",
  '--no-first-run','--no-default-browser-check',
  '--disable-features=DisableLoadExtensionCommandLineSwitch',
  "--load-extension=$ext",
  '--start-minimized'
) -WindowStyle Minimized
```

**验收**：`Invoke-RestMethod http://127.0.0.1:9222/json/version`

**为什么必须开着**：HTTP 抓 Amazon 页面要用这个浏览器里的**登录 Cookie**；关掉后抓回验证页，面板显示空/旧数据（最常见的「数据不对」原因）。

### Step 8 — 商品库初始化/迁移

首次为空库；迁移机器就拷旧的 `products.db`。

**验收**：`Invoke-RestMethod http://127.0.0.1:3088/api/products/health`

---

## 5. 环境变量全表

| 变量 | 默认 | 作用 | 什么时候改 |
|---|---|---|---|
| `ZYING_DATA` | `erp/data` | 数据目录（**生产必须设**到用户目录） | 安装/迁移 |
| `ZYING_HOST` | `127.0.0.1` | 监听地址；`0.0.0.0` 才允许局域网访问 | 多机访问（有风险） |
| `ZYING_HTTP_CONC` | `6` | HTTP 抓页面并发数 | 更快 → 8；被风控 → 3 |
| `ZYING_HTTP_TTL_MS` | `600000` | HTTP 结果陈旧缓存（10 分钟） | 更实时 → 60000 |
| `ZYING_SPRITE_MODE` | `off` | 采集是否用卖家精灵批量预取；`auto` 开启 | 想加速批量采集（数据口径不同） |
| `ZYING_KEEP_PROXY` | 未设 | 设 `1` 保留系统代理；默认启动清代理直连 | 公司网络必须走代理 |
| `ZYING_COLLECT_BROWSER_MODE` | `minimized` | 自动拉起的采集浏览器窗口：`minimized`/`offscreen`/`visible` | 首次登录用 `visible` |
| `ZYING_CDP_PORT` | `9222` | 采集浏览器调试端口 | 端口冲突 |
| `ZYING_COLLECT_EXT` | 自动探测 | 采集浏览器加载的扩展目录 | 扩展路径非标准 |
| `ZYING_BODY_LIMIT` | 内置 | 请求体上限 | 大文件导入 |
| `ZYING_TOKEN` | 未设 | 外部调用鉴权 token | 安全加固 |
| `ZYING_SECURITY_WASM` | `$ZYING_DATA\zy-security.wasm` | 智赢签名模块路径（**开源版不含，需自备**） | 换位置/多份 wasm 时 |

> 代理：ERP 启动会**同步清掉 `HTTP(S)_PROXY`**（死代理会让所有 fetch 报 `fetch failed`）。要保留就设 `ZYING_KEEP_PROXY=1`。

---

## 6. 数据源配置

### 6.1 卖家精灵（市场数据）

**三种拿 Token 的方式**（设置 → 🔑 卖家精灵 Token）：

| 方式 | 操作 | 扩展 | 浏览器 |
|---|---|---|---|
| ① **扫码登录**（推荐） | 「📱 扫码登录卖家精灵」→ 微信扫码 → 自动保存验证 | ❌ | ❌ |
| ② **网页登录兑换** | 采集浏览器登录 sellersprite.com →「🔑 从浏览器获取 Token」→ 后端走官方续期 `/v2/extension/tk/signin` | ❌ | ✅ |
| ③ 导入 | `POST /api/sprite/set-token` `{"token","fp"}` | ❌ | ❌ |

**验收**：`Invoke-RestMethod 'http://127.0.0.1:3088/api/sprite/status?verify=1'` → `configured/liveOk` 都 True

**关键认知**：
- 卖家精灵 `price` 是**某卖家挂牌价，不是 Buy Box**（多卖家商品差很多）
- 面板/采集的**价格/排名/配送以 HTTP 解析亚马逊为准**，卖家精灵做批量预览/兜底
- token 48h；guest 账号更短，建议正式账号
- `ss-auth.json` 的 `fp.value` 是设备指纹，**不要每次重生成**

### 6.2 智赢 ERP（店铺/BG/运费/上架）

> ⚠ **开源版不含闭源签名模块 `zy-security.wasm`**。智赢登录/BG 检测依赖它：
> - 把自备的 `zy-security.wasm` 放到 `%USERPROFILE%\.zying-erp\data\zy-security.wasm`
>   （或 `$ZYING_DATA\zy-security.wasm`；也可用环境变量 `ZYING_SECURITY_WASM` 指向任意路径）
> - **放置后无需重启 ERP**，直接重新点「登录并保存」即可
> - 仓库**不随包分发、也不允许提交任何 `.wasm`**；没有这个文件时登录会报
>   `缺少签名模块: …zy-security.wasm`
> - **不需要 BG 检测可以完全不配智赢账号**：不影响 HTTP 实时采集、面板站点数据、卖家精灵与 ifast 上架

设置 →「👤 智赢账号管理」→ 账号密码 → 登录并保存（短信验证码按提示）。

**验收**：`/api/zy/status` 的 `tokenValid` True、`accounts` 非空

**失败排查**：
- `缺少签名模块: …zy-security.wasm` → 按上面说明放好 wasm 文件（无需重启）
- `token expired` → 重新登录
- `用户名或密码错误，如果错误超过5次将禁止5分钟` → **别连续试**，等 5 分钟或官网确认密码

### 6.3 ifast（上架平台）

采集浏览器登录 `https://www.ifast.top` → 设置 → ifast 直连 →「从浏览器同步登录态」

**验收**：`/api/ifast/status` 的 `ok` True、shops/sites 非空

### 6.4 Amazon（采集 Cookie）

采集浏览器里登录每个目标站点（UK/DE/FR/IT/ES/AU…），**保持浏览器运行**。

**验收**：`GET /api/products/http-probe?asin=B0FFN19MVJ&sites=uk,de` 每站有 price/rankParent，无「HTTP 解析失败」

---

## 7. 采集功能（重点）

### 7.1 三种入口

| 入口 | 位置 | 适合 |
|---|---|---|
| 单/多链接采集 | 采集面板 → 粘贴链接（一行一个） | 指定商品/店铺 URL |
| 店铺链接采集 | 采集面板 →「店铺链接」 | 抓整店（分页 + 品牌跳转） |
| 扩展采集 | Amazon 列表/商品页悬浮面板 | 边看边采 |

底层接口：
```
POST /api/collect/shop-links               多链接采集（返回 jobId）
GET  /api/collect/link-jobs                任务列表（计数）
GET  /api/collect/link-job?jobId=x&full=1  全量单元结果
GET  /api/collect/links-result             最近一次结果
POST /api/collect/stop                     停止
POST /api/collect/seeds                    采集种子（店铺/品牌）
GET  /api/collect/progress                 进度
GET  /api/collect/seeds                    种子列表
```

### 7.2 采集浏览器（必须）

- 端口 **9222**，建议独立 profile
- 必须加载搞薯条扩展（登录态/同源请求）
- 形态：`minimized`（默认）/`offscreen`/`visible`
- **不要 headless**

ERP 采集前会探测 9222，不通自动 `ensureCollectBrowser()` 拉起（日志有活动记录）。

### 7.3 参数与数据源

| 参数 | 位置 | 说明 |
|---|---|---|
| 站点 | 采集面板 | 多选 UK/DE/FR/IT/ES/AU… |
| 过滤规则 | 采集面板「筛选条件」 | 价格/排名/评分/评论数/月销/品牌/类目/BG/卖家数（`filter-engine`） |
| BG 可售 | 采集面板 | 依赖智赢账号 |
| 并发 | `ZYING_HTTP_CONC` | 默认 6；采集通道自适应 2~6 |
| 卖家精灵预取 | `ZYING_SPRITE_MODE` | 默认 `off`（纯 HTTP）；`auto` 开启 |
| 明细抓取 | 自动 | 列表解析 → 详情解析 |

### 7.4 采集质量要点

1. **价格解析**：优先 `#apex-pricetopay-accessibility-label`，其次 `a-offscreen`（跳过空值）→ `a-price-whole + fraction`。**别用 parseInt**（12.99 → 12）。
2. **排名**：`rankParent` + `rankChild`；子变体无 BSR 用父 ASIN 兜底。
3. **失败重试**：HTTP 失败重试一次（验证页常见）。
4. **失败不缓存**：只缓存 45 秒，避免站点锁死空值。
5. **风控**：并发 ≤ 8；连续验证页就降并发/换 Cookie。

### 7.5 断点续跑

- 粒度：**链接 / 卖家 / 品牌**（无页级 checkpoint）
- 续跑：`POST /api/collect/shop-links` `{jobId:"…"}`，或 `jobId:"last"`

### 7.6 结果在哪

- 商品库 `products.db`（主存储）
- 采集记录 `collect-reports.json`（面板「采集记录」）
- 接口：`GET /api/products?…`、`GET /api/collect/logs`

---

## 8. 搞薯条面板（重点）

五个页签：**🛰 采集面板 / 📦 商品管理 / ⚖️ 知产查重 / 🗄 选品归档 / ⚙️ 设置**

### 8.1 采集面板

- 粘贴链接/店铺链接/品牌 → 选站点与筛选条件 → 开始
- 实时进度、可停止、采集记录
- 筛选条件可保存为规则（`/api/collect-rules`）

### 8.2 商品管理

- 列表：筛选（时间/站点/类目/价格/排名/BG/上架状态）→ 分页
- 卡片：品牌、价格、排名、评分、月销、BG、上架状态
- 详情：价格/运费/利润测算、变体、上架到 ifast、导出 Excel
- **商品库健康度**：条数/体积/内存超阈值顶部橙色告警
  - 阈值：商品数 **> 100,000** 或库 **> 300MB** 或 RSS **> 900MB**
  - 清理：`POST /api/products/cleanup`（默认清不可售 + 90 天未更新，可选空壳），执行后 `VACUUM`
  - 接口：`GET /api/products/health`

### 8.3 站点数据（面板站点表 / 扩展面板）

- **数据源：HTTP 实时解析 Amazon `/dp/` 页面**（与官方一致），不是卖家精灵
- 并发 6、单站 8s 超时、10 分钟陈旧缓存 + 后台刷新（重复打开 0.01s）
- 字段 `source: "http"`；失败显示「HTTP 解析失败（验证页/无 Cookie）」
- 单商品核对：`GET /api/products/http-probe?asin=…&sites=uk,de,fr`

### 8.4 知产查重 / 选品归档

- 知产：`/api/ip/*`（缓存 `ip-cache.json`）
- 归档：`/api/archive/*`（独立于商品库）

### 8.5 设置

| 分区 | 关键项 |
|---|---|
| 🔑 卖家精灵 Token | 扫码登录 / 从浏览器获取 / 检测状态 / 打开登录页 |
| 👤 智赢账号管理 | 账号密码登录、token 列表与切换 |
| ifast 直连 | 登录、从浏览器同步登录态、账号列表 |
| 采集浏览器 / 服务器 | 端口、活动流水、开关 |
| 授权 | `license.config.json`（enforce=false 为开发模式） |
| 界面缩放、导出设置 | 本地偏好 |

### 8.6 扩展悬浮面板（Amazon 页面）

- 商品页：① 商品信息（**BuyBox/排名优先实时，标「· 实时」**）② 变体与算价 ③ 运费 ④ 上架店铺 ⑤ BG 多站点检测表
- 站点表：站点 / BG 结果 / 配送 / 排名 / 价格 / 上架状态 / 检测时间
  - 数值只取 **HTTP 实时**（`S.siteStats`），BG 列只显示可售判定
- 列表页：批量卡片（`/api/zy/cards`）

---

## 9. 健康检查与验收

```powershell
cd "$PKG\01-dsh-plugin"
npm run verify        # 语法/路由/卫生/单测/ESM
npm run test:smoke    # 冒烟（需 3088 在跑）
pwsh -NoProfile -File scripts\sync-and-verify.ps1 -Dst '<运行目录>'
```

接口自查：
```powershell
Invoke-RestMethod http://127.0.0.1:3088/api/health
Invoke-RestMethod 'http://127.0.0.1:3088/api/sprite/status?verify=1'
Invoke-RestMethod http://127.0.0.1:3088/api/zy/status
Invoke-RestMethod http://127.0.0.1:3088/api/ifast/status
Invoke-RestMethod 'http://127.0.0.1:3088/api/products/health'
Invoke-RestMethod 'http://127.0.0.1:3088/api/products/http-probe?asin=B0FFN19MVJ&sites=uk'
```

---

## 10. 常见故障排查表

| 现象 | 根因 | 处理 |
|---|---|---|
| `proxy-unavailable` / 连不上 | ERP 没启动 / 端口不对 | 起 3088；`/api/health` |
| 面板数据旧值/空 | **采集浏览器没开**（无 Cookie → 验证页） | 启动采集浏览器；ERP 也会自动拉起 |
| `BG 检测失败: fetch failed` | 智赢未登录 / token 过期 | 设置里重新登录智赢 |
| `ifast 实时查询失败` | ifast 登录态过期 | 采集浏览器登录 ifast → 同步 |
| `缺少签名模块: …zy-security.wasm` | 开源版不含智赢闭源签名模块 | 把自备 `zy-security.wasm` 放到 `%USERPROFILE%\.zying-erp\data\`（或设 `ZYING_SECURITY_WASM`），无需重启；不用 BG 可忽略 |
| `TOKEN expired`（卖家精灵） | 到期（48h / guest 更短） | 扫码或「从浏览器获取」 |
| 价格整数化（12.99→12） | 解析取到空 `a-offscreen` | 升级到含 apex 标签修复版本 |
| 站点表数值串行（DE 显示 FR 价） | 旧版 BG 覆盖 + 长缓存 | 升级：只取 HTTP 实时值，失败只缓存 45s |
| `ECONNREFUSED 127.0.0.1:7892` | 系统代理挂了 | 启动自动禁用代理；`ZYING_KEEP_PROXY` 控制 |
| 采集浏览器起不来 | 端口占用/安全软件/profile 占用 | 关占用 9222 的窗口，或换 `ZYING_CDP_PORT` |
| 采集全是验证页 | 并发过高 / Cookie 失效 | 降并发到 3，浏览器重新登录 |
| 商品库告警/卡顿 | 数据量大 | 面板「🧹 清理商品库」（先预览） |
| `r is not defined` | 老版本 bug | 升级 |

---

## 11. 升级与备份

```powershell
Copy-Item "$env:USERPROFILE\.zying-erp\data" "$env:USERPROFILE\.zying-erp\data.bak-$(Get-Date -Format yyyyMMdd-HHmm)" -Recurse
```

升级：停 ERP → 替换代码（保留 data）→ 重启 → 重载 DSH 面板 → 重载扩展 → `npm run verify` + 第 9 章自查。

**不要**删 `data`；不要把 `ss-auth.json`/`ifast-cookie.json` 提交进 git。

---

## 12. 安全与分发注意

- 默认只监听 `127.0.0.1`；`ZYING_HOST=0.0.0.0` 会暴露到局域网（危险接口有 `isLocalAddr` 限制，但别这么做）。
- `erp/license.config.json` 的 `enforce=false` 是**开发模式**，分发给客户前必须改 `true` 并配好授权。
- 仓库里不得出现真实 token/cookie、手机号、个人姓名、本机绝对路径（`check-hygiene.cjs` 会拦）。
- 采集必须用**有头浏览器**，遵守目标站点条款；高频采集有封号风险，自行控并发。
---

## 拼多多以图搜图 / 热键抓取（Windows 微信小程序方案，可选）

搞薯条支持在「电脑微信 → 拼多多小程序」里做以图搜图，并用热键把当前商品加入货源车。

### 前置条件
- Windows + 已登录的电脑微信（Weixin 4.x，保持运行）
- 微信里用过「拼多多」小程序，并把**拼多多小程序窗口开着**（可最小化）
- 把 `pdd-wx/*.ps1` 复制到 `D:\智赢erp\apkstart\`（默认路径，改路径需同步改 `erp/server.js` 中两处常量与脚本 `$OutDir`）
- 屏幕解锁；脚本用 PostMessage/Win32 消息操作，不抢鼠标；会把微信窗口归位到 100,100 1000×700、小程序 1065,302 430×788

### 接口
- `POST /api/sourcing/pdd-wx-search`：body `{imgUrl}` → 下载主图 → 跑 `pdd-wx-search.ps1` → 返回 `{ok, screenshot(dataURL), file, items:[{title,price,sales,img?}]}`
- `POST /api/sourcing/pdd-wx-hotkey?action=status|start|stop`：热键监听进程（Ctrl+Alt+A）状态/启停
- 热键：Ctrl+Alt+A → `pdd-wx-grab-item.ps1` 读小程序商品详情页 UIA（标题/已选规格/价格/数量）→ `POST /api/sourcing/cart/add` → 货源车

### 验证
1. `pdd-wx-hotkey?action=start` 返回 running:true
2. `pdd-wx-search` 传一张 Amazon 主图 URL → 返回 items ≥ 若干条（含 title/price/sales）
3. 小程序商品详情页选规格 → Ctrl+Alt+A → `GET /api/sourcing/cart` 出现 platform=拼多多 条目
