# pdd-wx —— 微信「拼多多」小程序 以图搜图 + 热键抓取（可选功能）

本目录是**可选**扩展：在电脑微信的「拼多多」小程序里做以图搜图，以及按热键把当前商品加入搞薯条「货源车」。
不安装这些脚本时，搞薯条其他功能不受影响。

## 依赖 / 前置条件
- Windows 10/11，已登录 **电脑微信 Weixin 4.x** 并保持运行
- 微信里用过「拼多多」小程序（搜索「拼多多」→「最近使用过的小程序」里有它），并**把拼多多小程序窗口开着**（可以最小化）
- 屏幕已解锁；脚本运行时会短暂把微信/小程序窗口归位（微信 100,100 1000×700；小程序 1065,302 430×788），**不占用鼠标**（全部用 PostMessage/Win32 消息）
- 把本目录 5 个 `.ps1` 复制到 `D:\智赢erp\apkstart\`（server.js 里默认从这个路径调用；换目录需改 `erp/server.js` 的路由与脚本里的 `$OutDir`）

## 部署步骤（AI 照做）
1. `pdd-wx/*.ps1` → 复制到 `D:\智赢erp\apkstart\`
2. 在微信里打开「拼多多」小程序（停在首页即可）
3. 启动热键监听（Ctrl+Alt+A）：
   `POST http://127.0.0.1:3088/api/sourcing/pdd-wx-hotkey?action=start`
   （搞薯条面板左下角也有浮窗按钮「🎯 拼多多热键」可点开关）
4. 验证图搜接口：`POST http://127.0.0.1:3088/api/sourcing/pdd-wx-search` body `{"imgUrl":"https://…主图…"}` → 返回 `{ok, screenshot(dataURL), items:[{title,price,sales,img?}]}`
5. 验证热键抓取：拼多多小程序进商品详情页 → 选好规格/数量 → 按 `Ctrl+Alt+A` → 货源车（`GET /api/sourcing/cart`）里多一条 platform=拼多多 的记录

## 脚本说明
- `pdd-wx-search.ps1` 包装：先后台版 → 失败回退鼠标版
- `pdd-wx-search-bg.ps1` 后台版：PostMessage 点相机 → 从相册选择 → Win32 文件框填图 → 轮询结果页 → PrintWindow 截图 → UIA 扒 items（标题/价格/销量 + 可见缩略图）
- `pdd-wx-search-mouse.ps1` 鼠标版兜底：自动微信搜索打开拼多多小程序（会短暂占用鼠标）
- `pdd-wx-grab-item.ps1`：读拼多多小程序商品详情页 UIA（标题/已选规格/券后价/数量）→ POST /api/sourcing/cart/add
- `pdd-wx-hotkey.ps1`：RegisterHotKey 注册 Ctrl+Alt+A，按热键跑 grab-item，弹气泡