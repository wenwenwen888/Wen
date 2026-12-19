#!/usr/bin/env node
/**
 * 安全合并器：将人工审阅通过（或高置信度官方国家地名库）的候选条目安全写入 data/villages/
 * 严格约束：
 *  1) 绝不覆盖已有的更强史料字段（如已有开基始祖、具体祠名、exact 坐标）
 *  2) 同步写入 findings 与 newsAndSources，保证 scripts/review.mjs 链接互证 100% 通过
 *  3) 自动去重（同 URL + 同 item 不重复写入）
 *
 * 用法：
 *   node scripts/enrich/apply.mjs --queue data/enrichment-queue/p50-sample.queue.json --auto-mca-high --dry-run
 *   node scripts/enrich/apply.mjs --queue data/enrichment-queue/p50-sample.queue.json --approved p50-sample.approved.json
 */
import fs from 'node:fs'
import { isRealText } from './lib/data.mjs'

function parseArgs(argv) {
  const opts = { queue: null, approved: null, autoMcaHigh: false, dryRun: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--queue') opts.queue = argv[++i]
    else if (a === '--approved') opts.approved = argv[++i]
    else if (a === '--auto-mca-high') opts.autoMcaHigh = true
    else if (a === '--dry-run') opts.dryRun = true
  }
  if (!opts.queue) {
    console.error('用法: node scripts/enrich/apply.mjs --queue <queue.json> [--approved <approved.json> | --auto-mca-high] [--dry-run]')
    process.exit(1)
  }
  if (!opts.approved && !opts.autoMcaHigh) {
    console.error('安全保护：请显式指定 --approved <审阅决定.json> 或 --auto-mca-high（仅自动合并国家地名库高置信度原文）。')
    process.exit(1)
  }
  return opts
}

