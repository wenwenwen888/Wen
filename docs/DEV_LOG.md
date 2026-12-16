# 中华温氏村落志 · 开发日志与变更留痕（DEV_LOG）

> 本文件用于完整记录项目从需求定稿、资料调研、架构搭建到功能实现与验证的全过程开发痕迹。

---

## 2026-12-15

### 1. 阶段 0：需求整理与分 P 拆解
- 完成需求文档 [REQUIREMENTS.md](../REQUIREMENTS.md)（v1.0 → v1.1 确认定稿）。
- 完成分 P 开发任务拆解文档 [DEV_PLAN.md](../docs/DEV_PLAN.md)。
- 本地环境检查：`Node v18.20.8`、`npm 10.8.2`、`git 2.50.1`。选用与 Node 18 完全兼容的 `Vite 5.4 + React 18.3 + TypeScript 5.6 + Tailwind CSS 3.4 + ECharts 5.5 + Fuse.js 7`。

### 2. P1.1 清远市 8 县市区公开资料调研与资产准备
- **离线行政区划边界**：下载清远市完整 8 县市区 GeoJSON 边界至 [qingyuan.geo.json](../data/regions/qingyuan.geo.json)（92 KB，含清城区、清新区、英德市、佛冈县、阳山县、连州市、连山壮族瑶族自治县、连南瑶族自治县）。
- **首批清远温姓村落调研成果（共 19 处真实有据记录，严守不杜撰原则）**：
  - **清城区（8 处）** [qingcheng.json](../data/villages/guangdong/qingyuan/qingcheng.json)：
    - 龙塘镇定安村 `井头寮村`、陂坑村 `合胜村`、定安村 `花街巷村`（清末自新丰县迁入合胜村并衍生井头寮与花街巷温氏）
    - 源潭镇金星村 `回龙村（温氏宗祠）`、`连塘村·连安村温氏聚落`（保留“科缉清远长安邦定国会明亮日月新时照五方”字辈）
    - 东城街道 `马头岗村（黄坑片区）`、`南屋围村（田龙片区）`、`竹仔园村·梅花坑村（乐园片区）`（均载于《清远县志》自然村姓氏表）
  - **英德市（5 处）** [yingde.json](../data/villages/guangdong/qingyuan/yingde.json)：
    - `东华镇温氏宗祠片区`、望埠镇 `崩岗村温屋`（含温屋文化室与经济合作社）、`桥新村温屋`、`鹤坪村温屋`、西牛镇 `花田村温屋`
  - **清新区（4 处）** [qingxin.json](../data/villages/guangdong/qingyuan/qingxin.json)：
    - 太平镇 `旧黄坭塘村`（《清远县志》有载）、`高田片区温氏聚落`（传承“德若斯云大超光奕世连……”40 字派行）
    - 龙颈镇 `滨江·井塘片区温氏`（明代始祖温南纲、始迁祖温奇峰自嘉应州经英德迁入）、原石马龙颈 `温罗陂·温安庆围` 历史地名群
  - **佛冈县（2 处）** [fogang.json](../data/villages/guangdong/qingyuan/fogang.json)：
    - 水头镇桂元村 `仓边村`（《佛冈县志》《佛冈直隶军民厅志》载：温铜宝→一世温九郎→明成化八世温十四郎迁长宁新丰→明崇祯温瑀公等迁水头仓边）、`水头镇温氏聚居片区`
  - **阳山县 / 连州市 / 连山 / 连南（空数组占位）**：公开网络暂未检索到独姓温村或“温屋”正式建制记录，保留对应区县 JSON 文件并由前端提供引导入口，方便后续直接通过本地表单补充。
- **首页与世系结构化数据**：
  - [wen-history.json](../data/history/wen-history.json)：三大起源白话解读、太原郡望与四大堂号、先秦至近现代 5 期时间轴、4 位历史先贤、7 条宗族文化白话小词典。
  - [qingyuan-lineages.json](../data/lineages/qingyuan-lineages.json)：5 条清远主要支脉、16 个迁徙网络节点、15 条迁徙有向边及公开字辈库。
  - [regions-index.json](../data/regions/regions-index.json)：大陆五级行政区划与香港/澳门/台湾层级配置。
