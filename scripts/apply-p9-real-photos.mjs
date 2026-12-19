import fs from 'node:fs'
import path from 'node:path'
import { loadAllVillages } from './enrich/lib/data.mjs'

const manifestPath = path.resolve(process.argv[2] || 'scratch/p9/real-photos.json')
const items = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
if (!Array.isArray(items)) throw new Error('Manifest must be an array')

const allEntries = loadAllVillages()
const byId = new Map(allEntries.map(e => [e.village.id, e]))

const byFile = new Map()
let errors = 0
for (const item of items) {
  const entry = byId.get(item.villageId)
  if (!entry) {
    console.error('[MISSING VILLAGE]', item.villageId)
    errors++
    continue
  }
  const img = item.image
  if (!img?.url || !img.url.startsWith('/images/real/')) {
    console.error('[INVALID URL]', item.villageId, img?.url)
    errors++
    continue
  }
  const diskPath = path.resolve('public' + img.url)
  if (!fs.existsSync(diskPath) || fs.statSync(diskPath).size < 4096) {
    console.error('[MISSING/SMALL FILE]', item.villageId, diskPath)
    errors++
    continue
  }
  if (!byFile.has(entry.file)) byFile.set(entry.file, [])
  byFile.get(entry.file).push(item)
}

if (errors > 0) {
  console.error(`Aborted due to ${errors} validation errors`)
  process.exit(1)
}

let updated = 0
let promotedCover = 0
for (const [file, list] of byFile.entries()) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  const arr = Array.isArray(raw) ? raw : [raw]
  let changed = false

  for (const item of list) {
    const v = arr.find(x => x.id === item.villageId)
    if (!v) continue
    v.images = Array.isArray(v.images) ? v.images : []
    if (v.images.some(m => m.url === item.image.url)) continue

    const record = {
      url: item.image.url,
      caption: item.image.caption,
      source: item.image.source,
      sourceUrl: item.image.sourceUrl,
      kind: item.image.kind || 'public_photo',
    }
    if (item.asCover) {
      v.images.unshift(record)
      promotedCover++
    } else {
      v.images.push(record)
    }
    changed = true
    updated++
  }

  if (changed) {
    fs.writeFileSync(file, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n', 'utf8')
  }
}

console.log(`Merged ${updated} real photos across ${byFile.size} files (${promotedCover} promoted to cover).`)
