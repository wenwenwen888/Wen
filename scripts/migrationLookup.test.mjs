import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {migrationIndex,migrationMatches,migrationCitation} from '../src/utils/migrationLookup.js'

const rows = JSON.parse(readFileSync(new URL('../data/villages/guangdong/qingyuan/qingcheng.json',import.meta.url),'utf8'))
const jtl = rows.find(v=>v.id==='gd-qy-qc-lt-jtl')
const hs = rows.find(v=>v.id==='gd-qy-qc-lt-hs')
const index = migrationIndex([jtl,hs])
const lookup = (origin='',destination='',founder='') => migrationMatches(index,{origin,destination,founder})

test('兼容繁简，同段查找有出处的分迁记录和明确引用的村档',()=>{
  const [row] = lookup('井頭寮','合胜村','秉习公')
  assert.equal(row.v.id,jtl.id)
  assert.equal(row.peer.id,hs.id)
  // 档案馆只写鸡乸石，不能替宗亲所记的井头寮分迁关系背书。
  assert.equal(migrationCitation(jtl,row).supported,false)
  assert.equal(migrationCitation(jtl,row).finding.item,'分迁')
  assert.equal(migrationCitation(hs,row),null)
  assert.equal(lookup('合胜村','井头寮').length,0)
})

test('不拼接两段迁徙、不用同名村推断关联、不重复投影的反向引用',()=>{
  assert.equal(lookup('定公围','合胜村').length,0)
  assert.equal(lookup('定公围','井头寮')[0].peer,undefined)
  assert.equal(lookup().length,0)
  const copy = {...hs,migrations:{from:[{place:'井头寮',derived:true}],to:[]}}
  assert.deepEqual(migrationIndex([copy]),[])
})

test('已有明确迁徙人物的段落不能用无关的开基祖匹配',()=>{
  const v = {...jtl,migrations:{from:[{place:'甲地',ancestor:'以霖公'}],to:[]}}
  const result = migrationMatches(migrationIndex([v]),{founder:'秉习公',origin:'甲地',destination:''})
  assert.deepEqual(result,[])
})

test('井塘和花园墩双向查证都能定位到同一谱页，旧堂名不扩展为其他村别名',()=>{
  const read=(file,id)=>JSON.parse(readFileSync(new URL('../data/villages/guangdong/qingyuan/'+file+'.json',import.meta.url),'utf8')).find(v=>v.id===id)
  const jt=read('qingxin','gd-qy-qx-th-jt'), hyd=read('yingde','gd-qy-yd-hyd')
  const matches=migrationMatches(migrationIndex([jt,hyd]),{origin:'花园墩',destination:'井塘',founder:'温南纲'})
  assert.deepEqual(new Set(matches.map(r=>r.v.id)),new Set([jt.id,hyd.id]))
  for(const r of matches){
    const {supported,finding}=migrationCitation(r.v,r)
    assert.equal(supported,true)
    assert.match(finding.source,/第15页/)
    assert.equal(migrationCitation({...r.v,findings:[finding,finding]},r).supported,false)
    assert.equal(migrationCitation({...r.v,findings:[{...finding,status:'二手资料待核'}]},r).supported,false)
  }
  assert.equal(new Set(matches.map(r=>migrationCitation(r.v,r).finding.url)).size,1)
  assert.doesNotMatch(jt.aliases.join(''),/金亭基|井头寮/)
  assert.equal(jt.lineage.generationPoem.length,20)
  assert.match(jt.lineage.generationPoemNote,/十九传/)
  assert.deepEqual(hyd.lineage.generationPoem,[])
})

test('村档整体评分、歧义出处、未核条目不能给该路段背书',()=>{
  const [row] = lookup('井头寮','合胜村','秉习公')
  const finding = migrationCitation(jtl,row).finding
  assert.equal(migrationCitation({...jtl,findings:[finding,finding]},row).supported,false)
  assert.equal(migrationCitation({...jtl,findings:[{...finding,status:'二手资料待核'}]},row).supported,false)
  assert.equal(migrationCitation(jtl,lookup('定公围','井头寮')[0]).supported,false)
})

test('清新片区分开检索两支迁徙，保留谱载起排世次',()=>{
  const villages=JSON.parse(readFileSync(new URL('../data/villages/guangdong/qingyuan/qingxin.json',import.meta.url),'utf8'))
  const jt=villages.find(v=>v.id==='gd-qy-qx-th-jt')
  assert.equal(jt.lineage.poemStartGeneration,19)
  assert.equal(jt.lineage.generationPoem[0],'作')
  const index=migrationIndex(villages)
  const find=(destination,founder='')=>migrationMatches(index,{origin:'井塘',destination,founder})
  for(const [destination,founder,item] of [['三坑大浦','雲庄','大浦系迁徙'],['回岐金亭基','奇峰','金亭基系迁徙'],['金亭基','接峯','金亭基系迁徙']]){
    const hits=find(destination,founder)
    assert.equal(hits.length,1)
    assert.equal(migrationCitation(hits[0].v,hits[0]).finding.item,item)
    assert.equal(migrationCitation(hits[0].v,hits[0]).supported,true)
  }
  assert.equal(find('大浦','奇峰').length,0)
  assert.equal(find('金亭基','云庄').length,0)
  assert.equal(find('浸潭','接峰').length,0)
})

test('合胜村以定安村稿为主，传说不升级为实证，井头寮纪年分开',()=>{
  assert.equal(hs.regionPath.at(-1),'定安村委会 · 合胜村')
  assert.doesNotMatch(JSON.stringify(hs),/陂坑|1803117|1930|顺治|323平方米/)
  assert.doesNotMatch(JSON.stringify(jtl),/1803117/)
  assert.match(hs.newsAndSources[0].title,/合胜村文稿/)
  const row=lookup('鸡乸石','合胜村').find(r=>r.v.id===hs.id)
  const cite=migrationCitation(hs,row)
  assert.match(cite.finding.source,/合胜村文稿/)
  assert.match(cite.finding.detail,/相传.*清初.*鸡乸石.*清末/)
  assert.equal(cite.supported,false)
  assert.ok(jtl.timeline.some(t=>t.period.includes('1930')))
})
