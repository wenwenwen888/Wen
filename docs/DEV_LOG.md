# 中华温氏村落志 · 开发日志与变更留痕（DEV_LOG）

> 本文件用于完整记录项目从需求定稿、资料调研、架构搭建到功能实现与验证的全过程开发痕迹。

---

## 2026-12-15

### 1. 阶段 0：需求整理与分 P 拆解
- 完成需求文档 [REQUIREMENTS.md](/Volumes/1TB-Lam/workspace/Wen/REQUIREMENTS.md)（v1.0 → v1.1 确认定稿）。
- 完成分 P 开发任务拆解文档 [DEV_PLAN.md](/Volumes/1TB-Lam/workspace/Wen/docs/DEV_PLAN.md)。
- 本地环境检查：`Node v18.20.8`、`npm 10.8.2`、`git 2.50.1`。选用与 Node 18 完全兼容的 `Vite 5.4 + React 18.3 + TypeScript 5.6 + Tailwind CSS 3.4 + ECharts 5.5 + Fuse.js 7`。

### 2. P1.1 清远市 8 县市区公开资料调研与资产准备
- **离线行政区划边界**：下载清远市完整 8 县市区 GeoJSON 边界至 [qingyuan.geo.json](/Volumes/1TB-Lam/workspace/Wen/data/regions/qingyuan.geo.json)（92 KB，含清城区、清新区、英德市、佛冈县、阳山县、连州市、连山壮族瑶族自治县、连南瑶族自治县）。
- **首批清远温姓村落调研成果（共 19 处真实有据记录，严守不杜撰原则）**：
  - **清城区（8 处）** [qingcheng.json](/Volumes/1TB-Lam/workspace/Wen/data/villages/guangdong/qingyuan/qingcheng.json)：
    - 龙塘镇定安村 `井头寮村`、陂坑村 `合胜村`、定安村 `花街巷村`（清末自新丰县迁入合胜村并衍生井头寮与花街巷温氏）
    - 源潭镇金星村 `回龙村（温氏宗祠）`、`连塘村·连安村温氏聚落`（保留“科缉清远长安邦定国会明亮日月新时照五方”字辈）
    - 东城街道 `马头岗村（黄坑片区）`、`南屋围村（田龙片区）`、`竹仔园村·梅花坑村（乐园片区）`（均载于《清远县志》自然村姓氏表）
  - **英德市（5 处）** [yingde.json](/Volumes/1TB-Lam/workspace/Wen/data/villages/guangdong/qingyuan/yingde.json)：
    - `东华镇温氏宗祠片区`、望埠镇 `崩岗村温屋`（含温屋文化室与经济合作社）、`桥新村温屋`、`鹤坪村温屋`、西牛镇 `花田村温屋`
  - **清新区（4 处）** [qingxin.json](/Volumes/1TB-Lam/workspace/Wen/data/villages/guangdong/qingyuan/qingxin.json)：
    - 太平镇 `旧黄坭塘村`（《清远县志》有载）、`高田片区温氏聚落`（传承“德若斯云大超光奕世连……”40 字派行）
    - 龙颈镇 `滨江·井塘片区温氏`（明代始祖温南纲、始迁祖温奇峰自嘉应州经英德迁入）、原石马龙颈 `温罗陂·温安庆围` 历史地名群
  - **佛冈县（2 处）** [fogang.json](/Volumes/1TB-Lam/workspace/Wen/data/villages/guangdong/qingyuan/fogang.json)：
    - 水头镇桂元村 `仓边村`（《佛冈县志》《佛冈直隶军民厅志》载：温铜宝→一世温九郎→明成化八世温十四郎迁长宁新丰→明崇祯温瑀公等迁水头仓边）、`水头镇温氏聚居片区`
  - **阳山县 / 连州市 / 连山 / 连南（空数组占位）**：公开网络暂未检索到独姓温村或“温屋”正式建制记录，保留对应区县 JSON 文件并由前端提供引导入口，方便后续直接通过本地表单补充。
