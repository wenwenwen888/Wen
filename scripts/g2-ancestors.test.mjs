import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { ancestorClues, ancestorNotes } from '../src/utils/ancestorClues.js'

const require=createRequire(import.meta.url)
const family=require('../data/people/people.json')
const qingcheng=require('../data/villages/guangdong/qingyuan/qingcheng.json')
const [jtl,hs,hjx]=['jtl','hs','hjx'].map(id=>qingcheng.find(v=>v.id==='gd-qy-qc-lt-'+id))
const village=(id,founder)=>({id,name:id,lineage:{founder}})
const a=village('a','温甲明'), b=village('b','温乙华')
const people=[{id:'x',name:'温甲明',villageId:'a'}, {id:'y',name:'温乙华',villageId:'b'},
  {id:'z',name:'温丙明',villageId:'c'}, {id:'g',name:'温丁明',villageId:'d'}]
const father=(from,to)=>({from,to,kind:'fatherSon'})

test('清远三档逐对分析，保留口述待核与父子原出处，曾孙不补代',()=>{
  const rows=ancestorClues([jtl,hs,hjx],family)
  assert.equal(rows.length,3)
  assert.equal(rows[0].common[0].direct,true)
  assert.equal(rows[0].common[0].steps.length,1)
  assert.match(rows[0].common[0].steps[0].text,/曾孙/)
  const common=rows[2].common[0]
  assert.equal(common.direct,false)
  assert.equal(common.ancestor.id,'bingxi')
  assert.deepEqual(common.steps.map(x=>x.status),['待核','宗亲实拍与文献已核'])
  assert.match(ancestorNotes([hs,hjx],family).join(''),/待核 · 井头寮宗亲口述/)
  assert.deepEqual(ancestorNotes([hs],family),[])
})

test('同名和关联村档分别提示，不凭姓名、兄弟或同一人物补造关系',()=>{
  const other=village('b','甲明公')
  const [r]=ancestorClues([a,other],{people:[{...people[0],relatedVillageId:'b'}],relations:[]})
  assert.equal(r.shared.length,1)
  assert.equal(r.names.length,1)
  assert.equal(r.common.length,0)
  assert.equal(ancestorClues([a,b],{people,relations:[{from:'x',to:'y',kind:'brothers'}]})[0].common.length,0)
})

test('同一村存在重名时不自动选择一人，反向整理和占位词不作为名讳',()=>{
  const rel=[father('z','x'),father('z','y')]
  const dup=[...people,{...people[0],id:'x2'}]
  assert.equal(ancestorClues([a,b],{people:dup,relations:rel})[0].common.length,0)
  const v={...village('a','温氏先祖'),migrations:{from:[{ancestor:'温乙华',derived:true}]}}
  assert.equal(ancestorClues([v,b],{people,relations:rel})[0].names.length,0)
  assert.equal(ancestorClues([v,village('b','温氏先祖')],family)[0].names.length,0)
})

test('在未选村档找到共同人物，已相交的上代不重复计为新的线索',()=>{
  const relations=[father('g','z'),father('z','x'),father('z','y')]
  const [row]=ancestorClues([a,b],{people,relations})
  assert.deepEqual(row.common.map(c=>c.ancestor.id),['z'])
})
