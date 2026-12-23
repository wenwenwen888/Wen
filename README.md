<p align="center">
  <img src="public/images/wen-seal.png" alt="中华温氏村落志 · 温字朱砂印" width="88" height="88" />
</p>

<h1 align="center">中华温氏村落志（Wen Village Chronicle）</h1>

<p align="center">
  面向海内外温氏宗亲与大众读者的 <strong>中华温姓源流与全国 34 省区市（含港澳台）温姓村落数字文化展厅、交互世系树、实拍总画廊与寻根核谱平台</strong>
</p>

<p align="center">
  在线访问：<a href="https://www.wenxing.wiki/"><strong>www.wenxing.wiki</strong></a>
</p>

<p align="center">
  <code>2,673 座村落档案</code> · <code>403 村实证字辈库</code> · <code>145 位实证先祖 / 117 条关系</code> · <code>三大标杆数字特展</code> · <code>首屏 JS 仅 129 KB</code> · <code>EdgeOne Pages 开箱即用</code>
</p>

---

## 一、全国普查与考证成果总览

项目已完成 **P0–P13 全域普查、长尾清零、三大标杆数字特展、极速分片加载重构与四百村字辈提质**，并持续推进宗亲一手谱牒深挖与交互体验升级。资料由清远井头寮村秉習公后人公益收集整理，欢迎海内外温氏宗亲共同补录与勘误。

| 核心维度 | 当前实测数据 | 说明 |
| :--- | :---: | :--- |
| **行政区划覆盖** | **34 / 34 省区市** | 覆盖大陆 31 省区市及香港、澳门、台湾，深入 **318 地市盟州 · 1,134 区县旗 · 2,003 乡镇**（清远 8 县市区全部实证突破） |
| **村落与聚落档案** | **2,673 处** | 核验分布：**已核实 `2,034`** · **部分核实 `621`** · **待核线索 `18`**；江西宁都已实证升级 **84 村**四房与村情档案 |
| **逐项考证与出处** | **8,215 条考证** | 含 **7,819 条永久直链**、**4,712 个独立权威来源**，临时跳转链接 **0 条** |
| **一手材料覆盖率** | **99.2%** | 0% 覆盖压缩至仅 21 村（均经复核确无公开一手记录），≥43% 精品档案达 **757 村**；严守口述/二手/AI 配图不计分原则 |
| **纯真实实拍与原件** | **108 幅 · 34/34 省** | 含公版宗祠实拍、古村航拍与《太原温氏万一郎公族谱》高清原书影，**全国 34 省大满贯**；配套 640px WebP 缩略图省流 75.6% |
| **实证人物与交互世系树** | **145 位先贤 · 117 条关系** | 共 **15 棵实证连通世系树**：涵盖**上杭九郎公→万一郎公 20 世（42人）**、**盛唐一门三公→济源左山 10 世金石链（22人）**、**五华古长乐 5 世链（7人）**、**东晋温峤 5 世**、**宁都温誗四房**、**普宁新峰敦睦堂**、**晚唐温庭筠一门**等 |
| **三大标杆数字特展** | **3 座主题展馆** | `/special/wanyilang`（万一郎粤北清远支脉）、`/special/tang-sangong`（盛唐一门三公与济源金石）、`/special/hakka-shicheng`（赣闽粤客家祖地与粤东大宗） |
| **迁徙图谱与支脉** | **440 节点 · 399 连线** | 涵盖 **192 条全国支脉**与 **10 大国家级/省域中转枢纽**，支持单节点关联子图聚焦与高清导出 |
| **全国字辈派行库** | **403 村 · 82 支脉** | 支持繁简体无缝通搜、30 秒多维寻根匹配与跨省连续字辈智能比对（P13 新增 108 村原谱直证字辈） |
| **精准地理定位** | **2,613 处非县级坐标** | 搭配 **35 份全离线 GeoJSON 底图** + **高德 JS API 2.0 卫星/路网交互地图**与一键导航 |
| **极速按需分片架构** | **首屏 JS 129 KB** | 构建期预生成哈希轻量索引 + **326 个县级按需详情分片**（单村仅 ~22 KB）+ WebP 缩略图与 EdgeOne 永久缓存 |
| **全站 SEO 自动化** | **2,714 条 Sitemap URL** | 构建期自动生成 `sitemap.xml` / `robots.txt`，逐页动态同步标题、摘要、OG 与 JSON-LD |

---

## 二、核心展区与特色功能