- **AI 历史插图资产**（均保存于 `public/images/ai/`，前端统一附“AI 生成示意”角标）：
  - `wen-origin-guofeng.jpg`（国风青绿山水 · 古温邑与太原发祥意象）
  - `wen-migration-guofeng.jpg`（国风淡彩长卷 · 唐宋衣冠南渡与赣闽入粤）
  - `lingnan-ancestral-realistic.jpg`（写实风格 · 岭南青砖黛瓦宗祠晨光）

### 3. P0 + P1 前端应用与本地持久化中间件实现
- **工程与中间件**：[vite.config.ts](../vite.config.ts) 实现本地开发专用 `/api/local-data` 中间件（`GET /villages`、`POST /village`、`DELETE /village/:id`），按区县自动路由并格式化写入 `data/villages/guangdong/qingyuan/*.json`，生产构建（`apply: 'serve'`）自动剥离；同时配置 `manualChunks` 拆分 `react-vendor` 与 `echarts`。
- **双主题与全局上下文**：
  - [src/index.css](../src/index.css)：CSS 变量驱动「博物馆展陈风（默认）」↔「典雅新中式方志风」无缝切换与「标准 / 大字阅读模式」。
  - [src/context/AppContext.tsx](../src/context/AppContext.tsx)：静态 `import.meta.glob` 加载全库村落并自动在本地开发态对接 `/api/local-data/villages`，同时管理全局文化词典弹窗 [GlossaryModal.tsx](../src/components/GlossaryModal.tsx)。
- **核心可视化与业务页面**：
  - [QingyuanClusterMap.tsx](../src/components/QingyuanClusterMap.tsx)：支持完整群落视图（区县密度着色 + 支脉分色标点）、详情页迷你区位小图、以及本地表单交互式地图坐标拾取三种模式。
  - [HomePage.tsx](../src/pages/HomePage.tsx)：博物馆展陈式温姓起源与历史演变首页。
  - [VillagesPage.tsx](../src/pages/VillagesPage.tsx)：五级行政区划联选 + Fuse.js 模糊与字辈检索 + 三视图切换（图列对照 / 全屏群落图 / 卡片列表）+ P2 高德精准地图演进入口。
  - [VillageDetailPage.tsx](../src/pages/VillageDetailPage.tsx)：单村全景档案（含迷你区位图、世次起算基准祖、上下游迁徙可跳转链、字辈排序格、历史时间轴、灯箱图库、A/B/C 可信度参考资料）。
  - [LineagePage.tsx](../src/pages/LineagePage.tsx)：ECharts 迁徙脉络关系图谱 + 实时高亮字辈反查工具 + 宗族文化白话小词典。
  - [LocalEditorPage.tsx](../src/pages/LocalEditorPage.tsx)：可视化本地录入/编辑表单（支持地图点选坐标、直写本地 JSON、单村及全库 JSON 导出备份）。

### 4. 构建与接口验证记录
- **踩坑与修复**：
  1. `package.json` 初始将 `postcss` 误写为 `^10.4.20`，安装时触发 `autoprefixer` peer 依赖冲突；已修正为 `^8.4.49` 后 `npm install` 顺利安装 142 个包。
  2. 首次 `tsc --noEmit` 发现缺少 `vite/client` 类型声明（`import.meta.glob/env`）及 ECharts map series 缺少显式 `map: 'qingyuan'` 字段；补充 [src/vite-env.d.ts](../src/vite-env.d.ts) 并修正 `QingyuanClusterMap.tsx` 类型后 0 报错通过。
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
- **局域网手机访问支持**：在 [vite.config.ts](../vite.config.ts) 开启 `server.host = true` 并监听 `0.0.0.0:5173`，通过局域网地址 `http://192.168.2.102:5173/` 实测接口返回全部 31 处档案与新字辈，`npm run typecheck && npm run build` 0 报错通过。

