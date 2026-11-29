# Keepa API 接入评估与文档总结（2026-11-29）

> 来源：官方文档 https://keepa.com/api-docs/ （已通读 Overview / Making Requests / Plans & Tokens / Product Request / Product Object）
> 实测：`https://api.keepa.com/product?domain=2&asin=B0F1SJ6XQR`（无 key）→ **HTTP 400**，确认必须带 API key

## 1. 能否接入？——可以，走官方 API，不用逆向网页

| 方式 | 结论 |
|---|---|
| **官方 API**（`https://api.keepa.com/`）| ✅ 推荐：文档完整、JSON、按 token 计费，合规 |
| 逆向 keepa.com 网页内部接口 | ⚠️ 不建议：网页数据依赖登录会话/订阅，逆向易触发风控且违反 ToS；官方已提供等价数据 |
| MCP Server | ✅ Keepa 还提供托管 MCP（同一 key、同一 token 计费），可给 AI 直接用 |

## 2. 鉴权与计费模型

- **鉴权**：所有请求带 `key=<API Access Key>`（在 keepa.com/api 生成/更换）
- **计费**：token 桶（token bucket）
  - 计划按 **N tokens/分钟** 生成，24/7 持续生成
  - 桶容量 = `rate × 60`，未用 token **60 分钟过期**
  - 例：60 tokens/min 计划 → 桶容量 3,600，月上限 2,678,400 tokens
- **响应里始终带**：`refillRate / refillIn / tokensLeft / tokensConsumed / processingTimeInMs`
- **HTTP 状态**：200 成功；400 参数错；402 key 无效；405 参数越界；**429 token 用尽**；500 服务端错
- 支持 gzip（必须）、zstd（推荐）；支持并行请求；GET 全部可用，部分端点支持 POST

## 3. 端点与 token 成本

| 端点 | 路径 | token 成本 | 用途 |
|---|---|---|---|
| Product Request | `/product` | **1/商品**（+可选）| 商品 + 价格历史（核心）|
| Product Search | `/search?type=product` | 10/次（≤20 结果）| 关键词搜商品 |
| Product Finder | `/query` | 10 + 1/100 ASIN | 复杂条件筛选 |
| Browsing Deals | `/deal` | 5/次（≤150 deals）| 降价/秒杀 |
| Best Sellers | `/bestsellers` | 50/次 | 类目 BSR 榜 |
| Category Lookup/Search | `/category`、`/search?type=category` | 1/次 | 类目 |
| Seller Information/Finder | `/seller`、`/sellerquery` | 1/卖家（+9 storefront）| 卖家 |
| Lightning Deals | `/lightningdeal` | 1/ASIN（全量 500）| 秒杀 |
| Graph Image | `/graphimage` | 1/图 | 价格曲线图 |
| Tracking | `/tracking` | 视追踪数 | 价格变动通知 |

## 4. Product Request 关键参数

```
GET https://api.keepa.com/product?key=<KEY>&domain=<2>&asin=<ASIN1,ASIN2,...>
```

- **批量**：`asin` 逗号分隔，**最多 100 个/请求**
- **domain ID**：1=com、**2=co.uk**、**3=de**、**4=fr**、5=co.jp、6=ca、**8=it**、**9=es**、10=in、11=mx、12=br
- 可选参数：

| 参数 | 额外 token | 说明 |
|---|---|---|
| `stats=180` 或日期区间 | 0 | 返回统计对象（当前价/最低最高/加权均值）|
| `history=0` | 0 | 去掉历史数组，**大幅减小响应** |
| `days=90` | 0 | 历史只取最近 90 天 |
| `update=0` | +1（1 小时内更新过）| 强制实时刷新 |
| `update=-1` | 0 | 只取已收录商品（未收录不扣 token）|
| `offers=20..100` | **6/找到的报价页**（≥5 起）| 实时卖家报价（含 FBA 标记）|
| `only-live-offers=1` | 0 | 只要在售报价 |
| `buybox=1` | +2 | Buy Box 历史/价格 |
| `stock=1` | +2 | 库存 |
| `rating=1` | ≤+1 | 评分/评论历史 |
| `aplus=1`、`videos=1` | 0 | A+/视频 |
| `historical-variations=1` | +1 | 历史变体 |

