#!/usr/bin/env node
/**
 * P6 深度软史料（宗祠/始祖/世次/字辈/迁徙/文保）校验与安全合并器
 * 用法：
 *   node scripts/enrich/apply-p6.mjs scratch/p61/enriched-*.json --dry-run
 *   node scripts/enrich/apply-p6.mjs scratch/p61/enriched-*.json
 */
import fs from 'node:fs'
import { loadAllVillages, isRealText } from './lib/data.mjs'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const inputFiles = args.filter(a => !a.startsWith('--'))

if (!inputFiles.length) {
  console.error('用法: node scripts/enrich/apply-p6.mjs <enriched1.json> [enriched2.json ...] [--dry-run]')
  process.exit(1)
}

const allEntries = loadAllVillages()
const byId = new Map(allEntries.map(e => [e.village.id, e]))

const records = []
for (const f of inputFiles) {
  const arr = JSON.parse(fs.readFileSync(f, 'utf8'))
  if (!Array.isArray(arr)) throw new Error(`${f} 不是 JSON 数组`)
  for (const r of arr) records.push({ ...r, _srcFile: f })
}

const errors = []
const validRecords = []
const seenIds = new Set()

for (const r of records) {
  if (!r.villageId || !byId.has(r.villageId)) {
    errors.push(`[不存在ID] ${r._srcFile}: ${r.villageId}`)
    continue
  }
  if (seenIds.has(r.villageId)) {
    errors.push(`[重复ID跳过] ${r._srcFile}: ${r.villageId}`)
    continue
  }
  seenIds.add(r.villageId)

  const findings = (r.findingsAdd || []).filter(f => {
    if (!f || !f.item || !f.source || !f.status || !f.detail) return false
    if (f.url && !/^https?:\/\//.test(f.url)) return false
    if (f.url && f.url.includes('vertexaisearch.cloud.google.com')) {
      errors.push(`[拒绝临时跳转链接] ${r.villageId}: ${f.item}`)
      return false
    }
    if (String(f.status).includes('已核原文') && !String(f.url || '').startsWith('https://')) {
      // 降级为二手资料待核而非丢弃或破坏 review.mjs
      f.status = '二手资料待核'
    }
    return true
  })

  if (!findings.length) {
    errors.push(`[无有效考证项] ${r._srcFile}: ${r.villageId}`)
    continue
  }

  validRecords.push({ ...r, findingsAdd: findings })
}

const byFile = new Map()
for (const r of validRecords) {
  const entry = byId.get(r.villageId)
  if (!byFile.has(entry.file)) byFile.set(entry.file, [])
  byFile.get(entry.file).push(r)
}

const today = new Date().toISOString().slice(0, 10)
const stats = {
  filesLoaded: inputFiles.length,
  inputTotal: records.length,
  validTotal: validRecords.length,
  errors: errors.length,
  villagesUpdated: 0,
  hallsUpgraded: 0,
  foundersUpgraded: 0,
  genNumUpgraded: 0,
  poemsUpgraded: 0,
  timelineAdded: 0,
  findingsAdded: 0,
  newsAdded: 0,
}

for (const [file, list] of byFile.entries()) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  const arr = Array.isArray(raw) ? raw : [raw]
  let fileChanged = false

  for (const r of list) {
    const v = arr.find(x => x.id === r.villageId)
    if (!v) continue
    let touched = false

    // 1. 宗祠 / 堂号升级（不覆写更强已有信息，排除占位符）
    if (r.ancestralHall && typeof r.ancestralHall === 'object') {
      v.ancestralHall = v.ancestralHall || { hallName: '太原堂', shrineName: '', locationNote: '', description: '' }
      const h = r.ancestralHall
      let hChanged = false
      if (isRealText(h.hallName) && (!isRealText(v.ancestralHall.hallName) || v.ancestralHall.hallName.trim() === '太原堂')) {
        v.ancestralHall.hallName = h.hallName.trim()
        hChanged = true
      }
      if (isRealText(h.shrineName) && (!isRealText(v.ancestralHall.shrineName) || h.shrineName.trim().length > (v.ancestralHall.shrineName || '').trim().length)) {
        v.ancestralHall.shrineName = h.shrineName.trim()
        hChanged = true
      }
      if (isRealText(h.locationNote) && (!isRealText(v.ancestralHall.locationNote) || h.locationNote.trim().length > (v.ancestralHall.locationNote || '').trim().length)) {
        v.ancestralHall.locationNote = h.locationNote.trim()
        hChanged = true
      }
      if (isRealText(h.description) && (!isRealText(v.ancestralHall.description) || h.description.trim().length > (v.ancestralHall.description || '').trim().length + 10)) {
        v.ancestralHall.description = h.description.trim()
        hChanged = true
      }
      if (hChanged) { stats.hallsUpgraded++; touched = true }
    }

    // 2. 世系 / 开基祖 / 世次 / 字辈诗升级
    if (r.lineage && typeof r.lineage === 'object') {
      v.lineage = v.lineage || {}
      const l = r.lineage
      if (isRealText(l.founder) && !isRealText(v.lineage.founder)) {
        v.lineage.founder = l.founder.trim()
        stats.foundersUpgraded++
        touched = true
      }
      if (typeof l.generationNumber === 'number' && Number.isFinite(l.generationNumber) && l.generationNumber > 0 && v.lineage.generationNumber == null) {
        v.lineage.generationNumber = l.generationNumber
        stats.genNumUpgraded++
        touched = true
      }
      if (isRealText(l.generationBase) && !isRealText(v.lineage.generationBase)) {
        v.lineage.generationBase = l.generationBase.trim()
        touched = true
      }
      if (Array.isArray(l.generationPoem) && l.generationPoem.length >= 4) {
        const cleanPoem = l.generationPoem
          .flatMap(c => String(c || '').replace(/[\s，。、,.;；]/g, '').split(''))
          .filter(c => /[\u4e00-\u9fff]/.test(c))
        const curLen = Array.isArray(v.lineage.generationPoem) ? v.lineage.generationPoem.length : 0
        if (cleanPoem.length >= 4 && (curLen === 0 || cleanPoem.length > curLen + 4)) {
          v.lineage.generationPoem = cleanPoem
          stats.poemsUpgraded++
          touched = true
        }
      }
      if (isRealText(l.generationPoemNote) && (!isRealText(v.lineage.generationPoemNote) || l.generationPoemNote.trim().length > (v.lineage.generationPoemNote || '').trim().length + 10)) {
        v.lineage.generationPoemNote = l.generationPoemNote.trim()
        touched = true
      }
    }

    // 3. 时间轴追加（去重）
    v.timeline = v.timeline || []
    for (const ev of r.timelineAdd || []) {
      if (!ev || !ev.period || !ev.title) continue
      const detail = (ev.detail || ev.description || '').trim()
      if (!detail) continue
      const dup = v.timeline.some(t => t.period === ev.period && t.title === ev.title)
      if (!dup) {
        v.timeline.push({ period: String(ev.period).trim(), title: String(ev.title).trim(), detail })
        stats.timelineAdded++
        touched = true
      }
    }

    // 4. 考证项 + 同步新闻来源
    v.findings = v.findings || []
    v.newsAndSources = v.newsAndSources || []
    const newsMap = new Map((r.newsAdd || []).filter(n => n?.url).map(n => [n.url, n]))

    for (const f of r.findingsAdd || []) {
      const dup = v.findings.some(ex =>
        (ex.url && f.url && ex.url === f.url && ex.item === f.item) ||
        (ex.item === f.item && String(ex.detail || '').slice(0, 45) === String(f.detail || '').slice(0, 45))
      )
      if (!dup) {
        v.findings.push({
          item: String(f.item).trim(),
          source: String(f.source).trim(),
          status: String(f.status).trim(),
          detail: String(f.detail).trim(),
          ...(f.url ? { url: String(f.url).trim() } : {}),
        })
        stats.findingsAdded++
        touched = true
      }
      if (f.url && !v.newsAndSources.some(s => s.url === f.url)) {
        const matched = newsMap.get(f.url)
        const isGov = /\.gov\.cn|shidianguji\.com|ctext\.org|nlc\.cn|wikimedia\.org/.test(f.url)
        v.newsAndSources.push({
          title: (matched?.title || `${f.source} · ${v.name}`).trim(),
          publisher: (matched?.publisher || f.source).trim(),
          date: (matched?.date || today).trim(),
          summary: (matched?.summary || String(f.detail || '').slice(0, 140)).trim(),
          url: String(f.url).trim(),
          grade: ['A', 'B', 'C'].includes(matched?.grade) ? matched.grade : (isGov ? 'A' : 'B'),
        })
        stats.newsAdded++
        touched = true
      }
    }

    // 若有新增权威原文且原状态为 clue，谨慎升为 partial
    if (v.verificationStatus === 'clue' && (r.findingsAdd || []).some(f => f.status === '已核原文' && f.url?.startsWith('https://'))) {
      v.verificationStatus = 'partial'
      touched = true
    }

    if (touched) {
      v.updatedAt = today
      stats.villagesUpdated++
      fileChanged = true
    }
  }

  if (fileChanged && !dryRun) {
    fs.writeFileSync(file, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n')
  }
}

console.log(`\n=== P6 深度史料合并统计 (${dryRun ? 'DRY-RUN' : '已正式写入'}) ===`)
console.log(stats)
if (errors.length) {
  console.log(`\n告警/跳过 (${errors.length} 条):`)
  for (const e of errors.slice(0, 20)) console.log('  -', e)
}
