import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditNavigation, navigationLabel } from '../src/navigation.js';

const point = overrides => ({
  coordinates: {
    lng: 115.51489, lat: 33.00079, precision: 'exact', target: 'entrance',
    crs: 'GCJ-02', source: '现场测量记录', entranceVerified: true, ...overrides,
  },
});

test('村口须有来源、核实标记、高德坐标系，禁用备注优先于标记', () => {
  const good = point();
  auditNavigation([good]);
  assert.equal(good.coordinates.navigation, 'entrance');
  for (const overrides of [
    { source: ' ' }, { crs: 'WGS84' }, { target: 'center' }, { target: 'shrine' },
    { note: '请勿用于精确导航' }, { entranceVerified: false }, { precision: 'county' },
    { lng: 0 }, { lat: 0 },
  ]) {
    const v = point({ navigation: 'entrance', ...overrides });
    auditNavigation([v]);
    assert.notEqual(v.coordinates.navigation, 'entrance');
    assert.doesNotMatch(navigationLabel(v.coordinates), /已核实村口/);
  }
});

test('按轻索引精度比较同点，重新核查清除过期状态', () => {
  const a = point();
  const b = point({ lng: 115.514891 });
  assert.deepEqual(auditNavigation([a,b]), { shared: 2, conflicts: 1, entrances: 0 });
  assert.equal(a.coordinates.navigation, 'shared');
  b.coordinates.lng = 117;
  assert.equal(auditNavigation([a,b]).entrances, 2);
});

test('全库坐标复核，冲突点和明确禁止导航的档案不得开放路线', () => {
  const root = new URL('../data/villages/', import.meta.url);
  const villages = fs.readdirSync(root, { recursive: true })
    .filter(name => name.endsWith('.json'))
    .flatMap(name => JSON.parse(fs.readFileSync(new URL(name, root), 'utf8')));
  const counts = new Map();
  const key = c => [c.lng, c.lat].join('/');
  for (const { coordinates: c } of villages) {
    if (c?.precision === 'exact') counts.set(key(c), (counts.get(key(c)) || 0) + 1);
  }
  const result = auditNavigation(villages);
  console.log('坐标复核', result);
  for (const { coordinates: c } of villages) {
    if (c?.precision !== 'exact') continue;
    if (counts.get(key(c)) > 1 || /请勿用于精确导航/.test(c.note)) {
      assert.notEqual(c.navigation, 'entrance');
    }
  }
});