- **首页与世系结构化数据**：
  - [wen-history.json](/Volumes/1TB-Lam/workspace/Wen/data/history/wen-history.json)：三大起源白话解读、太原郡望与四大堂号、先秦至近现代 5 期时间轴、4 位历史先贤、7 条宗族文化白话小词典。
  - [qingyuan-lineages.json](/Volumes/1TB-Lam/workspace/Wen/data/lineages/qingyuan-lineages.json)：5 条清远主要支脉、16 个迁徙网络节点、15 条迁徙有向边及公开字辈库。
  - [regions-index.json](/Volumes/1TB-Lam/workspace/Wen/data/regions/regions-index.json)：大陆五级行政区划与香港/澳门/台湾层级配置。
- **AI 历史插图资产**（均保存于 `public/images/ai/`，前端统一附“AI 生成示意”角标）：
  - `wen-origin-guofeng.jpg`（国风青绿山水 · 古温邑与太原发祥意象）
  - `wen-migration-guofeng.jpg`（国风淡彩长卷 · 唐宋衣冠南渡与赣闽入粤）
  - `lingnan-ancestral-realistic.jpg`（写实风格 · 岭南青砖黛瓦宗祠晨光）

### 3. P0 + P1 前端应用与本地持久化中间件实现
- **工程与中间件**：[vite.config.ts](/Volumes/1TB-Lam/workspace/Wen/vite.config.ts) 实现本地开发专用 `/api/local-data` 中间件（`GET /villages`、`POST /village`、`DELETE /village/:id`），按区县自动路由并格式化写入 `data/villages/guangdong/qingyuan/*.json`，生产构建（`apply: 'serve'`）自动剥离；同时配置 `manualChunks` 拆分 `react-vendor` 与 `echarts`。
- **双主题与全局上下文**：
  - [src/index.css](/Volumes/1TB-Lam/workspace/Wen/src/index.css)：CSS 变量驱动「博物馆展陈风（默认）」↔「典雅新中式方志风」无缝切换与「标准 / 大字阅读模式」。
  - [src/context/AppContext.tsx](/Volumes/1TB-Lam/workspace/Wen/src/context/AppContext.tsx)：静态 `import.meta.glob` 加载全库村落并自动在本地开发态对接 `/api/local-data/villages`，同时管理全局文化词典弹窗 [GlossaryModal.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/GlossaryModal.tsx)。
- **核心可视化与业务页面**：
  - [QingyuanClusterMap.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/QingyuanClusterMap.tsx)：支持完整群落视图（区县密度着色 + 支脉分色标点）、详情页迷你区位小图、以及本地表单交互式地图坐标拾取三种模式。
  - [HomePage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/HomePage.tsx)：博物馆展陈式温姓起源与历史演变首页。
  - [VillagesPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillagesPage.tsx)：五级行政区划联选 + Fuse.js 模糊与字辈检索 + 三视图切换（图列对照 / 全屏群落图 / 卡片列表）+ P2 高德精准地图演进入口。
  - [VillageDetailPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillageDetailPage.tsx)：单村全景档案（含迷你区位图、世次起算基准祖、上下游迁徙可跳转链、字辈排序格、历史时间轴、灯箱图库、A/B/C 可信度参考资料）。
  - [LineagePage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/LineagePage.tsx)：ECharts 迁徙脉络关系图谱 + 实时高亮字辈反查工具 + 宗族文化白话小词典。
  - [LocalEditorPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/LocalEditorPage.tsx)：可视化本地录入/编辑表单（支持地图点选坐标、直写本地 JSON、单村及全库 JSON 导出备份）。

### 4. 构建与接口验证记录
- **踩坑与修复**：
  1. `package.json` 初始将 `postcss` 误写为 `^10.4.20`，安装时触发 `autoprefixer` peer 依赖冲突；已修正为 `^8.4.49` 后 `npm install` 顺利安装 142 个包。
  2. 首次 `tsc --noEmit` 发现缺少 `vite/client` 类型声明（`import.meta.glob/env`）及 ECharts map series 缺少显式 `map: 'qingyuan'` 字段；补充 [src/vite-env.d.ts](/Volumes/1TB-Lam/workspace/Wen/src/vite-env.d.ts) 并修正 `QingyuanClusterMap.tsx` 类型后 0 报错通过。