function haversineKm(a, b) {
  const R = 6371
  const toR = d => d * Math.PI / 180
  const dLat = toR(b.lat - a.lat)
  const dLng = toR(b.lng - a.lng)
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

function normDistrict(s) {
  return String(s || '').replace(/(省|市|区|县|自治县|自治州|自治区)/g, '').trim()
}

function passesStrictMcaGuard(item, v) {
  const m = item.mca
  if (!m || m.confidence !== 'high') return false
  // 1. 严禁跨区县合并
  const d1 = normDistrict(v.regionPath?.[2] || v.district)
  const d2 = normDistrict(m.areaName)
  if (d1 && d2 && !d1.includes(d2) && !d2.includes(d1)) return false
  // 2. 若现有坐标已达 town/exact 精度，且未显式命中乡镇名，则要求实测距离 <= 18km，防止同县异镇同名“温屋/老村”误配
  if (!m.townVerified && m.coords?.lat && v.coordinates?.lat && v.coordinates.precision !== 'county') {
    const km = haversineKm(v.coordinates, m.coords)
    if (km > 18) return false
  }
  return true
}

function ensureNewsSource(v, finding) {
  if (!finding.url || !/^https?:\/\//.test(finding.url)) return
  v.newsAndSources = v.newsAndSources || []
  if (!v.newsAndSources.some(s => s.url === finding.url)) {
    const isGov = /dmfw\.mca\.gov\.cn|\.gov\.cn/.test(finding.url)
    v.newsAndSources.push({
      title: `${finding.source} · ${v.name}`,
      publisher: finding.source,
      date: new Date().toISOString().slice(0, 10),
      summary: String(finding.detail || '').slice(0, 140),
      url: finding.url,
      grade: isGov ? 'A' : 'B',
    })
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  const payload = JSON.parse(fs.readFileSync(opts.queue, 'utf8'))
  const approvedSet = opts.approved
    ? new Set((JSON.parse(fs.readFileSync(opts.approved, 'utf8')).approvedIds) || [])
    : null

  const selected = (payload.items || []).filter(item => {
    if (approvedSet) return approvedSet.has(item.villageId)
    if (opts.autoMcaHigh) return item.mca?.confidence === 'high'
    return false
  })

  // 按文件分组批量更新，减少磁盘 I/O
  const byFile = new Map()
  for (const item of selected) {
    if (!byFile.has(item.file)) byFile.set(item.file, [])
    byFile.get(item.file).push(item)
  }

  const today = new Date().toISOString().slice(0, 10)
  const summary = { villagesTouched: 0, findingsAdded: 0, coordsUpgraded: 0, foundersAdded: 0, hallsAdded: 0, timelineAdded: 0, guardedOut: 0 }

  for (const [file, list] of byFile.entries()) {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    const arr = Array.isArray(raw) ? raw : [raw]
    let fileChanged = false

    for (const item of list) {
      const v = arr.find(x => x.id === item.villageId)
      if (!v) continue
      if (!approvedSet && !passesStrictMcaGuard(item, v)) {
        summary.guardedOut++
        continue
      }
      let touched = false

      // 1. 合并考证项（自动按 url+item 去重）
      v.findings = v.findings || []
      for (const f of item.proposedFindings || []) {
        // 如果走 --auto-mca-high，仅合入官方国家地名库条目，维基二手线索留待人工审阅
        if (!approvedSet && !/dmfw\.mca\.gov\.cn/.test(f.url || '')) continue
        const dup = v.findings.some(ex => ex.url === f.url && ex.item === f.item)
        if (dup) continue
        v.findings.push(f)
        ensureNewsSource(v, f)
        summary.findingsAdded++
        touched = true
      }

      // 2. 坐标升级（仅当原精度非 exact 且存在精确坐标）
      const upd = item.proposedUpdates || {}
      if (upd.coordinates && v.coordinates?.precision !== 'exact') {
        v.coordinates = { ...v.coordinates, ...upd.coordinates }
        summary.coordsUpgraded++
        touched = true
      }

      // 3. 始祖 / 宗祠（绝不覆盖已有明确记载，且排除“温姓居民/温姓人家”等泛称）
      const isGenericFounder = s => /^温(?:姓|氏|家|族|村|庄|屋|泉|塘|水)/.test(s) || /(?:人家|居民|村民|族人|先祖|祖先|后裔|兄弟|夫妇|父子|迁民)/.test(s)
      if (upd.founder && v.lineage && !isRealText(v.lineage.founder) && !isGenericFounder(upd.founder)) {
        v.lineage.founder = upd.founder
        summary.foundersAdded++
        touched = true
      }
      if (upd.hallName && v.ancestralHall) {
        const key = 'shrineName' in v.ancestralHall ? 'shrineName' : 'hallName'
        const cur = v.ancestralHall[key] || ''
        if (!isRealText(cur) || cur.trim() === '太原堂') {
          v.ancestralHall[key] = upd.hallName
          summary.hallsAdded++
          touched = true
        }
      }

      // 4. 沿革时间轴补录（仅当原时间轴少于 2 条时补充，不重复添加同年代）
      if (upd.timelineEvents?.length && Array.isArray(v.timeline) && v.timeline.length < 2) {
        for (const ev of upd.timelineEvents) {
          if (!v.timeline.some(t => t.period === ev.period)) {
            v.timeline.push({ period: ev.period, title: '建制沿革', detail: ev.event })
            summary.timelineAdded++
            touched = true
          }
        }
      }

      if (touched) {
        v.updatedAt = today
        summary.villagesTouched++
        fileChanged = true
      }
    }

    if (fileChanged && !opts.dryRun) {
      fs.writeFileSync(file, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n')
    }
  }

  console.log(`${opts.dryRun ? '[模拟预览 DRY-RUN]' : '[已正式合并]'} 候选 ${selected.length} 条 -> 实际更新 ${summary.villagesTouched} 条村档${summary.guardedOut ? `（严格防误配过滤 ${summary.guardedOut} 条留待人工复核）` : ''}`)
  console.log(`  · 新增考证项: ${summary.findingsAdded}`)
  console.log(`  · 精确坐标升级: ${summary.coordsUpgraded}`)
  console.log(`  · 补录始祖: ${summary.foundersAdded} | 补录宗祠: ${summary.hallsAdded} | 补录沿革节点: ${summary.timelineAdded}`)
  if (!opts.dryRun && summary.villagesTouched > 0) {
    console.log('\n下一步请执行校验：WEN_BASELINE=1 npm test && npm run review')
  }
}

main()
