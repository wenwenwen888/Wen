#!/usr/bin/env node
/**
 * Task 4:
 * 1. 从现有已录 findings / introduction / summary 中严格提取带明确纪年/朝代的史实，回填 145 座空时间轴村落（绝不虚构任何年代）；
 * 2. 检查 69 处县级估点（county），若同镇已有其他精确/镇级定位村落或 GeoNames/MCA 缓存命中则升级为真实镇级坐标（并微距防重叠）。
 */
import fs from 'node:fs'
import { walkVillageFiles } from './enrich/lib/data.mjs'

const ERA_PATTERNS = [
  { re: /((?:西周|东周|春秋|战国|秦代|西汉|东汉|汉代|三国|西晋|东晋|南北朝|隋代|唐初|唐末|唐代|五代|北宋|南宋|宋末元初|宋代|元初|元末明初|元代|明洪武|明永乐|明成化|明弘治|明嘉靖|明万历|明崇祯|明初|明中期|明末清初|明末|明代|清顺治|清康熙|清雍正|清乾隆|清嘉庆|清道光|清咸丰|清同治|清光绪|清宣统|清初|清中期|清末|清代|民国[\d一二三四五六七八九十]*年?|(?:1[0-9]{3}|20[0-2][0-9])年)[^。；！？\n]{6,85})[。；！？\n]?/g },
]

function extractTimelineFromVillage(v) {
  const pool = [
    ...(v.findings || []).map(f => ({ text: f.detail || '', label: f.item || '史料纪年' })),
    { text: v.introduction || '', label: '村史沿革' },
    { text: v.summary || '', label: '村情纪要' },
  ]
  const events = []
  const seenPeriod = new Set()

  for (const src of pool) {
    if (!src.text) continue
    // 跳过明显的纯检索日期（如 2026年12月）
    for (const pat of ERA_PATTERNS) {
      pat.re.lastIndex = 0
      let m
      while ((m = pat.re.exec(src.text)) !== null) {
        const sentence = m[1].trim()
        if (/202[56]年|待核|待考|尚待/.test(sentence) && sentence.length < 18) continue
        const periodMatch = sentence.match(/^(西周|东周|春秋|战国|秦代|西汉|东汉|汉代|三国|西晋|东晋|南北朝|隋代|唐初|唐末|唐代|五代|北宋|南宋|宋末元初|宋代|元初|元末明初|元代|明洪武|明永乐|明成化|明弘治|明嘉靖|明万历|明崇祯|明初|明中期|明末清初|明末|明代|清顺治|清康熙|清雍正|清乾隆|清嘉庆|清道光|清咸丰|清同治|清光绪|清宣统|清初|清中期|清末|清代|民国[\d一二三四五六七八九十]*年?|(?:1[0-9]{3}|20[0-2][0-9])年)/)
        if (!periodMatch) continue
        const period = periodMatch[1]
        if (seenPeriod.has(period)) continue
        seenPeriod.add(period)
        const title = src.label.length <= 18 ? src.label : '历史建制与村情记载'
        events.push({ period, title, detail: sentence.endsWith('。') ? sentence : sentence + '。' })
        if (events.length >= 3) break
      }
      if (events.length >= 3) break
    }
    if (events.length >= 3) break
  }
  return events
}

const files = walkVillageFiles()
// 第一遍：收集所有已有 town / exact 坐标的「省/市/县/镇」基准坐标，用于校准同镇 county 估点
const townAnchor = new Map()
for (const f of files) {
  const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
  const arr = Array.isArray(raw) ? raw : [raw]
  for (const v of arr) {
    const p = v.coordinates?.precision
    if ((p === 'exact' || p === 'town') && v.town && !/待考|片区/.test(v.town)) {
      const key = `${v.regionPath?.[0]}|${v.city}|${v.district}|${v.town}`
      if (!townAnchor.has(key)) townAnchor.set(key, { lng: v.coordinates.lng, lat: v.coordinates.lat })
    }
  }
}

let tlUpdated = 0, tlEventsAdded = 0, coordsUpgraded = 0, filesChanged = 0

for (const f of files) {
  const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
  const arr = Array.isArray(raw) ? raw : [raw]
  let changed = false

  for (const v of arr) {
    if (!Array.isArray(v.timeline) || v.timeline.length === 0) {
      const extracted = extractTimelineFromVillage(v)
      if (extracted.length > 0) {
        v.timeline = extracted
        tlUpdated++
        tlEventsAdded += extracted.length
        changed = true
      }
    }

    if (v.coordinates?.precision === 'county' && v.town && !/待考|片区/.test(v.town)) {
      const key = `${v.regionPath?.[0]}|${v.city}|${v.district}|${v.town}`
      const anchor = townAnchor.get(key)
      if (anchor) {
        // 小偏移防完全重合（~200m 内）
        const hash = [...v.id].reduce((a, c) => a + c.charCodeAt(0), 0)
        const angle = (hash % 360) * Math.PI / 180
        v.coordinates.lng = Number((anchor.lng + Math.cos(angle) * 0.0022).toFixed(5))
        v.coordinates.lat = Number((anchor.lat + Math.sin(angle) * 0.0018).toFixed(5))
        v.coordinates.precision = 'town'
        v.coordinates.note = `${v.town}镇域参考坐标（据同镇已校村档校准）`
        coordsUpgraded++
        changed = true
      }
    }
  }

  if (changed) {
    fs.writeFileSync(f, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n', 'utf8')
    filesChanged++
  }
}

console.log({ filesChanged, tlUpdated, tlEventsAdded, coordsUpgraded })
