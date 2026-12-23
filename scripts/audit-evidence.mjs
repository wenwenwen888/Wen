// Read-only worklist. Run npm run audit:data -- --json for per-record review.
import fs from 'node:fs'
import { walkVillageFiles } from './enrich/lib/data.mjs'
import { auditNavigation } from '../src/navigation.js'
import { coverage, evidenceStatus, findingEvidence } from '../src/coverage.js'
import { hallEvidence } from '../src/utils/hallEvidence.js'

const villages = walkVillageFiles().sort().flatMap(file => JSON.parse(fs.readFileSync(file,'utf8')))
const navigation = auditNavigation(villages)
const totals = { verified:0, partial:0, clue:0 }
const counts = {}
const review = []
for (const v of villages) {
  const cov = coverage(v)
  const status = evidenceStatus(cov)
  totals[status]++
  const reasons = new Set()
  const nav = v.coordinates?.navigation
  if (nav === 'shared') reasons.add('坐标重复')
  if (nav === 'invalid' || nav === 'restricted') reasons.add('坐标或备注冲突')
  if (v.verificationStatus === 'verified' && status !== 'verified') reasons.add('原标已核，缺村级居住依据')
  if (cov.pending.includes('温姓居住')) {
    for (const f of v.findings || []) {
      const reason = findingEvidence(v,f).reason
      if (reason) reasons.add(reason)
    }
  }
  if (v.lineage?.generationPoem?.length) {
    if (!cov.complete.includes('字辈')) reasons.add('派行待补出处或核查')
    if (!hallEvidence(v.ancestralHall).hallName) reasons.add('有派行，堂号未明')
    const start = v.lineage.poemStartGeneration
    if (start != null && !(Number.isSafeInteger(start) && start > 0)) reasons.add('起排世次无效')
  }
  if (cov.complete.includes('宗祠') && !hallEvidence(v.ancestralHall).shrineName) reasons.add('有宗祠材料，具体祠名待核')
  for (const reason of reasons) counts[reason] = (counts[reason] || 0) + 1
  if (reasons.size) review.push({id:v.id, region:v.regionPath, name:v.name, original:v.verificationStatus,
    display:status, score:cov.score, reasons:[...reasons]})
}
const summary = { total:villages.length, totals, navigation, reviewCount:review.length, counts }
if (process.argv.includes('--json')) console.log(JSON.stringify({summary, review}, null, 2))
else console.log(summary)
