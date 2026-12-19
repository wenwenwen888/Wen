#!/usr/bin/env node
/**
 * 中华温氏村落志 · 本地自动化材料补全采集器（0 对话额度 / 断点续传 / 绝不脏写原库）
 *
 * 用法示例：
 *   node scripts/enrich/run.mjs --sample 30 --run-id p50-sample
 *   node scripts/enrich/run.mjs --batch p5.1 --delay 1800 --run-id p51-hakka
 *   node scripts/enrich/run.mjs --province 河南,山西 --limit 100 --resume --run-id p52-hn-sx
 *   node scripts/enrich/run.mjs --batch p5.2 --use-api --max-api-calls 50 --run-id p52-api
 */
import fs from 'node:fs'
import path from 'node:path'
import { loadAllVillages, filterEntries, loadEnvFile, P5_BATCHES, isRealText } from './lib/data.mjs'
import { queryMcaForVillage, sleep } from './lib/mca.mjs'
import { queryWikimediaForVillage } from './lib/wikimedia.mjs'
import { extractStructuredFactsFromMca, optionalApiDeepEnrich } from './lib/extractor.mjs'
import { buildReviewHtml } from './review-html.mjs'

function parseArgs(argv) {
  const opts = {
    batch: null,
    province: null,
    city: null,
    sample: 0,
    limit: 0,
    onlyZero: false,
    onlyThin: false,
    skipHasMca: true,
    delay: 1600,
    runId: null,
    resume: false,
    skipWiki: false,
    useApi: false,
    maxApiCalls: 30,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--batch') opts.batch = argv[++i]
    else if (a === '--province') opts.province = argv[++i]
    else if (a === '--city') opts.city = argv[++i]
    else if (a === '--sample') opts.sample = Number(argv[++i] || 30)
    else if (a === '--limit') opts.limit = Number(argv[++i] || 0)
    else if (a === '--only-zero') opts.onlyZero = true
    else if (a === '--only-thin') opts.onlyThin = true
    else if (a === '--include-has-mca') opts.skipHasMca = false
    else if (a === '--delay') opts.delay = Math.max(800, Number(argv[++i] || 1600))
    else if (a === '--run-id') opts.runId = argv[++i]
    else if (a === '--resume') opts.resume = true
    else if (a === '--skip-wiki') opts.skipWiki = true
    else if (a === '--use-api') opts.useApi = true
    else if (a === '--max-api-calls') opts.maxApiCalls = Number(argv[++i] || 30)
    else if (a === '--help' || a === '-h') {
      console.log(`用法: node scripts/enrich/run.mjs [选项]
  --batch <p5.1|p5.2|p5.3|p5.4|p5.5>  按 P5 批次筛选村落
  --province <广东,福建>               按省份筛选（逗号分隔）
  --city <清远>                        按地市筛选
  --sample <N>                         跨省份均匀抽样 N 个村落（适合试跑）
  --limit <N>                          本次最多处理 N 条
  --only-zero                          仅处理当前材料覆盖 0% 的村落
  --only-thin                          仅处理缺始祖/具体祠名/字辈或未查地名库的村落
  --include-has-mca                    不跳过已接入国家地名库的村落
  --delay <毫秒>                       国家地名库单次请求间隔（默认 1600ms，防限流）
  --skip-wiki                          跳过维基文库/维基百科检索（提速）
  --run-id <名称>                      任务标识（用于断点续传与输出队列文件名）
  --resume                             从上次中断处继续跑
  --use-api                            开启自备 API 联网深挖插件（需配置 .env.enrich）
  --max-api-calls <N>                  本次最多调用自备 API 次数（默认 30，防超预算）`)
      process.exit(0)
    }
  }
  if (!opts.runId) {
    const tag = opts.batch || (opts.sample ? `sample-${opts.sample}` : 'custom')
    const stamp = new Date().toISOString().slice(0, 10)
    opts.runId = `${tag}-${stamp}`
  }
  return opts
}

