# 中华温氏村落志 · 本地自动化材料补全工具（`scripts/enrich/`）

这是一套跑在你本地 Mac 上的独立自动化资料补全工具：**不消耗 IDE/AI 对话额度、单线程慢速防封、支持随时中断断点续传、绝不直接脏写 `data/villages/`。**

## 一、快速开始（纯 0 额度模式）

```bash
# 1. 抽样 30 个全国村落试跑（耗时约 2 分钟）
npm run enrich:sample

# 2. 按 P5 分阶段后台跑整批（例如 P5.1 华南客家核心，约 780 条）
node scripts/enrich/run.mjs --batch p5.1 --delay 1800 --run-id p51-hakka

# 3. 中途按 Ctrl+C 停掉后，下次加 --resume 接着跑，不重跑已查村落
node scripts/enrich/run.mjs --batch p5.1 --delay 1800 --run-id p51-hakka --resume
```

可用批次：
- `p5.1`：广东 / 福建 / 江西（非宁都小组） / 广西
- `p5.2`：山东 / 河南 / 山西 / 河北
- `p5.3`：四川 / 重庆 / 湖南 / 湖北 / 浙江 / 江苏 / 安徽
- `p5.4`：其余 19 省区市（陕甘云贵东北边疆港澳台琼沪）
- `p5.5`：江西宁都 220+ 小组专题

## 二、审阅与安全合并

每轮跑完都会在 `data/enrichment-queue/` 下自动生成 3 个文件：
- `<run-id>.checkpoint.json`：断点进度文件
- `<run-id>.queue.json`：候选补全队列（附完整官方原文与真实 URL）
- `<run-id>.review.html`：**本地可视化审阅网页**（直接双击在浏览器打开，可勾选采纳/驳回并导出 `.approved.json`）

```bash
# 预览将写入的改动（--dry-run 不改任何文件）
node scripts/enrich/apply.mjs --queue data/enrichment-queue/p51-hakka.queue.json --auto-mca-high --dry-run

# 仅合并人工导出的审阅决定（最稳妥）
node scripts/enrich/apply.mjs --queue data/enrichment-queue/p51-hakka.queue.json --approved ~/Downloads/p51-hakka.approved.json

# 或自动合并国家地名库高置信度原文记录
node scripts/enrich/apply.mjs --queue data/enrichment-queue/p51-hakka.queue.json --auto-mca-high

# 合并后必跑校验与重建
WEN_BASELINE=1 npm test && npm run review && npm run build
```

## 三、按需开启「自备 API Key 联网深挖补刀」（可选）

如果跑完 0 额度免费源后，想针对仍缺「宗祠 / 始祖 / 字辈」的重点村落补刀：
1. 复制模板：`cp scripts/enrich/env.example .env.enrich`（`.env.enrich` 已被 `.gitignore` 忽略）
2. 填入 `GEMINI_API_KEY`（推荐，自带 Google Search Grounding）或 `BOCHA_API_KEY` + `LLM_API_KEY`
3. 带 `--use-api` 和预算上限 `--max-api-calls` 启动：

```bash
node scripts/enrich/run.mjs --batch p5.1 --only-thin --use-api --max-api-calls 50 --run-id p51-api
```

## 四、其他维护脚本

```bash
# 批量还原临时跳转链接（vertexaisearch）为真实永久直链
node scripts/enrich/resolve-redirects.mjs
```
