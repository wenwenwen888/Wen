import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flattenPoemChars, generationAt, posterNote } from '../src/utils/poemEvidence.js';
import { hallEvidence } from '../src/utils/hallEvidence.js';

test('泉州两村按原档起排，海报保留待核提示', () => {
  const villages = JSON.parse(readFileSync(new URL('../data/villages/fujian/quanzhou/quanzhou.json', import.meta.url), 'utf8'));
  for (const [id, firstChar, start] of [['fj-quanzhou-ax-jk', '宗', 4], ['fj-quanzhou-ax-lb', '复', 6]]) {
    const { lineage } = villages.find(v => v.id === id);
    assert.equal(flattenPoemChars(lineage.generationPoem)[0], firstChar);
    assert.equal(generationAt(lineage.poemStartGeneration), start);
    assert.equal(generationAt(lineage.poemStartGeneration, 1), start + 1);
    assert.match(posterNote(lineage.generationPoemNote), /^【待核】/);
  }
});

test('起排缺失或无效不得推定世次，重字与缺字分别占位', () => {
  for (const start of [undefined, null, 0, -1, 3.5, NaN, Infinity, '4']) {
    assert.equal(generationAt(start, 2), null);
  }
  const chars = flattenPoemChars(['文 武，', '□文。']);
  assert.deepEqual(chars, ['文', '武', '□', '文']);
  assert.equal(generationAt(4, chars.lastIndexOf('文')), 7);
});

test('字辈分享在截断前注明试拟、转录等限制，未知堂号留空', () => {
  assert.match(posterNote('资料'.repeat(64) + '试拟转录，待核'), /^【试拟、转录、待核】/);
  assert.match(posterNote(''), /出处待补/);
  assert.equal(hallEvidence({hallName:'待考'}).hallName, '');
  assert.equal(hallEvidence({hallName:'太原堂'}).hallName, '太原堂');
});