### 1. 首页 · 温姓源流数字展厅与 30 秒寻根引擎（`HomePage`）
- **30 秒跨省温姓寻根智能匹配（`RootFinderSection`）**：支持「家乡地区 + 自家字辈（繁简通用）+ 堂号/祠堂/始祖名」任意组合输入，本地毫秒级检索全国 2,673 村与 145 位实证先祖，智能高亮字辈重合与高频迁出祖源，支持深链直达交互世系树。
- **宏观纪录短片《一字乡关》**：04:16 高清纪录短片（1280×720 30fps），采用 **无损 HLS 切片流媒体**（`public/film/hls/`，Safari 原生播放、Chrome/安卓按需懒加载 `hls.js`）。
- **PWA 离线安装与微信横版 OG 封面**：内置 `manifest.webmanifest`、网络优先防白屏 `sw.js`（已访问村档、326 县分片、GeoJSON 与缩略图支持农村祠堂断网查阅）及 `1200×630` 横版方志 `og-cover.jpg` 社交分享封面。
- **双主题、适老化与全站快捷体验**：默认**典雅新中式方志风**（支持一键切换博物馆展陈风）与标准/大字模式；顶栏内置 **`Cmd/Ctrl + K` 全站四栏快捷搜索**、**专属「收藏夹与寻根足迹」弹窗**、**2px 顶部朱砂阅读进度条**、**ScrollSpy 章节滚动自动高亮**与**社交分享海报二维码生成**。

### 2. 三大标杆数字特展联展（`/special/wanyilang` · `/special/tang-sangong` · `/special/hakka-shicheng`）
- **特展一 · 万一郎公粤北至清远支脉（`/special/wanyilang`）**：串联明成化六年（1470）温万一郎公入粤翁源墨岭、新丰遥田定公围与清远定安秉習公三大房 22 座同源村落，内含 4 页《太原温氏族谱》高清原书影、9 张实拍与交互世系树。
- **特展二 · 盛唐一门三公与济源左山金石特展（`/special/tang-sangong`）**：以《旧唐书》《新唐书》与欧阳询《虞恭公温彦博碑》、南京郭家山《温峤墓志》、济源《温佶神道碑》与 1997 年出土《温邈墓志铭》双重互证，呈现十世 22 人盛唐金石世系树、晚唐温庭筠一门与出土纠补正史错简学术注记。
- **特展三 · 赣闽粤客家祖地与粤东大宗特展（`/special/hakka-shicheng`）**：溯源江西石城温坊温同保公、宁都温誗四房、上杭九郎公二十世总脉与梅州/五华/兴宁/普宁新峰敦睦堂/揭西马辂及深港澳台客家宗祠群落，支持五大实证世系树一键切换与跨展互切。

### 3. 全国宗祠与历史原件实拍总画廊（`/gallery`）
- 纯真实影像策展（严格剔除 AI 示意图），按 URL 聚合全库 **34 省 108 幅**高清展品，支持「宗祠门楼与祖屋 / 族谱古籍与原件 / 古村风貌与航拍 / 碑刻名贤与史迹」四大专题、全国 34 省筛选与关键词检索；接入**全站统一高清缩放灯箱**（`100%–320%` 缩放、双击放大看族谱细字、拖拽平移与手机左右滑切）。

### 4. 地区筛选、全国三级离线地图与高德卫星图（`VillagesPage`）
- **全国 → 省级 → 市/区县三级离线钻取地图**：内置 35 份离线 GeoJSON（`public/geo/`）与黄金角螺旋防重叠算法，桌面端「图列对照」模式左右卡片严格等高对齐。
- **高德 JS API 2.0 双模卫星/标准地图**：配置环境变量后自动启用站内交互卫星图与路网（海量全国标点自动采用 `CircleMarker` 60fps 流畅渲染，省市视图自动贴合省域视野，电脑端支持滚轮直接缩放拖拽、手机端默认滑页优先）；未配置 Key 时自动平滑降级为免 Key 一键唤起高德查看与导航。
- **五级级联筛选 + 精品胶囊**：常驻 **「我的收藏 · 实拍/原件 · 有字辈 · 有专属宗祠 · 高丰度 ≥43% · 关联人物」** 快捷胶囊与 4 种排序，支持零运维在线申报未收录村落。

### 5. 村落全景档案详情页与 A4 典藏村志打印（`VillageDetailPage`）
- **实拍封面前置 + 三态展窗**：含真实实拍/原件的村落默认展示宗祠/原件封面（一键切换 `实拍封面 ↔ 离线区位图 ↔ 高德村口`），点击直入高清缩放灯箱；
- **A4 典藏方志排版打印与 PDF 导出（`PrintChronicleBar` + `print.css`）**：村落详情页与三大数字特展均内置「打印 / 导出 PDF」按钮，打印态自动隐藏导航栏并渲染带朱砂温字印、动态回看二维码与刊记落款的 A4 古籍方志版面，同时自动展开全部考证条目；
- **互动字辈排辈计算器 & 一键收藏**：点击任意字辈方格即可唤起九族上下五代排辈计算器并生成「太原堂 · 温氏字辈卡」海报；村名旁星标一键收藏并记录寻根足迹。

