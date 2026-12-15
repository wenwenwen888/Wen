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
