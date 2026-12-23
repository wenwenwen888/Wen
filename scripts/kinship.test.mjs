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
 // 全国阶段语义项准确归类，且二手/线索不计入直接证据
 const p4v={
   findings:[
     {item:'国家标准地名建档与来历核实',status:'已核原文',source:'国家地名信息库',url:'https://dmfw.mca.gov.cn/',detail:'明初由山西迁入立村'},
     {item:'宗祠线索',status:'二手资料待核',source:'转载',url:'https://example.org/h',detail:'传有宗祠'}
   ],
   images:[{kind:'ai_guofeng',url:'/images/ai/a.jpg'}]
 }
 const c4=coverage(p4v)
 assert.deepEqual(c4.complete,['村名区划','迁徙'])
 assert.deepEqual(c4.pending,['宗祠'])
 assert.equal(c4.score,29)
 // 站内实拍与高清族谱原页书影支持计入直接证据；但「待复核」与无原件仍严格拦截
 const localArchival={
   findings:[
     {item:'祠名',status:'宗亲实拍与文献已核',source:'宗亲实拍及村史',detail:'秉習温公祠实拍已核'},
     {item:'万一郎至大所字辈谱页原件',status:'族谱原页书影已核',source:'万一郎族谱原书影',detail:'原书影实录世次与字辈'},
     {item:'世系',status:'宗亲文献实录（原谱待复核）',source:'村史',detail:'中间两代待核老谱'}
   ],
   images:[{kind:'historical_doc',url:'/images/real/genealogy/test.jpg',source:'族谱原页',caption:'书影'}]
 }
 const ca=coverage(localArchival)
 assert.deepEqual(ca.complete,['宗祠','世系','字辈','实拍或原件'])
 assert.equal(ca.score,57)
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

import { normalizeText, findSharedPoemRuns } from '../src/search.js'
import { readFileSync, readdirSync } from 'node:fs'

test('港澳台地名和温姓繁简检索与跨省字辈连续重合比对',()=>{
  for(const [a,b] of [['臺灣高樹鄉鹽樹村','台湾高树乡盐树村'],['樟樹灘溫氏','樟树滩温氏'],['美濃九芎林','美浓九芎林'],['國泰民安萬世榮華','国泰民安万世荣华']]){
    assert.equal(normalizeText(a),b)
  }
  const runs = findSharedPoemRuns(['國','家','文','章','華','國'], ['世','代','文','章','华','国','安'], 2)
  assert.equal(runs[0]?.text, '文章华国')
  assert.equal(runs[0]?.indexInB, 2)
})

test('全国地区索引可逐级定位档案，待补地区没有误计档案',()=>{
  const read = file => JSON.parse(readFileSync(file,'utf8'))
  const {provinces}=read('data/regions/regions-index.json')
  assert.equal(new Set(provinces.map(p=>p.name)).size,34)
  const all=readdirSync('data/villages',{recursive:true}).filter(f=>f.endsWith('.json')).flatMap(f=>read('data/villages/'+f))
  for(const v of all){
    const [province,city,district]=v.regionPath
    const p=provinces.find(p=>p.name===province)
    assert.equal(p?.status,'active',v.id)
    assert(p.cities.find(c=>c.name===city)?.districts.some(d=>d.name===district),v.id)
  }
  const {graph}=projectArchive(all,read('data/lineages/qingyuan-lineages.json'))
  const node=id=>graph.graphNodes.find(n=>n.villageId===id)
  const origin=node('tw-pt-ys'),dest=node('tw-kh-jql')
  assert.equal(origin.category,'全国迁徙记录')
  assert(graph.graphEdges.some(e=>e.source===origin.id && e.target===dest.id && e.url))
})

test('宁都四房的对读链接均指向本县村档，虎井迁出两段各有独立依据',()=>{
  const read = file => JSON.parse(readFileSync(file,'utf8'))
  const research=read('data/lineages/ningdu-research.json')
  const records=read('data/villages/jiangxi/ganzhou/ganzhou.json')
  assert.deepEqual(research.branches.map(b=>b.name),['如璋','如珪','如玉','如金'])
  for(const b of research.branches) for(const [id,label] of b.villages){
    const v=records.find(r=>r.id===id)
    assert.equal(v?.district,'宁都县')
    assert.equal(v.town+v.regionPath[4],label)
  }
  for(const book of research.books) assert(book.refs.length && book.refs.every(([,url])=>url.startsWith('https://')))
  const chain=['jx-gz-nd-104006','jx-ganzhou-r6-1','jx-ganzhou-r6-2']
  for(const [i,era] of ['清初','清中期'].entries()){
    const v=records.find(r=>r.id===chain[i])
    const route=v.migrations.to.find(e=>e.villageId===chain[i+1])
    assert.equal(route?.dynastyOrPeriod,era)
    assert(v.findings.some(f=>f.item===route.findingItem && f.url))
  }
})
