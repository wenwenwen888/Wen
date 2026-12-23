import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {periodTags,diagramPaths,filterDiagram} from '../src/utils/routeGraph.js'

test('年代原文可跨期，未明年代与修谱年代不充作迁居年代',()=>{
  assert.deepEqual(periodTags('明末清初'),['明','清'])
  assert.deepEqual(periodTags('具体年代待核（1963年续修谱载）'),['年代未分','异说或待核'])
  assert.deepEqual(periodTags('顺治年间或乾隆年间，异说待核'),['清','异说或待核'])
  assert.deepEqual(periodTags('清末至民国以前'),['清'])
  assert.deepEqual(periodTags('1948年底至1949年间（异说）'),['公元纪年','异说或待核'])
  assert.deepEqual(periodTags('年代不明'),['年代未分','异说或待核'])
  assert.deepEqual(periodTags(),['年代未分','异说或待核'])
})

test('试读两村时按段筛选并保留其余路段及各村原记载',()=>{
  const read=file=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/'+file+'.json',import.meta.url),'utf8'))
  const all=[...read('shaoguan/shaoguan'),...read('qingyuan/qingcheng')]
  const pair=['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs'].map(id=>all.find(v=>v.id===id))
  const paths=diagramPaths(all,pair)
  const [path]=filterDiagram(paths,'异说或待核')
  assert.match(path.title,/定公围 → 井头寮村 → 合胜村/)
  assert.deepEqual(path.hits,[0])
  assert.equal(path.legs.length,2)
  assert.equal(path.legs[0].records.length,2)
  assert.deepEqual(filterDiagram(paths,'清')[0].hits,[0,1])
  assert.deepEqual(filterDiagram(paths,'宋'),[])
})

test('同名地点的路径按 ID 分开，反向整理不计入筛选',()=>{
  const a={id:'a',name:'甲',migrations:{to:[{villageId:'b',dynastyOrPeriod:'宋代'},{villageId:'c'}]}}
  const b={id:'b',name:'乙',migrations:{from:[{villageId:'a',derived:true,dynastyOrPeriod:'清代'}]}}
  const c={id:'c',name:'乙'}
  const paths=diagramPaths([a,b,c],[a])
  assert.equal(new Set(paths.map(p=>p.key)).size,2)
  assert.deepEqual(filterDiagram(paths,'清'),[])
  assert.equal(filterDiagram(paths,'年代未分')[0].legs[0].to.id,'c')
})
