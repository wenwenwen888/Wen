// 仅衡量材料覆盖，未核线索和待考事项不作为直接证据。
export const topics = ['村名区划','温姓居住','宗祠','迁徙','世系','字辈','实拍或原件']
const fields = [
  ['村名与归属','村名与公共设施','地名','地名与位置','地名与归属','行政区划','村组','村组名称'],
  ['温姓居住','温姓与迁徙'], ['祠名','宗祠'], ['温姓与迁徙','迁入','迁徙','分迁'],
  ['世系','井塘世次'], ['字辈','派行']
]
export function coverage(v) {
  if (['普查入口','文物线索'].includes(v.auditGroup))
    return {score:null,missing:[],pending:[],complete:[]}
  const missing=[],pending=[],complete=[]
  for(const [i,topic] of topics.entries()){
    if(i===6){
      const original = v.images.some(m=>['public_photo','historical_doc'].includes(m.kind) &&
        m.source?.trim() && m.caption?.trim() && m.url && !m.url.startsWith('/images/ai/'))
      ;(original?complete:missing).push(topic)
      continue
    }
    const rows=(v.findings||[]).filter(f=>fields[i].includes(f.item))
    const supported=rows.some(f=>f.status==='已核原文' && /^https?:\/\//.test(f.url) && f.detail.trim())
    const lead=rows.some(f=>f.detail.trim() && (/口述/.test(f.source) ||
      (f.url && /二手|目录|待辨|待考证/.test(f.status))))
    if(supported)complete.push(topic)
    else if(lead)pending.push(topic)
    else missing.push(topic)
  }
  return {score: Math.round(100*complete.length/topics.length),missing,pending,complete}
}

// 仅按已录祠名与人物同名提供检索提示，不据此构造祖先关系。
export function hallMatches(v,people){
  const hall=v.ancestralHall.shrineName||''
  return people.filter(p=>p.name.length>=3 && hall.includes(p.name.replace(/公$/,'')+'温公祠'))
}
export function relatedRecords(v,all,people){
  const ids = new Set(hallMatches(v,people).map(p=>p.id))
  return all.filter(other=>other.id!==v.id && (
    people.some(p=>p.villageId===other.id && ids.has(p.id)) ||
    hallMatches(other,people).some(p=>p.villageId===v.id)))
}
