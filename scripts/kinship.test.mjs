import {test} from 'node:test'
import assert from 'node:assert/strict'
import {validateFamily, relatives, projectArchive} from '../src/kinship.js'
const villageIds = new Set(['a','b'])
const evidence = {source:'测试资料',status:'待核'}
const people = ['a','b','c','d'].map(id=>({id,name:id,note:'',villageId:'a',...evidence}))
const relation = (from,to,kind='fatherSon')=>({from,to,kind,...evidence})
const check = (...relations)=>validateFamily({people,relations},villageIds)

test('父子、兄弟、跨三代关系可双向读取',()=>{
  const relations=[relation('a','b'),relation('b','c'),relation('c','d'),relation('a','d','greatGrandson')]
  check(...relations)
  assert.deepEqual(relatives({people,relations},'d').map(r=>r.role),['曾祖父','父亲'])
  check(relation('a','b'),relation('a','c'),relation('b','c','brothers'))
})
test('拦截环路、重名编号、重复关系及代距冲突',()=>{
  assert.throws(()=>check(relation('a','b'),relation('b','c'),relation('c','a')))
  assert.throws(()=>check(relation('a','b'),relation('b','c'),relation('a','c','greatGrandson')))
  assert.throws(()=>check(relation('a','b'),relation('b','a')))
  assert.throws(()=>check(relation('a','b'),relation('c','b')))
  assert.throws(()=>check(relation('a','e')))
  assert.throws(()=>validateFamily({people:[...people,people[0]],relations:[]},villageIds))
})
test('自动生成迁入与图谱，不修改原档，不将普通引用画成迁徙',()=>{
  const data=['a','b'].map(id=>({id,name:id,town:'镇',migrations:{from:[],to:[]}}))
  const base={graphNodes:[],graphEdges:[]}
  data[0].migrations.to.push({villageId:'b',detail:'同镇'})
  assert.equal(projectArchive(data,base).graph.graphEdges.length,0)
  data[0].migrations.to[0].graphLabel='迁出'
  const result=projectArchive(data,base)
  assert.equal(result.graph.graphEdges.length,1)
  assert.equal(result.villages[1].migrations.from[0].villageId,'a')
  assert.equal(data[1].migrations.from.length,0)
  data[1].migrations.to.push({villageId:'a',graphLabel:'反向冲突'})
  assert.throws(()=>projectArchive(data,base))
})

import { coverage,hallMatches,relatedRecords } from '../src/coverage.js'
test('书目、口述、重复引文和 AI 示意图不增加直接证据得分',()=>{
 const row={item:'祠名',detail:'祠堂',source:'宗亲口述',status:'待核'}
 const v={findings:[row],images:[{kind:'ai_guofeng',url:'/images/ai/a.png'}]}
 assert.equal(coverage(v).score,0)
 assert.deepEqual(coverage(v).pending,['宗祠'])
 const primary={...row,status:'已核原文',source:'档案馆',url:'https://example.org/'}
 v.findings.push(primary,primary,{...primary,item:'字辈',status:'已核目录'})
 assert.equal(coverage(v).score,14)
 assert.deepEqual(coverage(v).complete,['宗祠'])
 assert.equal(coverage({...v,auditGroup:'普查入口'}).score,null)
})
test('人物与祠名双向检索，不创建亲属关系',()=>{
 const p=[{id:'p',name:'以霖公',villageId:'j'}]
 const j={id:'j',ancestralHall:{}}, h={id:'h',ancestralHall:{shrineName:'以霖温公祠'}}
 assert.deepEqual(hallMatches(h,p),p)
 assert.deepEqual(relatedRecords(j,[j,h],p),[h])
 assert.deepEqual(relatedRecords(h,[j,h],p),[j])
})

import { matchesPerson } from '../src/search.js'
test('迁出地仅作地名，不增村档，迁徙线保留依据',()=>{
  const finding={item:'迁入',status:'已核原文',url:'https://example.org/story',source:'村情',detail:'由甲迁乙'}
  const v={id:'b',town:'镇',name:'乙',findings:[finding],migrations:{to:[],from:[
    {place:'甲',graphLabel:'迁入',findingItem:'迁入',dynastyOrPeriod:'1960年'}
  ]}}
  const base={graphNodes:[],graphEdges:[]}
  const {graph,villages}=projectArchive([v],base)
  assert.equal(villages.length,1)
  const [edge]=graph.graphEdges
  assert.equal(graph.graphNodes.find(n=>n.id===edge.source).name,'甲')
  assert.equal(graph.graphNodes.find(n=>n.id===edge.target).villageId,'b')
  assert.equal(edge.url,finding.url)
  assert.equal(edge.era,'1960年')
  v.findings=[]
  assert.throws(()=>projectArchive([v],base),/迁徙依据/)
})
test('姓名支持字、繁体检索，不推断同名关系',()=>{
  const p={name:'温南纲',aliases:['念五']}
  assert(matchesPerson(p,'溫南綱'))
  assert(matchesPerson(p,'念五'))
  assert(!matchesPerson(p,'温肇基'))
})