- **验证通过项**：
  - `npm run typecheck`：退出码 0，无任何 TypeScript 错误。
  - `npm run build`：退出码 0，2.17s 完成生产构建（`dist/assets/index-*.js`、`react-vendor-*.js`、`echarts-*.js`）。
  - 本地开发中间件冒烟测试（端口 5199）：
    - `GET /api/local-data/villages` 返回 `{ ok: true, editable: true, count: 19, files: 8 }`。
    - `POST /api/local-data/village` 成功将阳山县测试村落自动写入 `data/villages/guangdong/qingyuan/yangshan.json`。
    - `DELETE /api/local-data/village/gd-qy-test-smoke` 成功删除并恢复原状。
  - 首页 HTML 与所有静态/AI 插图资源检查就绪。

### 5. 迭代 1.1：清远 8 县市区深度补充、字辈纠错与手机局域网访问
- **井头寮 / 合胜 / 花街巷字辈纠错与宗亲核实**：
  - 移除此前误套的通用老派行，按上游广东长宁（今新丰）温氏公开谱载与本地宗亲一手核实，正式更新井头寮村、合胜村、花街巷村完整 32 字辈分排序：`大所道秉观能以正立定乃汝则必福景玉树宝文可泰锡晋仁敬子惠奕世永庆`。
- **清远 8 县市区全面扩充（19 → 31 处档案，实现 8 县市区全覆盖）**：
  - **清城区（8 → 12 处）**：新增龙塘镇定安村 `坳仔村`（明代新丰迁入）、办冲村 `勒背村`、龙塘 `观音山片区温姓村落`、安丰村 `水湖塱村`（清城区政府网载 1960 年代自竹园村迁入）；补齐南方新闻网《井头寮村新建现代化文化活动中心》及源潭金星/连安“公益+微利”和美乡村报道。
  - **清新区（4 → 5 处）**：据 1981 年《清远温氏族志略》精准修正 `井塘村（松柏塱·肇基堂）` 现属太和镇，补全始祖温南纲（字念五）、始迁祖温奇峯/温接峯与完整 29 字金亭基派行；新增《清远县志》载高田 `粗石村` 及清新 `三坑/山塘/浸潭/沙河/新洲` 25 字通用派行片区。
  - **英德市（5 → 6 处）**：新增明代始祖温南纲中转祖地 `英德花园墩`；补齐望埠镇“英州夜谈”桥新村饮水工程与西牛花田村百亿麻竹笋/大棚樟树港辣椒新闻。
  - **佛冈县（2 处深化）**：补齐桂元村入选省“百千万工程”典型村、建成水头镇乡村振兴培训学校及仓边村“乡音乡情·同乐今宵”文艺联欢晚会报道。
  - **阳山县（0 → 3 处）**：新增七拱镇 `潭村村`（县不可移动文物录载清代“温惠廖墓”）、阳城镇 `麦冲村`、杨梅镇 `大氹村`（阳山政务公开核实）。
  - **连州 / 连山 / 连南（各新增 1 处严谨区域普查档案）**：剔除商业/企业同名干扰项（如连州温德姆酒店、温氏畜牧）及连南排瑶房族音译词“温不”混淆，如实保留散居普查入口。
- **局域网手机访问支持**：在 [vite.config.ts](/Volumes/1TB-Lam/workspace/Wen/vite.config.ts) 开启 `server.host = true` 并监听 `0.0.0.0:5173`，通过局域网地址 `http://192.168.2.102:5173/` 实测接口返回全部 31 处档案与新字辈，`npm run typecheck && npm run build` 0 报错通过。

