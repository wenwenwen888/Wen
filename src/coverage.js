// 仅衡量材料覆盖，未核线索、二手转引、目录、口述和 AI 示意图不作为直接证据。
export const topics = ['村名区划','温姓居住','宗祠','迁徙','世系','字辈','实拍或原件']

const topicMatchers = [
  // 0: 村名区划
  f => /村名|区划|地名|建制|行政村|自然村|村组|建档|代码|编码|隶属|归属|撤并|登记地|坐标|聚落|GeoNames|OSM/i.test(f.item || ''),
  // 1: 温姓居住
  f => /温姓|温氏聚居|温氏村情|主姓温|原居民|村民核实|村内温|节孝实证/.test(f.item || '') ||
       (/登记地.*补贴公示/.test(f.item || '') && /温/.test(f.detail || '')),
  // 2: 宗祠
  f => /祠名|宗祠|家庙|公祠|祖祠|祠堂|祖屋|宗堂/.test(f.item || ''),
  // 3: 迁徙
  f => /迁徙|迁入|分迁|播迁|迁居|迁出|分衍/.test(f.item || '') ||
       (/来历/.test(f.item || '') && /迁|徙|移居|开基/.test(f.detail || '')),
  // 4: 世系
  f => /世系|世次|谱系|始祖|开基祖|房支|支派|世祖/.test(f.item || ''),
  // 5: 字辈
  f => /字辈|派行|班辈|辈分|排行/.test(f.item || ''),
]

const pendingRe = /待核|待考|待查|待辨|待实地|待补|二手|目录|线索|转引|AI\s*示意|谱目|待勘/
const verifiedRe = /已核原文|已核实|已核政务|已核官方|已核志书|已核文献|已核权威|已核保护名录|已核在册|已核双官方|已核两源|已核多源|已核交叉|已核村名表|已核现况|已核村情|已核点位|已核区划|已核官媒|已核报道|公开网页核证|公开资料核证|公开资料有据|政府公开文件|政府公开信息|公开工程文件|官方\/政务公开核证|政务公开核证|区划已核|地图与地名库核证|工程与区划互证|地名实证/

export function coverage(v) {
  if (['普查入口','文物线索'].includes(v.auditGroup))
    return {score:null,missing:[],pending:[],complete:[]}
  const missing=[],pending=[],complete=[]
  for(const [i,topic] of topics.entries()){
    if(i===6){
      const original = (v.images||[]).some(m=>['public_photo','historical_doc'].includes(m.kind) &&
        m.source?.trim() && m.caption?.trim() && m.url && !m.url.startsWith('/images/ai/'))
      ;(original?complete:missing).push(topic)
      continue
    }
    const rows=(v.findings||[]).filter(topicMatchers[i])
    const supported=rows.some(f=>{
      const status=f.status||''
      const source=f.source||''
      return !pendingRe.test(status) && !/口述/.test(source) && verifiedRe.test(status) &&
        /^https?:\/\//.test(f.url||'') && (f.detail||'').trim().length>0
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
