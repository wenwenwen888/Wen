import test from 'node:test'
import assert from 'node:assert/strict'
import { readWorkspace, restoreSnapshot, workspaceKey, writeWorkspace } from '../src/utils/rootWorkspace.js'

function memory(raw=null) {
  const data = new Map([[workspaceKey,raw],['wen-favorites-v1','["v"]']])
  return {
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key),
  }
}
const snapshot = {
  clues:{region:'清远',keyword:'秉習',poem:'大所道秉',founder:'',origin:'井头寮',destination:'合胜村',notes:'口述待核'},
  selectedIds:['a','b'],tab:'read',panel:'routes',
}
const entry = {id:'1',title:'核谱',saved:Date.now(),snapshot,questions:[{text:'第几页？',done:false}]}

test('保存多份独立进度、勾选问题、删除最后一份时不保留存储，不影响收藏',()=>{
  const db=memory()
  const other={...entry,id:'2',questions:[]}
  const initial=writeWorkspace(readWorkspace(db),[entry,other],db)
  assert.deepEqual(readWorkspace(db),initial)
  const done = {...entry,questions:[{...entry.questions[0],done:true}]}
  writeWorkspace(initial,[done,other],db)
  const after=readWorkspace(db)
  assert.deepEqual(after.items,[done,other])
  assert.equal(entry.questions[0].done,false)
  writeWorkspace(after,[],db)
  assert.equal(db.getItem(workspaceKey),null)
  assert.equal(db.getItem('wen-favorites-v1'),'["v"]')
})

test('恢复时跳过失效村档并保留原始选择、栏目和本地笔记',()=>{
  const result=restoreSnapshot(snapshot,new Map([['b',true]]))
  assert.deepEqual(result,{...snapshot,selectedIds:['b']})
  assert.deepEqual(snapshot.selectedIds,['a','b'])
})

test('存储异常或其他标签已更新时，不回写损坏数据、不报告保存成功',()=>{
  const denied={getItem:()=>{throw Error()}}
  assert.equal(readWorkspace(denied).error,'unavailable')
  const db=memory()
  const start=readWorkspace(db)
  assert.throws(()=>writeWorkspace(start,[entry],{...db,setItem:()=>{throw Error('配额不足')}}))
  writeWorkspace(start,[entry],db)
  assert.throws(()=>writeWorkspace(start,[],db))
  assert.deepEqual(readWorkspace(db).items,[entry])
})

test('损坏的 JSON、重复 ID、非法字段与超额村档均受保护',()=>{
  for(const raw of ['{','{}',JSON.stringify([entry,entry]),JSON.stringify([{...entry,questions:[{}]}]),
    JSON.stringify([{...entry,snapshot:{...snapshot,selectedIds:['a','b','c','d']}}]),
    JSON.stringify([{...entry,snapshot:{...snapshot,tab:'invalid'}}])]) {
    const db=memory(raw)
    const broken=readWorkspace(db)
    assert.equal(broken.error,'damaged')
    assert.throws(()=>writeWorkspace(broken,[entry],db))
    assert.equal(db.getItem(workspaceKey),raw)
  }
})
