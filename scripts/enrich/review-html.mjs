#!/usr/bin/env node
/**
 * 生成本地可视化人工审阅 HTML 页面（零依赖、可勾选采纳/驳回并导出审阅决定 JSON）
 */
import fs from 'node:fs'
import path from 'node:path'

const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

export function buildReviewHtml(queuePath, outHtmlPath) {
  const payload = JSON.parse(fs.readFileSync(queuePath, 'utf8'))
  const items = payload.items || []
  const st = payload.stats || {}

  const cards = items.map(item => {
    const mca = item.mca
    const ex = item.extracted || {}
    const upd = item.proposedUpdates || {}
    const tags = []
    if (mca) tags.push(`<span class="tag ${mca.confidence === 'high' ? 'high' : 'med'}">国家地名库 · ${mca.confidence === 'high' ? '高置信' : '待复核'}</span>`)
    if (ex.surnameConfirmed) tags.push('<span class="tag ok">温姓实证</span>')
    if (ex.migrationDetail) tags.push('<span class="tag ok">迁徙来历</span>')
    if (ex.founder) tags.push(`<span class="tag ok">始祖：${esc(ex.founder)}</span>`)
    if (ex.hallName) tags.push(`<span class="tag ok">宗祠：${esc(ex.hallName)}</span>`)
    if (upd.coordinates) tags.push('<span class="tag coord">坐标升级 → exact</span>')
    if (item.wikimedia) tags.push('<span class="tag wiki">维基文库/百科线索</span>')
    if (item.apiEnrich?.found) tags.push('<span class="tag api">API深挖</span>')

    const defaultChecked = mca?.confidence === 'high' ? 'checked' : ''
    const quoteBlocks = []
    if (mca) {
      quoteBlocks.push(`
        <div class="box">
          <b>民政部国家地名信息库原文</b>（匹配名：${esc(mca.standardName)} · ${esc(mca.provinceName)}${esc(mca.cityName)}${esc(mca.areaName)} · 代码 ${esc(mca.placeCode)}）
          ${mca.placeOrigin ? `<p><b>来历：</b>${esc(mca.placeOrigin)}</p>` : ''}
          ${mca.placeMeaning ? `<p><b>含义：</b>${esc(mca.placeMeaning)}</p>` : ''}
          ${mca.placeHistory ? `<p><b>沿革：</b>${esc(mca.placeHistory)}</p>` : ''}
          ${upd.coordinates ? `<p><b>坐标升级：</b>${esc(item.currentPrecision)} → exact (${upd.coordinates.lat}, ${upd.coordinates.lng})</p>` : ''}
          <a href="${esc(mca.url)}" target="_blank" rel="noreferrer">查看国家地名库原始接口 JSON ↗</a>
        </div>`)
    }
    if (item.wikimedia) {
      for (const w of [...(item.wikimedia.wikisource || []), ...(item.wikimedia.wikipedia || [])]) {
        quoteBlocks.push(`
          <div class="box wiki-box">
            <b>${esc(w.title)}</b>
            <p>${esc(w.snippet)}</p>
            <a href="${esc(w.url)}" target="_blank" rel="noreferrer">打开原文 ↗</a>
          </div>`)
      }
    }
    if (item.apiEnrich?.found) {
      quoteBlocks.push(`
        <div class="box api-box">
          <b>联网 API 提炼结果（${esc(item.apiEnrich.provider)}）</b>
          <pre>${esc(JSON.stringify(item.apiEnrich, null, 2))}</pre>
        </div>`)
    }

    return `<article class="card" data-conf="${esc(item.confidence)}" data-has-mig="${Boolean(ex.migrationDetail)}" data-has-surname="${Boolean(ex.surnameConfirmed)}">
      <div class="card-head">
        <label class="pick"><input type="checkbox" class="approve-box" value="${esc(item.villageId)}" ${defaultChecked}> 采纳此条补全</label>
        <div class="meta">${esc((item.regionPath || []).join(' / '))} · 原覆盖率 ${item.currentCoverage ?? '-'}%</div>
      </div>
      <h2>${esc(item.villageName)} <small>(${esc(item.villageId)})</small></h2>
      <div class="tags">${tags.join(' ')}</div>
      ${quoteBlocks.join('')}
    </article>`
  }).join('\n')

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>P5 自动化补全审阅页 · ${esc(payload.runId)}</title>
<style>
  *{box-sizing:border-box}
  body{max-width:1020px;margin:0 auto;padding:24px 16px 80px;font:15px/1.65 system-ui,-apple-system,sans-serif;background:#f5f3ea;color:#1d352e}
  header{background:#123f37;color:#fffaf0;padding:24px;border-radius:14px;margin-bottom:16px}
  header h1{margin:0 0 8px;font-size:24px}
  .stats{display:flex;flex-wrap:wrap;gap:12px;font-size:14px;color:#f3d89c}
  .bar{position:sticky;top:0;z-index:5;background:#f5f3ea;padding:10px 0;border-bottom:1px solid #ddd7c5;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  button,select{padding:8px 12px;border-radius:8px;border:1px solid #c5ccb9;background:#fff;color:#163d33;font:inherit;cursor:pointer}
  button.primary{background:#155346;color:#fff;border-color:#155346;font-weight:600}
  .card{background:#fffef9;border:1px solid #e0dcd0;border-radius:12px;padding:16px;margin:12px 0}
  .card-head{display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:6px}
  .pick{font-weight:600;color:#155346;cursor:pointer}
  .meta{font-size:13px;color:#7a623c}
  h2{margin:4px 0 8px;font-size:19px}
  h2 small{font-size:12px;color:#7a7a7a;font-weight:400}
  .tags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
  .tag{font-size:12px;padding:2px 8px;border-radius:99px;background:#e6ede9;color:#184e41}
  .tag.high{background:#155346;color:#fff}
  .tag.med{background:#d99a2b;color:#fff}
  .tag.ok{background:#2d6a4f;color:#fff}
  .tag.coord{background:#1d4e89;color:#fff}
  .tag.wiki{background:#6b4f9e;color:#fff}
  .tag.api{background:#9e3b33;color:#fff}
  .box{background:#f8f6ee;border-left:3px solid #155346;padding:10px 12px;margin-top:8px;border-radius:6px}
  .wiki-box{border-left-color:#6b4f9e}
  .api-box{border-left-color:#9e3b33}
  .box p{margin:4px 0}
  a{color:#0c6654}
  pre{white-space:pre-wrap;font-size:12px;overflow:auto;max-height:220px}
</style>
</head>
<body>
<header>
  <h1>中华温氏村落志 · P5 自动化采集审阅台（${esc(payload.runId)}）</h1>
  <div class="stats">
    <span>扫描：${st.processed ?? 0} 条</span>
    <span>命中入队：${items.length} 条</span>
    <span>地名库高置信：${st.mcaHigh ?? 0} 条</span>
    <span>温姓实证：${st.surnameHits ?? 0} 条</span>
    <span>迁徙来历：${st.migrationHits ?? 0} 条</span>
    <span>坐标可升级：${st.coordUpgrades ?? 0} 条</span>
  </div>
</header>
<div class="bar">
  <select id="filter">
    <option value="all">显示全部 (${items.length})</option>
    <option value="high">仅看高置信度</option>
    <option value="mig">仅看含迁徙来历</option>
    <option value="surname">仅看含温姓实证</option>
  </select>
  <button id="selectHigh">全选高置信度</button>
  <button id="selectNone">取消全选</button>
  <button class="primary" id="exportBtn">导出已选决定 JSON</button>
  <span id="counter"></span>
</div>
${cards || '<p>本轮暂无命中候选条目。</p>'}
<script>
  const boxes = () => [...document.querySelectorAll('.approve-box')];
  const updateCount = () => {
    const n = boxes().filter(b => b.checked).length;
    document.getElementById('counter').textContent = '已勾选 ' + n + ' / ' + boxes().length + ' 条';
  };
  document.addEventListener('change', e => { if (e.target.classList.contains('approve-box')) updateCount(); });
  document.getElementById('filter').onchange = e => {
    const v = e.target.value;
    for (const c of document.querySelectorAll('.card')) {
      c.hidden = (v === 'high' && c.dataset.conf !== 'high') ||
                 (v === 'mig' && c.dataset.hasMig !== 'true') ||
                 (v === 'surname' && c.dataset.hasSurname !== 'true');
    }
  };
  document.getElementById('selectHigh').onclick = () => {
    for (const c of document.querySelectorAll('.card')) {
      const b = c.querySelector('.approve-box');
      if (b) b.checked = c.dataset.conf === 'high';
    }
    updateCount();
  };
  document.getElementById('selectNone').onclick = () => { boxes().forEach(b => b.checked = false); updateCount(); };
  document.getElementById('exportBtn').onclick = () => {
    const approvedIds = boxes().filter(b => b.checked).map(b => b.value);
    const blob = new Blob([JSON.stringify({ runId: ${JSON.stringify(payload.runId)}, approvedIds }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = ${JSON.stringify(payload.runId + '.approved.json')};
    a.click();
  };
  updateCount();
</script>
</body>
</html>`

  fs.writeFileSync(outHtmlPath, html)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const queuePath = process.argv[2]
  if (!queuePath) {
    console.error('用法: node scripts/enrich/review-html.mjs <queue.json> [out.html]')
    process.exit(1)
  }
  const outHtml = process.argv[3] || queuePath.replace(/\.queue\.json$/, '.review.html')
  buildReviewHtml(queuePath, outHtml)
  console.log('已生成审阅页:', path.relative(process.cwd(), outHtml))
}