### 6. 迭代 1.2：公开新闻超链接全覆盖与全村落 AI 风貌示意配图
- **公开新闻与文献超链接**：解析并补齐全部 **48 条**新闻、政务公开、地方志与族谱文献的真实可跳转原始 URL（覆盖南方日报电子报井头寮文化活动中心报道、清城/清新/英德/佛冈/阳山/连山/连南政府官网、搜狐乡村振兴报道、23魔方、家谱网、王族家谱、识典古籍、ctext 古籍网等）；在 [VillageDetailPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillageDetailPage.tsx) 中将新闻标题与按钮均升级为新标签页直达跳转。
- **全村落 AI 风貌配图**：针对 31 处暂无公开实拍图的清远村落，按地域风貌生成 6 组 16:9 高清 AI 示意插图保存至 `public/images/ai/villages/`（龙塘定安、源潭古榕宗祠、清新滨江井塘、英德喀斯特温屋、佛冈水头古围屋、连阳粤北山村），全部显式标注“AI 示意”并在 [VillagesPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillagesPage.tsx) 村落列表卡片新增缩略图预览。
- **验证**：`npm run typecheck && npm run build` 0 报错通过，局域网接口实测确认 `31/31` 村落有配图、`48/48` 条新闻文献有真实可点击超链接，图片静态资源 `200 OK`。

### 7. 迭代 1.3：移动端布局重构、消除嵌套滑动冲突、路由自动置顶与二级吸顶标题栏
- **路由切换自动置顶**：新增 [ScrollToTop.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/ScrollToTop.tsx) 并在 [App.tsx](/Volumes/1TB-Lam/workspace/Wen/src/App.tsx) 挂载，切换至任意二级页面立即将窗口重置至顶部（同时保留 `#hash` 锚点定位能力）。
- **彻底解决移动端滑动冲突**：
  - [QingyuanClusterMap.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/QingyuanClusterMap.tsx) 与 [LineagePage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/LineagePage.tsx) 的 ECharts 画布默认关闭手势拦截（`roam: false` + `touch-action: pan-y`），优先保障手机单指纵滑顺滑；画布提供「滑页优先 / 拖动地图（图谱）」切换按钮及 `+` / `-` / `复位` 缩放键。
  - 移动端移除 [VillagesPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillagesPage.tsx) 村落列表的内部嵌套滚动（仅桌面 `lg:` 保留分栏滚动），并在 [LocalEditorPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/LocalEditorPage.tsx) 用紧凑下拉切换器替代手机端超长侧边栏；[GlossaryModal.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/GlossaryModal.tsx) 增加 `overscroll-contain`。
- **移动端 UI 布局优化**：
  - [Layout.tsx](/Volumes/1TB-Lam/workspace/Wen/src/components/Layout.tsx) 统一固定主导航高度（`--header-h: 56px / 62px`）；[index.css](/Volumes/1TB-Lam/workspace/Wen/src/index.css) 采用 `overflow-x: clip` 防止横向抖动同时不破坏 `position: sticky`。
  - [VillagesPage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/VillagesPage.tsx) 在手机端常驻搜索框 + 区县横向胶囊条，五级级联筛选默认折叠为顶部「筛选」抽屉；[HomePage.tsx](/Volumes/1TB-Lam/workspace/Wen/src/pages/HomePage.tsx) 等全站微调手机端间距、字号与按钮排布。
- **核心二级标题栏下滑吸顶（`.sticky-subbar`）**：
  - 首页：展厅导览吸顶条（`01 姓氏源流` · `02 历史演变` · `03 先贤风范` · `04 清远试点`）。
  - 地区筛选页：当前区县统计 + 筛选抽屉 + `综合 / 地图 / 列表` 视图切换吸顶条。
  - 村落详情页：返回按钮 + 当前村名/镇街 + `概况 / 迁徙世系 / 字辈 / 历史 / 图库 / 新闻来源` 锚点速达 + 编辑按钮吸顶条。
  - 迁徙与字辈页：`迁徙图谱 / 字辈反查 / 白话词典` 锚点吸顶条。
  - 本地编辑页：当前编辑村名 + `新增 / 备份 / 保存` 操作吸顶条。
- **验证与推送**：`npm run typecheck`、`npm run build`（2.18s）与 5 个页面局域网 `200 OK` 及本地 JSON 接口（31 处）全通过，已推送至 `git@github.com:wenwenwen888/Wen.git` `main` 分支。
