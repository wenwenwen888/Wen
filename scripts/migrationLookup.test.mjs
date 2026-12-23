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
  assert.equal(migrationCitation(jtl,row).supported,true)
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

test('村档整体评分、歧义出处、未核条目不能给该路段背书',()=>{
  const [row] = lookup('井头寮','合胜村','秉习公')
  const finding = migrationCitation(jtl,row).finding
  assert.equal(migrationCitation({...jtl,findings:[finding,finding]},row).supported,false)
  assert.equal(migrationCitation({...jtl,findings:[{...finding,status:'二手资料待核'}]},row).supported,false)
  assert.equal(migrationCitation(jtl,lookup('定公围','井头寮')[0]).supported,false)
})
