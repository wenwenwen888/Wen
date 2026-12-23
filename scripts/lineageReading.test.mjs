import assert from 'node:assert/strict'
import test from 'node:test'
import { sharedRuns, runPosition, needsReading } from '../src/utils/lineageReading.js'

test('对读保留重复的起点、繁简原字与交错重合',()=>{
  const runs=sharedRuns(['觀能，觀能'],['仁观能'])
  assert.deepEqual(runs.map(r=>[r.left,r.right,r.text,r.otherText]),[[0,1,'觀能','观能'],[2,1,'觀能','观能']])
  assert.deepEqual(sharedRuns(['甲乙丙'],['甲乙丁乙丙']).map(r=>r.text),['甲乙','乙丙'])
})

test('缺字保留字位且切断连续段，单字不提示相同，扩展汉字占一位',()=>{
  assert.equal(sharedRuns(['甲□乙'],['甲□乙']).length,0)
  assert.deepEqual(sharedRuns(['𠮷祥□福寿'],['𠮷祥□福寿']).map(r=>r.left),[0,3])
  assert.deepEqual(sharedRuns([],['甲乙']),[])
})

test('同段派行按各自原谱起排，缺世次时仅给字序',()=>{
  assert.equal(runPosition(4,1,3),'第2–4字 · 第5–7世')
  assert.equal(runPosition(6,1,3),'第2–4字 · 第7–9世')
  assert.equal(runPosition(null,1,3),'第2–4字 · 起排待核')
})

test('提示多说原文，不把普通地名记载标成争议',()=>{
  assert.ok(needsReading('《村史》记顺治间，《村稿》记乾隆三十七年/1773年'))
  assert.ok(needsReading('此处说法有二，一说源自姓氏，二说源自建筑。'))
  assert.equal(needsReading('《村史》记顺治年间迁入'),false)
})
