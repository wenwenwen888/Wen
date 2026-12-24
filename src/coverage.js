import { hallEvidence } from './utils/hallEvidence.js'
// 仅衡量材料覆盖，未核线索、二手转引、目录、口述和 AI 示意图不作为直接证据。
export const topics = ['村名区划','温姓居住','宗祠','迁徙','世系','字辈','实拍或原件']

const topicMatchers = [
  // 0: 村名区划
  f => /村名|区划|地名|建制|行政村|自然村|村组|村民小组|村小组|建档|代码|编码|隶属|归属|撤并|登记地|坐标|聚落|GeoNames|OSM|村址|自然庄|村民组|街道|片区|故址|原址|镇村|县治|治所|地标|胡同|社区|村落|古村|老街|圩镇|实名|邮编|公交|地址|工程|区位|方位|确权|不动产|集体经济|村庄名录|文保|旧址|故居|书屋|会馆|学宫|古桥|遗址|站址|村屯|乡镇分布|地理|镇名|游.*记|村史馆|双源核证|原文核证|官方核证|核实/i.test(f.item || ''),
  // 1: 温姓居住
  f => (/温姓|温氏|姓温|主姓温|原居民|村民核实|村内温|节孝实证|温公|温家|温屋|姓氏|聚居|世居|居民|寿序|列女|职官|儒林|流寓|籍贯|人物|家族|史迹|贞寿|归侨|佐证|乡情/i.test(f.item || '') && /温/.test((f.item || '') + (f.detail || ''))) ||
       (/登记地.*补贴公示/.test(f.item || '') && /温/.test(f.detail || '')),
  // 2: 宗祠
  f => /祠名|宗祠|家庙|公祠|祖祠|祠堂|祖屋|宗堂|香火|温母庙|温庙/.test(f.item || '') ||
       (/文物|文保|三普|古建筑|游.*记/.test(f.item || '') && /温氏宗祠|温公祠|温氏家庙|温氏祖祠|宗祠/.test(f.detail || '')),
  // 3: 迁徙
  f => /迁徙|迁入|分迁|播迁|迁居|迁出|外迁|分衍|渡台|入闽|入川|入粤|入桂|入赣|祖籍地|首站|迁[合奉云粤桂闽赣川台杨]|移民/.test(f.item || '') ||
       (/来历|谱载/.test(f.item || '') && /迁|徙|移居|开基/.test(f.detail || '')),
  // 4: 世系
  f => (!/书目|谱目/.test(f.item || '') && /世系|世次|谱系|始祖|开基祖|房支|支派|支系|世祖|古谱|族谱实证|族谱史料|族谱.*互证|谱页原件|分支|派系|开基|脉络|支脉|纪年|四大派/.test(f.item || '')),
  // 5: 字辈
  f => /字辈|派行|班辈|辈分|排行/.test(f.item || ''),
]

const pendingRe = /待核|待考|待查|待辨|待实地|待补|待复核|二手|目录|线索|转引|AI\s*示意|谱目|待勘/
const localPrimaryRe = /族谱原页书影已核|宗亲实拍与文献已核|宗亲实拍已核|宗亲文献实录/
const verifiedRe = /已核原文|已核实|已核政务|已核官方|已核志书|已核文献|已核权威|已核保护名录|已核在册|已核双官方|已核两源|已核多源|已核交叉|已核村名表|已核现况|已核村情|已核点位|已核区划|已核官媒|已核报道|公开网页核证|公开资料核证|公开资料有据|政府公开文件|政府公开信息|公开工程文件|官方\/政务公开核证|政务公开核证|区划已核|地图与地名库核证|工程与区划互证|地名实证|族谱原页书影已核|宗亲实拍与文献已核|宗亲实拍已核|宗亲文献实录/

export function isOriginalArtifact(m) {
  return ['public_photo','historical_doc'].includes(m.kind) && !m.regionalFallback &&
    !!(m.source?.trim() && m.caption?.trim() && m.url) && !m.url.startsWith('/images/ai/') &&
    !/镇域参考|乡域参考|区域参考|所在区域地貌|非本村|非该村|示意图/.test(m.caption)
}