## 5. Product Object 里有什么（与我们需求对照）

| 我们的需求 | Keepa 字段 | 有无 |
|---|---|---|
| **排名** | `salesRanks{类目ID: [时间,排名,...]}`、`salesRankReference` | ✅ 历史排名 |
| **价格** | `csv`（价格历史数组）、`stats`、`buyBoxSellerIdHistory` | ✅ 历史+当前 |
| **配送方式** | `offers[].isFBA / isPrime`、`buyBoxEligibleOfferCounts`(0=New FBA) | ✅ FBA/FBM |
| 月销 | `monthlySold`（Amazon「bought in past month」区间值，非估算）+ 历史 | ✅ |
| 评分/评论 | `csv` 的 RATING/COUNT_REVIEWS、`reviews` | ✅ |
| 尺寸/重量 | `itemHeight/Length/Width`(mm)、`itemWeight/packageWeight`(g) | ✅ |
| FBA 费用/佣金 | `fbaFees.pickAndPackFee`、`referralFeePercentage` | ✅ |
| 变体 | `variations[]`（≤4000）、`historicalVariations` | ✅ |
| 品牌/制造商 | `brand`、`manufacturer`、`brandStoreName/Url` | ✅ |
| **商标备案** | **无** | ❌ Keepa 不提供商标注册/备案数据 |

> **关键结论**：Keepa 能解决「排名 + 价格 + 配送（+月销/评论/尺寸/FBA 费）」，但**没有商标备案**，商标仍需智赢 v1 / `ZBig/BrandStatusWithSource`。

## 6. 成本与速度估算

- 基础商品数据：**1 token/商品**，一次批量 100 个 = 100 tokens
- 60 tokens/min 计划：桶容量 3,600 → 可一次批量拉 **3,600 个商品**；持续速率 60/min
- 1000 商品 ≈ 1000 tokens：若桶满可一次拿完；否则约 17 分钟按 60/min 补充
- `offers` 很贵：6 tokens/报价页（10 条报价/页），一个商品 18 条报价 = 12 tokens；且响应慢（2–20s，平均 5s）
- 建议：日常用 `history=0&stats=180` 拿当前价/排名；需要卖家/FBA 才加 `offers=20`

## 7. 接入建议（与现有智赢互补）

| 数据 | 建议来源 |
|---|---|
| 排名/价格/历史价格/月销/评论 | **Keepa**（稳定、有历史、不封 IP）|
| FBA/FBM、卖家、BuyBox | Keepa `offers`（贵）或详情页解析 |
| **商标备案** | 智赢 v1 / `ZBig/BrandStatusWithSource` |
| 实时在架/上架状态 | ifast |

实现要点：
1. 申请 key（keepa.com/api → 订阅计划）
2. 批量 100/请求，按 domain 分站点（UK=2、DE=3、FR=4、IT=8、ES=9）
3. 读 `tokensLeft`，429 时退避到 `refillIn`
4. 历史数据用 `days=90`/`history=0` 控制响应体
5. 结果落库时记录 `lastUpdate`（Keepa Time 分钟，需转换）

## 8. 风险与限制

- **付费**：需订阅（Stripe 信用卡），无免费额度可用
- **无商标数据**
- `offers` 抓取可能失败（失败也扣 1 token；`only-live-offers` 失败 0 token）
- 数据为 Keepa 采集/估算口径，与 Amazon 页面展示可能有差异（如 monthlySold 为区间值）
- 商用需遵守 Keepa 条款

*参考：https://keepa.com/api-docs/ 、/request-basics.html、/plans-tokens.html、/product.html、/product-object.html*
