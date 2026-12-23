import test from 'node:test';
import assert from 'node:assert/strict';
import {lookupPoems,validatePoemQuery} from '../src/utils/poemLookup.js';
import {generationAt} from '../src/utils/poemEvidence.js';

const sample = (verse, start) => ({lineage:{generationPoem:[verse],poemStartGeneration:start}});

test('反查保留原字、重复位置、缺字占位和扩展汉字的世次',()=>{
  const [hit] = lookupPoems([sample('𠮷觀能□观能',4)],'观 能');
  assert.equal(hit.exact,true);
  assert.deepEqual(hit.positions,[1,4]);
  assert.equal(hit.chars[1],'觀');
  assert.deepEqual(hit.positions.map(i=>generationAt(hit.village.lineage.poemStartGeneration,i)),[5,8]);
  assert.equal(lookupPoems([sample('观□能')],'观能').length,0);
  assert.deepEqual(lookupPoems([sample('文文文')],'文文')[0].positions,[0,1]);
});

test('完整匹配先于部分重合，不拼接零散字或推断首世',()=>{
  const hits = lookupPoems([sample('丁甲丙乙'),sample('甲乙戊'),sample('甲乙丙丁'),sample('乙丙丁')],'甲乙丙丁');
  assert.deepEqual(hits.map(h=>[h.length,h.exact]),[[4,true],[3,false],[2,false]]);
  assert.equal(generationAt(hits[0].village.lineage.poemStartGeneration,0),null);
  assert.deepEqual(lookupPoems([sample('甲乙戊丙丁')],'甲乙丙丁')[0].positions,[0,3]);
});

test('单字只在明确查询时返回，空串、占位和超长输入不产生候选',()=>{
  const villages=[sample('甲乙丙乙')];
  assert.deepEqual(lookupPoems(villages,'乙')[0].positions,[1,3]);
  assert.equal(lookupPoems(villages,'乙丁').length,0);
  assert.equal(lookupPoems(villages,' ， ' ).length,0);
  for (const query of ['乙□','甲1','甲'.repeat(101)]) {
    assert.ok(validatePoemQuery(query));
    assert.equal(lookupPoems(villages,query).length,0);
  }
});
