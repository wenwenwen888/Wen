import test from 'node:test'
import assert from 'node:assert/strict'
import {rootReport} from '../src/utils/rootReport.js'
import fs from 'node:fs'

const data=JSON.parse(fs.readFileSync('data/villages/guangdong/qingyuan/qingcheng.json','utf8'))
const rows=['jtl','hs'].map(s=>({...data.find(v=>v.id==='gd-qy-qc-lt-'+s),_detailLoaded:true}))
const clues={poem:'觀能以正',founder:'',origin:'井头寮',destination:'合胜村',notes:'家人回忆待核'}
const build=records=>JSON.stringify(rootReport(records,clues,'https://example.org','2026'))
test('个人报告不在村档不全时导出',()=>{
  assert.throws(()=>build([]))
  assert.throws(()=>build([{...rows[0],_detailLoaded:false}]))
})
test('对读报告含原注、互证限制、村档链接与可追溯出处',()=>{
  const text=build(rows)
  for(const word of ['连续重合','家人回忆待核','不能单独证明同宗','第5字','https://example.org/villages/gd-qy-qc-lt-hs','顺治','乾隆',rows[0].findings[0].source]) assert.ok(text.includes(word),word)
})
test('重字起排分别定位，未知堂号不补写',()=>{
  const v={...rows[0],ancestralHall:{hallName:'待考'},lineage:{generationPoem:['观能以正观能以正'],poemStartGeneration:4}}
  const text=build([v])
  assert.match(text,/第1字（本支第4世）、第5字（本支第8世）/)
  assert.match(text,/堂号 · 待核/)
})
test('人物关系保留原始口述状态，不由同字辈推算中间两代',()=>{
  const db=JSON.parse(fs.readFileSync('data/people/people.json','utf8'))
  const text=JSON.stringify(rootReport(rows,clues,'https://example.org','2026',db))
  assert.match(text,/秉習公 \/ 以霖公 · 曾祖与曾孙 · 待核 · 井头寮宗亲口述/)
})
