# 中华温氏村落志 · 静态构建与上线部署指南（DEPLOY_GUIDE）

> **适用版本**：P10+ 正式版（全国 34/34 省区市 · 2,653 处档案 · 192 条支脉 · 440 图谱节点 · 35 份离线 GeoJSON · HLS 无损切片高清短片）
> **构建产物**：纯前端静态站点 `dist/`（约 254 MB / ~1,980 文件，**全站最大单文件仅 6.2 MB，100% 满足 25 MB 单文件上限**），生产构建自动剥离 `/api/local-data` 本地写盘中间件，零后端依赖。

---

## 一、上线前必跑校验清单

部署或发布任何新版本前，请在项目根目录执行以下完整校验：

```bash
# 1. TypeScript 静态类型检查
npm run typecheck

# 2. 全量单元测试 + 1,600 处档案 / 迁徙图谱 / 区划索引完整性校验
WEN_BASELINE=1 npm test

# 3. 考证出处与来源链接巡检
npm run review

# 4. 确认无缺失/待补封面图（输出应为 0 行）
node scripts/pending-images.mjs

# 5. 执行正式版生产构建（输出至 dist/，含分块代码与验收页）
npm run build
```

---

## 二、可选环境变量配置（高德精准村口地图）

站点默认使用 **35 份全离线 GeoJSON 地图**（`public/geo/<code>.json`），无需任何 API Key 即可开箱使用全国 → 省级 → 市/区县三级交互下钻，且默认支持免 Key 一键唤起高德导航（`uri.amap.com`）。

若希望在站内直接嵌入高德卫星影像与路网交互底图，请在构建环境或 `.env.local` 中配置免费高德 Web JS API Key：

```bash
VITE_AMAP_KEY=你的高德Web端JS_API_Key
VITE_AMAP_SECURITY_CODE=你的高德安全密钥
```

> 安全提示：`.env.local` 已在 `.gitignore` 中排除，请勿将真实 Key 提交至公开仓库。

---

## 三、常见静态托管平台部署方案

由于项目采用 React Router `BrowserRouter`（历史模式路由 `/villages/:id`、`/lineage`），部署时必须配置 **SPA 路由回退至 `/index.html`**。

### 首选方案：腾讯云 EdgeOne Pages（已内置 `edgeone.json` + 无损 HLS 切片，开箱即用）

1. 在腾讯云 EdgeOne Pages 控制台选择 **「连接 Git 仓库」** 并授权导入 `wenwenwen888/Wen`（分支 `main`）。
   > 注意：全站约 1,980 个静态文件，请务必使用 **Git 自动构建**（支持最多 20,000 文件），不要用控制台手动拖文件夹直传（仅限 1,000 文件）。
2. 构建配置填写：
   - **Framework Preset**：`Vite`
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
   - **Node.js Version**：`18` 或 `20`
3. 仓库根目录已内置官方路由与缓存配置 **[edgeone.json](../edgeone.json)**：
   - 自动将所有 SPA 路由（如 `/villages/:id`、`/lineage`）透明重写至 `/index.html`；
   - 自动为 `/film/hls/*.m3u8` 与 `/film/hls/*.ts` 注入标准流媒体 MIME 头与 CDN 长期缓存。
4. 首页纪录片已采用 **无损 HLS 切片（26 个 1.2–4.8 MB 分片）**，整站最大单文件仅 6.2 MB，远低于 EdgeOne Pages 25 MB 单文件限制，且 Safari 原生播放、Chrome/安卓自动通过 `hls.js` 按需流式播放。

### 方案 A：Vercel（支持全球 CDN 与大文件）

1. 导入 GitHub 仓库（Framework Preset 选择 `Vite`）。
2. Build Command：`npm run build`，Output Directory：`dist`。
3. 如需 SPA 回退，可在仓库根目录放置 `vercel.json`：

```json
{
  "rewrites": [
    { "source": "/((?!assets/|geo/|images/|film/|.*\\.html).*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/(assets|geo|images|film)/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}
```

### 方案 B：Cloudflare Pages（注意单文件 25 MiB 限制）

1. Build Command：`npm run build`，Build output directory：`dist`。
2. 在 `public/_redirects` 添加一行实现 SPA 回退：

```text
/* /index.html 200
```

> 注意：首页高清纪录片 `public/film/wen.mp4` 体积约 **22–50 MB**（不同编码版本），若超过 Cloudflare Pages 单文件 25 MiB 上限，建议将 `wen.mp4` 托管至 Cloudflare R2 / 阿里云 OSS / 对象存储，并在 `src/pages/HomePage.tsx` 替换为外链地址。

### 方案 C：自有服务器 + Nginx（国内访问速度最快）

将 `npm run build` 生成的 `dist/` 上传至服务器（如 `/var/www/wen-chronicle`），配置 Nginx：

```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/wen-chronicle;
    index index.html;

    # 开启静态资源压缩（大幅减小数据分包与 GeoJSON 传输体积）
    gzip on;
    gzip_min_length 1024;
    gzip_types text/plain text/css application/json application/javascript text/xml image/svg+xml;

    # 静态构建块、离线地图与配图长缓存
    location ~* ^/(assets|geo|images|film)/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # SPA 前端路由回退
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 方案 D：本地与局域网手机只读验收（零配置）

```bash
npm run build
node scripts/serve.mjs
```

启动后电脑访问 `http://127.0.0.1:5189/`，同 Wi-Fi 手机访问终端输出的局域网 IP（如 `http://192.168.x.x:5189/`）。

---

## 四、生产分包结构说明（P3.8 优化后）

通过 `vite.config.ts` 显式拆分与 `src/App.tsx` 路由按需懒加载，正式构建产物自动拆分为以下独立缓存块：

| 分块文件 | 内容说明 | 缓存收益 |
|---|---|---|
| `react-vendor-*.js` | React / ReactDOM / React Router | 极少变动，长期命中强缓存 |
| `echarts-*.js` | ECharts 地图与力导向图谱引擎 | 与业务代码解耦，独立缓存 |
| `ui-vendor-*.js` | Lucide 图标库与 Fuse.js 模糊搜索 | 独立缓存 |
| `villages-guangdong-*.js` | 广东省 303 处村落档案 | 按大区拆分，更新单省不影响其他块 |
| `villages-hakka-core-*.js` | 闽桂赣客家核心区档案 | 按大区拆分 |
| `villages-national-*.js` | 全国其余 30 省区市档案 | 按大区拆分 |
| `lineage-regions-*.js` | 164 条全国支脉、图谱与 34 省区划索引 | 独立缓存 |
| `public/geo/<code>.json` | 全国 + 34 省区市 35 份离线 GeoJSON | 访问到对应省份时才按需拉取 |
