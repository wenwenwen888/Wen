import fs from 'node:fs'
import path from 'node:path'
import { loadAllVillages } from './enrich/lib/data.mjs'
import { projectArchive } from '../src/kinship.js'

const LINEAGE_PATH = path.resolve('data/lineages/qingyuan-lineages.json')
const apply = process.argv.includes('--apply')

const villages = loadAllVillages().map(x => x.village || x.data || x)
const lineage = JSON.parse(fs.readFileSync(LINEAGE_PATH, 'utf8'))
const { graph: projected } = projectArchive(villages, lineage)

// 1. 同步无歧义支脉字辈
const branchMap = new Map(lineage.branches.map(b => [b.id, b]))
const branchCandidates = new Map()
for (const v of villages) {
  const bid = v.lineage?.branchId
  if (!bid || !Array.isArray(v.lineage?.generationPoem) || v.lineage.generationPoem.length === 0) continue
  const b = branchMap.get(bid)
  if (!b || (Array.isArray(b.generationPoem) && b.generationPoem.length > 0)) continue
  if (!branchCandidates.has(bid)) branchCandidates.set(bid, [])
  branchCandidates.get(bid).push(v)
}

let syncedBranches = 0
for (const [bid, list] of branchCandidates) {
  const uniquePoems = [...new Set(list.map(v => v.lineage.generationPoem.join('')))]
  if (uniquePoems.length !== 1) continue
  const sample = list[0]
  const b = branchMap.get(bid)
  b.generationPoem = [...sample.lineage.generationPoem]
  const names = list.slice(0, 3).map(v => v.name).join('、')
  const suffix = list.length > 3 ? `等${list.length}村` : ''
  b.poemSourceNote = `同步自已录村档（${names}${suffix}）派行。${sample.lineage.generationPoemNote || '具体行辈通用范围以各房原谱为准。'}`
  syncedBranches++
}

// 村档中的迁徙只通过 projectArchive 的显式 graphLabel 生成。
// 地名沿革经常叙述其他姓氏，省名也不能定位到某个迁出村。
console.log('Explicit routes projected:', projected.graphEdges.length - lineage.graphEdges.length)

console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN'}`)
console.log(`Branches synced with poem: +${syncedBranches} (total branches with poem: ${lineage.branches.filter(b => b.generationPoem?.length > 0).length})`)
if (apply) {
  fs.writeFileSync(LINEAGE_PATH, JSON.stringify(lineage, null, 2) + '\n', 'utf8')
  console.log('Saved to', LINEAGE_PATH)
}