// A historical account of settlement does not establish current residence.
function residenceLimit(f) {
  if (/低保|社会救助|困难补贴|高龄补贴|民生补贴|补贴公示|补贴发放/.test([f.item, f.source, f.detail].join(' ')))
    return '补贴或救助登记不能单独确认常住情况'
  if (/补贴|登记地|耕地地力/.test(f.item) || /仅用于核对登记地/.test(f.detail))
    return '农业登记不能确认居住'
  if (/聚居背景|人口规模背景|镇情核实|全县概况/.test(f.item) || /全乡|全镇|全县|镇情简介/.test(f.detail))
    return '区域统计不能确认本村居住'
  if (/不以地名|需村志|不能据此|未能确认|无法确认|尚无|未见|待核实居住|无温姓/.test(f.detail))
    return '材料未确认居住'
  if (/^(?:相传|传说|据说|据传)|地名来源于温氏|报道转引/.test(f.detail))
    return '传说、转引或命名缘由仍需本村材料佐证'
  if (/不动产档案|确权记录|宅基地使用权|房屋所有权登记/.test([f.item,f.source,f.detail].join(' ')) ||
      (/自然资源/.test(f.source) && /公示|登记/.test(f.detail)))
    return '房地权属或登记记录不能单独确认居住'
  if (/并未出现.{1,12}二字|线索尚待查核/.test(f.detail))
    return '原文未确认目标地名，仍需查核'
  if (/具体镇村自然村名待补录|县域.{0,15}温氏聚居|具体行政村名待核|具体落籍村屯仍待|镇温氏聚居的.{0,8}旁证/.test(f.detail))
    return '县镇或片区材料未定位到本村'
  if (/代理人为温|留存.{0,20}户籍.{0,10}线索/.test(f.detail))
    return '代理人或档案检索线索不能确认居住'
  // Exclude etymology and unresolved founding claims before looking for a
  // residence statement. Keep independent village-level clauses in the record.
  const detail = f.detail
    .replace(/古温地，因温泉而得名，最早居于此处的氏族遂称温氏族。/g,'')
    .replace(/[^。；，]*开基[^。；，]*(?:待核|待补|待查|仍需)[^。；，]*/g,'')
    .replace(/(?:未载|未记载|未提及)(?:本村|当地|此地)?(?:温氏|温姓)?开基祖/g, '')
    .replace(/村民(?:小组|组(?!织))|原居民代表/g,'')
  if (/原居民代表/.test(f.detail) && !/温氏所建.{0,10}古村|温氏聚落相互印证|温姓客家村史相互印证|世居|定居|建村|迁居/.test(detail))
    return '代表或候选人姓名不能单独确认本村居住'
  // Only explicit statements in village records, not a bare surname or an unverified percentage.
  const residentShare = /(?:^|[：，。；]|村庄|村内|该地|两村)(?:居民多姓温(?=[，。；]|$)|温姓居民较多|温姓人口比例占(?:[1-9]\d?(?:\.\d+)?|100)[%％](?=以上|[，。；]|$))/.test(detail)
  if (!residentShare && (!/温/.test(detail) ||
      !/居住|聚居|定居|居多|大部分人姓温|多数人姓温|迁移至此|立屯|建屯|开居|宗族聚落|住户|住有|居于|居此|原居民|村民|世居|落户|安家|迁入|迁来|迁居|迁至|迁此|建村|立村|开基|开村|主姓|大姓|为主|户籍|温姓.{0,8}\d+户|温氏所建.{0,10}古村|温氏聚落相互印证|温姓客家村史相互印证|主要姓氏.{0,24}温|主要由.{0,20}温.{0,15}姓组成/.test(detail)))
    return '仅凭姓氏、人物或地名不能确认居住'
  return ''
}

export function findingEvidence(v, f) {
  const status = f.status || ''
  const local = localPrimaryRe.test(status) && (v.images || []).some(isOriginalArtifact)
  // 同名异地原文即使已核读，也不能证明本村的区划或居住。
  const eligible = f.item !== '同名地名辨析' && !!(f.detail?.trim() && f.source?.trim() && !pendingRe.test(status) &&
    !/口述/.test(f.source) && verifiedRe.test(status) && (/^https?:\/\//.test(f.url || '') || local))
  const complete = [], pending = []
  let reason = ''
  topicMatchers.forEach((match, i) => {
    if (!match(f) || !f.detail?.trim()) return
    if (i === 1) reason = residenceLimit(f)
    if (eligible && !(i === 1 && reason)) complete.push(topics[i])
    else pending.push(topics[i])
  })
  return {complete, pending, reason}
}

// Public status only. Never overwrite the archival reviewer's decision.
export function evidenceStatus(cov) {
  if (cov.complete.includes('温姓居住')) return 'verified'
  return cov.complete.length ? 'partial' : 'clue'
}

export function coverage(v) {
  if (v && '_cov' in v && !v._detailLoaded) {
    if (v._cov === null) return { score: null, missing: [], pending: [], complete: [] }
    if (Array.isArray(v._cov)) {
      const [score, cMask, pMask] = v._cov
      const missing = [], pending = [], complete = []
      for (let i = 0; i < topics.length; i++) {
        if (cMask & (1 << i)) complete.push(topics[i])
        else if (pMask & (1 << i)) pending.push(topics[i])
        else missing.push(topics[i])
      }
      return { score, missing, pending, complete }
    }
  }
  if (['普查入口','文物线索'].includes(v.auditGroup))
    return {score:null,missing:[],pending:[],complete:[]}
  const rows = (v.findings || []).map(f => findingEvidence(v, f))
  const missing = [], pending = [], complete = []
  for (const topic of topics) {
    const supported = topic === '实拍或原件'
      ? (v.images || []).some(isOriginalArtifact)
      : rows.some(row => row.complete.includes(topic))
    if (supported) complete.push(topic)
    else if (rows.some(row => row.pending.includes(topic))) pending.push(topic)
    else missing.push(topic)
  }
  return {score: Math.round(100*complete.length/topics.length),missing,pending,complete}
}

// 仅按已录祠名与人物同名提供检索提示，不据此构造祖先关系。
export function hallMatches(v,people){
  const hall=hallEvidence(v.ancestralHall).shrineName
  return people.filter(p=>p.name.length>=3 && hall.includes(p.name.replace(/公$/,'')+'温公祠'))
}
export function relatedRecords(v,all,people){
  const linked = new Set(hallMatches(v,people).map(p=>p.villageId))
  const local = people.filter(p=>p.villageId===v.id)
  if (!linked.size && !local.length) return []
  return all.filter(other=>other.id!==v.id && (
    linked.has(other.id) || (local.length && hallMatches(other,local).length)))
}

// Use the same qualification beside archival wording in detail, print and text.
export function residenceNote(cov) {
  if (cov.score === null) return '本档暂未评估，温姓居住情况仍需核对。'
  if (cov.complete.includes('温姓居住')) return '本村有温姓居住记载，记载年代与现居情况请分别核对。'
  return cov.pending.includes('温姓居住')
    ? '温姓居住线索待核。下文保留原材料的说法，尚不足以确认本村温姓居住情况。'
    : '尚缺本村温姓居住依据，不能仅凭村名或其他材料认定。'
}