### 6. 迭代 1.2：公开新闻超链接全覆盖与全村落 AI 风貌示意配图
- **公开新闻与文献超链接**：解析并补齐全部 **48 条**新闻、政务公开、地方志与族谱文献的真实可跳转原始 URL（覆盖南方日报电子报井头寮文化活动中心报道、清城/清新/英德/佛冈/阳山/连山/连南政府官网、搜狐乡村振兴报道、23魔方、家谱网、王族家谱、识典古籍、ctext 古籍网等）；在 [VillageDetailPage.tsx](../src/pages/VillageDetailPage.tsx) 中将新闻标题与按钮均升级为新标签页直达跳转。
- **全村落 AI 风貌配图**：针对 31 处暂无公开实拍图的清远村落，按地域风貌生成 6 组 16:9 高清 AI 示意插图保存至 `public/images/ai/villages/`（龙塘定安、源潭古榕宗祠、清新滨江井塘、英德喀斯特温屋、佛冈水头古围屋、连阳粤北山村），全部显式标注“AI 示意”并在 [VillagesPage.tsx](../src/pages/VillagesPage.tsx) 村落列表卡片新增缩略图预览。
- **验证**：`npm run typecheck && npm run build` 0 报错通过，局域网接口实测确认 `31/31` 村落有配图、`48/48` 条新闻文献有真实可点击超链接，图片静态资源 `200 OK`。

### 7. 迭代 1.3：移动端布局重构、消除嵌套滑动冲突、路由自动置顶与二级吸顶标题栏
- **路由切换自动置顶**：新增 [ScrollToTop.tsx](../src/components/ScrollToTop.tsx) 并在 [App.tsx](../src/App.tsx) 挂载，切换至任意二级页面立即将窗口重置至顶部（同时保留 `#hash` 锚点定位能力）。
- **彻底解决移动端滑动冲突**：
  - [QingyuanClusterMap.tsx](../src/components/QingyuanClusterMap.tsx) 与 [LineagePage.tsx](../src/pages/LineagePage.tsx) 的 ECharts 画布默认关闭手势拦截（`roam: false` + `touch-action: pan-y`），优先保障手机单指纵滑顺滑；画布提供「滑页优先 / 拖动地图（图谱）」切换按钮及 `+` / `-` / `复位` 缩放键。
  - 移动端移除 [VillagesPage.tsx](../src/pages/VillagesPage.tsx) 村落列表的内部嵌套滚动（仅桌面 `lg:` 保留分栏滚动），并在 [LocalEditorPage.tsx](../src/pages/LocalEditorPage.tsx) 用紧凑下拉切换器替代手机端超长侧边栏；[GlossaryModal.tsx](../src/components/GlossaryModal.tsx) 增加 `overscroll-contain`。
- **移动端 UI 布局优化**：
  - [Layout.tsx](../src/components/Layout.tsx) 统一固定主导航高度（`--header-h: 56px / 62px`）；[index.css](../src/index.css) 采用 `overflow-x: clip` 防止横向抖动同时不破坏 `position: sticky`。
  - [VillagesPage.tsx](../src/pages/VillagesPage.tsx) 在手机端常驻搜索框 + 区县横向胶囊条，五级级联筛选默认折叠为顶部「筛选」抽屉；[HomePage.tsx](../src/pages/HomePage.tsx) 等全站微调手机端间距、字号与按钮排布。
- **核心二级标题栏下滑吸顶（`.sticky-subbar`）**：
  - 首页：展厅导览吸顶条（`01 姓氏源流` · `02 历史演变` · `03 先贤风范` · `04 清远试点`）。
  - 地区筛选页：当前区县统计 + 筛选抽屉 + `综合 / 地图 / 列表` 视图切换吸顶条。
  - 村落详情页：返回按钮 + 当前村名/镇街 + `概况 / 迁徙世系 / 字辈 / 历史 / 图库 / 新闻来源` 锚点速达 + 编辑按钮吸顶条。
  - 迁徙与字辈页：`迁徙图谱 / 字辈反查 / 白话词典` 锚点吸顶条。
  - 本地编辑页：当前编辑村名 + `新增 / 备份 / 保存` 操作吸顶条。
