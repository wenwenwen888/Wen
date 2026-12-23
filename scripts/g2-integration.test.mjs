import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sampleRoute, sampleAncestors, withRoute } from '../src/utils/readingSelection.js'
import { rootReport } from '../src/utils/rootReport.js'

const read = file => JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url),'utf8'))
const index = [...read('villages/guangdong/qingyuan/qingcheng'), ...read('villages/guangdong/shaoguan/shaoguan')]
const family = read('people/people')
function report(ids) {
  const selected = ids.map(id=>({...index.find(v=>v.id===id),_detailLoaded:true}))
  const clues = {region:'清远',keyword:'',poem:'大所道秉观能',origin:'',destination:'',founder:'',notes:''}
  const sections = rootReport(selected,clues,'https://example.com','2026',family,index)
  return title => sections.find(s=>s.title.startsWith(title)).lines.join('\n')
}

test('迁徙双村操作保留既选村档，满额不能静默截掉一端',()=>{
  assert.deepEqual(withRoute(['甲'],'乙','丙'),['甲','乙','丙'])
  assert.deepEqual(withRoute(['甲','乙','丙'],'甲','乙'),['甲','乙','丙'])
  assert.equal(withRoute(['甲','乙'],'丙','丁'),null)
  assert.equal(withRoute([],'甲','甲'),null)
})

test('从两地试读生成的报告包含中间村、年代异说与推断限制',()=>{
  const section = report(sampleRoute)
  const routes = section('跨村迁徙')
  assert.match(routes,/定公围 → 井头寮村 → 合胜村/)
  assert.match(routes,/顺治.*乾隆/)
  assert.match(routes,/不能据此确认连续迁居或亲缘/)
  assert.match(section('智能寻根'),/主题材料/)
})
test('亲属试读报告区分口述和已核记录',()=>{
  const notes = report(sampleAncestors)('共同祖先线索')
  assert.match(notes,/待核 · 井头寮宗亲口述/)
  assert.match(notes,/宗亲实拍与文献已核/)
  assert.match(notes,/不能证明两村同宗/)
})
