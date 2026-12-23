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

test('迁徙图内旧批次连线仍须对应村档来源，洪洞须在原条中点名', () => {
  const graph = JSON.parse(fs.readFileSync('data/lineages/qingyuan-lineages.json'))
  const nodes = new Map(graph.graphNodes.map(n => [n.id, n]))
  for (const e of graph.graphEdges.filter(e => e.target.startsWith('n-p7-'))) {
    const v = villages.get(nodes.get(e.target).villageId)
    assert(v.findings.some(f => f.url === e.url && f.item !== '同名地名辨析'), v.id)
    if (e.source === 'n-hub-hongtong') assert.match(e.detail, /洪洞/, v.id)
  }
  const origin = id => graph.graphEdges.filter(e => nodes.get(e.target).villageId === id).map(e => nodes.get(e.source).name)
  assert.deepEqual(origin('fj-qz-ha-wc'), ['山西太原'])
  assert.deepEqual(origin('gd-gz-hd-tb-hghx'), ['广东新会'])
  assert.deepEqual(origin('gd-yf-xx-stc'), ['东安县武垌村'])
  assert.deepEqual(origin('nm-xlgl-wjy'), [])
})

test('建村者另有其姓时不为温姓迁徙计分', () => {
  for (const id of ['jx-gz-nd-102017','jx-gz-nd-103008','jx-gz-nd-204006','he-p4-xt-ng-wenzhangzhuang','sd-p4-lc-gx-wenmayuan','sx-p4-jz-py-haowen']) {
    assert(!coverage(villages.get(id)).complete.includes('迁徙'), id)
  }
})

test('龙游两处聚居与邻镇调查分开计分，陆川历史寨堡不作祠堂', () => {
  for (const id of ['zj-p4-qz-ly-shihukou','zj-p4-qz-ly-zhanjia'])
    assert(coverage(villages.get(id)).complete.includes('温姓居住'))
  for (const id of ['zj-p4-qz-ly-xikou','zj-p4-ls-sc-beijie'])
    assert(!coverage(villages.get(id)).complete.includes('迁徙'))
  for (const id of ['gx-p4-yl-lc-naruo','gx-p4-yl-lc-shihao'])
    assert(!coverage(villages.get(id)).complete.includes('宗祠'))
  assert(villages.get('gx-yl-lc-yangdipo').images.some(m => m.kind === 'historical_doc' && fs.existsSync('public'+m.url)))
})

test('迁徙引用可来自迁入地，旧村名和墓葬不自动连到祖籍', async () => {
  const {projectArchive} = await import('../src/kinship.js')
  const raw = JSON.parse(fs.readFileSync('data/lineages/qingyuan-lineages.json'))
  const {graph} = projectArchive(records, raw)
  const byId = new Map(graph.graphNodes.map(n => [n.id, n]))
  const incoming = id => graph.graphEdges.filter(e => byId.get(e.target)?.villageId === id)
  assert.equal(incoming('tj-nk-dma').find(e => e.label === '迁入卫城').url, villages.get('tj-nk-dma').findings[0].url)
  assert(!incoming('tw-ty-lt').some(e => byId.get(e.source).villageId === 'tw-ty-ym'))
  assert(!incoming('gd-qy-qc-lt-jtl').some(e => e.label.includes('共用')))
  assert(!incoming('ha-p3-jy-pt-zuoshan').length)
  assert(!incoming('sx-xz-yp-wendongshe').length)
  assert(incoming('sx-p3-xz-yp-chengtou').some(e => byId.get(e.source).villageId === 'sx-xz-dx-huifeng'))
  for (const id of ['hi-dz-ly','hi-dz-xl','hi-dz-cy','mo-sl-tst','tw-hsz-tyd']) {
    assert(!incoming(id).length, id)
  }
})

test('迁入地依据必须唯一，不能混用两端的同名考证', async () => {
  const {projectArchive} = await import('../src/kinship.js')
  const edge = {villageId:'b',graphLabel:'迁居',targetFindingItem:'口岸'}
  const rows = ['a','b'].map(id => ({id,name:id,town:'镇',findings:[],migrations:{from:[],to:[]}}))
  rows[0].migrations.to.push(edge)
  const project = () => projectArchive(rows,{graphNodes:[],graphEdges:[]})
  assert.throws(project,/依据缺失或不唯一/)
  rows[1].findings.push({item:'口岸',url:'https://example.org/a'})
  assert.equal(project().graph.graphEdges[0].url,'https://example.org/a')
  edge.findingItem='口岸'
  assert.throws(project,/不能同时指定两端/)
})

test('考证链接与档案来源逐字对应，含协议和页码', () => {
  for (const v of records) {
    const urls = new Set(v.newsAndSources.map(s => s.url))
    for (const f of v.findings) if (f.url) assert(urls.has(f.url), v.id + ' ' + f.item)
  }
})