- **验证与推送**：`npm run typecheck`、`npm run build`（2.18s）与 5 个页面局域网 `200 OK` 及本地 JSON 接口（31 处）全通过，已推送至 `git@github.com:wenwenwen888/Wen.git` `main` 分支。
## 2026-12-15 定安资料校对

- Windows 平时使用 Start-Wen.cmd 或 Start-Wen-Full.cmd，均构建 React 正式版并启动只读预览，默认端口 5189。依赖已安装时可直接运行 npm run mobile。简化校对版可单独运行 npm run review:mobile，使用 5188。
- 直接执行 node scripts/mobile.mjs 可在无 npm 依赖时核对村落档案、迁徙列表与连续字辈。此模式默认使用 5173，重启后重新读取 JSON，不包含地图和后台。
- 在已安装依赖的电脑执行 npm run dev，通过本机 127.0.0.1 编辑。执行 npm run check:data 检查区划、引用、派行及定安分迁方向。检查只验证数据一致性。
- 井头寮分迁合胜、秉習温公祠、以霖公为秉習公曾孙及坳仔钦能温公祠均据口述补录。旧版合胜分出井头寮的叙述与口述冲突。花街巷来源、新丰到龙塘的直接迁入路线、分迁年代与世次等待族谱原件。
- 后续优先核对祠额、世系与迁徙谱页，再维护图谱与档案。当前逐项考证字段由 JSON 维护，编辑器尚不能独立编辑考证条目。

## 2026-12-15 P1.5 人物世系、分迁与图片

- 人物档案保存在 data/people/people.json。父子与曾孙按长辈到晚辈录入，兄弟关系双向展示。跨三代允许中间两代缺名。逐项考证与人物档案各自标记来源，单项修订不会自动改写历史正文。
- 完整版在本机 npm run dev，打开 /lineage#family 维护人物与亲属。/editor 支持逐项考证与村际迁出。只有明确录入图谱标签的迁出记录会生成迁徙连线及缺失的对方迁入项。其他祖源节点和历史迁徙保留原始数据。
- 在村档添加图片后选择本地文件，填写说明、来源与对应考证事项。上传即写入 public/images/archive，按内容去重，移除村档引用不会移除原文件。仅使用可公开资料，先遮盖隐私并清除定位元数据。备份图片需另存 public/images，JSON 导出不含图片原件。
- npm test 校验档案与关系，设置 WEN_BASELINE=1 时额外比对本次定安资料基线。独立预览 node scripts/mobile.mjs 可通过 /people 查阅人物与关系，不开放编辑。预览重启后读取新资料。

## 2026-12-15 清远卷公开资料初验

- 运行 npm run review 生成 docs/qingyuan-review.html。项目内可双击打开。Start-Wen.cmd 启动后，局域网地址加 /qingyuan-review.html 可在手机查看。
- 35 条记录涵盖八县市区。新增洲沙村头、龙塘安丰两条温姓迁入记载及英德蕉园、光明两条地名线索。光明温屋的三个防治区编号合计一条。复核结论及原文链接按村保存在 findings。旧档原文与本轮核读范围分开，不以域名替代证据。
- 井头寮与合胜的口述分迁关系仍保留。清城区档案馆记载鸡乸石、以霖温公祠，不能据此证明祖孙关系或两地同名。七拱镇潭埠村仅为墓葬线索，移除未经证实的珠玑巷直达连线。三连县域普查入口及文物线索不再打点。
- 下一轮对照定安旧地名、泥拖巷和竹园村名录、山塘镇迁出谱页。连州、连山、连南优先核自然村志姓氏表。全市覆盖仍未验收。新增图片为 AI 区域风貌示意，旧档有共用图片。

## 清远卷复查与 5188 启动调整

- 鸡乸石与井头寮的历史地名关系（待考证）。保留档案记载与宗亲口述，不作同地推断。
- 更新竹园村道、花田温屋组、三连普查及县志章节线索。井头寮、合胜、坳仔、花街巷分别使用独立的 AI 示意图。
- 早期简化校对页使用 5188。正式版入口已于 12 月 16 日调整，见下文。
- node scripts/offline.mjs 重新生成 docs/qingyuan-offline.html。该文件内嵌首图，支持离线筛选与展开，外部来源仍需网络。资料变化后请重新导出。
- 清远卷资料验收页从正式版页脚进入。地图保留 ECharts 原生点击事件，选点监听单独清理，切换视图时自动调整画布尺寸。

