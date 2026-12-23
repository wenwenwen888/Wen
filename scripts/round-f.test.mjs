import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { walkVillageFiles } from './enrich/lib/data.mjs'
import { coverage, findingEvidence, isOriginalArtifact } from '../src/coverage.js'
import { auditNavigation } from '../src/navigation.js'

const records = walkVillageFiles().flatMap(file => JSON.parse(fs.readFileSync(file, 'utf8')))
const villages = new Map(records.map(v => [v.id, v]))
auditNavigation(records)

test('同名地点对照不增加本村材料覆盖，不为参考点开放导航', () => {
  const reviewed = records.filter(v => v.findings.some(f => f.item === '同名地名辨析'))
  assert.ok(reviewed.some(v => v.id === 'ah-fy-fn-wenzhuang'))
  for (const v of reviewed) {
    for (const f of v.findings.filter(f => f.item === '同名地名辨析')) {
      assert.deepEqual(findingEvidence(v, f).complete, [], v.id)
    }
  }
  const points = records.filter(v => v.coordinates.note?.includes('地名库居民点参考坐标'))
  assert.ok(points.length)
  for (const v of points) assert.notEqual(v.coordinates.navigation, 'entrance', v.id)
})

test('宁都两处孙屋不能用竹笮乡同名地点或补贴名单确认居住', () => {
  for (const id of ['jx-gz-nd-101004', 'jx-gz-nd-111014']) {
    const v = villages.get(id)
    assert.match(v.name, /孙屋村/)
    assert.ok(!coverage(v).complete.includes('温姓居住'))
    assert.deepEqual(v.migrations.from, [])
  }
})

test('棉村和墨岭可对照同一谱页，棉村不套用粤东派语', () => {
  const origin = villages.get('fj-p4-ly-sh-miancun')
  const destination = villages.get('gd-p4-sg-wy-wc-ml')
  assert.deepEqual(origin.lineage.generationPoem, [])
  for (const v of [origin, destination]) {
    const page = v.images.find(i => i.url.endsWith('/wanyilang-qiyuan-p32.jpg'))
    assert.ok(isOriginalArtifact(page))
    assert.ok(fs.existsSync('public' + page.url))
  }
  assert.ok(destination.migrations.from.some(m => m.place.includes('棉村')))
})

test('土地流转姓名不用于排辈，同乡会活动不用于认祖', () => {
  const taihe = villages.get('ah-fy-th-wenzhuang')
  assert.deepEqual(taihe.lineage.generationPoem, [])
  assert.equal(taihe.lineage.branchId, '')
  const macau = villages.get('mo-am-mdw')
  assert.deepEqual(macau.migrations.from, [])
  assert.ok(!coverage(macau).complete.includes('温姓居住'))
})

test('合浦同名温屋分别引用所属圩镇的历史调查', () => {
  for (const [id, description] of [['gx-bh-sw-ww', /石湾圩东.*22人/], ['gx-bh-xc-ww', /西场圩镇东北.*59名/]]) {
    const v = villages.get(id)
    assert.ok(v.findings.some(f => description.test(f.detail) && findingEvidence(v, f).complete.includes('温姓居住')))
  }
})

test('补贴和救助公示不单独计入居住，独立的谱页仍可计入', () => {
  const f = { item: '温姓村民核实', detail: '公示名单登记温姓村民。', source: '社会救助公示', status: '已核原文', url: 'https://example.org' }
  assert.ok(!findingEvidence({}, f).complete.includes('温姓居住'))
  assert.ok(coverage(villages.get('gd-sg-xf-yt-wwj')).complete.includes('温姓居住'))
  assert.deepEqual(villages.get('jx-p4-gz-xf-xindian').lineage.generationPoem, [])
  assert.deepEqual(villages.get('jx-p4-gz-xg-jiangxia').migrations.from, [])
})

test('安溪凡例区分历史居地和同字地名', () => {
  for (const id of ['fj-qz-ax-miaoxiang-yuanmenjiao', 'fj-p4-qz-ax-banlingwencuokeng']) {
    const v = villages.get(id)
    assert.match(v.summary, /曾有温姓定居/)
    assert.ok(coverage(v).complete.includes('温姓居住'))
    assert.ok(v.findings.some(f => f.url?.endsWith('#page=35')))
    assert.deepEqual(v.lineage.generationPoem, [])
  }
  for (const id of ['fj-p4-qz-ax-lutian', 'fj-p4-qz-ax-hushuiwencuo']) {
    assert.ok(!coverage(villages.get(id)).complete.includes('温姓居住'))
  }
})

