import fs from 'node:fs'
import path from 'node:path'
import { loadAllVillages } from './enrich/lib/data.mjs'
import { projectArchive } from '../src/kinship.js'

const LINEAGE_PATH = path.resolve('data/lineages/qingyuan-lineages.json')
const apply = process.argv.includes('--apply')

const pendingRe = /待核|待考|待查|待辨|待实地|待补|二手|目录|线索|转引|AI\s*示意|谱目|待勘/
const verifiedRe = /已核原文|已核实|已核政务|已核官方|已核志书|已核文献|已核权威|已核保护名录|已核在册|已核双官方|已核两源|已核多源|已核交叉|已核村名表|已核现况|已核村情|已核点位|已核区划|已核官媒|已核报道|公开网页核证|公开资料核证|公开资料有据|政府公开文件|政府公开信息/
const migRe = /迁徙|迁入|分迁|播迁|迁居|迁出|分衍/

const NEW_HUBS = [
  {
    node: {
      id: 'n-hub-hongtong',
      name: '山西洪洞大槐树',
      category: '中转祖地',
      era: '明洪武—永乐',
      description: '明初山西大移民核心集散地，豫、鲁、冀、京津、陕甘及淮北多支温氏村落明载由此迁出。',
    },
    edge: {
      source: 'n-taiyuan',
      target: 'n-hub-hongtong',
      label: '晋中南下洪洞明初大移民',
      era: '明洪武—永乐',
    },
  },
  {
    node: {
      id: 'n-hub-macheng',
      name: '湖广麻城孝感乡',
      category: '中转祖地',
      era: '元末明初—清初',
      description: '「湖广填四川」核心历史中转地，川渝及鄂东多支温氏族谱与方志明载经此西迁入川。',
    },
    edge: {
      source: 'n-shicheng',
      target: 'n-hub-macheng',
      label: '江西填湖广经麻城中转',
      era: '元末明初',
    },
  },
  {
    node: {
      id: 'n-hub-guandong',
      name: '山东登莱 / 直隶（闯关东起点）',
      category: '中转祖地',
      era: '清康乾—民国',
      description: '清代至民国华北与胶东温氏渡海或出山海关迁徙辽宁、吉林、黑龙江、内蒙古的重要枢纽。',
    },
    edge: {
      source: 'n-hub-hongtong',
      target: 'n-hub-guandong',
      label: '由晋迁鲁冀再闯关东',
      era: '明清时期',
    },
  },
]

function extractEra(text) {
  const m = text.match(/(宋末元初|南宋末年|南宋|北宋|唐末|唐代|元末明初|元代|明洪武[一二三四五六七八九十\d年]*|明永乐[一二三四五六七八九十\d年]*|明成化[一二三四五六七八九十\d年]*|明弘治[一二三四五六七八九十\d年]*|明嘉靖[一二三四五六七八九十\d年]*|明万历[一二三四五六七八九十\d年]*|明崇祯[一二三四五六七八九十\d年]*|明末清初|明初|明中期|明末|明代|清顺治[一二三四五六七八九十\d年]*|清康熙[一二三四五六七八九十\d年]*|清雍正[一二三四五六七八九十\d年]*|清乾隆[一二三四五六七八九十\d年]*|清嘉庆[一二三四五六七八九十\d年]*|清道光[一二三四五六七八九十\d年]*|清咸丰|清同治|清光绪|清初|清中期|清末|清代|民国[一二三四五六七八九十\d年]*)/)
  return m ? m[1] : '明清时期'
}

