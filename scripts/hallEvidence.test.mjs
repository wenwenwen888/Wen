import test from 'node:test';
import assert from 'node:assert/strict';
import { hallEvidence } from '../src/utils/hallEvidence.js';

test('空值、待考和否定说明不计作宗祠或堂号', () => {
  const empty = { shrineName: '', hallName: '' };
  assert.deepEqual(hallEvidence(undefined), empty);
  for (const label of [' ', '待考', '待核', '无公开温氏宗祠记录', '无宗祠（附近有温氏宗祠）',
    '安远温氏支祠（待考）', '太原堂（待核本村私谱）', '祖堂', '祠堂']) {
    assert.deepEqual(hallEvidence({ shrineName: label, hallName: label }), empty);
  }
});

test('堂号、同名地标与具体祠名分开判断', () => {
  for (const label of ['太原堂', '中伦村温家洞遗址', '祖屋（毗邻温氏宗祠）', '温家祠堂村']) {
    assert.equal(hallEvidence({ shrineName: label, hallName: '太原堂' }).shrineName, '');
  }
  assert.deepEqual(hallEvidence({ hallName: ' 清河堂 ' }), { hallName: '清河堂', shrineName: '' });
  assert.deepEqual(hallEvidence({ shrineName: '温氏家庙', hallName: '待考' }), {
    shrineName: '温氏家庙', hallName: '',
  });
});

test('井头寮与坳仔的祠名、堂号各自保留', () => {
  for (const entry of [
    { shrineName: '秉習温公祠', hallName: '太原堂 / 宁远堂' },
    { shrineName: '能钦温公祠', hallName: '太原堂' },
  ]) assert.deepEqual(hallEvidence(entry), entry);
});
