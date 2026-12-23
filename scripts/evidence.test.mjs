import test from 'node:test'
import assert from 'node:assert/strict'
import { coverage, findingEvidence, evidenceStatus } from '../src/coverage.js'

const record = (item,detail) => ({item,detail,status:'已核原文',source:'村志',url:'https://example.org/village'})
test('登记可以支持地名，镇级人口、传说和命名不证明本村居住', () => {
  const v = {verificationStatus:'verified', findings:[
    record('登记地 · 2025年耕地补贴公示','可检出温姓村民，仅用于核对登记地。'),
    record('温姓聚居背景与镇情核实','温姓在全镇聚居'),
    record('温姓居住','传说明代温氏在此建村'),
    record('温姓居住','王氏在此建村，地名来源于温氏家族'),
    record('温姓居住','温氏居住情况无法确认')
  ]}
  assert.deepEqual(coverage(v).complete,['村名区划'])
  assert.deepEqual(coverage(v).pending,['温姓居住'])
  assert.equal(evidenceStatus(coverage(v)),'partial')
  assert.equal(v.verificationStatus,'verified')
  for (const f of v.findings) assert.ok(findingEvidence(v,f).reason)
})
test('居住记载需有可追溯材料，重复材料不重复计分', () => {
  const f = record('温姓居住','明初温氏在本村定居')
  const v = {findings:[f,f]}
  assert.equal(coverage(v).score,14)
  assert.equal(evidenceStatus(coverage(v)),'verified')
  for (const missing of [{source:''},{url:''},{status:'已核原文，待复核'},{source:'口述'}]) {
    assert.equal(evidenceStatus(coverage({findings:[{...f,...missing}]})),'clue')
  }
  assert.equal(evidenceStatus(coverage({...v,auditGroup:'普查入口'})),'clue')
})
test('区域参考图不能补全本村实拍或为本地材料背书', () => {
  const v = {images:[{kind:'public_photo',url:'/photo.jpg',source:'新闻',caption:'镇域参考'}],
    findings:[{item:'祠名',source:'实拍',status:'宗亲实拍已核',detail:'温公祠'}]}
  assert.equal(coverage(v).score,0)
})
test('未核祠名和堂号不得产生人物关联', async () => {
  const {hallMatches} = await import('../src/coverage.js')
  const people = [{id:'p',name:'以霖公',villageId:'j'}]
  for (const ancestralHall of [{hallName:'以霖温公祠'},{shrineName:'以霖温公祠（待核）'}]) {
    assert.deepEqual(hallMatches({ancestralHall},people),[])
  }
})
