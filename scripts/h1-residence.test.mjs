import test from 'node:test'
import assert from 'node:assert/strict'
import { findingEvidence } from '../src/coverage.js'

function supported(detail, status = '已核原文') {
  return findingEvidence({}, {
    item: '温姓居住', source: '地名库', url: 'https://dmfw.mca.gov.cn/', detail, status
  }).complete.includes('温姓居住')
}

test('地名条目明确记载居民姓氏或人口比例', () => {
  for (const text of ['居民多姓温，且村落较大。', '由于该地温姓居民较多且村中曾有座小庙。', '两村温姓人口比例占80%以上，故名温家庄。'])
    assert.ok(supported(text), text)
})

test('不从地名、转引、零占比或县域比例推断本村温姓居住', () => {
  for (const text of ['村名温庄。', '据传，居民多姓温。', '全县温姓人口比例占80%。', '温姓人口比例占0%。', '未见温姓居民较多的说法。', '居民多姓温家庄。'])
    assert.equal(supported(text), false, text)
  assert.equal(supported('居民多姓温。', '二手线索待核'), false)
})