function buildProposals(entry, mcaRes, wikiRes, apiRes) {
  const v = entry.village
  const proposals = {
    villageId: v.id,
    villageName: v.name,
    regionPath: v.regionPath,
    file: entry.file,
    currentCoverage: entry.coverage.score,
    currentPrecision: v.coordinates?.precision || 'unknown',
    status: 'no_hit', // hit | no_hit
    confidence: 'low',
    mca: null,
    extracted: null,
    wikimedia: null,
    apiEnrich: null,
    proposedFindings: [],
    proposedUpdates: {},
  }

  if (mcaRes?.hit && mcaRes.record) {
    const rec = mcaRes.record
    const facts = extractStructuredFactsFromMca(rec)
    proposals.mca = {
      confidence: mcaRes.confidence,
      score: mcaRes.score,
      townVerified: mcaRes.townVerified,
      ...rec,
    }
    proposals.extracted = facts
    proposals.status = 'hit'
    proposals.confidence = mcaRes.confidence

    // 1. 国家标准地名区划与来历考证项
    const detailParts = []
    if (rec.placeCode) detailParts.push(`标准地名代码 ${rec.placeCode}（${rec.placeType || '农村居民点'}）`)
    if (rec.placeOrigin) detailParts.push(`来历：${rec.placeOrigin}`)
    if (rec.placeMeaning && rec.placeMeaning !== rec.placeOrigin) detailParts.push(`含义：${rec.placeMeaning}`)
    if (rec.placeHistory) detailParts.push(`沿革：${rec.placeHistory.slice(0, 180)}`)

    proposals.proposedFindings.push({
      item: '国家标准地名建档与来历核实',
      source: '民政部《中国·国家地名信息库》',
      status: mcaRes.confidence === 'high' ? '已核原文' : '已核目录',
      url: rec.url,
      detail: detailParts.join('；'),
    })

    // 2. 若官方原文确认温姓得名/居住，补充温姓居住考证项
    if (facts.surnameConfirmed) {
      proposals.proposedFindings.push({
        item: '温姓居住',
        source: '民政部《中国·国家地名信息库》',
        status: mcaRes.confidence === 'high' ? '已核原文' : '待核',
        url: rec.url,
        detail: (rec.placeMeaning || rec.placeOrigin || '').slice(0, 220),
      })
    }

    // 3. 若官方原文记载迁徙年代/迁出地，补充迁徙考证项
    if (facts.migrationDetail) {
      proposals.proposedFindings.push({
        item: '迁徙',
        source: '民政部《中国·国家地名信息库》',
        status: mcaRes.confidence === 'high' ? '已核原文' : '待核',
        url: rec.url,
        detail: facts.migrationDetail.slice(0, 220),
      })
    }

    // 4. 若当前坐标非 exact 且国家地名库提供了精确坐标，建议升级坐标
    if (rec.coords && v.coordinates?.precision !== 'exact') {
      proposals.proposedUpdates.coordinates = {
        lat: rec.coords.lat,
        lng: rec.coords.lng,
        precision: 'exact',
        note: `民政部国家地名信息库实体坐标（${rec.standardName}，代码 ${rec.placeCode}）`,
      }
    }

    // 5. 若当前缺开基始祖/具体宗祠且官方原文直接点名，列入候选更新
    if (facts.founder && !isRealText(v.lineage?.founder)) {
      proposals.proposedUpdates.founder = facts.founder
    }
    const curHall = v.ancestralHall?.shrineName || v.ancestralHall?.hallName || ''
    if (facts.hallName && (!isRealText(curHall) || curHall.trim() === '太原堂')) {
      proposals.proposedUpdates.hallName = facts.hallName
    }
    if (facts.timelineEvents.length) {
      proposals.proposedUpdates.timelineEvents = facts.timelineEvents
    }
  }

  // 维基文库/维基百科线索（一律按“待核线索/已核目录”供人工复核，绝不直接冒充已核原文）
  if (wikiRes && (wikiRes.wikisource.length || wikiRes.wikipedia.length)) {
    proposals.wikimedia = wikiRes
    proposals.status = 'hit'
    for (const ws of wikiRes.wikisource.slice(0, 2)) {
      proposals.proposedFindings.push({
        item: '方志查阅线索',
        source: `维基文库《${ws.title}》`,
        status: '地方志/史料线索',
        url: ws.url,
        detail: ws.snippet.slice(0, 220),
      })
    }
    for (const wp of wikiRes.wikipedia.slice(0, 1)) {
      proposals.proposedFindings.push({
        item: '百科词条线索',
        source: `维基百科「${wp.title}」`,
        status: '二手资料待核',
        url: wp.url,
        detail: wp.snippet.slice(0, 220),
      })
    }
  }

  // 可选 API 深挖结果（全部先作为待人工复核的候选证据入队）
  if (apiRes?.ok && apiRes.found) {
    proposals.apiEnrich = apiRes
    proposals.status = 'hit'
    for (const s of (apiRes.sources || []).slice(0, 3)) {
      if (!s.url || !/^https?:\/\//.test(s.url) || !s.detail) continue
      proposals.proposedFindings.push({
        item: s.item || '公开史料待核',
        source: s.title || '联网检索来源',
        status: '公开网页核证',
        url: s.url,
        detail: String(s.detail).slice(0, 240),
      })
    }
    if (apiRes.founder && !isRealText(v.lineage?.founder) && !proposals.proposedUpdates.founder) {
      proposals.proposedUpdates.founder = apiRes.founder
    }
    if (apiRes.hallName && !proposals.proposedUpdates.hallName) {
      proposals.proposedUpdates.hallName = apiRes.hallName
    }
    if (Array.isArray(apiRes.generationPoem) && apiRes.generationPoem.length >= 4 && !(v.lineage?.generationPoem?.length)) {
      proposals.proposedUpdates.generationPoem = apiRes.generationPoem
    }
  }

  return proposals
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const env = loadEnvFile('.env.enrich')
  const outDir = path.resolve('data/enrichment-queue')
  fs.mkdirSync(outDir, { recursive: true })

  const checkpointPath = path.join(outDir, `${opts.runId}.checkpoint.json`)
  const queuePath = path.join(outDir, `${opts.runId}.queue.json`)
  const reviewPath = path.join(outDir, `${opts.runId}.review.html`)

  const allEntries = loadAllVillages()
  const targets = filterEntries(allEntries, opts)

  let checkpoint = { runId: opts.runId, startedAt: new Date().toISOString(), processedIds: [], stats: { processed: 0, mcaHits: 0, mcaHigh: 0, surnameHits: 0, migrationHits: 0, coordUpgrades: 0, wikiHits: 0, apiCalls: 0, apiHits: 0, errors: 0 } }
  let queueItems = []

  if (opts.resume && fs.existsSync(checkpointPath)) {
    checkpoint = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'))
    if (fs.existsSync(queuePath)) {
      const prev = JSON.parse(fs.readFileSync(queuePath, 'utf8'))
      queueItems = prev.items || []
    }
    console.log(`[恢复断点] 已加载 ${checkpoint.processedIds.length} 条历史进度，继续处理剩余村落...`)
  }

  const doneSet = new Set(checkpoint.processedIds)
  const pending = targets.filter(e => !doneSet.has(e.village.id))

  console.log(`\n=== 中华温氏村落志 · 自动化材料采集器 (${opts.runId}) ===`)
  if (opts.batch) console.log(`批次: ${P5_BATCHES[opts.batch.toLowerCase()].label}`)
  console.log(`目标村落: ${targets.length} 条 | 待处理: ${pending.length} 条 | 间隔: ${opts.delay}ms`)
  console.log(`模式: ${opts.useApi ? `免费公开源 + 自备 API 补刀（上限 ${opts.maxApiCalls} 次）` : '纯 0 额度免费公开源（国家地名库 + 维基文库/百科）'}`)
  console.log(`输出队列: ${path.relative(process.cwd(), queuePath)}\n`)

  const saveProgress = () => {
    checkpoint.updatedAt = new Date().toISOString()
    fs.writeFileSync(checkpointPath, JSON.stringify(checkpoint, null, 2))
    fs.writeFileSync(queuePath, JSON.stringify({
      runId: opts.runId,
      generatedAt: new Date().toISOString(),
      options: opts,
      stats: checkpoint.stats,
      items: queueItems,
    }, null, 2))
  }

  for (let i = 0; i < pending.length; i++) {
    const entry = pending[i]
    const v = entry.village
    const tag = `[${i + 1}/${pending.length}] ${entry.province}/${entry.district}/${v.name}`

    let mcaRes = null
    let wikiRes = null
    let apiRes = null

    try {
      mcaRes = await queryMcaForVillage(entry, { delayMs: opts.delay })
      if (!opts.skipWiki) {
        wikiRes = await queryWikimediaForVillage(entry, { delayMs: 500 })
      }
      // 仅当用户开启 --use-api 且未超预算，且免费源未查到具体宗祠/始祖时才调用自备 API 补刀
      const mcaHasDeep = mcaRes?.hit && (mcaRes.record?.placeMeaning?.length > 25)
      if (opts.useApi && checkpoint.stats.apiCalls < opts.maxApiCalls && !mcaHasDeep) {
        checkpoint.stats.apiCalls++
        apiRes = await optionalApiDeepEnrich(entry, env)
        if (apiRes?.ok && apiRes.found) checkpoint.stats.apiHits++
        await sleep(800)
      }
    } catch (err) {
      checkpoint.stats.errors++
      console.log(`${tag} -> 异常: ${err.message}`)
    }

    const proposal = buildProposals(entry, mcaRes, wikiRes, apiRes)
    checkpoint.processedIds.push(v.id)
    checkpoint.stats.processed++

    if (proposal.mca) {
      checkpoint.stats.mcaHits++
      if (proposal.mca.confidence === 'high') checkpoint.stats.mcaHigh++
      if (proposal.extracted?.surnameConfirmed) checkpoint.stats.surnameHits++
      if (proposal.extracted?.migrationDetail) checkpoint.stats.migrationHits++
      if (proposal.proposedUpdates.coordinates) checkpoint.stats.coordUpgrades++
    }
    if (proposal.wikimedia) checkpoint.stats.wikiHits++

    if (proposal.status === 'hit') {
      queueItems.push(proposal)
      const badges = []
      if (proposal.mca) badges.push(`地名库[${proposal.mca.confidence}]`)
      if (proposal.extracted?.surnameConfirmed) badges.push('温姓实证')
      if (proposal.extracted?.migrationDetail) badges.push('迁徙来历')
      if (proposal.extracted?.founder) badges.push(`始祖:${proposal.extracted.founder}`)
      if (proposal.extracted?.hallName) badges.push(`祠:${proposal.extracted.hallName}`)
      if (proposal.proposedUpdates.coordinates) badges.push('精确坐标↑')
      if (proposal.wikimedia) badges.push(`维基+${proposal.wikimedia.wikisource.length + proposal.wikimedia.wikipedia.length}`)
      if (proposal.apiEnrich?.found) badges.push('API深挖')
      console.log(`✓ ${tag} => ${badges.join(' | ')}`)
    } else {
      console.log(`· ${tag} => 暂未命中${mcaRes?.error ? ` (${mcaRes.error})` : ''}`)
    }

    // 每 5 条或最后一条落盘断点，随时 Ctrl+C 都不丢数据
    if ((i + 1) % 5 === 0 || i === pending.length - 1) {
      saveProgress()
    }
  }

  saveProgress()
  buildReviewHtml(queuePath, reviewPath)

  const st = checkpoint.stats
  const pct = n => st.processed ? `${Math.round(100 * n / st.processed)}%` : '0%'
  console.log(`\n=== 本轮采集完成 (${opts.runId}) ===`)
  console.log(`共扫描: ${st.processed} 条 | 命中队列: ${queueItems.length} 条 (${pct(queueItems.length)})`)
  console.log(`  · 国家地名库命中: ${st.mcaHits} (${pct(st.mcaHits)})，其中高置信度 ${st.mcaHigh}`)
  console.log(`  · 官方温姓实证:   ${st.surnameHits} (${pct(st.surnameHits)})`)
  console.log(`  · 官方迁徙来历:   ${st.migrationHits} (${pct(st.migrationHits)})`)
  console.log(`  · 可升级精确坐标: ${st.coordUpgrades} (${pct(st.coordUpgrades)})`)
  console.log(`  · 维基文库/百科:  ${st.wikiHits} (${pct(st.wikiHits)})`)
  if (opts.useApi) console.log(`  · 自备 API 调用:  ${st.apiCalls} 次，命中 ${st.apiHits} 次`)
  console.log(`审阅页已生成: ${path.relative(process.cwd(), reviewPath)}`)
  console.log(`合并预览命令: node scripts/enrich/apply.mjs --queue ${path.relative(process.cwd(), queuePath)} --auto-mca-high --dry-run\n`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