### 6. 三千年迁徙动态飞线地图、交互世系树与超清 PNG / 矢量 SVG 导出（`LineagePage`）
- **跨朝代「温氏三千年迁徙动态演进地图」（`MigrationHistoryMap`）**：基于离线全国底图动态演绎先秦古温邑、汉魏太原郡望、晋唐一门三公与南渡、唐宋入赣闽、明代入粤播迁、清至现当代填川与渡海港澳台六大朝代流光飞线，支持一键播放/暂停、累计/当朝切换、全屏沉浸与高清 PNG 导出；
- **互动「温氏字辈辈分计算器」与专属「太原堂 · 温氏字辈卡」（`GenerationCalculatorModal`）**：覆盖全站 403 村与 82 条支脉字辈，实时推算高祖至玄孙九族辈分与同宗辈分差礼仪称谓，本地 Canvas 一键绘制 `1080×1560` 朱砂/黛青竖版字辈卡海报（含居中温字二维码，支持微信长按分享）；
- **全屏迁徙关系图谱 + Reingold-Tilford 紧凑交互世系树 + 超清导出**：支持单节点关联子图聚焦、20 世长树单步矢量直绘 PNG（`5412×6821 px`）与无限放大矢量 SVG 下载。

---

## 三、技术栈与项目结构

- **前端框架**：`React 18` + `TypeScript 5` + `Vite 5` + `Tailwind CSS 3`
- **可视化与交互**：`ECharts 5`（离线地图 + 力导向迁徙图）、`Fuse.js`（模糊检索）、`hls.js`（按需懒加载 HLS 播放）、`qrcode`（分享海报与导出图谱二维码）、`lucide-react`
- **按需分片与性能优化**：构建期自动输出内容哈希轻量索引 + 326 份县级详情 JSON 分片 + 640px WebP 真实实拍缩略图，首页首屏 JS 仅 **129 KB**，单村详情按需拉取 ~22 KB，零告警构建。

```text
Wen/
├── data/
│   ├── history/wen-history.json       # 温姓起源、郡望堂号、历史时间轴、先贤与白话词典
│   ├── lineages/                      # 192 条全国支脉、440 图谱节点、399 连线与宁都四房研究
│   ├── people/people.json             # 145 位全国实证先祖与 117 条金石/正史/谱牒亲属关系
│   ├── regions/regions-index.json     # 全国 34 省五级行政区划与港澳台区划索引
│   └── villages/<省>/<市>/<县>.json    # 全国 2,673 座温姓村落分层结构化档案
├── public/
│   ├── film/hls/                      # 《一字乡关》无损 HLS 切片（wen.m3u8 + 26 个 .ts 分片）
│   ├── geo/                           # 全国 + 34 省区市共 35 份全离线 GeoJSON 行政底图
│   ├── images/                        # real/（108 幅真实实拍与谱影）、ai/（含 16 幅广东旗舰专属封面）、archive/、wen-seal.png
│   └── sitemap.xml & robots.txt       # 构建期自动生成的 2,714 条全站 SEO 站点地图
├── scripts/
│   ├── check.mjs & kinship.test.mjs   # 全库完整性、亲属环路/代距、覆盖零虚增自动化测试
│   ├── build-seo.mjs                  # 自动化生成 sitemap.xml 与 robots.txt
│   ├── review.mjs & serve.mjs         # 全站考证巡检、验收页生成与本地 5189 手机正式预览服务
│   └── enrich/                        # 零额度本地采集、直链还原与批量质检合并工具集
├── src/
│   ├── pages/                         # Home / Villages / VillageDetail / Lineage / Gallery / WanyilangSpecial / LocalEditor
│   ├── components/                    # FamilyTreeGraph / GlobalSearchModal / ShelfModal / ImageLightbox / GraphExportModal / AmapVillageMap / RegionClusterMap / RootFinderSection / ContributionModal / SharePosterModal / ReadingProgressBar / ParchmentSkeleton
│   ├── hooks/                         # useDocumentMeta / useScrollSpy / useUserShelf
│   └── utils/                         # exportDiagramPng / sharePoster / rootMatcher / geoMaps / region
├── edgeone.json                       # 腾讯云 EdgeOne Pages 官方 SPA 路由重写、SEO 与 HLS 响应头配置
└── docs/                              # DEV_PLAN / DEV_LOG / DEPLOY_GUIDE / national-survey
```

