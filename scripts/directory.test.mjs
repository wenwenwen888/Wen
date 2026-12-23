import test from 'node:test'
import assert from 'node:assert/strict'
import {directoryParams,groupMatches,compareSelection} from '../src/utils/directory.js'

test('名录修改地区后不遗留乡镇或核查组，分页重置且对比保留',()=>{
  const params=new URLSearchParams({town:'石上镇',audit:'单组',limit:'72',q:'璜坊',compare:'a,b'})
  const updated=directoryParams(params,{town:'',audit:'',province:'福建省'})
  assert.deepEqual(Object.fromEntries(updated),{province:'福建省',q:'璜坊',compare:'a,b'})
  assert.equal(directoryParams(params,{compare:'b'},true).get('limit'),'72')
  assert.equal(params.get('town'),'石上镇')
})
test('近似结果不挤占直接命中，零直接命中时仍可查看建议',()=>{
  const a={id:'a'}, b={id:'b'}, labels=new Map([['a','近似'],['b','村名']])
  assert.deepEqual(groupMatches([a,b],labels).filteredVillages,[b])
  assert.deepEqual(groupMatches([a,b],labels,true).filteredVillages,[b,a])
  assert.deepEqual(groupMatches([a],labels).filteredVillages,[a])
})
test('村档对比最多选三处，保留选择顺序',()=>{
  assert.deepEqual(compareSelection(['a','b','c'],'d'),['a','b','c'])
  assert.deepEqual(compareSelection(['a','b','c'],'b'),['a','c'])
})