// 严格按一手已核迁徙原文匹配唯一明确的上游历史枢纽（绝不虚构、不做自省无意义闭环）
function matchHub(v, text) {
  const prov = v.regionPath?.[0] || ''
  // 1. 山西洪洞大槐树 / 山西迁出（不含山西本省非洪洞村落）
  if (/洪洞|大槐树/.test(text) && v.district !== '洪洞县') {
    return { hub: 'n-hub-hongtong', label: '明初由山西洪洞迁入' }
  }
  if (prov !== '山西省' && /(由|从|自)(山西|晋南|晋中|晋东南).{0,14}(迁|徙|移居)/.test(text)) {
    return { hub: 'n-hub-hongtong', label: '由山西迁入立村' }
  }
  // 2. 福建宁化石壁 / 上杭 / 闽西 / 漳州渡台或外迁
  if (/(宁化石壁|宁化|上杭|永定|连城|长汀|平和|漳浦|漳州).{0,18}(迁|徙|移居|渡台|入粤|入赣|入桂|入川)/.test(text) ||
      /(由|从|自)(福建|闽西|闽南|闽中).{0,14}(迁|徙|移居|渡台)/.test(text)) {
    if (prov !== '福建省' || /宁化|石壁|上杭/.test(text)) {
      return { hub: 'n-ninghua', label: prov === '台湾省' ? '由闽渡台拓垦' : '由福建闽西/石壁迁入' }
    }
  }
  // 3. 广东南雄珠玑巷
  if (/珠玑巷|南雄.{0,10}(迁|南下)/.test(text) && v.district !== '南雄市') {
    return { hub: 'n-zhuji', label: '经南雄珠玑巷南迁' }
  }
  // 4. 广东嘉应州（梅县）/ 长乐（五华）/ 粤东客家外迁（川/桂/台/琼/赣/湘/港及粤内其他市）
  if (/(由|从|自)(广东|粤东|嘉应|梅县|梅州|程乡|长乐|五华|兴宁|大埔|蕉岭|镇平|惠州|陆丰|海丰).{0,16}(迁|徙|移居|入川|入桂|入台|渡台|返迁)/.test(text)) {
    if (prov !== '广东省' || !['梅州市'].includes(v.city)) {
      return { hub: 'n-jiaying', label: prov === '台湾省' ? '由粤东渡台定居' : '由粤东嘉应/长乐迁入' }
    }
  }
  // 5. 江西赣州石城 / 宁都外迁（或省内跨县自石城/宁都迁入）
  if (/(由|从|自)(江西|赣州|赣南|石城|宁都|瑞金|兴国|于都|会昌|寻乌).{0,16}(迁|徙|移居|入粤|入闽|入川|入湘)/.test(text)) {
    if (prov !== '江西省' || (v.district !== '石城县' && /石城|赣州|宁都/.test(text))) {
      return { hub: 'n-shicheng', label: '由江西赣南/石城迁入' }
    }
  }
  // 6. 湖广麻城孝感乡入川渝/鄂/云贵
  if (/(麻城|孝感乡|湖广填四川|由湖广.{0,10}迁)/.test(text) && v.district !== '麻城市') {
    return { hub: 'n-hub-macheng', label: '湖广填四川经麻城迁入' }
  }
  // 7. 闯关东：仅限东北三省/内蒙古明确自山东/河北/直隶迁入
  if (['辽宁省', '吉林省', '黑龙江省', '内蒙古自治区'].includes(prov) &&
      /(由|从|自)(山东|登州|莱州|胶东|青州|河北|直隶|关内).{0,16}(迁|徙|闯关东|移居)/.test(text)) {
    return { hub: 'n-hub-guandong', label: '由山东/直隶闯关东迁入' }
  }
  // 8. 山西太原/祁县直承渊源
  if (prov !== '山西省' && /(由|从|自)(山西太原|太原祁县|太原郡).{0,14}(迁|徙)/.test(text)) {
    return { hub: 'n-taiyuan', label: '由太原郡南迁/播迁' }
  }
  return null
}

const villages = loadAllVillages().map(x => x.village || x.data || x)
const lineage = JSON.parse(fs.readFileSync(LINEAGE_PATH, 'utf8'))
const { graph: projected } = projectArchive(villages, lineage)

// 1. 同步无歧义支脉字辈
const branchMap = new Map(lineage.branches.map(b => [b.id, b]))
const branchCandidates = new Map()
for (const v of villages) {
  const bid = v.lineage?.branchId
  if (!bid || !Array.isArray(v.lineage?.generationPoem) || v.lineage.generationPoem.length === 0) continue
  const b = branchMap.get(bid)
  if (!b || (Array.isArray(b.generationPoem) && b.generationPoem.length > 0)) continue
  if (!branchCandidates.has(bid)) branchCandidates.set(bid, [])
  branchCandidates.get(bid).push(v)
}

