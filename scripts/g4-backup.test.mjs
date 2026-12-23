import test from 'node:test'
import assert from 'node:assert/strict'
import {exportBackup,parseBackup,planBackup,maxBackupBytes} from '../src/utils/workspaceBackup.js'
import {readWorkspace,writeWorkspace,workspaceKey} from '../src/utils/rootWorkspace.js'

const item = {
  id:'1-a',title:'清远 · 井头寮',saved:1712304000000,
  snapshot:{clues:{region:'清远',keyword:'秉習',poem:'大所道秉',founder:'',origin:'',destination:'',notes:'第一行\n第二行'},
    selectedIds:['gd-qy-qc-lt-jtl','gd-qy-qc-lt-hs'],tab:'read',panel:'ancestors'},
  questions:[{text:'核对世次',done:false},{text:'核对原文',done:true}],
}
const raw = exportBackup([item])
test('备份保留全部线索、笔记、待核问题及状态，导入预览不改本机存储',()=>{
  const values = new Map([['wen-favorites-v1','["v"]']])
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
  const before=readWorkspace(storage)
  const incoming=parseBackup('\ufeff'+raw)
  assert.deepEqual(incoming,[item])
  const plan=planBackup(before.items,incoming)
  assert.equal(storage.getItem(workspaceKey),null)
  writeWorkspace(before,plan.merged,storage)
  assert.deepEqual(readWorkspace(storage).items,[item])
  assert.equal(storage.getItem('wen-favorites-v1'),'["v"]')
  assert.throws(()=>writeWorkspace(before,plan.merged,storage),/其他页面/)
})

test('冲突另存，预留后续导入编号，字段换序和重复导入均不重复追加',()=>{
  const other={...item,questions:[{text:'核对世次',done:true}]}
  const reserved={...item,id:'copy-'+item.saved+'-1',title:'其他记录'}
  const plan=planBackup([item],[other,reserved])
  assert.equal(plan.conflicts,1)
  assert.equal(plan.merged.length,3)
  assert.deepEqual(plan.merged[2],item)
  assert.deepEqual(plan.merged[0].questions,other.questions)
  assert.deepEqual(parseBackup(exportBackup(plan.merged)),plan.merged)
  assert.equal(planBackup(plan.merged,[other,reserved]).skipped,2)
  const reordered={...item,snapshot:{...item.snapshot,clues:Object.fromEntries(Object.entries(item.snapshot.clues).reverse())}}
  assert.equal(planBackup(plan.merged,[reordered]).skipped,1)
})

test('异常字段、坏文件、错误版本和超限文件均整份拒绝',()=>{
  for (const invalid of ['','null','[]','{}','{',raw.replace('"version":1','"version":2'),
    raw.replace('"format"', '"__proto__":{},"format"'),raw.replace('"done":false','"done":"false"')])
    assert.throws(()=>parseBackup(invalid))
  assert.throws(()=>parseBackup('温'.repeat(Math.ceil(maxBackupBytes/3))),/8 MB/)
  assert.throws(()=>exportBackup([item,item]))
  for(const bad of [{...item,id:'bad id'}, {...item,saved:-1},{...item,title:' '},
    {...item,questions:[{text:'a'.repeat(301),done:true}]},
    ...[{panel:'hidden'},{tab:'invalid'},{selectedIds:['a','a']},{selectedIds:['a','b','c','d']},
      {selectedIds:['a&workspace=1']},{clues:{...item.snapshot.clues,unknown:true}},{clues:null}]
      .map(change=>({...item,snapshot:{...item.snapshot,...change}}))])
    assert.throws(()=>exportBackup([item,{...bad,id:bad.id===item.id?'2':bad.id}]))
})
