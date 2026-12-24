// Check every production record against its detail shard, including hidden filters.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {coverage,evidenceStatus} from '../src/coverage.js'
import {auditNavigation} from '../src/navigation.js'

const read = path => JSON.parse(fs.readFileSync('public'+path,'utf8'))
const manifest = read('/data/manifest.json')
const index = read(manifest.indexUrl)
assert.equal(index.length, manifest.stats.villages)
const records = new Map()
for (const shard of new Set(index.map(v => v._shard))) {
  for (const v of read(manifest.shardsBase+'/'+shard)) records.set(v.id,v)
}
assert.equal(records.size,index.length)
const savedNavigation = new Map([...records].map(([id,v]) => [id,v.coordinates?.navigation]))
auditNavigation([...records.values()])
for (const v of index) {
  const detail = records.get(v.id)
  assert.ok(detail,v.id)
  assert.deepEqual(coverage(v),coverage(detail),v.id)
  assert.equal(v.verificationStatus,evidenceStatus(coverage(detail)),v.id)
  assert.equal(v.verificationStatus,detail.verificationStatus,v.id)
  assert.equal(v.coordinates?.navigation,detail.coordinates?.navigation,v.id)
  assert.equal(savedNavigation.get(v.id),detail.coordinates?.navigation,v.id)
  for (const direction of ['from','to']) {
    const trace = ({place,ownerPlace,ancestor,dynastyOrPeriod,findingItem,derived,villageId}) =>
      [place,ownerPlace,ancestor,dynastyOrPeriod,findingItem,derived,villageId]
    assert.deepEqual((v.migrations?.[direction]||[]).map(trace),
      (detail.migrations?.[direction]||[]).map(trace),v.id+' '+direction)
  }
  assert.deepEqual(v.lineage.generationPoem ?? [],detail.lineage.generationPoem ?? [],v.id)
  for (const key of ['generationPoemNote','poemStartGeneration']) {
    assert.deepEqual(v.lineage[key] ?? null,detail.lineage[key] ?? null,v.id+' '+key)
  }
}
console.log('索引与详情一致',index.length,'条')