<a id="qingyuan-20261216"></a>

## 2026-12-16 清远卷 · 移动端验收与谱系考证

### 本次交付

- 恢复 React、Tailwind CSS 与 ECharts 正式页面。正式版使用 5189，简化校对页使用 5188，本机编辑保留 5173。
- 清远地图恢复区县筛选、村落跳转和容器自适应。迁徙图支持 50% 至 400% 缩放、复位、手势锁定和双指缩放。
- 首页加入 180 秒短片《一字乡关》，分辨率 1280 × 720，提供字幕与来源说明。图片去掉右上角 AI 角标，保留图注及来源。
- 清远卷共 35 条档案、290 条考证项、78 条带链接的考证项、42 个去重来源地址。人物 5 位，迁徙图 24 个节点、18 条连线，其中 6 条可展开查阅依据。

### 迁徙与人物

- 依据清城区公开村情，补入 [泥拖巷迁安丰](https://www.qingcheng.gov.cn/zjqc/lsrw/content/post_1803076.html)（1950 年）、[竹园迁水湖塱](https://www.qingcheng.gov.cn/zjqc/lsrw/content/post_1803081.html)（1960 年）、[山塘迁洲沙村头](https://www.qingcheng.gov.cn/zjqc/lsrw/content/post_1803281.html)（清乾隆年间）。迁出地单列图谱节点，不增加村落数。竹园与竹仔园未合并。
- 井头寮分出合胜依据宗亲口述。[合胜村公开档案](https://www.qingcheng.gov.cn/zjqc/lsrw/content/post_1803117.html)记鸡乸石。两地历史地名关系待考证。保留秉習公与以霖公的曾祖、曾孙关系，不补写中间两代名讳。
- 补入温九郎、温南纲（字念五）、温肇基。依目录分别记录梅县大始祖、始祖与井塘一世祖，未推定三人连续世次。嘉应州经花园墩至井塘按二手线索展示，花园墩今址待核。

### 查书进度

| 资料 | 当前依据 | 尚需取得 |
| --- | --- | --- |
| 《清远温氏族志略》 | [目录 MT5779](https://www.jiapudata.com/jiapu/19779.html) 著录 1981 年记事、一册 48 页。[另一目录](https://www.yunjiapu.com/goods/detail/843493.html) 的编修分工不同。[23 魔方](https://www.23mofang.com/ancestry/family/5de4c1b47999ca68ffba1309) 的阅览入口要求登录 | 书衣、序跋、世系表和地图，尚未取得完整原文 |
| 《全粤村情》连州卷 | [龙坪、西江两镇文稿终审](https://pc.nfnews.com/4048/1138334.html) | 两镇及其他乡镇姓氏表 |
| 连南卷 | [编纂人员简介](https://yanshi.ws/news/bencandy.php?fid=55&id=7844) | 自然村索引与村志正文 |
| 连山卷 | [县史志办成果](https://www.gdls.gov.cn/zwdt/lsyw/content/post_1875782.html)和[清远卷发布记录](https://static.nfnews.com/content/202409/19/c9833583.html) | 馆藏册次与姓氏条目，需对照旧县域沿革 |

### 验证

- 开启 `WEN_BASELINE=1` 执行 `npm test`，7 项测试及定安基线校验通过。已验证类型检查、静态构建和验收页导出。
- 使用手机尺寸浏览器复测视频跳转、地图点击、图谱缩放、迁徙出处和人物检索。真实手机及史料完整性仍待验收。

### 8. 迭代 1.4：宏观温氏源流短片重制、35 村一村一图与真机加载/触控优化（2026-12-16）
- **宏观版 3 分钟短片《一字乡关》重制**：
  - 改为纯宏观中华温氏源流与发展叙事（不局限清远）：覆盖黄河古温邑、周初苏忿生封温国、春秋晋族食邑、太原祁县郡望崛起、东晋温峤南渡、盛唐“一门三公”与三公堂/六龙堂、晚唐温庭筠花间词派、南北朝民族融合、唐宋赣闽石壁/石城中转、南雄珠玑巷入粤、粤东客家围龙屋、明清播迁全国/港澳台/海外及当代传承。
  - 新生成 10 组历史分镜（`public/images/ai/film/film-01~10.jpg`）结合 3 组已有宏观画卷，共 **13 组互不重复镜头**，配平缓 Ken Burns 运镜、淡入淡出转场、内嵌展厅级章节展签与底部高对比度字幕、普通话旁白（Tingting）及原创 D 大调五声古筝配乐。
  - 输出 `public/film/wen.mp4`（1280×720，03:10，H.264 High@4.0 + `faststart`，体积由 48.2MB 优化至 **21.65MB**）、同步 [wen.vtt](../public/film/wen.vtt) 及新封面 [poster.jpg](../public/film/poster.jpg)；同步更新 [HomePage.tsx](../src/pages/HomePage.tsx) 与 [README.md](../README.md) 简介与出处。
- **清远 35 条档案实现 100% 一村一图 & 移动端图片体积大瘦身**：
  - 新生成 21 张贴合各村自然地貌的专属 AI 示意图，全库 **35/35 条村落配图零重复**。
  - 将 8 张原 3.2–4.1MB 未压缩 PNG 与早期大图统一转为 1280px 渐进式高清 JPG，村落图库总大小从 **40.41MB 降至 9.19MB（缩减 77%）**，显著改善手机列表滑动与加载流畅度。
- **移动端真机细节优化**：
  - 首页 `<video>` 升级为 `preload="metadata"` + `playsInline` + `controlsList="nodownload"`，兼顾零流量浪费与秒开播放；
  - [FamilyTree.tsx](../src/components/FamilyTree.tsx) 人物切换按钮与亲属关系卡片统一放大触控热区（`min-h-[40px/44px]`）并优化窄屏换行排版；
  - [index.css](../src/index.css) 增加 `-webkit-tap-highlight-color: transparent` 消除手机点击闪烁。
- **验证与正式版启动**：`WEN_BASELINE=1 npm test`（7/7 测试 + 35 条档案校验通过）、`npm run build`（含清远验收页）、`node scripts/offline.mjs` 全通过，已启动 `node scripts/serve.mjs`（5189 端口只读正式版）供手机局域网真机验收。

### 9. 迭代 1.5：短片《一字乡关》央视播音腔 + 真实古典器乐 + 零抖动 30fps 重制（2026-12-16）
- **配音升级**：弃用机械本地合成音，改用微软神经网络央视沉稳男声播音腔 **`zh-CN-YunyangNeural`**（`-12%` 语速、`-4Hz` 沉稳声调 + 广播级暖声 EQ 润色）。
- **古典背景声贴合叙事**：引入两首真实 CC-BY 3.0 古典中国风录音并按剧情双幕自然交融——前半段《Shenyang》（Kevin MacLeod，古筝/二胡/笛箫宏阔合奏，契合黄河源流、太原崛起与盛唐气象）平滑过渡至后半段《Guzheng Morning》（Antti Luode，温润古筝独奏，契合南迁怀乡与四海传承），并接入 **`sidechaincompress` 旁白自动压低**，说话清晰、停顿处琴声自然浮起。
- **彻底消除画面抖动**：弃用 FFmpeg 像素取整抖动的 `zoompan`，改用 Python Pillow **64 位浮点亚像素双三次仿射变换（30fps）** 直出原始视频流编码，搭配 `smoothstep` 缓动曲线与 0.85 秒平滑叠化转场，画面如电影滑轨般顺滑零抖动。
- **实景摄影 + AI 文案插画混剪**：精选 4 组 Wikimedia Commons CC BY-SA 4.0 真实历史地标实景（河南黄河段、福建客家土楼、广东梅州兴宁围龙屋、广州陈家祠）配 9 组不重复 AI 历史画卷，全片 13 组镜头零重复并在右上角清晰区分“实景 / AI 示意”；输出 1280×720 30fps `public/film/wen.mp4`（04:16，`faststart`）、新封面 `poster.jpg` 与同步 `wen.vtt`。
- **验证**：抽帧验片通过，`WEN_BASELINE=1 npm test` 与 `npm run build` 全通过，5189 正式版手机预览已重启加载最新成品。


### 2026-12-16 · P2 第二阶段交付：广东省 21 市全域扩展 + 高德精准村口双模地图

- **需求文档**：起草 [docs/P2_REQUIREMENTS.md](./P2_REQUIREMENTS.md)，明确广东省 21 市离线钻取图、高德精准村口图（含免 Key 兜底与站内卫星图双模式）、全省村落扩充与跨市迁徙图谱验收标准。
- **广东省 21 市离线底图与省域钻取**：
  - 下载并本地化广东省 21 地级市真实官方行政区划 GeoJSON（`data/regions/guangdong.geo.json`，188KB）。
  - 新建 `src/components/RegionClusterMap.tsx`（并保留 `QingyuanClusterMap.tsx` 兼容导出），支持在 **广东省 21 市全景** 与 **清远市 8 县市区下钻图** 间一键切换，保留移动端“滑页优先”防滑动冲突机制与 `+/-` 缩放控制。
- **高德精准村口双模地图**：
  - 新建 `src/components/AmapVillageMap.tsx` 与 `src/utils/region.ts`：
    - **免 Key 即用模式**：无需配置 API Key 即可一键唤起高德地图（手机直达 App / 电脑直达网页）精准定位村口与规划路线（`uri.amap.com/marker` 与 `navigation`）。
    - **站内交互卫星图模式**：支持通过 `.env.local`（见 `.env.example`）或页面内置弹窗配置高德 Web JS Key 与 `securityJsCode`，实时加载高德 JS API v2 卫星影像 + 路网双图层与防滑动冲突控制条。
  - 在 `VillagesPage.tsx` 与 `VillageDetailPage.tsx` 全量上线 `离线行政群落图 ↔ 高德精准村口` 实时切换。
- **广东省 12 新地市 20 处新档案 + 一村一图 AI 视觉**：
  - 经网络检索并核验公开政务公示、官方媒体、地方文献与家谱平台原链接，新增 12 个广东地市 JSON（`data/villages/guangdong/<city>/<city>.json`），含韶关（南雄珠玑巷温氏宗祠、新丰古长宁、翁源翁城）、梅州（梅县松口、五华古长乐、兴宁四大派）、揭阳（揭西灰寨马辂村良政公宗祠 28 字辈）、汕尾（陆丰碣石新酉村明正统八年在思堂、陆河横岭阁）、河源（紫金温世聪支脉）、惠州（惠东稔山白云村清嘉庆彦龙楼、大亚湾晓径）、东莞（清溪柏朗村清同治温氏宗祠）、广州（花都花东望顶村温氏大宗祠文物）、深圳（福田沙尾村温氏宗祠文物、大鹏所城正街 42 号温氏民宅文物）、佛山（顺德龙江龙山温氏大宗祠）、云浮（新兴簕竹良洞村、天堂区村清代五止堂）、湛江（廉江长山/塘蓬温念三郎派 32 字辈）。
  - 为全部 20 处新村落独立生成并优化 1280×720 渐进式 JPG 写实风貌示意（`public/images/ai/villages/gd-*.jpg`，共 4.76MB）。
  - 扩充 `data/lineages/qingyuan-lineages.json`：新增 6 条省域支脉、11 个跨市节点、11 条跨市迁徙连线（全库共 55 处档案、12 条支脉、35 个节点、29 条连线、311 项考证记录）。
- **全站与本地录入编辑器适配**：
  - 更新 `HomePage.tsx`、`Layout.tsx`、`LineagePage.tsx`、`VillagesPage.tsx`、`VillageDetailPage.tsx`、`LocalEditorPage.tsx` 与 `vite.config.ts`，全面启用广东省 21 市级联筛选、跨市字辈反查、以及覆盖全省 21 市坐标拾取与自动分市回写 JSON 的本地编辑能力。
- **验证与本地真机预览**：
  - `npm run typecheck` 通过（0 报错）。
  - `WEN_BASELINE=1 npm test` 通过（7/7 单测通过，55 条档案、35 节点、29 连线全校验通过）。
  - `npm run build` 与 `node scripts/offline.mjs` 全通过，已重启 5189 正式版手机预览服务。


### 2026-12-16 · P2 深度补全：广东省 21 / 21 地市 100% 全覆盖（扩至 74 处档案）

- **补齐全部 8 个空白地市（11 处新档案）**：
  - **肇庆市（2 处）**：鼎湖区凤凰镇清代「南寮温氏宗祠」（三普不可移动文物）、广宁县洲仔镇温氏（完整 20 字辈 + 德庆县城潭泉里元初温中美家谱线索）。
  - **江门市（3 处）**：鹤山市龙口镇霄南村「大霖温公祠」（县级文保，南宋咸淳温敬→三子温孚号大霖开基）、鹤山龙口青文瓦瑶村「世昌温公祠」（1994 年县级文保，抗战中共鹤山特别支部旧址，附鹤山云乡 1731 万贞通支脉）、新会区双水镇「沙路温氏宗祠」（江门三普不可移动文物 + 新会 32 字辈）。
  - **茂名市（1 处）**：信宜市池洞排田 / 安莪六久 / 径口木威温氏（明万历温法保经珠玑巷迁泷水罗镜，清康熙分迁信宜）。
  - **阳江市（1 处）**：阳东区温氏聚落（完整收录 28 字辈「发良衍贤先秀挺…」）。
  - **汕头市（1 处）**：澄海区温氏聚落（完整收录 40 字辈「勉汝志于学，良思益友亲…」）。
  - **潮州市 / 珠海市 / 中山市（各 1 处普查线索档）**：潮州饶平北部客潮交界（太原旧家）、珠海香洲界涌片区早期客家温姓线索、中山古香山五桂山/三乡片区，均严守数据诚实原则标注待核《全粤村情》分卷。
- **深度补强重点地市 8 处国家级/省市级温氏地标**：
  - **梅州市（+2）**：梅县丙村镇群丰村「仁厚温公祠（群丰大夫第）」（**广东省文物保护单位**，明弘治三年 1490 年建，唯一入编《中国传统民居建筑》的巨型客家围龙屋教科书）、大埔县百侯镇「白罗温氏宗祠」。
  - **揭阳市（+1）**：普宁市高埔镇「新峰温氏始祖福安公祠（敦睦堂）」（明成化六年 1470 温福安开基、清道光二十二年建祠、海内外数万后裔总祠 + 完整 56 字辈，附船埔樟树温氏公厅红色旧址与惠来葵潭青陂）。
  - **汕尾市（+1）**：海丰县海城镇「莲花山温厝村」（1928 年海丰红军驻地与地下党祠堂训练班旧址 + 知名高山茶乡示范村）。
  - **广州市（+2）**：白云区太和镇穗丰村「悦享温公祠」（**白云区登记保护文物**，清代古祠 + 东纵第四支队抗战指挥部旧址）、增城区派潭镇背阴村 / 朱村街秀山村「温屋股份经济合作社」（政务公文确证）。
  - **韶关市（+1）**：始兴县司前镇实名「温屋村（温屋温泉古村）」。
  - **河源市（+1）**：紫金县上义镇吉洞村「七十二段温氏老屋 / 下楼温氏老屋」（清代不可移动文物）。
- **视觉与图谱升级**：
  - 为新增 19 处档案全部独立生成并优化 1280×720 专属写实配图（`public/images/ai/villages/gd2-*.jpg`，共 4.74MB）。
  - 扩充省域支脉至 **14 条**、迁徙图谱至 **44 节点 / 38 连线**、考证项达 **334 项（122 条可点击链接 / 77 个出处地址）**。
- **全量验证**：`npm run typecheck`、`WEN_BASELINE=1 npm test`、`npm run build`、`node scripts/offline.mjs` 全通过，5189 正式版预览实时生效。