---

## 四、本地运行、测试与校验

> 环境要求：Node.js 18 或 20。首次克隆后执行 `npm ci`。

| 用途 | 命令 | 说明 |
| :--- | :--- | :--- |
| **手机/电脑正式预览** | `npm run mobile` 或 `node scripts/serve.mjs` | 电脑访问 `http://127.0.0.1:5189/`，手机同 Wi-Fi 访问终端输出的局域网地址（内置 HLS MIME 支持） |
| **本地开发与编辑模式** | `npm run dev` | 访问 `http://127.0.0.1:5173/`，启用本地可视化表单与 JSON 回写中间件 |
| **类型检查与全量测试** | `npm run typecheck && WEN_BASELINE=1 npm test` | 运行 10 项单元测试 + 2,664 村档案 / 440 节点 / 101 人物 / 34 省区划全量校验 |
| **考证巡检与生产构建** | `npm run review && npm run build` | 自动生成 SEO 资产、校验 7,799 项考证链接，零警告输出纯静态站点至 `dist/` |

---

## 五、公网静态部署与可选高德地图配置（EdgeOne Pages 首选）

全站构建产物 `dist/` 为纯静态资源（最大单文件仅 `6.2 MB`，满足 25 MB 单文件上限）：

1. 在 **腾讯云 EdgeOne Pages** 控制台选择 **「连接 Git 仓库」** 并导入本仓库 `main` 分支；
2. 构建设置：框架选 **`Vite`**，构建命令填 **`npm run build`**，输出目录填 **`dist`**，Node 版本选 **`18` / `20`**；
3. 根目录 [edgeone.json](edgeone.json) 会自动接管 SPA 路由重写（`/* -> /index.html`）、`sitemap.xml`/`robots.txt` MIME 类型及 HLS 流媒体缓存头；
4. **（可选）开启站内高德卫星与路网地图**：
   - 在高德开放平台申请 **Web端 (JS API)** Key 与安全密钥 `jscode`，并配置正式域名 Referer 白名单；
   - 在 EdgeOne Pages「项目设置 → 环境变量」中添加 `VITE_AMAP_KEY` 与 `VITE_AMAP_SECURITY_CODE` 并重新构建（本地测试则复制到 `.env.local`，已被 `.gitignore` 严格忽略，**切勿提交至公开仓库**）。配置环境变量后，前端会自动隐藏所有 Key 设置入口，避免页面暴露密钥。

其他平台部署方式详见 **[docs/DEPLOY_GUIDE.md](docs/DEPLOY_GUIDE.md)**。

---

## 六、考证原则、素材致谢与联系反馈

- **严守实事求是与零杜撰底线**：不虚构始祖、世次、字辈与迁徙链，平行分支不强行串接；严格区分「已核原文」「已核目录」「二手资料待核」「宗亲口述」与「AI 风貌示意」；AI 示意图仅作地域风貌参考，不计入材料覆盖分值。
- **首页纪录片《一字乡关》来源**：姓源参考《古今姓氏书辩证》《晋书》《旧唐书》《新唐书》；实景镜头取自 Wikimedia Commons（CC BY-SA 4.0），其余历史场景为 AI 文案插画；配乐选用古典中国风曲目《Shenyang》（Kevin MacLeod, CC BY 3.0）与《Guzheng Morning》（Antti Luode, CC BY 3.0）。
- **实拍与族谱原件致谢**：全库 108 幅真实宗祠实拍、古迹与谱牒书影来自 Wikimedia Commons 公开授权来源及热心温氏宗亲一手提供（含清远井头寮村秉習公后人实拍与族谱原件），每幅展品均保留出处说明与原链。
- **资料补录与勘误联系**：欢迎通过网站内「宗亲投稿 / 纠错」按钮提交，或直接发送至 `wenwenwen888@live.com`。

---

## 七、项目文档索引

- 需求规格书：[REQUIREMENTS.md](REQUIREMENTS.md) · [P2 阶段需求书](docs/P2_REQUIREMENTS.md)
- 分 P 开发路线与全阶段进度：[docs/DEV_PLAN.md](docs/DEV_PLAN.md)
- 全国 34 省普查与排雷总录：[docs/national-survey.md](docs/national-survey.md)
- 静态构建与上线部署指南：[docs/DEPLOY_GUIDE.md](docs/DEPLOY_GUIDE.md)
- 完整开发日志与迭代留痕：[docs/DEV_LOG.md](docs/DEV_LOG.md)
- 零额度本地资料补全工具文档：[scripts/enrich/README.md](scripts/enrich/README.md)
