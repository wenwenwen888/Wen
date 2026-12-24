import test from 'node:test'
import assert from 'node:assert/strict'
import { findingEvidence } from '../src/coverage.js'

test('字辈汇编未载开基祖不能证明居住，独立迁居记载仍可采信', () => {
  const base = { item: '温氏字辈汇编', source: '字辈条目', url: 'https://www.jiapuweb.com/html/2018827/n318211762.html', status: '已核原文' }
  const hasResidence = detail => findingEvidence({}, {...base, detail}).complete.includes('温姓居住')
  assert.equal(hasResidence('水尾外村见于温氏字辈汇编，未载本村开基祖。'), false)
  assert.equal(hasResidence('未记载当地温氏开基祖。'), false)
  assert.equal(hasResidence('温姓迁居此地。未提及本村开基祖。'), true)
})
