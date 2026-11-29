# 卖家精灵 API 逆向成功实录（2026-11-29）

> 插件：SellerSprite v5.0.6（Edge `ecanjpklimgeijdcdpdfoooofephbbln`）
> 账号：`18821430229@sellersprite.com`（昵称「天真芒果0229」，id 2014383，**guest=true**）
> 结论：**已成功取出 token 并直接调用其数据库接口，拿到价格/排名/配送**

## 1. 鉴权信息（从插件 storage 提取）

存储位置：`chrome.storage.local['__SIGN_IN_USER']`

```json
{
  "email": "18821430229@sellersprite.com",
  "nickname": "天真芒果0229",
  "id": 2014383,
  "guest": true,
  "guestDataSize": 10,
  "token": "1596895971O7QR……（长度 80）",
  "availableFunctions": ["LISTING_AI"]
}
```

指纹：`__FP = { value: "6bd41fb407208b94aea3515a7717e2cb", expire: 1795993698068 }`

> 已保存到 `%USERPROFILE%\ss-auth.json`（敏感，勿外传）。

## 2. 请求格式（实测可用）

```http
GET https://www.sellersprite.com/v2/extension/asin/{站点}?asins=ASIN1,ASIN2,...&version=5.0.6&language=en&extension=ecanjpklimgeijdcdpdfoooofephbbln&source=extension

Headers:
  Auth-Token: <__SIGN_IN_USER.token>
  Auth-FP:    <__FP.value>
  Random-Token: <uuid>
```

站点：`FR` / `DE` / `UK` / `IT` / `ES`（大写）
无需 cookie、无需签名计算。

## 3. 返回字段（51 个）

```
asin, parent, title, brand, brand_url, image, image_zoom, allImages,
price, prime_exclusive_price, coupon, delivery_price,
bsr, bsr_list[{id,label,rank,main,href}], bsr_id, bsr_label,
sellers, seller_id, seller_name, only,
fulfillment, weight, dimensions, unavailable, ad,
rating, reviews, first_review_day, first_available_day,
variations, variation_list, variation_list_all, sku, node_label_path, node_id_path,
badges, badges_detail, lqs, qa, relation, features, ebc, video
```

| 我们需要的数据 | 字段 | 实测覆盖（FR 37 条）|
|---|---|---|
| **价格** | `price`（+`currency` 按站点）| **37/37** |
| **排名** | `bsr`、`bsr_list[]`（main=true 为大类）| **26/37** |
| **配送** | `fulfillment`（`FBA` / `FBM` / `AMZ` / `NA`）| **FBA 32，未知 5** |
| 卖家数 | `sellers` | 37/37 |
| 品牌/评分/评论/重量/尺寸/上架日 | `brand/rating/reviews/weight/dimensions/first_available_day` | 基本全有 |

## 4. 实测结果：FR YasJess 页 60 个商品

```
3 批（20/批），总耗时 0.8 秒，平均 256ms/批
返回 37/60（23 个未收录/无数据）
价格 37，排名 26，卖家数 37，FBA 32
```

样例：

```json
{"asin":"B0CZNYBNB6","price":15.99,"bsrMain":5659,"bsrMainCat":"Jardin",
 "bsrSub":[{"rank":9,"cat":"Couteaux de jardinage"}],"sellers":1,
 "sellerName":"GuHeJS","fulfillment":"FBA","brand":"YasJess",
 "rating":4.5,"reviews":103,"weight":"87 grammes","dimensions":"10,6 x 3,7 x 2,1 cm"}
```

## 5. 多站点实测（同一批 ASIN）

| 站点 | 耗时 | 返回数 | 样例（B0DFPW5S19）|
|---|---|---|---|
| FR | 226ms | 5 | price 15.29 / bsr 16370 / FBA |
| DE | 243ms | 5 | price 13.59 / bsr 47083 / FBA |
| UK | 220ms | 3 | price 16.91 / bsr 3006988 / **AMZ** |
| IT | 170ms | 3 | price 18.99 / bsr 44466 / FBA |
| ES | 223ms | 5 | price 15.99 / bsr 106489 / **NA** |

→ **一次请求就能拿「价格+排名+配送」三项，5 站点全部支持**，且速度远快于详情页（~200ms/批 vs 1.3s/页）。

## 6. 与其它数据源对比

| 项 | 卖家精灵 | 智赢 v2 | 详情页直取 |
|---|---|---|---|
| 价格 | ✅ 200ms/批 | ❌ 429 | ✅ 1.3s/页 |
| 排名 | ✅ | ❌ | ✅ |
| 配送 | ✅（FBA/FBM/AMZ/NA）| ❌ | ✅ |
| 批量 | ✅ 20/请求 | ✅ | ❌ 逐页 |
| 成本 | 账号查询次数（当前 guest）| 429 限流 | 免费但慢 |

## 7. 限制与风险

- 当前是 **guest 账号**（`guest=true`），可能有查询次数/数据量限制（`guestDataSize=10`）
- token 有时效（`__SIGN_IN_USER_TS`，约 1 天），过期需重新登录或调 `/v2/extension/tk/signin` 续期
- 60 个里 23 个无数据：可能是卖家精灵未收录（新链接）或 guest 限制
- 商用需遵守卖家精灵服务条款

## 8. 后续可做

1. 把卖家精灵作为「价格/排名/配送」**首选批量源**（0.2s/批，20 个/次）
2. ERP 加接口：`GET /api/sprite/asin?site=FR&asins=...`（读取上方 token）
3. 与详情页/智赢交叉校验，缺失的再用 DOM 补
4. 监控 guest 额度，必要时用正式会员账号

*原始数据：`D:\智赢erp\_dev-tools\ss-fr-yasjess.json`*
*脚本：`D:\搞定薯条分享\ss_fetch_fr.cjs`*