test('榕树凹保留父子两种记载，沙河谱名不自动绑定现代沙河村', () => {
  const v = villages.get('hk-nt-ysa')
  assert.match(v.introduction, /1758年和1757年/)
  assert.equal(v.lineage.generationPoem.length, 28)
  const family = JSON.parse(fs.readFileSync('data/people/people.json'))
  const person = family.people.find(p => p.id === 'wen-jiale-mc')
  assert.equal(person.villageId, 'hb-hg-tf-guanshanzhai-wenjiadawan')
  const branch = JSON.parse(fs.readFileSync('data/lineages/qingyuan-lineages.json')).branches.find(b => b.name.includes('黄冈温氏'))
  assert.deepEqual(branch.generationPoem, villages.get(person.villageId).lineage.generationPoem)
})

test('丰县与沛县两处温庙不互借得名和房派', () => {
  const feng = villages.get('js-p3-xz-fx-wenmiao')
  const pei = villages.get('js-p3-xz-px-zhangzhaiwenmiao')
  assert.match(feng.introduction, /李新庄/)
  assert.match(pei.introduction, /瘟庙/)
  assert.ok(!coverage(pei).complete.includes('温姓居住'))
  for (const id of ['js-xz-fx-wenzhuang','js-p3-xz-fx-wenzhai','hn-cs-ly-liudong-bangang','hn-cs-ly-zhangfang-jinguishan']) {
    assert.deepEqual(villages.get(id).lineage.generationPoem, [])
  }
})

test('苏州文保民宅、历史街巷不计为宗祠，麻阳环评点不用于导航', () => {
  for (const id of ['js-p3-sz-gs-baitaxiluwenzhai','js-p3-sz-gs-wenjiaan']) {
    assert.ok(!coverage(villages.get(id)).complete.includes('宗祠'))
  }
  const v = villages.get('hn-p4-hh-hc-wenjiachong')
  assert.equal(v.district, '麻阳苗族自治县')
  assert.equal(v.coordinates.precision, 'county')
  assert.ok(!coverage(v).complete.includes('温姓居住'))
})

test('深圳的其他姓氏建村、旧村分设及水库搬迁不计入温姓迁徙', () => {
  for (const suffix of ['lh-gl-lw', 'lh-gh-xw', 'ps-kz-lz', 'lg-na-fn', 'gm-gmxc']) {
    const {complete} = coverage(villages.get('gd-sz-' + suffix))
    assert(complete.includes('村名区划'), suffix)
    assert(!complete.includes('迁徙'), suffix)
  }
  assert(!coverage(villages.get('gd-sz-dp-sc')).complete.includes('宗祠'))
  assert(coverage(villages.get('gd-sz-lg-na-dsl')).complete.includes('温姓居住'))
})

test('茅坑迁台线索保留谱目出处，二都温厝不关联周姓渡台记录', () => {
  const graph = JSON.parse(fs.readFileSync('data/lineages/qingyuan-lineages.json'))
  const routes = graph.graphEdges.filter(e => e.source === 'n-fj-pinghe-maokeng')
  assert.deepEqual(routes.map(e => e.target), ['n-tw-luzhu'])
  assert(villages.get('fj-p3-zz-ph-maokeng').newsAndSources.some(s => s.url === routes[0].url))
  assert.equal(villages.get('fj-p4-zz-ph-erduwencuo').migrations.to.length, 0)
  for (const id of ['tw-p3-nt-ct-nt', 'tw-p3-ch-ch-ch']) {
    assert.equal(villages.get(id).coordinates.precision, 'county')
    assert.equal(villages.get(id).district, '乡镇待考')
  }
})

test('合浦圩南温屋以地名志原页为据，浦北旧州不沿用同名村坐标', () => {
  const v = villages.get('gx-bh-cl-xunan-ww')
  assert(coverage(v).complete.includes('温姓居住'))
  assert(v.images.some(m => m.kind === 'historical_doc' && fs.existsSync('public' + m.url)))
  const old = villages.get('gx-qz-pb-ww')
  assert(!coverage(old).complete.includes('温姓居住'))
  assert.equal(old.coordinates.precision, 'county')
})

test('大里市史可支持入垦路线，温活迁居传述与谱目不作原页计分', () => {
  for (const id of ['tw-p3-tc-dl-dl', 'fj-p4-zz-nj-wenhuo'])
    assert(coverage(villages.get(id)).complete.includes('迁徙'))
  for (const id of ['tw-p3-ch-ch-ch', 'tw-p3-nt-ct-nt', 'fj-p3-zz-ph-maokeng', 'tw-p3-ty-lz-xz'])
    assert(!coverage(villages.get(id)).complete.includes('迁徙'))
  assert(coverage(villages.get('tw-p3-ty-lz-xz')).complete.includes('村名区划'))
})
