import fs from 'node:fs'
import assert from 'node:assert/strict'
import { normalizeText, poemIndex } from '../src/search.js'

const read = path => JSON.parse(fs.readFileSync(path, 'utf8'))
import {projectArchive,validateFamily,relatives} from '../src/kinship.js'
export const family = read('data/people/people.json')
const base = read('data/lineages/qingyuan-lineages.json')
const raw = fs.readdirSync('data/villages', {recursive:true})
  .filter(path=>path.endsWith('.json')).flatMap(path=>read('data/villages/'+path))
export const {villages,graph} = projectArchive(raw,base)
validateFamily(family,new Set(villages.map(v=>v.id)))
if(process.env.WEN_BASELINE==='1'){
assert.equal(relatives(family,'bingxi').find(r=>r.person.id==='yilin')?.role,'曾孙')
assert.equal(relatives(family,'yilin').find(r=>r.person.id==='bingxi')?.role,'曾祖父')
}
const ids = rows => {
  const set = new Set(rows.map(row=>row.id))
  assert.equal(set.size, rows.length,'重复 ID')
  return set
}
const villagesById = ids(villages), branches = ids(graph.branches), nodes = ids(graph.graphNodes)
const dedicatedCovers = new Set()
for (const v of villages) {
  const cover = v.images[0]
  if (cover?.url.startsWith('/images/ai/villages/') && !cover.regionalFallback) {
    assert(!dedicatedCovers.has(cover.url),v.name+' 共用区域图须标明 regionalFallback')
    dedicatedCovers.add(cover.url)
  }
  assert(v.district === v.regionPath[2] && (v.regionPath[3].includes(v.town) || v.regionPath[3].includes('普查待考')),v.name+' 区划不符')
  assert(!v.lineage.branchId || branches.has(v.lineage.branchId),v.name+' 支脉未找到')
  for (const ref of [...v.migrations.from,...v.migrations.to])
    assert(!ref.villageId || villagesById.has(ref.villageId),v.name+' 迁徙引用失效')
  for(const image of v.images) if(image.url.startsWith('/')) assert(fs.existsSync('public'+image.url), image.url)
}
for (const n of graph.graphNodes) assert(!n.villageId || villagesById.has(n.villageId),n.id)
for (const e of graph.graphEdges) assert(nodes.has(e.source) && nodes.has(e.target) && e.source!==e.target,e.label)
if(process.env.WEN_BASELINE==='1'){
const villageFor = node => villages.find(v=>v.id===graph.graphNodes.find(n=>n.id===node)?.villageId)
const j=villageFor('n-qc-jtl'), h=villageFor('n-qc-hesheng')
assert(j.migrations.to.some(x=>x.villageId===h.id) && h.migrations.from.some(x=>x.villageId===j.id))
assert(!h.migrations.to.some(x=>x.villageId===j.id) && !j.migrations.from.some(x=>x.villageId===h.id))
assert.deepEqual(graph.graphEdges.filter(e=>[e.source,e.target].includes('n-qc-hesheng')).map(e=>[e.source,e.target]),[['n-qc-jtl','n-qc-hesheng']])
assert.equal(normalizeText(j.ancestralHall.shrineName),'秉习温公祠')
assert.equal(j.lineage.generationPoem.join(''),'大所道秉观能以正立定乃汝则必福景玉树宝文可泰锡晋仁敬子惠奕世永庆')
for (const [q,expected] of [['秉 觀能',3],['必福景',13],['能觀',-1],['秉秉',-1],['大庆',-1]])
  assert.equal(poemIndex(j.lineage.generationPoem,q),expected)
}
console.log('检查通过',villages.length,'条档案',nodes.size,'个节点',graph.graphEdges.length,'条连线')
