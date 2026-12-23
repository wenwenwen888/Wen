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
  const hasOriginalArtifact = (v.images||[]).some(m=>['public_photo','historical_doc'].includes(m.kind) &&
    m.source?.trim() && m.caption?.trim() && m.url && !m.url.startsWith('/images/ai/'))
  const missing=[],pending=[],complete=[]
  for(const [i,topic] of topics.entries()){
    if(i===6){
      ;(hasOriginalArtifact?complete:missing).push(topic)
      continue
    }
    const rows=(v.findings||[]).filter(topicMatchers[i])
    const supported=rows.some(f=>{
      const status=f.status||''
      const source=f.source||''
      const hasUrl=/^https?:\/\//.test(f.url||'')
      const hasLocalArtifactEvidence=hasOriginalArtifact && localPrimaryRe.test(status)
      return !pendingRe.test(status) && !/口述/.test(source) && verifiedRe.test(status) &&
        (hasUrl || hasLocalArtifactEvidence) && (f.detail||'').trim().length>0
    })
    const lead=rows.some(f=>(f.detail||'').trim() && (/口述/.test(f.source||'') ||
      pendingRe.test(f.status||'') || (!f.url && verifiedRe.test(f.status||''))))
    if(supported)complete.push(topic)
    else if(lead)pending.push(topic)
    else missing.push(topic)
  }
  return {score: Math.round(100*complete.length/topics.length),missing,pending,complete}
}

// 仅按已录祠名与人物同名提供检索提示，不据此构造祖先关系。
export function hallMatches(v,people){
  const hall=v.ancestralHall?.shrineName||v.ancestralHall?.hallName||''
  return people.filter(p=>p.name.length>=3 && hall.includes(p.name.replace(/公$/,'')+'温公祠'))
}
export function relatedRecords(v,all,people){
  const ids = new Set(hallMatches(v,people).map(p=>p.id))
  return all.filter(other=>other.id!==v.id && (
    people.some(p=>p.villageId===other.id && ids.has(p.id)) ||
    hallMatches(other,people).some(p=>p.villageId===v.id)))
}