let syncedBranches = 0
for (const [bid, list] of branchCandidates) {
  const uniquePoems = [...new Set(list.map(v => v.lineage.generationPoem.join('')))]
  if (uniquePoems.length !== 1) continue
  const sample = list[0]
  const b = branchMap.get(bid)
  b.generationPoem = [...sample.lineage.generationPoem]
  const names = list.slice(0, 3).map(v => v.name).join('、')
  const suffix = list.length > 3 ? `等${list.length}村` : ''
  b.poemSourceNote = `同步自已录村档（${names}${suffix}）派行。${sample.lineage.generationPoemNote || '具体行辈通用范围以各房原谱为准。'}`
  syncedBranches++
}

// 2. 补充国家级中转枢纽
const existingNodeIds = new Set(lineage.graphNodes.map(n => n.id))
const existingEdgeKeys = new Set(lineage.graphEdges.map(e => `${e.source}=>${e.target}`))
let addedHubs = 0
for (const h of NEW_HUBS) {
  if (!existingNodeIds.has(h.node.id)) {
    lineage.graphNodes.push(h.node)
    existingNodeIds.add(h.node.id)
    addedHubs++
  }
  const ek = `${h.edge.source}=>${h.edge.target}`
  if (!existingEdgeKeys.has(ek)) {
    lineage.graphEdges.push(h.edge)
    existingEdgeKeys.add(ek)
  }
}

// 3. 同步所有已核原文跨省迁徙链（仅取明确来源且尚未进入图谱的村落）
const projectedVillageIds = new Set(projected.graphNodes.map(n => n.villageId).filter(Boolean))
let addedNodes = 0
let addedEdges = 0
const byHub = {}
const byProv = {}

for (const v of villages) {
  if (projectedVillageIds.has(v.id)) continue
  const f = (v.findings || []).find(item =>
    (migRe.test(item.item || '') || (/来历/.test(item.item || '') && /迁|徙|移居/.test(item.detail || ''))) &&
    !pendingRe.test(item.status || '') &&
    !/口述/.test(item.source || '') &&
    verifiedRe.test(item.status || '') &&
    /^https:\/\//.test(item.url || '') &&
    (item.detail || '').trim().length > 0
  )
  if (!f) continue

  const text = `${f.detail || ''} ${v.lineage?.migrationRoute || ''}`
  const hit = matchHub(v, text)
  if (!hit) continue

  const nodeId = `n-p7-${v.id}`
  if (existingNodeIds.has(nodeId)) continue
  const prov = v.regionPath?.[0] || ''
  const era = extractEra(text)
  const category = prov === '广东省' ? '广东其他地市村落' : '全国迁徙记录'

  lineage.graphNodes.push({
    id: nodeId,
    name: `${v.town} · ${v.name}`,
    category,
    era,
    description: v.summary,
    villageId: v.id,
  })
  existingNodeIds.add(nodeId)
  projectedVillageIds.add(v.id)
  addedNodes++

  const ek = `${hit.hub}=>${nodeId}`
  if (!existingEdgeKeys.has(ek)) {
    lineage.graphEdges.push({
      source: hit.hub,
      target: nodeId,
      label: hit.label,
      era,
      status: f.status,
      reference: f.source,
      url: f.url,
      detail: f.detail,
    })
    existingEdgeKeys.add(ek)
    addedEdges++
    byHub[hit.hub] = (byHub[hit.hub] || 0) + 1
    byProv[prov] = (byProv[prov] || 0) + 1
  }
}

console.log(`Mode: ${apply ? 'APPLY' : 'DRY-RUN'}`)
console.log(`Branches synced with poem: +${syncedBranches} (total branches with poem: ${lineage.branches.filter(b => b.generationPoem?.length > 0).length})`)
console.log(`Added hubs: +${addedHubs} | Added village nodes: +${addedNodes} | Added edges: +${addedEdges}`)
console.log('By hub:', byHub)
console.log('By target province:', Object.entries(byProv).sort((a, b) => b[1] - a[1]))

if (apply) {
  fs.writeFileSync(LINEAGE_PATH, JSON.stringify(lineage, null, 2) + '\n', 'utf8')
  console.log('Saved to', LINEAGE_PATH)
}
