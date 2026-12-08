# 搞薯条ERP（zying-erp）v1.4.0 for DeepSeek Harness

亚马逊选品 / 跟卖 / 上架一体化工作台，DSH 插件 + 本地 ERP 后端 + 浏览器扩展双端。**MIT 协议，开源免费，无需任何授权文件或设备绑定。**

- **DSH 插件（v1.4.0）**：11 个 `zying_*` 工具 + 四个界面页签（采集面板 / 商品管理 / 知产查重 / 选品归档）
- **ERP 后端**：本机 `127.0.0.1:3088`（Node.js >= 22.5.0，内置 `node:sqlite`），采集编排、商品库、BG 多站点检测、算价、ifast 上架、运费报价
- **浏览器扩展（v2.11.27，MV3）**：亚马逊商品页 🍟 面板（多站点 BG·排名·配送·价格·上架状态 / 变体算价 / ifast）+ 列表页采集条

> 安装步骤见 **[INSTALL-AGENT.md](INSTALL-AGENT.md)**（给 AI 与人看的逐步说明）。
> 本仓库包含**整套系统全部源码**：插件、ERP 后端、浏览器扩展、完整文档与本地自测门禁。

## v1.4.0 采集稳定性与开源升级要点

- **采集全链路稳定性重构**：`hcFetchListPages` 退避重试与精确 `stopReason` 判定、`cdpConnect` 断线即时 reject 与握手超时保护、风控页与全空壳页拦截不写入详情缓存
- **断点续跑与跨站去重**：`linkJobStore` 任务单元持久化支持断点续跑与 `onlyFailed=1` 定向补跑；`/dp/ASIN` 部分卖家失败不误标完成；品牌去重键跨站独立追踪且同站大小写归一
- **自适应限流与动态并发**：`withSiteHttpSlot` + `hcRateState` 按站点实时响应 202/429 风控自动降档（6→4→2）并在连胜后平滑恢复，冷启动并发共享同一状态引用
- **BG 统计口径修复**：统一 `buildBgSummary` 汇总口径与 `accounts()` 瞬时失败重试，精准区分全跳过（`skippedNoAccount` + `skipReason`）与部分跳过，聚合主链路与品牌补采统计
- **安全加固与开源清理**：同源代理路径穿越防护（`isAllowedProxyPath` + 12 项 ESM 校验）、全量单测（22/22）与仓库卫生红线门禁（`npm run verify`），转为 **MIT 开源免费**（默认 `enforce: false`，清理历史授权限制与闭源二进制）

## 截图

| 商品页多站点 BG / 价格 / 上架状态 | 面板内置设置（含税率） |
|---|---|
| ![bg](assets/screenshots/panel-bg-sites.png) | ![settings](assets/screenshots/panel-settings.png) |

| 初始价逐行锁定 | ifast 上架状态 |
|---|---|
| ![lock](assets/screenshots/panel-price-lock.png) | ![ifast](assets/screenshots/panel-ifast.png) |

## 功能一览

| 模块 | 能力 |
|---|---|
| 采集 | 多链接（店铺/搜索/类目/榜单/商品页）、全流程采集（网页→数据源基础信息→规则过滤→全店 BG→只保留可售）、断点续跑、自适应限流、商品跟卖、批量跟卖、批量品牌、列表页直采、类目搜索 |
| 商品库 | SQLite 主存储（`products.db`）、统一筛选、可售状态（任意站点可售即算可售）、分店铺 BG、排名/配送/价格、导出 Excel |
| BG | 多站点（UK/DE/FR/IT/ES/AU）按店铺检测，面板表格与商品库同步，准确统计已检/跳过/可售/排除 |
| 算价 | FBA/FBM/AMZ 利润测算、按站点税率/汇率/本币调整、逐字段锁定、低价与承受价对比 |
| 上架 | ifast 直连（登录/站点/跟卖方案/上架/在架查询）、重复上架拦截、上架台账、回收站 |
| 其他 | 商标查重、蓝海词、找货源以图搜图、实时运费报价 |

## 目录结构

```
.
├── index.js                # DSH 插件入口（工具注册 + /api/zying-proxy 安全代理 + 自动拉起 ERP）
├── lib/
│   ├── client.js           # DSH 界面（4 个页签）
│   └── erp-launcher.js     # 用 Electron 以 Node 模式启动 erp/server.js 3088
├── erp/                    # ERP 后端（server.js、modules/、scripts/、vendor/、public/）
├── scripts/                # 本地自检与门禁（语法/路由契约/仓库卫生/ESM 代理自测）
├── extension/              # 浏览器扩展（Edge/Chrome MV3 v2.11.27，加载这个目录）
├── docs/                   # 架构/设计/前端/操作/接口/数据字典/参考资料
├── assets/screenshots/     # 市场截图
├── INSTALL-AGENT.md        # 安装与验收（AI 可执行）
├── LICENSE                 # MIT 开源许可
├── package.json            # zying-erp v1.4.0
└── cordis.patch.yml
```

## 快速安装（简述）

```powershell
# 1) 用插件市场安装（推荐）
#    DSH → 插件 → 插件市场 → 搜索「搞薯条ERP」→ 安装

# 2) 从源码仓库直接克隆并安装（任意时刻可用，无需等 Release 附件）
git clone https://github.com/chensuqi631-max/zying-erp.git "$env:USERPROFILE\zying-erp"
#    在 DSH → 插件管理 → 添加本地插件（选择 "$env:USERPROFILE\zying-erp"），或按 INSTALL-AGENT.md 3.C 建 junction

# 3) 或命令行安装 GitHub Release 包（需 v1.4.0 Release 附件已上传；若 404 请改用上方方式 2）
dsh plugin --profile web add "https://github.com/chensuqi631-max/zying-erp/releases/download/v1.4.0/zying-erp-1.4.0.tgz"

# 4) 重启 DSH（完全退出再打开）→ ERP 自动在 3088 启动
Invoke-RestMethod http://127.0.0.1:3088/api/health   # ok=true

# 5) 登录智赢账号（面板 ⚙ → 👤 智赢账号管理，或 /api/zy/login）
Invoke-RestMethod http://127.0.0.1:3088/api/zy/status

# 6) 加载浏览器扩展：edge://extensions → 开发人员模式 → 加载解压缩 → 选 extension/
```

完整步骤、验收命令、排错见 [INSTALL-AGENT.md](INSTALL-AGENT.md)。

## 本地开发自检

仓库独立检出即可运行全量门禁（需 Node.js >= 22.5.0）：

```powershell
npm run verify
# 依次执行：check:syntax / check:routes / check:hygiene / test:unit / test:esm
```

## 运行要求

- Windows 10/11 x64，DeepSeek Harness 桌面端
- Node.js >= 22.5.0（或 DSH 内置 Node，用于内置 `node:sqlite`）
- 采集浏览器：Edge 以 `--remote-debugging-port=9222` 启动（headed，**不要 headless**）
- 智赢账号：面板内登录后写 token（`%USERPROFILE%\.zying-erp\data\zy-tokens.json`）
- 数据目录：`%USERPROFILE%\.zying-erp\data`（含 `products.db` 商品库/台账/规则/回收站，备份就拷整个目录）

## 许可

本项目以 **[MIT License](LICENSE)** 开源免费发布，无需授权文件，不做设备指纹绑定或功能锁。
