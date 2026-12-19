#!/usr/bin/env node
/**
 * Task 1: 按严格一手覆盖口径（coverage.js）同步校准全库滞后的 verificationStatus 徽章。
 * 原则：
 * - 不触碰「普查入口」「文物线索」；
 * - 绝不降级既有 verified，也绝不把 0% 村落抬高；
 * - 具备 >=3 项独立一手实证（>=43%），或具备 >=2 项一手实证且同时含「温姓居住」与「村名区划/宗祠/世系」之一，则升为 verified；
 * - 具备 >=1 项一手实证（>=14%）而仍标 clue 者，升为 partial。
 */
import fs from 'node:fs'
import { walkVillageFiles } from './enrich/lib/data.mjs'
import { coverage } from '../src/coverage.js'

const apply = process.argv.includes('--apply')
const files = walkVillageFiles()

let filesChanged = 0
let clueToVerified = 0
let clueToPartial = 0
let partialToVerified = 0
const finalCounts = { verified: 0, partial: 0, clue: 0 }

for (const f of files) {
  const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
  const arr = Array.isArray(raw) ? raw : [raw]
  let changed = false

  for (const v of arr) {
    const cur = v.verificationStatus || 'clue'
    if (['普查入口', '文物线索'].includes(v.auditGroup)) {
      finalCounts[cur] = (finalCounts[cur] || 0) + 1
      continue
    }
    const cov = coverage(v)
    let next = cur
    const hasCoreWen = cov.complete.includes('温姓居住') && (
      cov.complete.includes('村名区划') ||
      cov.complete.includes('宗祠') ||
      cov.complete.includes('世系') ||
      cov.complete.includes('迁徙')
    )
    if (cov.score !== null && (cov.score >= 43 || (cov.score >= 29 && hasCoreWen))) {
      if (cur === 'clue') { next = 'verified'; clueToVerified++ }
      else if (cur === 'partial') { next = 'verified'; partialToVerified++ }
    } else if (cov.score !== null && cov.score >= 14) {
      if (cur === 'clue') { next = 'partial'; clueToPartial++ }
    }

    if (next !== cur) {
      v.verificationStatus = next
      changed = true
    }
    finalCounts[next] = (finalCounts[next] || 0) + 1
  }

  if (changed && apply) {
    fs.writeFileSync(f, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n', 'utf8')
    filesChanged++
  }
}

console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN'}`)
console.log({ filesChanged, clueToVerified, clueToPartial, partialToVerified, finalCounts })
