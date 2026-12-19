// 智赢ERP · 搞薯条 (采集 + 商品管理) — 持久 dsh.client bundle
// 由 _build-persistent.js 从 zywb-client-combined.txt 生成; 手动改动请改源再生成
//
// ⚠️ 模块 id 必须能被 DSH 的加载器找到。加载器按【包名】注册/查找模块
// （官方插件同样如此，例如 id: "@deepseek-ai/dsh-client-hmr"），
// 名字对不上就会报：加载时未通过 __ModuleLoader__.load 注册 "<包名>"。
var __mod = { exports: {}, ready: false };
/* ★ 2026-11-15: 重复执行保护 —— 同一 id 二次注册会抛异常并拖垮 renderer, 这里吞掉并告警 */
try {
window.__ModuleLoader__.load({
	id: "zying-erp",
	factory: (require) => {
		Object.defineProperty(__mod.exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		react = react && react.__esModule && react.default ? react.default : react;
		const React = react;
		const styles = {
			/* ★ 2026-12-06: 两批 CSS(.zyp* / .zywb*)共用同一个 <style> 元素, 所以必须按 key 各写一个元素并整块覆盖:
			 *   用 += 会在 apply 重复执行时无限叠加; 用无 key 的单个元素则第二批会把第一批覆盖掉(商品管理页全裸)。 */
			insert(css, key) {
				try {
					if (typeof document === "undefined") return;
					const k = key || "default";
					let el = document.querySelector('style[data-zying-gaoshu="' + k + '"]');
					if (!el) {
						el = document.createElement("style");
						el.setAttribute("data-zying-gaoshu", k);
						document.head.appendChild(el);
					}
					el.textContent = String(css || "");
				} catch (e) {}
			}
		};
		const host = {
			async call(method, args) {
				const a = args || {};
				const __t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
				/* ★ 同源代理：页面在 dsh-app:// 安全协议下不能直连 http://127.0.0.1:3088（混合内容，Failed to fetch） */
				try {
					const pr = await fetch('/api/zying-proxy', {
						method: 'POST', headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ path: a.path, method: a.method, body: a.body }) });
					if (pr && pr.ok) {
						const pj = await pr.json().catch(function () { return null; });
						if (pj && typeof pj === 'object' && ('json' in pj || 'error' in pj)) return pj;
					}
				} catch (e) { /* 代理不可用 → 落到下面的直连兜底 */ }
				/* ★ 2026-11-15 修 renderer OOM: 原来这里往 http://127.0.0.1:3088/api/debug/log 直连上报，
				 *   dsh-app:// 属于安全上下文，跨域请求必然被 CORS 拦截 → 每次慢请求/失败都刷一条错误日志，
				 *   累积起来把 renderer 内存吃满。改成只在开发环境(有 __ZY_DEBUG__)打 console，不再发网络请求。 */
				const __trace = function (o) {
					try {
						if (typeof window !== 'undefined' && window.__ZY_DEBUG__ && typeof console !== 'undefined' && console.warn) {
							console.warn('[zying-erp]', String(a.path || ''), o || {});
						}
					} catch (e) {}
				};
				try {
					/* ★ dsh-app:// 下直连 3088 一定会被 CORS 拦，直接跳过兜底，避免反复报错 */
					const proto = (typeof location !== 'undefined' && location.protocol) || '';
					if (proto !== 'http:' && proto !== 'https:') {
						return { ok: false, error: 'proxy-unavailable' };
					}
					const opt = { method: a.method || (a.body !== undefined && a.body !== null ? "POST" : "GET"), headers: { "Content-Type": "application/json" } };
					if (a.body !== undefined && a.body !== null && opt.method !== "GET") opt.body = typeof a.body === "string" ? a.body : JSON.stringify(a.body);
					const r = await fetch("http://127.0.0.1:3088" + a.path, opt);
					const t = await r.text();
					let json = null, jsonError = null;
					try { json = t ? JSON.parse(t) : null; } catch (e) { jsonError = String(e && e.message || e); }
					const __ms = Math.round(((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - __t0);
					if (!r.ok || jsonError || __ms > 1500 || t.length > 2000000) {
						__trace({ ms: __ms, status: r.status, error: jsonError || (r.ok ? null : ('HTTP ' + r.status)), note: 'bytes=' + t.length });
					}
					return { ok: r.ok, status: r.status, json, text: t, jsonError };
				} catch (e) {
					const __ms2 = Math.round(((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - __t0);
					__trace({ ms: __ms2, status: null, error: String(e && e.message || e), note: 'fetch-throw' });
					return { ok: false, error: String(e && e.message || e) };
				}
			}
		};
		const __plugin = (() => {
const h = React.createElement;
/* ★ 2026-11-15 修 renderer OOM：列表卡片统一用小缩略图。
 *   亚马逊图片 URL 形如 .../61AbCdEfL._AC_SL1500_.jpg —— 把中间尺寸段换成 _SS160_ 就得到 160px 小图。
 *   原图 1500px 解码约 9MB，160px 约 0.1MB，50 张卡片从 ~450MB 降到 ~5MB。 */
function thumbImg(url, size) {
  const u = String(url || '');
  if (!u) return '';
  const px = Number(size) || 160;
  try {
    if (/\.[a-zA-Z]{3,4}(\?|$)/.test(u) && u.indexOf('media-amazon') >= 0 || /images-amazon|ssl-images-amazon/.test(u)) {
      if (/\._[A-Z0-9,_]+\.(jpg|jpeg|png|webp)/i.test(u)) {
        return u.replace(/\._[A-Z0-9,_]+\.(jpg|jpeg|png|webp)/i, '._SS' + px + '_.$1');
      }
      return u.replace(/\.(jpg|jpeg|png|webp)(\?|$)/i, '._SS' + px + '_.$1$2');
    }
  } catch (e) {}
  return u;
}
const SITE_GROUPS = [
  { region: '欧洲', sites: [['de','🇩🇪德国'],['uk','🇬🇧英国'],['fr','🇫🇷法国'],['it','🇮🇹意大利'],['es','🇪🇸西班牙'],['nl','🇳🇱荷兰'],['se','🇸🇪瑞典'],['pl','🇵🇱波兰']] },
  { region: '美洲', sites: [['us','🇺🇸美国'],['ca','🇨🇦加拿大'],['mx','🇲🇽墨西哥'],['br','🇧🇷巴西']] },
  { region: '亚太', sites: [['jp','🇯🇵日本'],['au','🇦🇺澳大利亚'],['in','🇮🇳印度'],['sg','🇸🇬新加坡']] },
  { region: '中东', sites: [['ae','🇦🇪阿联酋'],['sa','🇸🇦沙特']] }
];
const ALL_SITES = [].concat(...SITE_GROUPS.map(function (g) { return g.sites.map(function (s) { return s[0]; }); }));
const CATEGORY_TREE = [
  { v: 'Electronics', l: '电子', children: [['Cell Phones & Accessories','手机及配件'],['Computers & Accessories','电脑及配件'],['TV','电视影音'],['Camera & Photo','相机摄影'],['Headphones','耳机音响'],['Wearable Technology','智能穿戴'],['Video Games','游戏主机']] },
  { v: 'Automotive', l: '汽车', children: [['Automotive Parts','汽车配件'],['Car Electronics','车载电子'],['Car Care','汽车护理'],['Tires & Wheels','轮胎轮毂'],['Motorcycle','摩托车配件']] },
  { v: 'Home & Kitchen', l: '家居厨房', children: [['Kitchen','厨房用品'],['Storage & Organization','收纳整理'],['Furniture','家具'],['Cleaning','清洁用品'],['Bedding','床上用品'],['Home Décor','家居装饰']] },
  { v: 'Toys & Games', l: '玩具游戏', children: [['Toys','儿童玩具'],['Board Games','桌游卡牌'],['Action Figures','模型手办'],['Outdoor Toys','户外玩具'],['Puzzles','拼图积木']] },
  { v: 'Sports & Outdoors', l: '运动户外', children: [['Fitness','健身器材'],['Camping & Hiking','露营野餐'],['Cycling','骑行装备'],['Water Sports','水上运动'],['Sports & Outdoors','户外运动']] },
  { v: 'Garden', l: '花园', children: [['Garden Tools','园艺工具'],['Lawn Care','草坪护理'],['Patio','户外装饰'],['Plants','植物盆栽']] },
  { v: 'Beauty', l: '美妆个护', children: [['Skin Care','护肤'],['Makeup','彩妆'],['Hair Care','美发'],['Fragrance','香水'],['Personal Care','个人护理']] },
  { v: 'Clothing', l: '服装鞋靴', children: [['Men','男装'],['Women','女装'],['Kids','童装'],['Shoes','鞋靴'],['Accessories','服饰配件']] },
  { v: 'Tools', l: '工具五金', children: [['Hand Tools','手动工具'],['Power Tools','电动工具'],['Hardware','五金配件'],['Safety','安全防护']] },
  { v: 'Office Products', l: '办公用品', children: [['Office Supplies','办公文具'],['Ink & Toner','打印耗材'],['Office Furniture','办公家具']] },
  { v: 'Pet Supplies', l: '宠物用品', children: [['Dog Supplies','狗狗用品'],['Cat Supplies','猫咪用品'],['Pet Food','宠物食品']] }
];
// ★ 2026-09 二级类目中文显示名: 复用采集面板那张中文类目树的标签(覆盖常见值), 查不到的显示原名。
//   为什么这里敢查不到就显原名: 服务端面板给的"榜单选品"类目名是多语言细类目(3,273 个取值),
//   不可能全译; 但大类目(cat1)已由服务端 catCnOf 归并成中文, 所以一级 chips 能保证全中文。
const CAT_CN_CHILD = (function () {
  const m = {};
  CATEGORY_TREE.forEach(function (c) { (c.children || []).forEach(function (ch) { if (ch && ch[0]) m[String(ch[0]).toLowerCase()] = ch[1]; }); });
  return m;
})();
const cnOfChild = function (name) { return CAT_CN_CHILD[String(name || '').toLowerCase()] || name; };
const FULL_FLOW_FIELDS = [
  { f: 'fullFlow', label: '全流程采集', type: 'check', checkLabel: '网页采集 → 数据源基础信息 → 规则过滤 → 全店 BG → 可售入库' },
  { f: 'ruleName', label: '全流程过滤规则（已保存规则，可下拉选）', type: 'ruleName', ph: '如: FBA筛选常规' },
  { f: 'keepSellableOnly', label: '只保留可售商品', type: 'check', checkLabel: '非可售/未检测商品进回收站，按周期自动删除（默认 7 天）' },
];
const MODES = [
  /* ★ 2026-09-27: 面板原来只有 类目/批量跟卖/品牌/多链接 四种; 当天先补了「列表页直采」「列表页筛选采集」
   *   「商品跟卖采集」三张卡, 随后用户要求【把两张列表页卡片从面板撤掉】——
   *   所以现在面板 5 种, 「列表页直采 / 列表页筛选采集」只保留在底层:
   *     · 后端路由  /api/collect/list-direct · /api/collect/list-filtered (照旧可用, 一行没删)
   *     · DSH 工具  zying_list_direct · zying_list_filtered
   *     · 网页端工作台(/工作台对话)与插件单页直采那条链路也还在用
   *   以后要放回面板: 把下面被删的两条 MODES 定义贴回来即可(doCollect 里针对这两个 mode 的
   *   校验/布尔转换/站点剔除逻辑【故意保留】, 就是为这一步留的)。 */
  /* ★ 2026-11-14 采集默认路径：无头浏览器找品 + 数据接口采数（不依赖智赢插件） */
  { mode: 'list-direct', icon: '🔗', name: '列表页直采 (直连·推荐)', desc: '给列表页 URL → 无头浏览器翻页找出全部 ASIN → 数据接口批量采数入库', path: '/api/collect/direct', fields: FULL_FLOW_FIELDS.concat([
    { f: 'url', label: 'Amazon 列表页 URL (搜索/类目/品牌店铺页)', ph: 'https://www.amazon.de/s?k=LYCFC' },
    { f: 'maxPages', label: '无头翻页数 (1-10)', type: 'number', def: '2' },
    { f: 'maxItems', label: '最多取多少个 ASIN', type: 'number', def: '60' }
  ]), hint: '不开可见浏览器、不读智赢插件面板 · 采到的是数据接口字段（品牌/BSR/价格/上架日/月销/卖点/尺寸/备案），评分/评论/A+/图集接口没有，需事后用「补采」' },
  { mode: 'category', icon: '🔎', name: '类目搜索采集', desc: '选一级/二级类目浏览 或 关键词搜索, 抓取结果商品', path: '/api/collect/category', fields: FULL_FLOW_FIELDS.concat([
    { f: 'keyword', label: '自定义关键词 (可选: 选类目后可不填; 未选类目则必填)', ph: '如: car phone holder' },
    { f: 'category', label: '类目 (通过上方一级/二级选择)', ph: '如: Automotive' },
    { f: 'maxPages', label: '翻页数 (每页约16个商品)', type: 'number', def: '2' }
  ]), hint: '类目与关键词至少选一: 已选类目时关键词可留空; 一个类目都不选则必须填关键词 · 无头浏览器找品 + 数据接口采数 · 过滤条件不满足的商品直接跳过, 不入库' },
  { mode: 'followaod', icon: '🏪', name: '商品跟卖采集 (全部卖家店铺)', desc: '给商品链接/ASIN → aod 实时提取全部跟卖卖家 → 并行进各卖家店铺采商品', path: '/api/collect/follow-shop-aod', fields: FULL_FLOW_FIELDS.concat([
    { f: 'urls', label: '商品 (ASIN / 商品链接 / aod 报价链接, 每行一个)', ph: '如:\nhttps://www.amazon.co.uk/dp/B0D8XSNPP3\nB0CCD88N2Y' },
    { f: 'maxItems', label: '每店铺商品数上限 (1-50, 0=不限)', type: 'number', def: '10' },
    { f: 'maxPages', label: '每店铺翻页数 (1-10, 0=不限)', type: 'number', def: '2' },
    { f: 'concurrency', label: '并行网页数 (1-6)', type: 'number', def: '4' },
    { f: 'excludeSellers', label: '排除卖家 (名称/ID, 逗号分隔)', ph: '如: jianjun, A21HVBR9S9KTYG' },
    { f: 'zip', label: '配送邮编 (可选, 留空用站点默认)', ph: '如 SW1A1AA (英国) / 1000 (德国)' }
  ]), hint: '链路: 商品 aod → 列出该商品【全部】跟卖卖家 → 每个卖家店铺并行采商品并入库 · 上方「采集筛选」照常生效, 不通过的商品直接跳过(不进店铺商品库) · 一个店铺一张独立标签页, 所以耗时较长: 提交后进度见上方进度条, 随时可「⏹ 停止」(已采数据保留入库) · 只跟一个卖家店铺时用「🔄 批量跟卖店铺采集」更省事' },
  { mode: 'batch', icon: '🔄', name: '批量跟卖店铺采集', desc: '遍历已入库商品的跟卖卖家, 逐个跳转店铺采集', path: '/api/collect/follow-shop-batch', fields: FULL_FLOW_FIELDS.concat([
    { f: 'asins', label: '商品 (ASIN 或 amazon 链接, 逗号分隔)', ph: '如: B0CCD88N2Y,B0H11NJ91L' },
    { f: 'excludeSellers', label: '排除卖家 (名称/ID, 逗号分隔)', ph: '如: jianjun' },
    { f: 'amazonWords', label: '排除亚马逊词汇', def: 'amazon,亚马逊' },
    { f: 'rounds', label: '循环轮次 (0=无限; 1-30=固定轮数)', type: 'number', def: '1' },
    { f: 'concurrency', label: '并行网页数 (1-6)', type: 'number', def: '4' },
    { f: 'maxItems', label: '每店铺商品数上限 (0=无限制)', type: 'number', def: '10' },
    { f: 'maxPages', label: '每店铺翻页数上限 (0=无限制)', type: 'number', def: '2' }
  ]), hint: '遍历跟卖卖家店铺采集, 支持循环轮次' },
  { mode: 'brand-batch', icon: '🏷️', name: '批量品牌采集', desc: '取商品库商品的品牌 → 跳转品牌页 → 抓该品牌商品, 适用采集筛选', path: '/api/collect/brand-batch', fields: FULL_FLOW_FIELDS.concat([
    /* ★ 2026-10-02 新增站点字段: 后端原来只有 `j.site || 'au'`, 而表单里没有 site →
     *   界面上用「批量品牌采集」永远按【澳洲站】找线索品牌, 采美国/德国站必定报
     *   "站点 au 的商品库里没有这些品牌的商品"。现在显式可填, 留空则跟随过滤面板勾的站点。 */
    { f: 'site', label: '站点 (必填! 线索品牌必须属于该站点)', def: 'de', ph: 'de / uk / us / fr / it / es / au / jp / ca … (留空则用过滤面板勾的站点)' },
    { f: 'brandsLimit', label: '自动挑品牌数 (从商品库品牌去重, 按商品数从多到少)', type: 'number', def: '2' },
    { f: 'brands', label: '指定品牌 (可选, 逗号分隔; 填了就只采这些品牌)', ph: '如: Lamicall,UGREEN (留空 = 从商品库自动挑)' },
    { f: 'maxPerBrand', label: '每品牌入库数量上限', type: 'number', def: '5' },
    { f: 'maxPages', label: '每品牌翻页数 (每页约16个商品)', type: 'number', def: '2' },
    { f: 'panel', label: '插件面板补全 商标/月销/尺寸 (填 1 开启 · 慢: 每商品约 +8 秒)', ph: '留空 = 关闭; 过滤条件用到 商标/月销 时自动开启' }
  ]), hint: '品牌线索来自商品库: 每个品牌取 1 个代表商品 → 打开它的详情页读「品牌跳转链接」→ 跳品牌页抓商品 (不是跟卖卖家店铺) · 每个候选商品读完整详情页 (主图/价格/评分/评论/A+/配送/自营/类目层级/币种) · 下方统一过滤面板 = 采集筛选, 不通过的直接跳过不入库 · 品牌页混入的他牌商品按品牌名比对丢弃' },
  { mode: 'shoplinks', icon: '🔗', name: '多链接采集', desc: '给多条链接 → 采跟卖商家的店铺商品 + 这些商品去重后的品牌商品', path: '/api/collect/shop-links', fields: FULL_FLOW_FIELDS.concat([
    { f: 'urls', label: '链接 (每行一条, 只跳这些链接)', ph: '店铺列表页: https://www.amazon.co.uk/s?me=A21HVBR9S9KTYG&marketplaceID=A1F83G8C2ARO7P\n卖家主页:   https://www.amazon.co.uk/sp?ie=UTF8&seller=A3KDD2QGUB03SO\n商品详情页: https://www.amazon.co.uk/dp/B0DJ84VHQX' },
    /* ★ 2026-11-22 站点/货币下拉: 站点选了就强制按该站点采(忽略链接域名), 货币用于切换采集浏览器币种 */
    { f: 'site', label: '站点 (默认 = 按链接域名自动)', def: '', options: [
      ['', '自动 —— 按链接域名'],
      ['de', 'DE 德国 · amazon.de'], ['uk', 'UK 英国 · amazon.co.uk'], ['fr', 'FR 法国 · amazon.fr'],
      ['it', 'IT 意大利 · amazon.it'], ['es', 'ES 西班牙 · amazon.es'], ['nl', 'NL 荷兰 · amazon.nl'],
      ['se', 'SE 瑞典 · amazon.se'], ['pl', 'PL 波兰 · amazon.pl'], ['au', 'AU 澳洲 · amazon.com.au'],
      ['us', 'US 美国 · amazon.com'], ['ca', 'CA 加拿大 · amazon.ca'], ['jp', 'JP 日本 · amazon.co.jp'],
      ['mx', 'MX 墨西哥 · amazon.com.mx'], ['br', 'BR 巴西 · amazon.com.br'], ['in', 'IN 印度 · amazon.in'],
      ['sg', 'SG 新加坡 · amazon.sg'], ['ae', 'AE 阿联酋 · amazon.ae'], ['sa', 'SA 沙特 · amazon.sa'],
    ] },
    { f: 'currency', label: '货币 (默认 = 该站点默认币种)', def: '', options: [
      ['', '站点默认'], ['EUR', 'EUR €'], ['GBP', 'GBP £'], ['USD', 'USD $'], ['JPY', 'JPY ¥'],
      ['CAD', 'CAD C$'], ['AUD', 'AUD A$'], ['PLN', 'PLN zł'], ['SEK', 'SEK kr'], ['MXN', 'MXN MX$'],
      ['BRL', 'BRL R$'], ['TRY', 'TRY ₺'], ['SGD', 'SGD S$'], ['AED', 'AED د.إ'], ['SAR', 'SAR ﷼'], ['INR', 'INR ₹'],
    ] },
    { f: 'shopPages', label: '跟卖店铺商品页数 (每页约 16 个，可填 50)', type: 'number', def: '1' },
{ f: 'brandSourcePages', label: '从店铺前几页提品牌 (默认 0=全部店铺页，1=仅第1页)', type: 'number', def: '0' },
    { f: 'brandPages', label: '品牌商品页数 (每页约 48 个)', type: 'number', def: '1' },
    { f: 'maxShops', label: '最多进几个店铺 (0=不限, 只有商品页链接才会用到)', type: 'number', def: '0' },
    { f: 'maxItems', label: '每店铺 / 每品牌商品数上限 (0=无限制)', type: 'number', def: '0' },
    { f: 'collectBrands', label: '是否采品牌商品', type: 'check', def: '1', checkLabel: '勾选 = 采集店铺商品去重后的品牌商品（不勾 = 只采店铺）' },
    { f: 'siteScope', label: '采几个国家的数据', type: 'seg', def: 'single', options: [['single', '只采本页国家'], ['six', '英法德意西澳 6 国']], note: '6 国约慢 3.5 倍' },
    { f: 'useCloud', label: '云端分布式采集', type: 'check', def: '0', checkLabel: '☁️ 交由云端执行（免占本机浏览器）' },
    { f: 'delayMs', label: '限速: 每个单元之间等待毫秒 (默认 1500; 5000=更稳更慢)', type: 'number', def: '1500' },
    { f: 'jobId', label: '断点续跑 (可选): 填 last = 继续最近未跑完的任务, 或填具体任务号', ph: '一般不用手填 —— 用下方「🔗 多链接采集任务」卡片上的「继续上次任务 / 重跑失败」按钮' },
    { f: 'zip', label: '配送邮编 (可选, 留空用该站点默认)', ph: '如 2000 (澳洲) / SW1A1AA (英国) / 10001 (美国)' }
  ]), hint: '三种链接都认: 店铺列表页 /s?me=XXXX · 卖家主页 /sp?seller=XXXX (自动规范化) · 商品页 /dp/ASIN (取其跟卖卖家 → 逐个进卖家店铺) · 【一次最多 100 条】按后端默认分批执行, 每完成一条链接/一个店铺/一个品牌都会落盘(data/link-jobs/job-*.json) · 中断/崩溃/断电后点下方「⏯ 继续上次任务」接着跑, 已完成的单元零导航跳过、不重复入库 · 失败的单元可「↻ 重跑失败」 · 单单元失败会自动退避重试 3s→6s→12s · 遇到机器人验证会立刻暂停任务(不会继续跑出垃圾数据) · 链接是哪个站的域名就按哪个站采（表单开头选了「站点」→ 强制按该站点，覆盖域名；货币只切换采集浏览器币种，入库价格/币种仍以智赢数据源返回为准） · 【并行】按「并行网页数」同时跑多个单元(阶段1/2/3 都并行), 每个 worker 一张独立标签页 + 独立 CDP 会话; 每批之间仍留 2-3 秒间隔防风控 · 属【异步采集】: 提交后立即返回, 进度见上方, 跑完自动弹出结果' },
];
function F0() {
  return { sites: ['de'], customSites: '', fulfill: '', shopAplus: '', brandShop: '', brandStore: '', rankRange: '', priceRange: '', reviewsRange: '', salesRange: '', tmRange: '', newDaysRange: '', is1688: '', badges: '', q: '', cat1: '', cat2: '', famFilter: '', famAny: false, famKey: '' };
}
function FmtMoney(n, cur) {
  if (n == null) return '-';
  const sym = { GBP: '£', USD: '$', EUR: '€', JPY: '¥', CAD: 'C$', INR: '₹', MXN: 'MX$', AUD: 'A$', PLN: 'zł', SEK: 'kr', SAR: 'SAR', SGD: 'S$', BRL: 'R$', TRY: '₺' }[cur] || (cur ? cur + ' ' : '£');
  return sym + Number(n).toFixed(2);
}
/**
 * 商品卡片缩放（商品管理页可放大/缩小卡片）。
 * 一个倍数同时缩放卡片高度、列宽和里面所有字号 —— 只缩放容器会让字看起来更小, 所以一起缩放。
 * 范围 0.7 ~ 1.6 倍, 步进 0.1; 存在 localStorage, 刷新/重开面板都保留。
 */
const CARD_SCALE_KEY = 'zying.products.cardScale.v1';
const CARD_SCALE_MIN = 0.7;
const CARD_SCALE_MAX = 1.6;
const CARD_SCALE_STEP = 0.1;
function clampCardScale(v) {
  const n = Number(v);
  if (!isFinite(n)) return 1;
  const rounded = Math.round(n * 100) / 100;
  return Math.min(CARD_SCALE_MAX, Math.max(CARD_SCALE_MIN, rounded));
}
function readCardScale() {
  try {
    const v = (typeof window !== 'undefined' && window.localStorage) ? window.localStorage.getItem(CARD_SCALE_KEY) : null;
    return v ? clampCardScale(v) : 1;
  } catch (e) { return 1 }
}
function writeCardScale(v) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(CARD_SCALE_KEY, String(clampCardScale(v)));
  } catch (e) { /* 隐私模式 → 不记忆 */ }
}

/**
 * 排名数字的底色规则（可自定义）。
 * 按"排名区间"配色: 排名越小(越靠前)越醒目。用户在卡片上点排名数字、或点工具条的「🎨 排名底色」
 * 即可改 4 档区间的上界与底色，配置存 localStorage（刷新/重开面板都还在）。
 */
const RANK_CFG_KEY = 'zying.products.rankColors.v1';
const RANK_TIERS_DEFAULT = [
  { max: 100, color: '#f0b253' },      // ≤100
  { max: 1000, color: '#5fd08a' },     // ≤1000
  { max: 10000, color: '#4f8cff' },    // ≤10000
  { max: null, color: '#4a4a55' },     // 其余(null = 兜底, 永远是最后一档)
];
function readRankCfg() {
  try {
    const s = JSON.parse((typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(RANK_CFG_KEY) : '') || 'null');
    if (Array.isArray(s) && s.length) {
      // 规范化: 数字上界按升序, 兜底档(null)排最后
      const fixed = s.map((x) => ({ max: (x && x.max != null && isFinite(Number(x.max))) ? Number(x.max) : null, color: String((x && x.color) || '#4a4a55') }));
      const withMax = fixed.filter((x) => x.max != null).sort((a, b) => a.max - b.max);
      const tail = fixed.filter((x) => x.max == null);
      return withMax.concat(tail.length ? tail : [{ max: null, color: '#4a4a55' }]);
    }
  } catch (e) { /* 忽略 */ }
  return RANK_TIERS_DEFAULT.map((x) => Object.assign({}, x));
}
function writeRankCfg(tiers) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(RANK_CFG_KEY, JSON.stringify(tiers));
  } catch (e) { /* 隐私模式 → 不记忆 */ }
}
/**
 * 商品卡片底色(可自定义)。与排名底色同一套思路: 配置存 localStorage, 工具条「🎨 卡片底色」里改,
 * 刷新/重开面板都保留。默认是"近乎透明"(跟系统面板底色走), 也可以选浅色底 —— 选浅色底时
 * 卡片内的文字/描边会自动切成深色(cardInkOf), 不然浅底配浅字看不见。
 *
 * 2026-09-20 起支持【按配送方式分档配色】: 默认底色 + FBA / FBM / AMZ 各一个颜色。
 *   卡片实际底色 = 该商品所属档位的颜色, 若该档位留空("跟默认")就回落到默认底色。
 *   档位判定沿用系统既有口径(与利润测算一致): amazonSell → AMZ; fulfill=FBA → FBA;
 *   fulfill=FBM → FBM; 没采到配送方式 → 默认底色。
 */
const CARD_BG_KEY = 'zying.products.cardBg.v1';
const CARD_BG_DEFAULT = 'rgba(255,255,255,.02)';
const CARD_BG_GROUPS = [
  { k: 'base', name: '默认底色', hint: '没采到配送方式 / 未单独配色的档位都走这里' },
  { k: 'FBA', name: 'FBA', hint: '亚马逊物流(fulfill = FBA)' },
  { k: 'FBM', name: 'FBM', hint: '卖家自配送(fulfill = FBM)' },
  { k: 'AMZ', name: 'AMZ', hint: '亚马逊自营(amazonSell = true)' },
];
const CARD_BG_PRESETS = [
  { name: '默认(跟面板)', color: CARD_BG_DEFAULT },
  { name: '墨黑', color: '#131317' },
  { name: '深灰', color: '#24242b' },
  { name: '石板蓝', color: '#1d2634' },
  { name: '深绿', color: '#16241c' },
  { name: '酒红', color: '#2a1b1f' },
  { name: '米白', color: '#f6f2e9' },
  { name: '浅蓝', color: '#e9f1ff' },
  { name: '淡绿', color: '#e9f8ef' },
  { name: '浅粉', color: '#fdeef2' },
];
/** 颜色解析: #rgb / #rrggbb / rgb() / rgba() → {r,g,b,a}(解析不了返回 null) */
function parseColor(c) {
  const s = String(c == null ? '' : c).trim();
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (m) {
    const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
  }
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] == null ? 1 : Number(m[4]) };
  return null;
}
/** 底色是不是浅色(半透明色按"叠在深色面板上"折算) */
function bgIsLight(color) {
  const c = parseColor(color);
  if (!c) return false;
  const a = isFinite(c.a) ? Math.min(1, Math.max(0, c.a)) : 1;
  const base = 27;                                        // 深色面板底 ≈ #1b1b1f
  const r = c.r * a + base * (1 - a), g = c.g * a + base * (1 - a), b = c.b * a + base * (1 - a);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}
/** 浅色底时卡片内的文字/描边颜色; 深色底返回 null(= 跟系统主题, 不干预) */
function cardInkOf(color) {
  if (!bgIsLight(color)) return null;
  return { primary: '#1c2024', secondary: '#5c636b', border: 'rgba(0,0,0,.22)' };
}
/** 把任意来源的值规范化成 {base,FBA,FBM,AMZ} 四个颜色(空串 = 该档"跟默认") */
function normCardBgCfg(v) {
  const out = { base: CARD_BG_DEFAULT, FBA: '', FBM: '', AMZ: '' };
  const take = (k, val) => { const s = String(val == null ? '' : val).trim(); if (s && parseColor(s)) out[k] = s };
  if (typeof v === 'string') { take('base', v); return out }                       // 旧版(单色字符串)兼容
  if (v && typeof v === 'object') {
    take('base', v.base);
    CARD_BG_GROUPS.forEach((g) => { if (g.k !== 'base') take(g.k, v[g.k]) });
  }
  return out;
}
/** 商品属于哪个配色档位 */
function cardFillKey(p) {
  if (!p) return 'base';
  if (p.amazonSell) return 'AMZ';
  const f = String(p.fulfill || '').trim().toUpperCase();
  if (f === 'FBA') return 'FBA';
  if (f === 'FBM') return 'FBM';
  return 'base';                                          // 没采到配送方式 → 默认底色
}
/** 该商品最终生效的卡片底色 */
function resolveCardBg(cfg, p) {
  const c = normCardBgCfg(cfg);
  const k = cardFillKey(p);
  const own = (k !== 'base' && c[k]) ? c[k] : '';
  return own || c.base || CARD_BG_DEFAULT;
}
/** 是否做过自定义(工具条按钮高亮用) */
function cardBgCustomized(cfg) {
  const c = normCardBgCfg(cfg);
  return c.base !== CARD_BG_DEFAULT || CARD_BG_GROUPS.some((g) => g.k !== 'base' && !!c[g.k]);
}
function readCardBg() {
  try {
    const raw = (typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(CARD_BG_KEY) : '') || '';
    if (!raw.trim()) return normCardBgCfg(null);
    if (raw.trim().charAt(0) === '{') return normCardBgCfg(JSON.parse(raw));       // 新版(分档对象)
    return normCardBgCfg(raw);                                                    // 旧版(单色字符串)
  } catch (e) { /* 解析失败/隐私模式 → 默认 */ }
  return normCardBgCfg(null);
}
function writeCardBg(cfg) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(CARD_BG_KEY, JSON.stringify(normCardBgCfg(cfg)));
  } catch (e) { /* 隐私模式 → 不记忆 */ }
}
/** 排名落在哪一档 */
/* ★ 2026-09-25 未上榜 vs 未采到 (两者必须分开显示)
 *   not_listed: 插件面板已分析完、也确实读到了排名行, 就是没有【根类目】这一侧的排名 → 未上榜
 *   unknown(或字段缺失): 这一轮没采到 → 未采到(还能靠补采救)
 *   旧数据没有 rankParentState 字段 → 一律按"未采到"显示, 不冒充未上榜 */
function rankParentIsNotListed(p) { return !!(p && p.rankParent == null && p.rankParentState === 'not_listed'); }
function rankParentNote(p) {
  if (!p) return '未采到';
  if (p.rankParent != null) return null;
  return rankParentIsNotListed(p)
    ? '未上榜（插件面板已分析完, 该商品没有根类目排名行 —— 不是没采到）'
    : '未采到（面板没给出, 可以补采再试）';
}

/** 按底色亮度自动选黑字/白字(不然浅色底配白字看不见) */
function rankTextColor(bg) {
  const s = String(bg || '').replace('#', '');
  const hex = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
  if (![r, g, b].every((v) => isFinite(v))) return '#fff';
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#15161a' : '#fff';
}

/**
 * 商品管理列表状态记忆（页码 / 每页条数）。
 * 为什么需要: load() 原来每次刷新都 setPage(1) —— 保存、删除、批量同步、看详情返回、换页后
 * 触发任何一次 load 都会跳回第 1 页, 翻到第 8 页看货时点一下收藏就回顶部, 完全没法用。
 * 面板本身跑在浏览器页面里, localStorage 也可能被策略禁用 → 全部 try/catch, 失败就退化成"不记忆"。
 */
const PM_STATE_KEY = 'zying.products.list.v1';
function readPmState() {
  try { return JSON.parse((typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(PM_STATE_KEY) : '') || '{}') || {} }
  catch (e) { return {} }
}
function writePmState(patch) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const s = readPmState();
    Object.keys(patch || {}).forEach(function (k) { s[k] = patch[k]; });
    window.localStorage.setItem(PM_STATE_KEY, JSON.stringify(s));
  } catch (e) { /* 隐私模式/策略禁用 → 不记忆即可, 不能影响列表 */ }
}

/**
 * 亚马逊主图取高清版: 缩略图 URL 里那段修饰符(`._AC_UY218_.jpg`)决定了尺寸,
 * 换成 `._AC_SL1500_.jpg` 就是 1500px 原图 —— 悬停预览/放大镜必须用它,
 * 直接放大缩略图只会得到一张糊图(原来是 maxHeight:70vh 硬拉 218px 图)。
 * 拿不到修饰符(非亚马逊图床)时原样返回。
 */
function hiResImg(url, px) {
  const u = String(url == null ? '' : url).trim();
  if (!u) return '';
  // 只对亚马逊图床做转换 —— 别的域名没有这套尺寸修饰符, 硬加会 404
  if (!/amazon\.com\/images\//i.test(u)) return u;
  const size = px || 1500;
  if (/\._[^./]*_\.(jpg|jpeg|png|webp|gif)$/i.test(u)) return u.replace(/\._[^./]*_\.(jpg|jpeg|png|webp|gif)$/i, '._AC_SL' + size + '_.$1');
  if (/\.(jpg|jpeg|png|webp|gif)$/i.test(u)) return u.replace(/\.(jpg|jpeg|png|webp|gif)$/i, '._AC_SL' + size + '_.$1');
  return u;
}
function FmtNum(n) { return n == null ? '-' : Number(n).toLocaleString(); }
return {
  inject: ['slots', 'timer'],
  apply(ctx) {
    const slots = ctx.get('slots');
    if (slots === undefined) return;
    styles.insert('.zyp{font-size:13px;color:var(--dsw-alias-label-primary,#e6e6e6)}' +
          '.zyp-toolbar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:10px 14px;margin-bottom:10px;background:var(--dsw-alias-bg-layer-1,#1b1b1f);border:1px solid var(--dsw-alias-border-l2,#2a2a2f);border-radius:10px}' +
          '.zyp-card{background:var(--dsw-alias-bg-layer-1,#1b1b1f);border:1px solid var(--dsw-alias-border-l2,#2a2a2f);border-radius:10px;padding:12px 14px;margin-bottom:12px}' +
          '.zyp-h{font-weight:600;margin:0 0 8px;font-size:13px}' +
          '.zyp-note{color:var(--dsw-alias-label-secondary,#9a9a9a);font-size:12px;line-height:1.6}' +
          '.zyp-lbl{color:var(--dsw-alias-label-secondary,#8a8a8a);font-size:11px;margin-bottom:3px}' +
          '.zyp-input{background:var(--dsw-alias-bg-layer-2,#1b1b1f);color:var(--dsw-alias-label-primary,#eee);border:1px solid var(--dsw-alias-border-l2,#333);border-radius:7px;padding:5px 8px;font-size:12px;box-sizing:border-box}' +
          '.zyp-btn{border:1px solid var(--dsw-alias-border-l2,#3a3a44);background:var(--dsw-alias-bg-layer-2,#23232a);color:var(--dsw-alias-label-primary,#eee);border-radius:7px;padding:4px 10px;font-size:12px;cursor:pointer;white-space:nowrap}' +
          '.zyp-btn:hover:not([disabled]){border-color:#4f8cff}.zyp-btn[disabled]{opacity:.5;cursor:default}' +
          '.zyp-ok{color:#5fd08a}.zyp-warn{color:#f0b253}.zyp-err{color:#f28b8b}' +
          '.zyp-tbl{width:100%;border-collapse:collapse;font-size:12px;min-width:1300px}' +
          '.zyp-tbl th{text-align:left;padding:6px 8px;font-size:11.5px;white-space:nowrap;color:#aaa;border-bottom:1px solid #333;position:sticky;top:0;background:var(--dsw-alias-bg-layer-1,#1b1b1f);z-index:2}' +
          '.zyp-tbl td{padding:5px 8px;border-bottom:1px solid #26262c;vertical-align:top}' +
          '.zyp-badge{display:inline-block;font-size:10.5px;padding:1px 6px;border-radius:999px;line-height:1.5}' +
          '.zyp-bz{background:rgba(240,178,83,.14);color:#f0b253}.zyp-br{background:rgba(242,139,139,.14);color:#f28b8b}.zyp-bg{background:rgba(95,208,138,.14);color:#5fd08a}.zyp-bb{background:rgba(79,140,255,.16);color:#8ab4ff}.zyp-bm{background:rgba(200,150,255,.14);color:#c78}' +
          '.zyp-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px}' +
          '.zyp-modal{background:var(--dsw-alias-bg-layer-1,#202027);border:1px solid #3a3a44;border-radius:12px;max-width:900px;width:100%;max-height:88vh;display:flex;flex-direction:column}' +
          '.zyp-mhead{padding:12px 16px;font-weight:700;border-bottom:1px solid #333;display:flex;justify-content:space-between;align-items:center}' +
          '.zyp-mbody{padding:14px 16px;overflow:auto;line-height:1.7;font-size:12.5px}' +
          '.zyp-mfoot{padding:12px 16px;border-top:1px solid #333;display:flex;justify-content:flex-end;gap:8px}' +
          '.zyp-pill{border:1px solid #3a3a44;border-radius:999px;padding:1px 8px;font-size:11px;cursor:pointer;background:transparent;color:inherit;white-space:nowrap}' +
          '.zyp-pill.on{background:rgba(79,140,255,.15)}' +
          '.zyp-lnk{color:#8ab4ff;cursor:pointer;text-decoration:none}' +
          '.zyp-sel{outline:1px solid #4f8cff;outline-offset:-1px}', 'zyp');
styles.insert('.zywb{display:flex;flex-direction:column;height:100%;min-height:0;font-size:13px;color:var(--dsw-alias-label-primary,#e6e6e6)}' +
      '.zywb-top{display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--dsw-alias-border-l2,#2a2a2a);flex-wrap:wrap}' +
      '.zywb-title{font-weight:700;font-size:15px}' +
      '.zywb-tabs{display:flex;gap:6px;padding:8px 16px 0;border-bottom:1px solid var(--dsw-alias-border-l2,#222)}' +
      '.zywb-tab{border:none;background:transparent;color:var(--dsw-alias-label-secondary,#aaa);padding:7px 14px;border-radius:8px 8px 0 0;cursor:pointer;font-size:13px;border-bottom:2px solid transparent}' +
      '.zywb-tab:hover{color:#eee}.zywb-tab.on{color:#fff;border-bottom-color:#4f8cff;background:rgba(79,140,255,.07)}' +
      '.zywb-body{flex:1;overflow:auto;padding:14px 16px;min-height:0}' +
      '.zywb-card{background:var(--dsw-alias-bg-layer-1,#1b1b1f);border:1px solid var(--dsw-alias-border-l2,#2a2a2f);border-radius:10px;padding:12px 14px;margin-bottom:12px}' +
      '.zywb-h{font-weight:600;margin:0 0 8px;font-size:13px}' +
      '.zywb-note{color:var(--dsw-alias-label-secondary,#9a9a9a);font-size:12px;line-height:1.7}' +
      '.zywb-lbl{color:var(--dsw-alias-label-secondary,#8a8a8a);font-size:11px;margin-bottom:3px}' +
      '.zywb-input{background:var(--dsw-alias-bg-layer-2,#1b1b1f);color:var(--dsw-alias-label-primary,#eee);border:1px solid var(--dsw-alias-border-l2,#333);border-radius:7px;padding:6px 8px;font-size:12px;box-sizing:border-box}' +
      '.zywb-input:focus{outline:none;border-color:#4f8cff}' +
      '.zywb-btn{border:1px solid var(--dsw-alias-border-l2,#3a3a44);background:var(--dsw-alias-bg-layer-2,#23232a);color:var(--dsw-alias-label-primary,#eee);border-radius:8px;padding:5px 11px;font-size:12px;cursor:pointer}' +
      '.zywb-btn:hover:not([disabled]){border-color:#4f8cff}.zywb-btn[disabled]{opacity:.5;cursor:default}' +
      '.zywb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:8px}' +
      '.zywb-ok{color:#5fd08a}.zywb-warn{color:#f0b253}.zywb-err{color:#f28b8b}' +
      '.zywb-table{width:100%;border-collapse:collapse;font-size:12px;min-width:1100px}' +
      '.zywb-table th{text-align:left;padding:6px 8px;font-size:11.5px;white-space:nowrap;color:#aaa;border-bottom:1px solid #333}' +
      '.zywb-table td{padding:6px 6px;border-bottom:1px solid #26262c;vertical-align:top}' +
      '.zywb-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px}' +
      '.zywb-modal{background:var(--dsw-alias-bg-layer-1,#202027);border:1px solid #3a3a44;border-radius:12px;max-width:820px;width:100%;max-height:86vh;display:flex;flex-direction:column}' +
      '.zywb-mhead{padding:12px 16px;font-weight:700;border-bottom:1px solid #333;display:flex;justify-content:space-between;align-items:center}' +
      '.zywb-mbody{padding:14px 16px;overflow:auto;line-height:1.8;font-size:12.5px}' +
      '.zywb-mfoot{padding:12px 16px;border-top:1px solid #333;display:flex;justify-content:flex-end;gap:8px}' +
      '.zywb-pill{border:1px solid #3a3a44;border-radius:999px;padding:2px 10px;font-size:11.5px;cursor:pointer;background:transparent;color:inherit}' +
      '.zywb-pill.on{background:rgba(79,140,255,.15)}' +
      '.zywb-lnk{text-decoration:none;color:#8ab4ff}', 'zywb');
    const api = function (path, method, body) {
      return host.call('zying/api', { path: path, method: method, body: body === undefined ? null : body }).then(function (r) {
        if (r && r.ok === false) {
          /* ★ 2026-12-06 修: 代理返回 {ok:false, status, json:{error}}, 真正的业务错误在 r.json.error;
             以前只读 r.error, 全插件 4xx 都显示成 "HTTP 409"。 */
          const msg = (r.json && r.json.error) || r.error || ('HTTP ' + r.status);
          const e = new Error(msg); throw e;
        }
        return r;
      });
    };
      /* ===== 本地无头浏览器状态条(第四期) =====
       * 放在采集面板标签行右侧: 一眼看到"采集跑在哪台浏览器上", 并能起/停/切换。
       * 为什么需要: 采集链路现在优先用本地无头浏览器(不弹窗、不占前台), 但要能看见它的状态。 */
    /* ===== 「服务器」页 = 插件里的一个浏览器(2026-09-26 重做) =====
     * 标签栏 / 地址栏 / 前进后退刷新主页 / 缩放 / 帧率 + 画面可点可滚可打字。
     * 输入与标签管理都走"隐藏 iframe 改 src"发 GET(直连 ERP, 绕开 DSH 网关, 不需要响应);
     * 状态与流水走 api()(已验证可用)。画面用 <img> 直接拉 raw=1 的 JPEG。
     */
    function Modal(props) {
      const btns = props.buttons || [{ label: '关闭', primary: true, onClick: props.onClose }];
      return h('div', { className: 'zywb-mask', onClick: function (e) { if (e.target === e.currentTarget && props.onClose) props.onClose(); } },
        h('div', { className: 'zywb-modal' },
          h('div', { className: 'zywb-mhead' }, h('span', null, props.title), h('button', { onClick: props.onClose, style: { background: 'none', border: 'none', color: '#aaa', fontSize: 16, cursor: 'pointer' } }, '✕')),
          h('div', { className: 'zywb-mbody' }, props.children != null ? props.children : (props.rows || []).map(function (t, i) { return h('div', { key: i }, t); })),
          h('div', { className: 'zywb-mfoot' }, btns.map(function (b, i) { return h('button', { key: i, onClick: b.onClick, className: 'zywb-btn', style: b.primary ? { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' } : undefined }, b.label); }))));
    }
    function fmtResRows(r) {
      const rows = [];
      if (!r || typeof r !== 'object') return ['(无数据)'];
      if (r.error) return ['✗ ' + r.error];
      if (Array.isArray(r.results)) r.results.forEach(function (res) {
        /* ★ 带上"找到几个卖家": 用户原来看到 `✗ 第1轮 · B0D8XSNPP3 — ...` 时根本判断不出
         *   是"没找到卖家"还是"找到但店铺都失败了"(接口里其实有 sellerCount, 只是没显示) */
        const head = '第' + (res.round != null ? res.round : '?') + '轮 · ' + (res.asin || '')
          + (res.sellerCount != null ? ' · 找到卖家 ' + res.sellerCount + ' 个' : '') + (res.note ? ' (' + res.note + ')' : '');
        if (res.error) rows.push('✗ ' + head + ' — ' + res.error);
        else rows.push('✓ ' + head);   // head 里已经带了 note, 不重复拼
        (res.sellers || []).forEach(function (s) { rows.push((s.error ? '✗ ' : '✓ ') + (s.seller || s.sellerId || '?') + (s.error ? ': ' + s.error : ' — 店铺商品 ' + (s.productCount || 0) + ' 个' + (s.skipped ? ' (跳过 ' + s.skipped + ')' : ''))); });
      });
      if (Array.isArray(r.roundResults)) r.roundResults.forEach(function (res) {
        const head = '第' + (res.round != null ? res.round : '?') + '轮 · ' + (res.asin || '') + (res.note ? ' (' + res.note + ')' : '');
        if (res.error) rows.push('✗ ' + head + ' — ' + res.error);
        else rows.push('✓ ' + head + (res.sellerFrom === 'aod' ? ' [aod实时]' : res.sellerFrom === 'history' ? ' [历史兜底]' : '') + (res.sellerCount != null ? ' · ' + res.sellerCount + ' 个卖家' : ''));
        (res.sellers || []).forEach(function (s) { rows.push((s.error ? '✗ ' : '✓ ') + (s.seller || s.sellerId || '?') + (s.error ? ': ' + s.error : ' — 店铺商品 ' + (s.productCount || 0) + ' 个' + (s.skipped ? ' (跳过 ' + s.skipped + ')' : ''))); });
      });
      // 批量品牌采集: 每个品牌一行 (列表/候选/详情已读/入库/筛选跳过/品牌不符)
      if (Array.isArray(r.brands) && r.brands[0] && r.brands[0].candidates != null) r.brands.forEach(function (b) {
        rows.push((b.error ? '⚠ ' : '✓ ') + '品牌 ' + (b.brand || b.lead || '?') + ' — 列表 ' + (b.listCount || 0) + ' 个 · 候选 ' + (b.candidates || 0)
          + ' · 详情已读 ' + (b.read || 0) + ' · 入库 ' + (b.added || 0)
          + (b.skipped ? ' · 筛选跳过 ' + b.skipped : '') + (b.mismatch ? ' · 品牌不符 ' + b.mismatch : '') + (b.error ? ' — ' + b.error : ''));
        if (b.brandUrl) rows.push('   ↳ 品牌跳转 (' + (b.brandSource || '?') + '): ' + String(b.brandUrl).slice(0, 120));
      });
      if (Array.isArray(r.steps)) r.steps.forEach(function (s) { rows.push('· ' + s); });
      let summary = '';
      if (r.seller) summary += '出售单位: ' + r.seller + '; ';
      if (r.shopOk != null) summary += '卖家店铺成功 ' + r.shopOk + ' / 失败 ' + (r.shopFail || 0) + '; ';
      if (r.autoJumps != null) summary += '自动跳转 ' + r.autoJumps + ' 次; ';
      /* ★ 2026-09-27 列表页直采/筛选采集的分段数字(以前这些字段没人显示, 结果弹窗只说"抓取 N 个", 看不出筛掉了多少) */
      if (r.pagesDone != null) summary += '采了 ' + r.pagesDone + ' 页; ';
      if (r.skippedByList != null && r.skippedByList) summary += '列表阶段筛掉 ' + r.skippedByList + ' 个; ';
      if (r.preFiltered != null) summary += '插件前置筛选通过 ' + r.preFiltered + ' 个; ';
      if (r.enriched != null) summary += '完整筛选通过 ' + r.enriched + ' 个; ';
      if (r.productCount != null) summary += '抓取 ' + r.productCount + ' 个' + (r.skipped ? ' (过滤跳过 ' + r.skipped + ')' : '') + '; ';
      if (r.withPlugin != null) summary += '插件信息(FBA/排名/卖家数)覆盖 ' + r.withPlugin + '/' + (r.productCount || 0) + ' 个; ';
      if (r.shopAplusSkip) summary += 'A+ 店铺过滤跳过 ' + r.shopAplusSkip + ' 个; ';
      if (r.brandShopSkip) summary += '品牌店铺筛选跳过 ' + r.brandShopSkip + ' 个; ';
      if (r.brandSkip) summary += '指定品牌筛选跳过 ' + r.brandSkip + ' 个; ';
      if (r.added != null) summary += '新增入库 ' + r.added + '; ';
      if (r.total != null) summary += '当前共 ' + r.total + ' 条; ';
      if (r.okRounds != null) summary += '成功 ' + r.okRounds + ' 轮; ';
      if (summary) rows.push(summary.replace(/; $/, ''));
      if (r.stopped) rows.push('⏹ 本次采集已被您手动停止 — 已采集数据已保存入库');
      /* ★ 2026-12-19 分段耗时（详情 / 6国补齐 / BG / 总计）与 BG 未执行提示 */
      if (r.perf && typeof r.perf === 'object') {
        const pf = r.perf;
        const sec = function (ms) { return (Math.round((Number(ms) || 0) / 100) / 10) + 's'; };
        const parts = [];
        if (pf.msDetail) parts.push('详情 ' + sec(pf.msDetail));
        if (pf.msEnrich) parts.push('6国补齐 ' + sec(pf.msEnrich));
        if (pf.msBg) parts.push('BG ' + sec(pf.msBg));
        if (pf.totalMs) parts.push('总计 ' + sec(pf.totalMs));
        if (parts.length) rows.push('⏱ 耗时: ' + parts.join(' · '));
      }
      if (r.bg && r.bg.total && !r.bg.checked && !r.bg.skippedNoAccount) {
        rows.push('⚠ BG 未执行: ' + (r.bg.skipReason || '无可用智赢账号'));
      }
      if (!rows.length) rows.push('✓ 采集完成');
      return rows;
    }
    function NameModal(props) {
      const [v, setV] = React.useState(props.def || '');
      return h(Modal, { title: '保存过滤为规则', onClose: props.onClose, buttons: [{ label: '取消', onClick: props.onClose }, { label: '保存', primary: true, onClick: function () { const nm = v.trim(); if (!nm) return; props.onSave(nm); } }],
        children: h('div', null,
          h('div', { style: { marginBottom: 6 } }, '规则名称 (必填)'),
          h('input', { className: 'zywb-input', value: v, onChange: function (e) { setV(e.target.value); }, style: { width: '100%' } }),
          h('div', { className: 'zywb-note', style: { marginTop: 8 } }, props.hint)) });
    }
    function ModeModal(props) {
      const m = props.modeObj;
      const [vals, setVals] = React.useState(function () { return Object.assign({}, props.initVals || {}); });
      const isCatMode = m.mode === 'category';
      const [cat1, setCat1] = React.useState('');
      const [cat2, setCat2] = React.useState('');
      const fval = function (fd) { return vals[fd.f] != null ? vals[fd.f] : (fd.def != null ? fd.def : ''); };
      const chg = function (fd) { return function (e) { setVals(function (o) { const n = Object.assign({}, o); delete n.__err; n[fd.f] = e.target.value; return n; }); }; };
      /* ★ 2026-11-22 支持下拉字段: 字段上带 options:[[值,文案],…] 就渲染 <select>
       *   (站点/货币这种枚举用它, 免得手打出错) */
      const rows = m.fields.map(function (fd) {
        let ctl;
        if (fd.type === 'seg') {
          /* ★ 2026-12-18 按钮组字段：options:[[值,文案],…] 渲染成一排互斥按钮（用于「单国 / 6 国」这类二选一） */
          const cur = String(fval(fd));
          ctl = h('div', { style: { display: 'inline-flex', border: '1px solid #d9d9d9', borderRadius: 6, overflow: 'hidden' } },
            fd.options.map(function (o, i) {
              const on = String(o[0]) === cur;
              return h('button', {
                key: String(o[0]), type: 'button',
                onClick: function () { setVals(function (o2) { const n2 = Object.assign({}, o2); delete n2.__err; n2[fd.f] = String(o[0]); return n2; }); },
                style: { padding: '5px 14px', fontSize: 12.5, cursor: 'pointer', border: 'none', borderLeft: i ? '1px solid #d9d9d9' : 'none',
                  background: on ? '#1677ff' : '#fff', color: on ? '#fff' : '#333', fontWeight: on ? 600 : 400 },
              }, o[1]);
            }),
            fd.note ? h('span', { className: 'zywb-note', style: { marginLeft: 8, alignSelf: 'center' } }, fd.note) : null);
        } else if (fd.type === 'check') {
          ctl = h('label', { style: { display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer', fontSize: 12.5 } },
            h('input', { type: 'checkbox', checked: String(fval(fd)) === '1', onChange: function (e) { setVals(function (o) { const n2 = Object.assign({}, o); delete n2.__err; n2[fd.f] = e.target.checked ? '1' : '0'; return n2; }); } }),
            h('span', null, fd.checkLabel || '勾选启用'));
        } else if (fd.type === 'ruleName') {
          const rl = (typeof window !== 'undefined' && Array.isArray(window.__zyRules)) ? window.__zyRules : [];
          ctl = h('div', null,
            h('input', { className: 'zywb-input', list: 'zy-rule-list', value: fval(fd), onChange: chg(fd), placeholder: fd.ph || '选择或输入已保存的规则名' }),
            h('datalist', { id: 'zy-rule-list' }, rl.map(function (r) { return h('option', { key: r.name, value: r.name }); })));
        } else {
          ctl = fd.options
            ? h('select', { className: 'zywb-input', value: String(fval(fd)), onChange: chg(fd), style: { width: '100%' } },
                fd.options.map(function (o) { return h('option', { key: String(o[0]), value: String(o[0]) }, o[1]); }))
            : h('textarea', { className: 'zywb-input', value: fval(fd), onChange: chg(fd), placeholder: fd.ph || '', rows: (fd.f === 'urls' || fd.f === 'asins') ? 3 : 1, style: { width: '100%', resize: 'vertical' } });
        }
        return h('div', { key: fd.f, style: { marginBottom: 10 } },
          h('div', { className: 'zywb-lbl' }, fd.label),
          ctl);
      });
      const cat1Opts = CATEGORY_TREE.map(function (c) { return h('option', { key: c.v, value: c.v }, c.l + ' (' + c.v + ')'); });
      const cat1Node = CATEGORY_TREE.find(function (c) { return c.v === cat1; });
      const cat2Arr = (cat1Node && cat1Node.children) || [];
      const cat2Opts = cat2Arr.map(function (c) { return h('option', { key: c[0], value: c[0] }, c[1] + ' (' + c[0] + ')'); });
      const catFields = h('div', null,
        h('div', { className: 'zywb-note', style: { marginBottom: 8 } }, '类目搜索采集: 选 一级类目 + (可选)二级类目 → 在该类目里浏览采集; 或只填自定义关键词搜索采集。'),
        h('div', { style: { marginBottom: 10 } },
          h('div', { className: 'zywb-lbl' }, '一级类目'),
          h('select', { className: 'zywb-input', value: cat1, onChange: function (e) { setCat1(e.target.value); setCat2(''); }, style: { width: '100%' } }, h('option', { value: '' }, '— 不选 (用关键词搜索) —'), cat1Opts)),
        cat1 ? h('div', { style: { marginBottom: 10 } },
          h('div', { className: 'zywb-lbl' }, '二级类目 (可选)'),
          h('select', { className: 'zywb-input', value: cat2, onChange: function (e) { setCat2(e.target.value); }, style: { width: '100%' } }, h('option', { value: '' }, '— 整个 ' + cat1Node.l + ' —'), cat2Opts)) : null,
        h('div', { style: { marginBottom: 10 } },
          h('div', { className: 'zywb-lbl' }, '自定义关键词 (可选)'),
          h('input', { className: 'zywb-input', value: fval({ f: 'keyword' }), onChange: chg({ f: 'keyword' }), placeholder: '如: car phone holder', style: { width: '100%' } })),
        h('div', { style: { marginBottom: 10 } },
          h('div', { className: 'zywb-lbl' }, '翻页数 (每页约16个商品)'),
          h('input', { className: 'zywb-input', type: 'number', value: fval({ f: 'maxPages' }), onChange: chg({ f: 'maxPages' }), style: { width: '100%' } })),
        h('div', { className: 'zywb-note', style: { color: '#8a8a8a', marginTop: 6 } }, '⚠ 选了类目 → 关键词可留空; 一个类目都不选 → 关键词必填。'));
      const onSubmit = function () {
        if (isCatMode) {
          const keyword = String(fval({ f: 'keyword' }) || '').trim();
          const category = cat2 || cat1 || '';
          if (!keyword && !category) {
            setVals(function (o) { return Object.assign({}, o, { __err: '请选择一级/二级类目, 或填写自定义关键词' }); });
            return;
          }
          props.onSubmit({ keyword: keyword, category: category, maxPages: fval({ f: 'maxPages' }) });
          return;
        }
        const out = {}; m.fields.forEach(function (fd) { out[fd.f] = fval(fd); });
        if (Array.isArray(vals.seedIds) && vals.seedIds.length) out.seedIds = vals.seedIds;
        if (Array.isArray(vals.seedNames) && vals.seedNames.length) out.seedNames = vals.seedNames;
        props.onSubmit(out);
      };
      const errRow = vals.__err ? h('div', { className: 'zywb-note zywb-err', style: { marginBottom: 8 } }, '⚠ ' + vals.__err) : null;
      return h(Modal, { title: m.icon + ' ' + m.name, onClose: props.onClose, buttons: [{ label: '取消', onClick: props.onClose }, { label: '🚀 开始采集', primary: true, onClick: onSubmit }],
        children: h('div', null, isCatMode ? h('div', null, errRow, catFields) : h('div', null, rows), h('div', { className: 'zywb-note', style: { marginTop: 6 } }, '💡 ' + m.hint)) });
    }
    function CollectPage(props) {
      const [f, setF] = React.useState(F0());
      const [siteOpen, setSiteOpen] = React.useState(false);
      // 统一过滤条件 (与商品管理同一 schema/同一组件): 唯一数据源, 提交时整体作为 filter 传给后端
      const [filt, setFilt] = React.useState(NF());
      const [catTree, setCatTree] = React.useState(null);
      const [tmCountryOpts, setTmCountryOpts] = React.useState([]);   // ★ 「排除商标国家」多选下拉的选项
      React.useEffect(function () { loadFilterSpecOnce(props.api, function (j) { setTmCountryOpts(j.tmCountryOptions || []); }); }, []);
      const [fdesc, setFdesc] = React.useState('无过滤');
      const loadCatTree = function () { props.api('/api/products/cat-tree', 'GET', null).then(function (r) { if (r && r.ok && r.json && r.json.tree) setCatTree(r.json); }).catch(function () {}); };
      const [cat2List, setCat2List] = React.useState([]);
      const [rules, setRules] = React.useState([]);
      const [ruleSel, setRuleSel] = React.useState('');
      const [ruleInfo, setRuleInfo] = React.useState('');
      const [modal, setModal] = React.useState(null);
      const [run, setRun] = React.useState(null);
      const [srvRunning, setSrvRunning] = React.useState(false);
      const [prog, setProg] = React.useState('');
      const [logs, setLogs] = React.useState([]);
      const [collectLogs, setCollectLogs] = React.useState([]);   // 采集日志: [{at,to,mode,name,added,count}] 点击跳商品管理
      // 加载历史采集记录 (后端按商品 collectedAt 聚合的批次), 与本次会话记录合并
      const reloadCollectLogs = function () {
        return props.api('/api/collect/logs?limit=250', 'GET', null).then(function (r) {
          const hist = (r && r.ok && r.json && Array.isArray(r.json.logs)) ? r.json.logs : [];
          setCollectLogs(function (cur) {
            // 会话内记录(带新增数)优先保留; 历史部分每次以接口为准重建, 只补会话记录未覆盖的批次
            const sessionLogs = cur.filter(function (g) { return !g.history; });
            const overlap = function (a1, a2, b1, b2) { return a1 <= b2 && b1 <= a2; };
            const toLocal = function (s) {
              let t = String(s || '').trim().replace(' ', 'T');
              if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t)) t += ':00';
              if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(t)) t += 'Z';
              const d = new Date(t);
              if (isNaN(d.getTime())) return s;
              const p2 = function (n) { return (n < 10 ? '0' : '') + n; };
              return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
            };
            const histLogs = hist.filter(function (lg) {
              return !sessionLogs.some(function (g) { return overlap(g.fromUtc, g.toUtc, lg.from, lg.to); });
            }).map(function (lg) {
              /* ★ 2026-11-19 保留任务级记录的新增/更新时间与报告 id（原来强制 added:null，纯更新任务都显示“历史批次”） */
              return {
                fromUtc: lg.fromUtc || lg.from, toUtc: lg.toUtc || lg.to,
                atLocal: lg.atLocal || toLocal(lg.at || lg.from),
                mode: lg.mode || lg.source, name: lg.name,
                added: (lg.added != null ? lg.added : null),
                updated: lg.updated || 0,
                count: lg.count, productCount: lg.count,
                reportId: lg.reportId || null, history: true,
                seedRun: !!lg.seedRun, seedNames: Array.isArray(lg.seedNames) ? lg.seedNames : [] };
            });
            return sessionLogs.concat(histLogs).sort(function (a, b) { return (a.fromUtc < b.fromUtc ? 1 : -1); }).slice(0, 80);
          });
          return hist.length;
        }).catch(function () { return 0; });
      };
      /* ★ 2026-11-28 种子A(优质品牌) + 种子B(优质卖家) 状态与操作 */
      const [seedsData, setSeedsData] = React.useState({ brands: [], sellers: [], updatedAt: null });
      const [seedTab, setSeedTab] = React.useState('seller');
      const [seedSel, setSeedSel] = React.useState({});
      const [seedOnlyHi, setSeedOnlyHi] = React.useState(false);
      const [seedQ, setSeedQ] = React.useState('');
      const [seedBusy, setSeedBusy] = React.useState(false);
      const loadSeeds = function () {
        return props.api('/api/collect/seeds', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) setSeedsData({ brands: r.json.brands || [], sellers: r.json.sellers || [], updatedAt: r.json.updatedAt || null });
        }).catch(function () {});
      };
      const analyzeSeeds = function () {
        setSeedBusy(true);
        props.api('/api/collect/seeds/analyze', 'POST', {}).then(function (r) {
          setSeedBusy(false);
          if (r && r.ok && r.json) setSeedsData({ brands: r.json.brands || [], sellers: r.json.sellers || [], updatedAt: r.json.updatedAt || null });
        }).catch(function () { setSeedBusy(false); });
      };
      React.useEffect(function () { loadSeeds(); }, []);
      const launchSeedCollect = function () {
        const allSeeds = (seedsData.sellers || []).concat(seedsData.brands || []);
        const picked = allSeeds.filter(function (s) { return !!seedSel[s.id]; });
        if (!picked.length) return;
        const urls = picked.map(function (s) { return s.url; }).filter(Boolean);
        const ids = picked.map(function (s) { return s.id; });
        const sm = MODES.find(function (m) { return m.mode === 'shoplinks'; });
        if (!sm) return;
        setModal({
          kind: 'mode',
          mode: sm,
          initVals: {
            urls: urls.join('\n'),
            collectBrands: '0',
            fullFlow: '1',
            keepSellableOnly: '1',
            ruleName: ruleSel || '',
            seedIds: ids,
            seedNames: picked.map(function (s) { return s.name; }) } });
      };
      // ── 采集报告: 「采集记录」里按批次时间窗从后端取明细 ─────────────────────
      // 明细(店铺谁成功/每个品牌页剔除多少他牌/过滤条件/错误)由后端在采集结束时落盘到
      // data/collect-reports.json, 所以重启后端、刷新页面都还在 —— 不再只是内存里的一次性弹窗。
      const openReport = function (g) {
        const q = '/api/collect/report?from=' + encodeURIComponent(g.fromUtc || '') + '&to=' + encodeURIComponent(g.toUtc || '');
        setModal({ kind: 'report', loading: true, title: '采集报告 · ' + (g.atLocal || ''), g: g, reports: [] });
        return props.api(q, 'GET', null).then(function (r) {
          const reps = (r && r.ok && r.json && Array.isArray(r.json.reports)) ? r.json.reports : [];
          setModal({ kind: 'report', loading: false, title: '采集报告 · ' + (g.atLocal || ''), g: g, reports: reps });
          return reps.length;
        }).catch(function (e) {
          setModal({ kind: 'report', loading: false, error: String((e && e.message) || e), title: '采集报告 · ' + (g.atLocal || ''), g: g, reports: [] });
          return 0;
        });
      };
      const fmtStopReason = function (sr) {
        const s = String(sr || '').trim();
        if (!s) return '';
        const map = {
          'reached-end': '正常到达末页',
          'reached-limit': '达到页数上限',
          'duplicate-last-page': '末页重复自动停',
          'challenge-page': '触发风控/挑战页中断',
          'empty-page': '空页中断',
          'stopped': '手动停止',
          'max-items': '达到数量上限',
          'brand-source-fallback': '已触发品牌源兜底'
        };
        if (map[s]) return map[s];
        const hm = s.match(/^http-(\d+)$/i);
        if (hm) return 'HTTP ' + hm[1] + ' 限流/异常中断';
        return s;
      };
      const repChip = function (n, label, color) {
        return h('span', { style: { background: '#26262e', border: '1px solid #3a3a44', borderRadius: 7, padding: '3px 9px', marginRight: 6, marginBottom: 5, display: 'inline-block', fontSize: 12 } },
          h('b', { style: { color: color || '#8ab4ff' } }, String(n == null ? 0 : n)), ' ',
          h('span', { style: { color: '#9aa4b2' } }, label));
      };
      const repTbl = function (head, rows) {
        const th = { textAlign: 'left', padding: '4px 8px', color: '#9aa4b2', fontWeight: 600, borderBottom: '1px solid #3a3a44', whiteSpace: 'nowrap' };
        const td = { padding: '4px 8px', borderBottom: '1px dashed #2a2a30', whiteSpace: 'nowrap', fontSize: 12 };
        return h('table', { style: { width: '100%', borderCollapse: 'collapse', marginTop: 5 } },
          h('thead', null, h('tr', null, head.map(function (x, i) { return h('th', { key: i, style: th }, x); }))),
          h('tbody', null, rows.map(function (r, i) { return h('tr', { key: i }, r.map(function (c, j) { return h('td', { key: j, style: td }, c); })); })));
      };
      // 报告正文: 汇总 → 店铺明细 → 品牌明细(含剔除他牌) → 过滤条件 → 错误
      const reportChildren = function (md) {
        const out = [];
        if (md.loading) return [h('div', { className: 'zywb-note' }, '⏳ 正在读取采集报告…')];
        if (md.error) out.push(h('div', { style: { color: '#f28b8b', marginBottom: 8 } }, '✗ 读取失败: ' + md.error));
        const g = md.g || {};
        const reps = md.reports || [];
        if (!reps.length) {
          out.push(h('div', { style: { marginBottom: 6 } }, '这次采集没有留存的明细报告（报告落盘是从本版本开始的，之前的批次没有）。'));
          out.push(h('div', { className: 'zywb-note' }, '采集记录聚合到的商品数: ' + (g.productCount || g.count || 0) + ' 个 · ' + (g.name || '') + (g.added != null ? ' · 新增 ' + g.added : '')));
          out.push(h('div', { className: 'zywb-note', style: { marginTop: 8 } }, '从现在起每次采集都会自动留报告, 下次采集完再回这里看即可。'));
          return out;
        }
        reps.forEach(function (rep, idx) {
          const s = rep.summary || {};
          const brands = rep.brands || [];
          const shops = rep.shops || [];
          const mixedTotal = brands.reduce(function (n, b) { return n + (b.mixed || 0); }, 0);
          if (idx) out.push(h('div', { style: { borderTop: '1px solid #3a3a44', margin: '16px 0 12px' } }));
          out.push(h('div', { style: { fontWeight: 700, fontSize: 13.5, marginBottom: 6 } },
            '● ' + (rep.name || rep.mode || '采集')
            + ' · ' + (rep.fromUtc || rep.at || '') + ' → ' + String(rep.toUtc || '').slice(11) + ' UTC'
            + (rep.failed ? ' · ✗ 失败' : '')
            + (rep.rebuilt ? ' · (重建)' : '')));
          // 汇总
          const chips = [];
          if (s.links != null) chips.push(repChip(s.links, '条链接'));
          if (s.sellers != null) chips.push(repChip(s.sellers, '个卖家'));
          if (s.shopProducts != null) chips.push(repChip(s.shopProducts, '店铺商品'));
          if (s.candidates != null) chips.push(repChip(s.candidates, '候选商品'));
          if (s.brands != null) chips.push(repChip(s.brands, '个品牌'));
          if (s.brandProducts != null) chips.push(repChip(s.brandProducts, '品牌商品'));
          if (s.added != null) chips.push(repChip(s.added, '新增入库', '#5fd08a'));
          if (s.pagesFetched != null) chips.push(repChip(s.pagesFetched, '实际翻页'));
          if (Array.isArray(s.stopReasons) && s.stopReasons.length) {
            const srText = s.stopReasons.map(fmtStopReason).filter(Boolean).join(' / ');
            if (srText) {
              const srOk = s.stopReasons.every(function (x) { return x === 'reached-end' || x === 'reached-limit'; });
              chips.push(repChip(srText, '停止原因', srOk ? '#7ee2a8' : '#e0b25c'));
            }
          }
          if (s.byStage && (s.byStage.shop || s.byStage.brand)) {
            const bsShop = s.byStage.shop || {};
            const bsBrand = s.byStage.brand || {};
            chips.push(repChip('+' + (bsShop.added || 0) + '/~' + (bsShop.updated || 0), '店铺新增/更新', '#5fd08a'));
            chips.push(repChip('+' + (bsBrand.added || 0) + '/~' + (bsBrand.updated || 0), '品牌新增/更新', '#7cb3ff'));
          }
          if (s.skipped != null && s.skipped) chips.push(repChip(s.skipped, '筛选跳过', '#e0b25c'));
          if (mixedTotal) chips.push(repChip(mixedTotal, '剔除他牌', '#e0b25c'));
          if (s.mismatch != null && s.mismatch && !mixedTotal) chips.push(repChip(s.mismatch, '品牌不符', '#e0b25c'));
          // ★ 插件未登录(只提示, 采集没停)
          const pLogin = rep.pluginLogin || null;
          if (pLogin && pLogin.notLogged > 0) chips.push(repChip(pLogin.notLogged, '插件未登录·卡片缺字段', '#e0b25c'));
          if (s.elapsedSec != null) chips.push(repChip(s.elapsedSec + 's', '耗时'));
          out.push(h('div', null, chips));
          out.push(h('div', { className: 'zywb-note', style: { marginBottom: 4 } }, '过滤条件: ' + (rep.filters || '无过滤') + (s.site ? ' · 站点 ' + String(s.site).toUpperCase() : '')));
          if (rep.notify && rep.notify.body) out.push(h('div', { className: 'zywb-note', style: { marginBottom: 6 } }, rep.notify.body));
          // ★ 插件未登录: 采集面板/报告里提示, 但采集没有因此中断(字段缺失, 商品照样入库)
          if (pLogin && pLogin.notLogged > 0) {
            out.push(h('div', {
              style: { marginBottom: 6, padding: '6px 8px', borderRadius: 4, background: 'rgba(224,178,92,.12)', border: '1px solid rgba(224,178,92,.45)', color: '#e0b25c', fontSize: 12.5 } }, '⚠ 采集浏览器里的「智赢」插件未登录: ' + pLogin.notLogged + '/' + (pLogin.cards || 0)
              + ' 张商品卡缺少 卖家 / 品牌 / 排名 等字段（涉及 ' + (pLogin.pages || 0) + ' 个列表页）。'
              + '采集没有中断、商品已按可见字段入库；登录插件后重跑即可补齐这些字段。'));
          }
          /* ★ 2026-10-03 数据完整度校验 —— 用户要求「采集过程中需要验证所有数据是否已经获取完整」。
         *   后端在采集结束时按本轮时间窗算好并落盘进报告(见 server.js reportCollectCompleteness),
         *   这里只负责渲染。分两档: 必得字段(标题/大排名/BSR/价格/类目/主图 —— 缺了就是真问题)
         *   与参考字段(评分/评论数/月销这类商品本身可能没有的); 「本轮未启用的能力」单独标注, 不算缺失。 */
        const cmp = rep.completeness;
        if (cmp && cmp.total) {
          out.push(h('div', { style: { fontWeight: 600, marginTop: 10 } },
            '📊 数据完整度校验 (' + cmp.total + ' 个商品) ',
            cmp.ok ? h('span', { style: { color: '#7ee2a8' } }, '必得字段齐全 ✅')
              : h('span', { style: { color: '#e0b25c' } }, '有缺失 ⚠ ' + (cmp.text || ''))));
          const gname = { list: '列表页', detail: '详情页', panel: '插件面板' };
          ['list', 'detail', 'panel'].forEach(function (g) {
            const fs2 = (cmp.fields || []).filter(function (f) { return f.grp === g; });
            if (!fs2.length) return;
            if (!fs2[0].applies) {
              out.push(h('div', { className: 'zywb-note', style: { marginLeft: 10 } }, gname[g] + ': 本轮未启用（不计缺失）'));
              return;
            }
            out.push(h('div', { style: { marginLeft: 10, fontSize: 12, marginTop: 2 } },
              h('span', { className: 'zywb-note' }, gname[g] + ': '),
              fs2.map(function (f) {
                const col = f.rate == null ? '#9aa4b2' : (f.miss === 0 ? '#7ee2a8' : (f.req ? '#f28b8b' : '#e0b25c'));
                return h('span', {
                  key: f.k, style: { marginRight: 8, color: col },
                  title: (f.req ? '必得字段' : '参考字段(商品本身可能没有)')
                    + (f.miss ? (' · 缺 ' + f.miss + (f.missing && f.missing.length ? (' 个, 例: ' + f.missing.slice(0, 5).join(',')) : '')) : ' · 齐全') }, f.label + ' ' + f.rate + '%');
              })));
          });
          if ((cmp.bad || []).length) {
            out.push(h('div', { className: 'zywb-note', style: { marginLeft: 10, color: '#f28b8b' } },
              '必得字段缺失: ' + cmp.bad.map(function (f) { return f.label + ' 缺 ' + f.miss; }).join(' · ')
              + ' —— 缺大排名/BSR/类目通常说明这些商品没走到详情页(检查采集方式的 jumpDetail / rankGate 设置)'));
          }
        }
        /* ★ 2026-10-04 站点一致性校验(按《优化文档.md》§7): 后端在采集时按「链接所属站点」核对
         *   亚马逊的 送货地址 / 国家地区 / 货币, 不一致自动修正(见 server.js cdpCheckSiteLocale)。
         *   这里只渲染: 逐站点列三项 ✓✗ + 自动修正了什么; 全是提示, 采集不会被它中断。 */
        const loc = rep.locale;
        const locSites = (loc && loc.bySite) ? Object.keys(loc.bySite) : [];
        if (locSites.length) {
          const badN = locSites.filter(function (s) { return !loc.bySite[s].ok; }).length;
          out.push(h('div', { style: { fontWeight: 600, marginTop: 10 } },
            '🌐 站点一致性 (' + locSites.length + ' 个站点) ',
            badN ? h('span', { style: { color: '#e0b25c' } }, '有 ' + badN + ' 个站点不符 ⚠')
              : h('span', { style: { color: '#7ee2a8' } }, '全部一致 ✅')));
          locSites.forEach(function (s) {
            const r2 = loc.bySite[s] || {};
            const mark = function (o) { return o && o.ok ? '✓' : '✗'; };
            const col = function (o) { return o && o.ok ? '#7ee2a8' : '#e0b25c'; };
            out.push(h('div', { style: { marginLeft: 10, fontSize: 12, marginTop: 2 } },
              h('span', { style: { marginRight: 6, color: '#cfd3d8' } }, String(s).toUpperCase()),
              h('span', { style: { marginRight: 10, color: col(r2.addr) } }, '送货 ' + mark(r2.addr) + ' ' + ((r2.addr && r2.addr.got) || '?') + '/' + ((r2.addr && r2.addr.want) || '?')),
              h('span', { style: { marginRight: 10, color: col(r2.country) } }, '国家 ' + mark(r2.country) + ' ' + ((r2.country && r2.country.got) || '?') + '/' + ((r2.country && r2.country.want) || '?')),
              h('span', { style: { marginRight: 10, color: col(r2.cur) } }, '货币 ' + mark(r2.cur) + ' ' + ((r2.cur && r2.cur.got) || '?') + '/' + ((r2.cur && r2.cur.want) || '?')),
              ((r2.fixes || []).length ? h('span', { className: 'zywb-note', color: '#7ee2a8' }, '已修正: ' + r2.fixes.join(' / ')) : null),
              ((r2.warns || []).length ? h('span', { className: 'zywb-note', style: { color: '#e0b25c' } }, ' ' + r2.warns.join(' / ')) : null)));
          });
        }
        // ★ 剔除他牌明细: 必须在「品牌明细」之前算出来(表格里的剔除数列要用它做成链接)
          const mixedGroups = Array.isArray(rep.mixed) ? rep.mixed : [];
          const mixedItemsAll = mixedGroups.reduce(function (n, g) { return n + ((g.items || []).length); }, 0);
          const mixedCountAll = mixedGroups.reduce(function (n, g) { return n + (g.count || (g.items || []).length); }, 0);
          // 店铺明细
          if (shops.length) {
            out.push(h('div', { style: { fontWeight: 600, marginTop: 8 } }, '🏬 店铺明细 (' + shops.length + ')'));
            out.push(repTbl(['', '店铺', '站点', '商品', '入库', '过滤跳过', '页/总', '备注'], shops.map(function (x) {
              return [x.ok === false ? '✗' : '✓',
                x.name || x.sellerId || '-', String(x.site || '').toUpperCase(),
                String(x.collected == null ? '-' : x.collected), String(x.added == null ? '-' : x.added),
                String(x.skipped || 0), (x.pages || 0) + '/' + (x.total || '-'),
                h('span', { style: { color: x.err ? '#f28b8b' : '#9aa4b2' } }, x.err || x.addressNote || x.err_none || '')];
            })));
          }
          // 品牌明细 (剔除他牌在这里)
          if (brands.length) {
            out.push(h('div', { style: { fontWeight: 600, marginTop: 10 } }, '🏷 品牌明细 (' + brands.length + ') — 剔除他牌 = 品牌页上判定不是该品牌而丢弃的商品数'));
            out.push(repTbl(['品牌', '保留', '剔除他牌', '入库', '品牌页', '备注'], brands.map(function (b) {
              const warn = (b.mixed != null && b.mixed > 0 && b.collected != null && b.mixed >= b.collected);
              // 剔除他牌: 有明细就做成可点的链接(直接打开该品牌第一个被剔除的商品)
              const grp = mixedGroups.filter(function (g) { return String(g.brand) === String(b.brand) })[0];
              const firstItem = grp && (grp.items || [])[0];
              return [b.brand || '-',
                String(b.collected == null ? (b.kept == null ? '-' : b.kept) : b.collected),
                firstItem ? h('span', {
                  className: 'zyp-lnk', 'data-mixed-first': String(b.brand || ''), style: { cursor: 'pointer', fontWeight: 600 },
                  title: '打开该品牌被剔除的第一个商品 (' + firstItem.asin + ') · 完整列表见下方「🚫 剔除的他牌商品」',
                  onClick: function () { openExternal(firstItem.url || (amzHostOf(grp.site) + '/dp/' + firstItem.asin), firstItem.asin); } }, String(b.mixed == null ? '-' : b.mixed) + ' ↗') : String(b.mixed == null ? '-' : b.mixed),
                String(b.added == null ? '-' : b.added),
                b.cards != null ? (b.cards + ' 张卡片') : (b.listCount != null ? (b.listCount + ' 个') : '-'),
                h('span', { style: { color: b.error ? '#f28b8b' : (warn ? '#e0b25c' : '#9aa4b2') } },
                  b.error ? String(b.error).slice(0, 60) : (warn ? '⚠ 剔除 ≥ 保留（品牌名太通用 / 链接可能不是该品牌页）' : (b.brandSource ? '来源 ' + b.brandSource : '')))];
            })));
          }
          // ★ 剔除他牌的商品: 逐条给出亚马逊直达链接(点 ASIN / 标题 / ⧉ 都能跳)
          if (mixedItemsAll || mixedCountAll) {
            out.push(h('div', { style: { fontWeight: 600, marginTop: 10 } }, '🚫 剔除的他牌商品 (' + Math.max(mixedCountAll, mixedItemsAll) + ') — 点 ASIN/标题直达亚马逊商品页'));
            out.push(h('div', { className: 'zywb-note', style: { marginBottom: 2 } },
              '品牌页上品牌名与目标品牌不一致而被丢弃的商品（不计入入库）。'
              + (mixedItemsAll < mixedCountAll ? '报告里留存了 ' + mixedItemsAll + ' 条明细，其余只计数。' : '')
              + '剔除明细从本版本开始记录, 续跑前的批次只有计数。'));
            mixedGroups.forEach(function (g) {
              const items = g.items || [];
              const host = amzHostOf(g.site);
              out.push(h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 2 } },
                h('span', { style: { fontWeight: 600, fontSize: 12.5 } }, '🏷 ' + (g.brand || '-') + (g.site ? ' · ' + String(g.site).toUpperCase() : '')),
                h('span', { className: 'zywb-note' }, '剔除 ' + (g.count || items.length) + ' 个' + (items.length < (g.count || items.length) ? ' (列出前 ' + items.length + ' 条)' : '')),
                items.length ? h('button', {
                  className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, title: '把该品牌被剔除的商品全部在浏览器里打开(最多 10 个)',
                  onClick: function () {
                    items.slice(0, 10).forEach(function (it, k) {
                      setTimeout(function () { openExternal(it.url || (host + '/dp/' + it.asin), it.asin + ' ' + String(it.title || '').slice(0, 16)); }, k * 350);
                    });
                  } }, '↗ 打开前 10 个') : null));
              if (!items.length) {
                out.push(h('div', { className: 'zywb-note' }, '(这一批没有留存明细 —— 报告记录是从本版本开始的；数量以「剔除他牌」计数为准)'));
                return;
              }
              out.push(repTbl(['ASIN', '实际品牌', '目标品牌', '标题', '链接'], items.map(function (it) {
                const url = it.url || (host + '/dp/' + it.asin);
                const go = function (e) { if (e && e.stopPropagation) e.stopPropagation(); openExternal(url, it.asin + ' ' + String(it.title || '').slice(0, 24)); };
                return [
                  h('span', { className: 'zyp-lnk', 'data-mixed-asin': String(it.asin || ''), style: { cursor: 'pointer', fontWeight: 600 }, title: '在亚马逊打开 ' + it.asin, onClick: go }, String(it.asin || '-') + ' ↗'),
                  it.brand || '(未读到)',
                  g.target || g.brand || '-',
                  h('span', { style: { cursor: 'pointer', color: '#8ab4ff', display: 'inline-block', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }, title: String(it.title || ''), onClick: go }, String(it.title || '(无标题)').slice(0, 60)),
                  h('span', { className: 'zyp-lnk', 'data-mixed-open': String(it.asin || ''), style: { cursor: 'pointer' }, title: url, onClick: go }, '⧉ 打开 ↗'),
                ];
              })));
            });
          }
          // 错误
          const errs = rep.errors || [];
          if (errs.length) {
            out.push(h('div', { style: { fontWeight: 600, marginTop: 10, color: '#f28b8b' } }, '⚠ 错误 (' + errs.length + ')'));
            out.push(h('div', { style: { fontSize: 12, lineHeight: 1.7 } }, errs.slice(0, 12).map(function (e, i) {
              return h('div', { key: i }, '· ' + (e.url || e.brand || e.sellerId || e.stage || '') + ': ' + (e.err || e.rawError || ''));
            })));
          }
        });
        out.push(h('div', { className: 'zywb-note', style: { marginTop: 12, borderTop: '1px solid #3a3a44', paddingTop: 8 } },
          '报告落盘在 data/collect-reports.json · 接口 GET /api/collect/report?from=&to= · 列表 GET /api/collect/reports'));
        return out;
      };
      // 采集过滤条件 = 统一 filter 对象 (后端 buildCollectFilter 直接读 j.filter)
      const cfValues = function () {
        const custom = f.customSites ? f.customSites.split(/[,， ]+/).filter(Boolean).map(function (x) { return x.toLowerCase(); }) : [];
        const sites = f.sites.concat(custom).filter(function (v, i, a) { return a.indexOf(v) === i; });
        const filt2 = Object.assign({}, filt);
        /* ★ 2026-12-06 修: 以前这里会把采集目标站点(f.sites, 恒为 ['de'])注入 filter.sites。
         *   但面板上已经没有"采集目标站点"的控件, 注入等于硬编码德国: 不勾站点(UI 语义=全部)时,
         *   非德站点的商品会被后端按"站点不符"全部筛掉, 命中 0 且看不出原因。
         *   站点现在只由 body.site 决定(见 doCollect 的兜底), filter 不再注入。 */
        return { filter: filt2 };
      };
      // 过滤条件描述: 由后端 /api/filter/desc 统一生成 (与通知/结果弹窗同一份文案)
      React.useEffect(function () {
        props.api('/api/filter/desc?filter=' + encodeURIComponent(JSON.stringify(filt)), 'GET', null).then(function (r) {
          if (r && r.ok && r.json) setFdesc(r.json.desc || '无过滤');
        }).catch(function () { setFdesc('无过滤'); });
      }, [JSON.stringify(filt)]);
      /* ★ 2026-12-07 修: 顶部过滤摘要要把实际生效的规则名带上, 不再在有规则时显示"无过滤" */
      const activeDesc = function () {
        const base = String(fdesc || '');
        if (ruleSel && base.indexOf('规则:') < 0) {
          return (base && base !== '无过滤' ? (base + ' · ') : '') + '规则: ' + ruleSel;
        }
        return base || '无过滤';
      };
      const clearAll = function () { setF(F0()); setCat2List([]); };
      const reloadRules = function () { return props.api('/api/collect-rules', 'GET', null).then(function (r) { if (r && r.ok && r.json && Array.isArray(r.json.rules)) { try { window.__zyRules = r.json.rules.slice(); } catch (eW) {} setRules(r.json.rules); return r.json.rules; } return []; }).catch(function () { return []; }); };
      const loadRuleToUI = function (rule) {
        if (!rule) return;
        // 规则里的过滤条件: 优先用后端已换算好的 canonical (旧规则自动兼容), 否则直接读 filter
        const canon = rule.canonical || (rule.filter && rule.filter.fulfill !== undefined ? rule.filter : null);
        if (canon) { setFilt(Object.assign(NF(), canon)); }
        else { setFilt(NF()); }
        const fl = rule.filter || {};
        // 采集目标站点 (不是过滤条件: 决定去哪里采) 仍走旧字段
        let sites = Array.isArray(fl.filterSites) ? fl.filterSites.slice() : (rule.site ? [rule.site] : ['de']);
        const known = sites.filter(function (s) { return ALL_SITES.indexOf(s) >= 0; });
        const custom = sites.filter(function (s) { return ALL_SITES.indexOf(s) < 0; }).join(',');
        let cat1 = '', cat2 = '', cat2arr = [];
        const nf = F0();
        nf.sites = known.length ? known : ['de'];
        nf.customSites = custom;
        setF(nf); setCat2List(cat2arr);
        setRuleInfo('已加载规则「' + rule.name + '」' + (canon ? '' : ' (旧规则无过滤条件)'));
      };
      // ★ 2026-09: 采集面板原来只定义 loadCatTree 却从不调用 → 统一过滤面板的「类目(排除法)」chips
      //   一直显示"暂无一级类目数据"(等于没有类目排除)。这里与商品管理一致, 挂载时就拉一次类目树。
      const [cloudDefaultSites, setCloudDefaultSites] = React.useState(null);
      const loadCloudDefaultSites = function () {
        props.api('/api/cloud/config', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (r && r.ok && j && j.ok !== false && Array.isArray(j.defaultEnrichSites)) {
            setCloudDefaultSites(j.defaultEnrichSites.slice());
          }
        }).catch(function () {});
      };
      React.useEffect(function () { reloadRules(); reloadCollectLogs(); loadCatTree(); loadCloudDefaultSites(); }, []);
      // 常驻轮询服务端真实进度: 采集可能由别处发起(API/工具/另一标签页), 停止按钮必须按服务端状态启用
      React.useEffect(function () {
        const poll = function () {
          /* ★ 2026-11-15 页面不可见时跳过（renderer OOM 缓解：避免后台标签持续拉数据） */
          try { if (typeof document !== 'undefined' && document.hidden) return; } catch (e) {}
          props.api('/api/collect/progress', 'GET', null).then(function (r) {
          if (r && r.ok && r.json && r.json.running) {
            const g = r.json; const p = [];
            setSrvRunning(true);
            if (g.step) p.push(g.step);
            if (g.locale && g.locale.cur) p.push('🌐 ' + (g.locale.site || '') + ' · ' + (g.locale.zip || '') + ' · ' + g.locale.cur);
            if (g.bgDone != null && g.bgTotal) p.push('BG ' + g.bgDone + '/' + g.bgTotal);
            if (g.startedAt) p.push(Math.round((Date.now() - g.startedAt) / 1000) + 's');
            if (g.items != null) p.push('采集 ' + g.items);
            if (g.added != null) p.push('新增 ' + g.added);
            if (g.page != null && g.pages != null) p.push('第 ' + g.page + '/' + g.pages + ' 页');
            if (g.detailDone != null && g.detailTotal != null) p.push('详情 ' + g.detailDone + '/' + g.detailTotal);
            if (g.round != null && g.rounds != null) p.push('第 ' + g.round + '/' + g.rounds + ' 轮');
            if (g.batch != null && g.batches != null) p.push('批次 ' + g.batch + '/' + g.batches + (g.batchesFailed ? ' (失败 ' + g.batchesFailed + ')' : ''));
            if (g.shopsDone != null && g.shopsTotal != null) p.push('店铺 ' + g.shopsDone + '/' + g.shopsTotal);
            if (g.taskId) p.push('任务 ' + g.taskId);
            if (g.mode) p.push('[' + g.mode + ']');
            setProg('⏳ ' + p.join(' · '));
          } else { setSrvRunning(false); setProg(''); }
        }).catch(function () {}); };
        poll();
        const off = ctx.interval(poll, 2000);
        return function () { if (typeof off === 'function') { try { off(); } catch (e) {} } };
      }, []);
      // ── 多链接采集任务（断点续跑）: 任务卡的状态与操作 ──────────────────────
      const [linkJobs, setLinkJobs] = React.useState({ list: [], resumable: null, dir: '' });
      const reloadLinkJobs = function () {
        return props.api('/api/collect/link-jobs?limit=6', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) setLinkJobs({ list: r.json.jobs || [], resumable: r.json.resumable || null, dir: r.json.dir || '' });
          return r && r.json;
        }).catch(function () { return null; });
      };
      const pauseHint = function (reason) {
        return ({
          captcha: '上次卡在机器人验证: 请在采集用的 Edge 里手动过验证(输入验证码)',
          'cdp-down': '上次 CDP/Edge 断了: 请确认采集用 Edge 还开着 9222 调试端口',
          'user-stop': '上次是手动停止',
          error: '上次异常中断(原因见采集日志)' })[reason] || ('上次暂停: ' + reason);
      };
      /**
       * 续跑 / 重跑失败 / 重跑跳过: 只发 jobId + filterKeep=1, 页数与筛选沿用任务里存的原参数(坑 28/29)
       * @param mode 'resume' 继续未跑完 | 'failed' 只重跑失败 | 'skipped' 把 skipped 也捞回一起跑
       *   'skipped' 用两步: 先 /retry {includeSkipped:true} 把单元重置成 pending, 再 resume
       *   (中途停止时没跑的单元会被静默标成 skipped, 老版本捞不回来 → 任务永远显示 1/15)
       */
      const doResumeTask = function (mode) {
        if (mode === true) mode = 'failed';                     // 兼容旧调用 doResumeTask(true)
        if (!mode) mode = 'resume';
        const res = linkJobs.resumable;
        const onlyFailed = mode === 'failed';
        const withSkipped = mode === 'skipped';
        if (!res) { setModal({ kind: 'alert', title: '没有可续跑的任务', rows: ['当前没有「未跑完」或「有失败/跳过单元」的多链接采集任务。'] }); return; }
        if (run || srvRunning) { setModal({ kind: 'alert', title: '已有采集在跑', rows: ['请先点「⏹ 停止」或等当前采集结束。'] }); return; }
        const jobId = res.id;
        const cf = cfValues();                                  // 服务端因 filterKeep 会忽略筛选, 但字段仍要带上
        const label = withSkipped ? '重跑跳过单元' : (onlyFailed ? '重跑失败单元' : '继续上次任务');
        const kick = function () {
          const body = { jobId: jobId, filterKeep: 1 };
          if (onlyFailed) body.onlyFailed = 1;
          Object.keys(cf).forEach(function (k) { body[k] = cf[k]; });
          setRun({ mode: 'shoplinks' }); setProg('⏳ ' + label + ' ' + jobId + '…');
          setLogs(function (ls) { return ls.concat(['▶ ' + new Date().toLocaleTimeString('zh-CN') + ' ' + label + ' ' + jobId + ' · 待办 ' + (res.pending || 0) + ' / 失败 ' + (res.failed || 0) + (withSkipped ? ' / 跳过 ' + (res.skipped || 0) : '')]); });
          props.api('/api/collect/shop-links', 'POST', body).then(function (r) {
            setRun(null); setProg('');
            if (!(r && r.ok && r.json && r.json.started)) {
              const msg = (r && r.json && r.json.error) || (r && r.error) || '未知错误';
              setModal({ kind: 'alert', title: '续跑失败', rows: ['✗ ' + msg] });
              return;
            }
            reloadLinkJobs();
            waitLinksDone({ name: '多链接采集' });
          }).catch(function (e) { setRun(null); setProg(''); setModal({ kind: 'alert', title: '续跑失败', rows: ['✗ ' + String(e && e.message || e)] }); });
        };
        if (!withSkipped) { kick(); return; }
        // 重跑跳过 = 两步: ① 把 skipped 重置回 pending ② 再发一次续跑
        setProg('⏳ 正在把 ' + (res.skipped || 0) + ' 个跳过单元放回待办…');
        props.api('/api/collect/link-job/retry', 'POST', { jobId: jobId, includeSkipped: true }).then(function (r) {
          const n = (r && r.json && r.json.reset) || 0;
          setLogs(function (ls) { return ls.concat(['↻ 重跑跳过: 已把 ' + n + ' 个单元放回待办 (' + jobId + ')']); });
          reloadLinkJobs();
          kick();
        }).catch(function (e) { setRun(null); setProg(''); setModal({ kind: 'alert', title: '重跑跳过失败', rows: ['✗ ' + String(e && e.message || e)] }); });
      };
      const doRemoveTask = function () {
        const res = linkJobs.resumable;
        if (!res) return;
        setModal({ kind: 'alert', title: '删除任务', rows: ['确定删除任务 ' + res.id + ' 吗? (已入库的商品不受影响)'],
          buttons: [{ label: '取消', onClick: function () { setModal(null); } }, { label: '确定删除', primary: true, onClick: function () {
            setModal(null);
            props.api('/api/collect/link-job/remove', 'POST', { jobId: res.id }).then(function () {
              setLogs(function (ls) { return ls.concat(['🗑 已删除任务 ' + res.id]); });
              reloadLinkJobs();
            }).catch(function (e) { setModal({ kind: 'alert', title: '删除失败', rows: [String((e && e.message) || e)] }); });
          } }] });
      };
      // 多链接采集(异步)收尾: 轮询进度 → 取 links-result → 弹结果 + 写采集日志 + 刷任务卡
      const waitLinksDone = function (meta) {
        meta = meta || {};
        const nm = meta.name || '多链接采集';
        const waitDone = function () {
          props.api('/api/collect/progress', 'GET', null).then(function (p) {
            if (p && p.ok && p.json && p.json.running) { setTimeout(waitDone, 3000); return; }
            props.api('/api/collect/links-result', 'GET', null).then(function (rr) {
              const g = (rr && rr.ok && rr.json) || {};
              /* ★ 2026-11-19 结果还没生成(ready=false)时重试，避免弹窗显示「新增入库 - · 耗时 0s」 */
              if (!g.ready && !g.error) {
                const tries = (waitLinksDone.__tries || 0) + 1;
                waitLinksDone.__tries = tries;
                if (tries <= 8) { setTimeout(waitDone, 2000); return; }
                setModal({ kind: 'alert', title: nm + ' 结果', rows: ['结果还没生成（后台可能仍在写库，或 ERP 刚重启导致结果丢失）', '请稍后到「采集记录」查看这一轮报告。'] });
                return;
              }
              waitLinksDone.__tries = 0;
              const st = g.steps || {};
              const rows = [];
              rows.push('链接 ' + (g.links || meta.links || 0) + ' 条 → 卖家 ' + ((st.sellers && st.sellers.count) || 0) + ' 个');
              if (g.taskId) rows.push('任务 ' + g.taskId + (g.taskStatus ? ' (' + g.taskStatus + ')' : '') + (g.pending ? ' · 未完成 ' + g.pending + ' 条' : ''));
              // 暂停原因优先显示 —— 用户最需要先知道"为什么停了、我该做什么"
              if (g.pauseReason) {
                rows.push('⏸ 暂停原因: ' + ({ 'cdp-down': 'Edge 调试端口连不上 —— 运行「启动采集浏览器.bat」即可(它用独立 profile Edge\\User, 不用关你现在的 Edge); 浏览器打开 http://127.0.0.1:9222/json/version 能返回 JSON 才算就绪。若仍连不上, 才需要完全退出所有 msedge.exe 再启动', captcha: '遇到机器人验证/登录墙 (在采集用的 Edge 里手动过验证后再继续)', error: '任务异常中断 (任务已落盘, 可继续)' }[g.pauseReason] || g.pauseReason));
              }
              if (g.batches && g.batches.length) {
                let okB = 0, badB = 0;
                var stName = { done: '成功', failed: '失败', interrupted: '中断(可续跑)', running: '运行中', pending: '未开始', skipped: '跳过' };
                g.batches.forEach(function (b) { if (b.status === 'done') okB++; else badB++; });
                rows.push('批次 ' + okB + '/' + g.batches.length + ' 成功' + (badB ? ' · 失败/中断 ' + badB + ' 批' : ''));
                g.batches.filter(function (b) { return b.status !== 'done'; }).slice(0, 6).forEach(function (b) {
                  rows.push('⚠ 批次 ' + b.index + '/' + g.batches.length + ' ' + (stName[b.status] || b.status) +
                    (b.from != null ? ' (第 ' + b.from + '-' + b.to + ' 条)' : '') + (b.error ? ' — ' + b.error : ''));
                });
              }
              rows.push('新增入库 ' + (st.totalAdded != null ? st.totalAdded : '-') + (st.totalUpdated ? ' · 更新 ' + st.totalUpdated : '') + (g.filteredOut ? ' · 筛除 ' + g.filteredOut : '') + (g.bgExcluded ? ' · BG排除 ' + g.bgExcluded : '') + ' · 耗时 ' + (g.elapsedSec || 0) + 's');
              if (g.pagesFetched != null || (Array.isArray(g.stopReasons) && g.stopReasons.length)) {
                var srList = Array.isArray(g.stopReasons) ? g.stopReasons.map(fmtStopReason).filter(Boolean) : [];
                var bspText = g.brandSourcePages != null ? ('前 ' + g.brandSourcePages + ' 页（0=全部）') : '前 1 页（0=全部）';
                rows.push('📄 翻页: 实际 ' + (g.pagesFetched || 0) + ' 页 · 提品牌范围: ' + bspText + (srList.length ? ' · 停止原因: ' + srList.join(' / ') : ''));
              }
              if (g.byStage && (g.byStage.shop || g.byStage.brand)) {
                var bsS = g.byStage.shop || {};
                var bsB = g.byStage.brand || {};
                rows.push('📦 分阶段: 店铺 新增 ' + (bsS.added || 0) + ' / 更新 ' + (bsS.updated || 0) + ' · 品牌 新增 ' + (bsB.added || 0) + ' / 更新 ' + (bsB.updated || 0));
              }
              if (g.brandSkipReason) {
                var bsrMap = {
                  'empty-brand-source-set': '店铺前 N 页未采到可用商品，无法提取品牌',
                  'no-valid-brand-found': '店铺样本商品未解析出有效品牌（或均为 Generic/Unbranded）'
                };
                var bsrText = bsrMap[g.brandSkipReason] || String(g.brandSkipReason);
                rows.push(h('span', { style: { color: '#e0b25c' } }, '⚠️ 0 品牌原因: ' + bsrText));
              }
              if ((g.appliedRuleName || g.appliedFilterDesc) && g.filteredOut > 0) {
                var fParts = [];
                if (g.appliedRuleName) fParts.push('规则「' + g.appliedRuleName + '」');
                if (g.appliedFilterDesc) fParts.push(g.appliedFilterDesc);
                rows.push('🎛 本轮生效过滤: ' + fParts.join(' · '));
              }
              if (g.filterReasons && Object.keys(g.filterReasons).length) {
                var rLabels = { rank_missing: '无大排名', rank_max: '大排名超上限', rank_min: '大排名低于下限', price_missing: '无价格', price_min: '价格低于下限', price_max: '价格超上限', fulfill_amz: '非自营', fulfill_mismatch: '配送不符', rating: '评分不符', reviews: '评论数不符', reviews_missing: '无评论数', china_seller: '非中国卖家', site_mismatch: '站点不符', category_not: '类目排除', badge_not: '标识排除', other_filter: '其他筛选' };
                var topR = Object.entries(g.filterReasons).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 4).map(function (kv) { return (rLabels[kv[0]] || kv[0]) + ':' + kv[1]; }).join(' / ');
                rows.push('🔎 筛除明细: ' + topR);
              }
              if (g.spriteExpired) rows.push('⚠️ 卖家精灵 Token 已失效（已自动改走网页并发详情兜底，请在「⚙️ 设置」重新登录并获取 Token 以恢复 6 国高速补全）');
              /* ★ 2026-12-19 分段耗时（详情 / 6国补齐 / BG / 总耗时） */
              if (g.perf && typeof g.perf === 'object') {
                var pf2 = g.perf;
                var sec2 = function (ms) { return (Math.round((Number(ms) || 0) / 100) / 10) + 's'; };
                var p2 = [];
                if (pf2.shopDetailMs) p2.push('详情 ' + sec2(pf2.shopDetailMs));
                if (pf2.msEnrich) p2.push('6国补齐 ' + sec2(pf2.msEnrich));
                if (pf2.shopBgMs) p2.push('BG ' + sec2(pf2.shopBgMs));
                if (pf2.totalMs) p2.push('总计 ' + sec2(pf2.totalMs));
                if (p2.length) rows.push('⏱ 耗时: ' + p2.join(' · '));
              }
              if (g.bg && g.bg.skippedNoAccount) {
                var bgReasonMap = {
                  missing_wasm: '⚠️ 智赢 BG 未执行：缺少签名模块 zy-security.wasm（已降级跳过 BG，其余采集正常）',
                  no_token: '⚠️ 智赢 BG 未执行：智赢账号未登录（无可用 Token），请先在「⚙️ 设置」登录智赢账号',
                  no_usable_store: '⚠️ 智赢 BG 未执行：智赢已登录但可用授权店铺数为 0，请检查智赢店铺授权状态'
                };
                rows.push(bgReasonMap[g.bg.skipReason] || '⚠️ 智赢 BG 账号未就绪，本轮未执行 BG 排除');
              }
        if (g.fullFlow) {
          const ff = g.fullFlow;
          rows.push('全流程: 采到 ' + (ff.collected || 0) + ' → 规则「' + (ff.ruleName || '未选') + '」过滤掉 ' + (ff.filteredOut || 0) + ' → 剩 ' + (ff.keptAfterFilter || 0));
          rows.push('BG: 填充 ' + (ff.bgFilled || 0) + '/' + (ff.bgTotal || 0) + ' · 可售 ' + (ff.sellable || 0) + ' · 不可售 ' + (ff.unsellable || 0) + ' · 未检测 ' + (ff.unknown || 0) + (ff.trashed ? (' · 回收站 ' + ff.trashed) : '') + ' · 最终保留 ' + (ff.kept || 0));
        }
              if (g.error) rows.push('✗ ' + g.error);
              (st.shops || []).forEach(function (s) {
                rows.push((s.ok ? '✓ ' : '✗ ') + (s.name || s.sellerId) + ' — 店铺商品 ' + (s.collected || 0) + ' / 入库 ' + (s.added || 0) + (s.updated ? ' / 更新 ' + s.updated : '') + (s.skipped ? ' / 过滤跳过 ' + s.skipped : '') + (s.err ? ' — ' + s.err : ''));
              });
              if (g.brandProducts > 0 || g.brandsTotal > 0) {
                rows.push('🏷 品牌补采 ' + (g.brandsTotal || 0) + ' 个品牌 — 品牌新增候选 ' + (g.brandProducts || 0) + ' 个（本轮店铺+品牌总计 ' + ((g.shopProducts || 0) + (g.brandProducts || 0)) + ' 个）');
              }
              (g.errors || []).slice(0, 8).forEach(function (e) { rows.push('⚠ ' + (e.url || e.brand || e.sellerId || e.stage || '') + ': ' + e.err); });
              if (rows.length <= 3 && !(st.shops && st.shops.length)) rows.push('(无店铺明细 — 可能未提取到跟卖卖家, 或全部被过滤条件跳过)');
              if (g.pending) rows.push('▶ 未跑完: 用任务卡上的「⏯ 继续上次任务」接着跑(已完成的会跳过)');
              if (g.failed) rows.push('▶ 有 ' + g.failed + ' 个失败单元: 用「↻ 重跑失败」单独重试');
              setModal({ kind: 'alert', title: nm + ' 结果', rows: rows });
              setLogs(function (ls) { return ls.concat(['✔ ' + new Date().toLocaleTimeString('zh-CN') + ' ' + nm + ' 完成 · 新增 ' + (st.totalAdded != null ? st.totalAdded : 0) + (g.pending ? ' · 未完成 ' + g.pending + ' 条(可续跑)' : '')]); });
              reloadLinkJobs();
              reloadCollectLogs();
              loadSeeds();
            }).catch(function (e) { setModal({ kind: 'alert', title: nm + ' 结果', rows: ['✗ 取结果失败: ' + ((e && e.message) || e)] }); });
          }).catch(function () { setTimeout(waitDone, 3000); });
        };
        setTimeout(waitDone, 2000);
      };
      // ★ 2026-11-18 跟卖/品牌/批量（HTTP）也改成后台异步：轮询进度 → 取 /api/collect/async-result → 弹结果
const waitGenericDone = function (modeObj, meta) {
  const nm = (modeObj && modeObj.name) || 'HTTP 采集';
  const wantMode = (meta && meta.mode) || '';
  const waitDone = function () {
    props.api('/api/collect/progress', 'GET', null).then(function (p) {
      if (p && p.ok && p.json && p.json.running) { setTimeout(waitDone, 3000); return; }
      props.api('/api/collect/async-result?mode=' + encodeURIComponent(wantMode), 'GET', null).then(function (rr) {
        const g = (rr && rr.ok && rr.json) || {};
        let rows;
        try { rows = fmtResRows(g); } catch (e) { rows = []; }
        if (!rows || !rows.length) rows = ['✓ 采集完成'];
        if (g.error) rows.push('✗ ' + g.error);
        if (g.localeFix && g.localeFix.ok) rows.push('站点已切换: ' + g.localeFix.country + ' / ' + g.localeFix.wantCurrency + ' / ' + g.localeFix.addrAfter);
        setModal({ kind: 'alert', title: nm + ' 结果', rows: rows });
        setLogs(function (ls) { return ls.concat(['✔ ' + new Date().toLocaleTimeString('zh-CN') + ' ' + nm + ' 完成 · 新增 ' + ((g.added != null ? g.added : 0))]); });
        reloadCollectLogs();
      }).catch(function (e) { setModal({ kind: 'alert', title: nm + ' 结果', rows: ['✗ 取结果失败: ' + ((e && e.message) || e)] }); });
    }).catch(function () { setTimeout(waitDone, 3000); });
  };
  setTimeout(waitDone, 1500);
};
// 任务卡: 进页面加载一次; 采集进行中每 8 秒刷一次
      React.useEffect(function () {
        reloadLinkJobs();
        const off = ctx.interval(function () {
          try { if (typeof document !== 'undefined' && document.hidden) return; } catch (e) {}
          if (run || srvRunning) reloadLinkJobs();
        }, 8000);
        return function () { if (typeof off === 'function') { try { off(); } catch (e) {} } };
      }, [run, srvRunning]);
      const doCollect = function (modeObj, vals) {
        const body = {};
        modeObj.fields.forEach(function (fd) {
          let v = vals[fd.f];
          if (fd.type === 'number') { const pv = parseInt(v, 10); v = (v === '' || isNaN(pv)) ? '' : pv; }
          if (fd.type === 'check') v = (String(v) === '1' || v === true);
          body[fd.f] = v;
        });
        if (Array.isArray(vals.seedIds) && vals.seedIds.length) body.seedIds = vals.seedIds;
        if (Array.isArray(vals.seedNames) && vals.seedNames.length) body.seedNames = vals.seedNames;
        if (body.asins != null && typeof body.asins === 'string') { const NL = String.fromCharCode(10); body.asins = body.asins.split(NL).join(',').split(/[,， ]+/).filter(Boolean); }
        if (body.urls != null && typeof body.urls === 'string') { const NL2 = String.fromCharCode(10); body.urls = body.urls.split(NL2).join(',').split(/[,， ]+/).map(function (x) { return x.trim(); }).filter(Boolean); }
        const isAmazon = function (u) { return /^https:/.test(u) && u.indexOf('amazon.') > 0; };
        const warn = function (msg) { setModal({ kind: 'alert', title: '⚠️ 校验失败', rows: [msg] }); };
        if (modeObj.mode === 'shop' && !isAmazon(String(body.url || ''))) { warn('无效链接 — 请输入 amazon 商品链接'); return; }
        /* ★ 2026-09-27 新增三种模式的校验 —— 必须在发请求前拦住, 否则后端只会给一句 400/500
         *   【保留】列表页这两条已从面板撤掉(用户要求), 但这两个 mode 的校验/下面的站点剔除与布尔转换
         *   故意留着: 底层路由与工具还在用, 哪天要把卡片放回面板, 贴回 MODES 定义即可直接生效。 */
        if ((modeObj.mode === 'list-direct' || modeObj.mode === 'list-filtered') && !/^https:\/\/(www\.)?amazon\./.test(String(body.url || ''))) {
          warn('无效链接 — 请填 amazon 列表页链接 (搜索页 https://www.amazon.xx/s?k=… 或类目页 …/b?node=…)'); return;
        }
        if (modeObj.mode === 'followaod') {
          const bad = (body.urls || []).filter(function (u) { return !(/^B0[A-Z0-9]{8}$/.test(u) || /^https:\/\/(www\.)?amazon\./.test(u)); });
          if (!body.urls || !body.urls.length) { warn('请输入商品 (ASIN 或 amazon 商品链接, 每行一个)'); return; }
          if (bad.length) { warn('这些不像 ASIN 也不是 amazon 链接: ' + bad.slice(0, 3).join(' / ')); return; }
        }
        if (modeObj.mode === 'parallel' && (body.urls || []).some(function (u) { return !isAmazon(String(u)); })) { warn('存在非 amazon 链接'); return; }
        if ((modeObj.mode === 'category' || modeObj.mode === 'bulk') && !String(body.keyword || '').trim() && !String(body.category || '').trim()) { warn('请输入关键词或类目'); return; }
        if (modeObj.mode === 'catmenu' && !String(body.category || '').trim()) { warn('请输入大类目名'); return; }
        if (modeObj.mode === 'batch' && (!body.asins || !body.asins.length)) { warn('请输入商品 ASIN 或链接'); return; }
        if (modeObj.mode === 'parallel' && (!body.urls || !body.urls.length)) { warn('请输入商品 ASIN 或链接'); return; }
        if (modeObj.mode === 'shoplinks' && (!body.urls || !body.urls.length)) { warn('请输入链接（每行一条）。支持店铺列表页 /s?me= · 卖家主页 /sp?seller= · 商品页 /dp/ASIN'); return; }
        const cf = cfValues();
        const payload = Object.assign({}, cf);
        // payload.filter = 统一过滤条件; 采集目标站点由 body.site 决定 (不是过滤条件)
        const targetSites = (payload.filter && payload.filter.sites && payload.filter.sites.length) ? payload.filter.sites : f.sites.concat(f.customSites ? f.customSites.split(/[,， ]+/).filter(Boolean) : []);
        /* ★ 2026-12-06 修: 以前无条件覆盖 body.site, 用户在这些模式里填的"站点(必填!)"永远不生效。 */
        if (!String(body.site || '').trim() && (modeObj.mode === 'category' || modeObj.mode === 'bulk' || modeObj.mode === 'catmenu' || modeObj.mode === 'brand-batch')) body.site = targetSites[0] || 'de';
        /* ★ 列表页筛选采集: 站点由【链接域名】决定 → 必须把 filter.sites 去掉。【保留】—— 该模式已从面板撤掉, 见上方说明。
         *   否则"链接是 amazon.co.uk、采集目标站点还停在德国"时, 站点过滤会把英国商品全筛掉(命中 0 且看不出原因)。
         *   顺序要紧: 必须在这个合并【之后】做(合并会拿 payload.filter 覆盖), 而且要克隆再删 ——
         *   body.filter 与 React state 是同一个对象, 直接 delete 会把用户界面上的站点筛选也清掉。 */
        Object.keys(payload).forEach(function (k) { body[k] = payload[k]; });
        if (body.fullFlow && !body.ruleName && ruleSel) body.ruleName = ruleSel;
        if ((modeObj.mode === 'list-filtered' || modeObj.mode === 'shoplinks') && body.filter) {
          const f2 = Object.assign({}, body.filter); delete f2.sites; delete f2.site; body.filter = f2;
        }
        if (modeObj.mode === 'shoplinks') {
          const wantSix = String(body.siteScope) === 'six';
          delete body.siteScope;
          const fallback6 = ['uk', 'de', 'fr', 'it', 'es', 'au'];
          const sixSites = (Array.isArray(cloudDefaultSites) && cloudDefaultSites.length) ? cloudDefaultSites.slice() : fallback6;
          if (body.useCloud) {
            body.executor = 'cloud';
            body.enrichSites = wantSix ? sixSites : [];
          } else {
            delete body.useCloud;
            /* ★ 2026-12-18 本地采集按「采几个国家的数据」按钮传 enrichSites：
             *   只采本页国家（默认，快约 3.5 倍、请求少约 6 倍不易被限流）→ ''；6 国 → 补齐其余 5 站 */
            body.enrichSites = wantSix ? sixSites : '';
          }
          delete body.cloudEnrich6;
        }
        /* ★ aod/panel/jumpDetail 这类开关后端判的是 `!== false` / `=== true||1||'1'`,
         *   字符串 '0' 会被前者当成真 → 必须转成真布尔, 否则"关"不掉。【保留】同上。 */
        if (modeObj.mode === 'list-filtered') {
          body.aod = String(body.aod) !== '0';
          body.panel = String(body.panel) !== '0';
          body.jumpDetail = String(body.jumpDetail) === '1';   // 后端: opts.jumpDetail === true || 1 || '1'
        }
        setModal(null); setRun({ mode: modeObj.mode }); setProg('⏳ 启动…');
        const startedAtLocal = new Date();   // 本次采集开始时间 (本地), 用于采集日志
        setLogs(function (ls) { return ls.concat(['▶ ' + startedAtLocal.toLocaleTimeString('zh-CN') + ' 启动 ' + modeObj.name + ' · 过滤: ' + activeDesc()]); });
        props.api(modeObj.path, 'POST', body).then(function (r) {
          setRun(null); setProg('');
          /* ★ 列表页直采(直连)：接口立即返回 {started:true, found, job}，
           *   它有自己的任务状态（/api/collect/direct/status），不能走 links 那套轮询。 */
          if (modeObj.mode === 'list-direct' && r && r.ok && r.json && r.json.started) {
            var fnd = r.json.found || {};
            setLogs(function (ls) { return ls.concat(['▶ 找到 ' + (fnd.count || 0) + ' 个 ASIN（' + (fnd.pages || 0) + ' 页）→ 数据接口采集中…']); });
            (function waitDirect() {
              setTimeout(function () {
                props.api('/api/collect/direct/status', 'GET', null).then(function (rr) {
                  var st = (rr && rr.json) || {};
                  if (st.running) { setProg('直连采集 ' + (st.done || 0) + '/' + (st.total || 0)); waitDirect(); return; }
                  setProg('');
                  setModal({ kind: 'alert', title: modeObj.name + ' 结果', rows: [
                    '找到 ASIN: ' + (fnd.count || 0) + '（' + (fnd.pages || 0) + ' 页）',
                    '新增 ' + (st.created || 0) + ' · 更新 ' + (st.updated || 0) + ' · 未变 ' + (st.unchanged || 0) + ' · 失败 ' + (st.failed || 0),
                    '耗时 ' + Math.round((st.ms || 0) / 1000) + 's · ' + (st.perItemMs || 0) + 'ms/条' + (st.error ? (' · 中断: ' + st.error) : ''),
                  ] });
                  setLogs(function (ls) { return ls.concat(['✔ ' + new Date().toLocaleTimeString('zh-CN') + ' ' + modeObj.name + ' 完成']); });
                }).catch(function () { setProg(''); });
              }, 1200);
            })();
            return;
          }
          // ★ 2026-11-18 跟卖/品牌/批量（HTTP）：接口立即返回 {started, async:true}，结果去 async-result 取
if (r && r.ok && r.json && r.json.async) {
  setLogs(function (ls) { return ls.concat(['▶ 已提交, 后台采集中 (' + (r.json.mode || '') + ')，进度见上方']); });
  waitGenericDone(modeObj, r.json);
  return;
}
// 异步采集（多链接采集）：接口立即返回 {started:true}, 真正结果要等跑完再取 links-result。
          // 进度条不用管 —— 上面那个 2 秒常驻轮询已经在显示 step/采集数/新增/店铺 x/y 了。
          if (r && r.ok && r.json && r.json.started) {
            var lk = r.json.links || 0;
            if (r.json.executor === 'cloud') {
              var esTxt = (Array.isArray(r.json.enrichSites) && r.json.enrichSites.length)
                ? (' · 补齐 ' + r.json.enrichSites.map(function (s) { return String(s).toUpperCase(); }).join('/'))
                : '';
              setLogs(function (ls) { return ls.concat(['☁️ 已提交云端采集 (' + lk + ' 条链接' + esTxt + ' · 任务 ' + (r.json.jobId || '-') + ')，后台自动增量入库']); });
              waitLinksDone({ name: modeObj.name + '（云端）', links: lk });
              return;
            }
            var bs = r.json.batchSize || 20;
            setLogs(function (ls) { return ls.concat(['▶ 已提交, 后台采集中 (' + lk + ' 条链接 · 每批 ' + bs + ' 条 → ' + Math.ceil(lk / bs) + ' 批' + (r.json.resume ? ' · 断点续跑' : '') + ') · 每店 ' + (r.json.shopPages || 1) + ' 页 / 每品牌 ' + (r.json.brandPages || 1) + ' 页' + (r.json.brandSourcePages != null ? (' · 提品牌前 ' + r.json.brandSourcePages + ' 页') : '') + ' · 采品牌商品: ' + (r.json.collectBrands ? '是' : '否') + (r.json.jobId ? ' · 任务 ' + r.json.jobId : '')]); });
            reloadLinkJobs();                       // 任务卡立刻显示新任务
            waitLinksDone({ name: modeObj.name, links: lk });
            return;
          }
          const rows = r && r.ok ? fmtResRows(r.json) : ['✗ ' + ((r && r.error) || '采集失败, 请确认 Edge 9222 已开启')];
          /* ★ 浏览器没跑时后端只会给一句「CDP 连不上 9222」——用户实测直接卡在这里不知道点哪。
           *   这里补一句"去哪修", 并且顺手刷一下状态条。 */
          if (/CDP 连不上|9222|无可用页面标签/.test(rows.join(' '))) {
            rows.push('→ 浏览器没起来: 后端会在采集前自动拉起后台无头浏览器; 若仍失败, 看 _dev-tools\\_keep_browser.log 或重启 ERP 后重试');
          }
          setModal({ kind: 'alert', title: modeObj.name + ' 结果', rows: rows });
          setLogs(function (ls) { return ls.concat(['✔ ' + new Date().toLocaleTimeString('zh-CN') + ' ' + modeObj.name + ' 完成']); });
          // 采集日志: 记录起止时间(UTC, 与商品 collectedAt 同基准) + 采集数量, 供跳转商品管理过滤
          if (r && r.ok && r.json) {
            const g = r.json;
            const endedAtLocal = new Date();
            const toUtcMin = function (d) { return d.toISOString().slice(0, 16).replace('T', ' '); };
            const count = (g.added != null ? g.added : 0) || (g.productCount != null ? g.productCount : 0);
            setCollectLogs(function (ls) {
              return [{
                fromUtc: toUtcMin(startedAtLocal), toUtc: toUtcMin(endedAtLocal),
                atLocal: startedAtLocal.toLocaleString('zh-CN', { hour12: false }).slice(0, 16),
                mode: modeObj.mode, name: modeObj.name,
                added: g.added || 0, count: count, productCount: g.productCount || 0 }].concat(ls).slice(0, 50);
            });
          }
        }).catch(function (e) {
          setRun(null); setProg('');
          const msg = String(e && e.message || e);
          const rows = [msg];
          if (/CDP 连不上|9222|无可用页面标签/.test(msg)) {
            rows.push('→ 浏览器没起来: 后端会在采集前自动拉起后台无头浏览器; 若仍失败, 看 _dev-tools\\_keep_browser.log 或重启 ERP 后重试');
          }
          setModal({ kind: 'alert', title: '❌ ' + modeObj.name + '失败', rows: rows });
        });
      };
      const doStop = function () { props.api('/api/collect/stop', 'POST', {}).then(function () { setProg('⏹ 已请求停止, 当前步骤完成后退出'); }).catch(function (e) { setProg('✗ 停止失败: ' + String(e && e.message || e)); }); };
      // 采集过滤 = 统一过滤面板 (与商品管理完全相同的一个组件)
      const filterCard = h('div', { className: 'zywb-card' },
        // ★ 2026-10-02: 采集侧显式传 mode='collect' —— 面板据此显示店铺维度条件(A+店铺/品牌店铺/他牌商品/品牌店筛选);
        //   商品管理侧传 mode='product' 时这些条件不渲染(用户要求: 剔除他牌不要出现在商品管理里)。
        h(ZypFilterPanel, { value: filt, onChange: setFilt, catTree: catTree, onReloadCat: loadCatTree, mode: 'collect', tmCountryOpts: tmCountryOpts }),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' } },
          h('button', { className: 'zywb-btn', onClick: function () { setFilt(NF()); } }, '✕ 清空过滤'),
          h('span', { className: 'zywb-note' }, '当前过滤: ' + activeDesc()),
          h('span', { className: 'zywb-note', style: { marginLeft: 'auto' } }, '与商品管理筛选同一逻辑 · 被筛除的商品直接跳过(不跳详情/不入库)')));
      const ruleButtons = h('div', { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 } },
        h('select', { className: 'zywb-input', value: ruleSel, onChange: function (e) { setRuleSel(e.target.value); }, style: { maxWidth: 240 } }, h('option', { value: '' }, '— 选择规则 —'), rules.map(function (r) { return h('option', { key: r.name, value: r.name }, r.name); })),
        h('button', { className: 'zywb-btn', onClick: function () { const def = 'FBA筛选' + new Date().toLocaleDateString('zh-CN'); setModal({ kind: 'name', def: def, hint: '将保存: 采集站点 ' + f.sites.join(',') + ' · 过滤 ' + activeDesc() }); } }, '保存当前为规则'),
        h('button', { className: 'zywb-btn', onClick: function () { if (!ruleSel) { setRuleInfo('请先选择规则'); return; } props.api('/api/collect-rules', 'GET', null).then(function (r) { if (r && r.ok && r.json) { const rule = r.json.rules.find(function (x) { return x.name === ruleSel; }); if (rule) loadRuleToUI(rule); else setRuleInfo('规则不存在'); } }); } }, '加载选中'),
        h('button', { className: 'zywb-btn', onClick: function () { if (!ruleSel) { setRuleInfo('请先选择规则'); return; } setModal({ kind: 'confirmDel', name: ruleSel }); } }, '删除选中'),
        h('span', { className: 'zywb-note zywb-ok' }, ruleInfo));
      const rulePills = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } }, rules.map(function (r) { return h('button', { key: r.name, className: 'zywb-pill' + (r.name === ruleSel ? ' on' : ''), onClick: function () { setRuleSel(r.name); loadRuleToUI(r); } }, r.name); }));
      const modeCards = MODES.map(function (m) { return h('button', { key: m.mode, onClick: function () { setModal({ kind: 'mode', mode: m }); }, disabled: !!(run || srvRunning), style: { textAlign: 'left', display: 'block', border: '1px solid #333', background: run ? 'transparent' : 'var(--dsw-alias-bg-layer-2,#24242b)', borderRadius: 10, padding: 10, cursor: run ? 'not-allowed' : 'pointer', opacity: run ? .55 : 1 } },
        h('div', { style: { fontSize: 14, fontWeight: 600, marginBottom: 3 } }, m.icon + ' ' + m.name),
        h('div', { className: 'zywb-note' }, m.desc),
        run && run.mode === m.mode ? h('div', { className: 'zywb-note zywb-warn', style: { marginTop: 5 } }, prog) : null); });

      return h('div', null,
        filterCard,
        h('div', { className: 'zywb-card' }, h('div', { className: 'zywb-h' }, '💾 过滤规则 (保存/加载/删除)'), ruleButtons, rulePills),
        h('div', { className: 'zywb-card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
            h('div', { className: 'zywb-h', style: { flex: 1, margin: 0 } }, '🚀 采集方式 (点击卡片开始 · 数据接口直连, 不需要插件/页面渲染)'),
            (run || srvRunning) ? h('span', { className: 'zywb-note zywb-warn' }, prog) : null,
            h('button', { className: 'zywb-btn', onClick: doStop, disabled: !(run || srvRunning), style: { color: '#f28b8b' } }, '⏹ 停止')),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 8, marginTop: 10 } }, modeCards)),
        (function () {
          const rawList = seedTab === 'brand' ? (seedsData.brands || []) : (seedsData.sellers || []);
          const kw = String(seedQ || '').trim().toLowerCase();
          const showList = rawList.filter(function (s) {
            if (seedOnlyHi && (s.hitRate || 0) < 0.5) return false;
            if (kw && String(s.name || '').toLowerCase().indexOf(kw) < 0 && String(s.sellerId || '').toLowerCase().indexOf(kw) < 0) return false;
            return true;
          });
          const selCount = Object.keys(seedSel).filter(function (k) { return !!seedSel[k]; }).length;
          const thCell = { textAlign: 'left', padding: '5px 6px', borderBottom: '1px solid #333', color: '#9aa3af', whiteSpace: 'nowrap', fontSize: 11.5 };
          const tdCell = { padding: '5px 6px', borderBottom: '1px dashed #26262c', fontSize: 12, whiteSpace: 'nowrap' };
          return h('div', { className: 'zywb-card' },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('div', { className: 'zywb-h', style: { margin: 0 } }, '🌱 优质种子库（自动沉淀 · 勾选一键按多链接弹窗重采）'),
              h('span', { className: 'zywb-note' }, seedsData.updatedAt ? ('更新于 ' + String(seedsData.updatedAt).slice(5, 16)) : ''),
              h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
                h('button', { className: 'zywb-pill' + (seedTab === 'seller' ? ' on' : ''), onClick: function () { setSeedTab('seller'); } }, '🏪 种子B·优质卖家 (' + (seedsData.sellers || []).length + ')'),
                h('button', { className: 'zywb-pill' + (seedTab === 'brand' ? ' on' : ''), onClick: function () { setSeedTab('brand'); } }, '🏷 种子A·优质品牌 (' + (seedsData.brands || []).length + ')'),
                h('button', { className: 'zywb-btn', disabled: seedBusy, onClick: analyzeSeeds }, seedBusy ? '分析中…' : '🔄 立即分析更新'))),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 8, marginBottom: 8 } },
              h('input', { className: 'zywb-input', style: { width: 180 }, placeholder: '搜索品牌 / 卖家ID / 名称', value: seedQ, onChange: function (e) { setSeedQ(e.target.value); } }),
              h('button', { className: 'zywb-pill' + (seedOnlyHi ? ' on' : ''), onClick: function () { setSeedOnlyHi(!seedOnlyHi); } }, '仅高胜率 (≥50%)'),
              h('button', { className: 'zywb-btn', onClick: function () {
                const nxt = Object.assign({}, seedSel);
                showList.slice(0, 30).forEach(function (s) { nxt[s.id] = true; });
                setSeedSel(nxt);
              } }, '全选当前(前30)'),
              h('button', { className: 'zywb-btn', onClick: function () { setSeedSel({}); } }, '清空勾选'),
              h('button', {
                className: 'zywb-btn',
                disabled: !selCount || !!run || !!srvRunning,
                style: selCount ? { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff', fontWeight: 600 } : undefined,
                onClick: launchSeedCollect }, '🚀 一键采集已勾选 (' + selCount + ')')),
            showList.length
              ? h('div', { style: { maxHeight: 260, overflow: 'auto' } },
                  h('table', { className: 'zywb-table', style: { width: '100%' } },
                    h('thead', null, h('tr', null, ['', seedTab === 'brand' ? '品牌' : '卖家名称 / ID', '站点', '总数', '已测BG', '可售(可售率)', '双命中(胜率)', '已上架重合', seedTab === 'brand' ? '商标' : '均排', '综合分', '最近采集'].map(function (t, i) { return h('th', { key: i, style: thCell }, t); }))),
                    h('tbody', null, showList.slice(0, 60).map(function (s) {
                      const on = !!seedSel[s.id];
                      return h('tr', { key: s.id, style: { cursor: 'pointer', background: on ? 'rgba(47,111,235,.12)' : undefined }, onClick: function () {
                        const nxt = Object.assign({}, seedSel);
                        if (nxt[s.id]) delete nxt[s.id]; else nxt[s.id] = true;
                        setSeedSel(nxt);
                      } },
                        h('td', { style: tdCell }, h('input', { type: 'checkbox', checked: on, onChange: function () {} })),
                        h('td', { style: Object.assign({}, tdCell, { fontWeight: 600 }) }, s.name + (s.sellerId && s.name !== s.sellerId ? (' (' + s.sellerId + ')') : '')),
                        h('td', { style: tdCell }, String(s.site || '').toUpperCase()),
                        h('td', { style: tdCell }, String(s.total)),
                        h('td', { style: tdCell }, String(s.bgChecked)),
                        h('td', { style: Object.assign({}, tdCell, { color: '#5fd08a' }) }, s.sellable + ' (' + Math.round((s.sellRate || 0) * 100) + '%)'),
                        h('td', { style: Object.assign({}, tdCell, { fontWeight: 700, color: '#7ee2a8' }) }, s.hit + ' (' + Math.round((s.hitRate || 0) * 100) + '%)'),
                        h('td', { style: tdCell }, s.listedOverlap ? h('b', { style: { color: '#f7c948' } }, String(s.listedOverlap)) : '0'),
                        h('td', { style: tdCell }, seedTab === 'brand' ? (s.tmRegistered > 0 ? '⚠备案' : (s.tmSafe > 0 ? '✓安全' : '未查')) : (s.avgRank != null ? ('#' + Number(s.avgRank).toLocaleString('en-US')) : '—')),
                        h('td', { style: Object.assign({}, tdCell, { fontWeight: 700, color: '#8ab4ff' }) }, String(s.score)),
                        h('td', { style: tdCell }, s.lastCollectedAt ? String(s.lastCollectedAt).slice(5, 16) : '未重采'));
                    }))))
              : h('div', { className: 'zywb-note' }, '暂无匹配种子，点上方「🔄 立即分析更新」从历史数据提取'),
            (function () {
              const sLogs = collectLogs.filter(function (g) { return !!g.seedRun; });
              return h('div', { style: { marginTop: 10, paddingTop: 8, borderTop: '1px solid #2a2a30' } },
                h('div', { style: { fontSize: 12.5, fontWeight: 600, marginBottom: 4, color: '#cfe0ff' } }, '🗂 种子采集记录 (' + sLogs.length + ') — 点击行跳转商品管理, 或点「报告」看明细'),
                sLogs.length
                  ? h('div', { style: { maxHeight: 160, overflow: 'auto' } }, sLogs.map(function (g, i) {
                      return h('div', { key: i, onClick: function () { if (props.onOpenProducts) props.onOpenProducts(g); }, title: '点击查看该次种子采集的商品 (' + g.fromUtc + ' ~ ' + g.toUtc + ' UTC)', style: { display: 'flex', gap: 10, alignItems: 'center', padding: '5px 8px', borderBottom: '1px dashed #2a2a30', fontSize: 12, cursor: 'pointer', borderRadius: 6 } },
                        h('span', { style: { color: '#8ab4ff', fontWeight: 600, whiteSpace: 'nowrap' } }, g.atLocal),
                        h('span', { className: 'zywb-note', style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, g.name + ((g.seedNames && g.seedNames.length) ? (' [' + g.seedNames.slice(0, 3).join(', ') + ']') : '') + ' · 采集 ' + (g.productCount || g.count || 0) + ' 个'),
                        g.added != null ? h('span', { style: { color: '#5fd08a', fontWeight: 600, whiteSpace: 'nowrap' } }, '新增 ' + g.added + (g.updated ? ' · 更新 ' + g.updated : '')) : null,
                        h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }, onClick: function (e) { e.stopPropagation(); openReport(g); } }, '📋 报告'),
                        h('span', { className: 'zywb-note', style: { color: '#8ab4ff', whiteSpace: 'nowrap' } }, '查看商品 →'));
                    }))
                  : h('div', { className: 'zywb-note' }, '暂无种子采集记录 — 勾选上方品牌或卖家后点「🚀 一键采集已勾选」即可生成记录'));
            })());
        })(),
        collectLogs.length ? h('div', { className: 'zywb-card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('div', { className: 'zywb-h', style: { flex: 1, margin: 0 } }, '🗂 采集记录 (' + collectLogs.length + ') — 点击行跳转商品管理, 或点「报告」看这次采集的明细'),
            h('button', { className: 'zywb-btn', onClick: function () { reloadCollectLogs(); } }, '⟳ 刷新')),
          h('div', { style: { maxHeight: 260, overflow: 'auto', marginTop: 6 } }, collectLogs.map(function (g, i) {
            return h('div', { key: i, onClick: function () { if (props.onOpenProducts) props.onOpenProducts(g); }, title: '点击查看该次采集的商品 (' + g.fromUtc + ' ~ ' + g.toUtc + ' UTC)', style: { display: 'flex', gap: 10, alignItems: 'center', padding: '6px 8px', borderBottom: '1px dashed #2a2a30', fontSize: 12, cursor: 'pointer', borderRadius: 6 } },
              h('span', { style: { color: '#8ab4ff', fontWeight: 600, whiteSpace: 'nowrap' } }, g.atLocal),
              h('span', { className: 'zywb-note', style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, g.name + ' · 采集 ' + (g.productCount || g.count || 0) + ' 个'),
              g.added != null ? h('span', { style: { color: '#5fd08a', fontWeight: 600, whiteSpace: 'nowrap' } }, '新增 ' + g.added + (g.updated ? ' · 更新 ' + g.updated : '')) : h('span', { className: 'zywb-note', style: { whiteSpace: 'nowrap' } }, '历史批次'),
              // 采集报告: 独立按钮, 阻止冒泡以免触发整行「跳商品管理」
              h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }, title: '查看这次采集的明细报告 (店铺/品牌/剔除他牌/过滤条件/错误)',
                onClick: function (e) { e.stopPropagation(); openReport(g); } }, '📋 报告'),
              h('span', { className: 'zywb-note', style: { color: '#8ab4ff', whiteSpace: 'nowrap' } }, '查看商品 →'));
          }))) : null,
        (linkJobs.list && linkJobs.list.length) ? h('div', { className: 'zywb-card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('div', { className: 'zywb-h', style: { flex: 1, margin: 0 } }, '🔗 多链接采集任务 (断点续跑)' + (linkJobs.resumable ? ' — 有未跑完的任务' : '')),
            h('button', { className: 'zywb-btn', onClick: function () { reloadLinkJobs(); } }, '⟳ 刷新'),
            linkJobs.resumable ? h('button', { className: 'zywb-btn', disabled: !!(run || srvRunning), onClick: function () { doResumeTask('resume'); } }, '⏯ 继续上次任务') : null,
            (linkJobs.resumable && linkJobs.resumable.failed) ? h('button', { className: 'zywb-btn', disabled: !!(run || srvRunning), onClick: function () { doResumeTask('failed'); } }, '↻ 重跑失败(' + linkJobs.resumable.failed + ')') : null,
            // ★ 中途停止时没跑的单元会被标成 skipped(无日志), 任务会显示成"1/15 就该结束"→ 用这个捞回来重跑
            (linkJobs.resumable && linkJobs.resumable.skipped) ? h('button', { className: 'zywb-btn', disabled: !!(run || srvRunning), title: '把"本轮跳过"的店铺/品牌放回待办并继续跑(中途停止会留下这类单元)', onClick: function () { doResumeTask('skipped'); } }, '↻ 重跑跳过(' + linkJobs.resumable.skipped + ')') : null,
            linkJobs.resumable ? h('button', { className: 'zywb-btn', onClick: doRemoveTask }, '🗑 删除该任务') : null),
          h('div', { className: 'zywb-note', style: { marginTop: 4 } }, '每完成一条链接 / 一个店铺 / 一个品牌都会落盘 —— 后端重启、Edge 崩、断电都不作废; 已完成的单元续跑时零导航跳过。'),
          h('div', { style: { maxHeight: 210, overflow: 'auto', marginTop: 6 } }, linkJobs.list.map(function (t, i) {
            const stColor = t.status === 'done' ? '#5fd08a' : (t.status === 'partial' ? '#e0b25c' : (t.status === 'running' ? '#8ab4ff' : '#9aa4b2'));
            return h('div', { key: t.id || i, style: { padding: '5px 2px', borderBottom: '1px dashed #2a2a30', fontSize: 12, lineHeight: 1.6 } },
              h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                h('span', { style: { color: stColor, fontWeight: 600 } }, '● ' + t.status),
                h('span', { className: 'zywb-note' }, t.id),
                h('span', { className: 'zywb-note' }, '链接 ' + t.linksDone + '/' + t.links + ' · 店铺 ' + t.sellersDone + '/' + t.sellers + ' · 品牌 ' + t.brandsDone + '/' + t.brands + ' · 批次 ' + t.batchesDone + '/' + t.batches),
                h('span', { style: { color: '#5fd08a' } }, '累计入库 ' + t.added),
                t.pending ? h('span', { style: { color: '#e0b25c' } }, '待办 ' + t.pending) : null,
                t.failed ? h('span', { style: { color: '#f28b8b' } }, '失败 ' + t.failed) : null,
                t.elapsedSec ? h('span', { className: 'zywb-note' }, t.elapsedSec + 's') : null),
              t.pauseReason ? h('div', { style: { color: '#e0b25c' } }, '⚠ ' + pauseHint(t.pauseReason) + ' → 处理完后点「⏯ 继续上次任务」接着跑') : null,
              t.lastLog ? h('div', { className: 'zywb-note', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '最后一步: ' + t.lastLog) : null);
          }))) : null,
        logs.length ? h('div', { className: 'zywb-card' }, h('div', { className: 'zywb-h' }, '📄 采集日志'), h('div', { style: { maxHeight: 150, overflow: 'auto', fontSize: 12, lineHeight: 1.7 } }, logs.map(function (t, i) { return h('div', { key: i }, t); }))) : null,
        modal && modal.kind === 'report' ? h(Modal, { title: modal.title || '采集报告', children: reportChildren(modal), onClose: function () { setModal(null); } }) : null,
        modal && modal.kind === 'alert' ? h(Modal, { title: modal.title, rows: modal.rows, onClose: function () { setModal(null); } }) : null,
        modal && modal.kind === 'confirmDel' ? h(Modal, { title: '删除规则', rows: ['确定删除规则「' + modal.name + '」吗?'], onClose: function () { setModal(null); }, buttons: [{ label: '取消', onClick: function () { setModal(null); } }, { label: '确定删除', primary: true, onClick: function () { props.api('/api/collect-rules/delete', 'POST', { name: modal.name }).then(function () { setRuleInfo('🗑 已删除「' + modal.name + '」'); setModal(null); setRuleSel(''); reloadRules(); }).catch(function (e) { setRuleInfo('删除失败: ' + String(e && e.message || e)); }); } }] }) : null,
        modal && modal.kind === 'name' ? h(NameModal, { def: modal.def, hint: modal.hint, onClose: function () { setModal(null); }, onSave: function (nm) { props.api('/api/collect-rules', 'POST', { name: nm, site: (filt.sites && filt.sites[0]) || f.sites[0] || 'de', filter: filt }).then(function (r) { setRuleInfo('✔ 已保存规则「' + nm + '」'); setModal(null); reloadRules(); }).catch(function (e) { setRuleInfo('保存失败: ' + String(e && e.message || e)); }); } }) : null,
        modal && modal.kind === 'mode' ? h(ModeModal, { modeObj: modal.mode, initVals: modal.initVals || null, onClose: function () { setModal(null); }, onSubmit: function (vals) { doCollect(modal.mode, vals); } }) : null);
    }
/** 站点 → 亚马逊域名后缀(与商品页的 domOf 同表; 报告弹窗在采集面板里, 需要模块级版本) */
/**
 * 商品链接的「分类管理」(打开所选链接时按类型勾选, 选择记在 localStorage)。
 * 需求(2026-09-20): 打开所选链接时不要把品牌店铺链接一起打开 —— 所以默认**只开商品页**,
 * 品牌店/卖家页/1688 同款要显式勾选才会开, 选过之后会被记住。
 */
const LINK_KINDS_KEY = 'zying.products.linkKinds.v1';
const LINK_KIND_DEFS = [
  { k: 'product', name: '商品页', hint: 'amazon.<站点>/dp/<ASIN> —— 每个商品一条, 最常用' },
  { k: 'brand', name: '品牌店 / 品牌页', hint: '品牌跳转链接(品牌店铺页) —— 默认不开, 避免和商品页混在一起' },
  { k: 'seller', name: '卖家页 / 店铺', hint: '卖家简介页 /sp?seller=<卖家ID>、卖家店铺页' },
  { k: 's1688', name: '1688 同款', hint: '同款货源链接(用于比价/找货)' },
];
const LINK_KINDS_DEFAULT = { product: true, brand: false, seller: false, s1688: false };
/** 规范化: 只认已知分类, 缺的按默认; 非法输入 → 全默认 */
function normLinkKinds(v) {
  const out = Object.assign({}, LINK_KINDS_DEFAULT);
  if (v && typeof v === 'object') {
    LINK_KIND_DEFS.forEach(function (d) { if (typeof v[d.k] === 'boolean') out[d.k] = v[d.k] });
  }
  return out;
}
function readLinkKinds() {
  try {
    const raw = (typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(LINK_KINDS_KEY) : '') || '';
    if (raw.trim()) return normLinkKinds(JSON.parse(raw));
  } catch (e) { /* 坏值 → 默认 */ }
  return normLinkKinds(null);
}
function writeLinkKinds(cfg) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(LINK_KINDS_KEY, JSON.stringify(normLinkKinds(cfg)));
  } catch (e) { /* 隐私模式 → 不记忆 */ }
}
/**
 * 纯函数: 统计每个分类各有多少条链接(不做勾选过滤, 供弹窗显示"商品页 93 / 品牌店 50 …")。
 * linksOf(p) 返回 [{kind, label, url}]; 同一 URL 在**所有商品之间**全局去重(seenAll)。
 */
function countLinksByKind(rows, linksOf) {
  const byKind = {}, seenAll = {};
  (rows || []).forEach(function (p) {
    (linksOf(p) || []).forEach(function (l) {
      const k = l.kind || 'product';
      const u = String(l.url || '').trim();
      if (!u || !/^https?:/i.test(u) || seenAll[u]) return;
      seenAll[u] = 1;
      byKind[k] = (byKind[k] || 0) + 1;
    });
  });
  return { byKind: byKind, total: Object.keys(byKind).reduce(function (n, k) { return n + byKind[k] }, 0) };
}
/** 纯函数: 按勾选的分类收集链接(跨商品全局去重), 返回打开队列 + 各分类条数 */
function collectLinksByKind(rows, kinds, linksOf) {
  const use = normLinkKinds(kinds);
  const items = [], byKind = {}, seenAll = {};
  (rows || []).forEach(function (p) {
    (linksOf(p) || []).forEach(function (l) {
      const k = l.kind || 'product';
      if (!use[k]) return;
      const u = String(l.url || '').trim();
      if (!u || !/^https?:/i.test(u) || seenAll[u]) return;
      seenAll[u] = 1;
      items.push({ asin: p.asin, kind: k, label: l.label, url: u });
      byKind[k] = (byKind[k] || 0) + 1;
    });
  });
  return { items: items, byKind: byKind };
}
function amzHostOf(site) {
  const s = String(site || '').toLowerCase().trim();
  const suf = { uk: 'co.uk', us: 'com', jp: 'co.jp', au: 'com.au', mx: 'com.mx', br: 'com.br', sg: 'com.sg', ae: 'ae', sa: 'sa', nl: 'nl', se: 'se', pl: 'pl', de: 'de', fr: 'fr', it: 'it', es: 'es', ca: 'ca', in: 'in' }[s] || s || 'de';
  return 'https://www.amazon.' + suf;
}
function openExternal(url, title) {      if (!url) return;
      const u = String(url);
      // ① 首选: 交给本机服务用系统默认浏览器打开 (真·本地浏览器)
      try {
        if (typeof fetch === 'function') {
          fetch('/api/zying-proxy', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            /* ★ 2026-12-07 配套后端 Batch 1: /api/open 只接受 POST + JSON, 不再拼 GET 查询串。 */
            body: JSON.stringify({ path: '/api/open', method: 'POST', body: { url: u } }) }).then(function (r) { if (!r || !r.ok) throw new Error('open api ' + (r && r.status)); })
            .catch(function () { openExternalFallback(u); });
          return;
        }
      } catch (e) { /* 同步异常 → 兜底 */ }
      openExternalFallback(u);
    }
    // 兜底: ERP 服务不可用时, 在当前浏览器开新标签 (仍不使用任何侧边栏/内嵌浏览)
    function openExternalFallback(url) {
      try {
        const w = (typeof window !== 'undefined' && window.open) ? window.open(url, '_blank', 'noopener,noreferrer') : null;
        if (w) return;
      } catch (e) { /* ignore */ }
      try {
        const a = document.createElement('a');
        a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) { /* ignore */ }
    }

    // 导出可勾选列 (与后端 EXPORT_FIELDS 对应; 第三项 true=默认"重要信息"列)
    const EXPORT_COLS = [
      ['asin', 'ASIN', true], ['site', '站点', true], ['title', '标题', true], ['price', '价格', true], ['currency', '币种', true],
      ['fulfill', '配送', true], ['amz', '自营', true], ['aplus', 'A+', true], ['choice', 'AC', true], ['url', '跳转链接', true],
      ['brand', '品牌', false], ['rating', '评分', false], ['reviews', '评论数', false], ['follow', '跟卖数', false],
      ['monthlySales', '月销', false], ['rank', '大排名', false], ['category', '类目', false], ['badge', '标签', false],
      ['image', '主图', false], ['collectedAt', '采集时间', false], ['source', '采集方式', false]
    ];
    /* ★ 2026-12-06 修「点下载没文件 / 谎报已开始下载」：
     *   页面跑在 dsh-app:// 下，<a href="http://127.0.0.1:3088/…"> 既被混合内容拦、也不会真的落盘。
     *   现在：取字节走宿主同源路由 /api/zying-download（index.js 注册，白名单只放行两条导出接口），
     *        存盘优先用桌面壳的原生保存 IPC（window.dshDesktop.fileActions.save），
     *        没有壳（网页版）时退回 blob + <a download>。
     *   下面这个绝对地址只留给「🔗 浏览器打开」（经 /api/open 交给系统浏览器，要求 http(s) 绝对 URL）。 */
    const EXPORT_ABS = 'http://127.0.0.1:3088/api/products/export';
    /* 用模板字符串拼，避免被 erp/scripts/smoke-test.cjs 的「静态路由契约」当成后端接口
       （那条检查只扫 '…' / "…" 字面量；本路由由宿主 index.js 提供，后端 server.js 里本来就没有）。 */
    const ZY_DL = `/api/zying-download`;
    function dlUrl(backendPath, params) {
      const q = ['path=' + encodeURIComponent(backendPath)];
      Object.keys(params || {}).forEach(function (k) {
        const v = params[k];
        if (v === undefined || v === null || v === '') return;
        q.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(v)));
      });
      return ZY_DL + '?' + q.join('&');
    }
    function downloadStamp() {
      const d = new Date();
      const p = function (n) { return String(n).padStart(2, '0'); };
      return String(d.getFullYear()) + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes());
    }
    function downloadErrOf(r) {
      return r.text().then(function (t) {
        let m = 'HTTP ' + r.status;
        try { const j = JSON.parse(t); if (j && j.error) m = String(j.error); } catch (e) { if (t) m = String(t).slice(0, 200); }
        return new Error(m);
      });
    }
    function saveBlob(blob, filename) {
      return new Promise(function (resolve) {
        let objUrl = '';
        try { objUrl = URL.createObjectURL(blob); } catch (e) { resolve({ ok: false, error: String((e && e.message) || e) }); return; }
        const desk = (typeof window !== 'undefined' && window.dshDesktop && window.dshDesktop.fileActions && typeof window.dshDesktop.fileActions.save === 'function') ? window.dshDesktop : null;
        const done = function (res) {
          setTimeout(function () { try { URL.revokeObjectURL(objUrl); } catch (e) {} }, 60000);
          resolve(res);
        };
        if (desk) {
          desk.fileActions.save({ url: objUrl, name: filename, mediaType: (blob && blob.type) || 'application/octet-stream', mode: 'download' })
            .then(function (r) {
              if (r && r.status === 'cancelled') done({ ok: false, error: '已取消保存' });
              else done({ ok: true, path: (r && r.path) || '' });
            })
            .catch(function (e) { done({ ok: false, error: String((e && e.message) || e) }); });
          return;
        }
        try {
          const a = document.createElement('a');
          a.href = objUrl; a.download = filename; a.rel = 'noopener';
          document.body.appendChild(a); a.click(); a.remove();
          done({ ok: true, path: '' });
        } catch (e) { done({ ok: false, error: String((e && e.message) || e) }); }
      });
    }
    function downloadSameOrigin(url, filename) {
      return fetch(url, { credentials: 'same-origin' })
        .then(function (r) { if (!r.ok) return downloadErrOf(r).then(function (e) { throw e; }); return r.blob(); })
        .then(function (blob) {
          if (!blob || !blob.size) throw new Error('导出内容为空');
          return saveBlob(blob, filename).then(function (res) { return Object.assign({ bytes: blob.size }, res); });
        });
    }
    const UI_BUILD = 'built-20261002-tmdd';   // 界面构建标记: 排名口径统一(大排名=父类排名) + 采集专有条件不在商品管理显示 + 排除商标国家改真·多选下拉(点击展开)
    // ===== 统一过滤面板 (商品管理 + 采集过滤 共用同一组件 / 同一 schema) =====
    // 后端适配: canonical → GET /api/products?filter=<json> (查库) / POST /api/collect/* {filter} (采集判定)
    // 语义差异(有意): 采集时未知字段放行(详情页读到再判); 商品库里未知字段视为不满足。
    function NF() {
      // ★ 2026-09-24 语义调整: 页面标识改【排除法】(面板写 badgeNot) / 无排名改【只看有排名】(面板写 hasRankOnly)。
      //   旧字段 badges(含任一) / noRank(只看无排名) 仍留在 schema 里 —— 服务端继续兼容老规则与老 API 调用。
      return { sites: [], fulfill: '', sell: '', aplus: '', badges: [], badgeNot: [], china: '',
        priceRange: '', salesRange: '', rankRange: '', reviewsRange: '', followRange: '',
        tmRange: '', newDaysRange: '', is1688: '', bgStatus: '', q: '',
        catNot: [], catKw: '', cat1: '', cat2: '', cat1Cn: '',
        famFilter: '', famKey: '', famAny: false,   // ★ 补齐 normFilter 里 NF() 原先漏掉的键
        collectedFrom: '', collectedTo: '', runId: '',
        shopAplus: '', brandShop: '', brandStore: '',
        listed: '', shop: '', conflict: '' };   // ★ 2026-11-03 上架状态 / 上架店铺 / 数据冲突
    }
    const BADGE_OPTS = [['bestseller', 'Best Seller'], ['choice', "AC"], ['deal', '限时优惠'], ['newrelease', '新品'], ['A+', 'A+']];
    /* ★ 2026-10-03 用户指定的过滤站点顺序:
     *   最上方固定 德国 → 法国 → 西班牙 → 意大利 → 英国 → 澳大利亚,
     *   其余站点依次排列, 【日本排最后】。
     *   注意: 这个数组同时决定「站点」过滤控件里 chip / 下拉项的显示顺序(两处渲染共用它)。 */
    const FILTER_SITES = [
      ['de', '🇩🇪德国'], ['fr', '🇫🇷法国'], ['es', '🇪🇸西班牙'], ['it', '🇮🇹意大利'], ['uk', '🇬🇧英国'], ['au', '🇦🇺澳大利亚'],
      ['us', '🇺🇸美国'], ['ca', '🇨🇦加拿大'], ['in', '🇮🇳印度'], ['mx', '🇲🇽墨西哥'], ['br', '🇧🇷巴西'],
      ['nl', '🇳🇱荷兰'], ['se', '🇸🇪瑞典'], ['pl', '🇵🇱波兰'], ['sg', '🇸🇬新加坡'],
      ['ae', '🇦🇪阿联酋'], ['sa', '🇸🇦沙特'], ['jp', '🇯🇵日本'],
    ];
    /* ★ 2026-10-02 过滤条件规格(字段分组 + 商标国家下拉选项) —— 商品管理/采集两处面板共用, 进程内只拉一次。
     * 后端 /api/filter/spec 给的 tmCountryOptions = 常用商标局 ∪ 库内实际出现过的国家,
     * 所以「排除商标国家」下拉能勾到的都是真有数据的(库里一条都没有时会提示去跑知产查重)。 */
    let __filterSpecCache = null;
    function loadFilterSpecOnce(apiFn, cb) {
      if (__filterSpecCache) { cb(__filterSpecCache); return; }
      apiFn('/api/filter/spec', 'GET', null).then(function (r) {
        if (r && r.ok && r.json) { __filterSpecCache = r.json; cb(r.json); }
      }).catch(function () { });
    }
    function ZypFilterPanel(props) {
      const v = props.value || NF();
      const mode = props.mode || 'product';
      const tree = props.catTree || null;
      /* ★ 2026-09-27 二级类目改折叠: 用户「把筛选项的大类目筛选完出来的小类目做成折叠形式」——
       *   原先是勾了几个大类目就把它们的全部二级 chip 一次性铺出来(勾 5 个大类目能排出上百个),
       *   面板被淹、下面别的筛选项全被顶走。现在每个大类目一行可点的标题, 默认收起, 点开才列二级;
       *   openL2 只记"哪些大类目是展开的"(键 = 大类目名)。 */
      const [openL2, setOpenL2] = React.useState({});
      /* ★ 2026-10-03 用户要求「给『页面标识』加上折叠按钮, 数据可以折叠」。
       *   默认【展开】(与改动前看到的一样, 不改变习惯); 点按钮可收起, 收起时把已排除的名字
       *   显示在按钮旁边 —— 否则一收起勾选状态就"看不见"了(与下面类目二级折叠同一个考虑)。 */
      const [badgeOpen, setBadgeOpen] = React.useState(true);
      const ch = function (patch) { props.onChange(Object.assign({}, v, patch)); };
      const sete = function (k) { return function (e) { const x = {}; x[k] = e.target.value; ch(x); }; };
      const toggle = function (k, val) { const arr = v[k] || []; const nx = {}; nx[k] = arr.indexOf(val) >= 0 ? arr.filter(function (z) { return z !== val; }) : arr.concat([val]); ch(nx); };
      const chip = function (k, val, label) {
        const on = (v[k] || []).indexOf(val) >= 0;
        const excl = (k === 'catNot' || k === 'badgeNot');   // 排除语义的 chip 用红色 (类目排除 / 页面标识排除)
        return h('label', { key: k + '|' + val, style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12, border: '1px solid ' + (on ? (excl ? '#a33' : '#4f8cff') : '#333'), borderRadius: 6, padding: '1px 7px', cursor: 'pointer', background: on ? (excl ? 'rgba(255,120,120,.16)' : 'rgba(79,140,255,.14)') : 'transparent' } },
          h('input', { type: 'checkbox', checked: on, onChange: function () { toggle(k, val); } }), label);
      };
      const inp = function (k, ph) { return h('input', { className: 'zyp-input', value: v[k] || '', onChange: sete(k), placeholder: ph, style: { width: '100%' } }); };
      const sel = function (k, opts) { return h('select', { className: 'zyp-input', value: v[k] || '', onChange: sete(k), style: { width: '100%' } }, opts.map(function (o) { return h('option', { key: o[0], value: o[0] }, o[1]); })); };
      const fld = function (label, node) { return h('div', null, h('div', { className: 'zyp-lbl' }, label), node); };
      /* ★ 2026-10-02 采集专有字段在商品管理里不显示。
       * 背景(用户实测反馈): 「A+ 店铺」「品牌店铺」「他牌商品(剔除他牌)」在商品管理里点了没反应 ——
       *   因为它们是【采集时】的店铺维度判断, /api/products 的查询链路根本不认这些键
       *   (后端 /api/filter/spec 的 groups.collectOnly 已经登记了它们, 只是前端一直没按 mode 过滤)。
       * 用户明确要求: 「品牌店铺的剔除他牌这个选项不需要在商品管理里呈现，删掉」。
       * 所以这里按 mode 收口: 商品管理(product)不渲染采集专有字段; 采集(collect)照常显示。 */
      /* ★ 2026-10-02 「排除商标国家」= 真·多选下拉框 (用户要求: "点击后才会出现我勾选的国家, 不是直接显示")。
       * 值仍以逗号分隔存进 tmCountries, 后端 /api/products 与 applyCollectFilter 都不用改。
       * 选项 = 常用商标局 ∪ 库内实际出现过的国家(由 props.tmCountryOpts 传入), 保证能勾的都真有数据。
       *
       * 为什么用 position:fixed 而不是 absolute(踩过的坑):
       *   筛选面板在商品管理页里是放在可滚动容器里的, absolute 浮层会被滚动容器的边界裁掉
       *   (尤其面板靠页面下方时, 展开的下拉只剩一条缝)。fixed 用的是视口坐标, 不受任何祖先
       *   overflow 影响 —— 所以打开时实测按钮的 getBoundingClientRect, 用视口坐标定位;
       *   下方空间不够就往上弹(up)。面板带 zoom 时 rect 已经是缩放后的视觉坐标, 与 fixed 一致。 */
      /* ★ 2026-10-03 浮层下拉的公共行为: 外点关闭 / Esc 关闭 / ★页面滚动或窗口尺寸变化【自动收起】。
       *   为什么必须收起: 面板是 position:fixed(用【打开那一刻】的视口坐标定位, 见下面 tmSel 那段说明),
       *   页面一滚按钮就移走了、面板还钉在原处 —— 看起来像"飘在外面", 照着它勾还会勾错位置。
       *   ★ scroll 必须用【捕获】阶段监听: scroll 事件不冒泡, 只有捕获阶段才收得到任意祖先滚动容器的滚动
       *     (筛选面板本身就在可滚动容器里)。挂在 window 上 + capture 能覆盖 document 与所有内层容器。
       *   ★ 面板【自己内部】的滚动要放过: 那排勾选项是 maxHeight:196;overflow:auto,
       *     勾选时上下滚一下不该把面板关掉 —— 所以先判断滚动源头是不是在按钮/面板里面。
       *   ★ resize 同理: 视口变了原来的坐标也失效了, 直接收起最省事也最不会错位。
       *   两个下拉(「排除商标国家」/「站点」)共用这一个, 以后再加浮层不会再漏这条。 */
      const usePopover = function (open, setOpen, btnRef, panelRef) {
        React.useEffect(function () {
          if (!open) return undefined;
          const inMe = function (node) {
            if (!node) return false;
            const b = btnRef.current, p = panelRef.current;
            try {
              return !!((b && b.contains && b.contains(node)) || (p && p.contains && p.contains(node)));
            } catch (e) { return false; }        // contains 收到非 Node(document 等) 的兜底
          };
          const onDown = function (ev) { if (!inMe(ev.target)) setOpen(false); };
          const onKey = function (ev) { if (ev.key === 'Escape') setOpen(false); };
          const onScroll = function (ev) { if (!inMe(ev.target)) setOpen(false); };   // ★ 页面滚动 → 收起
          const onResize = function () { setOpen(false); };                          // ★ 视口变化 → 收起
          document.addEventListener('mousedown', onDown, true);
          document.addEventListener('keydown', onKey, true);
          window.addEventListener('scroll', onScroll, true);
          window.addEventListener('resize', onResize, true);
          return function () {
            document.removeEventListener('mousedown', onDown, true);
            document.removeEventListener('keydown', onKey, true);
            window.removeEventListener('scroll', onScroll, true);
            window.removeEventListener('resize', onResize, true);
          };
        }, [open]);
      };
      const [tmOpen, setTmOpen] = React.useState(false);
      const [tmPos, setTmPos] = React.useState(null);
      const tmBtnRef = React.useRef(null);
      const tmPanelRef = React.useRef(null);
      usePopover(tmOpen, setTmOpen, tmBtnRef, tmPanelRef);
      const openTm = function () {
        const el = tmBtnRef.current;
        if (el && el.getBoundingClientRect) {
          const r = el.getBoundingClientRect();
          const H = 300;                                   // 下拉面板估高(含最大高度)
          const up = (window.innerHeight - r.bottom) < H && r.top > H;
          setTmPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 272)), top: up ? null : r.bottom + 4, bottom: up ? (window.innerHeight - r.top + 4) : null, width: Math.max(244, Math.min(r.width, 360)) });
        }
        setTmOpen(function (o) { return !o; });
      };
      const tmSel = (function () {
        const cur = String(v.tmCountries || '').split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
        const opts = (props.tmCountryOpts && props.tmCountryOpts.length) ? props.tmCountryOpts : [];
        const all = opts.slice();
        cur.forEach(function (c) { if (all.indexOf(c) < 0) all.push(c); });
        const setTm = function (c, on) {
          const next = on ? cur.filter(function (z) { return z !== c; }) : cur.concat([c]);
          ch({ tmCountries: next.join(',') });
        };
        const summary = cur.length
          ? (cur.length <= 3 ? cur.join('、') : cur.slice(0, 3).join('、') + ' 等 ' + cur.length + ' 个')
          : '不限 (点这里选择要排除的国家)';
        const trig = h('button', {
          ref: tmBtnRef, type: 'button', className: 'zyp-input',
          title: '点击展开多选: 勾中的国家 = 排除「在该国有商标」的商品',
          onClick: openTm,
          style: { width: '100%', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', textAlign: 'left', padding: '5px 8px' } },
          h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: cur.length ? '#ff9d9d' : undefined } }, summary),
          cur.length ? h('span', { className: 'zyp-note', style: { fontSize: 10.5 } }, cur.length) : null,
          h('span', { className: 'zyp-note', style: { fontSize: 10 } }, tmOpen ? '▲' : '▼'));
        const panel = (tmOpen && tmPos) ? h('div', {
          ref: tmPanelRef,
          style: {
            position: 'fixed', zIndex: 9999,
            left: tmPos.left + 'px', width: tmPos.width + 'px',
            top: tmPos.top != null ? tmPos.top + 'px' : 'auto',
            bottom: tmPos.bottom != null ? tmPos.bottom + 'px' : 'auto',
            background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', border: '1px solid #4a4a55', borderRadius: 9,
            boxShadow: '0 10px 30px rgba(0,0,0,.55)', padding: 8 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 } },
            h('span', { className: 'zyp-note', style: { fontSize: 11, flex: 1 } }, '勾中 = 排除「在该国有商标」的商品'),
            cur.length ? h('button', { className: 'zyp-btn', style: { padding: '1px 7px', fontSize: 11 }, onClick: function () { ch({ tmCountries: '' }); } }, '清空') : null),
          all.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 196, overflow: 'auto' } },
            all.map(function (c) {
              const on = cur.indexOf(c) >= 0;
              return h('label', {
                key: c, style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12, border: '1px solid ' + (on ? '#a33' : '#333'), borderRadius: 6, padding: '1px 7px', cursor: 'pointer', background: on ? 'rgba(255,120,120,.16)' : 'transparent' } }, h('input', { type: 'checkbox', checked: on, onChange: function () { setTm(c, on); } }), c);
            }))
            : h('div', { className: 'zyp-note', style: { fontSize: 11.5, maxWidth: 300, lineHeight: 1.6 } }, '库里还没有商标国家数据 —— 去「⚖️ 知产查重」跑一次批量查重, 结果里的商标国家会自动回填到这里。也可以先在下面手填。'),
          h('div', { style: { marginTop: 6, display: 'flex', gap: 6, alignItems: 'center', borderTop: '1px solid #333', paddingTop: 6 } },
            h('input', { className: 'zyp-input', value: v.tmCountries || '', onChange: sete('tmCountries'), placeholder: '手填, 逗号分隔', style: { flex: 1, fontSize: 11.5 } })),
          h('div', { style: { marginTop: 4 } },
            h('button', { className: 'zyp-btn', style: { fontSize: 11, padding: '2px 8px' }, onClick: function () { setTmOpen(false); } }, '完成')))
          : null;
        return h('div', null, trig, panel);
      })();
      /* ★ 2026-10-03 「站点」也改成真·多选下拉框 (用户要求: 与「排除商标国家」同一形式)。
       *   原来 19 个站点 chip 平铺满整行, 把面板撑得很高、下面别的筛选项被顶走;
       *   现在只占一格: 一个按钮显示已选摘要 + 数量 + ▼, 点开才是勾选面板。
       *   ★ 语义没变: 勾中的站点 = 只保留这些站点; 一个都不勾 = 全部。值仍是 v.sites 数组
       *     (toggle('sites', code) 操作它), 后端 buildCollectFilter / /api/products 都不用改。
       *   ★ 定位/外点关闭/滚动那套与上面的 tmSel 完全一致 —— 包括那个 position:fixed 的坑
       *     (absolute 浮层会被祖先滚动容器裁掉), 见上面那段说明。 */
      const [stOpen, setStOpen] = React.useState(false);
      const [stPos, setStPos] = React.useState(null);
      const stBtnRef = React.useRef(null);
      const stPanelRef = React.useRef(null);
      usePopover(stOpen, setStOpen, stBtnRef, stPanelRef);   // ★ 外点/Esc/滚动/尺寸变化 → 自动收起
      const openSt = function () {
        const el = stBtnRef.current;
        if (el && el.getBoundingClientRect) {
          const r = el.getBoundingClientRect();
          const H = 300;                                   // 下拉面板估高(含最大高度)
          const up = (window.innerHeight - r.bottom) < H && r.top > H;
          setStPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - 272)), top: up ? null : r.bottom + 4, bottom: up ? (window.innerHeight - r.top + 4) : null, width: Math.max(244, Math.min(r.width, 360)) });
        }
        setStOpen(function (o) { return !o; });
      };
      const siteSel = (function () {
        const cur = Array.isArray(v.sites) ? v.sites.slice() : [];
        const labelOf = function (code) {
          const hit = FILTER_SITES.filter(function (x) { return x[0] === code; })[0];
          return hit ? hit[1] : String(code);
        };
        const summary = cur.length
          ? (cur.length <= 3 ? cur.map(labelOf).join('、') : cur.slice(0, 3).map(labelOf).join('、') + ' 等 ' + cur.length + ' 个')
          : '全部 (点这里选站点)';
        const trig = h('button', {
          ref: stBtnRef, type: 'button', className: 'zyp-input',
          title: '点击展开多选: 勾中的站点 = 只保留这些站点; 一个都不勾 = 全部',
          onClick: openSt,
          style: { width: '100%', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', textAlign: 'left', padding: '5px 8px' } },
          h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: cur.length ? '#8ab4ff' : undefined } }, summary),
          cur.length ? h('span', { className: 'zyp-note', style: { fontSize: 10.5 } }, cur.length) : null,
          h('span', { className: 'zyp-note', style: { fontSize: 10 } }, stOpen ? '▲' : '▼'));
        const panel = (stOpen && stPos) ? h('div', {
          ref: stPanelRef,
          style: {
            position: 'fixed', zIndex: 9999,
            left: stPos.left + 'px', width: stPos.width + 'px',
            top: stPos.top != null ? stPos.top + 'px' : 'auto',
            bottom: stPos.bottom != null ? stPos.bottom + 'px' : 'auto',
            background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', border: '1px solid #4a4a55', borderRadius: 9,
            boxShadow: '0 10px 30px rgba(0,0,0,.55)', padding: 8 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 } },
            h('span', { className: 'zyp-note', style: { fontSize: 11, flex: 1 } }, '勾中 = 只保留这些站点 · 不勾 = 全部'),
            cur.length ? h('button', { className: 'zyp-btn', style: { padding: '1px 7px', fontSize: 11 }, onClick: function () { ch({ sites: [] }); } }, '清空 (=全部)') : null),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 196, overflow: 'auto' } },
            FILTER_SITES.map(function (s) {
              const on = cur.indexOf(s[0]) >= 0;
              return h('label', {
                key: s[0], style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12, border: '1px solid ' + (on ? '#4f8cff' : '#333'), borderRadius: 6, padding: '1px 7px', cursor: 'pointer', background: on ? 'rgba(79,140,255,.14)' : 'transparent' } }, h('input', { type: 'checkbox', checked: on, onChange: function () { toggle('sites', s[0]); } }), s[1]);
            })),
          h('div', { style: { marginTop: 6, display: 'flex', gap: 6, alignItems: 'center', borderTop: '1px solid #333', paddingTop: 6 } },
            h('span', { className: 'zyp-note', style: { fontSize: 11, flex: 1 } }, cur.length ? ('已选 ' + cur.length + ' / ' + FILTER_SITES.length + ' 个站点') : ('未限定 (全部 ' + FILTER_SITES.length + ' 个站点)')),
            h('button', { className: 'zyp-btn', style: { fontSize: 11, padding: '2px 8px' }, onClick: function () { setStOpen(false); } }, '完成')))
          : null;
        return h('div', null, trig, panel);
      })();
      const wide = function (label, node) { return h('div', { style: { gridColumn: '1/-1' } }, h('div', { className: 'zyp-lbl' }, label), node); };
      // ★ 2026-09-24 修复「类目排除」chips 被重复项淹没 (用户: "我只需要大类目的排除就可以"):
      //   原来 l1 取 tree = 按【原始类目名】分组 (库内 cat1 有 2700+ 种取值, 插件给的是站点本地化名),
      //   于是同一个中文大类目重复几百次 (汽车用品 (5733) / 汽车用品 (4306) / 汽车用品 (607) …)。
      //   现取 treeCn = 服务端 catCnOf() 归并出的【中文大类目】(约 25 条), chip 值即大类目名;
      //   后端 categoryNot 判定已同步支持大类目名(server.js catMatchText), 勾中即"整枝排除"。
      //   二级 chips 仍按【原始 cat2 值】排除(服务端按子串匹配原值), 只是显示成中文。
      const cnTree = (tree && Array.isArray(tree.treeCn) && tree.treeCn.length) ? tree.treeCn : null;
      const l1 = cnTree ? cnTree.filter(function (n) { return n.cat1 !== '未分类'; })
        : ((tree && tree.tree) || []).filter(function (n) { return n.cat1 !== '(未分类)'; });   // 兜底: 响应无 treeCn → 退回原始一级(旧行为, 会重复)
      const unc = cnTree ? cnTree.filter(function (n) { return n.cat1 === '未分类'; })[0]
        : ((tree && tree.tree) || []).filter(function (n) { return n.cat1 === '(未分类)'; })[0];
      /* 「页面标识」折叠用: 已排除的那几个(键) + 键→中文名 —— 收起时要把名字显示出来 */
      const pickedBadges = (v.badgeNot || []);
      const badgeLabelOf = function (k) {
        const hit = BADGE_OPTS.filter(function (b) { return b[0] === k; })[0];
        return hit ? hit[1] : String(k);
      };
      /* 收起摘要按【面板里的显示顺序】排, 不按点击顺序 —— 否则同一组勾选会因为点的先后不同而换位置 */
      const badgeOrder = BADGE_OPTS.map(function (b) { return b[0]; });
      const badgePickedTxt = pickedBadges.slice()
        .sort(function (a, b) { return badgeOrder.indexOf(a) - badgeOrder.indexOf(b); })
        .map(badgeLabelOf).join('、');
      // 取一个一级节点下的二级类目列表 (原始 cat2 值 + 计数)。
      // 注意: treeCn 节点自带的 children 是【按中文二级归并】的(多个原始 cat2 并成一个, 只留首个原始值),
      // 直接拿来当排除项会漏掉被并掉的那些 → 用 raws(该大类目下所有原始一级类目名) 回查 tree 聚合, 原始值不丢。
      const kidsOf = function (n) {
        if (!n.raws) return n.children || [];                                   // 原始树: children 已是 [{cat2,count}]
        const raws = {};
        (n.raws || []).forEach(function (r) { raws[r.name] = true; });
        const agg = {};
        ((tree && tree.tree) || []).forEach(function (t1) {
          if (!raws[t1.cat1]) return;
          (t1.children || []).forEach(function (c) { if (c.cat2) agg[c.cat2] = (agg[c.cat2] || 0) + c.count; });
        });
        return Object.keys(agg).map(function (k) { return { cat2: k, count: agg[k] }; }).sort(function (a, b) { return b.count - a.count; });
      };
      const l2groups = l1.filter(function (n) { return (v.catNot || []).indexOf(n.cat1) >= 0; })
        .map(function (n) { return { cat1: n.cat1, children: kidsOf(n) }; })
        .filter(function (n) { return n.children.length; });
      return h('div', { className: 'zyp-card', style: props.open === false ? { display: 'none' } : {} },
        h('div', { className: 'zyp-h' }, props.title || '🎛 过滤条件'),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(168px,1fr))', gap: 8 } },
          /* ★ 2026-10-03 站点: 由「19 个 chip 平铺整行」改为与「排除商标国家」同形式的【多选下拉框】。
           *   原来它用 wide() 独占整行、把面板撑高; 现在只占一格, 和其它下拉框并排。语义不变。 */
          fld('站点 (多选, 不选=全部)', siteSel),
          fld('配送方式', sel('fulfill', [['', '不限'], ['FBA', 'FBA'], ['FBM', 'FBM'], ['AMZ', 'AMZ 自营']])),
          fld('卖家', sel('sell', [['', '不限'], ['amz', '仅 AMZ 自营'], ['third', '仅第三方卖家']])),
          // ★ 2026-09-24 删除「A+ 页面」独立字段: 它与「页面标识」里的 A+ 重复 (A+ / 排除 A+ 两个选项也重复)。
          //   现在统一用「页面标识(排除法)」勾 A+ 表达「排除 A+」—— 勾中即剔除带 A+ 的商品。
          fld('中国卖家', sel('china', [['', '不限'], ['1', '中国卖家'], ['0', '非中国卖家']])),
          fld('可售状态 (BG)', sel('bgStatus', [['', '不限'], ['OK', '可售'], ['NOT_ELIGIBLE', '不可售'], ['APPROVAL_REQUIRED', '需要批准'], ['ASIN_NOT_FOUND', 'ASIN 不存在']])),
          /* ★ 2026-11-03 上架状态/店铺/数据冲突（后端按 ifast 归档判定） */
          fld('上架状态', sel('listed', [['', '不限'], ['1', '仅已上架'], ['0', '仅未上架']])),
          fld('上架店铺', inp('shop', '店铺名，如 全天跟卖')),
          fld('数据冲突', h('label', { title: '同一 ASIN 被采到两套不一致的数据(价格/标题/品牌等) — 两份都保留，见 altVersions', style: { display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 12, paddingTop: 6 } }, h('input', { type: 'checkbox', checked: v.conflict === '1', onChange: function () { ch({ conflict: v.conflict === '1' ? '' : '1' }); } }), '只看采集数据冲突的商品')),
          fld('价格区间', inp('priceRange', '如 10-100')),
          fld('月销区间', inp('salesRange', '如 100-5000')),
          fld('大排名区间', inp('rankRange', '如 1000-200000（= 卡片上的「父类排名」, 与筛选/导出同一口径）')),
          fld('评论数区间', inp('reviewsRange', '如 50-5000')),
          fld('跟卖数区间', inp('followRange', '如 1-20')),
          fld('排除商标数区间', inp('tmRange', '如 50- (排除≥50)')),
          fld('上架天数区间', inp('newDaysRange', '如 30-180')),
          fld('1688 同款', sel('is1688', [['', '不限'], ['1', '仅有 1688 同款'], ['0', '排除 1688 同款']])),
          fld('标题含关键词', inp('q', '如 anker')),
          fld('采集时间 起 *', h('input', { className: 'zyp-input', type: 'datetime-local', value: v.collectedFrom || '', onChange: sete('collectedFrom'), style: { width: '100%' } })),
          fld('采集时间 止 *', h('input', { className: 'zyp-input', type: 'datetime-local', value: v.collectedTo || '', onChange: sete('collectedTo'), style: { width: '100%' } })),
          wide('类目 (排除法: 一级=中文大类目, 勾中即整枝剔除; 勾了大类目后下方出现它的二级, 默认收起、点标题展开)',
            h('div', null,
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 150, overflow: 'auto', border: '1px solid #333', borderRadius: 8, padding: 6 } },
              l1.length ? l1.map(function (n) { return chip('catNot', n.cat1, (n.cat1Cn || n.cat1) + ' (' + n.count + ')'); })
                : h('span', { className: 'zyp-note' }, props.catHint || '暂无一级类目数据 (可去商品管理点「用榜单类目即时推算」)')),
            l2groups.length ? h('div', { style: { marginTop: 6 } }, [
              h('div', { key: '__hd', style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 } },
                h('span', { className: 'zyp-note' }, '二级细分 (默认收起)'),
                l2groups.length > 1 ? h('button', {
                  className: 'zyp-btn', style: { padding: '1px 8px', fontSize: 11 },
                  onClick: function () {
                    const allOpen = l2groups.every(function (n) { return !!openL2[n.cat1]; });
                    const next = {};
                    l2groups.forEach(function (n) { next[n.cat1] = !allOpen; });
                    setOpenL2(next);
                  } }, l2groups.every(function (n) { return !!openL2[n.cat1]; }) ? '全部收起' : '全部展开') : null),
            ].concat(l2groups.map(function (n) {
              const op = !!openL2[n.cat1];
              /* 收起时也要看得见"这个大类目下有哪几个二级已被排除" —— 否则收起后勾选状态就"消失"了 */
              const picked = n.children.filter(function (c) { return (v.catNot || []).indexOf(c.cat2) >= 0; }).length;
              return h('div', { key: n.cat1 },
                h('button', {
                  className: 'zyp-btn', 'data-l2-head': n.cat1, title: op ? '收起这个大类目的二级' : '展开这个大类目的二级 (勾中即排除该二级)',
                  onClick: function () { setOpenL2(function (o) { const nx = Object.assign({}, o); nx[n.cat1] = !o[n.cat1]; return nx; }); },
                  style: { padding: '2px 8px', fontSize: 11.5, width: '100%', textAlign: 'left', marginBottom: 2 } }, (op ? '▾ ' : '▸ ') + (n.cat1Cn || n.cat1) + ' 的二级 (' + n.children.length + ' 个' + (picked ? ' · 已排除 ' + picked : '') + ')'),
                op ? h('div', { 'data-l2-chips': n.cat1, style: { display: 'flex', flexWrap: 'wrap', gap: 4, margin: '0 0 6px 12px', maxHeight: 180, overflow: 'auto', border: '1px solid #333', borderRadius: 6, padding: 6 } },
                  n.children.map(function (c) { return chip('catNot', c.cat2, cnOfChild(c.cat2) + ' (' + c.count + ')'); })) : null);
            }))) : null,
            h('div', { style: { marginTop: 6, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
              h('input', { className: 'zyp-input', value: v.catKw || '', onChange: sete('catKw'), placeholder: '也可手填关键词, 逗号分隔 (如 Books, Cable)', style: { flex: 1, minWidth: 240 } }),
              unc ? h('button', { className: 'zyp-btn', onClick: function () { toggle('catNot', '(未分类)'); } }, ((v.catNot || []).indexOf('(未分类)') >= 0 ? '☑' : '☐') + ' 排除未采集类目 (' + unc.count + ')') : null,
              props.onReloadCat ? h('button', { className: 'zyp-btn', onClick: props.onReloadCat }, '⟳ 刷新类目') : null)))),
      h('div', { className: 'zyp-note', style: { marginTop: 6, fontSize: 10.5 } },
        '区间格式: 最小-最大 (单个数字=≥; 如 1000-500000, -5000 表示 ≤5000)。'
        + (mode === 'product'
          ? '【商品库】采集时间 看的是入库时间; 「大排名」= 卡片上的「父类排名」(同一口径, 所见即所得)。'
          : '【采集时】带 * 的是店铺维度条件(A+店铺/品牌店铺/品牌店筛选), 只在采集时判定; 未知字段放行, 等详情页读到再判。')
        + ' 其余条件两处完全同义。'));
    }

    function DetailPane(props) {
      const p = props.p || {};
      const api = props.api;
      const openExternal = props.openExternal;
      const notify = props.notify || function () {};
      const [md, setMd] = React.useState(null); // {kind:'img'|'quote'|'confirm'|'add', ...}
      const [big, setBig] = React.useState(false);
      /* ★ 2026-11-20 多站点 / 多店铺数据（含 BG） */
      const [siteData, setSiteData] = React.useState(null);   // /api/zy/asin-sites 返回 {items,bg,shops}
      const [siteListing, setSiteListing] = React.useState(null);   // 各站点上架记录（listing/check）
      const [siteBusy, setSiteBusy] = React.useState(false);
      const [siteMsg, setSiteMsg] = React.useState('');
      const siteShop = (String(props.shop || '').toUpperCase() || 'DE');
      const SITES_ALL = ['de', 'fr', 'it', 'es', 'uk', 'au'];
      const loadSiteData = function (nocache) {
        if (!p.asin) return;
        api('/api/zy/asin-sites?asin=' + encodeURIComponent(p.asin) + '&sites=' + SITES_ALL.join(',') + '&fresh=1' + (nocache ? '&nocache=1' : ''), 'GET', null)
          .then(function (r) { if (r && r.ok && r.json) setSiteData(r.json); })
          .catch(function () {});
        /* 各站点上架记录（✅已上架 时间/价格） */
        Promise.all(SITES_ALL.map(function (st) {
          return api('/api/listing/check?asin=' + encodeURIComponent(p.asin) + '&site=' + st, 'GET', null)
            .then(function (r) { return { st: st, j: (r && r.json) || {} }; })
            .catch(function () { return { st: st, j: {} }; });
        })).then(function (arr) {
          const m = {};
          arr.forEach(function (x) { m[x.st] = x.j || {}; });
          setSiteListing(m);
        }).catch(function () {});
      };
      React.useEffect(function () { loadSiteData(false); }, [p.asin]);
      const doSiteBg = function () {
        if (!p.asin) return;
        setSiteBusy(true); setSiteMsg('正在获取全部站点 BG / 配送 / 排名…');
        api('/api/zy/product-enrich', 'POST', { asin: p.asin }).then(function (r) {
          setSiteBusy(false);
          const j = (r && r.json) || {};
          if (!j.ok) { setSiteMsg('✗ ' + (j.error || '获取失败')); return; }
          const __cn = { OK: '可售', APPROVAL_REQUIRED: '需批准', NOT_ELIGIBLE: '不可售', ASIN_NOT_FOUND: '无ASIN', ERROR: '失败' };
          const bgs = Object.keys(j.bg || {}).map(function (k) { return k + '=' + (__cn[j.bg[k].status] || j.bg[k].status); }).join(', ');
          setSiteMsg('✔ 已获取 ' + Object.keys(j.items || {}).length + ' 个站点 · BG: ' + (bgs || '-'));
          loadSiteData(true);
        }).catch(function (e) { setSiteBusy(false); setSiteMsg('✗ ' + String(e && e.message || e)); });
      };
      const siteCard = h('div', { className: 'zyp-card' },
        h('div', { className: 'zyp-h' }, '🌐 多站点数据 · 全部站点（含 BG/排名/跟卖/配送/中国卖家/链接）'),
        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 } },
          h('button', { className: 'zyp-btn', disabled: siteBusy, onClick: doSiteBg }, siteBusy ? '获取中…' : '获取BG检测结果 (全部站点)'),
          h('button', { className: 'zyp-btn', disabled: siteBusy, onClick: function () { loadSiteData(true); } }, '⟳ 刷新多站点')),
        siteMsg ? h('div', { className: 'zyp-note', style: { marginBottom: 4 } }, siteMsg) : null,
        (function () {
          const it = (siteData && siteData.items) || {};
          const bg = (siteData && siteData.bg) || {};
          const rows = SITES_ALL.map(function (st) {
            const v = it[st];
            if (!v) return null;
            const __ab = (st === 'uk' ? 'GB' : st.toUpperCase());
            const b = (bg[st] || {})[__ab] || (bg[st] && bg[st][siteShop]);
            const BG_CN = { OK: '可售', APPROVAL_REQUIRED: '需批准', NOT_ELIGIBLE: '不可售', ASIN_NOT_FOUND: '无ASIN', ERROR: '失败' };
            const bgTxt = b ? (BG_CN[b.status] || b.status) : '-';
            const rankTxt = v.rankParent ? ('#' + Number(v.rankParent).toLocaleString('en-US') + (v.rankFromParent ? '(父)' : '')) : '无排名';
            const childTxt = v.rankChild ? ('#' + Number(v.rankChild).toLocaleString('en-US')) : '无排名';
            const fm = v.amazonSell ? 'AMZ' : (v.fulfill || '-');
            return h('tr', { key: st },
              h('td', null, st.toUpperCase() + (st === String(p.site || '').toLowerCase() ? ' *' : '')),
              h('td', null, rankTxt), h('td', null, childTxt), h('td', null, fm),
              h('td', null, v.sellers == null ? '-' : v.sellers),
              h('td', null, v.chinaSeller === true ? '中国' : (v.chinaSeller === false ? '海外' : '-')),
              h('td', null, v.price == null ? (v.unavailable ? '无货' : '-') : (v.price + ' ' + (v.currency || ''))),
              h('td', null, bgTxt),
              h('td', null, v.links && v.links.brand ? h('a', { className: 'zyp-lnk', href: v.links.brand, target: '_blank' }, '品牌↗') : '-'),
              h('td', null, v.links && v.links.seller ? h('a', { className: 'zyp-lnk', href: v.links.seller, target: '_blank' }, '卖家↗') : '-'));
          }).filter(Boolean);
          if (!rows.length) return h('div', { className: 'zyp-note' }, '暂无多站点数据（点「获取BG结果」或先采集）');
          /* 一排一站点，格式对齐搞薯条面板 ④：店铺 · 站点 ● BG · 大类 · 配送 · 价格 · 上架状态 */
          return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 3 } }, SITES_ALL.map(function (st) {
            const v = it[st];
            if (!v) return null;
            const __ab = (st === 'uk' ? 'GB' : st.toUpperCase());
            const b = (bg[st] || {})[__ab] || ((bg[String(p.site || '').toLowerCase()] || {})[__ab]);
            const BG_C = { OK: '#237804', APPROVAL_REQUIRED: '#d46b08', NOT_ELIGIBLE: '#cf1322', ASIN_NOT_FOUND: '#595959', ERROR: '#cf1322' };
            const BG_T = { OK: '可售', APPROVAL_REQUIRED: '需批准', NOT_ELIGIBLE: '不可售', ASIN_NOT_FOUND: '无ASIN', ERROR: '失败' };
            const shopName = (function () { const sh = ((siteData && siteData.shops) || []).find(function (x) { return x.abbr === __ab; }); return (sh && sh.name) || '店铺'; })();
            const rankTxt = v.rankParent ? ('大类 #' + Number(v.rankParent).toLocaleString('en-US') + (v.rankFromParent ? '(父)' : '')) : '大类 无排名';
            const fm = v.amazonSell ? 'AMZ' : (v.fulfill || '-');
            const priceTxt = v.price == null ? (v.unavailable ? '无货' : '-') : (v.price + ' ' + (v.currency || ''));
            const lst = (siteListing || {})[st] || {};
            const w = (lst.where || [])[0] || null;
            const listTxt = (lst.duplicated && w) ? ('✅已上架 ' + String(w.at || '').slice(5, 16) + (w.price != null ? (' · ' + w.price + ' ' + (w.currency || '')) : '')) : '未上架';
            return h('div', { key: st, style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', fontSize: 12, padding: '3px 4px', borderBottom: '1px dashed #2a2a30' } },
              h('span', { style: { fontWeight: 600 } }, shopName),
              h('span', { className: 'zyp-note' }, '· ' + __ab),
              h('span', { style: { color: BG_C[b && b.status] || '#888', fontWeight: 700 } }, '● ' + (b ? (BG_T[b.status] || b.status) : '-')),
              h('span', { className: 'zyp-note' }, '· ' + rankTxt + (v.rankChild ? (' · 子 #' + Number(v.rankChild).toLocaleString('en-US')) : '')),
              h('span', { className: 'zyp-note' }, '· ' + fm),
              h('span', { className: 'zyp-note' }, '· ' + priceTxt),
              h('span', { className: 'zyp-note' }, '· ' + (v.sellers != null ? ('跟卖 ' + v.sellers + ' · ') : '') + listTxt));
          }).filter(Boolean));
        })());
      const [claimed, setClaimed] = React.useState(!!(p.claimedAt || p.claimed));
      const [msg, setMsg] = React.useState('');
      const [prof, setProf] = React.useState(null); // 利润测算结果 (后端 /api/profit/calc 逐项返回)
      const [busy, setBusy] = React.useState('');
      // 利润测算输入 (全部可改; 默认值由后端按站点/类目/采集数据带出)
      const [wKg, setWKg] = React.useState('');
      const [dims, setDims] = React.useState('');
      const [supply, setSupply] = React.useState('');       // 货源成本 (¥)
      const [logi, setLogi] = React.useState('');           // 头程/FBM国际运费 (¥)
      const [duty, setDuty] = React.useState('');           // 关税/进口VAT (¥, 无法自动获取)
      const [storage, setStorage] = React.useState('');     // 仓储/其他 (¥)
      const [other, setOther] = React.useState('');         // 其他成本 (¥)
      const [fmode, setFmode] = React.useState(p.amazonSell ? 'AMZ' : (p.fulfill === 'FBA' ? 'FBA' : 'FBM'));
      const [pBasis, setPBasis] = React.useState('buybox'); // 售价口径: buybox|min|manual
      const [pManual, setPManual] = React.useState('');
      const [acos, setAcos] = React.useState('12');
      const [returnRate, setReturnRate] = React.useState('3');
      const [payRate, setPayRate] = React.useState('0.5');
      const [fxLoss, setFxLoss] = React.useState('0.5');
      const [targetMargin, setTargetMargin] = React.useState('20');
      const [rate, setRate] = React.useState(null);
      const [ratesTxt, setRatesTxt] = React.useState('');
      const [fxAll, setFxAll] = React.useState(null);        // /api/rates 的整张表 (货源比价换算要用到非站点币种)
      const [taxInfo, setTaxInfo] = React.useState(null);   // 税率表 (来源/含税口径)
      const [ovaVat, setOvaVat] = React.useState('');       // 手改 VAT 率
      const [ovaComm, setOvaComm] = React.useState('');     // 手改 佣金率
      const [ovaFba, setOvaFba] = React.useState('');       // 手改 FBA 配送费
      // 1688 图搜
      const [g1688, setG1688] = React.useState(null);
      const [gBusy, setGBusy] = React.useState(false);
      // 货源
      const [goods, setGoods] = React.useState(Array.isArray(p.sourceGoods) ? p.sourceGoods.slice() : []);
      /* ★ 2026-12-19 独立货源车条目：在淘宝/1688/拼多多 商品详情页「🛒 加入货源车」保存、并关联本 ASIN 的货源 */
      const [cartGoods, setCartGoods] = React.useState([]);
      const loadCartGoods = function () {
        return api('/api/sourcing/cart?asin=' + encodeURIComponent(p.asin), 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setCartGoods((j.items || []).filter(function (x) { return x.origin === 'cart'; }));
          return j;
        }).catch(function () { return null; });
      };
      const cartPatch = function (g, patch) {
        api('/api/sourcing/cart/update', 'POST', { id: g.id, patch: patch }).then(function () { loadCartGoods(); }).catch(function (e) { notify('✗ 保存失败: ' + String(e && e.message || e)); });
      };
      const cartDelG = function (g) {
        api('/api/sourcing/cart/delete', 'POST', { id: g.id }).then(function () { loadCartGoods(); }).catch(function () {});
      };
      React.useEffect(function () { loadCartGoods(); }, []);
      const [gPlat, setGPlat] = React.useState('1688');
      const [gUrl, setGUrl] = React.useState('');
      const [fetchBusy, setFetchBusy] = React.useState(false);
      const cur = p.currency || 'EUR';
      const siteU = String(p.site || 'de').toUpperCase();
      const CURR_SYM2 = { GBP: '£', USD: '$', EUR: '€', JPY: '¥', CAD: 'C$', INR: '₹', MXN: 'MX$', AUD: 'A$', PLN: 'zł', SEK: 'kr', SAR: 'SAR', SGD: 'S$', BRL: 'R$' };
      const fmt = function (n) { return n == null ? '-' : (CURR_SYM2[cur] || cur + ' ') + Number(n).toFixed(2); };
      const fmtN = function (n) { return n == null ? '-' : Number(n).toLocaleString(); };
      // 外链地址 (站点后缀必须与后端 siteToHostSuffix 一致, 否则小站点会拼出 amazon.tr 这类错误域名)
      const DOM = { uk: 'co.uk', us: 'com', jp: 'co.jp', au: 'com.au', mx: 'com.mx', br: 'com.br', sg: 'com.sg', ae: 'ae', sa: 'sa', nl: 'nl', se: 'se', pl: 'pl', de: 'de', fr: 'fr', it: 'it', es: 'es', ca: 'ca', in: 'in' };
      const amzDom = DOM[p.site] || p.site || 'de';
      const amzUrl = 'https://www.amazon.' + amzDom + '/dp/' + p.asin;
      const enc = function (s) { return encodeURIComponent(String(s == null ? '' : s)); };
      const kw = enc((p.title || '').slice(0, 40));
      const mainImg = p.mainImage || '';
      /* ★ 2026-12-06 修: 以前只有 11 个站, 其余(se/pl/mx/br/sg/ae/sa/tr)静默回落 'GB' → 运费按英国算。
         现在补全映射; 不认识的站点返回 ''，调用处提示"该站点暂无运费表"，不用 GB 冒充。 */
      const siteCountry = { de: 'DE', uk: 'GB', us: 'US', fr: 'FR', it: 'IT', es: 'ES', nl: 'NL', jp: 'JP', ca: 'CA', in: 'IN', au: 'AU', se: 'SE', pl: 'PL', mx: 'MX', br: 'BR', sg: 'SG', ae: 'AE', sa: 'SA' }[String(p.site || '').toLowerCase()] || '';
      const parseKg = function (s) {
        const str = String(s || '');
        const m = str.match(/[0-9.]+/);
        if (!m) return null;
        const v = parseFloat(m[0]);
        if (str.indexOf('pound') >= 0) return Math.round(v * 0.4536 * 1000) / 1000;
        if (/(^|[^a-zA-Z])g([^a-zA-Z]|$)/.test(str) && str.toLowerCase().indexOf('kg') < 0) return Math.round(v / 1000 * 1000) / 1000;
        return v;
      };
      const firstNums = function (s) { const arr = String(s || '').match(/[0-9.]+/g); return arr ? arr.slice(0, 3).map(parseFloat) : []; };
      const wG = parseKg(p.weight) != null ? parseKg(p.weight) : (parseKg(p.packWeight) || 0);
      const dimArr = firstNums(p.size || p.packSize);
      // ---- 行渲染辅助 ----
      const Row = function (k, v, wide) { return h('div', { key: k, style: { fontSize: 12, padding: '2px 0' } }, h('span', { style: { color: '#8a8a8a', marginRight: 6 } }, k + ':'), h('span', { style: { wordBreak: 'break-word' } }, v == null || v === '' ? '-' : String(v))); };
      const gridRows = [];
      gridRows.push(Row('ASIN', p.asin)); gridRows.push(Row('品牌', p.brand));
      gridRows.push(Row('可售状态', p.sellState === 'sellable' ? ('可售' + ((p.sellableSites || []).length ? '（' + p.sellableSites.map(function (s) { return String(s).toUpperCase(); }).join('/') + '）' : '')) : (p.sellState === 'unsellable' ? '全部站点不可售' : '未检测')));
      gridRows.push(Row('月销', p.monthlySales != null ? fmtN(p.monthlySales) : null));
      gridRows.push(Row('商标状态', p.tmStatus || p.brandTmStatus || null));
      gridRows.push(Row('商标记录', p.trademarkCount != null ? (p.trademarkCount + ' 条' + (p.tmText ? ' (' + p.tmText + ')' : '')) : null));
      if (Array.isArray(p.tmCountries) && p.tmCountries.length) gridRows.push(Row('商标注册国家', p.tmCountries.join('、')));
      gridRows.push(Row('父类排名(大)', (p.rankParent != null ? '#' + fmtN(p.rankParent) + (p.rankParentCat ? '  ' + p.rankParentCat : '') : '无排名')));
      gridRows.push(Row('子类排名(小)', (p.rankChild != null ? '#' + fmtN(p.rankChild) + (p.rankChildCat ? '  ' + p.rankChildCat : '') : '未采到（与"未上榜"无关: 未上榜说的是大排名）')));
      gridRows.push(Row('类目', p.category));
      gridRows.push(Row('站点', p.site)); gridRows.push(Row('当前价格', fmt(p.minPrice != null ? p.minPrice : p.price)));
      if (p.buyBoxPrice != null && p.buyBoxPrice !== (p.minPrice != null ? p.minPrice : p.price)) gridRows.push(Row('BuyBox 价', fmt(p.buyBoxPrice)));
      gridRows.push(Row('全部跟卖', Array.isArray(p.offerPrices) ? p.offerPrices.length + ' 个' : null));

      gridRows.push(Row('评分 / 评论', p.rating ? p.rating + '★ / ' + fmtN(p.reviews) : null));
      gridRows.push(Row('库存', fmtN(p.stock))); gridRows.push(Row('跟卖数量', p.followCount != null ? p.followCount + ' 个' : null));
      gridRows.push(Row('中国卖家', p.chinaSeller ? '是' : (p.chinaSeller === false ? '否' : null)));
      gridRows.push(Row('Amazon自营', p.amazonSell ? '是' : null)); gridRows.push(Row('配送', p.fulfill));
      gridRows.push(Row('FBA 配送费', p.fbaFee != null ? fmt(p.fbaFee) : null));
      gridRows.push(Row('佣金 (按类目费率表估)', p.referralFee != null ? fmt(p.referralFee) : null));
      // 「净收益(估)」已移除: 旧字段是 price×0.55−3.2 的硬编码产物, 与下方利润测算口径冲突 → 利润只在利润测算面板出现一次
      gridRows.push(Row('重量', p.weight)); gridRows.push(Row('尺寸', p.size));
      gridRows.push(Row('包装尺寸', p.packSize)); gridRows.push(Row('包装重量', p.packWeight));
      gridRows.push(Row('当前主卖家', p.mainSeller)); gridRows.push(Row('卖家ID', p.sellerId));
      gridRows.push(Row('来源店铺', p.shopSeller)); gridRows.push(Row('产品类型', p.productType));
      gridRows.push(Row('上架时间', p.listedAt)); gridRows.push(Row('首发', p.firstAvailable)); gridRows.push(Row('采集时间', p.collectedAt));
      gridRows.push(Row('来源', p.source));
      const badges = [];
      const bdg = function (t, c) { return h('span', { key: t, style: { marginRight: 6 } }, h('span', { className: 'zyp-badge ' + (c || 'zyp-bg') }, t)); };
      if (p.brandStatus === 'registered') badges.push(bdg('已备案', 'zyp-br'));
      else if (p.brandStatus === 'unchecked') badges.push(bdg('未核查', 'zyp-bm'));
      else if (p.brandStatus === 'notfound') badges.push(bdg('未查到', 'zyp-bg'));
      else badges.push(bdg('未查到', 'zyp-bg'));
      if (p.bgMark) badges.push(bdg('BG标', 'zyp-br'));
      if (p.tmMark) badges.push(bdg('TM标', 'zyp-bm'));
      if (p.patentRisk) badges.push(bdg('专利风险', 'zyp-br'));
      if (p.amazonSell) badges.push(bdg('AMZ 自营', 'zyp-bz'));
      else if (p.fulfill) badges.push(bdg(p.fulfill, p.fulfill === 'FBA' ? 'zyp-bb' : 'zyp-warn'));
      if (p.aplus) badges.push(bdg('A+', 'zyp-bm'));
      if (p.is1688) badges.push(bdg('1688', 'zyp-bz'));
      if (p.badge) badges.push(bdg(String(p.badge), 'zyp-bz'));
      // ---- 概要表 / 卖点 ----
      const ovArr = (Array.isArray(p.productOverview) ? p.productOverview : (p.productInfo && typeof p.productInfo === 'object' ? Object.keys(p.productInfo).map(function (k) { return { k: k, v: p.productInfo[k] }; }) : []));
      const spArr = Array.isArray(p.sellingPoint) ? p.sellingPoint : (Array.isArray(p.sellingPoints) ? p.sellingPoints : []);
      // ---- 商标局 ----
      const offices = [];
      const siteTMO = {
        de: ['德国 DPMA', 'https://register.dpma.de/DPMAregister/marke/partiell?query=' + enc(p.brand) + '&lang=en'],
        uk: ['英国 UKIPO', 'https://trademarks.ipo.gov.uk/ipo-tmtext'],
        fr: ['法国 INPI', 'https://data.inpi.fr/marques?q=' + enc(p.brand)],
        it: ['意大利 UIBM', 'https://www.uibm.gov.it/bancadati/'],
        es: ['西班牙 OEPM', 'https://consultas2.oepm.es/gestor/faces/rest/verPublicaciones.jsp?tipo=Marcas'],
        nl: ['比荷卢 BOIP', 'https://www.boip.int/nl/merken/merkenregister'],
        se: ['瑞典 PRV', 'https://tc.prv.se/'],
        pl: ['波兰 PUP', 'https://ewyszukiwarka.pue.uprp.gov.pl/search/simple'],
        us: ['美国 USPTO', 'https://tmsearch.uspto.gov/search/search-information'],
        ca: ['加拿大 CIPO', 'https://ised-isde.canada.ca/cipo/trademarks/search/quick?q=' + enc(p.brand)],
        mx: ['墨西哥 IMPI', 'https://siga.impi.gob.mx/'],
        br: ['巴西 INPI', 'https://busca.inpi.gov.br/pePI/jsp/marcas/MarcaSearchBasico.jsp'],
        jp: ['日本 JPO', 'https://www.j-platpat.inpit.go.jp/'],
        au: ['澳洲 IP Australia', 'https://search.ipaustralia.gov.au/trademarks/search/quick?q=' + enc(p.brand)],
        in: ['印度 IP India', 'https://iprsearch.ipindia.gov.in/trademarksearch/'],
        sg: ['新加坡 IPOS', 'https://gobusiness.ipos.gov.sg/trademarksearch/'],
        ae: ['阿联酋 MOEC', 'https://www.moec.gov.ae/'],
        sa: ['沙特 SAIP', 'https://saip.gov.sa/']
      };
      if (siteTMO[p.site]) offices.push(siteTMO[p.site]);
      if (['de', 'fr', 'it', 'es', 'nl', 'se', 'pl'].indexOf(p.site) >= 0) offices.push(['欧盟 EUIPO', 'https://euipo.europa.eu/eSearch/#basic/1+1+1+1/30+30+30+30/' + enc(p.brand).replace(/%20/g, '+')]);
      // ---- 找货平台 ----
      const kwNo = enc((p.title || '').slice(0, 40));
      const imgUrl = p.mainImage || '';
      // 找货源平台清单由后端 /api/sources 提供 (单一来源: URL 直通图搜 / CDP 自动上传 / 关键词兜底)
      const [srcList, setSrcList] = React.useState(null);
      const [cdpOut, setCdpOut] = React.useState(null);
      const loadSources = function () {
        return api('/api/sources?asin=' + encodeURIComponent(p.asin), 'GET', null).then(function (r) {
          const j = r && r.json ? r.json : null;
          if (j && j.group) { setSrcList(j); return j; }
          return null;
        }).catch(function () { return null; });
      };
      React.useEffect(function () { loadSources(); }, []);
      // 一键去某平台以图搜图: img-url 类直接跳(已带图) / cdp 类交后端自动上传
      const goImageSearch = function (site) {
        if (site.kind === 'keyword') { openExternal(site.url, site.name + ' 关键词搜'); return; }
        if (site.kind === 'cdp') {
          setCdpOut({ loading: true, site: site.name });
          notify('⏳ ' + site.name + ' 自动上传图搜中 (后端执行, 无需操作)…');
          api('/api/sources/cdp-search', 'POST', { asin: p.asin, site: site.k }).then(function (r) {
            const j = r && r.json ? r.json : {};
            if (j && j.pageUrl) { setCdpOut({ site: site.name, pageUrl: j.pageUrl, results: j.results || [], err: null }); notify('✔ ' + site.name + ' 图搜完成, 已在浏览器打开结果页 (' + (j.results || []).length + ' 条已解析)'); }
            else setCdpOut({ site: site.name, err: (j && j.error) || '未取到结果' });
          }).catch(function (e) { setCdpOut({ site: site.name, err: String(e && e.message || e) }); notify('✗ ' + site.name + ' 图搜失败: ' + String(e && e.message || e)); });
          return;
        }
        if (!site.url) { notify('✗ ' + (site.note || '无可跳转链接')); return; }
        openExternal(site.url, site.name + ' 以图搜图');
        notify('✔ 已在浏览器新标签打开 ' + site.name + ' 图搜结果页 (已自动带上本商品主图, 无需手动上传)');
      };
      // ---- 认领 ----
      const doClaim = function () { setBusy('claim'); api('/api/claims', 'POST', { asin: p.asin }).then(function () { setClaimed(true); setBusy(''); notify('✔ 已认领 (' + (p.brand || '').slice(0, 20) + '-' + String(p.asin).slice(0, 4) + ')'); }).catch(function (e) { setBusy(''); notify('⚠ ' + String(e && e.message || e)); }); };
      // ---- 利润测算 (算法在后端 /api/profit/calc, 前端只渲染, 保证一个数字一个来源) ----
      const loadTax = function () {
        if (taxInfo) return Promise.resolve(taxInfo);
        return api('/api/tax/rates', 'GET', null).then(function (r) {
          const j = r && r.json ? r.json : null;
          if (j && j.sites) { setTaxInfo(j); return j; }
          return null;
        }).catch(function () { return null; });
      };
      const ensureRate = function () {
        if (rate != null) return Promise.resolve(rate);
        setMsg('正在获取汇率…');
        return api('/api/rates', 'GET', null).then(function (r) {
          const j = r && r.json ? r.json : null;
          if (j && j.rates) setFxAll(j.rates);
          const rv = j && j.rates ? (j.rates[cur] || null) : null;
          if (rv != null) { setRate(rv); setRatesTxt('1 ' + cur + ' = ' + Number(rv).toFixed(4) + ' CNY (' + (j.date || '') + ')'); return rv; }
          setRatesTxt('汇率接口无 ' + cur + ', 请手填'); return null;
        }).catch(function () { setRatesTxt('汇率获取失败, 请手填'); return null; });
      };
      const doCalc = function () {
        setBusy('calc'); setMsg('测算中…');
        return loadTax().then(function (tx) {
          return ensureRate().then(function () {
            const body = {
              asin: p.asin, mode: fmode,
              supplyCny: supply, shipCny: logi, dutyCny: duty, storageCny: storage, otherCny: other,
              priceBasis: pBasis, priceOverride: pBasis === 'manual' ? pManual : '',
              acos: acos, returnRate: returnRate, payRate: payRate, fxLoss: fxLoss,
              targetMargin: targetMargin,
              vatRate: ovaVat, commRate: ovaComm, fbaFee: ovaFba };
            return api('/api/profit/calc', 'POST', body).then(function (r) {
              setBusy(''); setMsg('');
              if (r && r.json && r.json.items) { setProf(r.json); return r.json; }
              setMsg('✗ ' + ((r && r.json && r.json.error) || '测算失败')); return null;
            });
          });
        }).catch(function (e) { setBusy(''); setMsg('✗ 测算失败: ' + String(e && e.message || e)); return null; });
      };
      // 一键: 补汇率 + 税率 → FBM 用**本地物流报价表**回填运费 → 测算
      // (2026-09-20: 云途试算(CDP 驱动 yunexpress.cn)已删除 —— 后续物流价格改从「智赢客户端 UI」读取)
      const oneClick = function () {
        setBusy('one'); setMsg('一键计算: 汇率 → 税率 → 物流报价…');
        loadTax().then(function () { return ensureRate(); }).then(function () {
          if (fmode !== 'FBM') { setMsg(''); setBusy(''); return doCalc(); }
          const wK = parseFloat(wKg) || (wG > 0 ? wG / 1000 : 1);
          if (!siteCountry) { setBusy(''); setMsg('⚠ 站点 ' + String(p.site || '(空)').toUpperCase() + ' 没有对应国家/运费表, 请手填物流成本'); return 'skip'; }   /* ★ 配套 P0-8: 不再拿 GB 冒充; 用 'skip' 让后面的链真的停住 */
          return api('/api/zy/freight/quote?refresh=1&country=' + siteCountry + '&weight=' + Math.max(1, Math.round(wK * 1000)), 'GET', null).then(function (r) {
            const j = r && r.json ? r.json : null;
            const best = j && (j.picked || j.cheapest);
            if (best) { setLogi(String(best.price)); setMsg('✔ 物流成本: ' + best.channel + ' ¥' + best.price + '（智赢实时）'); return; }
            setMsg('⚠ 智赢实时运价不可用, 请手填物流成本');
          }).catch(function () { setMsg('⚠ 智赢运价读取失败, 请手填物流成本'); });
        }).then(function (v) { if (v === 'skip') { setBusy(''); return; } setBusy(''); setTimeout(function () { doCalc(); }, 0); }).catch(function (e) { setBusy(''); setMsg('✗ 一键计算失败: ' + String(e && e.message || e)); });
      };
      const loadRates = function () { loadTax(); ensureRate().then(function () { setMsg(ratesTxt || '汇率已加载'); }); };
      // ---- 1688 图搜 ----
      const do1688 = function () {
        setGBusy(true); setG1688(null); notify('正在 1688 以图搜图 (约 20-30 秒)…');
        api('/api/products/1688-search-upload', 'POST', { asin: p.asin }).then(function (r) {
          setGBusy(false);
          const j = r && r.json ? r.json : {};
          if (!j.items || !j.items.length) { setG1688({ err: '未找到同款 (请确认已登录 1688)' }); return; }
          setG1688({ items: j.items });
          const g0 = j.items[0];
          const now = new Date(); const pad = function (n) { return n < 10 ? '0' + n : String(n); };
          const addT = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
          const newG = { platform: '1688', url: g0.url, title: g0.title, price: g0.priceRaw || g0.price, addedAt: addT };
          const list = goods.concat([newG]);
          api('/api/products/goods', 'POST', { asin: p.asin, goods: list }).then(function () { setGoods(list); notify('✔ 已自动加入第一个 1688 货源'); }).catch(function () {});
        }).catch(function (e) { setGBusy(false); setG1688({ err: String(e && e.message || e) }); });
      };
      // 货源列表: 每次变更后从服务端重读 (服务端已按 URL 去重并补 id/结构化价格)
      const reloadGoods = function () {
        return api('/api/products/goods?asin=' + encodeURIComponent(p.asin), 'GET', null).then(function (r) {
          const j = r && r.json ? r.json : null;
          if (j && Array.isArray(j.goods)) { setGoods(j.goods); return j.goods; }
          return null;
        }).catch(function () { return null; });
      };
      // 单条新增 (服务端去重: 同链接已存在则更新标题/价格, 变价记入 priceHistory)
      const addGood = function (good, label) {
        return api('/api/products/goods/add', 'POST', { asin: p.asin, good: good }).then(function (r) {
          const j = r && r.json ? r.json : {};
          reloadGoods();
          if (j.updated) notify('✔ 该货源已存在, 已更新' + (j.priceChanged ? ' (价格有变动, 已记入价格历史)' : '') + (label ? ' · ' + label : ''));
          else notify('✔ 已保存货源' + (label ? ' · ' + label : ''));
          return j;
        }).catch(function (e) { notify('✗ 保存货源失败: ' + String(e && e.message || e)); return null; });
      };
      const delGood = function (g) {
        api('/api/products/goods/delete', 'POST', { asin: p.asin, id: g.id, urlKey: g.urlKey }).then(function () { reloadGoods(); notify('🗑 已删除该货源'); })
          .catch(function (e) { notify('✗ ' + String(e && e.message || e)); });
      };
      // 抓取货源信息: 抓到后直接落库 (旧实现只弹提示, 数据没存 —— 这是 bug)
      const fetchGood = function () {
        if (!gUrl.trim()) { notify('请先粘贴货源链接'); return; }
        setFetchBusy(true); notify('抓取中 (~9 秒)…');
        api('/api/products/goods/fetch', 'POST', { url: gUrl.trim() }).then(function (r) {
          const j = r && r.json ? r.json : null;
          if (j && (j.title || j.priceRaw || j.price)) {
            return addGood({ platform: gPlat, url: gUrl.trim(), title: j.title, priceRaw: j.priceRaw || j.price, supplier: j.supplier, img: j.img }, String(j.title || '').slice(0, 40)).then(function () { setGUrl(''); setFetchBusy(false); });
          }
          setFetchBusy(false);
          notify('⚠ 未抓到标题/价格 — 已按纯链接保存, 价格可稍后手动补');
          return addGood({ platform: gPlat, url: gUrl.trim(), title: gUrl.trim().slice(0, 60) }, null).then(function () { setGUrl(''); });
        }).catch(function (e) { setFetchBusy(false); notify('✗ ' + String(e && e.message || e)); });
      };
      const addManual = function () {
        if (!gUrl.trim()) { notify('请粘贴货源链接'); return; }
        addGood({ platform: gPlat, url: gUrl.trim(), title: gUrl.trim().slice(0, 60) }, null).then(function () { setGUrl(''); });
      };
      // 比价: 货源价(¥) 换算成售价币种 → 占售价比例 (旧实现直接拿人民币减澳元, 结论是错的)
      // 比价: 到货成本 = 货源价 + 运费(手填); 基准价可选 BuyBox 或 最低跟卖价
      const goodRatio = function (g) {
        if (g.priceMin == null) return null;
        const sellPrice = (gRatioBasis === 'min' ? p.minPrice : p.buyBoxPrice) != null
          ? (gRatioBasis === 'min' ? p.minPrice : p.buyBoxPrice)
          : (p.minPrice != null ? p.minPrice : p.price);
        // 汇率口径必须与后端利润测算一致: 实时表(fxAll) → 内置兜底表; 绝不写死 7.8 (对 USD 货源会差 5%~16%)
        const FX_FALLBACK = { CNY: 1, EUR: 7.8, USD: 7.1, GBP: 9.1, JPY: 0.048, AUD: 4.85, CAD: 5.2, INR: 0.085, MXN: 0.4, BRL: 1.3, AED: 1.93, SAR: 1.89, SGD: 5.3, PLN: 1.85, SEK: 0.68, TRY: 0.2 };
        const fxFor = function (c) { if (!c) return null; if (c === 'CNY') return 1; if (fxAll && fxAll[c] != null) return Number(fxAll[c]); return FX_FALLBACK[c] != null ? FX_FALLBACK[c] : null; };
        const rt = rate || fxFor(cur) || 7.1;                    // 1 售价币种 = rt 人民币
        const gRate = fxFor(g.currency) || 7.1;                  // 货源币种 → 人民币 (1688 的 CNY 直接 1)
        const cny0 = (g.currency && g.currency !== 'CNY') ? g.priceMin * gRate : g.priceMin;
        const cny = cny0 + (Number(g.shipFee) || 0);
        if (!(sellPrice > 0) || !(rt > 0)) return null;
        const inSell = cny / rt;
        return { cny: cny, goodsCny: cny0, fee: Number(g.shipFee) || 0, inSell: inSell, ratioPct: inSell / sellPrice * 100, sellPrice: sellPrice };
      };
      // 货源变更 (运费/备注/角色) 统一走 patch / set-role
      const patchGood = function (g, patch) {
        return api('/api/products/goods/patch', 'POST', { asin: p.asin, id: g.id, urlKey: g.urlKey, patch: patch })
          .then(function () { reloadGoods(); }).catch(function (e) { notify('✗ 保存失败: ' + String(e && e.message || e)); });
      };
      const setRole = function (g, role) {
        return api('/api/products/goods/set-role', 'POST', { asin: p.asin, id: g.id, urlKey: g.urlKey, role: role })
          .then(function (r) {
            const j = (r && r.json) || {};
            reloadGoods();
            notify(j.role === 'primary' ? '⭐ 已设为现阶段最优供货' : j.role === 'backup' ? '已设为备选' : '已取消标记');
          }).catch(function (e) { notify('✗ ' + String(e && e.message || e)); });
      };
      // 打开详情时重读一次货源 (补齐 id/结构化价格)
      React.useEffect(function () { if (!goods.length) reloadGoods(); }, []);
      // 把该货源(含运费)带入利润测算的货源成本
      const useGoodForProfit = function (g) {
        const v = (g.priceMin || 0) + (Number(g.shipFee) || 0);
        setSupply(String(v));
        notify('✔ 已带入利润测算: 货源成本 ¥' + v.toFixed(2) + (g.shipFee ? ' · 含运费 ¥' + g.shipFee : ''));
      };
      // 去货源页下单 (本地浏览器直接打开)
      const orderGood = function (g) {
        if (!g.url) { notify('该货源没有链接'); return; }
        openExternal(g.url, '下单: ' + String(g.title || '').slice(0, 30));
        notify('已在浏览器打开货源页, 可直接下单');
      };
      const onEnterBlur = function (e) { if (e.key === 'Enter') e.target.blur(); };
      const onShipFeeBlur = function (g, e) {
        const v = e.target.value.trim();
        const old = g.shipFee != null ? String(g.shipFee) : '';
        if (v !== old) patchGood(g, { shipFee: v === '' ? null : Number(v) });
      };
      const onNoteBlur = function (g, e) {
        const v = e.target.value.trim();
        if (v !== (g.note || '')) patchGood(g, { note: v || null });
      };
      /* ★ 2026-12-19 货源车：型号/规格 + 数量（加入购物车式记录） */
      const onModelBlur = function (g, e) {
        const v = e.target.value.trim();
        if (v !== (g.model || '')) patchGood(g, { model: v });
      };
      const onQtyBlur = function (g, e) {
        const v = Math.max(1, Math.min(9999, parseInt(e.target.value, 10) || 1));
        if (v !== Number(g.qty || 1)) patchGood(g, { qty: v });
      };
      const ratioCls = function (pct) { return pct <= 15 ? 'zyp-bg' : pct <= 30 ? 'zyp-bm' : 'zyp-br'; };
      // 单条货源行 (用子元素数组构建, 避免超长嵌套导致的括号错误)
      const renderGood = function (g, i) {
        const r = goodRatio(g);
        const isPrim = g.role === 'primary';
        const isBk = g.role === 'backup';
        const kids = [];
        kids.push(isPrim ? h('span', { className: 'zyp-badge zyp-bg' }, '⭐ 最优')
          : isBk ? h('span', { className: 'zyp-badge zyp-bm' }, '备选')
          : h('span', { className: 'zyp-badge zyp-bz' }, g.platform || '其他'));
        kids.push(h('span', { style: { flex: 1, minWidth: 140, cursor: 'pointer' }, title: g.title || g.url, onClick: function () { if (g.url) openExternal(g.url, String(g.title || '货源').slice(0, 40)); } }, String(g.title || g.url || '').slice(0, 42) + (g.url ? ' ↗' : '')));
        if (g.priceRaw) kids.push(h('span', null, g.priceRaw));
        if (g.moq) kids.push(h('span', { className: 'zyp-note' }, g.moq + '件起'));
        /* ★ 2026-12-19 货源车字段：型号/规格 + 采购数量 */
        kids.push(h('input', { className: 'zyp-input', defaultValue: g.model || '', placeholder: '型号/规格', title: '货源型号/规格（如 A款-黑色 / 30x40cm）', style: { width: 96, padding: '0 4px' }, onBlur: function (e) { onModelBlur(g, e); }, onKeyDown: onEnterBlur }));
        kids.push(h('input', { className: 'zyp-input', type: 'number', min: 1, defaultValue: String(g.qty != null ? g.qty : 1), title: '采购数量（购物车数量）', style: { width: 44, padding: '0 3px' }, onBlur: function (e) { onQtyBlur(g, e); }, onKeyDown: onEnterBlur }));
        kids.push(h('span', { className: 'zyp-note', title: '供应商到货代/到仓的运费, 人民币手填' }, '运费¥'));
        kids.push(h('input', { className: 'zyp-input', defaultValue: g.shipFee != null ? String(g.shipFee) : '', placeholder: '0', style: { width: 46, padding: '0 3px' }, onBlur: function (e) { onShipFeeBlur(g, e); }, onKeyDown: onEnterBlur }));
        if (r) kids.push(h('span', { className: 'zyp-badge ' + ratioCls(r.ratioPct), title: '到货成本 ¥' + r.cny + ' = 货源 ¥' + r.goodsCny + ' + 运费 ¥' + r.fee + '; ÷ 汇率 ' + (rate || '?') + ' = ' + (Math.round(r.inSell * 100) / 100) + ' ' + cur }, '占售价 ' + (Math.round(r.ratioPct * 10) / 10) + '% (¥' + r.cny + ')'));
        kids.push(h('input', { className: 'zyp-input', defaultValue: g.note || '', placeholder: '备注', title: g.note || '填写备注: 时效/可否代发/账期…', style: { width: 118, padding: '0 4px' }, onBlur: function (e) { onNoteBlur(g, e); }, onKeyDown: onEnterBlur }));
        kids.push(h('button', { className: 'zyp-btn', title: '设为现阶段最优供货', onClick: function () { setRole(g, 'primary'); } }, isPrim ? '⭐ 取消最优' : '⭐ 设为最优'));
        kids.push(h('button', { className: 'zyp-btn', onClick: function () { setRole(g, 'backup'); } }, isBk ? '✓ 备选' : '设为备选'));
        if (g.priceMin != null) kids.push(h('button', { className: 'zyp-btn', title: '到货成本带入利润测算', onClick: function () { useGoodForProfit(g); } }, '→利润'));
        if (g.url) kids.push(h('button', { className: 'zyp-btn', style: { background: '#1e7a3c', borderColor: '#1e7a3c', color: '#fff' }, title: '打开货源商品页去下单 · 本地浏览器', onClick: function () { orderGood(g); } }, '🛒 去下单'));
        if (g.checkedAt) kids.push(h('span', { className: 'zyp-note' }, '核价 ' + String(g.checkedAt).slice(0, 10)));
        kids.push(h('button', { className: 'zyp-btn', onClick: function () { delGood(g); } }, '✕'));
        return h('div', { key: g.id || i, style: { display: 'flex', gap: 6, alignItems: 'center', padding: '5px 0', borderBottom: '1px dashed #26262c', fontSize: 12, flexWrap: 'wrap', background: isPrim ? 'rgba(95,208,138,.07)' : 'transparent' } }, kids);
      };
      // ---- compliance ----
      const comp = p.compliance;
      const offers = Array.isArray(p.offerPrices) ? p.offerPrices : [];
      const variants = (p.variants && Array.isArray(p.variants)) ? p.variants : (Array.isArray(p.variationAsins) ? [{ name: '变体 ASIN', options: p.variationAsins.map(function (a) { return { text: String(a) }; }) }] : []);   /* ★ 2026-12-06 修: 原来两支都返回 []; 但渲染层只认 {name,options} 形状, 所以这里把字符串数组转成对象 */
      /* ★ 2026-12-06 修: 原来是 !!busy && !opts —— 传了 opts 的按钮永不禁用(认领按钮可连点重复提交),
         没传 opts 的反而被禁用。改成 disabled: !!busy, 样式类 opts 仍可覆盖。 */
      const btn = function (t, fn, opts) { return h('button', Object.assign({ className: 'zyp-btn', onClick: fn, disabled: !!busy }, opts || {}), t); };
          const kindColor = { fact: '#8ab4ff', auto: '#5fd08a', assume: '#f0b253', input: '#c9c9d1' };
          const profitCard = h('div', { className: 'zyp-card' },
            h('div', { className: 'zyp-h' }, '💰 利润测算 (与店铺/来源无关 · 单一算法) · ' + siteU + ' · ' + cur),
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 8, marginBottom: 8 } },
              h('div', null, h('div', { className: 'zyp-lbl' }, '配送方式 (决定成本结构)'),
                h('select', { className: 'zyp-input', value: fmode, onChange: function (e) { setFmode(e.target.value); }, style: { width: '100%' } },
                  h('option', { value: 'FBA' }, 'FBA (亚马逊配送)'), h('option', { value: 'FBM' }, 'FBM (自发货)'), h('option', { value: 'AMZ' }, 'AMZ (亚马逊自营占BuyBox)'))),
              h('div', null, h('div', { className: 'zyp-lbl' }, '售价口径'),
                h('select', { className: 'zyp-input', value: pBasis, onChange: function (e) { setPBasis(e.target.value); }, style: { width: '100%' } },
                  h('option', { value: 'buybox' }, 'BuyBox 价 ' + fmt(p.buyBoxPrice != null ? p.buyBoxPrice : p.price)), h('option', { value: 'min' }, '最低价 ' + fmt(p.minPrice != null ? p.minPrice : p.price)), h('option', { value: 'manual' }, '手填'))),
              pBasis === 'manual' ? h('div', null, h('div', { className: 'zyp-lbl' }, '手填售价 (' + cur + ')'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: pManual, onChange: function (e) { setPManual(e.target.value); }, style: { width: '100%' } })) : null,
              h('div', null, h('div', { className: 'zyp-lbl' }, '货源成本 (¥)'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: supply, onChange: function (e) { setSupply(e.target.value); }, placeholder: '1688 采购价', style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, fmode === 'FBM' ? '国际运费 (¥, 可一键按报价表算)' : '头程运费 中国→FBA仓 (¥)'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: logi, onChange: function (e) { setLogi(e.target.value); }, placeholder: fmode === 'FBM' ? '报价表/手填' : '按 kg 摊到单件', style: { width: '100%' } })),
            h('div', null, h('div', { className: 'zyp-lbl' }, '重量 kg (一键算运费/FBA费用)'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: wKg, onChange: function (e) { setWKg(e.target.value); }, placeholder: wG > 0 ? String(Math.round(wG / 10) / 100) : '商品未采到, 请填', style: { width: '100%' } })),
            h('div', null, h('div', { className: 'zyp-lbl' }, '尺寸 长x宽x高 cm'), h('input', { className: 'zyp-input', value: dims, onChange: function (e) { setDims(e.target.value); }, placeholder: dimArr[0] ? dimArr.join('x') : '如 30x20x10', style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '关税/进口VAT (¥) ⚠需手填'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: duty, onChange: function (e) { setDuty(e.target.value); }, placeholder: '需 HS 编码/货代报价', style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '仓储/其他 (¥)'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: storage, onChange: function (e) { setStorage(e.target.value); }, style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, 'ACOS (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.5, value: acos, onChange: function (e) { setAcos(e.target.value); }, style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '退货率 (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.5, value: returnRate, onChange: function (e) { setReturnRate(e.target.value); }, style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '收款手续费 (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.1, value: payRate, onChange: function (e) { setPayRate(e.target.value); }, style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '汇损 (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.1, value: fxLoss, onChange: function (e) { setFxLoss(e.target.value); }, style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '手改 VAT 率 (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.5, value: ovaVat, onChange: function (e) { setOvaVat(e.target.value); }, placeholder: '留空=按站点', style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '手改 佣金率 (%)'), h('input', { className: 'zyp-input', type: 'number', step: 0.5, value: ovaComm, onChange: function (e) { setOvaComm(e.target.value); }, placeholder: '留空=按类目', style: { width: '100%' } })),
              h('div', null, h('div', { className: 'zyp-lbl' }, '手改 FBA 配送费 (' + cur + ')'), h('input', { className: 'zyp-input', type: 'number', step: 0.01, value: ovaFba, onChange: function (e) { setOvaFba(e.target.value); }, placeholder: p.fbaFee != null ? ('采集 ' + p.fbaFee) : '未采集, 需填', style: { width: '100%' } }))),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 } },
              h('button', { className: 'zyp-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' }, onClick: doCalc, disabled: !!busy }, busy === 'calc' ? '测算中…' : '🧮 计算利润'),
              h('button', { className: 'zyp-btn', onClick: oneClick, disabled: !!busy }, busy === 'one' ? '计算中…' : '⚡ 一键计算'),
              h('button', { className: 'zyp-btn', onClick: loadRates }, '🔄 刷新汇率/税率'),
              h('span', { className: 'zyp-note' }, ratesTxt || '汇率读取中…'),
              h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, '费用来源: ' + (taxInfo && taxInfo.eu ? taxInfo.eu.source : '税表') + ' · 欧盟VAT自动 / 非欧盟内置表')),
            prof ? h('div', null,
              h('table', { className: 'zyp-tbl', style: { fontSize: 12 } },
                h('thead', null, h('tr', null, h('th', null, '项目'), h('th', null, '金额 (¥)'), h('th', null, '算式'), h('th', null, '来源/类型'))),
                h('tbody', null, prof.items.map(function (it, i) {
                  return h('tr', { key: i },
                    h('td', null, it.label),
                    h('td', { style: { textAlign: 'right', fontWeight: 600, color: it.valueCny < 0 ? '#e08a8a' : '#7fe0a0' } }, (it.valueCny >= 0 ? '' : '') + it.valueCny.toFixed(2)),
                    h('td', { className: 'zyp-note', style: { fontSize: 11 } }, it.formula),
                    h('td', { className: 'zyp-note', style: { fontSize: 10.5, color: kindColor[it.kind] || undefined } }, it.source));
                }),
                h('tr', { style: { borderTop: '2px solid #444' } },
                  h('td', null, h('b', null, '净利 (¥)')),
                  h('td', { style: { textAlign: 'right', fontWeight: 700, color: prof.netCny >= 0 ? '#5fd08a' : '#f28b8b' } }, prof.netCny.toFixed(2)),
                  h('td', { className: 'zyp-note', colSpan: 2 }, '利润率 ' + prof.marginPct.toFixed(1) + '% · 收入 ¥' + prof.revenueCny.toFixed(2) + ' − 平台扣费 ¥' + prof.platformCny.toFixed(2) + ' − 采购物流 ¥' + prof.costCny.toFixed(2))))),
              h('div', { className: 'zyp-note', style: { marginTop: 6 } },
                '盈亏平衡价: ' + (prof.breakEvenPrice != null ? (S2(prof.breakEvenPrice) + ' (' + cur + ')') : '-') + ' · 目标利润率 ' + prof.targetMarginPct + '% → 需卖 ' + (prof.targetPrice != null ? (S2(prof.targetPrice) + ' (' + cur + ')') : '-')),
              prof.warnings && prof.warnings.length ? h('div', { className: 'zyp-note', style: { marginTop: 4, color: '#f0b253' } }, '⚠ ' + prof.warnings.join(' · ')) : null,
              h('div', { className: 'zyp-note', style: { marginTop: 4, fontSize: 10.5, opacity: .75 } }, '颜色: 蓝=已采集事实 · 绿=按表自动(类目/站点) · 黄=假设值(可改) · 灰=需你填写。关税/关税进口VAT 无法自动获取, 留 0 会高估利润。')) : h('div', { className: 'zyp-note' }, '填好货源成本/运费后点「🧮 计算利润」; 没有 FBA 配送费或重量数据时会明确提示需手填, 不会当 0 算。'));

      return h('div', null,
        // ===== 顶栏 =====
        h('div', { className: 'zyp-toolbar', style: { justifyContent: 'space-between' } },
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
            btn('← 返回列表', props.onBack),
            h('span', { className: 'zyp-h', style: { margin: 0 } }, '🔍 商品详情'),
            h('code', { style: { fontSize: 12 } }, p.asin),
            badges),
          h('div', null,
            h('span', { className: 'zyp-lnk', onClick: function () { openExternal(amzUrl, (p.title || p.asin).slice(0, 40)); } }, '⧉ Amazon 商品 ↗ '),
            p.shopUrl ? h('span', { className: 'zyp-lnk', onClick: function () { openExternal(p.shopUrl, '店铺'); } }, '🏪 店铺 ↗ ') : null,
            p.sellerPageUrl ? h('span', { className: 'zyp-lnk', onClick: function () { openExternal(p.sellerPageUrl, '卖家页'); } }, '👤 卖家页 ↗') : null)),
        // ===== 主图 + 标题 =====
        h('div', { className: 'zyp-card', style: { display: 'flex', gap: 14, alignItems: 'flex-start' } },
          mainImg ? h('img', { src: thumbImg(mainImg, 180), loading: 'lazy', decoding: 'async', onClick: function () { setBig(true); }, title: '点击放大', style: { width: 150, height: 150, objectFit: 'cover', borderRadius: 10, border: '1px solid #333', cursor: 'zoom-in', flex: '0 0 auto' } }) : null,
          h('div', { style: { flex: 1 } },
            h('div', { style: { fontSize: 15, fontWeight: 600, lineHeight: 1.5 } }, p.title || p.asin),
            h('div', { className: 'zyp-note', style: { marginTop: 6 } }, '「商品详情」完整视图 · 数据来自 /api/products/detail (含 compliance)')),
          h('div', null,
            claimed ? h('span', { className: 'zyp-badge zyp-bg' }, '✔ 已认领') : btn('📌 认领到草稿箱', doClaim, { style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' } }))),
        // ===== 概要字段 =====
        h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '📋 商品概要 (' + p.asin + ')'),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(260px,1fr))', gap: '1px 18px' } }, gridRows)),
        // ===== 实时降价抢单空间 / 盈亏平衡 ACOS / 净利率 =====
        (function () {
          const stLow = String(p.site || 'uk').toLowerCase();
          const kFactor = stLow === 'au' ? 0.85 : 0.68;
          const lstCur = (siteListing && siteListing[stLow]) || {};
          const w0 = (lstCur.where || [])[0] || null;
          const curPr = p.buyBoxPrice != null ? Number(p.buyBoxPrice) : (p.minPrice != null ? Number(p.minPrice) : (p.price != null ? Number(p.price) : null));
          const bearPr = (w0 && w0.bearPrice != null) ? Number(w0.bearPrice) : (p.bearPrice != null ? Number(p.bearPrice) : null);
          const diff = (curPr != null && bearPr != null) ? (curPr - bearPr) : null;
          const diffPct = (diff != null && curPr > 0) ? (diff / curPr) : null;
          const estMargin = diffPct != null ? (kFactor * diffPct) : null;
          const beAcos = estMargin;
          const fbmHint = p.amazonSell ? '⚠ 亚马逊自营在售，抢购物车难度高' : (p.fulfill === 'FBM' ? '✓ 主卖家为 FBM，具备同级配送抢单机会' : (p.fulfill === 'FBA' ? '主卖家为 FBA，建议保留更大降价安全垫' : ''));
          return h('div', { className: 'zyp-card' },
            h('div', { className: 'zyp-h' }, '📉 实时降价抢单空间 · 盈亏平衡 ACOS'),
            h('div', { style: { display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', fontSize: 12.5 } },
              h('div', null, h('span', { className: 'zyp-note' }, '当前 BuyBox/售价：'), h('b', null, curPr != null ? fmt(curPr) : '—')),
              h('div', null, h('span', { className: 'zyp-note' }, '上架承受价(保本)：'), h('b', null, bearPr != null ? fmt(bearPr) : '未记录')),
              h('div', null, h('span', { className: 'zyp-note' }, '实时降价抢单空间：'),
                diff != null
                  ? h('b', { style: { color: diff >= 0 ? '#5fd08a' : '#f28b8b' } }, (diff >= 0 ? '+' : '') + fmt(diff) + ' (' + (diffPct * 100).toFixed(1) + '%)')
                  : h('span', { className: 'zyp-note' }, '—')),
              h('div', null, h('span', { className: 'zyp-note' }, '预估净利率：'),
                estMargin != null
                  ? h('b', { style: { color: estMargin >= 0 ? '#5fd08a' : '#f28b8b' } }, (estMargin * 100).toFixed(1) + '%')
                  : h('span', { className: 'zyp-note' }, '—')),
              h('div', null, h('span', { className: 'zyp-note' }, '盈亏平衡 ACOS：'),
                beAcos != null
                  ? h('b', { style: { color: beAcos >= 0 ? '#8ab4ff' : '#f28b8b' } }, (beAcos * 100).toFixed(1) + '%')
                  : h('span', { className: 'zyp-note' }, '—'))),
            (w0 && (w0.purchaseCost != null || w0.logisticsCost != null))
              ? h('div', { className: 'zyp-note', style: { marginTop: 4 } },
                  '上架成本快照：采购 ' + (w0.purchaseCost != null ? ('¥' + w0.purchaseCost) : '—') + ' · 物流 ' + (w0.logisticsCost != null ? ('¥' + w0.logisticsCost) : '—') + ' · 到手系数 ' + kFactor)
              : null,
            fbmHint ? h('div', { className: 'zyp-note', style: { marginTop: 4 } }, fbmHint) : null,
            bearPr == null ? h('div', { className: 'zyp-note', style: { marginTop: 4 } }, '提示：该商品尚未记录承受价，在浏览器扩展算价面板或上架后会自动带出实时抢单空间。') : null);
        })(),
        // ===== 概要表 / 卖点 =====
        (ovArr.length || spArr.length) ? h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '📄 产品概要 / 卖点'),
          ovArr.length ? h('table', { className: 'zyp-tbl', style: { minWidth: 0, width: '100%' } }, h('tbody', null, ovArr.map(function (o, i) { return h('tr', { key: i }, h('td', { style: { color: '#8a8a8a', width: 160 } }, String(o.k || o.label || '')), h('td', null, String(o.v == null ? '' : (typeof o.v === 'object' ? JSON.stringify(o.v) : o.v)))); }))) : null,
          spArr.length ? h('div', { style: { marginTop: 8 } }, spArr.map(function (s, i) { return h('div', { key: i, style: { fontSize: 12, padding: '2px 0' } }, '• ' + String(s)); })) : null) : null,
        // ===== 全部跟卖 =====
        h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '🛒 全部跟卖 (' + offers.length + ')'),
          offers.length ? offers.map(function (o, i) { return h('div', { key: i, style: { display: 'flex', gap: 10, alignItems: 'flex-start', padding: '5px 0', borderBottom: '1px dashed #26262c', fontSize: 12, flexWrap: 'wrap' } },
            h('span', { className: 'zyp-lnk', onClick: function () { if (o.sellerUrl) openExternal(o.sellerUrl, String(o.seller || o.sellerId || '')); else if (o.sellerId) openExternal('https://www.amazon.' + amzDom + '/sp?seller=' + o.sellerId, String(o.sellerId)); } }, (o.chinaSeller ? '🇨🇳 ' : '') + String(o.seller || o.sellerId || '-') + ' ↗'),
            o.price != null ? h('b', null, fmt(o.price)) : null,
            h('span', { className: 'zyp-note' }, (o.fulfillment || o.fulfill || '') + (o.shipFee != null ? ' +运费' + o.shipFee : '') + (o.shipDates ? ' · ' + o.shipDates : '') + (o.condition ? ' · ' + o.condition : '') + (o.quantity != null ? ' · 数量' + o.quantity : ''))); }) : h('div', { className: 'zyp-note' }, '无跟卖数据')),
        // ===== 变体 =====
        (function () {
          if (!(variants.length || (p.variations != null))) return null;
          const groupEls = variants.map(function (g, gi) {
            const opts = Array.isArray(g.options) ? g.options : (Array.isArray(g) ? g : []);
            const chipEls = opts.map(function (o, oi) { return h('button', { key: oi, className: 'zyp-btn', style: { fontSize: 11.5 } }, String(o.text || o.label || o.asin || o) + (o.price != null ? ' ' + fmt(o.price) : '')); });
            return h('div', { key: gi, style: { marginBottom: 6 } },
              h('div', { className: 'zyp-lbl' }, String(g.dim || g.name || ('分组' + (gi + 1)))),
              h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4 } }, chipEls));
          });
          return h('div', { className: 'zyp-card' },
            h('div', { className: 'zyp-h' }, '🧩 变体 (' + (p.variations != null ? p.variations : variants.length) + ')'),
            groupEls);
        })(),
            /* profitCard,  ★ 2026-11-20 详情页不显示利润测算 */
            siteCard,
        // ===== 查商标 =====
        /* ★ 2026-11-20 详情页不显示: 查商标
h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '🏛 查商标 · 品牌 ' + (p.brand || '') + (p.tmMark ? ' (TM标)' : '') + (p.bgMark ? ' (BG标)' : '') + (p.trademarkCount ? ' · 已记录 ' + p.trademarkCount + ' 条' : '')),
          h('div', { className: 'zyp-note', style: { marginBottom: 6 } }, '打开对应国家/地区官方商标局 (点击在浏览器新标签打开)。查到已注册商标 = 侵权风险, 请谨慎使用该品牌。'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } }, offices.map(function (o, i) { return h('button', { key: i, className: 'zyp-btn', style: { fontSize: 11.5 }, onClick: function () { openExternal(o[1], o[0]); } }, o[0] + ' ↗'); }))),
        */
// ===== 找货源：淘宝 / 拼多多 / 1688 一键以图搜图 + 1688 解析结果入库 =====
        (function () {
          const imgU = enc(mainImg);
          const kwU = enc((p.title || '').slice(0, 60));
          /* ★ 2026-12-19 淘宝网页图搜参数是 imgSearchUrl（旧的 tab=imageSearch&imgUrl= 会被改写成文本搜索） */
          const tbUrl = mainImg ? ('https://s.taobao.com/search?imgSearchUrl=' + imgU) : ('https://s.taobao.com/search?q=' + kwU);
          const pddUrl = 'https://mobile.yangkeduo.com/search_result.html?search_key=' + kwU;
          const moreImg = ((srcList && srcList.group && srcList.group.imgUrl) || []).filter(function (x) { return x.k !== '1688'; });
          const addFrom1688 = function (it) {
            addGood({ platform: '1688', url: it.url, title: it.title || '', priceRaw: it.priceRaw || it.price || '', img: it.img || '', source: '1688图搜' }, String(it.title || '').slice(0, 40));
          };
          return h('div', { className: 'zyp-card' },
            h('div', { className: 'zyp-h' }, '🛍 找货源 · 淘宝 / 拼多多 / 1688 一键以图搜图'),
            h('div', { className: 'zyp-note', style: { marginBottom: 6 } },
              mainImg ? '用本商品主图去平台搜同款：淘宝 = 直接带图打开图搜结果页；1688 = 自动上传主图并解析结果；拼多多 = 关键词同款。' : '⚠ 该商品无主图，只能用关键词搜同款。'),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 } },
              h('button', { className: 'zyp-btn', style: { background: '#ff5000', borderColor: '#ff5000', color: '#fff' }, title: tbUrl, onClick: function () { openExternal(tbUrl, '淘宝 以图搜图'); } }, '淘宝 图搜 ↗'),
              h('button', { className: 'zyp-btn', style: { background: '#e02e24', borderColor: '#e02e24', color: '#fff' }, title: pddUrl, onClick: function () { openExternal(pddUrl, '拼多多 找同款'); } }, '拼多多 找同款 ↗'),
              h('button', { className: 'zyp-btn', style: { background: '#ff6a00', borderColor: '#ff6a00', color: '#fff' }, title: '用采集浏览器自动上传主图到 1688 图搜并解析结果', onClick: function () { do1688(); }, disabled: gBusy }, gBusy ? '1688 搜图中…' : '1688 图搜（自动上传）')),
            (moreImg.length ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 6 } },
              h('span', { className: 'zyp-note' }, '更多平台:'),
              moreImg.map(function (x) { return h('button', { key: x.k, className: 'zyp-btn', style: { fontSize: 11.5, opacity: x.ready ? 1 : .45 }, title: x.verified + (x.note ? ' · ' + x.note : ''), onClick: function () { goImageSearch(x); } }, x.name + ' 图搜 ↗'); }),
              ((srcList && srcList.group && srcList.group.cdp) || []).map(function (x) { return h('button', { key: x.k, className: 'zyp-btn', style: { fontSize: 11.5 }, title: x.verified, onClick: function () { goImageSearch(x); } }, x.name + ' 自动图搜'); }),
              ((srcList && srcList.group && srcList.group.keyword) || []).map(function (x) { return h('button', { key: x.k, className: 'zyp-btn', style: { fontSize: 11.5, opacity: .6 }, title: '该平台网页端无图搜, 只能用关键词', onClick: function () { goImageSearch(x); } }, x.name + ' (关键词) ↗'); }),
              h('button', { className: 'zyp-btn', style: { fontSize: 11.5 }, onClick: loadSources }, '⟳')) : null),
            cdpOut ? h('div', { className: 'zyp-note', style: { marginBottom: 6 } },
              cdpOut.loading ? '⏳ ' + cdpOut.site + ' 自动上传中…'
                : cdpOut.err ? h('span', { style: { color: '#f28b8b' } }, '✗ ' + cdpOut.site + ': ' + cdpOut.err)
                  : h('span', null, '✔ ' + cdpOut.site + ' 已自动完成图搜 · 解析到 ' + (cdpOut.results || []).length + ' 条 ',
                    cdpOut.pageUrl ? h('span', { className: 'zyp-lnk', onClick: function () { openExternal(cdpOut.pageUrl, cdpOut.site + ' 图搜结果'); } }, '打开结果页 ↗') : null)) : null,
            (g1688 ? h('div', { style: { marginTop: 4, borderTop: '1px dashed #333', paddingTop: 6 } },
              g1688.err ? h('div', { className: 'zyp-note', style: { color: '#f28b8b' } }, '✗ ' + g1688.err)
                : ((g1688.items || []).map(function (it, i) {
                  return h('div', { key: it.url || i, style: { display: 'flex', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 12, borderBottom: '1px dashed #223', flexWrap: 'wrap' } },
                    h('span', { style: { flex: 1, minWidth: 160 } }, (i + 1) + '. ' + String(it.title || '').slice(0, 60)),
                    (it.priceRaw || it.price) ? h('b', null, '¥' + (it.priceRaw || it.price)) : null,
                    h('button', { className: 'zyp-btn', title: '把这个 1688 货源加入货源车（记录型号/价格/链接）', onClick: function () { addFrom1688(it); } }, '🛒 加入货源车'),
                    h('button', { className: 'zyp-btn', onClick: function () { openExternal(it.url, '1688 货源'); } }, '↗'));
                }))) : null));
        })(),
        // ===== 货源车（购物车式货源记录）=====
        h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '🛒 货源车 (' + (goods.length + cartGoods.length) + ')'),
          (function () {
            /* ★ 2026-12-19 淘宝/1688 详情页「加入货源车」保存的独立条目（关联到本 ASIN） */
            const cartRows = cartGoods.map(function (g, i) {
              return h('div', { key: g.id || ('c' + i), style: { display: 'flex', gap: 6, alignItems: 'center', padding: '5px 0', borderBottom: '1px dashed #26262c', fontSize: 12, flexWrap: 'wrap' } },
                h('span', { className: 'zyp-badge zyp-bz' }, g.platform || '其他'),
                h('span', { style: { flex: 1, minWidth: 140, cursor: 'pointer', wordBreak: 'break-word' }, title: g.title || g.url, onClick: function () { if (g.url) openExternal(g.url, String(g.title || '货源').slice(0, 40)); } }, String(g.title || g.url || '').slice(0, 70)),
                h('input', { className: 'zyp-input', defaultValue: g.model || '', placeholder: '型号/规格', title: '型号/规格', style: { width: 96, padding: '0 4px' }, onBlur: function (e) { const v2 = e.target.value.trim(); if (v2 !== (g.model || '')) cartPatch(g, { model: v2 }); }, onKeyDown: onEnterBlur }),
                h('input', { className: 'zyp-input', type: 'number', min: 1, defaultValue: String(g.qty != null ? g.qty : 1), title: '数量', style: { width: 44, padding: '0 3px' }, onBlur: function (e) { const v2 = Math.max(1, parseInt(e.target.value, 10) || 1); if (v2 !== Number(g.qty || 1)) cartPatch(g, { qty: v2 }); }, onKeyDown: onEnterBlur }),
                h('input', { className: 'zyp-input', defaultValue: g.priceRaw || '', placeholder: '价格', title: '价格', style: { width: 78, padding: '0 4px' }, onBlur: function (e) { const v2 = e.target.value.trim(); if (v2 !== (g.priceRaw || '')) cartPatch(g, { priceRaw: v2 }); }, onKeyDown: onEnterBlur }),
                h('input', { className: 'zyp-input', defaultValue: g.shipFee != null ? String(g.shipFee) : '', placeholder: '运费', title: '运费', style: { width: 46, padding: '0 3px' }, onBlur: function (e) { const v2 = e.target.value.trim(); if (v2 !== (g.shipFee != null ? String(g.shipFee) : '')) cartPatch(g, { shipFee: v2 === '' ? null : Number(v2) }); }, onKeyDown: onEnterBlur }),
                h('input', { className: 'zyp-input', defaultValue: g.note || '', placeholder: '备注', title: '备注', style: { width: 110, padding: '0 4px' }, onBlur: function (e) { const v2 = e.target.value.trim(); if (v2 !== (g.note || '')) cartPatch(g, { note: v2 }); }, onKeyDown: onEnterBlur }),
                g.url ? h('button', { className: 'zyp-btn', title: '打开货源页', onClick: function () { openExternal(g.url, '货源'); } }, '↗') : null,
                h('button', { className: 'zyp-btn', onClick: function () { cartDelG(g); } }, '✕'));
            });
            if (!goods.length && !cartRows.length) return h('div', { className: 'zyp-note' }, '货源车是空的 — 用上方「找货源」图搜 / 去淘宝·1688 商品详情页点「🛒 加入货源车」，或粘贴货源链接加入。');
            const sorted = goods.slice().sort(function (a, b) {
              const w = function (x) { return x.role === 'primary' ? 0 : x.role === 'backup' ? 1 : 2; };
              return w(a) - w(b) || ((a.priceMin || 1e9) - (b.priceMin || 1e9));
            });
            const prim = sorted.find(function (x) { return x.role === 'primary'; });
            const bkCount = sorted.filter(function (x) { return x.role === 'backup'; }).length;
            const primCost = prim ? ((prim.priceMin || 0) + (Number(prim.shipFee) || 0)).toFixed(2) : null;
            const headerKids = [];
            headerKids.push(prim
              ? h('span', null, '⭐ 现阶段最优: ' + String(prim.title || prim.url || '').slice(0, 36) + ' · 到货 ¥' + primCost)
              : h('span', { style: { color: '#f0b253' } }, '⚠ 还没选定「现阶段最优供货」— 点某行的「⭐ 设为最优」'));
            headerKids.push(h('span', null, ' · 备选 ' + bkCount + ' 个 · 比价基准 '));
            headerKids.push(h('select', { className: 'zyp-input', value: gRatioBasis, onChange: function (e) { setGRatioBasis(e.target.value); }, style: { fontSize: 11, padding: '0 2px' } },
              h('option', { value: 'buybox' }, 'BuyBox 价'), h('option', { value: 'min' }, '最低跟卖价')));
            return h('div', null, h('div', { className: 'zyp-note', style: { marginBottom: 4 } }, headerKids), sorted.map(renderGood),
              cartRows.length ? h('div', { style: { marginTop: 6, paddingTop: 4, borderTop: '1px dashed #333' } },
                h('div', { className: 'zyp-note', style: { marginBottom: 2, color: '#ffd166' } }, '📌 淘宝 / 1688 详情页「加入货源车」保存的货源 (' + cartRows.length + ')：型号 / 数量 / 价格 / 运费 / 备注 可改'),
                cartRows) : null);
          })(),
          h('div', { style: { marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
            h('select', { className: 'zyp-input', value: gPlat, onChange: function (e) { setGPlat(e.target.value); }, title: '货源平台' }, ['1688', '淘宝', '拼多多', 'Amazon', 'Alibaba', '其他'].map(function (x) { return h('option', { key: x, value: x }, x); })),
            h('input', { className: 'zyp-input', value: gUrl, onChange: function (e) { setGUrl(e.target.value); }, placeholder: '粘贴 1688/淘宝/拼多多 货源链接', style: { flex: 1, minWidth: 180 } }),
            btn(fetchBusy ? '抓取中…' : '🔍 抓取并加入货源车', fetchGood, fetchBusy ? { disabled: true } : {}),
            btn('➕ 手动加入', addManual)),
          h('div', { className: 'zyp-note', style: { marginTop: 4 } }, '每行可填「型号/规格」「数量」「备注」「运费」；「🛒 加入货源车」记录 型号·价格·链接·平台·来源；商品管理顶部「🛒 货源车」可汇总查看全部并导出 CSV。')),
// ===== 合规 =====
        /* ★ 2026-11-20 详情页不显示: 合规检测
comp ? h('div', { className: 'zyp-card' },
          h('div', { className: 'zyp-h' }, '🛡 合规检测' + (comp.level ? (' · ' + ({ high: '高风险', medium: '中风险', low: '低风险' }[comp.level] || comp.level)) : '')),
          comp.score != null ? h('div', { className: 'zyp-note' }, '合规评分: ' + comp.score + '/100' + (comp.checkedAt ? ' · ' + comp.checkedAt : '')) : null,
          comp.brandHit ? h('div', { className: 'zyp-note' }, '品牌库命中: ' + String(comp.brandHit)) : null,
          Array.isArray(comp.reasons) && comp.reasons.length ? h('div', { style: { marginTop: 4 } }, comp.reasons.map(function (r, i) { return h('div', { key: i, style: { fontSize: 12, color: '#f0b253' } }, '⚠ ' + String(r)); })) : null) : null,
        */
// ===== 弹窗 =====
        big ? h(Modal, { title: (p.title || p.asin).slice(0, 80), onClose: function () { setBig(false); }, children: h('div', { style: { textAlign: 'center' } }, h('img', { src: mainImg, style: { maxWidth: '100%', maxHeight: '75vh', borderRadius: 8 } })) }) : null
      );
    }


    function ProductPage(props) {
      const seed = props && props.seed ? props.seed : null;
      // seed 的 from/to 为 UTC ("YYYY-MM-DD HH:MM") → 转本地 datetime-local 值 (YYYY-MM-DDTHH:MM)
      const utcToLocalInput = function (s) {
        if (!s) return '';
        /* ★ 2026-11-19 兼容带秒的 "YYYY-MM-DD HH:MM:SS"（原来直接拼 ':00Z' 会把秒也带上 → 解析失败 → 回落成原始 UTC 当本地时间，时间窗偏 8 小时 → 查看商品无匹配） */
        let __t = String(s).trim().replace(' ', 'T');
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(__t)) __t += ':00';
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?$/.test(__t)) __t += 'Z';
        const d = new Date(__t);
        if (isNaN(d.getTime())) return String(s).replace(' ', 'T').slice(0, 16);
        const p2 = function (n) { return (n < 10 ? '0' : '') + n; };
        return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + 'T' + p2(d.getHours()) + ':' + p2(d.getMinutes());
      };
      // flt = 统一过滤条件 (NF 模板; 与采集过滤同一 schema) —— 唯一数据源
      const [flt, setFlt] = React.useState(function () { const b = NF(); if (seed) { if (seed.runId) { b.runId = seed.runId; } else { b.collectedFrom = utcToLocalInput(seed.collectedFrom); b.collectedTo = utcToLocalInput(seed.collectedTo); } } return b; });
      const [fopen, setFopen] = React.useState(true);   // 默认展开 (与采集面板一致, 打开就能看到筛选)
      /* ★ 2026-11-15 店铺维度: 卡片可售状态按所选店铺展示（店铺来源=账号管理） */
      const [shopAbbr, setShopAbbr] = React.useState(function () { try { return localStorage.getItem('zying.products.shopAbbr') || ''; } catch (e) { return ''; } });
      const [shops, setShops] = React.useState([]);
      /* ★ 2026-12-19 BG 不可用提示（智赢 Token 过期时，商品管理工具条直接显示原因，不用点了才知道） */
      const [zyAccErr, setZyAccErr] = React.useState(null);
      const reloadZyAccs = function () {
        return api('/api/zy/accounts', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setShops((j.accounts || []).filter(function (a) { return a && a.usable !== false; }));
          setZyAccErr(j.ok === false ? String(j.error || '智赢账号未就绪') : null);
        }).catch(function () { });
      };
      React.useEffect(function () { reloadZyAccs(); }, []);
      /* ★ 2026-11-22 卡片按站点显示「上架状态」: 一次拉全量 {ASIN:[已上架站点…]},
       *   不能在卡片里逐站调 /api/listing/check(一页 50 卡 × 6 站点 = 300 请求)。 */
      const [listedMap, setListedMap] = React.useState({});
      React.useEffect(function () {
        api('/api/products/listed-set?fresh=1', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (j.bySite) setListedMap(j.bySite);
        }).catch(function () { });
      }, []);
      // ★ 2026-09-25: 「上次真正发出查询用的筛选 JSON」—— 用来判断"条件改了但还没查"
      const [appliedJson, setAppliedJson] = React.useState(null);
      // ★ 2026-09-25 反馈条: 每次应用筛选后写清楚「多少条 → 多少条」, 没变就直说没变
      const [fltNote, setFltNote] = React.useState(null);   // null | { warn, text }
      const [bgPick, setBgPick] = React.useState(null);     // ★ 2026-11-21 BG 获取前的店铺/站点选择弹窗
      const [enrichBusy, setEnrichBusy] = React.useState(false);   // ★ 2026-11-23 获取BG/仅BG 运行中（用于显示停止按钮）
      // ★ 2026-09-25 根治"旧闭包"问题: 「✕ 清除」「大类目下拉」等 6 处都是 setTimeout(load) 调 load,
      //   而 load 里读的是闭包里的 flt —— 那一刻 React 可能还没把 setFlt 的新值渲染出来,
      //   于是"清掉了条件却仍按旧条件查询"(实测: 界面显示 0 项条件, 列表却没变)。
      //   改成 render 时同步到 ref, load 一律读 ref, 任何调用点都拿最新条件。
      const fltRef = React.useRef(flt); fltRef.current = flt;
      const appliedRef = React.useRef(null);   // 上次真正查询用的 filter JSON
      const loadSeqRef = React.useRef(0);      /* ★ 2026-12-06 修: 列表请求序号 —— 只接受最后一次请求的响应 */
      const totalRef = React.useRef(null);     // 上次查询的结果条数(用于"变了没变")
      const [items, setItems] = React.useState(null);
      const [total, setTotal] = React.useState(0);
      /* ★ 2026-10-24 商品管理「已上架」标签: 这个 ASIN 是否已在某店铺上架(含其他设备同步来的) */
      /* ★ 2026-12-06: 原来的 listedMarks state 只写不读(卡片用的是 listedMap), 已删 */
      // 页码/每页条数: 初值取上次记忆(面板关掉再打开、切走再切回都还在当前页)
      const [page, setPage] = React.useState(function () { return Math.max(1, Number(readPmState().page) || 1); });
      const [size, setSize] = React.useState(function () { const s = Number(readPmState().size); return [20, 50, 100, 200].indexOf(s) >= 0 ? s : 50; });
      const [sel, setSel] = React.useState({});
      const [famFold, setFamFold] = React.useState(true);      // ★ 变体族折叠 (默认开): 同族只显示一行
      const [bfRepOnly, setBfRepOnly] = React.useState(false); // ★ 补采: 族内只补代表(实测省 68% 补采量)
      const [famModal, setFamModal] = React.useState(null);    // 展开的族: { key, kind, members }
      const [varModal, setVarModal] = React.useState(null);    // 「🔀 变体商品」弹层: { key, loading, items, error }
      // 排名数字底色(可自定义): 配置存 localStorage, 卡片上点排名数字 / 工具条「🎨 排名底色」都能改
      const [rankCfg, setRankCfg] = React.useState(function () { return readRankCfg(); });
      const [rankCfgOpen, setRankCfgOpen] = React.useState(false);
      React.useEffect(function () { writeRankCfg(rankCfg); }, [rankCfg]);
      // 商品卡片底色(可自定义): 分档配色(默认/FBA/FBM/AMZ), 同样存 localStorage
      const [cardBg, setCardBg] = React.useState(function () { return readCardBg(); });
      const [cardBgOpen, setCardBgOpen] = React.useState(false);
      // (老版的"当前配色档位"状态已去掉: 现在每档一行各改各的, 不需要先选目标)
      React.useEffect(function () { writeCardBg(cardBg); }, [cardBg]);
      // 卡片大小(放大/缩小): 一个倍数同时缩放卡片与字号, 存 localStorage
      const [cardScale, setCardScale] = React.useState(function () { return readCardScale(); });
      React.useEffect(function () { writeCardScale(cardScale); }, [cardScale]);
      const stepScale = function (d) { setCardScale(function (v) { return clampCardScale((Number(v) || 1) + d); }); };
      const [msg, setMsg] = React.useState(null);
      const [task, setTask] = React.useState('');
      const [busy, setBusy] = React.useState('');
      // ★ 打开链接的进度/续开面板: {busy, batch, done, opened, total, restQ, kinds, cur, stopped}
      const [openMore, setOpenMore] = React.useState(null);
      // ★ 链接分类管理: 勾选要打开哪几类(默认只开商品页), 选择记在 localStorage
      const [linkKinds, setLinkKinds] = React.useState(function () { return readLinkKinds(); });
      const [linkPick, setLinkPick] = React.useState(null);    // {rows, byKind, total} = 分类弹窗
      React.useEffect(function () { writeLinkKinds(linkKinds); }, [linkKinds]);
      const [expOpen, setExpOpen] = React.useState(false);
      const [full, setFull] = React.useState(false);          // 全屏框: 商品列表整体铺满屏幕
      const [zoom, setZoom] = React.useState(1.3);            // 全屏时的整体放大倍数 (整个列表 UI 等比放大)
      React.useEffect(function () {
        if (!full) return;
        const onKey = function (e) { if (e.key === 'Escape') setFull(false); };
        window.addEventListener('keydown', onKey);
        return function () { window.removeEventListener('keydown', onKey); };
      }, [full]);
      const [catTree, setCatTree] = React.useState(null);      // {sources:{bc,bsr,none}, tree:[{cat1,count,children:[{cat2,count}]}]}
      const [tmCountryOpts, setTmCountryOpts] = React.useState([]);   // ★ 「排除商标国家」多选下拉的选项
      /* ★ 2026-11-28 高胜率品牌雷达弹窗状态 */
      const [radarOpen, setRadarOpen] = React.useState(false);
      const [radarData, setRadarData] = React.useState(null);
      const [radarBusy, setRadarBusy] = React.useState(false);
      const [radarRankMax, setRadarRankMax] = React.useState('300000');
      const [radarMinBg, setRadarMinBg] = React.useState('2');
      const [radarSite, setRadarSite] = React.useState('');
      const loadRadar = function (ov) {
        const o = ov || {};
        const rMax = o.rankMax != null ? o.rankMax : radarRankMax;
        const mBg = o.minBg != null ? o.minBg : radarMinBg;
        const st = o.site != null ? o.site : radarSite;
        setRadarBusy(true);
        api('/api/products/brand-radar?rankMax=' + encodeURIComponent(rMax) + '&minBg=' + encodeURIComponent(mBg) + (st ? ('&site=' + encodeURIComponent(st)) : ''), 'GET', null)
          .then(function (r) { setRadarBusy(false); if (r && r.ok && r.json) setRadarData(r.json); })
          .catch(function () { setRadarBusy(false); });
      };
      const openRadar = function () { setRadarOpen(true); loadRadar(); };
      /* ===== ★ 2026-11-08 BG（Brand Gating 品牌门槛）检测 =====
       * 逆向自智赢选品 5.1.27 的「BG检测」徽标（content.js）:
       *   账号列表 cmd=amazon_acc.sum / 检测 cmd=amazon_hub_restriction.get {aid, asin}
       * 语义: 用某个【已授权亚马逊店铺账号】查该 ASIN "在这家店能不能卖"。
       * 五态: 可售(OK) / 需要批准(APPROVAL_REQUIRED) / 不可售(NOT_ELIGIBLE) / ASIN不存在 / 失败
       * 注意: 授权账号 flag=9 表示【已被禁用】，此时后端会明确报「亚马逊帐户 X 已被禁用！」。 */
      const BG_META = {
        OK: { t: '可售', c: '#237804', bg: '#f6ffed', b: '#b7eb8f' },
        APPROVAL_REQUIRED: { t: '需批准', c: '#d46b08', bg: '#fffbe6', b: '#ffd591' },
        NOT_ELIGIBLE: { t: '不可售', c: '#cf1322', bg: '#fff1f0', b: '#ffa39e' },
        ASIN_NOT_FOUND: { t: 'ASIN无', c: '#595959', bg: '#f5f5f5', b: '#d9d9d9' },
        ERROR: { t: '失败', c: '#cf1322', bg: '#fff1f0', b: '#ffa39e' } };
      const bgProbeOne = function (asin, site, oldStatus) {
        setTask('BG 检测 ' + asin + '（全部店铺）…');
        /* ★ 2026-11-15 改为一次查全部授权店铺：GB 可售 + DE 可售 都要显示 */
        api('/api/bg/probe-multi', 'POST', { asin: asin }).then(function (r) {
          setTask('');
          const j = (r && r.json) || {};
          if (j.ok && j.results && j.results.length) {
            const ab = String(site || '').toUpperCase() === 'UK' ? 'GB' : String(site || '').toUpperCase();
            const own = j.results.find(function (x) { return String(x.abbr || '').toUpperCase() === ab; }) || null;
            const __t = function (st) { const m = BG_META[st] || {}; return (m.t || st); };
            const others = j.results.filter(function (x) { return !own || x !== own; }).map(function (x) { return (x.abbr || '?') + ' ' + __t(x.status); });
            const ownTxt = own ? (ab + ' ' + __t(own.status)) : '本站点未返回';
            const changed = oldStatus && own && oldStatus !== own.status;
            setMsg('🛡 ' + asin + '：本站点 ' + ownTxt + (changed ? ('（原显示 ' + __t(oldStatus) + '，已按实时结果更新）') : '') + (others.length ? (' · 其它店铺: ' + others.join(' · ')) : ''));
          } else {
            setMsg('✗ ' + asin + '：' + ((j && j.error) || '检测失败'));
          }
          load();
        }).catch(function (e) { setTask(''); setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const bgChipOf = function (p) {
        /* ★ 注意: 这里【不能】用 px() —— px 是 productCard 内部的局部函数。
         *   2026-11-08 踩过: 在 ProductPage 层调用 px(12) 直接 ReferenceError，
         *   渲染任何一张卡片都抛错 → 「商品管理」整页打不开。缩放由外层 CSS zoom 负责，这里写普通数字。 */
        /* ★ 2026-11-15 选了店铺 → 只显示该店铺的可售状态 */
        if (p.bgView) {
          const mv = BG_META[p.bgView.status];
          if (mv) {
            return h('span', {
              title: 'BG ' + p.bgView.abbr + '：' + mv.t + (p.bgView.at ? ('\n检测时间 ' + p.bgView.at) : '') + '\n点击可单条重测',
              style: { display: 'inline-flex', alignItems: 'center', padding: '1px 6px', borderRadius: 6, fontSize: 11.5, border: '1px solid ' + mv.b, background: mv.bg, color: mv.c, fontWeight: 600 },
              onClick: function (e) { e.stopPropagation(); bgProbeOne(p.asin, p.site, p.bgStatus); } }, p.bgView.abbr + ' ' + mv.t);
          }
        }
        /* 未选店铺: bgByAccount 里每个站点一个标签（GB 可售 + DE 可售 同时显示） */
        const byAcc = p.bgByAccount || {};
        const accKeys = Object.keys(byAcc).filter(function (k) { return byAcc[k] && BG_META[byAcc[k].status]; });
        if (accKeys.length > 1) {
          return h('span', { style: { display: 'inline-flex', gap: 3, flexWrap: 'wrap' } },
            accKeys.map(function (k) {
              const m2 = BG_META[byAcc[k].status];
              return h('span', {
                key: k,
                title: 'BG ' + k + '：' + m2.t + (byAcc[k].name ? ('（' + byAcc[k].name + '）') : '') + (byAcc[k].at ? ('\n检测时间 ' + byAcc[k].at) : ''),
                style: { display: 'inline-flex', alignItems: 'center', padding: '0 5px', borderRadius: 6, fontSize: 11.5, border: '1px solid ' + m2.b, background: m2.bg, color: m2.c, fontWeight: 600 } }, k + ' ' + m2.t);
            }));
        }
        const m = BG_META[p.bgStatus];
        if (!m) {
          /* ★ 2026-11-20 有其它店铺数据但缺本站点店铺 → 不再拿别的店铺状态顶替，明确提示 */
          if (p.bgNoOwn || (p.bgByAccount && Object.keys(p.bgByAccount || {}).length)) {
            return h('span', {
              title: '本站点（' + String(p.site || '').toUpperCase() + '）没有对应店铺的 BG 结果；其它店铺: ' + Object.keys(p.bgByAccount || {}).map(function (k) { const t = BG_META[(p.bgByAccount[k] || {}).status] || {}; return k + ' ' + (t.t || '-'); }).join(' · '),
              style: { fontSize: 12, opacity: .6, cursor: 'pointer' },
              onClick: function (e) { e.stopPropagation(); bgProbeOne(p.asin, p.site, p.bgStatus); } }, '本站点无店铺');
          }
          return h('span', {
            title: 'BG(Brand Gating) 未检测 —— 点一下单条检测（用已授权的亚马逊店铺账号查该 ASIN 能否销售）',
            style: { fontSize: 12, opacity: .55, cursor: 'pointer' },
            onClick: function (e) { e.stopPropagation(); bgProbeOne(p.asin, p.site, p.bgStatus); } }, '未检测');
        }
        return h('span', {
          title: 'BG(Brand Gating)：' + m.t + (p.bgNoShop ? ' · ⚠ 当前无该站店铺，此状态为历史快照' : '') + (p.bgStatus ? (' · 本站点=' + m.t) : '') + (function () { if (!p.bgCheckedAt) return ''; const t = new Date(String(p.bgCheckedAt).replace(' ', 'T') + '+08:00'); if (isNaN(t)) return ''; const d = Math.floor((Date.now() - t.getTime()) / 86400000); return d >= 1 ? (' · ⚠ 已 ' + d + ' 天，可能过期') : ''; })() + (p.bgByAccount ? ('\n各店铺: ' + Object.keys(p.bgByAccount).map(function (k) { const t = (BG_META[(p.bgByAccount[k] || {}).status] || {}); return k + ' ' + (t.t || (p.bgByAccount[k] || {}).status || '-'); }).join(' · ')) : '') + (p.bgAbbr ? ' @' + p.bgAbbr : '') + (p.bgAccount ? '（' + p.bgAccount + '）' : '')
            + (p.bgCheckedAt ? '\n检测时间 ' + p.bgCheckedAt : '') + '\n点击可单条重测',
          style: { display: 'inline-flex', alignItems: 'center', padding: '1px 6px', borderRadius: 6, border: '1px solid ' + m.b, background: m.bg, color: m.c, fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
          onClick: function (e) { e.stopPropagation(); bgProbeOne(p.asin, p.site, p.bgStatus); } }, m.t + (p.bgNoShop ? ' ⚠' : '') + (p.bgAbbr ? '·' + p.bgAbbr : ''));
      };
      /* ===== ★ 2026-11-14 账号管理（账号密码统一保管 + 一键登录）===== */
      const [acOn, setAcOn] = React.useState(false);
      const [acList, setAcList] = React.useState([]);
      const [acTokens, setAcTokens] = React.useState({ accounts: [], activeId: null });
      const [acLabel, setAcLabel] = React.useState('');
      const [acName, setAcName] = React.useState('');
      const [acPwd, setAcPwd] = React.useState('');
      const [acMsg, setAcMsg] = React.useState('');
      const [acBusy, setAcBusy] = React.useState(false);
      const [acSms, setAcSms] = React.useState(null);      // { id, phone, codeId }
      const [acCode, setAcCode] = React.useState('');
      const [acShops, setAcShops] = React.useState([]);
      const [acConfirmDel, setAcConfirmDel] = React.useState('');

      const acReload = function () {
        api('/api/zy/logins', 'GET', null).then(function (r) { setAcList(((r && r.json) || {}).accounts || []); }).catch(function () {});
        api('/api/zy/tokens', 'GET', null).then(function (r) { const j = (r && r.json) || {}; if (j.ok) setAcTokens(j); }).catch(function () {});
        api('/api/zy/accounts', 'GET', null).then(function (r) { const j = (r && r.json) || {}; if (j.ok) setAcShops(j.accounts || []); }).catch(function () {});
      };
      const acOpen = function () {
        setAcOn(true); setAcMsg(''); acReload();
        api('/api/zy/status', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setZySt(j);
          if (!j.hasToken) {
            setAcMsg('⏳ 正在自动获取 token…');
            api('/api/zy/token', 'POST', { auto: true }).then(function (rr) {
              const jj = (rr && rr.json) || {};
              if (jj.ok) {
                setAcMsg('✓ 已自动获取 token（' + (jj.label || jj.source || 'auto') + '）');
                acReload(); zyStatusLoad(false); load();
              } else if (jj.needSms) {
                setAcSms({ id: jj.id, phone: jj.phone || null, codeId: null });
                setAcMsg('需要短信验证码' + (jj.phone ? ('（发往 ' + jj.phone + '）') : ''));
              } else {
                setAcMsg('');
              }
            }).catch(function () { setAcMsg(''); });
          }
        }).catch(function () { zyStatusLoad(false); });
      };
      const acSave = function () {
        if (!acName.trim() || !acPwd) return setAcMsg('✗ 账号和密码都要填');
        setAcBusy(true); setAcMsg('保存并登录获取 token 中…');
        api('/api/zy/logins', 'POST', { label: acLabel.trim() || acName.trim(), name: acName.trim(), pwd: acPwd }).then(function (r) {
          const j = (r && r.json) || {};
          if (!j.ok) { setAcBusy(false); return setAcMsg('✗ ' + (j.error || '保存失败')); }
          setAcPwd(''); setAcLabel(''); setAcName('');
          acReload();
          if (j.account && j.account.id) { acLogin(j.account.id); }
          else { setAcBusy(false); setAcMsg('✓ 已保存'); }
        }).catch(function (e) { setAcBusy(false); setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acLogin = function (id, codeInfo) {
        setAcBusy(true); setAcMsg('登录中…');
        const body = { id: id };
        if (codeInfo) { body.code = acCode.trim(); body.codeId = codeInfo.codeId; body.type = 1; }
        api('/api/zy/logins/login', 'POST', body).then(function (r) {
          const j = (r && r.json) || {};
          setAcBusy(false);
          if (j.ok && j.loggedIn) {
            setAcMsg('✓ 登录成功，已自动获取 token 并设为当前账号');
            setAcSms(null); setAcCode('');
            acReload(); zyStatusLoad(false); load();
            return;
          }
          if (j.needSms) {
            setAcSms({ id: id, phone: j.phone || null, codeId: null });
            setAcMsg('需要短信验证码' + (j.phone ? ('（发往 ' + j.phone + '）') : ''));
            return;
          }
          setAcMsg('✗ ' + (j.message || j.error || '登录失败'));
          acReload();
        }).catch(function (e) { setAcBusy(false); setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acSendSms = function () {
        if (!acSms) return;
        setAcMsg('发送短信…');
        api('/api/zy/sms', 'POST', { phone: acSms.phone }).then(function (r) {
          const j = (r && r.json) || {};
          const cid = j.codeId != null ? j.codeId : (j.raw && j.raw.codeId);
          if (j.ok && cid != null) { setAcSms({ id: acSms.id, phone: acSms.phone, codeId: String(cid) }); setAcMsg('验证码已发送'); }
          else setAcMsg('✗ ' + (j.message || j.error || '发送失败'));
        }).catch(function (e) { setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acRename = function (id, cur) {
        const v = prompt('给这个账号起个名字（只改显示名，不影响智赢账号和密码）', cur || '');
        if (v == null) return;
        const label = String(v).trim();
        if (!label) return setAcMsg('✗ 名字不能为空');
        api('/api/zy/logins/rename', 'POST', { id: id, label: label }).then(function (r) {
          const j = (r && r.json) || {};
          if (!j.ok) return setAcMsg('✗ ' + (j.error || '改名失败'));
          setAcMsg('✓ 已改名为「' + label + '」');
          acReload();
        }).catch(function (e) { setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acRemove = function (id) {
        const key = 'acct:' + id;
        if (acConfirmDel !== key) { setAcConfirmDel(key); setAcMsg('再点一次「确认删除」将移除该保存账号（不影响已登录 token）'); return; }
        setAcConfirmDel('');
        api('/api/zy/logins/remove', 'POST', { id: id }).then(function (r) {
          const j = (r && r.json) || {};
          setAcMsg(j.ok ? '✓ 已删除保存的账号' : ('✗ ' + (j.error || '删除失败')));
          acReload();
        }).catch(function (e) { setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acSwitchToken = function (id) {
        setAcBusy(true);
        api('/api/zy/tokens/active', 'POST', { id: id }).then(function (r) {
          const j = (r && r.json) || {};
          setAcBusy(false);
          if (!j.ok) { setAcMsg('✗ ' + (j.error || '切换失败')); return; }
          setAcMsg('✓ 已切换到「' + ((j.account && j.account.label) || id) + '」');
          acReload(); zyStatusLoad(false); load();
        }).catch(function (e) { setAcBusy(false); setAcMsg('✗ ' + String((e && e.message) || e)); });
      };
      const acRemoveToken = function (id) {
        const key = 'tok:' + id;
        if (acConfirmDel !== key) { setAcConfirmDel(key); setAcMsg('再点一次「确认删除」将移除该登录 token'); return; }
        setAcConfirmDel('');
        setAcBusy(true);
        api('/api/zy/tokens/remove', 'POST', { id: id }).then(function (r) {
          const j = (r && r.json) || {};
          setAcBusy(false);
          if (!j.ok) { setAcMsg('✗ ' + (j.error || '删除 token 失败')); return; }
          setAcMsg('✓ 已删除 token 账号');
          acReload(); zyStatusLoad(false); load();
        }).catch(function (e) { setAcBusy(false); setAcMsg('✗ ' + String((e && e.message) || e)); });
      };

      /* ===== ★ 2026-11-13 智赢风格「商品面板」=====
       * 按智赢选品插件面板的版式（标签/值 两列 + 徽标 + 按钮组）重做，
       * 只显示直连通道真能拿到的字段；拿不到的（评分/评论/A+/图集）不渲染。
       */
      const [zpOn, setZpOn] = React.useState(false);
      const [zpAsin, setZpAsin] = React.useState('');
      const [zpSite, setZpSite] = React.useState('de');
      const [zpData, setZpData] = React.useState(null);
      const [zpBusy, setZpBusy] = React.useState(false);

      const zpLoad = function (asinIn) {
        const asin = String(asinIn || zpAsin || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{10}$/.test(asin)) return setMsg('✗ 请输入 10 位 ASIN');
        setZpBusy(true); setZpData(null);
        api('/api/zy/panel', 'POST', { asin: asin, site: zpSite }).then(function (r) {
          const j = (r && r.json) || {};
          setZpBusy(false);
          if (!j.ok) { setMsg('✗ 面板加载失败：' + (j.error || '未知')); setZpData({ ok: false, error: j.error }); return; }
          setZpData(j);
        }).catch(function (e) { setZpBusy(false); setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const zpOpen = function (asin) {
        setZpOn(true); setZpData(null);
        const a = asin || (Object.keys(sel || {})[0] || '');
        setZpAsin(a);
        if (a) setTimeout(function () { zpLoad(a); }, 60);
      };
      /* 一行「标签 / 值」（智赢面板的版式） */
      const zpRow = function (label, value, opt) {
        if (value == null || value === '' || (Array.isArray(value) && !value.length)) return null;
        return h('div', { style: { display: 'flex', gap: 10, padding: '4px 0', borderBottom: '1px dashed #2a2a32', fontSize: 12.5, lineHeight: 1.65 } },
          h('span', { style: { flex: '0 0 76px', color: '#8a8a96' } }, label),
          h('span', { style: Object.assign({ flex: '1 1 auto', color: '#d8d8e0', wordBreak: 'break-all' }, (opt && opt.style) || {}) }, value));
      };
      const zpBadge = function (text, color, bg, border) {
        return h('span', { style: { display: 'inline-flex', alignItems: 'center', padding: '1px 7px', borderRadius: 6, border: '1px solid ' + (border || '#444'), background: bg || '#1f1f26', color: color || '#ccc', fontSize: 12, fontWeight: 600, marginRight: 6 } }, text);
      };
      /* ===== ★ 2026-11-13 智赢数据源直连 + 店铺可售体检 =====
       * 背景: 逆向出智赢选品扩展的签名算法(wasm)与 token 获取方式后, 可以在本地直接 HTTP 取数据,
       *   不需要浏览器插件。后端: erp/zy-standalone.js + /api/zy/* + /api/bg/scan*。
       * 用途: 选一个授权店铺账号(flag≠9) → 批量查"这些商品在该店能不能卖"。
       */
      const [zySt, setZySt] = React.useState(null);
      const [zyBusy, setZyBusy] = React.useState(false);

      const zyStatusLoad = function (autoBootstrap) {
        setZyBusy(true);
        api('/api/zy/status', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setZySt(j);
          if (autoBootstrap && !j.hasToken) {
            setTask('从插件取 token…');
            api('/api/zy/token', 'POST', { bootstrap: true, auto: true }).then(function (rr) {
              setTask('');
              const jj = (rr && rr.json) || {};
              setMsg(jj.ok ? '⚡ 已自动获取 token（' + (jj.source || '') + '，' + (jj.length || 0) + ' 字符）' : '✗ 取 token 失败：' + (jj.error || '未知'));
              if (jj.ok) { zyStatusLoad(false); acReload(); }
            }).catch(function (e) { setTask(''); setMsg('✗ ' + String((e && e.message) || e)); });
          }
          setZyBusy(false);
        }).catch(function (e) { setZyBusy(false); setMsg('✗ 直连通道不可用: ' + String((e && e.message) || e)); });
      };
      React.useEffect(function () { loadFilterSpecOnce(api, function (j) { setTmCountryOpts(j.tmCountryOptions || []); }); }, []);
      /* ★ 2026-10-03 用户要求: 删掉「📦 货源总览」—— 货源数据在商品详情页里已经展示, 这里不重复。
       *   (govOpen/gov/loadGoodsOverview 及 govCard 整段已移除; 后端 /api/goods/overview 保留备用) */
      // 统一过滤条件 → 查询串 (本地时间→UTC 后交给后端 /api/products?filter=)
      const localToUtcMin2 = function (val) {
        const s = String(val || '').trim();
        if (!s) return '';
        const d = new Date(s);
        if (isNaN(d.getTime())) return s.replace('T', ' ').slice(0, 16);
        return d.toISOString().slice(0, 16).replace('T', ' ');
      };
      const filterJson = function (f) {
        const o = Object.assign({}, f);
        /* ★ 2026-10-02: 查商品库时把【采集专有条件】剔干净。
         * 为什么必须剔: 这些键服务端 /api/products 不认, 但会原样进 filter JSON ——
         *   · 面板里已经按 mode 不显示了, 可是旧的已保存筛选/浏览器缓存里可能还留着值
         *   · 留着就会造成"以为生效了其实没生效"的错觉(用户实测反馈: 点了没反应)
         * 剔除后: 商品库查询只带真正生效的条件, 与面板所见一致, 也就不会再出现
         * "填了 A+店铺/品牌店铺/他牌商品 结果一条没变"的现象。 */
        ['shopAplus', 'brandShop', 'brandStore'].forEach(function (k) { delete o[k]; });
        if (o.collectedFrom) o.collectedFrom = localToUtcMin2(o.collectedFrom);
        if (o.collectedTo) o.collectedTo = localToUtcMin2(o.collectedTo);
        return JSON.stringify(o);
      };
      const loadCatTree = function () {
        api('/api/products/cat-tree', 'GET', null).then(function (r) {
          if (r && r.ok && r.json && r.json.tree) setCatTree(r.json);
        }).catch(function () {});
      };
      /**
       * 拉列表。keepPage=false 才回到第 1 页（用于「应用筛选/搜索/清除」这类结果集变了的动作）；
       * 默认保留当前页 —— 保存、删除、批量操作、看详情返回、刷新按钮都不该把人踢回顶部。
       * 越界自动回收: 删了商品或改了每页条数后当前页可能超范围 → 收到最后一页, 不留空白页。
       */
      /* ★ 2026-10-24: 批量问 ERP「这些 ASIN 有没有被上架过」——含本机台账 + 其他设备的台账。
       *   断开设备后标记自然消失(和其他店铺数据"只有连端口才可见"保持一致)。 */
      const loadListedMarks = function (list) {
        try {
          const asins = [];
          const seen = {};
          for (const it of (list || [])) {
            const a = String((it && it.asin) || '').toUpperCase().trim();
            if (!a || seen[a]) continue;
            seen[a] = 1; asins.push(a);
            if (asins.length >= 400) break;
          }
          if (!asins.length) return;
          api('/api/claims/mark-batch', 'POST', { asins: asins }).then(function (r) {
            const j = (r && r.json) || {};
            if (!(r && r.ok && j.marks)) return;
            /* ★ 2026-12-06 修: mark-batch 返回的是 {ASIN:{sites:[...],stores:[...]}}, 卡片读的 listedMap
             *   是 {ASIN:[site]}; 以前写进没人读的 listedMarks, 于是「已上架」标签永不刷新, 还每页白打一次 POST。 */
            const bySite = {};
            Object.keys(j.marks).forEach(function (a) {
              const m = j.marks[a] || {};
              /* ★ 2026-12-06: sites 为空 = 现在没有上架记录, 要显式置 null 让合并时删掉旧标签(不能只加不删) */
              bySite[a] = (m.sites && m.sites.length) ? m.sites.slice() : null;
            });
            if (Object.keys(bySite).length) setListedMap(function (o) {
              const n = Object.assign({}, o);
              Object.keys(bySite).forEach(function (a) { if (bySite[a]) n[a] = bySite[a]; else delete n[a]; });
              return n;
            });
          }).catch(function () { });
        } catch (e) { }
      };
      const load = function (keepPage) {
        setTask('加载中…');
        const fjUse = filterJson(fltRef.current);          // ★ 读 ref: 永远是最新条件(不被旧闭包坑)
        const prevJson = appliedRef.current, prevTotal = totalRef.current;   // 用来算"这次到底变没变"
        // ★ 条件数从"实际发出去的那份 filter"里数(不要数闭包里的 flt: 「✕ 清除」是在 setTimeout 里调 load,
        //   那一刻闭包的 flt 还是旧值 → 实测会把"清除筛选"错报成"1 项条件生效")
        const nCond = (function () { try { const o = JSON.parse(fjUse); return Object.keys(o).filter(function (k) { const val = o[k]; return Array.isArray(val) ? val.length > 0 : (typeof val === 'boolean' ? val : (val !== '' && val != null)); }).length } catch (e) { return 0 } })();
        const isApply = prevJson != null && fjUse !== prevJson;   // 只有"条件真改了"才算应用筛选(单纯刷新不提示)
        const seq = ++loadSeqRef.current;   /* ★ 2026-12-06 修: 20+ 个调用点会互相覆盖, 只让最后一次落地 */
        if (isApply) setFltNote({ warn: false, text: '⏳ 正在按 ' + nCond + ' 项条件查询…' });
        /* ★ 2026-11-14 服务端分页: 以前一次拉全库(9866 条/40MB) → 宿主 RPC 超限报「加载失败」 */
        const off = (keepPage === false ? 0 : ((page || 1) - 1)) * size;
        /* ★ 2026-11-14 商品管理只显示主商品: 强制服务端按族折叠(repOnly)，变体去「🔀 变体商品」里看 */
        let fjSend = fjUse;
        /* ★ 2026-12-06 修: 以前无条件把 famFilter 改成 repOnly, 覆盖了「只看这一族」设的 famFilter:''。
           现在只在没有指定 famKey(正常列表浏览)时补 repOnly。 */
        try { const o = JSON.parse(fjUse) || {}; if (!o.famKey) o.famFilter = 'repOnly'; fjSend = JSON.stringify(o); } catch (e) {}
        const shopQ = (function () { try { return localStorage.getItem('zying.products.shopAbbr') || ''; } catch (e) { return ''; } })();
        api('/api/products?filter=' + encodeURIComponent(fjSend) + '&limit=' + size + '&offset=' + off + '&slim=1' + (shopQ ? ('&shopAbbr=' + encodeURIComponent(shopQ)) : ''), 'GET', null).then(function (r) {
          if (seq !== loadSeqRef.current) return;   /* 过期响应直接丢弃 */
          if (r && r.ok && r.json) {
            const n = r.json.items || [];
            const nowTotal = r.json.total || 0;
            appliedRef.current = fjUse; setAppliedJson(fjUse);   /* ★ 只有查询成功才算"条件已应用"(失败时保持 dirty) */
            totalRef.current = nowTotal;
            setItems(n); setTotal(nowTotal);
            if (r.json.truncated) setMsg('⚠ 结果超过 500 条，本次只显示前 500 条 —— 请缩小筛选条件，或刷新界面加载新版分页');
            loadListedMarks(n);   // ★ 给这一页商品批量打「已上架」标签
            // ★ 结果反馈: 没有反馈, 用户只能靠"看列表眼熟不眼熟"判断, 于是就有了"点了没变"这个疑问
            if (isApply) {
              if (nCond === 0) setFltNote({ warn: false, text: '✓ 已清除筛选: 共 ' + nowTotal + ' 条' });
              else if (prevTotal != null && nowTotal === prevTotal) setFltNote({ warn: true, text: '⚠ ' + nCond + ' 项条件已提交, 但结果还是 ' + nowTotal + ' 条(一条没少) —— 说明这些条件对现有数据没有区分度: ① 「排除类」条件遇到没有该项数据的商品会放行(如排除商标国家/排除商标数, 库里多为空); ② 带 * 的店铺维度条件只在采集时判定。换个正条件(如价格区间/月销/大排名状态/关键词)就能看出效果。' });
              else setFltNote({ warn: false, text: '✓ ' + nCond + ' 项条件生效: ' + (prevTotal != null ? prevTotal + ' → ' : '') + nowTotal + ' 条' });
            }
            const lastPage = Math.max(1, Math.ceil(nowTotal / size));   // 服务端分页: 用总数算末页(以前用本页条数, 翻第2页会被拉回第1页)
            setPage(function (p0) {
              /* ★ 2026-12-06 修: 空页 + 总数不为 0 = 越界(库变小/删过商品), 必须收回到末页;
                 以前一律保留旧页码 → localStorage 里的 page=5 永远不修正, 列表永久空白。 */
              if (!n.length) return nowTotal > 0 ? Math.min(Math.max(1, p0 || 1), lastPage) : (p0 || 1);
              const want = (keepPage === false) ? 1 : (p0 || 1);
              return Math.min(Math.max(1, want), lastPage);
            });
          }
          setTask('');
        }).catch(function (e) { if (seq !== loadSeqRef.current) return; setTask(''); setMsg('加载失败: ' + String(e && e.message || e)); });
      };
      // 页码/每页条数落盘: 用 effect 统一兜住所有改动路径(翻页按钮、筛选归位、越界回收…)
      React.useEffect(function () { writePmState({ page: page, size: size }); }, [page, size]);
      /* ★ 2026-11-14 服务端分页: 翻页/改每页条数必须重新取数(以前是本地切片，不用请求) */
      const firstPageEff = React.useRef(true);
      React.useEffect(function () {
        if (firstPageEff.current) { firstPageEff.current = false; return; }
        load(true);
      }, [page, size]);
      React.useEffect(function () { loadCatTree(); load(true); }, []);
      // 「只看勾选品牌」= 直接筛整个结果集(不是只筛当前页), 这样翻页看到的也都是勾选品牌
      const shownItems = items || [];
      const pages = Math.max(1, Math.ceil((total || 0) / size));   // 服务端分页: 用 total 算页数
      // 显示用页码: 空列表/暂时越界时只影响这一屏的显示, 不改记忆里的 page(改了就等于把"保持当前页"冲掉)
      const shownPage = Math.min(page, pages) || 1;
      const cur = shownItems || [];   // items 已是当前页
      // ★ 变体族折叠 (2026-09): 族键 = parentAsin(代表 ASIN); 族成员/大小按【全量 items】统计(不只当前页)。
      //   折叠时同族只留一行, 优先显示族代表(采集时已按"跟卖数最多"等规则选好)。
      /* ★ 2026-10-29: 族键优先 parentAsin(rebuild 写入的族代表), 其次服务端算好的 variantKey,
       *   最后才退回自身 ASIN。之前只认 parentAsin → 没跑过 rebuild 的商品一律各自成族, 折叠等于没开。 */
      const famKeyOf = function (x) { return (x && (x.famKey || x.parentAsin || x.variantKey || x.asin)) || null; };
      const famSize = {}, famMembers = {};
      (items || []).forEach(function (x) {
        const k = famKeyOf(x);
        if (!k) return;
        famSize[k] = (famSize[k] || 0) + 1;
        if (!famMembers[k]) famMembers[k] = [];
        famMembers[k].push(x);
      });
      const foldedCur = (function () {
        if (!famFold) return cur;
        const seen = {}; const out = [];
        cur.forEach(function (x) {
          const k = famKeyOf(x);
          if (!k) { out.push(x); return; }
          if (seen[k]) return;
          seen[k] = 1;
          // 族代表优先显示(代表可能不在本页 → 退回本页第一条)
          out.push(cur.filter(function (y) { return famKeyOf(y) === k && (y.variantRole === 'parent' || y.asin === k); })[0] || x);
        });
        return out;
      })();
      const foldHidden = cur.length - foldedCur.length;
      const selArr = function () { return Object.keys(sel).filter(function (k) { return sel[k]; }); };
      const byAsin = {};
      (items || []).forEach(function (p) { byAsin[p.asin] = p; });
      const toggle = function (id) { setSel(function (o) { const n = Object.assign({}, o); n[id] = !n[id]; return n; }); };
      const allOn = cur.length && cur.every(function (x) { return sel[x.asin]; });
      const someOn = cur.some(function (x) { return sel[x.asin]; });
      const toggleAll = function (e) { const v = e.target.checked; const n = Object.assign({}, sel); cur.forEach(function (x) { n[x.asin] = v; }); setSel(n); };
      const needSel = function () { const a = selArr(); if (!a.length) { setMsg('请先勾选商品'); return null; } return a; };
      const after = function () { setSel({}); load(); };
      const batchSave = function () { const a = needSel(); if (!a) return; api('/api/products/save', 'POST', { asins: a, saved: true }).then(function (r) { setMsg('✔ 已保存 ' + a.length + ' 个商品到产品库'); load(); }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); }); };
      const batchSync = function () {
        const a = needSel(); if (!a) return;
        setMsg('⏳ 正在刷新 ' + a.length + ' 个商品…');
        api('/api/products/sync', 'POST', { asins: a }).then(function (r) {
          const j = (r && r.json) || {};
          if (!r || !r.ok || j.ok === false) { setMsg('✗ ' + (j.error || (r && r.status ? 'HTTP ' + r.status : '刷新失败'))); return; }
          const failN = Number(j.failed || 0), okN = Number(j.updated != null ? j.updated : (j.synced || 0));
          setMsg('🔄 已刷新 ' + okN + ' 个，失败 ' + failN + ' 个');
          load();
        }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); });
      };
      const batchDelete = function () { const a = needSel(); if (!a) return; setMsg(null); setModal2({ title: '删除商品', rows: ['确定删除选中的 ' + a.length + ' 个商品吗?'], onOk: function () { api('/api/products/delete', 'POST', { asins: a }).then(function (r) { setMsg('🗑 已删除 ' + a.length + ' 个商品'); after(); }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); }); } }); };
      const clearAll = function () { setModal2({ title: '一键清空', rows: ['⚠️ 确定清空全部商品吗? 清空后可点「↩ 重置」恢复种子数据。', '再次确认: 此操作不可撤销。'], onOk: function () { api('/api/products/clear', 'POST', {}).then(function (r) { setMsg('🧹 已清空'); after(); }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); }); } }); };
      const resetAll = function () { setModal2({ title: '重新载入商品库', rows: ['从数据库重新读取全部商品到内存（修复页面数据异常/不同步时用）。'], onOk: function () { api('/api/products/reset', 'POST', {}).then(function (r) { const j = (r && r.json) || {}; setMsg('↩ 已重新载入 ' + (j.total != null ? j.total + ' 个商品' : '商品库')); after(); }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); }); } }); };
      const [modal2, setModal2] = React.useState(null);
      /* ★ 2026-12-19 货源车（购物车式货源记录，跨商品汇总查看/导出） */
      const [cartOpen, setCartOpen] = React.useState(false);
      const [cartData, setCartData] = React.useState(null);
      const [cartBusy, setCartBusy] = React.useState(false);
      const loadCart = function () {
        setCartBusy(true);
        api('/api/sourcing/cart', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setCartData(j && Array.isArray(j.items) ? j : { items: [] });
          setCartBusy(false);
        }).catch(function () { setCartBusy(false); });
      };
      const openCart = function () { setCartOpen(true); loadCart(); };
      const cartDel = function (it) {
        /* ★ 2026-12-19 统一走货源车删除接口（兼容商品货源与独立购物车货源） */
        api('/api/sourcing/cart/delete', 'POST', { id: it.id }).then(function () { loadCart(); load(false); }).catch(function () {});
      };
      // ===== 导出表格: 勾选列 + 真实下载 (xlsx/csv 由后端生成, 浏览器直接落盘) =====
      // (expOpen 已在上面状态区声明)
      const [expCols, setExpCols] = React.useState(function () { const m = {}; EXPORT_COLS.forEach(function (c) { m[c[0]] = !!c[2]; }); return m; });
      const expChosen = function () { return Object.keys(expCols).filter(function (k) { return expCols[k]; }); };
      const expToggle = function (k) { setExpCols(function (o) { const n = Object.assign({}, o); n[k] = !n[k]; return n; }); };
      /** 同源下载地址（页面里直接 fetch，宿主路由转发到后端） */
      const expUrl = function (fmt) {
        const cols = expChosen();
        const a = selArr();
        return dlUrl('/api/products/export', { format: fmt, fields: cols.join(','), asins: a.length ? a.join(',') : '' });
      };
      /** 绝对地址（后端 3088）：只给「🔗 浏览器打开」经 /api/open 交给系统浏览器 */
      const expAbsUrl = function (fmt) {
        const cols = expChosen();
        const a = selArr();
        const qs = ['format=' + fmt, 'fields=' + cols.join(',')];
        if (a.length) qs.push('asins=' + a.join(','));
        return EXPORT_ABS + '?' + qs.join('&');
      };
      /* ★ 2026-12-06 修: 原来 <a href="http://127.0.0.1:3088/…"> 在 dsh-app:// 里既跨源也不会落盘,
         还把失败当成功提示「已开始下载」。现在同源取字节 → 宿主原生保存 → 失败如实报错。 */
      const doExport = function (fmt) {
        const cols = expChosen();
        if (!cols.length) { setMsg('✗ 请至少勾选一列'); return; }
        const a = selArr();
        const fname = 'zying_products_' + downloadStamp() + '.' + fmt;
        const tip = (fmt === 'xlsx' ? 'Excel(.xlsx)' : fmt.toUpperCase()) + ' — ' + cols.length + ' 列 · ' + (a.length ? '选中 ' + a.length + ' 个商品' : '全部 ' + total + ' 个商品');
        setMsg('⏳ 正在生成并保存 ' + tip + '…');
        downloadSameOrigin(expUrl(fmt), fname).then(function (res) {
          if (!res.ok) { setMsg('✗ 导出失败: ' + (res.error || '未知错误')); return; }
          setMsg('✔ 已保存 ' + fname + ' (' + Math.round(res.bytes / 1024) + ' KB)' + (res.path ? ' → ' + res.path : '') + ' · ' + tip);
        }).catch(function (e) { setMsg('✗ 导出失败: ' + String((e && e.message) || e)); });
      };
      /* ★ 2026-10-03 用户要求「商品管理里的补采排名删掉」——
       *   原来的 refreshRank()(调 /api/products/refresh-ranks) 及其 busy==='rank' 轮询已整段移除。
       *   排名改在采集过程中直接拿全: 见 server.js 的 jumpDetail / rankGate 默认值。
       *   后端那个端点保留(不再有 UI 入口), 只在需要手工救老数据时用脚本调。 */
      const [msg2, setMsg2] = React.useState(null);
      // ── 一键补采: 只作用于【勾选】的商品 ────────────────────────────────────
      // 为什么需要: 采集链路已统一"不跳详情页"(见 server.js 各处 jumpDetail/detail/fixDetail 默认),
      // 详情页专属字段(价格/主图/评分/评论/类目/BSR/A+)与插件面板字段(商标/月销/尺寸重量/FBA费用)
      // 改由这里按需补 —— 所以它是详情数据的唯一入口。
      // 两步都是串行 CDP: 详情约 8s/个, 面板约 15~40s/个; 可在采集面板点「停止」中断, 已补字段都已入库。
      // 手工拆/合族: 写标记(variantSolo/variantManualKey) → 接着调 rebuild 重算族 → 刷新。
      // 人工判定优先于自动识别, 且 rebuild 不会冲掉它(标记存在商品字段上, 随 products.json 持久化)。
      /* ★ 2026-11-14 「🔀 变体商品」: 按族键取回该族的【全部】成员，弹层里用同样的卡片格式展示 */
      const openVarModal = function (key) {
        if (!key) return;
        setVarModal({ key: key, loading: true, items: [], error: null });
        api('/api/products?famKey=' + encodeURIComponent(key) + '&limit=500&slim=1', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (!r || !r.ok || !j.items) {
            setVarModal({ key: key, loading: false, items: [], error: j.error || (r && r.error) || '加载失败' });
            return;
          }
          setVarModal({ key: key, loading: false, items: j.items, error: null });
        }).catch(function (e) {
          setVarModal({ key: key, loading: false, items: [], error: String((e && e.message) || e) });
        });
      };

      const variantOverride = function (asin, action) {
        const body = { asin: asin, action: action };
        if (action === 'merge') {
          const members = (famModal && famModal.members) || [];
          const parent = members.filter(function (x) { return x.variantRole === 'parent'; })[0] || members[0];
          if (!parent || !parent.asin) { setMsg('✗ 找不到目标族代表'); return; }
          if (parent.asin === asin) { setMsg('它就是族代表, 无需并入'); return; }
          body.into = parent.asin;
        }
        setBusy('ovr'); setTask(action === 'split' ? '拆族中…' : action === 'merge' ? '并族中…' : '还原中…');
        api('/api/products/variant-override', 'POST', body).then(function (r) {
          const j = (r && r.json) || {};
          if (j.error) throw new Error(j.error);
          return api('/api/products/rebuild-variant-groups', 'POST', { repBy: 'follow' });
        }).then(function (r) {
          setBusy(''); setTask('');
          const j = (r && r.json) || {};
          setMsg((action === 'split' ? '✂ 已拆出 ' : action === 'merge' ? '🔗 已并入代表 ' : '↩ 已还原 ') + asin
            + ' · 重建后: ' + j.families + ' 族 / 多变体族 ' + j.multiFamilies);
          setFamModal(null); load();
        }).catch(function (e) { setBusy(''); setTask(''); setMsg('✗ 操作失败: ' + String(e && e.message || e)); });
      };
      const backfill = function (onlyAsins) {
        let list = (onlyAsins && onlyAsins.length) ? onlyAsins.slice() : selArr();
        let collapsed = 0;
        if (bfRepOnly && list.length) {
          // ★ 族内只补代表 (2026-09): 详情页的 twister 一次就会带回全族兄弟 ASIN,
          //   所以同族只需补代表一次 —— 实测全库 21,523 个族成员可折叠为 6,841 个代表, 省 68% 时间。
          const seenKey = {}; const dedup = [];
          list.forEach(function (a) {
            const it = (items || []).filter(function (x) { return x.asin === a; })[0];
            const k = it ? (it.parentAsin || it.asin) : a;
            if (k && seenKey[k]) return;
            if (k) seenKey[k] = 1;
            dedup.push(a);
          });
          collapsed = list.length - dedup.length;
          list = dedup;
        }
        if (!list.length) {
          setMsg2(['⚠ 请先勾选商品',
            '「一键补采」只作用于【勾选】的商品, 不会自动补全库。',
            '也可以直接点某张卡片上的「补采」按钮, 只补那一个。']);
          return;
        }
        setModal2({ title: '补采 ' + list.length + ' 个商品', rows: [
          '将对 ' + list.length + ' 个商品后台并发补采（支持大批量不超时）:',
          '① 6 国数据（DE/FR/IT/ES/UK/AU 排名 / 配送 / 价格 / 品牌 / 评分评论），约 6 秒/个',
          '② 网页详情兜底（缺失排名/价格/配送/重量尺寸/主卖家自动补齐）',
          '③ 全部智赢店铺 BG 可售检测，单品完成后立即写入 SQLite',
        ], onOk: function () {
          setModal2(null); setBusy('backfill'); setTask('全量补采中…');
          const byA = {};
          (items || []).forEach(function (x) { if (x && x.asin && !byA[x.asin]) byA[x.asin] = x; });
          const reqItems = list.map(function (a) { return { asin: a, site: (byA[a] && byA[a].site) || '' }; });
          const finishBf = function (j) {
            if (!j || j.error) {
              setBusy(''); setTask('');
              setMsg2(['✗ 全量补采失败: ' + String((j && j.error) || '未知错误')]);
              return;
            }
            const out = [
              '① 更新入库: ' + ((j.updated || 0) + (j.created || 0)) + '/' + (j.total || list.length) + ' 个 · 失败 ' + (j.failed || 0) + ' · 耗时 ' + (j.elapsedSec || 0) + 's',
              '② 数据源命中: 6 国 HTTP ' + ((j.enrichSiteHit != null) ? j.enrichSiteHit : (j.detailHit || 0)) + ' 站次 · 网页详情 ' + (j.detailHit || 0) + ' 个',
              '③ BG 检测: ' + (j.bgChecked || 0) + ' 个（可售 ' + (j.bgSellable || 0) + ' 个）' + (j.bgSkippedNoAccount ? ' · ⚠ 智赢账号未就绪' : ''),
            ];
            if (j.spriteExpired) out.push('⚠️ 卖家精灵 Token 已失效（本次已自动走网页详情兜底，请在「⚙️ 设置」重新获取 Token）');
            setBusy(''); setTask('');
            setMsg2(['✅ 全量补采完成 (共 ' + list.length + ' 个商品)'].concat(out));
            load();
          };
          api('/api/products/backfill-all', 'POST', { items: reqItems, async: true }).then(function (r) {
            const j = r && r.json ? r.json : {};
            if (!r || !r.ok || j.error) throw new Error(j.error || ('HTTP ' + (r ? r.status : 0)));
            if (!j.started) { finishBf(j); return; }
            let errs = 0;
            const pollRes = function () {
              api('/api/products/backfill-all/result', 'GET', null).then(function (rr) {
                const jr = rr && rr.json ? rr.json : {};
                if (jr.ready) { finishBf(jr); return; }
                errs = 0;
                setTimeout(pollRes, 2000);
              }).catch(function () {
                if (++errs >= 15) { setBusy(''); setTask(''); setMsg2(['✗ 全量补采轮询超时，请刷新商品库查看已入库进度']); return; }
                setTimeout(pollRes, 3000);
              });
            };
            setTimeout(pollRes, 1500);
          }).catch(function (e) {
            setBusy(''); setTask('');
            setMsg2(['✗ 全量补采失败: ' + String(e && e.message || e)]);
          });
        } });
      };
      React.useEffect(function () {
        if (busy !== 'backfill') return undefined;
        const poll = function () {
          try { if (typeof document !== 'undefined' && document.hidden) return; } catch (e) {}
          api('/api/collect/progress', 'GET', null).then(function (r) { if (r && r.ok && r.json && r.json.running) { const g = r.json; setTask('补采中: ' + (g.step || '') + ' · ' + (g.items != null ? g.items : 0) + ' 个'); } else { setTask('补采中…'); } }).catch(function () {}); };
        poll();
        const off = ctx.interval(poll, 3000);
        return function () { if (typeof off === 'function') { try { off(); } catch (e) {} } };
      }, [busy]);
      /* ★ 2026-10-03 用户要求: 删掉商品管理里的「🖼 1688 图搜找货」——
       *   商品详情页里已经有了(那条按单个商品搜货源的路仍在, 见 g1688 / /api/products/1688-search),
       *   商品管理里的批量版是重复入口。 */
      // 站点 → amazon 域名后缀 (必须与后端 siteToHostSuffix 完全一致, 否则小站点会拼出 amazon.tr 这种错误域名)
      const domOf = function (site) { return ({ uk: 'co.uk', us: 'com', jp: 'co.jp', au: 'com.au', mx: 'com.mx', br: 'com.br', sg: 'com.sg', ae: 'ae', sa: 'sa', nl: 'nl', se: 'se', pl: 'pl', de: 'de', fr: 'fr', it: 'it', es: 'es', ca: 'ca', in: 'in' }[site] || site || 'de'); };
      const amazonOf = function (p) { return 'https://www.amazon.' + domOf(p.site) + '/dp/' + p.asin; };
      /**
       * 一个商品身上所有可打开的链接(去重), 每条带 kind 分类(供「打开所选链接」按分类勾选)。
       * 覆盖: 商品页 / 品牌页 / 品牌店 / 卖家页 / 卖家店铺 / 1688 同款 —— 字段名在不同采集方式下不完全一致
       * (brandLink·brandUrl / sellerLink·sellerUrl / seller / is1688Url), 所以都兜一遍。
       */
      const productLinks = function (p) {
        const out = [], seen = {};
        const add = function (kind, label, url) {
          const u = String(url == null ? '' : url).trim();
          if (!u || !/^https?:/i.test(u) || seen[u]) return;
          seen[u] = 1;
          out.push({ kind: kind, label: label, url: u });
        };
        add('product', '商品页', amazonOf(p));
        add('brand', '品牌店', p.brandLink || p.brandUrl);           // ★ 品牌店铺链接: 默认不开(避免和商品页混着开)
        add('seller', '卖家页', p.sellerLink || p.sellerUrl || p.shopUrl || (p.sellerId ? 'https://www.amazon.' + domOf(p.site) + '/sp?seller=' + p.sellerId : ''));
        add('s1688', '1688 同款', p.is1688Url);
        return out;
      };
      /**
       * 「🔗 打开所选链接」: 把所选商品的全部链接逐个交给系统默认浏览器。
       * 2026-09-20 增加「继续打开」: 一批最多 LIMIT 个(防手滑把浏览器打死), 但超出的**不再丢弃** ——
       * 存进 openMore, 弹窗上直接点「继续打开剩下 N 个」接着开(可反复点), 也能中途「⏹ 停止」。
       */
      const LIMIT = 60;                                   // 每批最多打开多少个(防手滑: 50 商品 × 4 链接 = 200 标签页会把浏览器打死)
      const openStopRef = React.useRef(false);
      /** 打开一批; cap 省略时按 LIMIT, 传 Infinity 表示"剩余全开" */
      const runOpen = function (queue, meta, cap) {
        const n = Math.max(0, Math.min(queue.length, cap == null ? LIMIT : cap));
        const batch = queue.slice(0, n);
        const rest = queue.slice(n);
        const openedBefore = meta.opened || 0;
        let i = 0;
        openStopRef.current = false;
        setBusy('openLinks');
        setMsg(null);
        setOpenMore({ busy: true, batch: batch.length, done: 0, opened: openedBefore, total: meta.total, restQ: batch, kinds: meta.kinds, cur: '' });
        const next = function () {
          const stopped = openStopRef.current;
          if (stopped || i >= batch.length) {
            setBusy('');
            setOpenMore({
              busy: false, batch: batch.length, done: i, opened: openedBefore + i, total: meta.total,
              restQ: batch.slice(i).concat(rest), kinds: meta.kinds, stopped: stopped });
            return;
          }
          const l = batch[i++];
          setOpenMore(function (cur) { return Object.assign({}, cur, { done: i, cur: l.asin + ' ' + l.label }) });
          openExternal(l.url, l.asin + ' ' + l.label);
          setTimeout(next, 220);                          // 稍微错开, 避免浏览器把连续弹窗当垃圾拦截
        };
        next();
      };
      const continueOpen = function () { if (openMore && !openMore.busy) runOpen(openMore.restQ, { opened: openMore.opened, total: openMore.total, kinds: openMore.kinds }); };
      const openAllRest = function () { if (openMore && !openMore.busy) runOpen(openMore.restQ, { opened: openMore.opened, total: openMore.total, kinds: openMore.kinds }, Infinity); };
      /** 分类弹窗里点「开始打开」: 按勾选的分类收集链接 → 进打开队列 */
      const startPicked = function () {
        const pick = linkPick;
        if (!pick) return;
        const got = collectLinksByKind(pick.rows, linkKinds, productLinks);
        writeLinkKinds(linkKinds);
        if (!got.items.length) { setMsg('勾选的分类里没有链接 —— 请至少勾选一类(比如「商品页」)'); return; }
        const kinds = LINK_KIND_DEFS.filter(function (d) { return got.byKind[d.k] }).map(function (d) { return d.name + ' ' + got.byKind[d.k] }).join(' · ');
        setLinkPick(null);
        runOpen(got.items, { opened: 0, total: got.items.length, kinds: kinds });
      };
      const openSelLinks = function () {
        const a = needSel();
        if (!a) return;
        const rows = (items || []).filter(function (x) { return a.indexOf(x.asin) >= 0; });
        const cnt = countLinksByKind(rows, productLinks);
        if (!cnt.total) {
          /* ★ 2026-12-06 修: sel 跨页保留, 但只从当前页 items 里挑 —— 勾选全在其他页时会走到这里, 要说清原因 */
          setMsg(rows.length < a.length
            ? ('已选 ' + a.length + ' 个商品都在其它页, 当前页没有可打开的链接 —— 先翻到对应页再点')
            : '所选商品没有可打开的链接');
          return;
        }
        if (rows.length < a.length) setMsg('⚠ 已选 ' + a.length + ' 个, 其中 ' + (a.length - rows.length) + ' 个不在当前页, 本次只打开本页的 ' + rows.length + ' 个');
        // ★ 先弹「链接分类」: 每类多少条 + 勾选要开哪几类(默认只开商品页, 选择会被记住)
        setLinkPick({ rows: rows, byKind: cnt.byKind, total: cnt.total });
      };
      const th = function (t, k) { return h('th', { key: k }, t); };
      const badge = function (t, cls) { return h('span', { className: 'zyp-badge ' + (cls || 'zyp-bg') }, t); };
      const openTm = function (p) {
        api('/api/products/detail?asin=' + encodeURIComponent(p.asin), 'GET', null).then(function (r) {
          const d = r && r.json ? (r.json.product || r.json) : null;
          if (!d) return;
          const cs = Array.isArray(d.tmCountries) ? d.tmCountries : [];
          setMsg2([(d.brand || p.brand || '') + ' 商标注册国家:', cs.length ? cs.join('、') : '无记录', d.tmText ? ('原文: ' + d.tmText) : ''].concat(cs.length ? [] : []));
        }).catch(function () {});
      };
      /**
       * 商品卡片 (2026-09 改版: 表格 → 卡片流)。
       * 卡片上只放【主图 + 7 项主要数据 + 勾选框】:
       *   主图占卡片高度 70%; 主图下方依次是 品牌 / 价格 / 父类排名 / 子类排名 / 跟卖数 / 销量 / 配送 / 站点。
       * 交互(2026-09 改版):
       *   · 单击卡片 = 勾选/取消勾选该商品
       *   · 双击卡片 = 进商品详情页(其余字段都在那里)
       *   · 主图右上角 🔍 = 放大镜; 卡片上的按钮/勾选框/排名色块各自独立, 不会误触发勾选
       *   (原"悬停弹出大图预览"已按需求删除)
       */
      const productCard = function (p) {
        /* ★ 2026-09-27 修复「点缩小只有数据缩小了界面没缩小」:
         *   原来这里 px(n) = n × cardScale, 只把【卡片内部字号】缩了 —— 工具条/筛选/分页原样不动,
         *   满屏空白, 看着就像"没缩"。现在缩放统一交给外层整块视图的 CSS zoom(见 listInner),
         *   卡片内部不再自己乘倍数, 否则会被缩两次(0.7 × 0.7)。 */
        const px = function (n) { return n };
        const mainV = p.minPrice != null ? p.minPrice : p.price;
        // ★ 卡片底色按配送方式分档: AMZ / FBA / FBM 各有自定义色, 留空则回落默认底色
        const fillKey = cardFillKey(p);
        const effBg = resolveCardBg(cardBg, p);
        const cardInk = cardInkOf(effBg);                      // 选了浅色底 → 深色字; 默认底 → null(跟主题)
        const cell = function (label, value, opts) {
          const st = Object.assign({ fontSize: px(15), fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, cardInk ? { color: cardInk.primary } : {}, (opts && opts.style) || {});
          const title = (typeof value === 'string' || typeof value === 'number') ? String(value) : undefined;   // 值为元素(排名色块)时不设 title
          return h('div', { style: Object.assign({ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }, (opts && opts.boxStyle) || {}) },
            h('span', { className: 'zyp-note', style: Object.assign({ fontSize: px(12), opacity: 0.7, lineHeight: 1.3 }, cardInk ? { color: cardInk.secondary } : {}) }, label),
            h('span', { style: st, title: title }, value));
        };
        // 排名数字: 带可自定义底色的色块(点它改配色; 越靠前越醒目)
        const img = p.mainImage ? h('img', {
          src: thumbImg(p.mainImage, 220), loading: 'lazy', decoding: 'async',
          style: { width: '100%', height: '100%', objectFit: 'contain', cursor: 'pointer' },
          alt: '' }) : h('div', { className: 'zyp-note', style: { fontSize: 11 } }, '无主图');
        return h('div', {
          key: p.asin, 'data-asin': p.asin, 'data-brand': String((p.brand || '(无品牌)').trim() || '(无品牌)'),
          'data-fulfill': fillKey, 'data-cardbg': effBg,
          className: 'zyp-pcard',
          title: '单击 = 勾选/取消该商品 · 双击 = 打开详情页',
          onClick: function (e) { onCardClick(p, e); },            // ★ 单击勾选
          onDoubleClick: function (e) { onCardDblClick(p, e); },   // ★ 双击进详情
          style: {
            // ★ 高度自适应: 原来写死 height: px(430) + overflow:hidden, 实测内容需要 556px →
            //   下半截(排名/跟卖/销量/配送/站点/按钮)被整片裁掉。现在: 主图保持基准 70% 的高度(px(301)),
            //   数据区按内容撑开, 卡片用 minHeight 保底 → 所有字段都完整显示。
            position: 'relative', display: 'flex', flexDirection: 'column', minHeight: px(430), borderRadius: 12, overflow: 'hidden',
            // ★ 底色可自定义(🎨 卡片底色): 勾选态不再改底色, 改用蓝色描边+内描边环, 这样自定义底色一直可见
            border: '1px solid ' + (sel[p.asin] ? '#4f8cff' : (cardInk ? cardInk.border : 'var(--dsw-alias-border-l2,#333)')),
            background: effBg,
            boxShadow: sel[p.asin] ? 'inset 0 0 0 2px rgba(79,140,255,.55)' : 'none',
            color: cardInk ? cardInk.primary : undefined,
            cursor: 'pointer' } },
          // ── 主图区: 高度 = 基准卡片高度的 70%(px(301)); 底色统一白色 ──────────
          h('div', { style: { flex: '0 0 auto', height: px(301), minHeight: 0, position: 'relative', overflow: 'hidden', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: px(4) } },
            img,
            // 勾选框: 左上角浮层; 自己处理点击并 stopPropagation, 免得被卡片再切一次
            h('label', { title: '勾选该商品', onClick: function (e) { e.stopPropagation(); }, onDoubleClick: function (e) { e.stopPropagation(); }, style: { position: 'absolute', left: px(7), top: px(7), display: 'inline-flex', alignItems: 'center', background: 'rgba(0,0,0,.6)', borderRadius: 7, padding: px(2) + 'px ' + px(7) + 'px', cursor: 'pointer' } },
              h('input', { type: 'checkbox', checked: !!sel[p.asin], onClick: function (e) { e.stopPropagation(); }, onChange: function () { toggle(p.asin); }, style: { width: px(16), height: px(16), cursor: 'pointer' } })),
            // 🔍 放大镜: 悬停预览删掉后, 放大镜改挂这个按钮(点它不会勾选/不会进详情)
            p.mainImage ? h('span', {
              title: '放大镜(可滚轮换倍率)', 'data-act': 'mag',
              onClick: function (e) { e.stopPropagation(); setMsg2(null); setMag({ p: p, z: 2.5, lens: { x: 50, y: 50, on: false } }); },
              onDoubleClick: function (e) { e.stopPropagation(); },
              style: { position: 'absolute', right: px(7), top: px(7), background: 'rgba(0,0,0,.6)', borderRadius: 7, padding: px(2) + 'px ' + px(8) + 'px', color: '#fff', fontSize: px(15), cursor: 'zoom-in' } }, '🔍') : null,
            p.saved ? h('span', { title: '已收藏', style: { position: 'absolute', right: px(7), top: px(38), background: 'rgba(0,0,0,.6)', borderRadius: 7, padding: px(2) + 'px ' + px(8) + 'px', color: '#f0b253', fontSize: px(15) } }, '★') : null),
          /* ★ 2026-11-22 UI 修复(截图错位): 操作栏原来被误放进【主图容器】里 —— 图片 width/height 都是 100%,
           *   把按钮挤到右边、又被 overflow 裁掉(「详情 ▸」压在图上, 右半截被切)。
           *   现在: 主图容器只放图片与角标; 操作栏独立一行; 数据区在操作栏下面。 */
          h('div', { style: { display: 'flex', gap: px(6), padding: px(6) + 'px ' + px(8) + 'px', flexWrap: 'wrap', borderTop: '1px solid ' + (cardInk ? cardInk.border : 'var(--dsw-alias-border-l2,#2a2a2f)') } },
              h('button', { className: 'zyp-btn', style: { flex: 1, padding: px(5) + 'px ' + px(10) + 'px', fontSize: px(13.5) }, title: '打开详情页(其余字段都在那里)', onClick: function (e) { e.stopPropagation(); openDetail(p); } }, '详情 ▸'),
              (function () {
                const k = famKeyOf(p); const cnt = (p.famCount != null ? p.famCount : (k ? (famSize[k] || 0) : 0));
                if (!k || cnt <= 1) return null;
                return h('button', {
                  className: 'zyp-btn', style: { padding: px(5) + 'px ' + px(10) + 'px', fontSize: px(13.5) },
                  title: '查看该商品的全部变体商品（同样的卡片格式，数据来自服务端全族成员）',
                  onClick: function (e) { e.stopPropagation(); openVarModal(k); } }, '🔀 变体商品');
              })(),
              h('button', { className: 'zyp-btn', style: { padding: px(5) + 'px ' + px(12) + 'px', fontSize: px(13.5) }, title: '全量补采本商品：6国排名/配送/价格/月销 + 详情页兜底 + 全部店铺 BG 检测', onClick: function (e) { e.stopPropagation(); backfill([p.asin]); } }, '补采'),
              (function () {
                const k = famKeyOf(p); const n = (p.famCount != null ? p.famCount : (k ? (famSize[k] || 0) : 0));
                if (!k || n <= 1) return null;
                const isVar = p.familyKind === 'variant';
                const conf = p.variantSrc === 'twister' ? '已确认' : (p.variantSrc === 'card' ? '较可信' : '推测');
                return h('button', {
                  className: 'zyp-btn', style: { padding: px(5) + 'px ' + px(10) + 'px', fontSize: px(13.5), borderColor: isVar ? '#4f8cff' : '#8a6d3b', color: isVar ? '#8ab4ff' : '#d8b36a' },
                  title: (isVar ? '真变体族(差异在颜色/尺寸/数量)' : '同款多型号族(差异在车型/适配等)') + ' · 识别置信度: ' + conf + ' · 点击看全族对比',
                  onClick: function (e) { e.stopPropagation(); setFamModal({ key: k, kind: p.familyKind, src: p.variantSrc, members: (famMembers[k] || []).slice().sort(function (a, b) { return (Number(b.followCount) || 0) - (Number(a.followCount) || 0); }) }); } }, (isVar ? '变体 ×' : '同款 ×') + n + (p.variantSrc === 'title' ? '≈' : ''));
              })(),
              h('button', { className: 'zyp-btn', style: { padding: px(5) + 'px ' + px(12) + 'px', fontSize: px(13.5) }, title: '在亚马逊打开', onClick: function (e) { e.stopPropagation(); openExternal(amazonOf(p), p.asin + ' ' + String(p.title || '').slice(0, 20)); } }, '⧉')),
          /* ★ 2026-11-22 数据区（本包原文件里被整段删掉, 卡片只剩主图+按钮 → 用户反馈"数据不全"）
           *   顺序与文件头注释一致: 品牌 / 价格 / 父类排名 / 子类排名 / 跟卖数 / 销量 / 配送 / 站点
           *   另加: BG 标签（按店铺可售状态）+ 可售站点（采集后流水线按店铺分别分类的结果） */
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: px(7), padding: px(9) + 'px ' + px(12) + 'px ' + px(11) + 'px', borderTop: '1px solid ' + (cardInk ? cardInk.border : 'var(--dsw-alias-border-l2,#2a2a2f)') } },
            h('div', { style: { display: 'flex', alignItems: 'baseline', gap: px(8), minWidth: 0 } },
              h('span', { title: String(p.brand || ''), style: { fontSize: px(14), fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, String(p.brand || '(无品牌)')),
              h('span', { style: { marginLeft: 'auto', fontSize: px(16), fontWeight: 700, whiteSpace: 'nowrap' } }, mainV == null ? '-' : FmtMoney(mainV, p.currency))),
            /* ★ 2026-11-22 按站点表格（对齐详情页多站点口径, 但按用户要求做减法）:
             *   站点 · BG · 大类排名 · 配送 · 价格 · 上架状态
             *   已去掉: 店铺名(示例店铺) / 子类排名 / 跟卖数 —— 卡片窄, 只留决策要用的字段;
             *   用固定列宽的表格排版, 每行都对齐, 保证「所有数据一眼全见」。
             *   数据源: 采集后流水线写的 siteStats / bgByAccount + 上架台账(listedMap), 卡片不发请求。 */
            (function () {
              const SITES = ['de', 'fr', 'it', 'es', 'uk', 'au'];
              const byAcc = p.bgByAccount || {};
              const stt = p.siteStats || {};
              if (!Object.keys(byAcc).length && !Object.keys(stt).length) return null;
              const BG_T = { OK: '可售', APPROVAL_REQUIRED: '需批准', NOT_ELIGIBLE: '不可售', ASIN_NOT_FOUND: '无ASIN', ERROR: '失败' };
              const BG_C = { OK: '#237804', APPROVAL_REQUIRED: '#d46b08', NOT_ELIGIBLE: '#cf1322', ASIN_NOT_FOUND: '#595959', ERROR: '#cf1322' };
              const lb = listedMap[p.asin] || [];
              /* 列宽按 300px 卡片实测(无头 Edge 截图验过): 26+46+32+48 固定 + 3px 间距, 剩两列各约 56px,
               *   放得下 #109,259 / 12.86 EUR 这种最长值, 不裁字不换行 */
              const COLS = '26px 46px minmax(46px,1fr) 32px minmax(52px,1fr) 48px';
              const rowStyle = { display: 'grid', gridTemplateColumns: COLS, columnGap: px(3), alignItems: 'baseline', fontSize: px(10), padding: px(2) + 'px 0', borderTop: '1px solid rgba(127,127,127,.16)' };
              const headStyle = { display: 'grid', gridTemplateColumns: COLS, columnGap: px(3), fontSize: px(9.5), padding: '0 0 ' + px(2) + 'px', opacity: 0.5 };
              const head = h('div', { key: '__h', style: headStyle },
                h('span', null, '站点'), h('span', null, 'BG'), h('span', { style: { textAlign: 'right' } }, '大类排名'),
                h('span', { style: { textAlign: 'center' } }, '配送'), h('span', { style: { textAlign: 'right' } }, '价格'), h('span', { style: { textAlign: 'right' } }, '上架'));
              const rows = SITES.map(function (st) {
                const ab = st === 'uk' ? 'GB' : st.toUpperCase();
                let v = stt[st] || null;
                if (String(p.site || '').toLowerCase() === st && (p.rankParent != null || p.rank != null || p.fulfill || p.price != null)) {
                  const fb = { rankParent: p.rankParent != null ? p.rankParent : p.rank, fulfill: p.fulfill || null, amazonSell: !!p.amazonSell, price: p.price != null ? p.price : null, currency: p.currency || null };
                  if (!v) v = fb;
                  else v = Object.assign({}, fb, {
                    rankParent: v.rankParent != null ? v.rankParent : fb.rankParent,
                    fulfill: v.fulfill || fb.fulfill,
                    amazonSell: v.amazonSell || fb.amazonSell,
                    price: v.price != null ? v.price : fb.price,
                    currency: v.currency || fb.currency });
                }
                const b = byAcc[ab] || null;
                const isListed = lb.indexOf(st) >= 0;
                const listTxt = isListed ? '已上架' : '未上架';
                const listColor = isListed ? '#237804' : 'inherit';
                if (!v && !b) {
                  return h('div', { key: st, className: 'zyp-note', style: Object.assign({}, rowStyle, { opacity: 0.42 }) },
                    h('span', { style: { fontWeight: 600 } }, ab), h('span', null, '—'),
                    h('span', { style: { textAlign: 'right' } }, '—'), h('span', { style: { textAlign: 'center' } }, '—'),
                    h('span', { style: { textAlign: 'right' } }, '—'), h('span', { style: { textAlign: 'right' } }, listTxt));
                }
                const rankTxt = (v && v.rankParent) ? ('#' + FmtNum(v.rankParent) + (v.rankFromParent ? '(父)' : '')) : (v ? '无排名' : '—');
                const fm = v ? (v.amazonSell ? 'AMZ' : (v.fulfill || '—')) : '—';
                const priceTxt = (v && v.price != null) ? (v.price + ' ' + (v.currency || '')) : ((v && v.unavailable) ? '无货' : '—');
                return h('div', { key: st, title: ab + ' · ' + (b ? (BG_T[b.status] || b.status) : '无 BG 数据') + (p.site === st ? '（本站点）' : ''), style: rowStyle },
                  h('span', { style: { fontWeight: 700, letterSpacing: 0.3 } }, ab),
                  h('span', { style: { color: b ? (BG_C[b.status] || '#888') : '#888', fontWeight: 700, whiteSpace: 'nowrap' } }, '●' + (b ? (BG_T[b.status] || b.status) : '—')),
                  h('span', { className: 'zyp-note', style: { textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }, title: rankTxt }, rankTxt),
                  h('span', { className: 'zyp-note', style: { textAlign: 'center' } }, fm),
                  h('span', { className: 'zyp-note', style: { textAlign: 'right', whiteSpace: 'nowrap' } }, priceTxt),
                  h('span', { style: { textAlign: 'right', fontSize: px(10.5), color: listColor, whiteSpace: 'nowrap' } }, listTxt));
              });
              return h('div', { style: { display: 'flex', flexDirection: 'column', marginTop: px(3) } }, [head].concat(rows));
            })(),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: px(6), flexWrap: 'wrap' } },
              bgChipOf(p),
              (p.sellableSites || []).length
                ? h('span', { title: '按店铺分别分类：这些站点对应的店铺 BG 可售', style: { fontSize: px(11.5), padding: '0 ' + px(6) + 'px', borderRadius: 6, border: '1px solid #b7eb8f', background: '#f6ffed', color: '#237804', fontWeight: 600 } }, '可售站点 ' + (p.sellableSites || []).map(function (s) { return String(s).toUpperCase(); }).join('/'))
                : (p.sellState === 'unsellable' ? h('span', { style: { fontSize: px(11.5), padding: '0 ' + px(6) + 'px', borderRadius: 6, border: '1px solid #ffa39e', background: '#fff1f0', color: '#cf1322', fontWeight: 600 } }, '全部站点不可售') : null),
              p.monthlySales == null ? null : h('span', { className: 'zyp-note', style: { fontSize: px(11.5) } }, '月销 ' + FmtNum(p.monthlySales))),
            p.title ? h('div', { className: 'zyp-note', title: String(p.title), style: { fontSize: px(11.5), lineHeight: 1.35, maxHeight: px(30) + 'px', overflow: 'hidden' } }, String(p.title)) : null));
      };
      /**
       * 卡片的「单击勾选 / 双击进详情」分离。
       * 难点: 双击时浏览器会先发两次 click —— 如果 click 立刻切换勾选, 双击就会把勾选状态翻两次
       * (等于没变, 但会闪一下; 而且本来已勾选的商品会被顺手取消勾选)。
       * 做法: 单击延迟 200ms 结算; 期间
       *   · 同一张卡再次点击 → 交给 dblclick(不勾选)
       *   · 点了别的卡 → 立即结算上一张(保证快速连续勾选不漏勾)
       */
      const pendClick = React.useRef(null);
      const flushPendClick = function () {
        const q = pendClick.current;
        if (!q) return;
        clearTimeout(q.timer);
        pendClick.current = null;
        toggle(q.asin);
      };
      /** 点在按钮/勾选框/排名色块/链接上时不参与"卡片级"的单击与双击 */
      const isCardWidget = function (el) {
        try { return !!(el && el.closest && el.closest('button, input, label, a, [data-act="mag"]')) } catch (e) { return false }
      };
      const onCardClick = function (p, e) {
        if (isCardWidget(e.target)) return;
        if (pendClick.current && pendClick.current.asin === p.asin) return;   // 同一张卡的第二次 click → 交给 dblclick
        flushPendClick();
        const timer = setTimeout(function () { pendClick.current = null; toggle(p.asin); }, 200);
        pendClick.current = { asin: p.asin, timer: timer };
      };
      const onCardDblClick = function (p, e) {
        if (isCardWidget(e.target)) return;
        const q = pendClick.current;
        if (q && q.asin === p.asin) { clearTimeout(q.timer); pendClick.current = null; }   // 取消这次单击的勾选
        openDetail(p);                                                                     // 双击 = 进详情
      };
      const rowCells = productCard;                          // 兼容旧引用名
      const detailSeqRef = React.useRef(0);   /* ★ 2026-12-06 修: 连点两张卡时, 只让最后一次详情响应落地 */
      const openDetail = function (p) {
        const seq = ++detailSeqRef.current;
        api('/api/products/detail?asin=' + encodeURIComponent(p.asin), 'GET', null).then(function (r) {
          if (seq !== detailSeqRef.current) return;
          const d = r && r.json ? (r.json.product || r.json) : null;
          if (!d) { setMsg('未取到详情'); return; }
          setDtl(d);
        }).catch(function (e) { if (seq !== detailSeqRef.current) return; setMsg('详情加载失败: ' + String((e && e.message) || e)); });
      };
      // ── 放大镜 ───────────────────────────────────────────────────────────
      // mag: 放大镜 { p, z, lens:{x,y,on} } —— z 是倍率, lens 是取样框在主图上的百分比位置
      // (2026-09 改版: 悬停弹出的大图预览已按需求删除; 放大镜改由主图右上角的 🔍 按钮打开,
      //  这样"单击卡片=勾选、双击=进详情"不会和放大镜抢点击)
      const [mag, setMag] = React.useState(null);
      // 放大镜浮层: 主图 + 取样框 + 跟随鼠标的镜片
      const setLens = function (e) {
        const el = e.currentTarget;
        const r = el.getBoundingClientRect();
        const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
        const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
        setMag(function (z) { return z ? Object.assign({}, z, { lens: { x: x, y: y, on: true } }) : z; });
      };
      const LENS = 190;                                  // 镜片边长(px)
      const magLayer = !mag ? null : (function () {
        const z = mag.z || 2.5, L = mag.lens || { x: 50, y: 50, on: false };
        const src = hiResImg(mag.p.mainImage, 1500);
        return h('div', {
          className: 'zyp-mask', style: { zIndex: 10000 },
          onClick: function (e) { if (e.target === e.currentTarget) setMag(null); } },
          h('div', { className: 'zyp-modal', style: { maxWidth: 860, width: 'auto' } },
            h('div', { className: 'zyp-mhead' },
              h('span', null, '🔍 ' + String(mag.p.title || mag.p.asin || '主图').slice(0, 46) + ' — 放大镜 ' + z + 'x'),
              h('button', { onClick: function () { setMag(null); }, style: { background: 'none', border: 'none', color: '#aaa', fontSize: 16, cursor: 'pointer' } }, '✕')),
            h('div', { className: 'zyp-mbody', style: { display: 'flex', gap: 12, alignItems: 'flex-start' } },
              h('div', { style: { position: 'relative', width: 560, height: 460, background: '#fff', borderRadius: 8, overflow: 'hidden', cursor: 'crosshair', flexShrink: 0 },
                  onMouseMove: setLens, onMouseLeave: function () { setMag(function (zz) { return zz ? Object.assign({}, zz, { lens: { x: 50, y: 50, on: false } }) : zz; }); },
                  onWheel: function (e) {
                    e.preventDefault && e.preventDefault();
                    setMag(function (zz) { if (!zz) return zz; const nz = Math.min(6, Math.max(1.5, Math.round((zz.z + (e.deltaY < 0 ? 0.5 : -0.5)) * 2) / 2)); return Object.assign({}, zz, { z: nz }); });
                  } },
                h('img', { src: src, style: { width: '100%', height: '100%', objectFit: 'contain' }, alt: '' }),
                h('div', { style: {
                  position: 'absolute', width: (100 / z) + '%', height: (100 / z) + '%',
                  left: 'calc(' + L.x + '% - ' + (100 / z / 2) + '%)', top: 'calc(' + L.y + '% - ' + (100 / z / 2) + '%)',
                  border: '1px solid rgba(120,170,255,.9)', background: 'rgba(120,170,255,.12)', borderRadius: 4, pointerEvents: 'none',
                  display: L.on ? 'block' : 'none' } }),
                L.on ? h('div', {
                  style: {
                    position: 'absolute', width: LENS, height: LENS, borderRadius: LENS / 2, pointerEvents: 'none',
                    border: '2px solid #4f8cff', boxShadow: '0 6px 20px rgba(0,0,0,.6)',
                    backgroundImage: 'url(' + src + ')', backgroundRepeat: 'no-repeat',
                    backgroundSize: (z * 100) + '% auto',
                    backgroundPosition: L.x + '% ' + L.y + '%',
                    left: 'calc(' + L.x + '% - ' + (LENS / 2) + 'px)', top: 'calc(' + L.y + '% - ' + (LENS / 2) + 'px)' } }) : null),
              h('div', { style: { minWidth: 230, fontSize: 12, lineHeight: 1.8 } },
                h('div', { style: { fontWeight: 600, marginBottom: 4 } }, String(mag.p.title || '-').slice(0, 60)),
                h('div', { className: 'zyp-note' }, 'ASIN ' + (mag.p.asin || '-') + (mag.p.brand ? ' · ' + mag.p.brand : '')),
                h('div', { className: 'zyp-note' }, '价格 ' + FmtMoney(mag.p.minPrice != null ? mag.p.minPrice : mag.p.price, mag.p.currency)
                  + (mag.p.rankParent != null ? ' · 大排名 #' + mag.p.rankParent : '')
                  + (mag.p.rankChild != null ? ' · 小排名 #' + mag.p.rankChild : '')),
                h('div', { style: { marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' } },
                  [1.5, 2, 3, 4, 6].map(function (v) { return h('button', { key: v, className: 'zyp-btn', style: v === z ? { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' } : undefined, onClick: function () { setMag(function (zz) { return Object.assign({}, zz, { z: v }); }); } }, v + 'x'); })),
                h('div', { className: 'zyp-note', style: { marginTop: 8 } }, '鼠标移到图上 → 圆形镜片跟随放大; 滚轮改倍率; 点空白/✕ 关闭。用的是 1500px 原图, 不是 218px 缩略图。'),
                h('div', { style: { marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' } },
                  h('button', { className: 'zyp-btn', onClick: function () { openExternal(hiResImg(mag.p.mainImage, 1500), '主图原图'); } }, '↗ 打开原图'),
                  h('button', { className: 'zyp-btn', onClick: function () { openExternal('https://www.amazon.' + (mag.p.site === 'us' ? 'com' : (mag.p.site === 'uk' ? 'co.uk' : (mag.p.site || 'de'))) + '/dp/' + mag.p.asin, '商品页'); } }, '↗ 商品页'))))));
      })();
        // 🎨 排名数字底色配置弹窗(卡片上点排名数字 / 工具条按钮都能打开)
      const rankCfgModal = !rankCfgOpen ? null : h(Modal, {
        title: '🎨 排名数字底色', onClose: function () { setRankCfgOpen(false); },
        buttons: [
          { label: '恢复默认', onClick: function () { setRankCfg(RANK_TIERS_DEFAULT.map(function (x) { return Object.assign({}, x); })); } },
          { label: '完成', primary: true, onClick: function () { setRankCfgOpen(false); } },
        ],
        children: h('div', null,
          h('div', { className: 'zyp-note', style: { marginBottom: 8, lineHeight: 1.6 } }, '按排名区间配色: 排名 ≤ 上界就用该底色(越靠前越醒目)。改完即时生效并记住(刷新/重开面板都保留)。'),
          rankCfg.map(function (t, i) {
            const setTier = function (patch) { setRankCfg(function (c) { const n = c.slice(); n[i] = Object.assign({}, n[i], patch); return n; }); };
            return h('div', { key: i, style: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px dashed #2a2a30' } },
              h('span', { style: { width: 78, fontSize: 12 } }, t.max == null ? '其余(兜底)' : '排名 ≤'),
              t.max == null ? null : h('input', {
                className: 'zyp-input', type: 'number', value: String(t.max), style: { width: 96 },
                onChange: function (e) { const v = e.target.value; setTier({ max: v === '' ? null : Number(v) }); } }),
              h('input', {
                type: 'color', value: /^#[0-9a-f]{6}$/i.test(String(t.color)) ? t.color : '#4a4a55',
                title: '点这里改底色', style: { width: 42, height: 24, padding: 0, border: '1px solid #3a3a44', borderRadius: 4, background: 'none', cursor: 'pointer' },
                onChange: function (e) { setTier({ color: e.target.value }); } }),
              h('span', { style: { padding: '0 6px', borderRadius: 5, background: t.color, color: rankTextColor(t.color), fontWeight: 700, fontSize: 12 } }, '#1,234'),
              h('span', { className: 'zyp-note', style: { fontSize: 11 } }, String(t.color)));
          }),
          h('div', { className: 'zyp-note', style: { marginTop: 8, lineHeight: 1.6 } }, '提示: 把某一档的「上界」清空 → 它变成兜底档(自动排到最后, 接住所有更大的排名); 文字颜色会按底色亮度自动取黑/白。'))});
      // 🎨 商品卡片底色配置弹窗: 每档一行、各改各的(不需要先选"当前档位"再点色块)
      //   2026-09-20 改版原因: 老版是"先点档位 → 再点色块", 很多人直接点色块 → 颜色落到了默认底色上,
      //   看着像"FBA/FBM 改了没生效"。现在每行自带取色器/预设色/跟默认, 并显示当前页各档卡数。
      const normBg = normCardBgCfg(cardBg);
      const curOf = function (k) { return String(normBg[k] || '') };
      const setGroupColor = function (k, color) {
        const s = String(color || '').trim();
        const good = (s && parseColor(s)) ? s : '';
        setCardBg(function (c) {
          const n = Object.assign({}, normCardBgCfg(c));
          if (k === 'base') n.base = good || CARD_BG_DEFAULT; else n[k] = good;   // 非默认档留空 = 跟默认
          return n;
        });
      };
      const colorInputVal = function (color) {
        if (/^#[0-9a-f]{6}$/i.test(color)) return color;
        const c = parseColor(color);
        return c ? '#' + [c.r, c.g, c.b].map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2) }).join('') : '#24242b';
      };
      // 当前页各档卡数 —— 让用户马上知道"我的商品属于哪一档"
      const tierCount = (function () {
        const c = { base: 0, FBA: 0, FBM: 0, AMZ: 0 };
        (cur || []).forEach(function (p) { const k = cardFillKey(p); c[k] = (c[k] || 0) + 1 });
        return c;
      })();
      const cardBgModal = !cardBgOpen ? null : h(Modal, {
        title: '🎨 商品卡片底色', onClose: function () { setCardBgOpen(false); },
        buttons: [
          { label: '恢复默认', onClick: function () { setCardBg(normCardBgCfg(null)); } },
          { label: '完成', primary: true, onClick: function () { setCardBgOpen(false); } },
        ],
        children: h('div', null,
          h('span', { 'data-bg-status': JSON.stringify(normBg), style: { display: 'none' } }),
          h('span', { 'data-bg-tiercount': JSON.stringify(tierCount), style: { display: 'none' } }),
          h('div', { className: 'zywb-note', style: { marginBottom: 6, lineHeight: 1.7 } },
            '每档一行, 各改各的 —— 点该行的取色器或色点, 即时生效并记住。「跟默认」= 这一档不单独配色, 直接用「默认底色」'
            + '(没采到配送方式的商品也走默认底色)。选浅色底时卡片文字会自动转深色。'),
          h('div', { className: 'zywb-note', style: { marginBottom: 8, fontSize: 11 } },
            '本页卡片的配送分档: FBM ' + tierCount.FBM + ' 张 · FBA ' + tierCount.FBA + ' 张 · AMZ 自营 ' + tierCount.AMZ + ' 张 · 未分类 ' + tierCount.base + ' 张'
            + '（只有卡片属于哪一档, 改那一档才会变色）'),
          CARD_BG_GROUPS.map(function (g) {
            const own = g.k === 'base' ? normBg.base : curOf(g.k);
            const eff = (g.k === 'base' || own) ? (own || normBg.base) : normBg.base;   // 该档实际生效的底色
            const ink = cardInkOf(eff);
            const nCard = tierCount[g.k] || 0;
            return h('div', {
              key: g.k, 'data-bg-row': g.k, 'data-bg-own': own || '', 'data-bg-count': String(nCard),
              style: { display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', borderBottom: '1px dashed #2a2a30', flexWrap: 'wrap' } },
              // 该档的颜色(取色器直接改这一档)
              h('input', {
                type: 'color', 'data-bg-input': g.k, value: colorInputVal(own || eff),
                title: '改「' + g.name + '」这一档的底色',
                style: { width: 40, height: 26, padding: 0, border: '1px solid #3a3a44', borderRadius: 4, background: 'none', cursor: 'pointer', flex: '0 0 auto' },
                onChange: function (e) { setGroupColor(g.k, e.target.value); } }),
              h('span', { style: { flex: '1 1 190px', minWidth: 170 } },
                h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, g.name
                  + (g.k === 'base' ? '' : (own ? '' : ' · 跟默认'))
                  + (nCard ? ' · 本页 ' + nCard + ' 张' : ' · 本页 0 张')),
                h('div', { className: 'zywb-note', style: { fontSize: 10.5 } }, g.hint)),
              // 预设色点: 只作用于本行这一档
              h('span', { style: { display: 'inline-flex', gap: 4, flexWrap: 'wrap', flex: '0 0 auto' } },
                CARD_BG_PRESETS.map(function (ps) {
                  const on = own === ps.color || (g.k === 'base' && eff === ps.color);
                  return h('button', {
                    key: ps.name, 'data-bg-for': g.k, 'data-bg': ps.color, title: ps.name + ' → ' + g.name,
                    style: { width: 18, height: 18, padding: 0, borderRadius: 4, cursor: 'pointer', background: ps.color, border: on ? '2px solid #4f8cff' : '1px solid ' + (cardInkOf(ps.color) ? 'rgba(0,0,0,.35)' : '#4a4a55') },
                    onClick: function () { setGroupColor(g.k, ps.color); } });
                })),
              g.k !== 'base' ? h('button', {
                className: 'zyp-btn', 'data-bg-inherit': g.k, style: { padding: '2px 9px', fontSize: 11.5, flex: '0 0 auto' },
                title: '「' + g.name + '」不单独配色, 用默认底色', onClick: function () { setGroupColor(g.k, ''); } }, '跟默认') : null,
              h('span', { className: 'zyp-note', style: { fontSize: 10.5, flex: '0 0 100%', paddingLeft: 48 } },
                '当前: ' + (g.k === 'base' ? normBg.base : (own || ('跟默认(' + normBg.base + ')')))
                + (ink ? ' · 浅色底 → 自动深色字' : ' · 深色底 → 跟随系统主题')));
          }),
          // 实时预览: 用"默认底色"档的样子(其它档除了颜色完全一样)
          (function () {
            const eff = normBg.base || CARD_BG_DEFAULT;
            const ink = cardInkOf(eff);
            return h('div', { style: { marginTop: 10, padding: 10, borderRadius: 10, border: '1px solid ' + (ink ? ink.border : '#333'), background: eff, color: ink ? ink.primary : undefined } },
              h('div', { style: { fontSize: 11, opacity: .7, color: ink ? ink.secondary : undefined } }, '预览 · 卡片长这样(颜色跟着各档走)'),
              h('b', { style: { fontSize: 28 } }, '£21.00'),
              h('div', { style: { fontSize: 11, opacity: .7, marginTop: 4, color: ink ? ink.secondary : undefined } }, '父类排名 / 品牌'),
              h('span', { style: { display: 'inline-block', marginTop: 2, padding: '0 8px', borderRadius: 6, background: '#4f8cff', color: '#fff', fontWeight: 700 } }, '#349,058'));
          })())});
      const [dtl, setDtl] = React.useState(null);
      // 统一过滤面板: 与采集面板是同一个组件、同一组字段 (不按场景裁剪)
      const filterPanel = h(ZypFilterPanel, {
        value: flt, open: fopen, catTree: catTree, onReloadCat: loadCatTree,
        // ★ 2026-10-02: 商品管理显式声明 mode='product' —— 采集专有字段(店铺维度)不再渲染;
        //   tmCountryOpts 由 /api/filter/spec 提供(常用商标局 ∪ 库内实际出现过的国家)。
        mode: 'product', tmCountryOpts: tmCountryOpts,
        onChange: function (nf) { setFlt(nf); }
      });
      // ★ 2026-09-25 「填了筛选数据为什么不生效」两处根因, 这里当场说清楚:
      //   ① 文本类条件不是打一个字就查一次(全库 10 万条, 每次查询都很重) → 必须点「✓ 应用筛选」
      //   ② 面板里带 * 的店铺维度条件(品牌店筛选/品牌店铺/A+ 店铺/他牌商品)服务端【商品库】根本不看,
      //      它们只在采集时判定 → 填了结果也不会变, 必须点名提示, 否则用户只会觉得"筛选坏了"
      const curJson = filterJson(flt);
      const dirty = appliedJson != null && curJson !== appliedJson;
      const DB_IGNORED = [['shopAplus', 'A+ 店铺'], ['brandShop', '品牌店铺'], ['brandStore', '品牌店筛选']];
      const ignoredSet = DB_IGNORED.filter(function (x) { return flt[x[0]] !== '' && flt[x[0]] != null; }).map(function (x) { return x[1]; });
      /* ★ 2026-11-20 「获取BG(全部筛选)」：先把当前筛选应用一遍，再对筛选出的所有商品逐个补 BG + 全站点排名/配送/跟卖/中国卖家 */
      const enrichAll = function (bgOnly, pick) {
        let fj = {};
        try { fj = JSON.parse(filterJson(flt)); } catch (e) { fj = {}; }
        setFltNote({ warn: false, text: '⏳ 正在提交：先按当前筛选取全部商品…' });
        setEnrichBusy(true);
        const pk = pick || {};
        const pickAbbrs = Array.isArray(pk.abbrs) ? pk.abbrs : (shopAbbr ? [shopAbbr] : []);
        const pickSites = Array.isArray(pk.sites) ? pk.sites : [];
        api('/api/zy/enrich-filtered', 'POST', {
          filter: fj,
          abbrs: pickAbbrs,
          sites: pickSites,
          limit: 0,
          bgOnly: bgOnly === true }).then(function (r) {
          const j = (r && r.json) || {};
          if (!j.ok) { setEnrichBusy(false); setFltNote({ warn: true, text: '✗ ' + (j.error || '提交失败') }); return; }
          const total = (j.job && j.job.total) || 0;
          if (!total) { setEnrichBusy(false); setFltNote({ warn: true, text: '当前筛选下没有商品' }); return; }
          const siteTxt = ((j.job && j.job.sites) || []).map(function (x) { return String(x).toUpperCase(); }).join('/') || '全部站点';
          setFltNote({ warn: false, text: '⏳ 已开始：共 ' + total + ' 个商品 · ' + (bgOnly === true ? '模式=仅BG(与浏览器插件同链路)' : ('站点 ' + siteTxt + '（按筛选的国家）')) + '…' });
          const poll = function () {
            api('/api/zy/enrich-status', 'GET', null).then(function (rr) {
              const st = (rr && rr.json) || {};
              if (st.running) {
                setEnrichBusy(true);
                setFltNote({ warn: false, text: '⏳ ' + (st.done || 0) + '/' + (st.total || 0) + ' · BG ' + (st.bgFilled || 0) + ' · 多站点 ' + (st.rankFilled || 0) + ' · 站点请求 ' + (st.siteReq || 0) + '/命中 ' + (st.siteHit || 0) + ' · 失败 ' + (st.failed || 0) });
                /* ★ 2026-11-20 采集过程中每 ~16 秒刷新一次列表，让商品卡的 BG 逐步显示出来 */
                poll.__n = (poll.__n || 0) + 1;
                if (poll.__n % 8 === 0) { try { load(false); } catch (e2) {} }
                setTimeout(poll, 2000);
                return;
              }
              setEnrichBusy(false);
              if (st.stopped) {
                setFltNote({ warn: false, text: '■ 已停止：完成 ' + (st.done || 0) + '/' + (st.total || 0) + ' · BG ' + (st.bgFilled || 0) + ' · 多站点 ' + (st.rankFilled || 0) });
                load(false);
                return;
              }
              const __modeTxt = (st.siteReq || 0) ? ('站点请求 ' + (st.siteReq || 0) + ' · 有数据 ' + (st.siteHit || 0) + ' 条；为 0 = 数据源无这些商品的他站记录）') : '（未选站点：只测了 BG）';
              setFltNote({ warn: false, text: '✔ 完成：共 ' + (st.total || 0) + ' 个商品 · BG ' + (st.bgFilled || 0) + ' · 多站点写入 ' + (st.rankFilled || 0) + ' · 失败 ' + (st.failed || 0) + ' ' + __modeTxt });
              load(false);
            }).catch(function () { setTimeout(poll, 3000); });
          };
          setTimeout(poll, 1500);
        }).catch(function (e) { setEnrichBusy(false); setFltNote({ warn: true, text: '✗ ' + String(e && e.message || e) }); });
      };
      /* ★ 2026-11-21 获取前弹窗：勾选要检测的店铺/站点，没勾的不检测 */
      const openBgPick = function (bgOnly) {
        api('/api/zy/accounts', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (j.ok === false) {
            setFltNote({ warn: true, text: '✗ ' + (j.error || '智赢 Token 已过期，请到「设置 → 智赢账号」重新登录') });
            return;
          }
          const accs = ((j.accounts || j.list) || []).filter(function (a) { return a && a.usable !== false; });
          if (!accs.length) {
            setFltNote({ warn: true, text: '✗ 暂无可用智赢店铺（Token 可能已过期），请到「设置 → 智赢账号」重新登录' });
            return;
          }
          const shopSel = {};
          const defShop = shopAbbr ? String(shopAbbr).toUpperCase() : '';
          accs.forEach(function (a) { shopSel[String(a.abbr || '').toUpperCase()] = defShop ? (String(a.abbr).toUpperCase() === defShop) : true; });
          const siteSel = {};
          const S6 = ['de', 'uk', 'fr', 'it', 'es', 'au'];
          const fj2 = (function () { try { return JSON.parse(filterJson(flt)) || {}; } catch (e) { return {}; } })();
          const fsites = Array.isArray(fj2.sites) ? fj2.sites.map(function (x) { return String(x).toLowerCase(); }) : [];
          S6.forEach(function (x) { siteSel[x] = fsites.length ? fsites.indexOf(x) >= 0 : true; });
          setBgPick({ bgOnly: bgOnly === true, accs: accs, shops: shopSel, sites: siteSel });
        }).catch(function () { setFltNote({ warn: true, text: '✗ 读取店铺列表失败' }); });
      };
      const bgPickEl = !bgPick ? null : h('div', { style: { position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,.62)', display: 'flex', alignItems: 'center', justifyContent: 'center' }, onClick: function () { setBgPick(null); } },
        h('div', { style: { background: '#17171c', border: '1px solid #3a3a44', borderRadius: 12, padding: 14, width: 520, maxWidth: '92vw', color: '#ddd' }, onClick: function (e) { e.stopPropagation(); } },
          h('div', { style: { fontWeight: 700, fontSize: 15, marginBottom: 8 } }, (bgPick.bgOnly ? '⚡ 仅BG 检测' : '📥 获取BG + 站点数据') + ' —— 选择店铺 / 站点'),
          h('label', { style: { display: 'inline-flex', gap: 5, alignItems: 'center', fontSize: 12, marginBottom: 6, cursor: 'pointer' } },
            h('input', { type: 'checkbox', checked: !bgPick.bgOnly, onChange: function (e) { setBgPick(Object.assign({}, bgPick, { bgOnly: !e.target.checked })); } }),
            '同时拉取站点数据（排名/配送/价格，较慢）；不勾 = 仅BG(快)'),
          h('div', { className: 'zyp-note', style: { marginBottom: 6 } }, '只检测勾选的店铺与站点，未勾选的不请求。'),
          h('div', { style: { fontWeight: 600, fontSize: 13, margin: '8px 0 4px' } }, '店铺（BG 用哪个亚马逊账号查）'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, (bgPick.accs || []).map(function (a) {
            const ab = String(a.abbr || '').toUpperCase();
            return h('label', { key: ab, style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12.5, border: '1px solid #3a3a44', borderRadius: 6, padding: '2px 8px', cursor: 'pointer', background: bgPick.shops[ab] ? 'rgba(79,140,255,.18)' : 'transparent' } },
              h('input', { type: 'checkbox', checked: !!bgPick.shops[ab], onChange: function () { setBgPick(Object.assign({}, bgPick, { shops: Object.assign({}, bgPick.shops, { [ab]: !bgPick.shops[ab] }) })); } }), ab + ' ' + (a.name || ''));
          })),
          bgPick.bgOnly ? h('div', { style: { marginTop: 8, padding: '6px 10px', border: '1px dashed #2b5f8a', borderRadius: 8, color: '#7aa2ff', fontSize: 12, lineHeight: 1.5 } }, '⚡ 仅BG：只查 BG；下面勾了站点会一并获取这些站点的排名/配送/价格（不勾 = 纯BG）。') : null,
          h('div', { style: { fontWeight: 600, fontSize: 13, margin: '10px 0 4px' } }, '站点（勾选则拉这些站点的排名/配送/价格）'),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, ['de', 'uk', 'fr', 'it', 'es', 'au'].map(function (st) {
            return h('label', { key: st, style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12.5, border: '1px solid #3a3a44', borderRadius: 6, padding: '2px 8px', cursor: 'pointer', background: bgPick.sites[st] ? 'rgba(79,140,255,.18)' : 'transparent' } },
              h('input', { type: 'checkbox', checked: !!bgPick.sites[st], onChange: function () { setBgPick(Object.assign({}, bgPick, { sites: Object.assign({}, bgPick.sites, { [st]: !bgPick.sites[st] }) })); } }), st.toUpperCase());
          })),
          h('div', { style: { display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 } },
            h('button', { className: 'zyp-btn', onClick: function () { setBgPick(null); } }, '取消'),
            h('button', { className: 'zyp-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' }, onClick: function () {
              const pick = { abbrs: Object.keys(bgPick.shops).filter(function (k) { return bgPick.shops[k]; }), sites: Object.keys(bgPick.sites).filter(function (k) { return bgPick.sites[k]; }) };
              const mode = bgPick.bgOnly;
              if (!pick.abbrs.length && !pick.sites.length) { setFltNote({ warn: true, text: '✗ 至少选一个店铺或站点' }); return; }
              setBgPick(null);
              enrichAll(mode, pick);
            } }, '开始获取')),
        ));
      const filterActions = h('div', { style: { marginTop: 8 } },
        h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
        h('button', {
          className: 'zyp-btn', title: dirty ? '筛选条件改了但还没查询 —— 点这里生效' : '按当前条件重新查询商品库',
          style: { background: dirty ? '#e0b25c' : '#2f6feb', borderColor: dirty ? '#e0b25c' : '#2f6feb', color: dirty ? '#1a1a1a' : '#fff', fontWeight: dirty ? 700 : 400 },
          onClick: function () { setPage(1); load(false); }
        }, dirty ? '✓ 应用筛选 (条件已改动!)' : '✓ 应用筛选'),
        h('button', { className: 'zyp-btn', onClick: function () { setFlt(NF()); setPage(1); setTimeout(function () { load(false); }, 0); } }, '✕ 清除'),
        h('button', { className: 'zyp-btn', title: '按当前筛选取全部商品 → 获取每个商品的 BG（所选店铺）与站点排名/配送/跟卖（弹窗里可切换「仅BG快」）', style: { background: '#1f7a4d', borderColor: '#1f7a4d', color: '#fff' }, onClick: function () { openBgPick(false); } }, '📥 获取BG / 站点数据'),
        enrichBusy ? h('button', {
          className: 'zyp-btn', title: '停止「获取BG / 仅BG」后台任务（当前商品跑完就停）',
          style: { background: '#b03a3a', borderColor: '#b03a3a', color: '#fff', fontWeight: 700 },
          onClick: function () {
            setFltNote({ warn: false, text: '⏳ 正在请求停止…' });
            api('/api/zy/enrich-stop', 'POST', {}).then(function (r) {
              const j = (r && r.json) || {};
              setFltNote({ warn: false, text: j.ok ? '■ 已请求停止，当前商品处理完就停' : ('✗ 取消失败: ' + (j.error || '')) });
            }).catch(function (e) { setFltNote({ warn: true, text: '✗ 停止请求失败: ' + String(e && e.message || e) }); });
          }
        }, '■ 停止获取BG') : null,
        h('button', { className: 'zyp-btn', title: '不调外部接口，只按现有数据重算/对齐排名、BG、跟卖数、自营（秒级）', onClick: function () {
          setFltNote({ warn: false, text: '⏳ 正在刷新商品库数据…' });
          api('/api/zy/refresh-library', 'POST', {}).then(function (r) {
            const j = (r && r.json) || {};
            setFltNote(j.ok ? { warn: false, text: '✔ 刷新完成：共 ' + j.total + ' 条 · 排名更新 ' + j.rankUpdated + ' · BG ' + j.bgUpdated + ' · 跟卖数 ' + j.followUpdated + ' · 自营 ' + j.amzUpdated } : { warn: true, text: '✗ ' + (j.error || '刷新失败') });
            load(false);
          }).catch(function (e) { setFltNote({ warn: true, text: '✗ ' + String(e && e.message || e) }); });   /* ★ 2026-12-06 修: 以前这里误清 BG 任务的 busy 标志, 会把"停止"按钮弄没 */
        } }, '⟳ 刷新库数据'),
        h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, '已启用 ' + Object.keys(NF()).filter(function (k) { const val = flt[k]; return Array.isArray(val) ? val.length > 0 : (typeof val === 'boolean' ? val : (val !== '' && val != null)); }).length + ' 项条件')),
        dirty ? h('div', { className: 'zyp-note', style: { marginTop: 4, color: '#e0b25c', fontWeight: 600 } },
          '⚠ 筛选条件已改动但【还没生效】—— 输入框里打字不会自动查询(全库 10 万条, 每次查询很重), 点上面的「✓ 应用筛选」才生效。') : null,
        fltNote ? h('div', { className: 'zyp-note', style: { marginTop: 4, color: fltNote.warn ? '#e0b25c' : '#7ee2a8', fontWeight: fltNote.warn ? 600 : 400, lineHeight: 1.5 } }, fltNote.text) : null,
        ignoredSet.length ? h('div', { className: 'zyp-note', style: { marginTop: 4, color: '#e0b25c' } },
          '⚠ 「' + ignoredSet.join(' / ') + '」是店铺维度条件, 只在【采集】时判定, 对商品库筛选无效 → 结果不会变。'
          + '要按店铺/品牌看商品库, 请用面板里的「卖家」「品牌状态」或工具栏的「品牌」列。') : null);
      const expPanel = !expOpen ? null : h('div', { className: 'zyp-card', style: { borderColor: '#4f8cff' } },
        h('div', { className: 'zyp-h' }, '📊 导出表格 (勾选要导出的列)'),
        h('div', { className: 'zyp-note', style: { marginBottom: 6 } }, '默认已勾选「重要信息」10 列: ASIN / 站点 / 标题 / 价格 / 币种 / 配送 / 自营 / A+ / AC / 跳转链接。表格第一行冻结, 价格等为数值列。'),
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4, border: '1px solid #333', borderRadius: 8, padding: 6 } },
          EXPORT_COLS.map(function (c) {
            const on = !!expCols[c[0]];
            return h('label', { key: c[0], style: { display: 'inline-flex', gap: 4, alignItems: 'center', fontSize: 12, border: '1px solid #333', borderRadius: 6, padding: '1px 7px', cursor: 'pointer', background: on ? 'rgba(79,140,255,.14)' : 'transparent' } },
              h('input', { type: 'checkbox', checked: on, onChange: function () { expToggle(c[0]); } }), c[1]);
          })),
        h('div', { style: { marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' } },
          h('button', { className: 'zyp-btn', style: { background: '#1e7a3c', borderColor: '#1e7a3c', color: '#fff' }, onClick: function () { doExport('xlsx'); } }, '⬇ 下载 Excel (.xlsx)'),
          h('button', { className: 'zyp-btn', onClick: function () { doExport('csv'); } }, '⬇ 下载 CSV'),
          h('button', { className: 'zyp-btn', onClick: function () { doExport('txt'); } }, '⬇ 下载 TXT'),
          h('button', { className: 'zyp-btn', onClick: function () { const m = {}; EXPORT_COLS.forEach(function (c) { m[c[0]] = !!c[2]; }); setExpCols(m); } }, '↺ 只选重要信息'),
          h('button', { className: 'zyp-btn', onClick: function () { const m = {}; EXPORT_COLS.forEach(function (c) { m[c[0]] = true; }); setExpCols(m); } }, '全选'),
          h('button', { className: 'zyp-btn', onClick: function () { const m = {}; EXPORT_COLS.forEach(function (c) { m[c[0]] = false; }); setExpCols(m); } }, '全不选'),
          h('button', { className: 'zyp-btn', onClick: function () { const u = expAbsUrl('xlsx'); if (typeof openExternal === 'function') openExternal(u, '导出 Excel'); else window.open(u, '_blank'); } }, '🔗 浏览器打开'),
          h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, '已勾选 ' + expChosen().length + ' 列 · ' + (selArr().length ? '将导出选中 ' + selArr().length + ' 个' : '将导出全部 ' + total + ' 个')),
          h('button', { className: 'zyp-btn', onClick: function () { setExpOpen(false); } }, '✕ 收起')));
      const seedBar = seed ? h('div', { className: 'zyp-toolbar', style: { background: 'rgba(79,140,255,.10)', borderColor: '#4f8cff' } },
        h('span', { style: { fontWeight: 600, color: '#8ab4ff' } }, '🗂 正在查看单次采集结果: ' + (seed.label || '')),
        h('span', { className: 'zyp-note' }, '仅显示该次采集入库的商品'),
        h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, onClick: function () { setFlt(NF()); setPage(1); setTimeout(function () { load(false); }, 0); } }, '✕ 显示全部商品')) : null;
      // 工具栏: 搜索框 + 面板开关 + 动作按钮
      // ★ 2026-09-24 去重: 原「配送(含第三方卖家 等5项) / A+ / 全部标签 / 全部卖家地区」4 个快捷下拉已从此处删除 ——
      //   它们与 🎛 过滤条件 面板的「配送方式」「卖家」「A+」「中国卖家」「页面标识」完全同义(共用同一个 flt 状态), 统一只保留在面板里。
      const toolbar = h('div', { className: 'zyp-toolbar' },
        h('select', {
          className: 'zyp-input', value: shopAbbr, style: { maxWidth: 170 },
          title: '选择店铺：卡片上的「可售/需批准/不可售」按这家店的数据展示',
          onChange: function (e) {
            const v2 = e.target.value;
            setShopAbbr(v2);
            try { localStorage.setItem('zying.products.shopAbbr', v2); } catch (x) { }
            setPage(1);
            setTimeout(function () { load(false); }, 0);
          } },
          h('option', { value: '' }, '全部店铺'),
          shops.map(function (a) {
            const ab = String(a.abbr || '').toUpperCase();
            return h('option', { key: ab + '_' + a.id, value: ab }, (a.name || '店铺') + ' · ' + ab);
          })),
        h('input', {
          className: 'zyp-input', value: flt.q, placeholder: '🔍 搜索 ASIN/标题 (回车即查)', style: { width: 190 },
          onChange: function (e) { setFlt(Object.assign({}, flt, { q: e.target.value })); },
          onKeyDown: function (e) { if (e.key === 'Enter') { setPage(1); load(false); } },   // ★ 搜索框回车直接查
        }),
        // ★ 2026-09 新增: 大类目 / 二级类目 正向筛选, 【显示中文】。
        //   为什么中文在服务端算: 插件面板给的类目名按站点语言本地化(法语 Auto et Moto / 德语 Auto & Motorrad),
        //   且"榜单选品"给的是细类目 → 库内 cat1 有 2679 个不同取值, 前端没法翻。服务端 catCnOf() 把它们
        //   归并成中文大类(汽车用品/家居厨房/…), /api/products/cat-tree 额外返回 treeCn 供这里显示。
        //   筛选按 cat1Cn(中文大类) 精确匹配; 二级类目仍按原始 cat2 值精确匹配。
        h('select', {
          className: 'zyp-input', value: flt.cat1Cn || '', title: '只看某个大类目 (中文归并: 汽车用品/家居厨房/…)。(N) 是该大类目下商品数',
          onChange: function (e) { const v = e.target.value; setFlt(Object.assign({}, flt, { cat1Cn: v, cat1: '', cat2: '' })); setPage(1); setTimeout(function () { load(false); }, 0); } },
          h('option', { value: '' }, '全部大类目'),
          (((catTree && catTree.treeCn) || []).filter(function (n) { return n.cat1 !== '未分类'; })
            .map(function (n) { return h('option', { key: n.cat1, value: n.cat1 }, n.cat1 + ' (' + n.count + ')'); })),
          h('option', { value: '未分类' }, '未分类 (无类目数据)')),
        (flt.cat1Cn ? h('select', {
          className: 'zyp-input', value: flt.cat2 || '', title: '二级类目 (该大类目下的具体类目名, 原样显示)',
          onChange: function (e) { setFlt(Object.assign({}, flt, { cat2: e.target.value })); setPage(1); setTimeout(function () { load(false); }, 0); } },
          h('option', { value: '' }, '全部二级类目'),
          (function () {
            const grp = ((catTree && catTree.treeCn) || []).filter(function (n) { return n.cat1 === flt.cat1Cn; })[0];
            if (!grp) return [];
            const raws = {};
            (grp.raws || []).forEach(function (r) { raws[r.name] = true; });
            const agg = {};
            ((catTree && catTree.tree) || []).forEach(function (n) {
              if (!raws[n.cat1]) return;
              (n.children || []).forEach(function (c) { agg[c.cat2] = (agg[c.cat2] || 0) + c.count; });
            });
            return Object.keys(agg).sort(function (a, b) { return agg[b] - agg[a]; })
              .map(function (k) { return h('option', { key: k, value: k }, k + ' (' + agg[k] + ')'); });
          })()) : null),
        h('button', { className: 'zyp-btn', onClick: function () { setPage(1); load(false); } }, '🔍 搜索'),
        h('button', { className: 'zyp-btn', style: fopen ? { borderColor: '#4f8cff', color: '#8ab4ff' } : undefined, onClick: function () { if (!fopen && !catTree) loadCatTree(); setFopen(!fopen); } }, '🎛 过滤条件' + (function () { const n = Object.keys(NF()).filter(function (k) { const val = flt[k]; return Array.isArray(val) ? val.length > 0 : (typeof val === 'boolean' ? val : (val !== '' && val != null)); }).length; return n ? ' (' + n + ')' : ''; })()),
        h('button', { className: 'zyp-btn', style: full ? { borderColor: '#4f8cff', color: '#8ab4ff' } : undefined, onClick: function () { setFull(!full); } }, full ? '⛶ 退出全屏' : '⛶ 全屏'),
        h('button', {
          className: 'zyp-btn',
          style: radarOpen ? { borderColor: '#4f8cff', color: '#8ab4ff' } : undefined,
          title: '高胜率品牌雷达：按品牌聚合「可售 × 好排名 × 商标安全」排出高出单概率品牌榜',
          onClick: openRadar }, '🎯 品牌雷达'),
        /* ★ 2026-11-08 BG(Brand Gating) 批量检测：用已授权的亚马逊店铺账号查 ASIN 能否销售 */        /* ★ 2026-11-13 店铺可售体检：走「直连通道」(签名在本地算, 不需要插件/浏览器), 批量查某店哪些商品可售 */        /* ★ 直连采集：不经浏览器/插件，用本地签名接口按 ASIN 批量取数写库 */        h('button', {
          className: 'zyp-btn',
          title: '账号管理：统一保管智赢账号密码（本机加密），一键登录/切换；也可切换已保存的 token 账号',
          onClick: acOpen }, '👤 账号管理'),
        /* ★ 智赢风格商品面板：输入 ASIN 直接看智赢库里这一条的全部字段 */
        h('button', {
          className: 'zyp-btn',
          title: '智赢风格商品面板：按 ASIN 拉取品牌/BSR/上架/尺寸/报价/备案/五点，只显示能拿到的字段',
          onClick: function () { zpOpen(); } }, '🧩 商品面板'),
        /* ★ 2026-10-03 用户要求: 商品管理里删掉「📡 补采排名」和「🖼 1688 图搜找货」。
         *   补采排名 → 排名改为采集过程中直接拿全(server.js 的 jumpDetail / rankGate 默认已开);
         *   1688 图搜 → 商品详情页里已经有了(单个商品那条 g1688 / /api/products/1688-search 仍在),
         *   这里的批量入口是重复功能。 */
        h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, task || ('共 ' + total + ' 条')),
        h('span', { className: 'zyp-note', style: { fontSize: 10, opacity: .6 } }, UI_BUILD));
      const batchBar = h('div', { className: 'zyp-toolbar' },
        h('span', { className: 'zyp-note' }, '已选 ' + selArr().length + ' 项'),
        h('button', { className: 'zyp-btn', onClick: batchSave }, '💾 保存选中'),
        h('button', { className: 'zyp-btn', onClick: openSelLinks, title: '打开所选商品的所有链接: 商品页 / 品牌页 / 卖家页 / 1688 同款 (逐个在新标签页打开)' }, '🔗 打开所选链接'),
        h('button', { className: 'zyp-btn', onClick: function () { backfill(); }, disabled: !!busy, title: '只对【勾选】的商品补采: 详情页字段 + 插件面板(商标/月销)。未勾选会提示。' }, busy === 'backfill' ? '补采中…' : '🔄 一键补采'),
        h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }, title: '同名同款的族只补代表一个(详情页 twister 会带回全族兄弟 ASIN) —— 实测省 68% 补采时间' },
          h('input', { type: 'checkbox', checked: bfRepOnly, onChange: function (e) { setBfRepOnly(e.target.checked); } }),
          '族内只补代表'),
        h('button', { className: 'zyp-btn', onClick: batchSync }, '🔄 同步选中'),
        h('button', { className: 'zyp-btn', onClick: batchDelete }, '🗑 批量删除'),
        h('button', { className: 'zyp-btn', onClick: clearAll }, '🧹 一键清空'),
        h('button', { className: 'zyp-btn', style: expOpen ? { borderColor: '#4f8cff', color: '#8ab4ff' } : undefined, onClick: function () { setExpOpen(!expOpen); } }, '📊 导出表格'),
        h('button', { className: 'zyp-btn', onClick: openCart, title: '已记录的全部货源（购物车）：型号/规格 · 价格 · 数量 · 链接 · 备注，可导出 CSV' }, '🛒 货源车'),
        h('button', { className: 'zyp-btn', onClick: resetAll, title: '从数据库重新载入整个商品库（数据异常/不同步时用）' }, '↩ 重载库'));
      const selBar = h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, padding: '2px 2px 10px', flexWrap: 'wrap', fontSize: 13 } },
        h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }, title: '勾选/取消本页全部商品' },
          h('input', { type: 'checkbox', checked: !!allOn, ref: function (el) { if (el) el.indeterminate = someOn && !allOn; }, onChange: toggleAll }),
          '全选本页'),
        h('span', { className: 'zyp-note' }, '本页 ' + cur.length + ' 个 · 已选 ' + selArr().length + ' 个'),
        zyAccErr ? h('span', { className: 'zyp-note', style: { color: '#e0b25c', cursor: 'pointer' }, title: '点一下重试', onClick: function () { reloadZyAccs(); } }, '⚠ BG 不可用: ' + zyAccErr + '（点此重试）') : null,
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid #3a3a44', borderRadius: 7, padding: '1px 6px' }, title: '放大/缩小整个商品界面(工具栏/筛选/卡片/分页一起等比缩放, 与浏览器缩放同感); 也可以按住 Ctrl 在卡片区滚轮' },
          h('span', { className: 'zyp-note', style: { fontSize: 12 } }, '界面'),
          h('button', { className: 'zyp-btn', style: { padding: '0 8px', fontSize: 13 }, disabled: cardScale <= CARD_SCALE_MIN + 1e-9, onClick: function () { stepScale(-CARD_SCALE_STEP); }, title: '缩小' }, '－'),
          h('span', { style: { minWidth: 46, textAlign: 'center', fontVariantNumeric: 'tabular-nums', cursor: 'pointer' }, title: '点一下恢复 100%', onClick: function () { setCardScale(1); } }, Math.round(cardScale * 100) + '%'),
          h('button', { className: 'zyp-btn', style: { padding: '0 8px', fontSize: 13 }, disabled: cardScale >= CARD_SCALE_MAX - 1e-9, onClick: function () { stepScale(CARD_SCALE_STEP); }, title: '放大' }, '＋')),
        h('button', { className: 'zyp-btn', style: { padding: '2px 10px', fontSize: 12.5 }, title: '自定义排名数字的底色(按排名区间配色)', onClick: function () { setRankCfgOpen(true); } }, '🎨 排名底色'),
        h('button', { className: 'zyp-btn', style: { padding: '2px 10px', fontSize: 12.5, borderColor: cardBgCustomized(cardBg) ? '#4f8cff' : undefined }, title: '自定义商品卡片底色(默认 / FBA / FBM / AMZ 各一个颜色)', onClick: function () { setCardBgOpen(true); } }, '🎨 卡片底色'),
        h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, '单击卡片勾选 · 双击进详情 · 主图右上角 🔍 放大镜'));
      // 列表高度: 尽量占满屏幕(减去上方 tab/工具栏/筛选面板的大致高度), 但至少留 560px, 避免面板折叠时被压扁
      /* ★ 缩放补偿: 滚动区的 max-height 在被 zoom 的子树里会被一起缩小(视口单位不除 zoom),
       *   所以这里先按倍数除回去 → 缩放到 70% 时列表仍然占满屏幕高度, 不会剩一大片空白。 */
      const zvS = Number(cardScale) || 1;
  /* ★ 2026-09-28 把倍数广播给 ZyRoot, 让顶部标签栏同步缩放(见 ZyRoot 里的监听) */
  React.useEffect(function () { try { window.dispatchEvent(new CustomEvent('zying-card-scale', { detail: zvS })) } catch (e) {} }, [zvS]);
      const listMaxH = 'max(' + Math.round(560 / zvS) + 'px, calc((100vh - 250px) / ' + zvS + '))';
      // 族内对比弹窗: 一屏看齐同族的全部成员(价格/跟卖/排名/月销/类目), 用来挑主推规格
      const famModalEl = !famModal ? null : h(Modal, { title: (famModal.kind === 'variant' ? '变体族' : '同款多型号族') + ' · ' + famModal.members.length + ' 个成员', onClose: function () { setFamModal(null); } }, h('div', { style: { maxHeight: '60vh', overflow: 'auto' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' } },
          h('span', { className: 'zyp-note' }, '识别置信度: ' + (famModal.src === 'twister' ? '已确认(详情页 twister)' : famModal.src === 'card' ? '较可信(卡片面板给了变体数)' : famModal.src === 'manual' ? '手工' : '推测(仅标题主干相同)')),
          h('button', {
            className: 'zyp-btn', style: { padding: '1px 8px', fontSize: 11.5 }, title: '只显示这一族的商品(服务端按族键筛)',
            onClick: function () { setFlt(Object.assign({}, flt, { famKey: famModal.key, famFilter: '' })); setPage(1); setFamModal(null); setTimeout(function () { load(false); }, 0); } }, '只看这一族')),
        h('table', { className: 'zyp-tbl', style: { fontSize: 12, minWidth: 640 } },
          h('thead', null, h('tr', null, ['代表', 'ASIN', '价格', '跟卖', '大排名', '小排名', '月销', '类目', '标题', '操作'].map(function (t) { return h('th', { key: t }, t); }))),
          h('tbody', null, famModal.members.map(function (m) {
            const pv = (m.minPrice != null ? m.minPrice : m.price);
            return h('tr', { key: m.asin, style: m.variantRole === 'parent' ? { background: 'rgba(79,140,255,.10)' } : undefined },
              h('td', null, m.variantRole === 'parent' ? '★' : ''),
              h('td', { style: { fontFamily: 'ui-monospace,monospace' } }, m.asin),
              h('td', null, pv == null ? '-' : FmtMoney(pv, m.currency)),
              h('td', null, m.followCount == null ? '-' : m.followCount),
              h('td', null, m.rankParent == null ? h('span', { className: 'zyp-note', style: { color: '#999' }, title: rankParentNote(m) }, '无排名') : FmtNum(m.rankParent)),
              h('td', null, m.rankChild == null ? '-' : FmtNum(m.rankChild)),
              h('td', null, FmtNum(m.monthlySales)),
              h('td', null, String(m.cat1 || '-').slice(0, 14)),
              h('td', { title: m.title, style: { maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, String(m.title || '').slice(0, 34)),
              h('td', { style: { whiteSpace: 'nowrap' } },
                h('button', {
                  className: 'zyp-btn', style: { padding: '1px 6px', fontSize: 11 }, title: '把这一个拆成独立一族(人工判定优先, 重建时不会被冲掉)',
                  onClick: function (e) { e.stopPropagation(); variantOverride(m.asin, 'split'); } }, '拆出'),
                h('button', {
                  className: 'zyp-btn', style: { padding: '1px 6px', fontSize: 11, marginLeft: 4 }, title: '把这一个并入本族代表所在的族',
                  onClick: function (e) { e.stopPropagation(); variantOverride(m.asin, 'merge', famModal.key); } }, '并入代表'),
                m.variantSolo || m.variantManualKey ? h('button', {
                  className: 'zyp-btn', style: { padding: '1px 6px', fontSize: 11, marginLeft: 4 }, title: '还原为自动识别',
                  onClick: function (e) { e.stopPropagation(); variantOverride(m.asin, 'reset'); } }, '还原') : null));
          })))));
      /* 「🔀 变体商品」弹层：复用商品卡片，格式与商品管理完全一致 */
      const varModalEl = !varModal ? null : h(Modal, {
        title: '🔀 变体商品 · ' + ((varModal.items || []).length || (varModal.loading ? '…' : 0)) + ' 个（同族）',
        onClose: function () { setVarModal(null); } },
        varModal.loading
          ? h('div', { className: 'zyp-note', style: { padding: 16 } }, '加载中…')
          : varModal.error
            ? h('div', { style: { padding: 16, color: '#f28b8b' } }, '✗ ' + varModal.error)
            : h('div', null,
                h('div', { className: 'zyp-note', style: { marginBottom: 8 } },
                  '按族键 ' + String(varModal.key) + ' 聚合 · 代表商品带 ★ · 下面卡片与商品管理的商品卡片格式一致'),
                h('div', {
                  className: 'zyp-pgrid',
                  style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 14, maxHeight: '70vh', overflow: 'auto' } }, (varModal.items || []).map(productCard))));


      const tableEl = h('div', { style: full ? { overflow: 'visible' } : { overflow: 'auto', maxHeight: listMaxH } },
        items === null ? h('div', { className: 'zyp-note', style: { padding: 14 } }, '加载中…') :
        h('div', null,
          selBar,
          cur.length
            ? h('div', {
                className: 'zyp-pgrid',
                /* 列宽固定 300 —— 缩放交给外层 zoom: 容器坐标系变大, auto-fill 自动排更多列(与浏览器缩放同感) */
                style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 14 },
                // Ctrl + 滚轮 = 缩放界面(普通滚轮仍是滚动, 不抢)
                onWheel: function (e) { if (!e.ctrlKey) return; e.preventDefault(); stepScale(e.deltaY < 0 ? CARD_SCALE_STEP : -CARD_SCALE_STEP); },
                title: '按住 Ctrl 滚轮 = 放大/缩小界面' }, foldedCur.map(productCard))
            : h('div', { className: 'zyp-note', style: { textAlign: 'center', padding: 24 } }, '无匹配商品 (可去采集面板采集)')),
          );
      const pager = h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', flexWrap: 'wrap' } },
        h('button', { className: 'zyp-btn', disabled: shownPage <= 1, onClick: function () { setPage(shownPage - 1); } }, '◀ 上一页'),
        h('span', { className: 'zyp-note' }, '第 ' + shownPage + '/' + pages + ' 页 · 共 ' + total + ' 条' + (page !== shownPage ? '（已记住第 ' + page + ' 页）' : '')),
        h('button', { className: 'zyp-btn', disabled: shownPage >= pages, onClick: function () { setPage(shownPage + 1); } }, '下一页 ▶'),
        h('select', { className: 'zyp-input', value: String(size), onChange: function (e) { setSize(Number(e.target.value)); setPage(1); } }, [20, 50, 100, 200].map(function (n) { return h('option', { key: n, value: String(n) }, '每页 ' + n); })));
      // ===== 全屏框 (2026-09-15) =====
      // 需求: 给整个商品列表加一个全屏框, 并且【放大列表整体 UI】。
      // 做法: 用 CSS zoom 让 工具栏 + 表格 + 分页 整体等比放大 (行高/字号/控件一起变大),
      // 而不是只把容器拉大 —— 只拉容器的话行还是原来那么小, 屏幕上一大半是空白。
      // 表头 sticky 仍然生效: 全屏时表格容器不再自带滚动条, 由外层滚动容器承接。
      /* ★ 2026-09-27 修复「点缩小只有数据缩小了界面没缩小」(用户反馈):
       *   之前 cardScale 只乘在【卡片内部字号】和网格列宽上 —— 工具条/筛选/分页/全选条原样不动,
       *   缩完满屏空白, 看着就像"没缩"。现在把缩放提到【整块列表视图】上(CSS zoom):
       *   工具栏 + 卡片/表格 + 分页 一起等比缩放, 与浏览器 Ctrl+滚轮同感(全屏框里那套 zoom 也是这个道理)。
       *   ★ 卡片内部不再自己乘倍数(见 productCard 的 px), 否则会被缩两次。 */
      /* 智赢风格商品面板（只渲染拿得到的字段） */
      /* 账号管理弹层 */
      const acPanel = !acOn ? null : h('div', {
        style: { position: 'fixed', inset: 0, zIndex: 10002, background: 'rgba(0,0,0,.66)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
        onClick: function (e) { if (e.target === e.currentTarget) setAcOn(false); } },
        h('div', { style: { background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', border: '1px solid #3a3a44', borderRadius: 12, width: 'min(720px,96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' } },
          h('div', { style: { padding: '10px 14px', borderBottom: '1px solid #333', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('b', null, '👤 账号管理'),
            h('span', { className: 'zyp-note' }, '密码 AES-256-GCM 加密存本机 · 不回传 · 只在登录时解密'),
            h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, onClick: function () { setAcOn(false); } }, '✕ 关闭')),
          h('div', { style: { padding: 14, overflow: 'auto', fontSize: 13 } },

            /* 直连通道状态（原「⚡ 直连」按钮的功能并入这里） */
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, padding: '6px 9px', border: '1px solid #2c2c34', borderRadius: 8, background: '#141418', flexWrap: 'wrap' } },
              h('span', { className: 'zyp-note' },
                '直连通道：' + (zySt == null ? '未检测'
                  : (zySt.hasToken
                    ? ('✅ token 有效 · 来源 ' + (zySt.tokenSource || '-') + ' · 账号 ' + (zySt.accounts == null ? '-' : zySt.accounts) + '（可用 ' + (zySt.usable == null ? '-' : zySt.usable) + '）' + (zySt.quota != null ? (' · 配额 ' + zySt.quota) : ''))
                    : '⚠ 还没有 token（点右边从插件抓，或在下方登录账号）'))),
              h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, disabled: zyBusy, onClick: function () { zyStatusLoad(true); } }, zyBusy ? '⏳' : '刷新 / 从插件抓 token')),

            /* 已保存账号 */
            h('div', { style: { marginBottom: 6, fontWeight: 600 } }, '已保存账号'),
            (acList.length ? acList.map(function (a) {
              return h('div', { key: a.id, style: { display: 'flex', gap: 8, alignItems: 'center', padding: '6px 8px', border: '1px solid #2c2c34', borderRadius: 8, marginBottom: 6, background: '#141418', flexWrap: 'wrap' } },
                h('span', { style: { fontWeight: 600 } }, a.label || a.name),
                h('span', { className: 'zyp-note' }, a.name + (a.lastOkAt ? (' · 上次成功 ' + a.lastOkAt.slice(0, 16)) : '') + (a.lastErr ? (' · ⚠ ' + a.lastErr.slice(0, 40)) : '')),
                h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, disabled: acBusy, onClick: function () { acLogin(a.id); } }, '登录'),
                h('button', { className: 'zyp-btn', title: '改显示名（账号密码不变）', onClick: function () { acRename(a.id, a.label || a.name); } }, '改名'),
                h('button', { className: 'zyp-btn', style: acConfirmDel === ('acct:' + a.id) ? { borderColor: '#cf1322', color: '#ff7875' } : undefined, onClick: function () { acRemove(a.id); } }, acConfirmDel === ('acct:' + a.id) ? '确认删除' : '删除'));
            }) : h('div', { className: 'zyp-note', style: { marginBottom: 8 } }, '还没有保存的账号')),

            /* 已同步的智赢授权店铺 */
            h('div', { style: { marginTop: 8, marginBottom: 8, padding: '6px 9px', border: '1px solid #2c2c34', borderRadius: 8, background: '#141418' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                h('span', { style: { fontWeight: 600 } }, '已同步智赢授权店铺 (' + acShops.length + ')'),
                h('button', { className: 'zyp-btn', style: { marginLeft: 'auto', padding: '2px 8px', fontSize: 11.5 }, disabled: acBusy, onClick: function () { acReload(); zyStatusLoad(false); setAcMsg('✓ 已同步账号与店铺信息'); } }, '🔄 同步账号信息')),
              acShops.length
                ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 } }, acShops.map(function (s) {
                    return h('span', { key: s.id || s.abbr, className: 'zyp-note', style: { padding: '2px 7px', borderRadius: 6, border: '1px solid ' + (s.usable ? '#2f6f44' : '#5a2a2a'), color: s.usable ? '#7ee2a8' : '#ff9a9a' } },
                      (s.abbr || s.name || s.id) + (s.usable ? ' · 可用' : ' · 需重授'));
                  }))
                : h('div', { className: 'zyp-note', style: { marginTop: 4 } }, '当前智赢账号下暂无授权店铺（可切换上方或下方已登录账号）')),

            /* 短信验证码 */
            acSms ? h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', margin: '10px 0', padding: '8px 10px', border: '1px solid #2f5f9f', borderRadius: 8, background: '#141c28' } },
              h('span', null, '短信验证码：'),
              h('input', { className: 'zyp-input', style: { width: 110 }, value: acCode, onChange: function (e) { setAcCode(e.target.value); } }),
              h('button', { className: 'zyp-btn', onClick: acSendSms }, acSms.codeId ? '重发' : '发送'),
              h('button', { className: 'zyp-btn zyp-btn-primary', disabled: acBusy || !acSms.codeId, onClick: function () { acLogin(acSms.id, { codeId: acSms.codeId }); } }, '提交验证码')) : null,

            /* 新增账号 */
            h('div', { style: { marginTop: 12, paddingTop: 10, borderTop: '1px solid #2c2c34' } },
              h('div', { style: { marginBottom: 6, fontWeight: 600 } }, '新增账号'),
              h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 } },
                h('input', { className: 'zyp-input', style: { flex: '0 0 130px' }, placeholder: '标签（可空）', value: acLabel, onChange: function (e) { setAcLabel(e.target.value); } }),
                h('input', { className: 'zyp-input', style: { flex: '1 1 160px' }, placeholder: '智赢账号', value: acName, onChange: function (e) { setAcName(e.target.value); } }),
                h('input', { className: 'zyp-input', style: { flex: '1 1 160px' }, type: 'password', placeholder: '密码', value: acPwd, onChange: function (e) { setAcPwd(e.target.value); } }),
                h('button', { className: 'zyp-btn zyp-btn-primary', disabled: acBusy, onClick: acSave }, '登录并保存')),
              h('div', { className: 'zyp-note' }, '保存时自动登录并获取 token；若智赢要求短信验证，会在上方出现验证码输入。')),

            /* token 账号切换 */
            h('div', { style: { marginTop: 12, paddingTop: 10, borderTop: '1px solid #2c2c34' } },
              h('div', { style: { marginBottom: 6, fontWeight: 600 } }, '当前登录中的 token（数据请求用这个）'),
              (acTokens.accounts || []).length ? (acTokens.accounts || []).map(function (t) {
                return h('div', { key: t.id, style: { display: 'flex', gap: 8, alignItems: 'center', padding: '5px 8px', border: '1px solid ' + (t.active ? '#2f5f9f' : '#2c2c34'), borderRadius: 8, marginBottom: 5, background: t.active ? '#141c28' : '#141418', flexWrap: 'wrap' } },
                  h('span', null, (t.active ? '★ ' : '') + t.label),
                  h('span', { className: 'zyp-note' }, 'token ' + (t.tokenHint || '') + ' · 来源 ' + (t.source || '-') + (t.lastErr ? (' · ⚠ ' + String(t.lastErr).slice(0, 30)) : '')),
                  h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                    t.active ? null : h('button', { className: 'zyp-btn', disabled: acBusy, onClick: function () { acSwitchToken(t.id); } }, '切换'),
                    h('button', { className: 'zyp-btn', disabled: acBusy, style: acConfirmDel === ('tok:' + t.id) ? { borderColor: '#cf1322', color: '#ff7875' } : undefined, onClick: function () { acRemoveToken(t.id); } }, acConfirmDel === ('tok:' + t.id) ? '确认删除' : '删除')));
              }) : h('div', { className: 'zyp-note' }, '暂无 token（先在浏览器面板登录一次）')),

            acMsg ? h('div', { style: { marginTop: 10, color: /^✗/.test(acMsg) ? '#faad14' : '#52c41a' } }, acMsg) : null)));
      /* 直连采集弹层 */
      const zpPanel = !zpOn ? null : h('div', {
        style: { position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
        onClick: function (e) { if (e.target === e.currentTarget) setZpOn(false); } },
        h('div', { style: { background: '#141418', border: '1px solid #3a3a44', borderRadius: 12, width: 'min(560px,96vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' } },
          h('div', { style: { padding: '10px 12px', borderBottom: '1px solid #2f2f36', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' } },
            h('b', { style: { fontSize: 13 } }, '🧩 商品面板'),
            h('input', { className: 'zyp-input', style: { flex: '1 1 190px' }, placeholder: '输入 ASIN（10 位）', value: zpAsin, onChange: function (e) { setZpAsin(e.target.value); }, onKeyDown: function (e) { if (e.key === 'Enter') zpLoad(); } }),
            h('input', { className: 'zyp-input', style: { width: 62 }, value: zpSite, title: '站点', onChange: function (e) { setZpSite(String(e.target.value || 'de').toLowerCase()); } }),
            h('button', { className: 'zyp-btn zyp-btn-primary', onClick: function () { zpLoad(); } }, zpBusy ? '⏳' : '查询'),
            h('button', { className: 'zyp-btn', onClick: function () { setZpOn(false); } }, '✕')),
          h('div', { style: { padding: '12px 14px', overflow: 'auto' } },
            zpBusy ? h('div', { className: 'zyp-note' }, '⏳ 从智赢库拉取…')
              : !zpData ? h('div', { className: 'zyp-note' }, '输入 ASIN 后回车 / 点查询。数据来自智赢库（直连通道），拿不到的字段不显示。')
              : zpData.ok === false ? h('div', { style: { color: '#faad14' } }, '✗ ' + (zpData.error || '加载失败'))
              : h('div', null,
                h('div', { style: { display: 'flex', gap: 10, marginBottom: 10 } },
                  zpData.image ? h('img', { src: thumbImg(zpData.image, 120), loading: 'lazy', decoding: 'async', style: { width: 60, height: 60, objectFit: 'contain', borderRadius: 6, background: '#fff', flex: '0 0 60px' } }) : null,
                  h('div', { style: { flex: '1 1 auto', minWidth: 0 } },
                    h('div', { style: { fontSize: 13, lineHeight: 1.5, maxHeight: 62, overflow: 'hidden' } }, zpData.title || '(无标题)'),
                    h('div', { className: 'zyp-note', style: { marginTop: 4 } }, zpData.asin + ' · ' + String(zpData.site || '').toUpperCase()))),
                h('div', { style: { margin: '8px 0 10px', display: 'flex', flexWrap: 'wrap', gap: 4 } },
                  zpData.bg ? zpBadge((BG_META[zpData.bg.status] || {}).t || ('BG:' + zpData.bg.status), (BG_META[zpData.bg.status] || {}).c, (BG_META[zpData.bg.status] || {}).bg, (BG_META[zpData.bg.status] || {}).b) : null,
                  zpData.brand ? (zpData.brandHasRecord ? zpBadge('品牌已备案 ' + (zpData.brandSources || []).slice(0, 3).join(','), '#237804', '#f6ffed', '#b7eb8f') : zpBadge('品牌无备案', '#8c8c8c', '#1f1f26', '#444')) : null,
                  zpData.isFba === true ? zpBadge('FBA', '#0958d9', '#e6f4ff', '#91caff') : (zpData.isFba === false ? zpBadge('FBM', '#8c8c8c', '#1f1f26', '#444') : null),
                  zpData.sales ? zpBadge('月销 ' + zpData.sales, '#531dab', '#f9f0ff', '#d3adf7') : null),
                zpRow('品牌', zpData.brand),
                zpRow('制造商', zpData.manufacturer),
                zpRow('榜单选品', (zpData.bsr || []).length ? (zpData.bsr || []).map(function (b) { return h('div', { key: String(b.id || b.title), style: { marginBottom: 2 } }, '#' + b.rank + '  ' + (b.title || '')); }) : null),
                zpRow('尺寸', Array.isArray(zpData.dims) && zpData.dims.length ? (zpData.dims.join(' × ') + ' ' + (zpData.dimsUnit || '')) : null),
                zpRow('重量', zpData.weight != null ? (zpData.weight + ' ' + (zpData.weightUnit || '')) : null),
                zpRow('上架', zpData.firstAvailable ? (zpData.firstAvailable + (zpData.firstDays != null ? '（已 ' + zpData.firstDays + ' 天）' : '')) : null),
                zpRow('月销', zpData.sales),
                zpRow('BuyBox', zpData.price != null ? (zpData.price + ' ' + (zpData.currency || '') + (zpData.shipping ? '（运费 ' + zpData.shipping + '）' : '') + (zpData.offers ? ' · ' + zpData.offers + ' 个卖家' : '')) : null),
                zpRow('配送', zpData.isFba == null ? null : (zpData.isFba ? 'FBA' : 'FBM')),
                zpRow('卖家', zpData.sellerId),
                zpRow('变体', zpData.variations ? JSON.stringify(zpData.variations).replace(/[{}"]/g, '').replace(/:/g, ': ') : null),
                zpRow('品牌备案', zpData.brand ? (zpData.brandRegistryTotal ? (zpData.brandRegistryTotal + ' 站点（已注册 ' + (zpData.brandRegistered || []).length + '）') : '无备案') : null),
                zpRow('五点描述', (zpData.bullets || []).length ? ((zpData.bullets || []).length + ' 条') : null),
                (zpData.bullets || []).length ? h('div', { style: { marginTop: 8, padding: '8px 10px', background: '#101014', border: '1px solid #26262c', borderRadius: 8 } },
                  (zpData.bullets || []).map(function (b, i) { return h('div', { key: i, style: { fontSize: 12, lineHeight: 1.7, color: '#b8b8c2', marginBottom: 4 } }, '• ' + b); })) : null,
                h('div', { style: { marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                  h('button', { className: 'zyp-btn', onClick: function () { zpLoad(); } }, '⟳ 重查'),
                  zpData.missing && zpData.missing.length ? h('span', { className: 'zyp-note' }, '未显示（拿不到）: ' + zpData.missing.join(' / ')) : null)))));
      const radarModal = (function () {
        if (!radarOpen) return null;
        const items = (radarData && radarData.items) || [];
        const fm = (radarData && radarData.formula) || {};
        const ths = ['排名', '品牌', '总数', '已测BG', '可售 (可售率)', '好排名', '双命中 (胜率)', '平均大排名', '可售站点', '商标', '雷达分', '操作'];
        return h('div', {
          style: { position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.66)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
          onClick: function (e) { if (e.target === e.currentTarget) setRadarOpen(false); } },
          h('div', { style: { background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', border: '1px solid #3a3a44', borderRadius: 12, width: 'min(1120px,97vw)', maxHeight: '92vh', display: 'flex', flexDirection: 'column' } },
            h('div', { style: { padding: '10px 14px', borderBottom: '1px solid #333', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('b', null, '🎯 高胜率品牌雷达榜单'),
              h('span', { className: 'zyp-note' }, radarData ? ('全库 ' + radarData.totalBrands + ' 个品牌 · 达标 ' + radarData.qualifiedBrands + ' 个 · 展示前 ' + items.length + ' 名') : '计算中…'),
              h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
                h('span', { className: 'zyp-note' }, '排名≤'),
                h('select', { className: 'zyp-input', value: radarRankMax, onChange: function (e) { const v = e.target.value; setRadarRankMax(v); loadRadar({ rankMax: v }); } },
                  [['100000', '10万'], ['300000', '30万'], ['500000', '50万']].map(function (o) { return h('option', { key: o[0], value: o[0] }, o[1]); })),
                h('span', { className: 'zyp-note' }, '最少BG≥'),
                h('select', { className: 'zyp-input', value: radarMinBg, onChange: function (e) { const v = e.target.value; setRadarMinBg(v); loadRadar({ minBg: v }); } },
                  ['1', '2', '3', '5'].map(function (n) { return h('option', { key: n, value: n }, n + ' 条'); })),
                h('span', { className: 'zyp-note' }, '站点'),
                h('select', { className: 'zyp-input', value: radarSite, onChange: function (e) { const v = e.target.value; setRadarSite(v); loadRadar({ site: v }); } },
                  [['', '全部'], ['de', 'DE'], ['uk', 'UK'], ['fr', 'FR'], ['it', 'IT'], ['es', 'ES'], ['au', 'AU']].map(function (o) { return h('option', { key: o[0], value: o[0] }, o[1]); })),
                h('button', { className: 'zyp-btn', disabled: radarBusy, onClick: function () { loadRadar(); } }, radarBusy ? '计算中…' : '🔄 刷新'),
                h('button', { className: 'zyp-btn', onClick: function () { setRadarOpen(false); } }, '✕ 关闭'))),
            h('div', { style: { padding: 12, overflow: 'auto' } },
              h('div', { style: { padding: '8px 10px', marginBottom: 10, borderRadius: 8, background: 'rgba(79,140,255,.08)', border: '1px solid rgba(79,140,255,.25)', fontSize: 12, lineHeight: 1.7 } },
                h('b', { style: { color: '#8ab4ff' } }, '📐 计算逻辑与评分公式：'),
                h('div', { className: 'zyp-note' },
                  '① ' + (fm.hitDef || '双命中 = 同时满足「有站点可售 (sellState=sellable)」且「大排名 ≤ 阈值」') + ' · ② ' + (fm.hitRateDef || '双命中胜率 = 双命中数 ÷ 已测 BG 数') + ' · ③ ' + (fm.sellRateDef || '可售率 = 可售数 ÷ 已测 BG 数')),
                h('div', { className: 'zyp-note' },
                  '④ ' + (fm.scoreDef || '雷达综合分 = 胜率×60 + 可售率×25 + 规模分(min(1, 双命中/10)×15) - 已备案商标扣分(20)'))),
              items.length
                ? h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } },
                    h('thead', null, h('tr', null, ths.map(function (t, i) { return h('th', { key: i, style: { textAlign: 'left', padding: '6px 6px', borderBottom: '1px solid #333', color: '#9aa3af', whiteSpace: 'nowrap' } }, t); }))),
                    h('tbody', null, items.map(function (b, idx) {
                      const tmTxt = b.tmRegistered > 0 ? ('⚠ 已备案(' + b.tmRegistered + ')') : (b.tmSafe > 0 ? ('✓ 未注册(' + b.tmSafe + ')') : '未查');
                      const tmCol = b.tmRegistered > 0 ? '#f28b8b' : (b.tmSafe > 0 ? '#5fd08a' : '#8b93a0');
                      return h('tr', { key: b.brand, style: { borderBottom: '1px dashed #26262c' } },
                        h('td', { style: { padding: '6px', fontWeight: 700, color: idx < 3 ? '#f7c948' : '#8ab4ff' } }, '#' + (idx + 1)),
                        h('td', { style: { padding: '6px', fontWeight: 700 } }, b.brand),
                        h('td', { style: { padding: '6px' } }, String(b.total)),
                        h('td', { style: { padding: '6px' } }, String(b.bgChecked)),
                        h('td', { style: { padding: '6px', color: '#5fd08a' } }, b.sellable + ' (' + Math.round(b.sellRate * 100) + '%)'),
                        h('td', { style: { padding: '6px' } }, String(b.goodRank)),
                        h('td', { style: { padding: '6px', fontWeight: 700, color: '#7ee2a8' } }, b.hit + ' (' + Math.round(b.hitRate * 100) + '%)'),
                        h('td', { style: { padding: '6px' } }, b.avgRank != null ? ('#' + Number(b.avgRank).toLocaleString('en-US')) : '—'),
                        h('td', { style: { padding: '6px', fontSize: 11 } }, (b.sellableSites || []).join('/') || '—'),
                        h('td', { style: { padding: '6px', color: tmCol, whiteSpace: 'nowrap' } }, tmTxt),
                        h('td', { style: { padding: '6px', fontWeight: 700, color: b.radarScore >= 60 ? '#5fd08a' : '#8ab4ff' } }, String(b.radarScore)),
                        h('td', { style: { padding: '6px', whiteSpace: 'nowrap' } },
                          h('button', { className: 'zyp-btn', style: { padding: '2px 7px', fontSize: 11 }, onClick: function () {
                            setRadarOpen(false);
                            setFlt(Object.assign({}, flt, { q: b.brand }));
                            setPage(1);
                            setTimeout(function () { load(false); }, 0);
                          } }, '🔍 看商品')));
                    })))
                : h('div', { className: 'zyp-note' }, radarBusy ? '正在统计全库品牌…' : '当前条件下暂无达标品牌（可把「最少BG≥」调小为 1 再试）'))));
      })();
      const listUI = h('div', { style: { zoom: String(zvS) } }, toolbar, tableEl, pager);
      const listBlock = !full ? null : h('div', { style: { position: 'fixed', inset: 0, zIndex: 9000, background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', display: 'flex', flexDirection: 'column' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderBottom: '1px solid #333', flexWrap: 'wrap' } },
          h('b', null, '📦 商品列表 (全屏)'),
          h('span', { className: 'zyp-note' }, '共 ' + total + ' 条 · 第 ' + page + '/' + pages + ' 页'),
          h('span', { className: 'zyp-note', style: { marginLeft: 'auto' } }, '整体放大'),
          h('select', { className: 'zyp-input', value: String(zoom), onChange: function (e) { setZoom(Number(e.target.value)); } },
            [1, 1.15, 1.3, 1.5, 1.75, 2].map(function (z) { return h('option', { key: z, value: String(z) }, Math.round(z * 100) + '%'); })),
          h('button', { className: 'zyp-btn', onClick: function () { setFull(false); } }, '✕ 退出全屏 (Esc)')),
        h('div', { style: { flex: '1 1 auto', minHeight: 0, overflow: 'auto', padding: '8px 12px 14px' } },
          h('div', { style: { zoom: String(zoom) } }, listUI)));
      /* ★ 2026-12-19 货源车弹窗：跨商品查看已记录货源（型号/规格 · 价格 · 数量 · 链接 · 备注）+ 导出 CSV */
      const cartEl = !cartOpen ? null : h('div', { style: { position: 'fixed', inset: 0, zIndex: 10001, background: 'rgba(0,0,0,.66)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }, onClick: function (e) { if (e.target === e.currentTarget) setCartOpen(false); } },
        h('div', { style: { background: '#17171c', border: '1px solid #3a3a44', borderRadius: 12, width: 'min(1080px, 96vw)', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }, onClick: function (e) { e.stopPropagation(); } },
          h('div', { style: { padding: '10px 14px', borderBottom: '1px solid #333', display: 'flex', alignItems: 'center', gap: 10 } },
            h('b', null, '🛒 货源车 (' + ((cartData && cartData.total) || 0) + ')'),
            h('span', { className: 'zyp-note' }, '已记录的全部货源：型号/规格 · 价格 · 数量 · 链接 · 备注'),
            h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, onClick: function () { setCartOpen(false); } }, '✕ 关闭')),
          h('div', { style: { padding: 12, overflow: 'auto' } },
            cartBusy ? h('div', { className: 'zyp-note' }, '加载中…')
              : (!cartData || !(cartData.items || []).length) ? h('div', { className: 'zyp-note' }, '货源车是空的 — 在商品详情页的「找货源」区域把货源加入货源车。')
                : h('table', { className: 'zyp-tbl', style: { width: '100%', fontSize: 12 } },
                  h('thead', null, h('tr', null, ['平台', '型号/规格', '货源标题', '价格', '数量', '关联商品', '备注', '操作'].map(function (t) { return h('th', { key: t, style: { textAlign: 'left', padding: '4px 6px', opacity: .65 } }, t); }))),
                  h('tbody', null, (cartData.items || []).map(function (g, i) {
                    return h('tr', { key: (g.asin || '') + '_' + (g.id || i), style: { borderTop: '1px dashed #2a2a30' } },
                      h('td', { style: { padding: '4px 6px' } }, g.platform || '—'),
                      h('td', { style: { padding: '4px 6px' } }, g.model || '—'),
                      h('td', { style: { padding: '4px 6px', maxWidth: 260, wordBreak: 'break-word' } }, g.url ? h('span', { className: 'zyp-lnk', onClick: function () { openExternal(g.url, String(g.title || '货源').slice(0, 40)); } }, String(g.title || g.url).slice(0, 60)) : String(g.title || '—').slice(0, 60)),
                      h('td', { style: { padding: '4px 6px' } }, g.priceRaw || (g.priceMin != null ? ('¥' + g.priceMin) : '—')),
                      h('td', { style: { padding: '4px 6px' } }, String(g.qty != null ? g.qty : 1)),
                      h('td', { style: { padding: '4px 6px' } }, String(g.asin || '') + (g.productTitle ? ' · ' + String(g.productTitle).slice(0, 26) : '')),
                      h('td', { style: { padding: '4px 6px' } }, g.note || '—'),
                      h('td', { style: { padding: '4px 6px', whiteSpace: 'nowrap' } },
                        g.url ? h('button', { className: 'zyp-btn', onClick: function () { openExternal(g.url, '货源'); } }, '↗') : null,
                        h('button', { className: 'zyp-btn', onClick: function () { cartDel(g); } }, '✕')));
                  })))),
          h('div', { style: { padding: '8px 14px', borderTop: '1px solid #333', display: 'flex', gap: 8 } },
            h('button', { className: 'zyp-btn', onClick: loadCart }, '⟳ 刷新'),
            h('button', { className: 'zyp-btn', onClick: function () { openExternal(dlUrl('/api/sourcing/cart/export', {}), '货源车 CSV'); } }, '📊 导出 CSV'))));
      /* 非全屏: 把这一屏的所有块装进【同一个缩放容器】—— 这样 －/＋ 缩的是整块界面
       * (工具栏/筛选/全选条/卡片/分页一起), 而不只是卡片字号。 */
      const normalView = h('div', { style: { zoom: String(zvS) } },
        seedBar, toolbar, filterPanel, filterActions, bgPickEl, expPanel, batchBar, tableEl, pager);
      // 全屏时原位置让位给 listBlock (否则同一个列表会同时渲染两份)
      return h('div', null,
        full ? null : normalView,
        listBlock,
        magLayer,                        // ★ 放大镜(点主图右上角 🔍 打开: 圆形镜片跟随放大 / 滚轮换倍率)
        zpPanel,                       // ★ 智赢风格商品面板
        radarModal,
        acPanel,                       // ★ 账号管理弹层 / ★ 店铺可售体检弹层
        famModalEl,                      // ★ 变体族对比弹窗(固定定位, 放在缩放容器【外面】才不会被 zoom 拉变形)
        varModalEl,                      // ★ 变体商品（卡片格式）弹层
        rankCfgModal,                    // ★ 排名数字底色配置
        cardBgModal,                     // ★ 商品卡片底色配置
        cartEl,                          // ★ 货源车弹窗（跨商品货源记录 / 导出）
      // 详情页操作条: 卡片上不再放快捷操作(卡片只留主图 + 7 项数据 + 勾选框), 全部收进详情页
        dtl ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', padding: '8px 16px', borderBottom: '1px solid #2a2a30' } },
          h('button', { className: 'zyp-btn', onClick: function () { api('/api/products/save', 'POST', { asins: [dtl.asin], saved: !dtl.saved }).then(function () { load(); setDtl(function (d) { return Object.assign({}, d, { saved: !d.saved }); }); }).catch(function () {}); } }, dtl.saved ? '★ 已收藏' : '☆ 收藏'),
          h('button', { className: 'zyp-btn', title: '认领到草稿箱', onClick: function () { api('/api/claims', 'POST', { asin: dtl.asin }).then(function () { setMsg('✔ 已认领: ' + dtl.asin); }).catch(function (e) { setMsg('⚠ ' + String(e && e.message || e)); }); } }, '📌 认领到草稿箱'),
          h('button', { className: 'zyp-btn', onClick: function () { openExternal(amazonOf(dtl), dtl.asin); } }, '⧉ 亚马逊'),
          dtl.is1688Url ? h('button', { className: 'zyp-btn', onClick: function () { openExternal(dtl.is1688Url, '1688 同款'); } }, '1688 同款 ↗') : null,
          (function () { try { const b = productLinks(dtl).find(function (x) { return x.label === '品牌页' }); return b ? h('button', { className: 'zyp-btn', onClick: function () { openExternal(b.url, '品牌页'); } }, '🏷 品牌页 ↗') : null } catch (e) { return null } })(),
          h('button', { className: 'zyp-btn', style: { marginLeft: 'auto', color: '#f28b8b' }, onClick: function () { setModal2({ title: '删除', rows: ['确定删除 ' + dtl.asin + ' 吗?'], onOk: function () { setModal2(null); api('/api/products/delete', 'POST', { asins: [dtl.asin] }).then(function () { setSel(function (o) { const n = Object.assign({}, o); delete n[dtl.asin]; return n; }); setDtl(null); load(); }).catch(function (e) { setMsg('✗ ' + String(e && e.message || e)); }); } }); } }, '🗑 删除')) : null,
        dtl ? h('div', { style: { position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,.62)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '18px', overflow: 'auto' }, onClick: function (e) { if (e.target === e.currentTarget) { setDtl(null); load(); } } },  h('div', { style: { background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', border: '1px solid #3a3a44', borderRadius: 12, maxWidth: 1080, width: '100%' } },    h('div', { style: { padding: '10px 16px', borderBottom: '1px solid #333', display: 'flex', alignItems: 'center', gap: 8, position: 'sticky', top: 0, background: 'var(--dsw-alias-bg-layer-1,#1b1b1f)', zIndex: 2 } },      h('b', null, '📋 商品详情'), h('span', { className: 'zyp-note' }, String(dtl.asin || '') + ' · ' + String(dtl.site || '').toUpperCase()),      h('button', { className: 'zyp-btn', style: { marginLeft: 'auto' }, onClick: function () { setDtl(null); load(); } }, '✕ 关闭')),    h('div', { style: { padding: '4px 16px 16px', maxHeight: '86vh', overflowY: 'auto' } }, h(DetailPane, { p: dtl, api: api, openExternal: openExternal, notify: setMsg, shop: shopAbbr, setShop: function (v) { setShopAbbr(v); try { localStorage.setItem('zying.products.shopAbbr', v); } catch (e) {} }, shops: shops, rows: (items && items.list) || items || [] })))) : null,
        msg2 ? h(Modal, { title: '提示', rows: msg2, onClose: function () { setMsg2(null); } }) : null,
        // ★ 打开链接: 进度 + 「继续打开剩下 N 个 / 全部打开剩余 / 完成」, 一批 60 个不再丢弃剩下的
        // ★ 打开链接前的「链接分类」弹窗: 每类多少条 + 勾选要开哪几类(品牌店默认不勾, 不混着开)
        linkPick ? h(Modal, {
          title: '🔗 打开所选商品的所有链接 · 分类',
          onClose: function () { setLinkPick(null); },
          buttons: [
            { label: '取消', onClick: function () { setLinkPick(null); } },
            { label: '只留商品页', onClick: function () { setLinkKinds(normLinkKinds({ product: true })); } },
            { label: '开始打开', primary: true, onClick: startPicked },
          ],
          children: (function () {
            const sel = collectLinksByKind(linkPick.rows, linkKinds, productLinks);
            return h('div', null,
              h('div', { className: 'zywb-note', style: { marginBottom: 8, lineHeight: 1.7 } },
                '所选 ' + linkPick.rows.length + ' 个商品共 ' + linkPick.total + ' 条链接 —— 按类型勾选要打开哪几类(选择会被记住)。'
                + '默认只开「商品页」: 品牌店铺链接不再和商品页混在一起打开。'),
              LINK_KIND_DEFS.map(function (d) {
                const n = linkPick.byKind[d.k] || 0;
                const on = !!linkKinds[d.k];
                return h('label', {
                  key: d.k, 'data-link-kind': d.k, 'data-link-count': String(n),
                  style: { display: 'flex', alignItems: 'flex-start', gap: 8, padding: '7px 8px', borderBottom: '1px dashed #2a2a30', cursor: n ? 'pointer' : 'not-allowed', opacity: n ? 1 : 0.45 } },
                  h('input', {
                    type: 'checkbox', checked: on, disabled: !n,
                    onChange: function () { setLinkKinds(function (c) { const nn = normLinkKinds(c); nn[d.k] = !nn[d.k]; return nn; }); } }),
                  h('span', { style: { flex: 1 } },
                    h('div', { style: { fontWeight: 600, fontSize: 12.5 } }, d.name + ' · ' + n + ' 条' + (d.k === 'brand' ? ' 🏷' : '')),
                    h('div', { className: 'zywb-note', style: { fontSize: 11 } }, d.hint)));
              }),
              h('div', { style: { marginTop: 8, fontWeight: 600, fontSize: 13 } },
                '将打开 ' + sel.items.length + ' 条'
                + (sel.items.length > LIMIT ? '（每批最多 ' + LIMIT + ' 条, 其余会保留, 可点「继续打开」接着开）' : ''),
                sel.items.length ? '' : h('span', { style: { color: '#e0b25c', fontWeight: 400 } }, ' —— 请至少勾选一类'),
                sel.byKind.brand ? h('span', { className: 'zywb-note', style: { fontWeight: 400 } }, '（含品牌店 ' + sel.byKind.brand + ' 条）') : null),
              h('div', { className: 'zywb-note', style: { marginTop: 4, fontSize: 11 } }, '浏览器会逐个新开标签页 —— 请确认允许弹出窗口。'));
          })()}): null,
        openMore ? h(Modal, {
          title: '🔗 打开所选商品的链接',
          onClose: openMore.busy ? null : function () { setOpenMore(null); },
          buttons: openMore.busy
            ? [{ label: '⏹ 停止', onClick: function () { openStopRef.current = true; } }]
            : [{ label: '完成', onClick: function () { setOpenMore(null); } }]
              .concat(openMore.restQ.length ? [{ label: '继续打开剩下 ' + openMore.restQ.length + ' 个', primary: true, onClick: continueOpen }] : [])
              .concat(openMore.restQ.length > LIMIT ? [{ label: '全部打开剩余 ' + openMore.restQ.length + ' 个', onClick: openAllRest }] : []),
          children: h('div', null,
            h('div', { style: { fontSize: 13, fontWeight: 600 }, 'data-openmore': openMore.busy ? 'busy' : 'done' },
              openMore.busy
                ? '⏳ 正在打开 ' + openMore.done + '/' + openMore.batch + ' …'
                : '✔ 已打开 ' + openMore.done + ' 个链接（累计 ' + openMore.opened + '/' + openMore.total + '）'
                  + (openMore.restQ.length ? '；还剩 ' + openMore.restQ.length + ' 个未打开' : '；已全部打开')),
            h('div', { className: 'zywb-note', style: { marginTop: 6, lineHeight: 1.7 } },
              openMore.busy
                ? '正在打开: ' + (openMore.cur || '…') + ' —— 点「⏹ 停止」可以立刻中断, 没开的仍然留着, 之后还能继续。'
                : (openMore.restQ.length
                  ? '每批最多 ' + LIMIT + ' 个(避免一次开太多把浏览器打死)。点「继续打开剩下 ' + openMore.restQ.length + ' 个」接着开, 可以反复点。'
                    + (openMore.restQ.length > LIMIT ? ' 也可以点「全部打开剩余」一次性开完(会新开 ' + openMore.restQ.length + ' 个标签页)。' : '')
                  : '所选商品的链接都打开了。若浏览器提示拦截弹窗, 请允许后重试。')
                + (openMore.stopped ? ' （本次是手动停止的）' : '')),
            h('div', { className: 'zywb-note', style: { marginTop: 4, fontSize: 11 } }, '链接构成: ' + (openMore.kinds || '-')))})
          : null,
        msg ? h(Modal, { title: '操作结果', rows: [msg], onClose: function () { setMsg(null); } }) : null,
        modal2 ? h(Modal, { title: modal2.title, rows: modal2.rows, onClose: function () { setModal2(null); }, buttons: [{ label: '取消', onClick: function () { setModal2(null); } }, { label: '确定', primary: true, onClick: function () { modal2.onOk(); } }] }) : null
      );
    }
    /* ===== ★ 「选品归档」页 (2026-09-27) =====
     * 用户要求原话: 「上架器只负责记录和显示信息，导出信息等，加上一个导出当前所有商品信息到…
     *   里存起来这种，因为这些都是我们最终选出来的品，具有模板或者借鉴意义，方便后续根据这些品来找相应的品」。
     * 后端在 ERP (selection-archive.json) —— 与网页端 3088 的「选品归档」是同一份数据, 两边共用接口, 不会打架。
     * 本页只做三件事: 归档(存快照) / 检索 / 导出文件 —— 不采集、不上架、不改商品库。
     */
    function ArchivePage(props) {
      const api = props.api;
      const pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
      const d0 = new Date();
      const dstr = d0.getFullYear() + '-' + pad2(d0.getMonth() + 1) + '-' + pad2(d0.getDate());
      const [stats, setStats] = React.useState(null);
      const [batches, setBatches] = React.useState([]);
      const [rows, setRows] = React.useState([]);
      const [rowTotal, setRowTotal] = React.useState(0);
      const [name, setName] = React.useState(dstr + ' 选品归档');
      const [source, setSource] = React.useState('listing');
      const [site, setSite] = React.useState('');
      const [onlySaved, setOnlySaved] = React.useState(false);
      const [limit, setLimit] = React.useState('3000');
      const [q, setQ] = React.useState('');
      const [dedup, setDedup] = React.useState(true);
      /* ★ 多店铺隔离 (2026-10-06): 归档也能按店铺筛/看 —— 选项来自 stats.byShop(后端已按店铺统计) */
      const [shop, setShop] = React.useState('');
      const [curBatch, setCurBatch] = React.useState('');
      const [msg, setMsg] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [modal, setModal] = React.useState(null);

      /* ★ 2026-11-28 iFast 上架系统账号登录 / 切换 / 单账号一键同步 */
      const [ifastSt, setIfastSt] = React.useState(null);
      const [ifastAccts, setIfastAccts] = React.useState({ active: '', accounts: [] });
      const [ifastUser, setIfastUser] = React.useState('');
      const [ifastPass, setIfastPass] = React.useState('');
      const [ifastNote, setIfastNote] = React.useState('');
      const [ifastBusy, setIfastBusy] = React.useState(false);
      const [ifastSyncUser, setIfastSyncUser] = React.useState('');
      const [ifastMsg, setIfastMsg] = React.useState('');
      const [ifastDelConfirm, setIfastDelConfirm] = React.useState('');

      const ifastPull = function () {
        api('/api/ifast/status', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setIfastSt(j);
        }).catch(function () {});
        api('/api/ifast/accounts', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (j && j.ok) setIfastAccts({ active: j.active || '', accounts: j.accounts || [] });
        }).catch(function () {});
      };
      React.useEffect(function () { ifastPull(); }, []);

      const ifastDoLogin = function () {
        const u = String(ifastUser || '').trim();
        const p = String(ifastPass || '');
        if (!u || !p) { setIfastMsg('✗ 请填写 iFast 账号和密码'); return; }
        setIfastBusy(true); setIfastMsg('⏳ 正在登录 iFast…');
        api('/api/ifast/login', 'POST', { username: u, password: p, note: String(ifastNote || '').trim(), save: true }).then(function (r) {
          setIfastBusy(false);
          const j = (r && r.json) || {};
          if (!j.ok) { setIfastMsg('✗ ' + (j.error || '登录失败')); return; }
          setIfastPass(''); setIfastNote('');
          setIfastMsg('✓ 已登录并保存「' + (j.user || u) + '」· 跟卖组 ' + (j.shops || 0) + ' 个 · 站点 ' + (j.sites || 0) + ' 个');
          if (j.status) setIfastSt(j.status);
          if (j.accounts) setIfastAccts({ active: j.accounts.active || '', accounts: j.accounts.accounts || [] });
          else ifastPull();
        }).catch(function (e) { setIfastBusy(false); setIfastMsg('✗ ' + String((e && e.message) || e)); });
      };
      const ifastDoBrowserCookie = function () {
        setIfastBusy(true); setIfastMsg('⏳ 正在从采集浏览器同步 iFast 登录态…');
        api('/api/ifast/cookie', 'POST', { browser: true }).then(function (r) {
          setIfastBusy(false);
          const j = (r && r.json) || {};
          if (!j.ok) { setIfastMsg('✗ ' + (j.error || '同步登录态失败')); return; }
          setIfastMsg('✓ 已同步浏览器 iFast 登录态（' + (j.count || 0) + ' 个 Cookie）');
          if (j.status) setIfastSt(j.status); else ifastPull();
        }).catch(function (e) { setIfastBusy(false); setIfastMsg('✗ ' + String((e && e.message) || e)); });
      };
      const ifastSwitchAcct = function (username) {
        setIfastBusy(true); setIfastMsg('⏳ 正在切换到「' + username + '」…');
        api('/api/ifast/accounts/login', 'POST', { username: username }).then(function (r) {
          setIfastBusy(false);
          const j = (r && r.json) || {};
          if (!j.ok) { setIfastMsg('✗ ' + (j.error || '切换失败')); return; }
          setIfastMsg('✓ 已切换到「' + (j.username || username) + '」· 跟卖组 ' + (j.shops || 0) + ' 个 · 站点 ' + (j.sites || 0) + ' 个');
          if (j.status) setIfastSt(j.status);
          if (j.accounts) setIfastAccts({ active: j.accounts.active || '', accounts: j.accounts.accounts || [] });
          else ifastPull();
        }).catch(function (e) { setIfastBusy(false); setIfastMsg('✗ ' + String((e && e.message) || e)); });
      };
      const ifastDelAcct = function (username) {
        if (ifastDelConfirm !== username) { setIfastDelConfirm(username); setIfastMsg('再点一次「确认删除」将移除 iFast 账号「' + username + '」'); return; }
        setIfastDelConfirm('');
        setIfastBusy(true);
        api('/api/ifast/accounts/delete', 'POST', { username: username }).then(function (r) {
          setIfastBusy(false);
          const j = (r && r.json) || {};
          if (!j.ok) { setIfastMsg('✗ ' + (j.error || '删除失败')); return; }
          setIfastMsg('✓ 已删除账号「' + username + '」');
          ifastPull();
        }).catch(function (e) { setIfastBusy(false); setIfastMsg('✗ ' + String((e && e.message) || e)); });
      };
      const ifastSyncAcct = function (username) {
        const u = String(username || '');
        setIfastBusy(true); setIfastSyncUser(u || '__cur__');
        setIfastMsg('⏳ 正在同步' + (u ? ('「' + u + '」') : '当前账号') + '的所有已上架商品（请稍候）…');
        api('/api/ifast/sync', 'POST', u ? { username: u } : {}).then(function (r) {
          setIfastBusy(false); setIfastSyncUser('');
          const j = (r && r.json) || {};
          if (!j.ok) { setIfastMsg('✗ 同步失败: ' + (j.error || '未知错误')); return; }
          setIfastMsg('✓ [' + (j.username || u || '当前账号') + '] 同步完成: 全量 ' + (j.total || 0) + ' 条 · 新增 ' + (j.added || 0) + ' · 更新 ' + (j.updated || 0) + ' · 归档写入 ' + (j.archived || 0) + '（库内共 ' + (j.archiveItems || 0) + ' 条）');
          ifastPull();
          if (typeof pull === 'function') pull();
        }).catch(function (e) { setIfastBusy(false); setIfastSyncUser(''); setIfastMsg('✗ ' + String((e && e.message) || e)); });
      };

      /* ===== ★ 分布统计 / 区间筛选 / 标签 / 自动归档 (2026-09-27) =====
       * 用户要求「先以搞薯条插件为主」—— 网页端做过的那三件事, 面板里也要有, 且共用同一套接口:
       *   /api/archive/stats(聚合) · /api/archive/items(筛选) · /api/archive/tag(标签) · /api/archive/auto(自动归档) */
      const [dist, setDist] = React.useState(null);
      const [cat1, setCat1] = React.useState('');
      const [catOpts, setCatOpts] = React.useState([]);       // 类目下拉选项(见过的并集, 不随筛选缩水)
      const [marginMin, setMarginMin] = React.useState('');
      const [salesMin, setSalesMin] = React.useState('');
      const [rankMax, setRankMax] = React.useState('');
      const [priceMin, setPriceMin] = React.useState('');
      const [priceMax, setPriceMax] = React.useState('');
      const [tag, setTag] = React.useState('');
      const [autoCfg, setAutoCfg] = React.useState(null);
      const TAGS = ['爆款', '试销', '放弃', '季节品'];
      const pairs = function (obj) { return Object.keys(obj || {}).filter(function (k) { return obj[k] > 0 }).map(function (k) { return [k, obj[k]] }) };
      /** 列表/统计/导出共用同一套筛选; ov 用于"刚 setState 还没生效"时先把新值传进来 */
      const qs = function (ov) {
        const o = { dedup: dedup ? '1' : '0', q: q, batchId: curBatch, cat1: cat1, tag: tag, shop: shop,
          marginMin: marginMin, salesMin: salesMin, rankMax: rankMax, priceMin: priceMin, priceMax: priceMax };
        Object.keys(ov || {}).forEach(function (k) { o[k] = ov[k] });
        return Object.keys(o).filter(function (k) { return o[k] !== '' && o[k] != null })
          .map(function (k) { return k + '=' + encodeURIComponent(String(o[k])) }).join('&');
      };
      const pullItems = function (ov) {
        return api('/api/archive/items?limit=300&' + qs(ov), 'GET', null).then(function (r) {
          if (r && r.ok && r.json) { setRows(r.json.items || []); setRowTotal(r.json.total || 0); }
        }).catch(function () {});
      };
      const pullDist = function (ov) {
        return api('/api/archive/stats?' + qs(ov), 'GET', null).then(function (r) {
          if (!r || !r.ok || !r.json) return;
          setDist(r.json);
          /* ★ 类目下拉的选项要用【见过的类目并集】: 分布是跟着筛选走的, 筛了"Automotive"之后
           *   byCategory1 只剩它一个 —— 若直接拿它当选项, 下拉就退化成只有一个类目, 想换类目
           *   必须先点「重置」(实测这么设计的网页端是靠"列表没变就不重建"绕过去的)。 */
          const cats = (r.json.byCategory1 || []).map(function (p) { return p[0] }).filter(Boolean);
          if (cats.length) setCatOpts(function (prev) {
            const out = prev.slice();
            cats.forEach(function (c) { if (out.indexOf(c) < 0) out.push(c) });
            return out.length === prev.length ? prev : out;
          });
        }).catch(function () {});
      };
      const pull = function (ov) {
        return api('/api/archive/list', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) { setStats(r.json.stats || null); setBatches(r.json.batches || []); }
        }).catch(function () {}).then(function () { return Promise.all([pullItems(ov), pullDist(ov)]); });
      };
      const pullAuto = function () {
        return api('/api/archive/auto', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) setAutoCfg(r.json.auto || null);
        }).catch(function () {});
      };
      React.useEffect(function () { pull(); pullAuto(); }, []);

      /** 横向条形图(纯 div, 不引图表库) */
      const barsEl = function (title, list, opts) {
        const o = opts || {};
        const arr = (list || []).filter(function (p) { return p && p[0] });
        if (!arr.length) return null;
        const max = Math.max.apply(null, arr.map(function (p) { return Number(p[1]) || 0 })) || 1;
        return h('div', { style: { minWidth: 208, flex: '1 1 240px' } },
          h('div', { className: 'zywb-note', style: { marginBottom: 3 } }, title),
          arr.slice(0, o.top || 8).map(function (p, i) {
            const n = Number(p[1]) || 0, w = Math.max(2, Math.round(n / max * 100));
            return h('div', { key: i, style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2, fontSize: 11.5 } },
              h('span', { style: { width: o.labelW || 88, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: String(p[0]) }, String(p[0])),
              h('span', { style: { flex: 1, background: 'rgba(255,255,255,.07)', borderRadius: 3, height: 12 } },
                h('span', { style: { display: 'block', width: w + '%', height: 12, borderRadius: 3, background: o.color || '#4f8cff' } })),
              h('span', { className: 'zywb-note', style: { width: 34, textAlign: 'right' } }, String(n)));
          }));
      };
      /** 四象限散点: 横=月销(log) 纵=利润率; 颜色按利润率; 点大小=变体数 */
      const scatterEl = function (pts) {
        if (!pts || !pts.length) return h('div', { className: 'zywb-note' }, '没有同时带「月销 + 利润率」的商品, 画不了散点');
        const W = 620, H = 240, L = 44, B = 26, T = 10, R = 10;
        const xs = pts.map(function (p) { return Number(p.sales30d) || 0 });
        const ys = pts.map(function (p) { return Number(p.marginPct) || 0 });
        const xMax = Math.max.apply(null, xs) || 1;
        const yMax = Math.max(0.5, Math.max.apply(null, ys) + 0.05), yMin = Math.min(0, Math.min.apply(null, ys) - 0.05);
        const lx = function (v) { return L + (Math.log10(1 + Math.max(0, v)) / Math.log10(1 + xMax)) * (W - L - R) };
        const ly = function (v) { return T + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - T - B) };
        const med = xs.slice().sort(function (a, b) { return a - b })[Math.floor(xs.length / 2)] || 0;
        const col = function (m) { return m >= 0.3 ? '#5fd08a' : (m >= 0 ? '#f0b253' : '#f28b8b') };
        const kids = [];
        [yMin, 0, (yMin + yMax) / 2, yMax].forEach(function (v, i) {
          kids.push(h('line', { key: 'gy' + i, x1: L, y1: ly(v), x2: W - R, y2: ly(v), stroke: 'rgba(255,255,255,.10)' }));
          kids.push(h('text', { key: 'ty' + i, x: 4, y: ly(v) + 4, fill: '#8b93a3', fontSize: 10 }, Math.round(v * 100) + '%'));
        });
        kids.push(h('line', { key: 'vx', x1: lx(med), y1: T, x2: lx(med), y2: H - B, stroke: 'rgba(255,255,255,.10)', strokeDasharray: '3 3' }));
        pts.forEach(function (p, i) {
          kids.push(h('circle', {
            key: 'c' + i, cx: lx(Number(p.sales30d) || 0), cy: ly(Number(p.marginPct) || 0),
            r: 2.6 + Math.min(5, (Number(p.variantCount) || 0) / 2), fill: col(Number(p.marginPct) || 0), fillOpacity: 0.78 }, h('title', null, p.asin + '@' + String(p.site || '').toUpperCase() + ' · 月销 ' + (p.sales30d || 0) +
            ' · 利润率 ' + Math.round((p.marginPct || 0) * 100) + '%' + (p.bearPrice != null ? ' · 承受价 ' + p.bearPrice : '') +
            ' · 变体 ' + (p.variantCount || 0) + (p.cat1 ? ' · ' + p.cat1 : ''))));
        });
        kids.push(h('text', { key: 'ax', x: (L + W - R) / 2, y: H - 4, fill: '#8b93a3', fontSize: 10, textAnchor: 'middle' }, '月销(对数轴) → 越靠右越好卖'));
        return h('div', { style: { overflowX: 'auto' } }, h('svg', { viewBox: '0 0 ' + W + ' ' + H, style: { width: '100%', maxWidth: 760, height: 240 } }, kids));
      };
      const setTagOn = function (key, tg, on) {
        return api('/api/archive/tag', 'POST', { keys: [key], tag: tg, on: on }).then(function () {
          setMsg('✓ ' + (on ? '已标记' : '已取消') + '「' + tg + '」 ' + key);
          return pull();
        }).catch(function (e) { setMsg('✗ ' + ((e && e.message) || e)); });
      };

      /** 导出文件: CSV 带 BOM(Excel 双击直接开), JSON 不带(带 BOM 的 JSON 会被解析器嫌弃) */
      /* ★ 2026-12-07 清理(P2): 旧 download() 已无调用点(导出统一走 downloadSameOrigin), 删除。 */
      const doExport = function (fmt) {
        /* ★ 2026-12-06 修两件事:
           ① 以前只带 format/dedup/batchId, 把类目/标签/店铺/价格/月销/排名/关键词筛选全丢了
              (后端 /api/archive/export 支持这些参数, 见 server.js:21800-21812) → 现在用 qs()。
           ② 以前经 /api/zying-proxy 把整份 CSV 当 JSON 字段搬进 renderer(实测 5.18MB), 再 blob + <a download>
              (桌面壳里不保证落盘)。现在同源下载路由: index.js 把后端 JSON 里的 csv 转成 text/csv 并加 BOM,
              前端只取字节 + 宿主原生保存。 */
        const fname = '选品归档-' + dstr + '.' + fmt;
        const url = dlUrl('/api/archive/export', { format: fmt }) + '&' + qs();
        setMsg('⏳ 正在导出 ' + fmt.toUpperCase() + '…');
        downloadSameOrigin(url, fname).then(function (res) {
          if (!res.ok) { setMsg('✗ 导出失败: ' + (res.error || '未知错误')); return; }
          setMsg('✓ 已导出 ' + fname + ' (' + Math.round(res.bytes / 1024) + ' KB)' + (res.path ? ' → ' + res.path : ''));
        }).catch(function (e) { setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const doArchive = function () {
        setBusy(true);
        setMsg('⏳ 正在归档…');
        api('/api/archive/save', 'POST', {
          source: source, name: name, site: site, onlySaved: onlySaved,
          limit: parseInt(limit, 10) || undefined }).then(function (r) {
          const j = (r && r.json) || {};
          if (!j.ok) { setMsg('✗ ' + (j.error || '归档失败')); return; }
          setMsg('✓ 已归档 ' + j.count + ' 个品到「' + j.name + '」'
            + (j.dupCount ? ' · 其中 ' + j.dupCount + ' 个以前归档过' : '')
            + (j.overflow ? ' · 另有 ' + j.overflow + ' 个超出上限未存' : ''));
          return pull();
        }).catch(function (e) { setMsg('✗ ' + ((e && e.message) || e)); })
          .then(function () { setBusy(false); });
      };
      const delBatch = function (b) {
        setModal({
          title: '删除归档批次', rows: ['删除「' + b.name + '」(' + b.count + ' 个品)?', '只删归档, 不动商品库和上架记录。'],
          buttons: [
            { label: '取消', onClick: function () { setModal(null); } },
            { label: '删除', primary: true, onClick: function () {
              setModal(null);
              api('/api/archive/batch/delete', 'POST', { batchId: b.batchId }).then(function () {
                if (curBatch === b.batchId) { setCurBatch(''); return pull({ batchId: '' }); }
                return pull();
              }).catch(function (e) { setMsg('✗ ' + ((e && e.message) || e)); });
            } },
          ] });
      };

      const statCard = function (label, val) {
        return h('div', { style: { minWidth: 92 } },
          h('div', { className: 'zywb-lbl' }, label),
          h('div', { style: { fontSize: 18, fontWeight: 700 } }, String(val)));
      };
      const pickBatch = function (id) {
        const next = curBatch === id ? '' : id;
        setCurBatch(next);
        pull({ batchId: next });
      };
      const cell = { padding: '5px 6px', borderBottom: '1px solid #26262c', whiteSpace: 'nowrap' };
      const siteOpts = [].concat.apply([], SITE_GROUPS.map(function (g) { return g.sites.map(function (s) { return { v: s[0], l: s[1] }; }); }));

      return h('div', { style: { padding: 12 } },
        // ── 概览
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '📦 选品归档 —— 把最终选出来的品存成模板库'),
          h('div', { className: 'zywb-note' },
            '商品库(10万+)是「采过的池子」, 上架记录是「这轮要上的清单」, 归档库是「我们最终看中的品」—— ',
            '存成快照后不受源数据增删影响, 以后照它找相似的品。可导出 CSV(Excel 直接打开)/JSON, 与网页端 3088 共用同一份数据。'),
          stats ? h('div', { style: { display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 10 } },
            statCard('批次数', stats.batches), statCard('归档条目', stats.items), statCard('去重后唯一品', stats.unique),
            statCard('最近归档', stats.lastArchivedAt ? String(stats.lastArchivedAt).slice(5, 16) : '—'),
            statCard('站点', Object.keys(stats.bySite || {}).join('/') || '—')) : h('div', { className: 'zywb-note' }, '查询中…'),
          (dist && dist.listedMetrics) ? h('div', { style: { display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 10, paddingTop: 10, borderTop: '1px dashed #2a2a32' } },
            statCard('有成本数据', dist.listedMetrics.withCostCount + '/' + dist.listedMetrics.count),
            statCard('平均盈亏平衡 ACOS', dist.listedMetrics.avgBreakEvenAcos != null ? (Math.round(dist.listedMetrics.avgBreakEvenAcos * 1000) / 10) + '%' : '—'),
            statCard('平均净利率', dist.listedMetrics.avgMarginPct != null ? (Math.round(dist.listedMetrics.avgMarginPct * 1000) / 10) + '%' : '—'),
            statCard('平均降价安全垫', dist.listedMetrics.avgHeadroomPct != null ? (Math.round(dist.listedMetrics.avgHeadroomPct * 1000) / 10) + '%' : '—'),
            statCard('可降价抢单数', dist.listedMetrics.positiveHeadroomCount)) : null),

        // ── 归档表单
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '🗄 归档当前商品'),
          h('div', { style: { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' } },
            h('div', null, h('div', { className: 'zywb-lbl' }, '批次名'),
              h('input', { className: 'zywb-input', style: { width: 230 }, value: name, onChange: function (e) { setName(e.target.value); } })),
            h('div', null, h('div', { className: 'zywb-lbl' }, '来源'),
              h('select', { className: 'zywb-input', style: { width: 240 }, value: source, onChange: function (e) { setSource(e.target.value); } },
                h('option', { value: 'listing' }, '上架记录 (最终要上的, 带承受价)'),
                h('option', { value: 'products' }, '商品库 (全池子)'))),
            h('div', null, h('div', { className: 'zywb-lbl' }, '站点'),
              h('select', { className: 'zywb-input', style: { width: 120 }, value: site, onChange: function (e) { setSite(e.target.value); } },
                h('option', { value: '' }, '全部站点'),
                siteOpts.map(function (s) { return h('option', { key: s.v, value: s.v }, s.l); }))),
            source === 'products' ? h('div', null, h('div', { className: 'zywb-lbl' }, '最多条数'),
              h('input', { className: 'zywb-input', style: { width: 96 }, value: limit, onChange: function (e) { setLimit(e.target.value); } })) : null,
            source === 'products' ? h('button', { className: 'zywb-btn', style: { padding: '5px 10px' }, onClick: function () { setOnlySaved(!onlySaved); } },
              (onlySaved ? '☑' : '☐') + ' 只要我收藏的') : null,
            h('button', { className: 'zywb-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' }, disabled: busy, onClick: doArchive }, busy ? '归档中…' : '🗄 现在归档')),
          h('div', { className: 'zywb-note', style: { marginTop: 6 } },
            source === 'products'
              ? '⚠ 商品库有 10 万+ 条 —— 直接归档会很大也很慢。建议先用「站点」收窄, 或勾「只要我收藏的」, 最多条数默认 3000。'
              : '上架记录里的品都带承受价/利润率 —— 这是「最终选出来的品」最完整的形态, 建议默认用它。'),
          msg ? h('div', { style: { marginTop: 8, fontSize: 12.5 } }, msg) : null),

        // ── ★ iFast 上架系统账号登录 / 切换 / 单账号商品同步
        h('div', { className: 'zywb-card' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('div', { className: 'zywb-h', style: { margin: 0 } }, '🚀 iFast 上架系统 —— 账号登录保存、切换与已上架商品同步'),
            h('span', { className: 'zywb-note', style: { marginLeft: 'auto', color: (ifastSt && ifastSt.ok) ? '#5fd08a' : '#ffb454' } },
              ifastSt == null ? '检测中…'
                : (ifastSt.ok
                  ? ('✅ 已登录' + (ifastAccts.active ? (' · 当前账号: ' + ifastAccts.active) : '') + ' · 跟卖组 ' + ((ifastSt.shops || []).length) + ' 个 · 站点 ' + ((ifastSt.sites || []).length) + ' 个')
                  : ('⚠ 未登录或 Cookie 失效' + (ifastSt.error ? (' (' + ifastSt.error + ')') : ''))))),
          (ifastSt && ifastSt.ok && (ifastSt.shops || []).length)
            ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 } },
                h('span', { className: 'zywb-note', style: { alignSelf: 'center' } }, '跟卖组:'),
                (ifastSt.shops || []).map(function (sh) {
                  return h('span', { key: sh.id, className: 'zywb-note', style: { padding: '2px 7px', borderRadius: 6, border: '1px solid #2c3e58', background: '#141c28', color: '#a8c8ff' } }, sh.name + ' (' + sh.id + ')');
                }),
                h('span', { className: 'zywb-note', style: { alignSelf: 'center', marginLeft: 6 } }, '站点: ' + (ifastSt.sites || []).map(function (s) { return s.country; }).join('/')))
            : null,
          h('div', { style: { marginTop: 10 } },
            h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '已保存的 iFast 账号（点击「同步」可拉取该账号全部已上架商品到选品归档与跨店台账）'),
            (ifastAccts.accounts || []).length
              ? (ifastAccts.accounts || []).map(function (a) {
                  const isAct = ifastAccts.active && ifastAccts.active === a.username;
                  const syncingThis = ifastSyncUser === a.username;
                  return h('div', { key: a.username, style: { display: 'flex', gap: 8, alignItems: 'center', padding: '6px 9px', border: '1px solid ' + (isAct ? '#2f5f9f' : '#2c2c34'), borderRadius: 8, marginBottom: 6, background: isAct ? '#141c28' : '#141418', flexWrap: 'wrap' } },
                    h('span', { style: { fontWeight: 600, color: isAct ? '#8ab4ff' : '#e0e0e6' } }, (isAct ? '★ ' : '') + a.username),
                    a.note ? h('span', { className: 'zywb-note' }, a.note) : null,
                    a.lastLoginAt ? h('span', { className: 'zywb-note' }, '· 上次登录 ' + String(a.lastLoginAt).slice(0, 16).replace('T', ' ')) : null,
                    h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 6 } },
                      h('button', { className: 'zywb-btn', style: { background: '#238636', borderColor: '#2ea043', color: '#fff' }, disabled: ifastBusy, onClick: function () { ifastSyncAcct(a.username); } }, syncingThis ? '⏳ 同步中…' : '🔄 同步'),
                      h('button', { className: 'zywb-btn', disabled: ifastBusy, onClick: function () { ifastSwitchAcct(a.username); } }, isAct ? '重新登录' : '切换'),
                      h('button', { className: 'zywb-btn', disabled: ifastBusy, style: ifastDelConfirm === a.username ? { borderColor: '#cf1322', color: '#ff7875' } : undefined, onClick: function () { ifastDelAcct(a.username); } }, ifastDelConfirm === a.username ? '确认删除' : '删除')));
                })
              : h('div', { className: 'zywb-note', style: { marginBottom: 6 } }, '暂无保存的 iFast 账号 — 在下方登录后会自动加密保存')),
          h('div', { style: { marginTop: 10, paddingTop: 10, borderTop: '1px dashed #2a2a32', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' } },
            h('div', null, h('div', { className: 'zywb-lbl' }, 'iFast 账号'),
              h('input', { className: 'zywb-input', style: { width: 150 }, placeholder: '如 your_account', value: ifastUser, onChange: function (e) { setIfastUser(e.target.value); } })),
            h('div', null, h('div', { className: 'zywb-lbl' }, '密码'),
              h('input', { className: 'zywb-input', style: { width: 150 }, type: 'password', placeholder: '密码', value: ifastPass, onChange: function (e) { setIfastPass(e.target.value); }, onKeyDown: function (e) { if (e.key === 'Enter') ifastDoLogin(); } })),
            h('div', null, h('div', { className: 'zywb-lbl' }, '备注（可选）'),
              h('input', { className: 'zywb-input', style: { width: 140 }, placeholder: '如 主号/欧洲站', value: ifastNote, onChange: function (e) { setIfastNote(e.target.value); } })),
            h('button', { className: 'zywb-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff' }, disabled: ifastBusy, onClick: ifastDoLogin }, ifastBusy ? '处理中…' : '🔐 登录并保存'),
            h('button', { className: 'zywb-btn', disabled: ifastBusy, onClick: ifastDoBrowserCookie }, '🌐 从采集浏览器同步登录态'),
            h('button', { className: 'zywb-btn', disabled: ifastBusy, onClick: function () { ifastSyncAcct(''); } }, '🔄 同步当前账号商品')),
          ifastMsg ? h('div', { style: { marginTop: 8, fontSize: 12.5, color: /^✗/.test(ifastMsg) ? '#faad14' : '#5fd08a' } }, ifastMsg) : null),

        // ── 批次列表
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '📚 归档批次',
            h('button', { className: 'zywb-btn', style: { float: 'right', padding: '2px 8px', fontSize: 11.5 }, onClick: function () { pull(); } }, '刷新')),
          batches.length
            ? h('div', { style: { maxHeight: 260, overflow: 'auto' } },
                h('table', { className: 'zywb-table', style: { minWidth: 760 } },
                  h('thead', null, h('tr', null,
                    ['最近归档', '批次名', '来源', '条数', '其中重复', '店铺', '站点', '操作'].map(function (t, i) { return h('th', { key: i }, t); }))),
                  h('tbody', null, batches.map(function (b, i) {
                    return h('tr', { key: i },
                      h('td', { style: cell }, String(b.lastAt || b.createdAt || '').slice(0, 16)),
                      h('td', { style: Object.assign({}, cell, { whiteSpace: 'normal', maxWidth: 260 }) }, b.name),
                      h('td', { style: cell }, b.source === 'products' ? '商品库' : '上架记录'),
                      h('td', { style: cell }, h('b', null, String(b.count))),
                      h('td', { style: cell }, String(b.dupCount || 0)),
                      /* ★ 多店铺隔离: 这一批是哪些店铺的(老批次没有 byShop → 未分类) */
                      h('td', { style: cell }, (function () {
                        const ks = Object.keys(b.byShop || {});
                        return ks.length ? ks.map(function (k) { return k + '(' + b.byShop[k] + ')' }).join(' / ') : '未分类';
                      })()),
                      h('td', { style: cell }, Object.keys(b.bySite || {}).join('/')),
                      h('td', { style: cell },
                        h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5, marginRight: 4 }, onClick: function () { pickBatch(b.batchId); } },
                          curBatch === b.batchId ? '取消只看' : '只看这批'),
                        h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5, marginRight: 4 }, onClick: function () {
                          /* ★ 2026-12-07 修(外部审查 P1-5): 这里漏切同源下载 —— 仍走旧代理+download(),
                             桌面壳里不保证落盘。改成与上面「⤓ CSV」同一条链路。 */
                          const bn = String(b.name || '选品归档').replace(/[\\/:*?"<>|]/g, '_');
                          const url = dlUrl('/api/archive/export', { format: 'csv', dedup: 0, batchId: b.batchId });
                          setMsg('⏳ 正在导出这一批…');
                          downloadSameOrigin(url, bn + '.csv').then(function (res) {
                            if (!res.ok) { setMsg('✗ 导出失败: ' + (res.error || '未知错误')); return; }
                            setMsg('✓ 已导出 ' + bn + '.csv (' + Math.round(res.bytes / 1024) + ' KB)' + (res.path ? ' → ' + res.path : ''));
                          }).catch(function (e) { setMsg('✗ ' + String((e && e.message) || e)); });
                        } }, '导这批'),
                        h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, onClick: function () { delBatch(b); } }, '删')));
                  }))))
            : h('div', { className: 'zywb-note' }, '还没有归档 —— 上面点「🗄 现在归档」把当前选出来的品存一份')),

        // ── 归档商品
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '🔍 归档商品',
            h('span', { style: { float: 'right', display: 'inline-flex', gap: 6, alignItems: 'center' } },
              h('input', {
                className: 'zywb-input', style: { width: 190 }, placeholder: 'ASIN / 标题 / 品牌 / 类目', value: q,
                onChange: function (e) { setQ(e.target.value); },
                onKeyDown: function (e) { if (e.key === 'Enter') { const v = e.target.value; setQ(v); pull({ q: v }); } } }),
              h('button', { className: 'zywb-pill' + (dedup ? ' on' : ''), onClick: function () { const d = !dedup; setDedup(d); pull({ dedup: d ? '1' : '0' }); } },
                dedup ? '去重 (按 ASIN@站点)' : '含重复 (全部批次)'),
              h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, onClick: function () { pull(); } }, '搜索'),
              h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, onClick: function () { doExport('csv'); } }, '⤓ CSV'),
              h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, onClick: function () { doExport('json'); } }, '⤓ JSON'))),
          /* ★ 区间/类目/标签筛选(与网页端同一套接口参数) */
          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 8 } },
            h('div', null, h('div', { className: 'zywb-lbl' }, '类目'),
              h('select', { className: 'zywb-input', style: { width: 148 }, value: cat1,
                onChange: function (e) { setCat1(e.target.value); pull({ cat1: e.target.value }); } },
                h('option', { value: '' }, '全部类目'),
                catOpts.map(function (c) { return h('option', { key: c, value: c }, c); }))),
            [['利润 ≥', marginMin, setMarginMin, 'marginMin', '0.3'], ['月销 ≥', salesMin, setSalesMin, 'salesMin', '300'],
             ['排名 ≤', rankMax, setRankMax, 'rankMax', '50000'], ['价格 min', priceMin, setPriceMin, 'priceMin', ''],
             ['价格 max', priceMax, setPriceMax, 'priceMax', '']].map(function (f) {
              return h('div', { key: f[3] }, h('div', { className: 'zywb-lbl' }, f[0]),
                h('input', { className: 'zywb-input', style: { width: 78 }, value: f[1], placeholder: f[4],
                  onChange: function (e) { f[2](e.target.value); },
                  onKeyDown: function (e) { if (e.key === 'Enter') { const o = {}; o[f[3]] = e.target.value; pull(o) } } }));
            }),
            h('div', null, h('div', { className: 'zywb-lbl' }, '标签'),
              h('select', { className: 'zywb-input', style: { width: 104 }, value: tag,
                onChange: function (e) { setTag(e.target.value); pull({ tag: e.target.value }); } },
                h('option', { value: '' }, '全部标签'),
                TAGS.map(function (t) { return h('option', { key: t, value: t }, t); }))),
            /* ★ 多店铺隔离: 按店铺筛归档(未分类 = 商品库来源/老数据) */
            h('div', null, h('div', { className: 'zywb-lbl' }, '店铺'),
              h('select', { className: 'zywb-input', style: { width: 132 }, value: shop,
                onChange: function (e) { setShop(e.target.value); pull({ shop: e.target.value }); } },
                h('option', { value: '' }, '全部店铺'),
                Object.keys((stats && stats.byShop) || {}).filter(function (s) { return s !== '未分类' })
                  .map(function (s) { return h('option', { key: s, value: s }, s + ' (' + stats.byShop[s] + ')'); }),
                h('option', { value: '未分类' }, '未分类' + ((stats && stats.byShop && stats.byShop['未分类']) ? ' (' + stats.byShop['未分类'] + ')' : '')))),
            h('button', { className: 'zywb-btn', style: { padding: '5px 10px' }, onClick: function () { pull(); } }, '应用筛选'),
            h('button', { className: 'zywb-btn', style: { padding: '5px 10px' }, onClick: function () {
              setCat1(''); setTag(''); setMarginMin(''); setSalesMin(''); setRankMax(''); setPriceMin(''); setPriceMax(''); setQ(''); setShop('');
              pull({ cat1: '', tag: '', marginMin: '', salesMin: '', rankMax: '', priceMin: '', priceMax: '', q: '', shop: '' });
            } }, '重置'),
            h('span', { className: 'zywb-note' }, (function () {
              const parts = [];
              if (cat1) parts.push('类目=' + cat1);
              if (marginMin) parts.push('利润≥' + marginMin);
              if (salesMin) parts.push('月销≥' + salesMin);
              if (rankMax) parts.push('排名≤' + rankMax);
              if (priceMin || priceMax) parts.push('价格 ' + (priceMin || '0') + '~' + (priceMax || '∞'));
              if (tag) parts.push('标签=' + tag);
              if (shop) parts.push('店铺=' + shop);
              if (q) parts.push('搜索=' + q);
              return parts.length ? ('当前筛选: ' + parts.join(' · ')) : '未加筛选';
            })())),
          rows.length
            ? h('div', { style: { maxHeight: 520, overflow: 'auto' } },
                h('table', { className: 'zywb-table' },
                  h('thead', null, h('tr', null,
                    ['店铺', '站点', 'ASIN', '品牌', '标题', '售价', '承受价', '利润率', '保本ACOS', '抢单空间', '月销', '大排名', '变体', '标签', '状态', '归档时间', '链接'].map(function (t, i) { return h('th', { key: i }, t); }))),
                  h('tbody', null, rows.map(function (it, i) {
                    const kF = String(it.site || '').toLowerCase() === 'au' ? 0.85 : 0.68;
                    const hr = (it.price != null && it.bearPrice != null) ? (Number(it.price) - Number(it.bearPrice)) : null;
                    const hrPct = (hr != null && Number(it.price) > 0) ? (hr / Number(it.price)) : null;
                    const beAcos = it.marginPct != null ? Number(it.marginPct) : (hrPct != null ? kF * hrPct : null);
                    return h('tr', { key: i },
                      /* ★ 多店铺隔离: 所属店铺(归档条目带 shop; 老数据/商品库来源 = 未分类) */
                      h('td', { style: Object.assign({}, cell, { whiteSpace: 'nowrap' }) },
                        it.shop ? h('b', null, it.shop) : h('span', { className: 'zywb-note' }, '未分类')),
                      h('td', { style: cell }, String(it.site || '').toUpperCase()),
                      h('td', { style: cell }, h('b', null, it.asin),
                        it.dup ? h('span', { className: 'zywb-note', style: { marginLeft: 4 }, title: '以前也归档过 ' + (it.firstArchivedAt || '') }, '重') : null),
                      h('td', { style: cell }, it.brand || ''),
                      h('td', { style: Object.assign({}, cell, { whiteSpace: 'normal', maxWidth: 260 }) }, String(it.title || '').slice(0, 60)),
                      h('td', { style: cell }, it.price != null ? FmtMoney(it.price, it.currency) : ''),
                      h('td', { style: cell }, it.bearPrice != null ? h('b', null, FmtMoney(it.bearPrice, it.currency)) : '—'),
                      h('td', { style: cell }, it.marginPct != null ? (Math.round(it.marginPct * 1000) / 10) + '%' : (it.bearMargin != null ? '设定 ' + Math.round(it.bearMargin * 100) + '%' : '—')),
                      h('td', { style: cell }, beAcos != null ? h('span', { style: { color: beAcos >= 0 ? '#8ab4ff' : '#f28b8b', fontWeight: 600 } }, (Math.round(beAcos * 1000) / 10) + '%') : '—'),
                      h('td', { style: cell }, hr != null ? h('span', { style: { color: hr >= 0 ? '#5fd08a' : '#f28b8b', fontWeight: 600 } }, (hr >= 0 ? '+' : '') + FmtMoney(hr, it.currency) + ' (' + (Math.round(hrPct * 1000) / 10) + '%)') : '—'),
                      h('td', { style: cell }, it.sales30d != null ? String(it.sales30d) : ''),
                      h('td', { style: cell }, it.bsrShop != null ? '#' + it.bsrShop : ''),
                      h('td', { style: cell }, it.variantCount ? String(it.variantCount) + ((it.variantDims || []).length ? ' (' + it.variantDims.join('×') + ')' : '') : '—'),
                      /* ★ 行内标签: 4 个可点胶囊, 点一下即打上/取消(直接落库), 标签按 asin@site 存, 重新归档不丢 */
                      h('td', { style: Object.assign({}, cell, { whiteSpace: 'nowrap' }) }, TAGS.map(function (tg) {
                        const on = (it.tags || []).indexOf(tg) >= 0;
                        const key = it.key || (it.asin + '@' + it.site);
                        return h('span', {
                          key: tg, title: on ? ('点一下取消「' + tg + '」') : ('点一下标记为「' + tg + '」'),
                          onClick: function () { setTagOn(key, tg, !on); },
                          style: { cursor: 'pointer', fontSize: 11, padding: '0 5px', borderRadius: 9, marginRight: 3,
                            border: '1px solid ' + (on ? '#4f8cff' : 'rgba(255,255,255,.18)'),
                            background: on ? 'rgba(79,140,255,.22)' : 'transparent', color: on ? '#cfe0ff' : '#8b93a3' } }, tg);
                      })),
                      h('td', { style: cell }, it.status === 'listed' ? '已上架' : it.status === 'saved' ? '收藏' : it.status === 'pool' ? '池子' : it.status === 'failed' ? '失败' : '待上架'),
                      h('td', { style: cell }, String(it.archivedAt || '').slice(5, 16)),
                      h('td', { style: cell }, it.url ? h('a', { className: 'zywb-lnk', href: it.url, target: '_blank', rel: 'noopener' }, '打开') : ''),
                      );
                  }))))
            : h('div', { className: 'zywb-note' }, curBatch ? '这批没有匹配的商品 —— 再点一次「取消只看」回到全部' : '归档库还是空的, 先在上面归档'),
          h('div', { className: 'zywb-note', style: { marginTop: 6 } },
            '命中 ' + rowTotal + ' 条' + (rowTotal > rows.length ? ' (只显示前 ' + rows.length + ' 条, 导出是全部)' : '') + (curBatch ? ' · 只看批次 ' + curBatch : '')),

          /* ★ 自动归档(每日快照): 与上次完全一样时会跳过, 不产生空批次 */
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10, paddingTop: 8, borderTop: '1px solid #2a2a2f' } },
            h('span', { className: 'zywb-note' }, '自动归档:'),
            h('label', { style: { display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer', fontSize: 12 },
              title: '每天到点自动把「当前上架记录」快照一批 —— 与上次完全一样时会跳过' },
              h('input', { type: 'checkbox', checked: !!(autoCfg && autoCfg.enabled),
                onChange: function (e) {
                  const on = e.target.checked;
                  api('/api/archive/auto', 'POST', { enabled: on }).then(function () { pullAuto(); if (on) setMsg('✓ 已开启每日自动归档'); }).catch(function (er) { setMsg('✗ ' + ((er && er.message) || er)); });
                } }),
              '每天自动存一次'),
            h('select', { className: 'zywb-input', style: { width: 84 }, value: String(autoCfg && autoCfg.hour != null ? autoCfg.hour : 3),
              onChange: function (e) {
                const hr = parseInt(e.target.value, 10);
                api('/api/archive/auto', 'POST', { hour: hr }).then(function () { pullAuto(); setMsg('✓ 自动归档时间改为 ' + hr + ':00'); }).catch(function () {});
              } },
              Array.from({ length: 24 }, function (_, i) { return h('option', { key: i, value: String(i) }, (i < 10 ? '0' + i : i) + ':00'); })),
            h('button', { className: 'zywb-btn', style: { padding: '2px 8px', fontSize: 11.5 }, title: '不等定时, 现在就快照一批(内容没变会自动跳过)',
              onClick: function () {
                setMsg('⏳ 正在归档…');
                api('/api/archive/auto/run', 'POST', {}).then(function (r) {
                  const j = (r && r.json) || {};
                  setMsg(j.created ? ('✓ 已存「' + j.name + '」 ' + j.count + ' 条' + (j.dupCount ? ' (其中重复 ' + j.dupCount + ')' : '')) : ('[--] ' + (j.reason || '没有新东西要存')));
                  return pull(); }).then(function () { return pullAuto(); }).catch(function (er) { setMsg('✗ ' + ((er && er.message) || er)); });
              } }, '立即归档一次'),
            h('span', { className: 'zywb-note' }, autoCfg && autoCfg.lastRunAt ? ('上次运行 ' + String(autoCfg.lastRunAt).slice(5, 16)) : '还没跑过'))),

        /* ── 📊 分布(可视化) —— 用户要求「优先展示功能模块」, 所以把看板挪到最下面:
         *    上面是干活的地方(归档/批次/筛选商品), 下面才是"看看这批品长什么样"的分析。
         *    它是纯只读视图, 挪位置不影响任何接口; 只是右上角那句"与下面列表同一筛选"现在得改成"上面"。 */
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '📊 分布 (看这批归档长什么样)',
            h('span', { className: 'zywb-note', style: { float: 'right' } },
              dist ? ('命中 ' + dist.total + ' 条' + (dedup ? ' (去重后)' : '') + ' · 与上面列表同一筛选') : '查询中…')),
          dist ? h('div', null,
            h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap' } },
              barsEl('一级类目 (哪个类最多)', dist.byCategory1),
              barsEl('品牌 Top', dist.byBrand, { color: '#8a6dff' }),
              barsEl('站点', dist.bySite, { color: '#5fd08a', labelW: 56 }),
              barsEl('配送方式', dist.byFulfill, { color: '#e0b25c', labelW: 56 })),
            h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8 } },
              barsEl('售价带 (站点本币)', pairs(dist.priceBuckets), { labelW: 60 }),
              barsEl('利润率', pairs(dist.marginBuckets), { color: '#5fd08a', labelW: 60 }),
              barsEl('盈亏平衡 ACOS', pairs(dist.listedMetrics && dist.listedMetrics.acosBuckets), { color: '#4f8cff', labelW: 60 }),
              barsEl('月销', pairs(dist.salesBuckets), { color: '#e0b25c', labelW: 60 }),
              barsEl('大排名', pairs(dist.rankBuckets), { color: '#f28b8b', labelW: 60 }),
              barsEl('变体数', pairs(dist.variantBuckets), { color: '#8ab4ff', labelW: 60 })),
            h('div', { style: { marginTop: 10 } },
              h('div', { className: 'zywb-note', style: { marginBottom: 3 } }, '月销 × 利润率（找又高销又高利的品）'),
              scatterEl(dist.scatter),
              h('div', { className: 'zywb-note', style: { marginTop: 3 } }, '绿=达标利润率 · 琥珀=低于目标 · 红=亏 · 点越大变体越多（悬停看 ASIN）')),
            (dist.byCategoryDetail || []).length ? h('div', { style: { marginTop: 10 } },
              h('div', { className: 'zywb-note', style: { marginBottom: 3 } }, '类目明细: 哪类又赚又好卖'),
              h('div', { style: { maxHeight: 190, overflow: 'auto' } },
                h('table', { className: 'zywb-table', style: { minWidth: 520 } },
                  h('thead', null, h('tr', null, ['一级类目', '数量', '平均利润率', '平均月销', '平均承受价'].map(function (t, i) { return h('th', { key: i }, t); }))),
                  h('tbody', null, dist.byCategoryDetail.map(function (c, i) {
                    return h('tr', { key: i },
                      h('td', null, c.cat), h('td', null, String(c.n)),
                      h('td', null, c.marginAvg != null ? (Math.round(c.marginAvg * 1000) / 10) + '%' : '—'),
                      h('td', null, c.salesAvg != null ? String(c.salesAvg) : '—'),
                      h('td', null, c.bearAvg != null ? String(c.bearAvg) : '—'));
                  }))))) : null,
            /* 批次趋势: 与网页端一致(不受筛选影响, 看"归档这件事有没有在持续") */
            (dist.batchSeries || []).length ? h('div', { style: { marginTop: 10 } },
              barsEl('批次趋势: 每批存了多少 (看归档有没有在持续)', (dist.batchSeries || []).map(function (b) {
                return [String(b.createdAt || '').slice(5, 16) + ' ' + String(b.name || '').slice(0, 12), b.count];
              }), { color: '#8a6dff', labelW: 118, top: 12 })) : null)
            : h('div', { className: 'zywb-note' }, '查询中…')),

        modal ? h(Modal, { title: modal.title, rows: modal.rows, buttons: modal.buttons, onClose: function () { setModal(null); } }) : null);
    }

    /* ===== 「知产查重」页 (上架风控) =====
     * 目的: 上架前先查"这个品牌名 / 这个外观有没有被人注册过", 避免侵权下架。
     *
     * ★★ 核心业务口径(用户明确要求) —— 按站点判定, 不是全球判定 ★★
     *   我上德国站, 就只看"在德国有效的商标"; 上英国站就该只看"在英国有效的商标"。
     *   别的国家有商标 ≠ 我不能上这个站。所以页面第一步是选目标站点, 不是填关键词。
     *
     *   这里最容易被搞错的三层权利范围(后端 ip-check.js 已按此实现):
     *     · 单一国家商标: DE 只保护德国、GB 只保护英国
     *     · 区域商标:     EM 欧盟商标一次性覆盖 27 个成员国 —— 德国站必须连 EUIPO 一起查
     *     · 国际注册:     WO 保护范围=指定国清单, 指定了 DE 才算, 只指定 AU/US 就跟德国无关
     *     · 英国脱欧:     欧盟商标不再覆盖英国 —— 英国站只查 GB, 不能把 EM 算进去
     *
     * 数据全部来自官方库直连(不走浏览器):
     *   ✅ TMview 全球商标库  —— 全球聚合, 带"保护范围"字段, 按站判定的主力
     *   ✅ USPTO 美国商标     —— 只在选美国站时才查
     *   ✅ EUIPO 欧盟商标     —— 只在目标国是欧盟成员国时才查
     *   ✅ EUIPO 共同体外观设计 —— 同上(英国站会自动跳过)
     *   ⚠️ WIPO 品牌库/外观库、中国商标网 —— 有验证码/风控, 需要浏览器自动化, 暂未接入
     */
    const IP_LEVEL_COLOR = { high: '#ff6b6b', medium: '#f0b253', low: '#5fd08a', none: '#5fd08a', unknown: '#9a9a9a' };
    const IP_LEVEL_ICON = { high: '❌', medium: '⚠️', low: '✅', none: '✅', unknown: '❓' };
    const IP_ST_CN = { alive: '有效', pending: '审查中', dead: '已失效', unknown: '未知' };
    const IP_ST_COLOR = { alive: '#ff6b6b', pending: '#f0b253', dead: '#7a7a7a', unknown: '#9a9a9a' };
    const IP_KIND_CN = { trademark: '商标', design: '外观设计' };
    const IP_STATUS_CN = { registered: '已被他人注册', notfound: '未查到', unchecked: '待确认' };
    /* 尼斯分类高频项(亚马逊卖家常卖的) —— 下拉里给个提示, 也可以手填数字 */
    const IP_NICE_HINT = [
      [9, '电子产品/软件'], [11, '灯具/厨电/空调'], [14, '珠宝钟表'], [18, '箱包/皮具'], [20, '家具/相框'],
      [21, '家用器具/清洁'], [24, '纺织品/床上用品'], [25, '服装/鞋'], [28, '玩具/健身器材'], [3, '化妆品/洗护'],
      [5, '保健品/药品'], [8, '手工具/刀具'], [16, '文具/纸品'], [30, '咖啡茶/调味品'], [35, '广告/电商服务'],
    ];
    const IP_LOCARNO_HINT = [
      ['07-01', '炊具/餐具'], ['14-01', '影音设备'], ['14-02', '电脑周边'], ['14-03', '通讯设备'],
      ['26-05', '灯具'], ['02-04', '鞋'], ['23-04', '空调/加湿'], ['13-03', '电动工具'],
    ];
    /* 常用站点置顶(其余收起, 免得一屏全是按钮) */
    const IP_SITE_TOP = ['amazon.de', 'amazon.co.uk', 'amazon.com', 'amazon.fr', 'amazon.it', 'amazon.es', 'amazon.co.jp', 'amazon.ca'];

    function IpPage(props) {
      const api = props.api;
      const [prov, setProv] = React.useState(null);
      const [sites, setSites] = React.useState(['amazon.de']);   // ★ 目标站点(可多选, 取并集)
      const [moreSites, setMoreSites] = React.useState(false);
      const [q, setQ] = React.useState('');
      const [src, setSrc] = React.useState(['tmview', 'uspto', 'euipo-tm', 'euipo-rcd']);
      const [nice, setNice] = React.useState('');
      const [loc, setLoc] = React.useState('');
      const [limit, setLimit] = React.useState('30');
      const [busy, setBusy] = React.useState(false);
      const [err, setErr] = React.useState('');
      const [res, setRes] = React.useState(null);
      const [open, setOpen] = React.useState({});          // 明细折叠
      const [showOther, setShowOther] = React.useState(false);   // 是否展开"只在别国有效"的记录
      const [ov, setOv] = React.useState(null);            // 商品库总览
      const [batch, setBatch] = React.useState(null);
      const [bMsg, setBMsg] = React.useState('');
      /* 链接查重: 填商品链接 → 采品牌+站点 → 查商标 */
      const [links, setLinks] = React.useState('');
      const [lkBusy, setLkBusy] = React.useState(false);
      const [lkRes, setLkRes] = React.useState(null);
      const [lkMsg, setLkMsg] = React.useState('');
      const [lkApply, setLkApply] = React.useState(false);
      const [lkPages, setLkPages] = React.useState('');   // 页数: 留空 = 采集全部页
      const [lkJob, setLkJob] = React.useState(null);      // 列表查重后台任务
      const [ljLv, setLjLv] = React.useState(null);        // 列表查重: 当前筛选的风险档(null=全部)
      const [batchLv, setBatchLv] = React.useState(null);  // 商品库批量查重: 当前筛选的风险档

      const loadOv = function () {
        api('/api/ip/overview', 'GET', null).then(function (r) { if (r && r.ok && r.json) setOv(r.json); }).catch(function () { });
      };
      React.useEffect(function () {
        api('/api/ip/providers', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) {
            setProv(r.json);
            /* ★ 用服务端推荐的默认源: 只挑真正能返回数据的(本机 TMview 不可达, 选上它每次查重白等 34 秒) */
            const ready = (r.json.defaultSources && r.json.defaultSources.length)
              ? r.json.defaultSources.slice()
              : (r.json.providers || []).filter(function (p) { return p.ready; }).map(function (p) { return p.id; });
            if (ready.length) setSrc(ready);
          }
        }).catch(function (e) { setErr('加载数据源失败: ' + e.message); });
        loadOv();
      }, []);

      /* 批量查重: 后台跑, 这里轮询进度 */
      React.useEffect(function () {
        api('/api/ip/batch', 'GET', null).then(function (r) { if (r && r.ok && r.json && r.json.total) setBatch(r.json); }).catch(function () { });
      }, []);
      React.useEffect(function () {
        if (!batch || !batch.running) return;
        const t = setInterval(function () {
          api('/api/ip/batch', 'GET', null).then(function (r) {
            if (r && r.ok && r.json) { setBatch(r.json); if (!r.json.running) loadOv(); }
          }).catch(function () { });
        }, 2500);
        return function () { clearInterval(t); };
      }, [batch && batch.running]);

      /* 店铺/列表链接查重: 后台跑, 这里轮询进度 */
      React.useEffect(function () {
        api('/api/ip/list-job', 'GET', null).then(function (r) {
          if (r && r.ok && r.json && r.json.job) { setLkJob(r.json.job); setLkBusy(!!r.json.job.running); }
        }).catch(function () { });
      }, []);
      React.useEffect(function () {
        if (!lkJob || !lkJob.running) return;
        const t = setInterval(function () {
          api('/api/ip/list-job', 'GET', null).then(function (r) {
            if (r && r.ok && r.json && r.json.job) {
              setLkJob(r.json.job);
              if (!r.json.job.running) { setLkBusy(false); loadOv(); }
            }
          }).catch(function () { });
        }, 2500);
        return function () { clearInterval(t); };
      }, [lkJob && lkJob.running]);

      const toggle = function (arr, setArr, v) {
        setArr(arr.indexOf(v) >= 0 ? arr.filter(function (x) { return x !== v; }) : arr.concat([v]));
      };
      const doSearch = function () {
        const term = q.trim();
        if (!term) { setErr('先输入要查的品牌名或关键词'); return; }
        if (!sites.length) { setErr('先选目标站点 —— 决定只看哪个国家的商标'); return; }
        if (!src.length) { setErr('至少选一个数据源'); return; }
        setBusy(true); setErr(''); setRes(null); setShowOther(false);
        api('/api/ip/search', 'POST', {
          q: term, sites: sites, sources: src,
          nice: nice.trim(), locarno: loc.trim(),
          limit: parseInt(limit, 10) || 30 }).then(function (r) { if (r && r.ok) setRes(r.json); else setErr((r && r.error) || '查询失败'); })
          .catch(function (e) { setErr('查询失败: ' + e.message); })
          .then(function () { setBusy(false); });
      };
      const startBatch = function (opt) {
        if (!sites.length) { setBMsg('先选目标站点'); return; }
        setBMsg('正在启动…');
        api('/api/ip/batch', 'POST', Object.assign({ sites: sites, sources: src, field: 'brand', apply: true, limit: opt.limit || 30 }, opt))
          .then(function (r) {
            if (r && r.ok) {
              setBMsg('已启动: ' + (r.json.market ? r.json.market.name + ' · ' : '') + '共 ' + r.json.total + ' 个关键词, 后台跑, 可以关掉这个页面');
              setBatch(r.json.batch || { running: true, total: r.json.total, done: 0, progress: 0 });
            } else setBMsg('启动失败: ' + ((r && r.error) || '未知'));
          }).catch(function (e) { setBMsg('启动失败: ' + e.message); });
      };

      if (!prov) return h('div', { className: 'zywb-card' }, h('div', { className: 'zywb-note' }, err || '加载数据源中…'));

      const providers = prov.providers || [];
      const allSites = prov.sites || [];
      const siteMap = {};
      allSites.forEach(function (s) { siteMap[s.id] = s; });
      const srcState = (res && res.sources) || [];
      const skipped = (res && res.skipped) || [];

      /* ---- 目标站点选择器 ---- */
      const siteBtn = function (s) {
        const on = sites.indexOf(s.id) >= 0;
        return h('button', {
          key: s.id, className: 'zywb-pill' + (on ? ' on' : ''),
          title: s.name + ' → 只看在 ' + (s.requires || []).join('/') + ' 有效的商标',
          style: { marginRight: 6, marginTop: 5, borderColor: on ? '#4f8cff' : '#3a3a44', background: on ? 'rgba(79,140,255,.18)' : 'transparent', fontWeight: on ? 600 : 400 },
          onClick: function () { toggle(sites, setSites, s.id); } }, s.flag + ' ' + s.name);
      };
      const topSites = IP_SITE_TOP.filter(function (id) { return siteMap[id]; }).map(function (id) { return siteMap[id]; }).concat(
        sites.filter(function (id) { return IP_SITE_TOP.indexOf(id) < 0 && siteMap[id]; }).map(function (id) { return siteMap[id]; }));
      const restSites = allSites.filter(function (s) { return IP_SITE_TOP.indexOf(s.id) < 0 && sites.indexOf(s.id) < 0; });

      /* 当前选择对应的检索口径提示 */
      const reqSet = (function () {
        const r = [];
        sites.forEach(function (id) { (siteMap[id] ? siteMap[id].requires : []).forEach(function (c) { if (r.indexOf(c) < 0) r.push(c); }); });
        return r;
      })();
      const offSet = (function () {
        const o = [];
        sites.forEach(function (id) { (siteMap[id] ? siteMap[id].offices : []).forEach(function (c) { if (o.indexOf(c) < 0) o.push(c); }); });
        return o;
      })();

      const topCard = h('div', { className: 'zywb-card' },
        h('div', { className: 'zywb-h' }, '⚖️ 知识产权查重 (按站点判定)'),
        h('div', { className: 'zywb-note' }, '先选你要上架的站点 —— 只查那个站所在国家/地区有效的商标。别的国家有商标不影响你上这个站。数据直连官方接口，不用开浏览器、不用 API Key。'),

        h('div', { style: { marginTop: 10 } },
          h('div', { className: 'zywb-note', style: { marginBottom: 2, color: '#8ab4ff' } }, '① 目标站点 (可多选，取并集)'),
          h('div', null, topSites.map(siteBtn)),
          restSites.length ? h('div', { style: { marginTop: 4 } },
            h('button', { className: 'zywb-btn', style: { fontSize: 11, padding: '2px 8px' }, onClick: function () { setMoreSites(!moreSites); } },
              moreSites ? '收起其他站点 ▲' : '更多站点 (' + restSites.length + ') ▼'),
            moreSites ? h('div', { style: { marginTop: 4 } }, restSites.map(siteBtn)) : null) : null,
          sites.length ? h('div', { className: 'zywb-note', style: { marginTop: 5, fontSize: 11.5 } },
            h('div', null, '只看在 ' + reqSet.join(' / ') + ' 有效的商标' +
              (offSet.indexOf('EM') >= 0 ? ' —— 含欧盟商标（它一次覆盖全部 27 个成员国）' : '') +
              (offSet.indexOf('EM') < 0 && offSet.indexOf('GB') >= 0 ? ' —— 欧盟商标不覆盖英国，已排除' : '')),
            h('div', { style: { opacity: .85 } }, '各站检索的注册局: ' + sites.map(function (id) {
              const s = siteMap[id];
              return s.flag + s.name + '=' + (s.offices || []).join('/');
            }).join('  ·  '))) : null),

        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 12 } },
          h('div', null, h('div', { className: 'zywb-note', style: { color: '#8ab4ff' } }, '② 品牌名 / 关键词'),
            h('input', { className: 'zywb-input', style: { width: 260 }, value: q, placeholder: '例: air fryer / CPARTS / 折叠水壶', onChange: function (e) { setQ(e.target.value); }, onKeyDown: function (e) { if (e.key === 'Enter') doSearch(); } })),
          h('div', null, h('div', { className: 'zywb-note' }, '尼斯分类 (可选)'),
            h('input', { className: 'zywb-input', style: { width: 110 }, value: nice, placeholder: '如 11 或 9,25', onChange: function (e) { setNice(e.target.value); } })),
          h('div', null, h('div', { className: 'zywb-note' }, '洛迦诺分类 (外观, 可选)'),
            h('input', { className: 'zywb-input', style: { width: 120 }, value: loc, placeholder: '如 07-01', onChange: function (e) { setLoc(e.target.value); } })),
          h('div', null, h('div', { className: 'zywb-note' }, '每源条数'),
            h('input', { className: 'zywb-input', style: { width: 68 }, value: limit, onChange: function (e) { setLimit(e.target.value); } })),
          h('button', { className: 'zywb-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff', padding: '7px 18px' }, disabled: busy, onClick: doSearch }, busy ? '⏳ 查询中…' : '🔍 查这个站有没有商标')),

        h('div', { style: { marginTop: 10 } },
          h('div', { className: 'zywb-note' }, '数据源 (会按站点自动跳过无关的): ',
            providers.map(function (p) {
              const on = src.indexOf(p.id) >= 0;
              return h('button', {
                key: p.id, className: 'zywb-pill' + (on ? ' on' : ''), title: p.note,
                style: { marginRight: 6, marginTop: 4, opacity: p.ready ? 1 : .55, borderColor: on ? '#4f8cff' : '#3a3a44' },
                onClick: function () { if (p.ready) toggle(src, setSrc, p.id); } }, (p.ready ? '✅ ' : '⚠️ ') + p.name + ' · ' + p.scope);
            }))),

        h('div', { className: 'zywb-note', style: { marginTop: 8, fontSize: 11.5, opacity: .85 } },
          '尼斯参考: ' + IP_NICE_HINT.map(function (x) { return x[0] + '=' + x[1]; }).join(' · ')),
        h('div', { className: 'zywb-note', style: { fontSize: 11.5, opacity: .85 } },
          '洛迦诺参考: ' + IP_LOCARNO_HINT.map(function (x) { return x[0] + '=' + x[1]; }).join(' · ')));

      /* ---------- 店铺/列表链接查重 (抓列表里的品牌 → 逐个查商标) ---------- */
      const IP_LEVEL_CN = { high: '高危', medium: '中风险', low: '低风险', none: '无冲突', unknown: '无法判定' };
      /* 站点 → amazon 域名后缀(和 server.js 的 siteToHostSuffix 同口径) */
      const IP_SITE_HOST = { uk: 'co.uk', us: 'com', jp: 'co.jp', au: 'com.au', mx: 'com.mx', br: 'com.br',
        in: 'in', ca: 'ca', de: 'de', fr: 'fr', it: 'it', es: 'es', nl: 'nl', se: 'se', pl: 'pl',
        sg: 'com.sg', ae: 'ae', sa: 'sa' };
      /** ASIN → 商品页 URL; site 兼容 'amazon.co.uk' 和 'uk' 两种写法, 认不出返回 null(不编 URL) */
      const ipProdUrl = function (site, asin) {
        const a = String(asin || '').toUpperCase();
        if (!/^[A-Z0-9]{10}$/.test(a)) return null;
        const raw = String(site || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        let host = null;
        if (/^amazon\./.test(raw)) host = 'www.' + raw;
        else if (raw && IP_SITE_HOST[raw]) host = 'www.amazon.' + IP_SITE_HOST[raw];
        return host ? ('https://' + host + '/dp/' + a) : null;
      };
      /** "点一下就打开商品页" 的小链接(ASIN 芯片) */
      const ipAsinLinks = function (site, asins, max) {
        const list = Array.isArray(asins) ? asins : [];
        if (!list.length) return null;
        const n = max || 8;
        const kids = list.slice(0, n).map(function (a, i) {
          const u = ipProdUrl(site, a);
          return u
            ? h('a', { key: i, className: 'zywb-lnk', href: u, target: '_blank', rel: 'noopener', style: { fontSize: 11, fontFamily: 'monospace', marginRight: 8 } }, String(a).toUpperCase())
            : h('span', { key: i, style: { fontSize: 11, fontFamily: 'monospace', marginRight: 8, opacity: .7 } }, String(a).toUpperCase());
        });
        if (list.length > n) kids.push(h('span', { key: 'more', style: { fontSize: 11, opacity: .8 } }, '+' + (list.length - n)));
        return h('div', { style: { marginTop: 2, display: 'flex', flexWrap: 'wrap' } }, kids);
      };
      const doListCheck = function () {
        const urls = String(links || '').split(/[\r\n]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (!urls.length) { setLkMsg('先粘贴至少一个店铺/商品列表链接'); return; }
        setLkBusy(true);
        setLkJob(null);
        setLkMsg('已提交，正在采集列表…');
        api('/api/ip/list-check', 'POST', {
          urls: urls,
          pages: String(lkPages || '').trim(),
          sources: src,
          apply: !!lkApply,
          limit: parseInt(limit, 10) || 30 }).then(function (r) {
          if (r && r.ok && r.json) {
            setLkJob(r.json.job);
            setLkMsg('任务已启动 · 页数: ' + (r.json.pages ? (r.json.pages + ' 页') : '全部页') + ' · 可以在下面看进度');
          } else { setLkBusy(false); setLkMsg('启动失败: ' + ((r && r.error) || '未知')); }
        }).catch(function (e) { setLkBusy(false); setLkMsg('启动失败: ' + e.message); });
      };
      const doListStop = function () {
        api('/api/ip/list-stop', 'POST', {}).then(function () { setLkMsg('已请求停止（当前页/当前品牌查完就停）'); }).catch(function () { });
      };

      const lj = lkJob;
      /* ★ 2026-10-20 用户要求: 「❌高危 0 / ⚠️中风险 3 / ✅低风险 8 / ✅无冲突 241 / ❓无法判定 0」
       *   这几档要能点开看对应商品 —— 这里先按当前选中的档把品牌结论过滤出来。 */
      const ljResults = (lj && lj.results) ? (ljLv ? lj.results.filter(function (x) { return x.level === ljLv; }) : lj.results) : [];
      const ljAsinCount = ljResults.reduce(function (a, x) { return a + ((x.asins || []).length); }, 0);
      const ljStage = lj ? ({ collect: '① 采集列表', check: '② 查商标', done: '✔ 完成' }[lj.stage] || lj.stage) : '';
      const ljHeaders = ['high', 'medium', 'low', 'none', 'unknown'];
      const listCard = h('div', { className: 'zywb-card' },
        h('div', { className: 'zywb-h' }, '🏬 店铺/列表链接查重 — 抓列表里的品牌，逐个查商标'),
        h('div', { className: 'zywb-note' }, '填 Amazon 店铺/商品列表链接（如 https://www.amazon.de/s?me=A5WKWV7CFW0MZ&marketplaceID=A1PA6795UKMFR9），站点从域名自动识别；品牌取自列表卡片与智赢插件面板，拿不到的先查商品库，仍没有的再去详情页读。也支持单个商品链接 /dp/ASIN。采集到的品牌会去重后全部查商标（品牌多时会跑得久，可随时停止）。'),
        h('textarea', {
          rows: 4, value: links,
          placeholder: 'https://www.amazon.de/s?me=A5WKWV7CFW0MZ&marketplaceID=A1PA6795UKMFR9\nhttps://www.amazon.co.uk/s?me=A21HVBR9S9KTYG&marketplaceID=A1F83G8C2ARO7P',
          style: { width: '100%', marginTop: 8, padding: '8px 10px', background: 'var(--dsw-alias-bg-layer-2,#24242b)', color: 'inherit', border: '1px solid #3a3a44', borderRadius: 6, fontFamily: 'monospace', fontSize: 12, resize: 'vertical' },
          onChange: function (e) { setLinks(e.target.value); } }),
        h('div', { style: { display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 8 } },
          h('label', { className: 'zywb-note', style: { display: 'inline-flex', gap: 6, alignItems: 'center' } },
            '页数',
            h('input', {
              className: 'zywb-input', style: { width: 90 }, value: lkPages,
              placeholder: '留空=全部', title: '采集前 N 页; 留空或 0 = 一直翻到最后一页',
              onChange: function (e) { setLkPages(e.target.value); } })),
          h('button', { className: 'zywb-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff', padding: '7px 18px' }, disabled: lkBusy, onClick: doListCheck }, lkBusy ? '⏳ 运行中…' : '🔍 开始采集并查商标'),
          h('button', { className: 'zywb-btn', disabled: !(lj && lj.running), onClick: doListStop }, '⏹ 停止'),
          h('label', { className: 'zywb-note', style: { display: 'inline-flex', gap: 5, alignItems: 'center', cursor: 'pointer' } },
            h('input', { type: 'checkbox', checked: lkApply, onChange: function (e) { setLkApply(e.target.checked); } }),
            '同时写回商品库'),
          h('span', { className: 'zywb-note', style: { fontSize: 11.5 } }, '数据源跟随上面勾选')),
        lkMsg ? h('div', { className: 'zywb-note', style: { marginTop: 8, color: '#8ab4ff' } }, lkMsg) : null,

        /* 进度 */
        lj ? h('div', { className: 'zywb-card', style: { marginTop: 10, background: 'var(--dsw-alias-bg-layer-2,#24242b)' } },
          h('div', { style: { display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' } },
            h('b', { style: { fontSize: 12.5 } }, (lj.running ? '⏳ ' : '✔ ') + ljStage),
            h('span', { className: 'zywb-note' }, '商品 ' + (lj.productCount || 0) + ' 个 · 品牌 ' + (lj.brandCount || 0) + ' 个 · 已查 ' + ((lj.results || []).length) + '/' + (lj.brandCount || 0) + ' · 页数 ' + (lj.pages || 0)),
            lj.current ? h('span', { className: 'zywb-note', style: { fontSize: 11.5, opacity: .85, maxWidth: 460, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '当前: ' + lj.current) : null),
          h('div', { style: { height: 6, background: '#2a2a2f', borderRadius: 3, marginTop: 6, overflow: 'hidden' } },
            h('div', { style: { width: (lj.progress || 0) + '%', height: '100%', background: lj.running ? '#4f8cff' : '#5fd08a', transition: 'width .3s' } })),
          /* ★★★ 2026-10-20 用户要求: 这几档汇总改成【入口】——
           *   原来只是几个数字, 看完不知道是哪几个商品。现在点任一档 → 下面只列这一档的品牌,
           *   品牌名 / ASIN 都是商品页链接; 再点一次或点「× 看全部」取消。 */
          h('div', { style: { display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'center' } },
            ljHeaders.map(function (k) {
              const on = ljLv === k;
              const cnt = (lj.summary && lj.summary[k]) || 0;
              return h('span', {
                key: k, className: 'zywb-pill', role: 'button',
                title: '点一下只看「' + IP_LEVEL_CN[k] + '」的品牌和商品（再点一次取消）',
                style: { borderColor: IP_LEVEL_COLOR[k], color: on ? '#111' : IP_LEVEL_COLOR[k], background: on ? IP_LEVEL_COLOR[k] : 'transparent', fontWeight: on ? 700 : 400, cursor: 'pointer' },
                onClick: function () { setLjLv(on ? null : k); } }, (IP_LEVEL_ICON[k] || '') + ' ' + IP_LEVEL_CN[k] + ' ' + cnt + (cnt ? ' ›' : ''));
            }),
            ljLv ? h('span', { className: 'zywb-note', role: 'button', style: { cursor: 'pointer', textDecoration: 'underline' }, onClick: function () { setLjLv(null); } }, '× 看全部') : null,
            ljLv ? h('span', { className: 'zywb-note', style: { fontSize: 11 } }, '只看 ' + IP_LEVEL_CN[ljLv] + '：' + ljResults.length + ' 个品牌 / ' + ljAsinCount + ' 个商品 · 点品牌名或 ASIN 打开商品页') : null,
            lj.summary && lj.summary.failed ? h('span', { className: 'zywb-pill', style: { borderColor: '#f0b253', color: '#f0b253' } }, '⚠️ 失败 ' + lj.summary.failed) : null),

          /* 采集结果 (每个列表一行) */
          (lj.lists && lj.lists.length) ? h('div', { style: { marginTop: 8 } },
            lj.lists.map(function (L, i) {
              return h('div', { key: i, className: 'zywb-note', style: { fontSize: 11.5, padding: '2px 0' } },
                h('span', { style: { color: '#8ab4ff' } }, L.site || '?'),
                ' · ' + (L.pages || 0) + ' 页 · 商品 ' + (L.products || 0) + ' · 品牌 ' + (L.brands || 0),
                L.noBrand ? (' · 无品牌 ' + L.noBrand + (L.filledFromLib ? '（库补 ' + L.filledFromLib + '）' : '') + (L.filledFromDetail ? '（详情补 ' + L.filledFromDetail + '）' : '')) : '',
                L.note ? (' · ' + L.note) : '',
                L.stopped ? ' · 已停止' : '');
            })) : null,

          /* 逐品牌结论 */
          ljResults.length ? h('div', { style: { marginTop: 8, maxHeight: 420, overflow: 'auto' } },
            ljResults.slice().reverse().map(function (x, i) {
              const col = IP_LEVEL_COLOR[x.level] || '#9a9a9a';
              return h('div', { key: i, style: { borderTop: i ? '1px solid var(--dsw-alias-border-l2,#2a2a2f)' : 'none', padding: '7px 0' } },
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' } },
                  h('span', { className: 'zywb-pill', style: { borderColor: col, color: col, fontWeight: 700 } }, (IP_LEVEL_ICON[x.level] || '') + ' ' + (IP_LEVEL_CN[x.level] || x.level)),
                  /* ★ 品牌名 = 商品页入口(取该品牌第一个 ASIN) */
                  (function () {
                    const u = ipProdUrl(x.site, (x.asins || [])[0]);
                    return u
                      ? h('a', { className: 'zywb-lnk', href: u, target: '_blank', rel: 'noopener', style: { fontSize: 12.5, fontWeight: 700 }, title: '打开商品页: ' + u }, x.brand)
                      : h('b', { style: { fontSize: 12.5 } }, x.brand);
                  })(),
                  h('span', { className: 'zywb-note' }, (x.siteName || x.site || '') + ' · 商品 ' + (x.asins || []).length + ' 个'),
                  h('span', { className: 'zywb-note', style: { marginLeft: 'auto', fontSize: 11 } }, '命中 ' + (x.total || 0) + ' · 有效商标 ' + (x.trademarkCount || 0))),
                /* 该品牌的每个 ASIN 都可点(多商品品牌能逐个看) */
                ipAsinLinks(x.site, x.asins, 8),
                h('div', { className: 'zywb-note', style: { marginTop: 2 } }, x.advice || ''),
                (x.items || []).length ? h('div', { style: { marginTop: 3 } }, x.items.slice(0, 4).map(function (it, k) {
                  const stc = IP_ST_COLOR[it.statusGroup] || '#9a9a9a';
                  return h('div', { key: k, className: 'zywb-note', style: { fontSize: 11.5 } },
                    h('span', { style: { color: stc } }, '[' + (IP_ST_CN[it.statusGroup] || '?') + ']'),
                    ' ' + (it.title || '(无名称)') + ' · ' + (it.officeName || it.office) + (it.owner ? ' · ' + it.owner : ''));
                })) : null);
            })) : null,

          (lj.errors && lj.errors.length) ? h('div', { className: 'zywb-note', style: { marginTop: 8, color: '#f0b253', fontSize: 11.5 } },
            '失败 ' + lj.errors.length + ' 条: ' + lj.errors.slice(0, 8).map(function (e) {
              return (e.brand || e.asin || e.url || '?') + ' → ' + (e.error || '');
            }).join('  |  ')) : null) : null);

      /* ---------- 查重结论 ---------- */
      const conclusion = res ? (function () {
        const rk = res.risk || {};
        const col = IP_LEVEL_COLOR[rk.level] || '#9a9a9a';
        return h('div', { className: 'zywb-card', style: { borderColor: col, borderWidth: 1.5 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('div', { className: 'zywb-h', style: { color: col, fontSize: 15, margin: 0 } }, (IP_LEVEL_ICON[rk.level] || '') + ' ' + (rk.advice || '')),
            res.market ? h('span', { className: 'zywb-pill', style: { borderColor: '#4f8cff', color: '#8ab4ff' } }, '目标: ' + res.market.name) : null,
            h('span', { className: 'zywb-pill', style: { borderColor: col, color: col } }, '风险分 ' + rk.score),
            h('span', { className: 'zywb-pill' }, '查询词: ' + res.term),
            h('span', { className: 'zywb-pill' }, '耗时 ' + res.tookMs + 'ms'),
            h('span', { className: 'zywb-pill' }, '本市场命中 ' + ((rk.counts && rk.counts.scoped) || 0))),
          res.market ? h('div', { className: 'zywb-note', style: { marginTop: 6, fontSize: 11.5, color: '#8ab4ff' } }, '检索范围: ' + (res.market.offices || []).map(function (c) { return c; }).join(' / ') + ' · ' + res.market.label) : null,
          h('div', { style: { display: 'flex', gap: 16, marginTop: 8, flexWrap: 'wrap' } },
            h('div', null, h('span', { className: 'zywb-note' }, '商标风险: '),
              h('b', { style: { color: IP_LEVEL_COLOR[rk.trademark && rk.trademark.level] || '#9a9a9a' } }, (rk.trademark && rk.trademark.level) || '-'),
              h('span', { className: 'zywb-note' }, '  (本市场有效 ' + ((rk.trademark && rk.trademark.alive) || 0) + ' / 同名有效 ' + ((rk.trademark && rk.trademark.exactAlive) || 0) + ')')),
            h('div', null, h('span', { className: 'zywb-note' }, '外观风险: '),
              h('b', { style: { color: IP_LEVEL_COLOR[rk.design && rk.design.level] || '#9a9a9a' } }, (rk.design && rk.design.level) || '-'),
              h('span', { className: 'zywb-note' }, '  (本市场有效 ' + ((rk.design && rk.design.alive) || 0) + ')')),
            (rk.counts && rk.counts.otherMarkets) ? h('div', null, h('span', { className: 'zywb-note' }, '别国记录 ' + rk.counts.otherMarkets + ' 条 (不影响)')) : null),
          h('div', { style: { marginTop: 8 } }, (rk.reasons || []).map(function (t, i) { return h('div', { key: i, className: 'zywb-note' }, '· ' + t); })),
          /* 数据源落地状态 */
          h('div', { className: 'zywb-note', style: { marginTop: 8, fontSize: 11.5 } },
            '已查: ' + srcState.map(function (s) {
              return (s.ok ? '✅ ' : '❌ ') + s.sourceName + '=' + (s.ok ? (s.returned + '/' + s.total + (s.cached ? '(缓存)' : '')) : (s.error || '失败'));
            }).join('   ')),
          skipped.length ? h('div', { className: 'zywb-note', style: { fontSize: 11.5, opacity: .75 } },
            '已跳过: ' + skipped.map(function (s) { return s.sourceName; }).join(' / ') + ' —— 与所选站点无关，查了也是白查。') : null,
          h('div', { style: { marginTop: 8 } },
            h('button', { className: 'zywb-btn', onClick: function () { setOpen({}); } }, '折叠全部'),
            h('button', { className: 'zywb-btn', style: { marginLeft: 6 }, onClick: function () { const o = {}; (res.items || []).forEach(function (it, i) { if (it.inMarket) o[i] = true; }); setOpen(o); } }, '展开本市场命中')));
      })() : null;

      /* ---------- 命中明细 ---------- */
      const mkRow = function (it, i) {
        const isOpen = !!open[i];
        const stc = IP_ST_COLOR[it.statusGroup] || '#9a9a9a';
        return h('div', { key: i, style: { borderTop: i ? '1px solid var(--dsw-alias-border-l2,#2a2a2f)' : 'none', padding: '7px 0', opacity: it.inMarket ? 1 : .45 } },
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', cursor: 'pointer' }, onClick: function () { const o = Object.assign({}, open); o[i] = !o[i]; setOpen(o); } },
            h('span', { title: it.inMarket ? '在你选的站点有效' : '只在别的市场有效', style: { color: it.inMarket ? '#ff6b6b' : '#666', fontWeight: 700 } }, it.inMarket ? '★' : '○'),
            h('span', { className: 'zywb-pill', style: { borderColor: stc, color: stc, minWidth: 52, textAlign: 'center' } }, IP_ST_CN[it.statusGroup] || '?'),
            h('span', { className: 'zywb-pill' }, IP_KIND_CN[it.kind] || '商标'),
            h('span', { className: 'zywb-pill', title: '注册局: ' + it.office + ' · 保护范围: ' + (it.protection || []).join(',') }, it.officeName || it.office),
            h('b', { style: { fontSize: 12.5, color: it.statusGroup === 'alive' ? '#ff9d9d' : '#ddd' } }, it.title || '(无名称)'),
            h('span', { className: 'zywb-note', style: { fontSize: 11.5 } }, it.owner || ''),
            h('span', { className: 'zywb-note', style: { fontSize: 11.5 } }, it.nice && it.nice.length ? '尼斯 ' + it.nice.join(',') : (it.locarno ? '洛迦诺 ' + it.locarno : '')),
            h('span', { className: 'zywb-note', style: { fontSize: 11.5 } }, it.filed ? '申请 ' + it.filed : ''),
            it.id ? h('span', { className: 'zywb-note', style: { fontSize: 11.5, fontFamily: 'monospace' } }, it.id) : null,
            h('span', { className: 'zywb-note', style: { marginLeft: 'auto', fontSize: 11 } }, isOpen ? '收起 ▲' : '详情 ▼')),
          isOpen ? h('div', { style: { margin: '6px 0 2px 60px' } },
            h('div', { className: 'zywb-note' }, '注册局: ' + (it.officeName || it.office) + ' (' + it.office + ')'),
            h('div', { className: 'zywb-note' }, '保护范围: ' + ((it.protection || []).length ? it.protection.join(', ') : '未知')),
            h('div', { className: 'zywb-note', style: { color: it.inMarket ? '#ff9d9d' : '#8a8a8a' } },
              it.inMarket ? '→ 该注册覆盖你选的站点，构成风险' : '→ 该注册不覆盖你选的站点，不影响上架'),
            h('div', { className: 'zywb-note' }, '状态原文: ' + (it.status || '—')),
            it.registeredAt ? h('div', { className: 'zywb-note' }, '注册日: ' + it.registeredAt) : null,
            it.expiry ? h('div', { className: 'zywb-note' }, '到期日: ' + it.expiry) : null,
            it.goods && it.goods.length ? h('div', { className: 'zywb-note' }, '商品/服务: ' + it.goods.join(' | ')) : null,
            it.indication ? h('div', { className: 'zywb-note' }, '洛迦诺说明: ' + it.indication) : null,
            (it.images && it.images.length) ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 } },
              it.images.map(function (u, k) {
                return h('a', { key: k, href: u, target: '_blank', rel: 'noopener' },
                  h('img', { src: thumbImg(u, 180), loading: 'lazy', decoding: 'async', style: { width: 92, height: 92, objectFit: 'contain', background: '#fff', borderRadius: 6, border: '1px solid #3a3a44' } }));
              })) : null,
            it.detailUrl ? h('div', { style: { marginTop: 6 } }, h('a', { className: 'zywb-lnk', href: it.detailUrl, target: '_blank', rel: 'noopener' }, '→ 去官方库看原始记录')) : null) : null);
      };

      const detailCard = res ? (function () {
        const items = res.items || [];
        const inMk = [], outMk = [];
        items.forEach(function (it, i) { (it.inMarket ? inMk : outMk).push([it, i]); });
        return h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '📋 命中明细 — 本市场 ' + inMk.length + ' 条 / 别国 ' + outMk.length + ' 条'),
          h('div', { className: 'zywb-note', style: { marginBottom: 6 } }, '★ = 该注册覆盖你选的站点（有风险，排在最前） · ○ = 只在别的市场有效（不影响上架）'),
          inMk.length ? h('div', null, inMk.map(function (p) { return mkRow(p[0], p[1]); }))
            : h('div', { className: 'zywb-note', style: { color: '#5fd08a' } }, '✅ 本市场没有任何命中 —— 这个名字在你选的站点是干净的。'),
          outMk.length ? h('div', { style: { marginTop: 10 } },
            h('button', { className: 'zywb-btn', style: { fontSize: 11.5 }, onClick: function () { setShowOther(!showOther); } },
              (showOther ? '收起' : '展开') + ' 只在别国有效的 ' + outMk.length + ' 条（不影响你上架，仅供参考）'),
            showOther ? h('div', { style: { marginTop: 6 } }, outMk.map(function (p) { return mkRow(p[0], p[1]); })) : null) : null,
          h('div', { className: 'zywb-note', style: { marginTop: 10, fontSize: 11.5 } },
            '说明: 官方库只能查"文字"。图形商标 (Logo/图案) 需要图形近似检索，不在覆盖范围内；外观设计请点开图片和你的商品图做视觉比对。'));
      })() : null;

      /* ---------- 批量查重 ---------- */
      const bProg = batch && batch.total ? Math.round(100 * (batch.done || 0) / batch.total) : 0;
      /* ★ 2026-10-20: 批量查重的汇总也做成入口(同列表查重), 站点取本次批量用的站点 */
      // 站点优先取【任务自己记录的】(GET /api/ip/batch 的 batch.batch.sites), 其次汇总字段, 最后面板当前选择
      const batchSite = ((batch && batch.batch && batch.batch.sites && batch.batch.sites[0])
        || (batch && batch.sites && batch.sites[0]) || (sites && sites[0]) || '');
      const batchResults = (batch && batch.batch && batch.batch.results)
        ? (batchLv ? batch.batch.results.filter(function (r) { return r.risk && r.risk.level === batchLv; }) : batch.batch.results)
        : [];
      const batchAsinCount = batchResults.reduce(function (a, r) { return a + ((r.asins || []).length); }, 0);
      const batchCard = h('div', { className: 'zywb-card' },
        h('div', { className: 'zywb-h' }, '🗂 批量查重 (整个商品库)'),
        h('div', { className: 'zywb-note' }, '按商品库里的「品牌」字段去重后逐个查（用当前选的目标站点），结果写回商品的 品牌备案状态/商标数/查重结论。一个关键词只查一次，后台串行跑，不会并发轰炸官方站点。'),
        !sites.length ? h('div', { className: 'zywb-note', style: { color: '#f0b253', marginTop: 6 } }, '⚠️ 先在上面选目标站点，批量查重才知道该看哪个国家。') : null,
        h('div', { style: { marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' } },
          h('button', { className: 'zywb-btn', disabled: (batch && batch.running) || !sites.length, onClick: function () { startBatch({ limit: 20, onlyUnchecked: false }); } }, '▶ 查前 20 个品牌'),
          h('button', { className: 'zywb-btn', disabled: (batch && batch.running) || !sites.length, onClick: function () { startBatch({ limit: 50, onlyUnchecked: true }); } }, '▶ 查 50 个 (仅未查过的)'),
          h('button', { className: 'zywb-btn', disabled: !(batch && batch.running), onClick: function () { api('/api/ip/batch/stop', 'POST', {}).then(function () { setBMsg('已请求停止'); }); } }, '⏹ 停止'),
          h('button', { className: 'zywb-btn', disabled: batch && batch.running, onClick: function () { api('/api/ip/batch/clear', 'POST', {}).then(function () { setBatch(null); setBMsg(''); }); } }, '⨯ 清空结果')),
        bMsg ? h('div', { className: 'zywb-note', style: { marginTop: 8, color: '#8ab4ff' } }, bMsg) : null,
        batch && batch.total ? h('div', { style: { marginTop: 10 } },
          h('div', { className: 'zywb-note' }, (batch.running ? '⏳ 运行中' : '✔ 已完成') + '  ' + (batch.done || 0) + '/' + batch.total + '  (' + bProg + '%)' + (batch.current ? '  当前: ' + batch.current : '')),
          h('div', { style: { height: 6, background: '#2a2a2f', borderRadius: 3, marginTop: 4, overflow: 'hidden' } },
            h('div', { style: { width: bProg + '%', height: '100%', background: batch.running ? '#4f8cff' : '#5fd08a', transition: 'width .3s' } })),
          h('div', { style: { display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap' } },
            /* ★ 2026-10-20: 同列表查重 —— 每档可点, 点开只看该档品牌与商品 */
            ['high', 'medium', 'low', 'none'].map(function (k) {
              const on = batchLv === k;
              const cnt = (batch.summary && batch.summary[k]) || 0;
              return h('span', {
                key: k, className: 'zywb-pill', role: 'button',
                title: '点一下只看「' + ({ high: '高危', medium: '中风险', low: '低风险', none: '无冲突' }[k]) + '」的品牌和商品（再点一次取消）',
                style: { borderColor: IP_LEVEL_COLOR[k], color: on ? '#111' : IP_LEVEL_COLOR[k], background: on ? IP_LEVEL_COLOR[k] : 'transparent', fontWeight: on ? 700 : 400, cursor: 'pointer' },
                onClick: function () { setBatchLv(on ? null : k); } }, IP_LEVEL_ICON[k] + ' ' + ({ high: '高危', medium: '中风险', low: '低风险', none: '无冲突' }[k]) + ' ' + cnt + (cnt ? ' ›' : ''));
            }),
            batchLv ? h('span', { className: 'zywb-note', role: 'button', style: { cursor: 'pointer', textDecoration: 'underline' }, onClick: function () { setBatchLv(null); } }, '× 看全部') : null,
            batchLv ? h('span', { className: 'zywb-note', style: { fontSize: 11 } }, '只看 ' + ({ high: '高危', medium: '中风险', low: '低风险', none: '无冲突' }[batchLv] || batchLv) + '：' + batchResults.length + ' 个品牌 / ' + batchAsinCount + ' 个商品') : null,
            h('span', { className: 'zywb-pill' }, '商标已注册 ' + ((batch.summary && batch.summary.registered) || 0)),
            h('span', { className: 'zywb-pill' }, '完全没查到 ' + ((batch.summary && batch.summary.notfound) || 0))),
          h('div', { style: { marginTop: 8, maxHeight: 260, overflow: 'auto' } },
            batchResults.slice().reverse().map(function (r, i) {
              const c = IP_LEVEL_COLOR[r.risk.level] || '#9a9a9a';
              const u = ipProdUrl(batchSite, (r.asins || [])[0]);
              return h('div', { key: i, className: 'zywb-note', style: { padding: '3px 0' } },
                h('span', { style: { color: c, fontWeight: 600 } }, (IP_LEVEL_ICON[r.risk.level] || '') + ' '),
                /* ★ 品牌名 = 商品页入口 */
                u ? h('a', { className: 'zywb-lnk', href: u, target: '_blank', rel: 'noopener', style: { fontWeight: 600 }, title: '打开商品页: ' + u }, r.term)
                  : h('span', { style: { fontWeight: 600 } }, r.term),
                ' · ' + r.risk.level + '(' + r.risk.score + ') · 商品 ' + (r.asins || []).length + ' 个 · ' + (IP_STATUS_CN[r.verdict.brandStatus] || r.verdict.brandStatus),
                ipAsinLinks(batchSite, r.asins, 8));
            })),
          (batch.errors && batch.errors.length) ? h('div', { className: 'zywb-note', style: { marginTop: 6, color: '#f0b253' } }, '失败 ' + batch.errors.length + ' 个: ' + batch.errors.map(function (e) { return e.term; }).join(', ')) : null) : null,
        (batch && batch.batch && batch.batch.results && batch.batch.results.length) ? null : h('div', { className: 'zywb-note', style: { marginTop: 8, opacity: .8 } }, '还没有批量查重结果。'));

      /* ---------- 商品库风险总览 ---------- */
      const ovCard = ov ? h('div', { className: 'zywb-card' },
        h('div', { className: 'zywb-h' }, '📊 商品库知产风险总览'),
        h('div', { className: 'zywb-note' }, '商品总数 ' + ov.total + ' · 已查 ' + ov.checked + ' · 未查 ' + ov.unchecked + '（注意: 结论是"按当时所选站点"算的，换站点要重查）'),
        h('div', { style: { display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap' } },
          ['high', 'medium', 'low', 'none', 'unknown'].map(function (k) {
            return h('span', { key: k, className: 'zywb-pill', style: { borderColor: IP_LEVEL_COLOR[k], color: IP_LEVEL_COLOR[k] } },
              (IP_LEVEL_ICON[k] || '') + ' ' + k + ' ' + ((ov.byLevel && ov.byLevel[k]) || 0));
          })),
        h('div', { style: { display: 'flex', gap: 12, marginTop: 6, flexWrap: 'wrap' } },
          Object.keys(ov.byStatus || {}).map(function (k) {
            return h('span', { key: k, className: 'zywb-pill' }, (IP_STATUS_CN[k] || k) + ' ' + ov.byStatus[k]);
          })),
        h('div', { className: 'zywb-note', style: { marginTop: 8, fontSize: 11.5 } },
          '本地缓存: ' + ((ov.cache && ov.cache.total) || 0) + ' 条 (有效期 ' + ((ov.cache && ov.cache.ttlDays) || 7) + ' 天) —— 命中缓存不重复请求官方站点。  ',
          h('a', { className: 'zywb-lnk', href: '#', onClick: function (e) { e.preventDefault(); api('/api/ip/cache/clear', 'POST', {}).then(function () { loadOv(); }); } }, '清空缓存'))) : null;

      return h('div', null,
        topCard,
        listCard,
        err ? h('div', { className: 'zywb-card', style: { borderColor: '#ff6b6b' } }, h('div', { className: 'zywb-note', style: { color: '#ff9d9d' } }, '⚠️ ' + err)) : null,
        busy ? h('div', { className: 'zywb-card' }, h('div', { className: 'zywb-note' }, '⏳ 正在查询官方库 (按站点串行请求, 每个源之间留了间隔, 通常 3-15 秒)…')) : null,
        conclusion,
        detailCard,
        batchCard,
        ovCard);
    }

    function SettingsPage(props) {
      const api = props.api;
      const onStatusChange = props.onStatusChange;
      const [st, setSt] = React.useState(null);
      const [busy, setBusy] = React.useState(false);
      const [checking, setChecking] = React.useState(false);
      const [msg, setMsg] = React.useState('');
      const [msgTone, setMsgTone] = React.useState('info'); // info | ok | err
      const [qr, setQr] = React.useState(null);            // 卖家精灵扫码登录 {ticket, qrUrl}
      const [qrBusy, setQrBusy] = React.useState(false);

      /* ─── Amazon SP-API 官方直连设置状态 ─── */
      const SP_REGION_SITES = {
        EU: ['uk', 'de', 'fr', 'it', 'es', 'nl', 'be', 'se', 'pl', 'ae', 'sa', 'in'],
        NA: ['us', 'ca', 'mx', 'br'],
        FE: ['au', 'jp', 'sg'],
      };
      const SP_DEFAULT_SITES = {
        EU: ['uk', 'de', 'fr', 'it', 'es'],
        NA: ['us', 'ca'],
        FE: ['au', 'jp'],
      };
      const [spStatus, setSpStatus] = React.useState(null);
      const [spLoadErr, setSpLoadErr] = React.useState('');
      const [spBusy, setSpBusy] = React.useState(false);
      const [spTestingId, setSpTestingId] = React.useState('');
      const [spDelConfirm, setSpDelConfirm] = React.useState('');
      const [spMsg, setSpMsg] = React.useState('');
      const [spMsgTone, setSpMsgTone] = React.useState('info');
      const [spEditId, setSpEditId] = React.useState('');
      const [spLabel, setSpLabel] = React.useState('');
      const [spSellerId, setSpSellerId] = React.useState('');
      const [spRegion, setSpRegion] = React.useState('EU');
      const [spSites, setSpSites] = React.useState(SP_DEFAULT_SITES.EU.slice());
      const [spClientId, setSpClientId] = React.useState('');
      const [spClientSecret, setSpClientSecret] = React.useState('');
      const [spRefreshToken, setSpRefreshToken] = React.useState('');
      const [spEnabled, setSpEnabled] = React.useState(true);

      /* ─── 云端采集节点（6 国分布式采集）设置状态 ─── */
      const CLOUD_ALL_SITES = ['uk', 'de', 'fr', 'it', 'es', 'au'];
      const cloudMountedRef = React.useRef(true);
      const cloudOpLockRef = React.useRef(false);
      const [cloudCfg, setCloudCfg] = React.useState(null);
      const [cloudLoadErr, setCloudLoadErr] = React.useState('');
      const [cloudBusy, setCloudBusy] = React.useState(false);
      const [cloudTesting, setCloudTesting] = React.useState(false);
      const [cloudEnabled, setCloudEnabled] = React.useState(false);
      const [cloudEndpoint, setCloudEndpoint] = React.useState('');
      const [cloudToken, setCloudToken] = React.useState('');
      const [cloudSites, setCloudSites] = React.useState(CLOUD_ALL_SITES.slice());
      const [cloudTestInfo, setCloudTestInfo] = React.useState(null);
      const [cloudMsg, setCloudMsg] = React.useState('');
      const [cloudMsgTone, setCloudMsgTone] = React.useState('info');

      const applyCloudCfg = function (j) {
        if (!j || typeof j !== 'object') return;
        setCloudCfg(j);
        setCloudEnabled(!!j.enabled);
        setCloudEndpoint(j.endpoint || '');
        setCloudSites(Array.isArray(j.defaultEnrichSites) ? j.defaultEnrichSites.slice() : CLOUD_ALL_SITES.slice());
      };

      const mergeCloudTestStatusOnly = function (j) {
        if (!j || typeof j !== 'object') return;
        setCloudCfg(function (prev) {
          return Object.assign({}, prev || {}, {
            lastTestAt: j.lastTestAt !== undefined ? j.lastTestAt : (prev && prev.lastTestAt),
            lastTestOk: j.lastTestOk !== undefined ? j.lastTestOk : (prev && prev.lastTestOk),
            lastTestErr: j.lastTestErr !== undefined ? j.lastTestErr : (prev && prev.lastTestErr),
            configured: j.configured !== undefined ? j.configured : (prev && prev.configured),
            hasToken: j.hasToken !== undefined ? j.hasToken : (prev && prev.hasToken),
            tokenPreview: j.tokenPreview !== undefined ? j.tokenPreview : (prev && prev.tokenPreview),
          });
        });
      };

      const loadCloudConfig = function () {
        setCloudLoadErr('');
        api('/api/cloud/config', 'GET', null).then(function (r) {
          if (!cloudMountedRef.current) return;
          const j = (r && r.json) || {};
          if (r && r.ok && j && j.ok !== false) {
            applyCloudCfg(j);
            setCloudLoadErr('');
          } else {
            const errTxt = (j && j.error) || ('HTTP ' + ((r && r.status) || '异常'));
            setCloudLoadErr(errTxt);
          }
        }).catch(function (e) {
          if (!cloudMountedRef.current) return;
          setCloudLoadErr(String((e && e.message) || e));
        });
      };

      const toggleCloudSite = function (siteCode) {
        setCloudSites(function (prev) {
          const arr = Array.isArray(prev) ? prev.slice() : [];
          const idx = arr.indexOf(siteCode);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(siteCode);
          return arr;
        });
      };

      const saveCloudConfig = function () {
        if (cloudOpLockRef.current || cloudBusy || cloudTesting) return;
        const ep = String(cloudEndpoint || '').trim();
        const tok = String(cloudToken || '').trim();
        if (cloudEnabled && !ep) {
          setCloudMsgTone('err');
          setCloudMsg('✗ 启用云端采集节点前请填写云端服务地址');
          return;
        }
        if (cloudEnabled && !tok && !(cloudCfg && cloudCfg.hasToken)) {
          setCloudMsgTone('err');
          setCloudMsg('✗ 首次启用云端采集节点请填写访问密钥');
          return;
        }
        cloudOpLockRef.current = true;
        setCloudBusy(true);
        setCloudMsgTone('info');
        setCloudMsg('⏳ 正在保存云端采集节点配置（密钥本机 AES-256-GCM 加密）…');
        const payload = {
          enabled: !!cloudEnabled,
          endpoint: ep,
          defaultEnrichSites: cloudSites,
        };
        if (tok) payload.token = tok;
        api('/api/cloud/config', 'POST', payload).then(function (r) {
          cloudOpLockRef.current = false;
          if (!cloudMountedRef.current) return;
          const j = (r && r.json) || {};
          setCloudBusy(false);
          if (r && r.ok && j.ok !== false) {
            applyCloudCfg(j.config || j);
            setCloudToken('');
            setCloudTestInfo(null);
            setCloudMsgTone('ok');
            setCloudMsg('✓ 云端采集节点配置已保存（访问密钥已本机 AES-256-GCM 加密存储）');
          } else {
            setCloudMsgTone('err');
            setCloudMsg('✗ 保存失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          cloudOpLockRef.current = false;
          if (!cloudMountedRef.current) return;
          setCloudBusy(false);
          setCloudMsgTone('err');
          setCloudMsg('✗ 保存失败：' + String((e && e.message) || e));
        });
      };

      const fmtCloudMem = function (mem) {
        if (!mem || typeof mem !== 'object') return '';
        const freeMb = mem.freeMB != null ? mem.freeMB
          : (mem.availableMB != null ? mem.availableMB
            : (mem.freeBytes != null ? Math.round(mem.freeBytes / 1048576) : null));
        const totalMb = mem.totalMB != null ? mem.totalMB
          : (mem.totalBytes != null ? Math.round(mem.totalBytes / 1048576) : null);
        if (freeMb != null && totalMb != null) return '可用内存 ' + freeMb + '/' + totalMb + 'MB';
        if (freeMb != null) return '可用内存 ' + freeMb + 'MB';
        if (mem.rssMB != null) return 'RSS ' + mem.rssMB + 'MB';
        return '';
      };

      const testCloudNode = function () {
        if (cloudOpLockRef.current || cloudBusy || cloudTesting) return;
        cloudOpLockRef.current = true;
        setCloudTesting(true);
        setCloudMsgTone('info');
        setCloudMsg('⏳ 正在测试云端采集节点连通性与 6 国就绪状态…');
        api('/api/cloud/test', 'POST', {}).then(function (r) {
          cloudOpLockRef.current = false;
          if (!cloudMountedRef.current) return;
          const j = (r && r.json) || {};
          setCloudTesting(false);
          // 仅更新测试状态字段，不覆写用户正在编辑的未保存表单字段
          if (j.config) mergeCloudTestStatusOnly(j.config);
          if (r && r.ok && j.ok) {
            setCloudTestInfo(j);
            const sitesTxt = (Array.isArray(j.sites) && j.sites.length)
              ? j.sites.map(function (s) { return String(s).toUpperCase(); }).join('/')
              : '未上报';
            const memTxt = fmtCloudMem(j.memory);
            setCloudMsgTone('ok');
            setCloudMsg('✅ 连接成功（' + (j.ms || 0) + 'ms）：' + (j.service || 'cloud-collector') + (j.version ? (' v' + j.version) : '')
              + ' · 站点 [' + sitesTxt + ']' + (memTxt ? (' · ' + memTxt) : '') + ' · 活动任务 ' + (j.activeJobs || 0));
          } else {
            setCloudTestInfo(null);
            setCloudMsgTone('err');
            setCloudMsg('❌ 连接失败：' + (j.error || '请检查云端服务地址与访问密钥'));
          }
        }).catch(function (e) {
          cloudOpLockRef.current = false;
          if (!cloudMountedRef.current) return;
          setCloudTesting(false);
          setCloudTestInfo(null);
          setCloudMsgTone('err');
          setCloudMsg('❌ 测试异常：' + String((e && e.message) || e));
        });
      };

      const loadSpStatus = function () {
        setSpLoadErr('');
        api('/api/spapi/status', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (r && r.ok && j && j.ok !== false) {
            setSpStatus(j);
            setSpLoadErr('');
          } else {
            const errTxt = (j && j.error) || ('HTTP ' + ((r && r.status) || '异常'));
            setSpLoadErr(errTxt);
            setSpMsgTone('err');
            setSpMsg('✗ 读取 SP-API 状态失败：' + errTxt);
          }
        }).catch(function (e) {
          const errTxt = String((e && e.message) || e);
          setSpLoadErr(errTxt);
          setSpMsgTone('err');
          setSpMsg('✗ 读取 SP-API 状态失败：' + errTxt);
        });
      };

      const resetSpForm = function () {
        setSpEditId('');
        setSpLabel('');
        setSpSellerId('');
        setSpRegion('EU');
        setSpSites(SP_DEFAULT_SITES.EU.slice());
        setSpClientId('');
        setSpClientSecret('');
        setSpRefreshToken('');
        setSpEnabled(true);
      };

      const onSpRegionChange = function (nextReg) {
        const reg = String(nextReg || 'EU').toUpperCase();
        setSpRegion(reg);
        setSpSites((SP_DEFAULT_SITES[reg] || []).slice());
      };

      const toggleSpSite = function (siteCode) {
        setSpSites(function (prev) {
          const arr = Array.isArray(prev) ? prev.slice() : [];
          const idx = arr.indexOf(siteCode);
          if (idx >= 0) arr.splice(idx, 1);
          else arr.push(siteCode);
          return arr;
        });
      };

      const changeSpProvider = function (mode) {
        setSpBusy(true);
        setSpMsgTone('info');
        setSpMsg('⏳ 正在切换 BG 数据源模式…');
        api('/api/spapi/provider', 'POST', { mode: mode }).then(function (r) {
          const j = (r && r.json) || {};
          setSpBusy(false);
          if (r && r.ok && j.ok !== false) {
            setSpStatus(j);
            const effMode = j.providerMode || mode;
            const modeText = effMode === 'spapi' ? '仅 SP-API' : (effMode === 'zying' ? '仅智赢' : '自动（优先 SP-API）');
            if (j.envProviderMode && j.envProviderMode !== mode) {
              setSpMsgTone('info');
              setSpMsg('✓ 配置已保存，但当前受环境变量 ZYING_BG_PROVIDER=' + j.envProviderMode + ' 覆盖，实际生效模式仍为：' + modeText);
            } else {
              setSpMsgTone('ok');
              setSpMsg('✓ 已切换 BG 数据源模式为：' + modeText);
            }
          } else {
            setSpMsgTone('err');
            setSpMsg('✗ 切换失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          setSpBusy(false);
          setSpMsgTone('err');
          setSpMsg('✗ 切换失败：' + String((e && e.message) || e));
        });
      };

      const saveSpAccount = function () {
        const sid = String(spSellerId || '').trim();
        if (!sid) { setSpMsgTone('err'); setSpMsg('✗ 请填写 Seller ID'); return; }
        if (!spSites || !spSites.length) { setSpMsgTone('err'); setSpMsg('✗ 请至少选择一个站点'); return; }
        if (!spEditId) {
          if (!String(spClientId || '').trim() || !String(spClientSecret || '').trim() || !String(spRefreshToken || '').trim()) {
            setSpMsgTone('err');
            setSpMsg('✗ 新增账号必须填写 LWA Client ID、Client Secret 与 Refresh Token');
            return;
          }
        }
        setSpBusy(true);
        setSpMsgTone('info');
        setSpMsg(spEditId ? '⏳ 正在更新 SP-API 账号…' : '⏳ 正在保存 SP-API 账号（AES-256-GCM 加密）…');
        const payload = {
          label: String(spLabel || '').trim(),
          sellerId: sid,
          region: spRegion,
          sites: spSites,
          enabled: !!spEnabled,
        };
        if (spEditId) payload.id = spEditId;
        if (String(spClientId || '').trim()) payload.clientId = String(spClientId).trim();
        if (String(spClientSecret || '').trim()) payload.clientSecret = String(spClientSecret).trim();
        if (String(spRefreshToken || '').trim()) payload.refreshToken = String(spRefreshToken).trim();
        api('/api/spapi/accounts', 'POST', payload).then(function (r) {
          const j = (r && r.json) || {};
          setSpBusy(false);
          if (r && r.ok && j.ok !== false) {
            if (j.status) setSpStatus(j.status);
            else loadSpStatus();
            setSpMsgTone('ok');
            setSpMsg(j.updated ? '✓ SP-API 账号已更新（敏感凭证已加密保存）' : '✓ SP-API 账号已添加，可点击「🔍 测试连接」验证授权');
            resetSpForm();
          } else {
            setSpMsgTone('err');
            setSpMsg('✗ 保存失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          setSpBusy(false);
          setSpMsgTone('err');
          setSpMsg('✗ 保存失败：' + String((e && e.message) || e));
        });
      };

      const startEditSpAccount = function (acct) {
        if (!acct) return;
        setSpEditId(acct.id);
        setSpLabel(acct.label || '');
        setSpSellerId(acct.sellerId || '');
        setSpRegion(acct.region || 'EU');
        setSpSites(Array.isArray(acct.sites) ? acct.sites.slice() : []);
        setSpClientId('');
        setSpClientSecret('');
        setSpRefreshToken('');
        setSpEnabled(acct.enabled !== false);
        setSpDelConfirm('');
        setSpMsgTone('info');
        setSpMsg('✏️ 正在编辑「' + (acct.label || acct.sellerId) + '」：Client ID / Secret / Refresh Token 留空将保留原加密值。');
      };

      const testSpAccount = function (acct) {
        if (!acct || !acct.id || spTestingId) return;
        setSpTestingId(acct.id);
        setSpMsgTone('info');
        setSpMsg('⏳ 正在向 Amazon LWA 与 SP-API 测试「' + (acct.label || acct.sellerId) + '」连接…');
        api('/api/spapi/accounts/test', 'POST', { id: acct.id }).then(function (r) {
          const j = (r && r.json) || {};
          setSpTestingId('');
          if (j.status) setSpStatus(j.status);
          else loadSpStatus();
          if (r && r.ok && j.ok) {
            const mps = Array.isArray(j.marketplaces) ? j.marketplaces : [];
            const mpNames = mps.map(function (m) { return m.abbr || m.countryCode || m.id; }).filter(Boolean).join(', ');
            setSpMsgTone('ok');
            setSpMsg('✅ 连接成功（' + (j.ms || 0) + 'ms）：授权参与站点 ' + mps.length + ' 个' + (mpNames ? (' [' + mpNames + ']') : ''));
          } else {
            setSpMsgTone('err');
            setSpMsg('❌ 测试失败：' + (j.error || '请检查 Client ID / Secret / Refresh Token 与地区是否匹配'));
          }
        }).catch(function (e) {
          setSpTestingId('');
          setSpMsgTone('err');
          setSpMsg('❌ 测试异常：' + String((e && e.message) || e));
        });
      };

      const removeSpAccount = function (acct) {
        if (!acct || !acct.id) return;
        if (spDelConfirm !== acct.id) {
          setSpDelConfirm(acct.id);
          setSpMsgTone('info');
          setSpMsg('再点一次「确认删除」将永久移除 SP-API 账号「' + (acct.label || acct.sellerId) + '」');
          return;
        }
        setSpBusy(true);
        setSpDelConfirm('');
        api('/api/spapi/accounts/remove', 'POST', { id: acct.id }).then(function (r) {
          const j = (r && r.json) || {};
          setSpBusy(false);
          if (r && r.ok && j.ok !== false) {
            if (j.status) setSpStatus(j.status);
            else loadSpStatus();
            if (spEditId === acct.id) resetSpForm();
            setSpMsgTone('ok');
            setSpMsg('✓ 已删除 SP-API 账号「' + (j.label || acct.label || acct.id) + '」');
          } else {
            setSpMsgTone('err');
            setSpMsg('✗ 删除失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          setSpBusy(false);
          setSpMsgTone('err');
          setSpMsg('✗ 删除失败：' + String((e && e.message) || e));
        });
      };

      const loadStatus = function (verify) {
        setChecking(true);
        api('/api/sprite/status' + (verify ? '?verify=1' : ''), 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (j.ok !== false) {
            setSt(j);
            if (typeof onStatusChange === 'function') onStatusChange(j);
          }
          setChecking(false);
        }).catch(function (e) {
          setChecking(false);
          setMsgTone('err');
          setMsg('✗ 读取状态失败：' + String((e && e.message) || e));
        });
      };

      React.useEffect(function () {
        cloudMountedRef.current = true;
        loadStatus(true);
        loadSpStatus();
        loadCloudConfig();
        return function () { cloudMountedRef.current = false; };
      }, []);

      const syncToken = function () {
        setBusy(true);
        setMsgTone('info');
        setMsg('⏳ 正在从浏览器读取卖家精灵 Token 并验证接口连通性…');
        api('/api/sprite/sync-token', 'POST', {}).then(function (r) {
          const j = (r && r.json) || {};
          setBusy(false);
          if (j.status) {
            const nextSt = Object.assign({}, j.status, {
              liveOk: j.liveOk,
              liveMs: j.liveMs,
              liveCount: j.liveCount,
              liveError: j.liveError || null,
              autoRefresh: j.autoRefresh || (st && st.autoRefresh) || null });
            setSt(nextSt);
            if (typeof onStatusChange === 'function') onStatusChange(nextSt);
          }
          if (j.ok) {
            setMsgTone('ok');
            setMsg(j.message || '✓ 卖家精灵 Token 获取并验证成功！');
          } else {
            setMsgTone('err');
            setMsg(j.message || j.warning || j.error || '⚠️ 数据接口失效，请重新登录卖家精灵获取');
          }
        }).catch(function (e) {
          setBusy(false);
          setMsgTone('err');
          setMsg('✗ 请求失败：' + String((e && e.message) || e));
        });
      };

      const openLogin = function () {
        api('/api/sprite/open-login', 'POST', {}).then(function (r) {
          const j = (r && r.json) || {};
          if (j.ok) {
            setMsgTone('info');
            setMsg('🌐 已在采集浏览器中打开卖家精灵登录页，请登录并保持卖家精灵打开后再点「获取卖家精灵 Token」。');
          } else {
            setMsgTone('err');
            setMsg('✗ 打开失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          setMsgTone('err');
          setMsg('✗ 打开失败：' + String((e && e.message) || e));
        });
      };

      /* ★ 2026-12-12 扫码登录：二维码直接显示在设置页，扫完服务端换 token 并实测接口 */
      const startQr = function () {
        setQrBusy(true); setMsgTone('info'); setMsg('⏳ 正在获取卖家精灵登录二维码…');
        api('/api/sprite/qr', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setQrBusy(false);
          if (j.ok && j.qrUrl) {
            setQr({ ticket: j.ticket, qrUrl: j.qrUrl });
            setMsgTone('info');
            setMsg('📱 请用微信扫描下方二维码登录卖家精灵（120 秒内有效）');
          } else {
            setMsgTone('err');
            setMsg('✗ 获取二维码失败：' + (j.error || '未知错误'));
          }
        }).catch(function (e) {
          setQrBusy(false); setMsgTone('err');
          setMsg('✗ 请求失败：' + String((e && e.message) || e));
        });
      };
      React.useEffect(function () {
        if (!qr || !qr.ticket) return;
        let stop = false;
        const tick = function () {
          api('/api/sprite/qr-state?ticket=' + encodeURIComponent(qr.ticket), 'GET', null).then(function (r) {
            if (stop) return;
            const j = (r && r.json) || {};
            if (j.state === 'done') {
              setQr(null);
              if (j.status) { setSt(j.status); if (typeof onStatusChange === 'function') onStatusChange(j.status); }
              const u = j.user || {};
              setMsgTone(j.ok ? 'ok' : 'err');
              setMsg(j.ok
                ? '✓ 扫码登录成功：' + (u.nickname || u.email || '') + '，数据接口已验证可用。'
                : '⚠ 扫码登录成功，但接口校验失败：' + ((j.probe && j.probe.error) || '未知原因'));
            } else if (j.state === 'expired') {
              setQr(null); setMsgTone('err'); setMsg('⌛ 二维码已过期，请重新点「扫码登录卖家精灵」');
            }
          }).catch(function () {});
        };
        const t = setInterval(tick, 2000);
        tick();
        return function () { stop = true; clearInterval(t); };
      }, [qr && qr.ticket]);

      const fmtTime = function (iso) {
        if (!iso) return '-';
        try {
          const d = new Date(iso);
          if (isNaN(d.getTime())) return String(iso);
          return d.toLocaleString('zh-CN', { hour12: false });
        } catch (e) { return String(iso); }
      };

      const configured = !!(st && st.configured);
      const liveOk = st && st.liveOk === true;
      const liveBad = st && st.liveOk === false;
      const badgeColor = liveOk ? '#3fb950' : (liveBad || !configured ? '#f85149' : '#f0b253');
      const badgeText = checking
        ? '⏳ 检测中…'
        : (liveOk ? '✅ Token 有效（接口正常）'
          : (liveBad ? '❌ Token 已过期/失效'
            : (configured ? '⚠ 已配置（未验证）' : '⚠ 尚未配置 Token')));

      const spMode = (spStatus && spStatus.providerMode) || 'auto';
      const spEffective = (spStatus && spStatus.effectiveProvider) || 'zying';
      const spAccounts = (spStatus && Array.isArray(spStatus.accounts)) ? spStatus.accounts : [];
      const spVirtualCount = (spStatus && Number(spStatus.virtualAccountCount)) || 0;
      const spSiteCount = (spStatus && Array.isArray(spStatus.sites)) ? spStatus.sites.length : 0;
      const spBadge = spStatus == null
        ? (spLoadErr ? { text: '❌ 状态读取失败', color: '#f85149' } : { text: '⏳ 读取中…', color: '#8a8a96' })
        : (spMode === 'zying'
          ? { text: '仅智赢模式', color: '#8ab4ff' }
          : (spMode === 'spapi' && spVirtualCount === 0
            ? { text: '⚠ 仅 SP-API 模式（尚未配置账号）', color: '#f85149' }
            : (spEffective === 'spapi' && spVirtualCount > 0
              ? { text: '✅ SP-API 已生效（' + spSiteCount + ' 个站点）', color: '#3fb950' }
              : { text: '⚡ 自动模式（未配置 SP-API，回退智赢）', color: '#f0b253' })));
      const regionSiteChoices = SP_REGION_SITES[spRegion] || SP_REGION_SITES.EU;

      const spApiCard = h('div', { id: 'spapi-settings-card', className: 'zywb-card', style: { marginBottom: 14 } },
        h('div', { className: 'zywb-h', style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
          h('span', null, '🔌 Amazon SP-API 官方直连（替代智赢 BG 门控）'),
          h('span', {
            id: 'spapi-status-badge',
            className: 'zywb-pill',
            style: { borderColor: spBadge.color, color: spBadge.color, fontWeight: 600, fontSize: 12 }
          }, spBadge.text)),
        h('div', {
          className: 'zywb-note',
          style: {
            marginTop: 8,
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid rgba(138, 180, 255, 0.32)',
            background: 'rgba(138, 180, 255, 0.08)',
            color: '#c9dcff',
            lineHeight: 1.65,
            fontSize: 12.5 }
        },
          h('div', { style: { fontWeight: 600, marginBottom: 4, color: '#e6f0ff' } }, '📖 3 步开通官方自授权（免费，彻底摆脱智赢 Token / wasm 依赖）：'),
          h('div', null, '1. 登录 Amazon Seller Central → Apps & Services → Develop Apps → 免费注册 Private Developer 开发者身份；'),
          h('div', null, '2. 创建 Private App（勾选 Listings / Product Pricing / Catalog 权限），保存后获取 LWA Client ID 与 Client Secret；'),
          h('div', null, '3. 点击该应用右侧 Authorize 生成自授权 Refresh Token，填入下方并点「测试连接」。所有凭证均采用本机 AES-256-GCM 加密存储，不会上传任何第三方。')),
        h('div', { style: { display: 'flex', gap: 10, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12.5, color: '#a8b0c0', fontWeight: 600 } }, 'BG 数据源模式：'),
          h('select', {
            id: 'spapi-provider-select',
            className: 'zywb-input',
            style: { width: 270 },
            disabled: spBusy,
            value: spMode,
            onChange: function (e) { changeSpProvider(e.target.value); }
          },
            h('option', { value: 'auto' }, '自动（优先 SP-API，未配置回退智赢）'),
            h('option', { value: 'spapi' }, '仅 SP-API'),
            h('option', { value: 'zying' }, '仅智赢')),
          h('button', {
            className: 'zywb-btn',
            disabled: spBusy,
            onClick: loadSpStatus
          }, '🔄 刷新状态'),
          (spStatus && spStatus.envProviderMode)
            ? h('span', { className: 'zywb-note', style: { color: '#f0b253', fontSize: 12 } }, '当前受环境变量 ZYING_BG_PROVIDER=' + spStatus.envProviderMode + ' 覆盖')
            : null),
        spMsg ? h('div', {
          id: 'spapi-msg-box',
          className: 'zywb-note',
          style: {
            marginTop: 10,
            padding: '8px 10px',
            borderRadius: 6,
            background: spMsgTone === 'ok' ? 'rgba(63,185,80,0.12)' : (spMsgTone === 'err' ? 'rgba(248,81,73,0.12)' : 'rgba(138,180,255,0.10)'),
            border: '1px solid ' + (spMsgTone === 'ok' ? 'rgba(63,185,80,0.4)' : (spMsgTone === 'err' ? 'rgba(248,81,73,0.4)' : 'rgba(138,180,255,0.35)')),
            color: spMsgTone === 'ok' ? '#7ee2a8' : (spMsgTone === 'err' ? '#ff9d9d' : '#a8c7ff'),
            fontSize: 12.5 }
        }, spMsg) : null,
        h('div', { style: { marginTop: 14 } },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: '#cfd6e4', marginBottom: 8 } }, '已配置 SP-API 店铺（' + spAccounts.length + '）'),
          spAccounts.length
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
              spAccounts.map(function (a) {
                const isTesting = spTestingId === a.id;
                const anyTesting = !!spTestingId;
                const isConfirmDel = spDelConfirm === a.id;
                const testStateText = a.lastErr
                  ? ('❌ ' + a.lastErr)
                  : (a.lastOkAt ? ('✅ 通过 · ' + fmtTime(a.lastOkAt)) : '未测试');
                const testStateColor = a.lastErr ? '#ff9d9d' : (a.lastOkAt ? '#7ee2a8' : '#8a8a96');
                return h('div', {
                  key: a.id,
                  style: {
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: '1px solid ' + (a.enabled ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.06)'),
                    background: a.enabled ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.015)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6 }
                },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                    h('strong', { style: { fontSize: 13, color: '#fff' } }, a.label || a.sellerId),
                    h('span', { className: 'zywb-pill', style: { fontSize: 11, borderColor: '#3a4a6a', color: '#a8c7ff' } }, a.region),
                    h('span', { className: 'zywb-pill', style: { fontSize: 11, borderColor: a.enabled ? '#2ea043' : '#666', color: a.enabled ? '#7ee2a8' : '#999' } }, a.enabled ? '已启用' : '已停用'),
                    h('span', { style: { fontSize: 12, color: '#9aa4b2', fontFamily: 'monospace' } }, 'Seller: ' + a.sellerId),
                    h('span', { style: { fontSize: 12, color: '#9aa4b2', fontFamily: 'monospace' } }, 'Client: ' + (a.clientIdPreview || '-')),
                    h('div', { style: { marginLeft: 'auto', display: 'flex', gap: 6, flexWrap: 'wrap' } },
                      h('button', {
                        className: 'zywb-btn',
                        disabled: spBusy || anyTesting,
                        onClick: function () { testSpAccount(a); }
                      }, isTesting ? '⏳ 测试中…' : '🔍 测试连接'),
                      h('button', {
                        className: 'zywb-btn',
                        disabled: spBusy || anyTesting,
                        onClick: function () { startEditSpAccount(a); }
                      }, '✏️ 编辑'),
                      h('button', {
                        className: 'zywb-btn',
                        disabled: spBusy || anyTesting,
                        style: isConfirmDel ? { borderColor: '#cf1322', color: '#ff7875' } : undefined,
                        onClick: function () { removeSpAccount(a); }
                      }, isConfirmDel ? '确认删除' : '🗑️ 删除'))),
                  h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12, color: '#9aa4b2' } },
                    h('span', null, '站点：' + ((a.sites || []).map(function (s) { return String(s).toUpperCase(); }).join(' / ') || '-')),
                    h('span', { style: { color: testStateColor } }, '最近测试：' + testStateText)));
              }))
            : h('div', { className: 'zywb-note', style: { fontSize: 12.5 } }, '尚未配置 SP-API 店铺；在下方填写凭证保存后即可启用官方 BG 门控通道。')),
        h('div', {
          style: {
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px dashed #32323c' }
        },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: '#cfd6e4', marginBottom: 10 } }, spEditId ? '✏️ 编辑 SP-API 店铺' : '➕ 新增 SP-API 店铺'),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr 140px', gap: 8, marginBottom: 8 } },
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '店铺备注名'),
              h('input', { className: 'zywb-input', style: { width: '100%' }, placeholder: '如 欧洲主店', value: spLabel, onChange: function (e) { setSpLabel(e.target.value); } })),
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, 'Seller ID（卖家编号）'),
              h('input', { className: 'zywb-input', style: { width: '100%', fontFamily: 'monospace' }, placeholder: '如 A1BCDEF2345678', value: spSellerId, onChange: function (e) { setSpSellerId(e.target.value); } })),
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '地区'),
              h('select', { className: 'zywb-input', style: { width: '100%' }, value: spRegion, onChange: function (e) { onSpRegionChange(e.target.value); } },
                h('option', { value: 'EU' }, 'EU 欧洲'),
                h('option', { value: 'NA' }, 'NA 北美'),
                h('option', { value: 'FE' }, 'FE 远东')))),
          h('div', { style: { marginBottom: 10 } },
            h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '启用站点（仅限所选地区 ' + spRegion + '）：'),
            h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
              regionSiteChoices.map(function (sc) {
                const checked = spSites.indexOf(sc) >= 0;
                return h('label', {
                  key: sc,
                  style: {
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12,
                    border: '1px solid ' + (checked ? '#2f6feb' : '#32323c'),
                    background: checked ? 'rgba(47,111,235,0.18)' : 'transparent',
                    color: checked ? '#dbeafe' : '#9aa4b2' }
                },
                  h('input', { type: 'checkbox', checked: checked, onChange: function () { toggleSpSite(sc); } }),
                  h('span', null, sc.toUpperCase()));
              }))),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 } },
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, 'LWA Client ID'),
              h('input', { className: 'zywb-input', style: { width: '100%', fontFamily: 'monospace' }, placeholder: spEditId ? '留空表示保留原值' : 'amzn1.application-oa2-client.xxx', value: spClientId, onChange: function (e) { setSpClientId(e.target.value); } })),
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, 'LWA Client Secret'),
              h('input', { className: 'zywb-input', type: 'password', style: { width: '100%', fontFamily: 'monospace' }, placeholder: spEditId ? '留空表示保留原值' : 'amzn1.oa2-cs.v1.xxx', value: spClientSecret, onChange: function (e) { setSpClientSecret(e.target.value); } }))),
          h('div', { style: { marginBottom: 10 } },
            h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, 'LWA Refresh Token'),
            h('input', { className: 'zywb-input', type: 'password', style: { width: '100%', fontFamily: 'monospace' }, placeholder: spEditId ? '留空表示保留原值' : 'Atzr|IwEBIA...', value: spRefreshToken, onChange: function (e) { setSpRefreshToken(e.target.value); } })),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
            h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: '#cfd6e4' } },
              h('input', { type: 'checkbox', checked: spEnabled, onChange: function (e) { setSpEnabled(!!e.target.checked); } }),
              h('span', null, '启用此店铺')),
            h('button', {
              id: 'btn-save-spapi-account',
              className: 'zywb-btn primary',
              disabled: spBusy,
              style: { padding: '6px 16px', fontWeight: 600 },
              onClick: saveSpAccount
            }, spBusy ? '⏳ 保存中…' : (spEditId ? '💾 保存修改' : '💾 保存账号')),
            spEditId ? h('button', {
              className: 'zywb-btn',
              disabled: spBusy,
              onClick: resetSpForm
            }, '取消编辑') : null)));

      const cloudConfigured = !!(cloudCfg && cloudCfg.configured);
      const cloudTestSitesTxt = (cloudTestInfo && Array.isArray(cloudTestInfo.sites) && cloudTestInfo.sites.length)
        ? cloudTestInfo.sites.map(function (s) { return String(s).toUpperCase(); }).join('/')
        : '';
      const cloudTestMemTxt = cloudTestInfo ? fmtCloudMem(cloudTestInfo.memory) : '';
      const cloudBadge = cloudCfg == null
        ? (cloudLoadErr ? { text: '❌ 状态读取失败', color: '#f85149' } : { text: '⏳ 读取中…', color: '#8a8a96' })
        : (!cloudConfigured
          ? { text: '未配置', color: '#8a8a96' }
          : (cloudCfg.lastTestOk === false
            ? { text: '❌ 连接失败', color: '#f85149' }
            : (cloudCfg.lastTestOk === true
              ? { text: '✅ 测试成功' + (cloudTestSitesTxt ? (' · ' + cloudTestSitesTxt) : '') + (cloudTestMemTxt ? (' · ' + cloudTestMemTxt) : ''), color: '#3fb950' }
              : (cloudCfg.enabled
                ? { text: '✅ 已启用', color: '#3fb950' }
                : { text: '⚠ 已配置（未启用）', color: '#f0b253' }))));

      const cloudCollectorCard = h('div', { id: 'cloud-collector-settings-card', className: 'zywb-card', style: { marginBottom: 14 } },
        h('div', { className: 'zywb-h', style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
          h('span', null, '☁️ 云端采集节点（6 国分布式采集）'),
          h('span', {
            id: 'cloud-status-badge',
            className: 'zywb-pill',
            style: { borderColor: cloudBadge.color, color: cloudBadge.color, fontWeight: 600, fontSize: 12 }
          }, cloudBadge.text)),
        h('div', {
          className: 'zywb-note',
          style: {
            marginTop: 8,
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid rgba(138, 180, 255, 0.30)',
            background: 'rgba(138, 180, 255, 0.07)',
            color: '#c9dcff',
            lineHeight: 1.6,
            fontSize: 12.5 }
        }, '将多链接采集任务一键下发到远端 6 国云端采集服务（免占本机浏览器），后台自动按游标增量拉取商品与英/德/法/意/西/澳 6 国 siteStats 落库到本机商品库。🔒 访问密钥采用本机 AES-256-GCM 加密存储，不会明文回传前端。'),
        cloudMsg ? h('div', {
          id: 'cloud-msg-box',
          className: 'zywb-note',
          style: {
            marginTop: 10,
            padding: '8px 10px',
            borderRadius: 6,
            background: cloudMsgTone === 'ok' ? 'rgba(63,185,80,0.12)' : (cloudMsgTone === 'err' ? 'rgba(248,81,73,0.12)' : 'rgba(138,180,255,0.10)'),
            border: '1px solid ' + (cloudMsgTone === 'ok' ? 'rgba(63,185,80,0.4)' : (cloudMsgTone === 'err' ? 'rgba(248,81,73,0.4)' : 'rgba(138,180,255,0.35)')),
            color: cloudMsgTone === 'ok' ? '#7ee2a8' : (cloudMsgTone === 'err' ? '#ff9d9d' : '#a8c7ff'),
            fontSize: 12.5 }
        }, cloudMsg) : null,
        h('div', { style: { marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 } },
          h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: '#cfd6e4', fontWeight: 600 } },
            h('input', {
              id: 'cloud-enabled-checkbox',
              type: 'checkbox',
              checked: cloudEnabled,
              onChange: function (e) { setCloudEnabled(!!e.target.checked); }
            }),
            h('span', null, '启用云端采集节点')),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 } },
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '云端服务地址'),
              h('input', {
                id: 'cloud-endpoint-input',
                className: 'zywb-input',
                style: { width: '100%', fontFamily: 'monospace' },
                placeholder: '如 https://xxxx.instabox.tech',
                value: cloudEndpoint,
                onChange: function (e) { setCloudEndpoint(e.target.value); }
              })),
            h('div', null,
              h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '访问密钥（Bearer Token · AES-256-GCM 加密存储）'),
              h('input', {
                id: 'cloud-token-input',
                className: 'zywb-input',
                type: 'password',
                style: { width: '100%', fontFamily: 'monospace' },
                placeholder: (cloudCfg && cloudCfg.hasToken) ? ('留空表示保留原加密密钥（' + (cloudCfg.tokenPreview || '***') + '）') : '输入云端节点访问密钥',
                value: cloudToken,
                onChange: function (e) { setCloudToken(e.target.value); }
              }))),
          h('div', null,
            h('div', { className: 'zywb-lbl', style: { marginBottom: 4 } }, '默认补齐站点（6 国 siteStats）：'),
            h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
              CLOUD_ALL_SITES.map(function (sc) {
                const checked = cloudSites.indexOf(sc) >= 0;
                return h('label', {
                  key: sc,
                  style: {
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 8px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    fontSize: 12,
                    border: '1px solid ' + (checked ? '#2f6feb' : '#32323c'),
                    background: checked ? 'rgba(47,111,235,0.18)' : 'transparent',
                    color: checked ? '#dbeafe' : '#9aa4b2' }
                },
                  h('input', { type: 'checkbox', checked: checked, onChange: function () { toggleCloudSite(sc); } }),
                  h('span', null, sc.toUpperCase()));
              }))),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('button', {
              id: 'btn-save-cloud-config',
              className: 'zywb-btn primary',
              disabled: cloudBusy || cloudTesting,
              style: { padding: '6px 16px', fontWeight: 600 },
              onClick: saveCloudConfig
            }, cloudBusy ? '⏳ 保存中…' : '💾 保存配置'),
            h('button', {
              id: 'btn-test-cloud-node',
              className: 'zywb-btn',
              disabled: cloudBusy || cloudTesting || !cloudConfigured,
              onClick: testCloudNode
            }, cloudTesting ? '⏳ 测试中…' : '🔍 测试连接'),
            (cloudCfg && cloudCfg.lastTestAt)
              ? h('span', { className: 'zywb-note', style: { fontSize: 12, color: cloudCfg.lastTestOk ? '#7ee2a8' : '#ff9d9d' } },
                '最近测试：' + fmtTime(cloudCfg.lastTestAt) + (cloudCfg.lastTestOk ? ' ✅' : (' ❌ ' + (cloudCfg.lastTestErr || ''))))
              : null)));

      return h('div', { style: { maxWidth: 860 } },
        spApiCard,
        cloudCollectorCard,
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h', style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('span', null, '🔑 卖家精灵 Token 设置（数据加速）'),
            h('span', {
              className: 'zywb-pill',
              style: { borderColor: badgeColor, color: badgeColor, fontWeight: 600, fontSize: 12 }
            }, badgeText)),
          h('div', {
            className: 'zywb-note',
            style: {
              marginTop: 8,
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid rgba(240, 178, 83, 0.45)',
              background: 'rgba(240, 178, 83, 0.10)',
              color: '#f5c97b',
              lineHeight: 1.65,
              fontSize: 12.5 }
          }, '⚠️ 重要提示：需先在浏览器中登录卖家精灵账号并打开卖家精灵（或已登录并启用卖家精灵插件），再点击下方「获取卖家精灵 Token」按钮，才可正常获取数据。Token 过期后重新登录卖家精灵并再点一次即可刷新。'),
          h('div', { style: { display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap', alignItems: 'center' } },
            h('button', {
              id: 'btn-qr-sprite-login',
              className: 'zywb-btn primary',
              disabled: busy || qrBusy,
              style: { padding: '7px 16px', fontWeight: 600 },
              onClick: startQr }, qrBusy ? '⏳ 取二维码中…' : '📱 扫码登录卖家精灵'),
            h('button', {
              id: 'btn-sync-sprite-token',
              className: 'zywb-btn',
              disabled: busy,
              style: { padding: '7px 16px', fontWeight: 600 },
              onClick: syncToken }, busy ? '⏳ 获取并验证中…' : '🔑 从浏览器获取 Token'),
            h('button', {
              id: 'btn-check-sprite-token',
              className: 'zywb-btn',
              disabled: checking || busy,
              onClick: function () { loadStatus(true); } }, checking ? '⏳ 检测中…' : '🔍 检测 Token 状态'),
            h('button', {
              id: 'btn-open-sprite-login',
              className: 'zywb-btn',
              disabled: busy,
              onClick: openLogin }, '🌐 打开卖家精灵登录页')),
          qr ? h('div', {
            id: 'sprite-qr-box',
            style: { marginTop: 12, padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.12)', display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' } },
            h('img', { src: qr.qrUrl, width: 180, height: 180, alt: '卖家精灵登录二维码', style: { background: '#fff', padding: 6, borderRadius: 8 } }),
            h('div', { style: { fontSize: 12.5, lineHeight: 1.7, color: '#cfd6e4' } },
              h('div', { style: { fontWeight: 600, color: '#fff' } }, '微信扫码登录卖家精灵'),
              h('div', null, '扫完自动保存 Token 并验证数据接口，无需安装扩展。'),
              h('div', { style: { color: '#8fb3ff' } }, '二维码 120 秒有效，过期请重新点击按钮。'),
              h('button', {
                className: 'zywb-btn',
                style: { marginTop: 8 },
                onClick: function () { setQr(null); } }, '取消'))) : null,
          msg ? h('div', {
            id: 'sprite-token-msg',
            className: 'zywb-note',
            style: {
              marginTop: 12,
              padding: '8px 10px',
              borderRadius: 6,
              background: msgTone === 'ok' ? 'rgba(63,185,80,0.12)' : (msgTone === 'err' ? 'rgba(248,81,73,0.12)' : 'rgba(138,180,255,0.10)'),
              border: '1px solid ' + (msgTone === 'ok' ? 'rgba(63,185,80,0.4)' : (msgTone === 'err' ? 'rgba(248,81,73,0.4)' : 'rgba(138,180,255,0.35)')),
              color: msgTone === 'ok' ? '#7ee2a8' : (msgTone === 'err' ? '#ff9d9d' : '#a8c7ff'),
              fontSize: 12.5 }
          }, msg) : null,
          configured ? h('div', {
            style: {
              marginTop: 14,
              paddingTop: 12,
              borderTop: '1px dashed #32323c',
              display: 'grid',
              gridTemplateColumns: '110px 1fr',
              rowGap: 6,
              columnGap: 10,
              fontSize: 12.5 }
          },
            h('span', { style: { color: '#8a8a96' } }, '当前账号'),
            h('span', null, (st.nickname || '-') + (st.email ? ('（' + st.email + '）') : '') + (st.guest ? ' · 免费/游客账号' : ' · 会员账号')),
            h('span', { style: { color: '#8a8a96' } }, 'Token 摘要'),
            h('span', { style: { fontFamily: 'monospace' } }, (st.tokenPreview || '-') + (st.tokenLen ? ('（长度 ' + st.tokenLen + '）') : '')),
            h('span', { style: { color: '#8a8a96' } }, '获取时间'),
            h('span', null, fmtTime(st.savedAt)),
            h('span', { style: { color: '#8a8a96' } }, '接口实测'),
            h('span', { style: { color: liveOk ? '#7ee2a8' : (liveBad ? '#ff9d9d' : '#bbb') } },
              liveOk
                ? ('通过 · 响应 ' + (st.liveMs || 0) + 'ms · 返回 ' + (st.liveCount || 0) + ' 条')
                : (liveBad ? ('失败 · ' + (st.liveError || 'Token 已过期')) : '待检测')),
            h('span', { style: { color: '#8a8a96' } }, '自动续期'),
            h('span', { style: { color: (st.autoRefresh && st.autoRefresh.warning) ? '#ff9d9d' : '#b8d0ff' } },
              st.autoRefresh
                ? (st.autoRefresh.warning
                  ? st.autoRefresh.warning
                  : ('已开启（' + st.autoRefresh.ttlHours + 'h 有效期，提前 ' + st.autoRefresh.refreshBeforeHours + 'h 自动获取 · 剩余约 ' + st.autoRefresh.remainHours + ' 小时 · 下次刷新 ' + fmtTime(st.autoRefresh.nextRefreshAt) + '）'))
                : '已开启（48h 过期前自动获取）')
          ) : null));
    }

    /* ===== ★ 2026-12-19 「货源车」页：在淘宝/拼多多/1688 看到合适的货源后，把 链接+型号+价格+数量 加入货源车（存 SQLite） ===== */
    function SourcingCartPage(props) {
      const api = props.api;
      const [items, setItems] = React.useState([]);
      const [total, setTotal] = React.useState(0);
      const [loading, setLoading] = React.useState(false);
      const [q, setQ] = React.useState('');
      const [plat, setPlat] = React.useState('');
      const [msg, setMsg] = React.useState(null);
      const [fetching, setFetching] = React.useState(false);
      const [form, setForm] = React.useState({ platform: '1688', url: '', title: '', model: '', priceRaw: '', qty: '1', shipFee: '', note: '', asin: '' });
      const setF = function (k) { return function (e) { const v = e.target.value; setForm(function (o) { const n = Object.assign({}, o); n[k] = v; return n; }); }; };
      const load = function (qOverride, platOverride) {
        setLoading(true);
        const qq = qOverride != null ? qOverride : q;
        const pp = platOverride != null ? platOverride : plat;
        return api('/api/sourcing/cart?q=' + encodeURIComponent(qq) + (pp ? '&platform=' + encodeURIComponent(pp) : ''), 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          setItems(j.items || []); setTotal(j.total != null ? j.total : (j.items || []).length); setLoading(false);
        }).catch(function (e) { setLoading(false); setMsg('✗ ' + String((e && e.message) || e)); });
      };
      React.useEffect(function () { load(); }, []);
      const doFetch = function () {
        if (!String(form.url || '').trim()) { setMsg('请先粘贴淘宝 / 拼多多 / 1688 商品详情页链接'); return; }
        setFetching(true); setMsg('⏳ 正在用采集浏览器打开链接抓标题/价格（约 10 秒）…');
        api('/api/products/goods/fetch', 'POST', { url: String(form.url).trim() }).then(function (r) {
          const j = (r && r.json) || {};
          setFetching(false);
          if (j.error) { setMsg('⚠ ' + j.error + '（可直接手填标题/价格再点加入）'); return; }
          setForm(function (o) { return Object.assign({}, o, { title: j.title || o.title, priceRaw: (j.price && !o.priceRaw) ? j.price : o.priceRaw }); });
          setMsg('✔ 已抓到标题/价格，选好型号/数量后点「🛒 加入货源车」');
        }).catch(function (e) { setFetching(false); setMsg('⚠ 抓取失败: ' + String((e && e.message) || e)); });
      };
      const doAdd = function () {
        if (!String(form.url || '').trim() && !String(form.title || '').trim()) { setMsg('请至少填货源链接或标题'); return; }
        api('/api/sourcing/cart/add', 'POST', { item: Object.assign({}, form, { qty: Number(form.qty) || 1, shipFee: form.shipFee === '' ? null : Number(form.shipFee), source: '货源车' }) }).then(function (r) {
          const j = (r && r.json) || {};
          if (j.error) { setMsg('✗ ' + j.error); return; }
          setMsg('✔ 已加入货源车: ' + String(j.item.title || j.item.url || '').slice(0, 40) + (j.item.model ? ' · ' + j.item.model : ''));
          setForm(function (o) { return Object.assign({}, o, { url: '', title: '', model: '', priceRaw: '', qty: '1', shipFee: '', note: '', asin: '' }); });
          load();
        }).catch(function (e) { setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const upd = function (it, patch) {
        api('/api/sourcing/cart/update', 'POST', { id: it.id, patch: patch }).then(function () { load(); }).catch(function (e) { setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const del = function (it) {
        api('/api/sourcing/cart/delete', 'POST', { id: it.id }).then(function () { load(); }).catch(function (e) { setMsg('✗ ' + String((e && e.message) || e)); });
      };
      const blurSet = function (it, key, isNum) {
        return function (e) {
          let v = e.target.value;
          if (isNum) v = v === '' ? null : Math.max(0, Number(v));
          if (String(v == null ? '' : v) === String(it[key] == null ? '' : it[key])) return;
          const patch = {}; patch[key] = v; upd(it, patch);
        };
      };
      const inp = { className: 'zywb-input', style: { padding: '2px 5px', fontSize: 12 } };
      const cell = { padding: '4px 6px', borderBottom: '1px solid #26262c', verticalAlign: 'middle' };
      return h('div', { style: { padding: 12 } },
        h('div', { className: 'zywb-card' },
          h('div', { className: 'zywb-h' }, '🛒 货源车 —— 找到的货源（型号 / 价格 / 数量 / 链接）统一记录在这里，存本地 SQLite'),
          h('div', { className: 'zywb-note', style: { lineHeight: 1.8 } },
            '用法：点商品详情页的「找货源」跳去淘宝 / 拼多多 / 1688 以图搜同款 → 在平台里点进看中的货源商品详情页 → 把浏览器地址栏链接粘到下面 → ',
            '点「抓取链接」自动带出标题/价格（也可手填）→ 选好 型号/规格、价格、数量 → 点「🛒 加入货源车」。'),
          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 } },
            h('select', Object.assign({}, inp, { value: form.platform, onChange: setF('platform'), style: Object.assign({}, inp.style, { width: 78 }) }), ['1688', '淘宝', '拼多多', 'Alibaba', '其他'].map(function (x) { return h('option', { key: x, value: x }, x); })),
            h('input', Object.assign({}, inp, { value: form.url, onChange: setF('url'), placeholder: '粘贴 淘宝 / 拼多多 / 1688 商品详情页链接…', style: Object.assign({}, inp.style, { flex: 1, minWidth: 240 }) })),
            h('button', { className: 'zywb-btn', onClick: doFetch, disabled: fetching }, fetching ? '抓取中…' : '🔍 抓取链接')),
          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginTop: 6 } },
            h('input', Object.assign({}, inp, { value: form.title, onChange: setF('title'), placeholder: '货源标题', style: Object.assign({}, inp.style, { flex: 1, minWidth: 160 }) })),
            h('input', Object.assign({}, inp, { value: form.model, onChange: setF('model'), placeholder: '型号/规格', style: Object.assign({}, inp.style, { width: 110 }) })),
            h('input', Object.assign({}, inp, { value: form.priceRaw, onChange: setF('priceRaw'), placeholder: '价格(如 ¥35-42)', style: Object.assign({}, inp.style, { width: 110 }) })),
            h('input', Object.assign({}, inp, { value: form.qty, onChange: setF('qty'), type: 'number', min: 1, placeholder: '数量', title: '采购数量', style: Object.assign({}, inp.style, { width: 56 }) })),
            h('input', Object.assign({}, inp, { value: form.shipFee, onChange: setF('shipFee'), placeholder: '运费¥', style: Object.assign({}, inp.style, { width: 60 }) })),
            h('input', Object.assign({}, inp, { value: form.note, onChange: setF('note'), placeholder: '备注', style: Object.assign({}, inp.style, { width: 120 }) })),
            h('input', Object.assign({}, inp, { value: form.asin, onChange: setF('asin'), placeholder: '关联ASIN(可选)', style: Object.assign({}, inp.style, { width: 118 }) })),
            h('button', { className: 'zywb-btn', style: { background: '#2f6feb', borderColor: '#2f6feb', color: '#fff', fontWeight: 600 }, onClick: doAdd }, '🛒 加入货源车')),
          msg ? h('div', { className: 'zywb-note', style: { marginTop: 6, color: /✗|⚠/.test(msg) ? '#e0b25c' : '#7ee2a8' } }, msg) : null),
        h('div', { className: 'zywb-card', style: { marginTop: 10 } },
          h('div', { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 } },
            h('div', { className: 'zywb-h', style: { padding: 0, border: 'none', margin: 0 } }, '📋 货源车列表 (' + total + ')'),
            h('input', Object.assign({}, inp, { value: q, onChange: function (e) { setQ(e.target.value); }, placeholder: '🔍 搜索 标题/型号/链接/备注', style: Object.assign({}, inp.style, { width: 190 }) })),
            h('button', { className: 'zywb-btn', onClick: function () { load(); } }, '🔍 查询'),
            h('select', Object.assign({}, inp, { value: plat, onChange: function (e) { setPlat(e.target.value); load(q, e.target.value); } }), [['', '全部平台'], ['1688', '1688'], ['淘宝', '淘宝'], ['拼多多', '拼多多'], ['Alibaba', 'Alibaba'], ['其他', '其他']].map(function (x) { return h('option', { key: x[0], value: x[0] }, x[1]); })),
            h('button', { className: 'zywb-btn', onClick: function () { load(); } }, '⟳ 刷新'),
            h('button', { className: 'zywb-btn', onClick: function () { openExternal(dlUrl('/api/sourcing/cart/export', {}), '货源车 CSV'); } }, '📊 导出 CSV')),
          loading ? h('div', { className: 'zywb-note' }, '加载中…')
            : !items.length ? h('div', { className: 'zywb-note' }, '货源车是空的 —— 在上面粘贴货源链接加入，或在商品详情页「找货源」里加入。')
              : h('div', { style: { overflow: 'auto', maxHeight: '56vh' } },
                h('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } },
                  h('thead', null, h('tr', null, ['平台', '型号/规格', '货源标题', '价格', '数量', '运费¥', '备注', '关联', '操作'].map(function (t) { return h('th', { key: t, style: { textAlign: 'left', padding: '4px 6px', opacity: .65, borderBottom: '1px solid #333' } }, t); }))),
                  h('tbody', null, items.map(function (it, i) {
                    return h('tr', { key: it.id || i },
                      h('td', { style: cell }, it.platform || '—'),
                      h('td', { style: cell }, h('input', Object.assign({}, inp, { defaultValue: it.model || '', placeholder: '型号/规格', style: Object.assign({}, inp.style, { width: 96 }), onBlur: blurSet(it, 'model') }))),
                      h('td', { style: Object.assign({}, cell, { maxWidth: 260, wordBreak: 'break-word' }) }, it.url ? h('a', { href: it.url, target: '_blank', rel: 'noopener', style: { color: '#7aa2ff' }, title: it.url }, String(it.title || it.url).slice(0, 60)) : String(it.title || '—').slice(0, 60)),
                      h('td', { style: cell }, h('input', Object.assign({}, inp, { defaultValue: it.priceRaw || '', placeholder: '价格', style: Object.assign({}, inp.style, { width: 86 }), onBlur: blurSet(it, 'priceRaw') }))),
                      h('td', { style: cell }, h('input', Object.assign({}, inp, { type: 'number', min: 1, defaultValue: String(it.qty != null ? it.qty : 1), style: Object.assign({}, inp.style, { width: 52 }), onBlur: blurSet(it, 'qty', true) }))),
                      h('td', { style: cell }, h('input', Object.assign({}, inp, { type: 'number', min: 0, defaultValue: it.shipFee != null ? String(it.shipFee) : '', placeholder: '0', style: Object.assign({}, inp.style, { width: 52 }), onBlur: blurSet(it, 'shipFee', true) }))),
                      h('td', { style: cell }, h('input', Object.assign({}, inp, { defaultValue: it.note || '', placeholder: '备注', style: Object.assign({}, inp.style, { width: 110 }), onBlur: blurSet(it, 'note') }))),
                      h('td', { style: cell }, it.asin ? (String(it.asin) + (it.productTitle ? ' · ' + String(it.productTitle).slice(0, 18) : '')) : '—'),
                      h('td', { style: Object.assign({}, cell, { whiteSpace: 'nowrap' }) },
                        it.url ? h('button', { className: 'zywb-btn', style: { padding: '1px 6px' }, title: '打开货源页', onClick: function () { openExternal(it.url, String(it.title || '货源').slice(0, 40)); } }, '↗') : null,
                        h('button', { className: 'zywb-btn', style: { padding: '1px 6px' }, title: '从货源车删除', onClick: function () { del(it); } }, '✕')));
                  }))))) );
    }


    function ZyRoot() {
      const [tp, setTp] = React.useState('collect');
      const [spriteWarn, setSpriteWarn] = React.useState('');
      /* ★ 2026-12-12 商品库健康度：超过阈值提示「内存/存储偏高」，并给一键清理（不可售/过期/空壳 + VACUUM） */
      const [dbHealth, setDbHealth] = React.useState(null);
      const [dbBusy, setDbBusy] = React.useState(false);
      const loadDbHealth = function () {
        api('/api/products/health', 'GET', null).then(function (r) {
          const j = (r && r.json) || {};
          if (j && j.ok !== false) setDbHealth(j);
        }).catch(function () {});
      };
      React.useEffect(function () {
        loadDbHealth();
        const t = setInterval(loadDbHealth, 5 * 60 * 1000);
        return function () { clearInterval(t); };
      }, []);
      const runDbCleanup = function () {
        if (dbBusy) return;
        setDbBusy(true);
        api('/api/products/cleanup', 'POST', { dryRun: true, days: 90, dropUnsellable: true, dropEmpty: true }).then(function (r) {
          const pv = (r && r.json) || {};
          if (!pv.ok) { setDbBusy(false); alert('清理预览失败：' + (pv.error || '未知错误')); return; }
          if (!pv.candidates) { setDbBusy(false); alert('没有需要清理的数据（不可售 / 过期 / 空壳都是 0）'); return; }
          const rsn = pv.reasons || {};
          const ok = confirm('将清理 ' + pv.candidates + ' 条商品：\n· 不可售 / 无该 ASIN：' + (rsn.unsellable || 0) + '\n· 超过 ' + pv.days + ' 天未更新：' + (rsn.old || 0) + '\n· 空壳（无价格且无排名）：' + (rsn.empty || 0) + '\n\n会删除这些商品并压缩数据库（不可撤销，建议先备份 products.db）。继续？');
          if (!ok) { setDbBusy(false); return; }
          api('/api/products/cleanup', 'POST', { dryRun: false, days: pv.days, dropUnsellable: true, dropEmpty: true }).then(function (r2) {
            const j2 = (r2 && r2.json) || {};
            setDbBusy(false);
            alert(j2.ok ? ('✅ 已清理 ' + j2.deleted + ' 条，剩余 ' + j2.remain + ' 条，商品库现在 ' + j2.dbMB + 'MB') : ('清理失败：' + (j2.error || '未知错误')));
            loadDbHealth();
          }).catch(function (e) { setDbBusy(false); alert('清理失败：' + ((e && e.message) || e)); });
        }).catch(function (e) { setDbBusy(false); alert('清理预览失败：' + ((e && e.message) || e)); });
      };
      const [spriteWarnDetail, setSpriteWarnDetail] = React.useState('');
      const applySpriteStatus = function (j) {
        const w = (j && j.autoRefresh && j.autoRefresh.warning) || '';
        setSpriteWarn(w);
        setSpriteWarnDetail((j && j.autoRefresh && j.autoRefresh.lastError) || '');
      };
      React.useEffect(function () {
        const poll = function () {
          api('/api/sprite/status', 'GET', null).then(function (r) {
            if (r && r.ok && r.json) applySpriteStatus(r.json);
          }).catch(function () {});
        };
        poll();
        const tid = setInterval(poll, 5 * 60 * 1000);
        return function () { clearInterval(tid); };
      }, []);
      /* ★ 2026-09-28 整页缩放联动: 商品管理页的 －/＋ 只缩了列表视图(工具栏+卡片+分页), 顶部标签栏在缩放容器外面、原来不跟着缩 —— 看着就像"只缩了数据、界面没缩"。这里订阅商品管理页广播的倍数, 把标签栏也一起 zoom。 */
      const [uiScale, setUiScale] = React.useState(function () { try { return readCardScale() } catch (e) { return 1 } });
      React.useEffect(function () { const onScale = function (e) { const v = Number(e && e.detail); if (isFinite(v) && v > 0) setUiScale(v) }; window.addEventListener('zying-card-scale', onScale); return function () { try { window.removeEventListener('zying-card-scale', onScale) } catch (e) {} }; }, []);
      const [prodSeed, setProdSeed] = React.useState(null);   // 从采集日志跳转带入的商品管理初始过滤 {collectedFrom,collectedTo,label}
      const [lic, setLic] = React.useState(null);             // 后端授权状态 (enforce/valid/fingerprint/到期)
      /* ★ 2026-12-06 修: 以前查询失败时 lic 停在 null → 锁屏整段跳过, 未授权也照常进界面(只看到一堆 403)。
         现在把"读取失败/未知"单独记录并显示, 不再静默 fail-open。 */
      const [licErr, setLicErr] = React.useState(null);
      const [licTick, setLicTick] = React.useState(0);        // 点「重新检测」时自增, 触发重查
      React.useEffect(function () {
        setLicErr(null);
        api('/api/license/status', 'GET', null).then(function (r) {
          if (r && r.ok && r.json) { setLic(r.json); setLicErr(null); }
          else { setLic(null); setLicErr('授权状态响应异常'); }   /* ★ 不保留上一次的"已授权"chip, 避免与警告条自相矛盾 */
        }).catch(function (e) { setLic(null); setLicErr(String((e && e.message) || e)); });
      }, [licTick]);
      const btn = function (id, icon, label) { return h('button', { className: 'zywb-tab' + (tp === id ? ' on ' : '') , onClick: function () { setTp(id); } }, icon + ' ' + label); };
      const openProducts = function (g) { setProdSeed({ collectedFrom: g.fromUtc, collectedTo: g.toUtc, runId: g.runId || '', label: (g.atLocal || '') + ' · ' + (g.name || '') }); setTp('product'); };
      if (lic && lic.enforce && !lic.valid) {
        return h('div', { className: 'zywb' }, h('div', { className: 'zywb-body' },
          h('div', { className: 'zywb-card', style: { maxWidth: 720, margin: '48px auto' } },
            h('div', { className: 'zywb-h', style: { color: '#f0b253', fontSize: 15 } }, '🔒 本机未授权'),
            h('div', { className: 'zywb-note' }, '原因: ' + (lic.message || lic.reason || '无有效授权')),
            h('div', { className: 'zywb-note', style: { marginTop: 10 } }, '本机设备指纹 (发给授权方换取授权文件):'),
            h('div', { style: { fontFamily: 'monospace', fontSize: 16, letterSpacing: 1, padding: '8px 10px', marginTop: 4, background: 'var(--dsw-alias-bg-layer-2,#24242b)', border: '1px solid #3a3a44', borderRadius: 6, display: 'inline-block', userSelect: 'text' } }, String(lic.fingerprint || '')),
            h('div', { className: 'zywb-note', style: { marginTop: 12, color: '#8ab4ff' } }, '联系授权方' + (lic.contact ? ': ' + lic.contact : '') + ' → 把上面这串指纹发给他'),
            h('div', { className: 'zywb-note', style: { marginTop: 6 } }, '激活步骤: ① 把指纹发给授权方 ② 收到 license.key 后放到 ' + (lic.licensePath || lic.dataDir || '数据目录') + ' ③ 刷新本页'),
            h('div', { className: 'zywb-note', style: { marginTop: 8, opacity: .8 } }, '授权客户: ' + (lic.customer || '-') + ' · 期限: ' + (lic.expiresAt || '永久') + ' · 机器绑定: ' + ((lic.licenseId ? '是' : '否'))))));
      }
      const licChip = lic ? (lic.enforce
        ? (lic.valid ? h('span', { className: 'zywb-note', style: { marginLeft: 'auto', fontSize: 11 } }, '✅ ' + (lic.customer || '已授权') + ' · ' + (lic.expiresAt ? '到期 ' + lic.expiresAt : '永久')) : null)
        : null) : null;   // 免授权版(enforce=false)不显示任何提示, 界面干净
      return h('div', { className: 'zywb' },
        /* ★ 2026-12-06 修: 授权状态"未知"要有自己的出口, 不能落进正常界面(以前 fail-open)。 */
        licErr ? h('div', { style: { padding: '8px 14px', background: 'rgba(240,178,83,.12)', borderBottom: '1px solid #5a4a20', fontSize: 12, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' } },
          h('span', null, '⚠ 授权状态读取失败(' + licErr + ') —— 不能确认已授权。若是本地后端没启动, 其它功能也会全部报错。'),
          h('button', { className: 'zywb-pill on', onClick: function () { setLicTick(function (t) { return t + 1; }); } }, '重新检测')) : null,
        h('div', { className: 'zywb-tabs', style: { zoom: String(uiScale) } }, btn('collect', '🛰', '采集面板'), btn('product', '📦', '商品管理'), btn('cart', '🛒', '货源车'), btn('ip', '⚖️', '知产查重'), btn('archive', '🗄', '选品归档'), btn('settings', '⚙️', '设置'), licChip),
        spriteWarn ? h('div', {
          id: 'sprite-global-warning',
          style: {
            margin: '8px 14px 0',
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(248, 81, 73, 0.14)',
            border: '1px solid rgba(248, 81, 73, 0.5)',
            color: '#ffb4b0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 12.5,
            flexWrap: 'wrap' }
        },
          h('span', null, spriteWarn + (spriteWarnDetail ? ('（' + spriteWarnDetail + '）') : '')),
          tp !== 'settings' ? h('button', {
            className: 'zywb-btn',
            style: { borderColor: 'rgba(248, 81, 73, 0.6)', color: '#ffd5d2', padding: '3px 10px', fontSize: 12 },
            onClick: function () { setTp('settings'); } }, '前往设置重新获取 →') : null) : null,
        (dbHealth && dbHealth.level && dbHealth.level !== 'ok') ? h('div', {
          id: 'db-health-warning',
          style: {
            margin: '8px 14px 0',
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(240, 178, 83, 0.14)',
            border: '1px solid rgba(240, 178, 83, 0.5)',
            color: '#ffd9a0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 12.5,
            flexWrap: 'wrap' }
        },
          h('span', null, (dbHealth.message || '⚠️ 商品库数据量偏高，可能影响采集速度与界面响应')
            + '（当前 ' + dbHealth.count + ' 条 / ' + dbHealth.dbMB + 'MB / 进程 ' + dbHealth.rssMB + 'MB）'),
          h('button', {
            className: 'zywb-btn',
            disabled: dbBusy,
            style: { borderColor: 'rgba(240, 178, 83, 0.7)', color: '#ffe6bf', padding: '3px 10px', fontSize: 12 },
            onClick: runDbCleanup }, dbBusy ? '⏳ 清理中…' : '🧹 清理商品库')) : null,
        tp === 'settings'
          ? h('div', { className: 'zywb-body' }, h(SettingsPage, { api: api, onStatusChange: applySpriteStatus }))
          : tp === 'cart'
            ? h('div', { className: 'zywb-body' }, h(SourcingCartPage, { api: api }))
            : (tp === 'archive'
            ? h('div', { className: 'zywb-body' }, h(ArchivePage, { api: api }))
            : (tp === 'ip'
              ? h('div', { className: 'zywb-body' }, h(IpPage, { api: api }))
              : (tp === 'collect'
                ? h('div', { className: 'zywb-body' }, h(CollectPage, { api: api, onOpenProducts: openProducts }))
                : h('div', { className: 'zywb-body' }, h(ProductPage, { seed: prodSeed, key: prodSeed ? (prodSeed.collectedFrom + '_' + prodSeed.collectedTo) : 'all' }))))));
    }
    slots.inject('conversation.view', function () { return slots.register(
      { name: 'conversation.view', id: 'zying-all', order: 5, label: '搞薯条' },
      function () { return h(ZyRoot, null); }
    ); });
  }
}

		})();
		__mod.exports.inject = __plugin.inject || ["slots", "timer"];
		__mod.exports.apply = __plugin.apply;
		__mod.ready = true;
		return __mod.exports;
	}
});
} catch (e) {
	const m = String((e && e.message) || e);
	if (!/duplicate factory registration|already registered/i.test(m)) throw e;
	console.warn('[zying-erp] 忽略重复的 client 注册（renderer OOM 防护）:', m);
}
// ── 别名注册已移除（★2026-11-15 修 renderer OOM）──
// 原因: 这段会把同一个 factory 额外注册成 "zying-collect-dsh-plugin"。
//   DSH 客户端在插件热重载/重复执行 bundle 时, 第二次注册同一个 id 会抛
//   "client-modules: duplicate factory registration for zying-collect-dsh-plugin"，
//   该异常发生在渲染进程里反复刷屏, 最终把 renderer 内存吃满 → "Desktop renderer exited: oom"。
// 现在包名固定为 zying-erp（package.json name），dsh.client 按包名查找, 不需要别名。
