import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rankRoots } from '../src/utils/smartRoots.js'
import { rootReport } from '../src/utils/rootReport.js'

const read = file => JSON.parse(readFileSync(new URL('../data/'+file,import.meta.url),'utf8'))
const villages = read('villages/guangdong/qingyuan/qingcheng.json')
const {people} = read('people/people.json')
const sample = {id:'a',name:'甲村',regionPath:['广东省','清远市'],aliases:['旧甲'],
  migrations:{from:[{place:'宁都',ancestor:'温某甲'}]}, lineage:{generationPoem:['大所□秉觀能']}}

test('清远三项联合检索保留井头寮村，宗祠名称区分坳仔村',()=>{
  const hits = rankRoots(villages,people,{region:'清遠 龍塘',keyword:'秉習',poem:'道秉觀能'})
  const jtl = hits.find(r=>r.village.id==='gd-qy-qc-lt-jtl')
  assert.deepEqual(jtl.missing,[])
  assert.equal(jtl.matchedPoemIndex,2)
  assert.equal(jtl.matchedPoemText,'道秉观能')
  assert.deepEqual(rankRoots(villages,people,{keyword:'能钦温公祠'}).filter(r=>!r.missing.length)
    .map(r=>r.village.name.split('（')[0]),['坳仔村'])
})

test('同一项的多词须全部命中，保留上游地名、人物别名与迁徙祖先',()=>{
  const family = [{villageId:'a',name:'温乙',aliases:['乙公']}]
  const [r] = rankRoots([sample],family,{region:'旧甲 宁都',keyword:'乙公 某甲'})
  assert.deepEqual(r.missing,[])
  assert.deepEqual(r.topics,['村名区划','迁徙','世系'])
  assert.deepEqual(rankRoots([sample],family,{region:'清远 南京'}),[])
  assert.deepEqual(rankRoots([sample],family,{keyword:'乙公 未命中'}),[])
})

test('缺字不可跨越，保留原位和异体字，完整命中排在片段之前',()=>{
  const exact = {...sample,id:'b',lineage:{generationPoem:['大所秉观能']}}
  const [full,part] = rankRoots([sample,exact],[],{poem:'大所秉观能'})
  assert.equal(full.village.id,'b')
  assert.deepEqual(part.missing,['完整字辈'])
  assert.equal(part.matchedPoemText,'秉觀能')
  assert.equal(part.matchedPoemIndex,3)
  assert.equal(rankRoots([sample],[],{poem:'观'})[0].matchedPoemIndex,4)
  assert.deepEqual(rankRoots([sample],[],{poem:'所秉'}),[])
})

test('简介只算线索，空查询、非法输入和超长字辈不会返回误匹配',()=>{
  const v = {...sample,summary:'温乙曾来访',lineage:{generationPoem:['甲'.repeat(80)]}}
  assert.deepEqual(rankRoots([v],[],{keyword:'温乙'})[0].missing,['姓名或堂号'])
  for (const poem of ['', '甲□乙','甲'.repeat(101)]) assert.deepEqual(rankRoots([v],[],{poem}),[])
  assert.deepEqual(rankRoots([v],[],{poem:'甲'.repeat(81)})[0].missing,['完整字辈'])
})

test('个人报告单列未核查的输入线索',()=>{
  const sections = rootReport([{...villages[0],_detailLoaded:true}],{region:'旧甲',keyword:'乙公',origin:'',destination:'',founder:'',poem:'',notes:''},'','')
  const clues = sections.find(s=>s.title.includes('未经核实'))
  assert.deepEqual(clues.lines,['祖籍或所在地 · 旧甲','姓名、堂号或支脉 · 乙公'])
})
