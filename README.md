# 搞薯条（Zying ERP）· 开源仓库

亚马逊选品 / 跟卖 ERP：**DSH 插件 + 本地 ERP 后端 + Edge 扩展 + 全套 Agent 文档**。MIT 协议，开源免费。

## 我该读哪个？

| 你是谁 | 先读 |
|---|---|
| **AI Agent，负责安装** | [INSTALL-AGENT.md](INSTALL-AGENT.md) —— 可从上到下直接执行（含验收清单、故障表、硬规则；**6.3 节必须配置**：采集浏览器不弹窗、后端后台静默） |
| AI Agent，负责开发/改代码 | [AGENTS.md](AGENTS.md) → [ARCHITECTURE.md](ARCHITECTURE.md) → [docs/](docs/) |
| 人，第一次用 | [INSTALL-AGENT.md](INSTALL-AGENT.md) 第 1–7 节 → [docs/operations/runbook.md](docs/operations/runbook.md) |
| 想了解数据/接口 | [docs/generated/api-reference.md](docs/generated/api-reference.md)、[docs/generated/db-schema.md](docs/generated/db-schema.md) |

## 目录结构

```
搞薯条/
├─ INSTALL-AGENT.md            ← 安装与验收（Agent 用）
├─ AGENTS.md                   ← 项目入口：代码地图/硬规则/工作流
├─ ARCHITECTURE.md  DESIGN.md  FRONTEND.md  PLANS.md  PRODUCT_SENSE.md
├─ docs/                       ← 40 篇：设计/规格/接口/数据字典/运维/审查/references
├─ 01-dsh-plugin/              ← DSH 插件（zying-erp 1.4.0）+ ERP 后端（127.0.0.1:3088）
└─ 02-browser-extension/       ← Edge 扩展（2.11.27，MV3）
```

## 版本

| 组件 | 版本 |
|---|---|
| DSH 插件 `zying-erp` | 1.4.0（MIT） |
| ERP 后端 | 本机 `127.0.0.1:3088`，需要 Node.js >= 22.5.0 |
| 浏览器扩展 | 2.11.27（MV3） |
| 文档 | `docs/` 40 篇 |

## 重要说明

- **商品库主存储是 SQLite**：`%USERPROFILE%\.zying-erp\data\products.db`（Node 内置 `node:sqlite`，无原生依赖）；早期版本用的 `products.json` 已不再作为主存储。
- **不含**任何 token / cookie / 账号密码 / 真实店铺数据 —— 这些属于用户数据，由用户自己首次登录/采集生成。
- 数据目录（安装后生成）：`%USERPROFILE%\.zying-erp\data`，**整个目录才是完整数据**，备份就拷它。
- **卖家精灵数据接口**：装好后在插件「⚙️ 设置」或扩展面板「设置」里点 **「📱 扫码登录卖家精灵」**，微信扫码即可自动获取并验证 Token（无需安装卖家精灵扩展、不用开浏览器）；凭据存 `~/.zying-erp/data/ss-auth.json`，48 小时有效，过期重新扫码即可。本地配置细节见 [INSTALL-AGENT.md](INSTALL-AGENT.md) 的 5.5 节。
- 采集浏览器必须是 **headed**（headless 会被 Amazon 风控）。
- 许可：**MIT**，见 `LICENSE`；不需要授权文件，也不做设备绑定或功能锁。
