# GitHub 同类开源项目调研：跨境 ERP / 卖家精灵式数据工具（2026-11-29）

> 目标：找类似「智赢 ERP」「卖家精灵」的开源项目，提炼它们的主要功能，对照「搞薯条ERP」看该补什么。
> 结论先说：**开源项目几乎都集中在「订单/库存/财务」这类交易履约 ERP；「卖家精灵式数据能力」基本靠第三方数据 API（Keepa/Sorftime/Easyparser）+ AI Skills，很少自建数据源。**

---

## 一、跨境电商 ERP（交易履约类）

| 项目 | 星 | 技术栈 | 主要功能 |
|---|---|---|---|
| [nplszfl/OmniTradeERP](https://github.com/nplszfl/OmniTradeERP) | 141 | Java 21 + Spring Cloud + Vue 3（MIT）| 多平台（Amazon/eBay/Shopee/Lazada/TikTok…10+）统一后台；**AI 智能定价**（监控竞品自动调价）；**库存预测**（移动平均+趋势+季节性，补货建议）；**AI 客服**（RAG+LLM，多语言）；AI 写产品描述；智能报表；智能采购。宣称日订单 10 万+ |
| [MakeSomeFakeNews/lemon-ecom](https://github.com/MakeSomeFakeNews/lemon-ecom)（柠檬跨境ERP）| 8 | Java 17 + Spring Boot 4 + Vue 3（GPL-3.0）| 商品/订单/运营/物流/供应链/财务/流程中心全链路：1688 采购、头程、FBA 与海外仓（谷仓/万邑通/4PX）、**Amazon Ads SP/SB/SD**、结算回款与两套利润口径（订单口径/结算口径）、**自动化规则中心**（差评建工单、可售<15 天自动采购、亏损订单挂起、ACOS 过高暂停）、AI 问数/Listing 违禁词检查、多租户 SaaS |
| [zeasin/qihang-cb-erp](https://github.com/zeasin/qihang-cb-erp)（启航跨境）| 120 | Java 17 + Spring Cloud + Vue 2 | 商品库、同步商品到平台、店铺商品、店铺分类属性、店铺库存、订单库、店铺订单、库存管理；当前支持 Shopify/Shein，规划 Amazon/Temu/TikTok |
| [jackspeng/shop](https://github.com/jackspeng/shop) | 112 | Spring Boot 2 + Vue | 多平台（Amazon/eBay/Wish/速卖通/Shopify/Shopee/Lazada）；**Amazon MWS** 认证/Listing 变体上传/订单同步/发货；物流（运途/equick/燕文）；翻译（百度/必应/有道/阿里）；UPC/EAN 查询；**Chrome 采集插件**（淘宝/天猫/京东/1688/速卖通/亚马逊）；MWS 漏桶限流处理 |
| [salgee/ittim-erp](https://github.com/salgee/ittim-erp)（提姆跨境）| 90 | PHP（catchadmin）+ Vue | 店铺管理（多平台多店铺）、商品（开发/正式）、订单（正常/异常/FBA）、发货售后、**供应链（采购/出运）**、**仓储（出仓/入仓/调拨/盘点/预警）**、报表、财务；平台：Amazon/eBay/Wayfair/Overstock/Walmart/Shopify/Kaspi 等 |
| [kexk/WodERP](https://github.com/kexk/WodERP) | 34 | PHP | 跨境 ERP：速卖通、1688 采购、京东 API，订单处理与采购数据互通 |
| [hiscaler/tongtool](https://github.com/hiscaler/tongtool) | 8 | Go | 通途 ERP 开放平台 API 封装（对接参考） |

### 共同模块（几乎所有项目都有）

```
店铺授权/多店铺管理 → 商品库/刊登 → 订单同步/审核/发货 → 库存/仓储/海外仓
→ 采购/供应链 → 物流面单 → 财务结算/利润 → 报表 → 权限/多租户
```

### 差异化亮点

- OmniTradeERP：**AI 定价 + 库存预测 + AI 客服**
- lemon-ecom：**业财一体**（真实佣金/仓储/头程/VAT 分摊）、**自动化规则中心**、Amazon Ads、多租户
- jackspeng/shop：**浏览器采集插件**（商品搬家）
- ittim-erp：**仓储精细化管理**（盘点/调拨/预警）

---

## 二、卖家精灵式「数据/研究」类（更接近我们当前的数据能力）

| 项目 | 星 | 定位 | 主要能力 |
|---|---|---|---|
| [nexscope-ai/Amazon-Skills](https://github.com/nexscope-ai/Amazon-Skills) | 914 | **52 个免费 AI 技能**（MCP/Skills）| 关键词研究（自动补全挖掘/竞争度/季节趋势）、Listing 优化（竞品 ASIN 分析/8 维审计）、FBA 费用计算、PPC 活动搭建与 ACoS、竞品监控、评论分析、**BSR 估算月销** |
| [xjli360/sealeap-amazon-skills](https://github.com/xjli360/sealeap-amazon-skills) | 459 | 亚马逊运营 Skills | 选品、Listing、广告、库存、运营复用技能 |
| [DannylydST/sorftime-seller-agent](https://github.com/DannylydST/sorftime-seller-agent) | 53 | Sorftime 数据 Agent | **124 个 MCP 工具**、8 平台（Amazon/Walmart/TikTok/Shopee/TEMU/1688…）、**Hidden Profit Index 选品算法**、竞品/关键词/市场情报 |
| [cosjef/keepa_MCP](https://github.com/cosjef/keepa_MCP) | 76 | Keepa MCP | 让 AI 直接查 Keepa 价格历史/BSR/卖家 |
| [CloudCorpRecords/asinlens](https://github.com/CloudCorpRecords/asinlens) | 0 | Easyparser MCP 桥 | 商品详情/offer/搜索/销量历史/BSR/尺寸/卖家资料 |
| [Umair706/amazon-omniscient](https://github.com/Umair706/amazon-omniscient) | 54 | FBA 选品引擎 | BSR 追踪、竞品分析、利润计算 |
| [ScaleLeap/awesome-amazon-seller](https://github.com/ScaleLeap/awesome-amazon-seller) | 467 | 资源清单 | 亚马逊卖家工具大全（选型参考）|
| [zach22-1999/lingxing-mcp](https://github.com/zach22-1999/lingxing-mcp) | 46 | **领星 ERP MCP（只读）** | 店铺/站点、店铺销量、ASIN 日销量、产品表现、SP/SD/SB 广告报表、订单、促销、利润、FBA 库存/补货、报告导出 |

### 关键观察

1. **数据能力都寄生在第三方 API**：Keepa / Sorftime / Easyparser，没有一家自建 Amazon 数据源
2. 主流形态是 **MCP + AI Skills**（给 Claude/Cursor 调用），不是传统 ERP 界面
3. 数据维度高度集中在：**BSR/价格/销量估算/关键词/广告/评论**

---

## 三、对照「搞薯条ERP」：我们有什么、缺什么

### 已有（与开源项目对比）

| 能力 | 搞薯条ERP | 开源 ERP 常见 |
|---|---|---|
| 商品数据采集（多站点）| ✅ 自建（智赢/卖家精灵/详情页）| ⚠️ 多数靠第三方 API 或插件转发 |
| BG 门控检测 | ✅ | ❌ 几乎没有 |
| 多站点价格/排名/配送 | ✅（卖家精灵 0.2s/批）| ⚠️ 部分有 |
| 利润测算 | ✅ FBA/FBM/AMZ 多站点税率汇率 | ✅ 普遍有，部分含佣金/仓储/头程分摊 |
| 上架（ifast）| ✅ | ✅ 刊登/变体上传 |
| 商标/品牌备案 | ✅ | ❌ 少见 |
| 浏览器插件面板 | ✅ | ⚠️ jackspeng 有采集插件 |
| 订单/发货/库存/采购/财务 | ❌ | ✅ **这是开源 ERP 的主战场** |
| 广告（SP/SB/SD）| ❌ | ✅ lemon-ecom 有 |
| 自动化规则/工单 | ❌ | ✅ lemon-ecom |
| 多租户 SaaS | ❌ | ✅ lemon-ecom |

### 结论

- **智赢/卖家精灵的核心壁垒是「数据源 + 插件采集 + BG/商标」**，开源项目恰恰缺这块（它们靠买 Keepa）
- **开源 ER 的强项是交易履约**（订单/库存/采购/财务/广告/自动化），这正是我们目前缺的
- 产品化路线建议：
  1. **短期**：保留现有数据优势（采集/BG/卖家精灵接口），补齐「广告数据 + 订单/发货 + 利润核算」
  2. **中期**：加自动化规则（差评建单、断货补货、ACOS 过高暂停、被跟卖通知）——lemon-ecom 的模板可直接借鉴
  3. **长期**：多租户 SaaS + 开放 API/MCP（学 lingxing-mcp、Amazon-Skills 的形态）

---

## 四、可直接借鉴的点

| 来自 | 借鉴内容 |
|---|---|
| lemon-ecom | 业财一体（结算口径利润）、自动化规则中心、Amazon Ads 模块、Flowable 流程审批 |
| OmniTradeERP | AI 定价/库存预测/客服的实现拆解（Java 微服务）|
| jackspeng/shop | Chrome 采集插件「商品搬家」思路、MWS 漏桶限流处理 |
| ittim-erp | 仓储出入库/盘点/调拨/预警的表设计 |
| lingxing-mcp | 只读 MCP 封装（店铺/销量/广告/利润）可作为我们对外 AI 接口模板 |
| Amazon-Skills | 52 个技能的选题清单（关键词/Listing/PPC/评论/BSR 估算月销），可转成我们的 AI 能力 |

*调研时间：2026-11-29；星标数为当时快照。*
