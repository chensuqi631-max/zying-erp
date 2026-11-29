# 卖家精灵（SellerSprite）插件 API 逆向（v5.0.6，2026-11-29）

> 目标页：`https://www.amazon.fr/s?k=YasJess&language=en&ref=bl_dp_s_web_0`
> 插件：Edge 扩展 `ecanjpklimgeijdcdpdfoooofephbbln` v5.0.6（已安装，**当前未登录**）

## 1. 结论

| 项 | 结果 |
|---|---|
| 插件是否已安装 | ✅ 是（v5.0.6，MV3）|
| 是否已登录 | ❌ 否（storage 里没有 `__SIGN_IN_USER`）|
| 能否直接调它 API | ⚠️ 需要登录态 token；登录后可像插件一样直连 |
| API 规模 | **161 个接口路径**（`/v2/extension/*`、`/v3/api/*`）|
| 数据能力 | 商品价格/BSR/销量/评论/卖家/FBA 费/关键词/竞品/Keepa 数据，另有 **brand-check（品牌/商标筛查）** |

## 2. 域名与鉴权

- Base：`https://www.sellersprite.com`、`https://e.sellersprite.com`
- 请求头（插件实际发送）：

```
Auth-Token: <用户 token>          ← 登录后获得
Auth-FP:    <浏览器指纹>          ← storage __FP
Random-Token: <uuid>              ← 每次随机
Content-Type: application/json
```

- 通用参数（每个请求都带）：
  `version`（插件版本）、`language`、`extension`、`source`、`tk`（签名）
- 登录：

```
GET /v2/extension/signin?email=...&password=<hashed>&tk=<签名>
GET /v2/extension/tk/signin      （带 Auth-Token 续期）
```

- token 缓存：`chrome.storage.local['__SIGN_IN_USER']`（有效期 1 天，`__SIGN_IN_USER_TS`）
- 密码哈希 + `tk` 签名由插件内部模块完成（`Xc.sellersprite_token(email, hashedPwd)`）

## 3. 接口分组（共 161 个）

### 商品 / 基础数据（重点）

| 路径 | 推测用途 |
|---|---|
| `/v2/extension/asin` | **ASIN 基础数据**（价格/BSR/销量等）|
| `/v2/extension/listing` | 商品详情/listing 数据 |
| `/v2/extension/market-research` | 市场调研 |
| `/v2/extension/keepa` | Keepa 数据（价格/排名趋势）|
| `/v2/extension/product/compare` | 商品对比 |
| `/v2/extension/base/seller-info-batch` | 卖家信息批量 |
| `/v2/extension/base/fba/calculate`、`/calculate2` | FBA 费用计算 |
| `/v2/extension/base/calculation` | 利润计算 |
| `/v2/extension/brand-check` | **品牌/商标筛查** |

### 竞品分析（competitor-lookup）

```
/v2/extension/competitor-lookup/                 （详情）
/v2/extension/competitor-lookup/quick-view/      （快速查看）
/v2/extension/competitor-lookup/trend-price      （价格趋势）
/v2/extension/competitor-lookup/trend-bsr        （BSR 趋势）
/v2/extension/competitor-lookup/trend-sales      （销量趋势）
/v2/extension/competitor-lookup/trend-review     （评论趋势）
/v2/extension/competitor-lookup/sales-estimator/bsr
/v2/extension/competitor-lookup/profit
/v2/extension/competitor-lookup/keepa/
/v2/extension/competitor-lookup/analysis
/v2/extension/competitor-lookup/bsrList/
/v2/extension/competitor-lookup/track
```

### 数据采集（data-collection）

```
/v2/extension/data-collection/rank               （排名批量）
/v2/extension/data-collection/sale               （销量）
/v2/extension/data-collection/review
/v2/extension/data-collection/listing-batch
/v2/extension/data-collection/best-seller
/v2/extension/data-collection/best-seller-asin
/v2/extension/data-collection/seller-batch
/v2/extension/data-collection/seller-product-batch
/v2/extension/data-collection/variation
/v2/extension/data-collection/node
/v2/extension/data-collection/lqs
/v2/extension/data-collection/alexa-asin
```

### 关键词（keyword）

```
/v2/extension/keyword/mining/v2/list|export|frequency-new|refresh
/v2/extension/keyword/reverse/v2/list|export|frequency-new|variations/
/v2/extension/keyword/search
/v2/extension/keyword/trend/、/export/
/v2/extension/keyword/aba-weekly-trend/
/v2/extension/keyword/aba-trend-comparison/
/v2/extension/keyword/click-concentration-trend/
/v2/extension/keyword/click-trend-comparison/
/v2/extension/keyword/gkData/
/v2/extension/keyword/googleTrends/
/v2/extension/keyword/ppc-trend/
/v2/extension/keyword/ta/ranking-trends/
/v2/extension/keyword/storehouse/*（词库）
/v2/extension/keyword/recycle-bin/*
```

### 其他

```
图片/评论：/v2/extension/review/analysis、/v2/extension/voc/report
AI：/v2/extension/ai-text/*、/v2/extension/ai-workflow/*、/v2/extension/ai-analysis/daily-remaining-quota
榜单图表：/v2/extension/chart/amz-unit-trend、/coupon-trend
收藏：/v2/extension/favorite/*
库存/追踪：/v2/extension/inventory/*、/v2/extension/tracking
任务：/v2/extension/task/dispatch、/task/dispatch/keywords、/task/post
登录：/v2/extension/signin、/tk/signin、/wechat/*、/google/signin、/facebook/signin
基础：/v2/extension/base/preferences、/rules、/query-log、/fetch-env、/fetch-market-nodes
```

## 4. 与我们需求的对照（推断，待登录后实测）

| 数据 | 可能接口 | 状态 |
|---|---|---|
| 价格 | `/v2/extension/asin`、`competitor-lookup/quick-view`、`trend-price` | 待测 |
| 排名（BSR） | `/v2/extension/asin`、`competitor-lookup/trend-bsr`、`data-collection/rank` | 待测 |
| 配送（FBA/FBM） | `/v2/extension/asin`、`data-collection/listing-batch` | 待测 |
| 商标/品牌 | **`/v2/extension/brand-check`** | 待测（可能是商标查询）|
| 销量估算 | `competitor-lookup/sales-estimator/bsr`、`trend-sales` | 待测 |

## 5. 下一步（需要登录）

1. 在 9222 Edge 里点开 **卖家精灵插件** 登录（或用插件弹窗登录）
2. 登录后我从 `chrome.storage.local['__SIGN_IN_USER']` 取 token
3. 直接调用 `/v2/extension/asin`、`/listing`、`/brand-check`，用 FR 页面商品名（YasJess）实测：
   - 单次返回字段（价格/BSR/FBA/卖家/销量/商标）
   - 单次耗时与配额消耗
4. 产出与智赢/Keepa 的字段对照表

> 注意：卖家精灵账号有套餐与查询次数限制，批量调用会消耗额度；只做必要验证。

*接口清单原始文件：`D:\智赢erp\_dev-tools\ss-paths.json`（161 条）*
