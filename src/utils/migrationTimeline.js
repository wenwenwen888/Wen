import { commonOrigins, originLegs } from './commonOrigins.js'
import { crossRoutes } from './crossRoutes.js'
import { periodTags } from './routeGraph.js'

/** @typedef {import('../types/wen').Village} Village */
/** @typedef {{owner:Village,ref:import('../types/wen').MigrationNodeRef}} RecordRef */
/** @typedef {{key:string,title:string,records:RecordRef[],path:boolean,linked:boolean}} Segment */

const eras = ['唐','五代','宋','金','元','明','清','民国','现代']
const unresolved = '年代未定'
const uncertain = '年代待核或有异说'
const dated = '按公元年份'
const multiple = '跨期记载'
const sections = [dated,...eras,multiple,uncertain,unresolved]

/** Classify the wording, never convert regnal dates or infer dates from the route.
 * @param {string[]} values */
function chronology(values) {
  const raw = [...new Set(values.map(v=>v.trim()))]
  const result = (group,year=0)=>({group,year,order:sections.indexOf(group)})
  // Even two compatible but differently phrased sources merit reading together.
  if (raw.length>1) return result(uncertain)
  const date = raw[0]
  if (!date || /^(?:具体)?年代待[考核]$|^不详$|^未知$/.test(date)) return result(unresolved)
  if (/编修|重修|修谱|修譜|出版|编纂|刊印|刊行|续谱|谱成|已居|世居/.test(date)) return result(unresolved)
  const tags = periodTags(date)
  if (tags.includes('异说或待核') || /一说|又载|两说|相传|推测|记.+记|据传/.test(date)) return result(uncertain)
  const year = date.match(/^(?:公元)?([1-2]\d{3}|[1-9]\d{2})\s*年(?:底|初|间|\d{1,2}月(?:\d{1,2}日)?)?$/u)
  if (year) return result(dated,Number(year[1]))
  const periods = eras.filter(t=>tags.includes(t) || (['唐','五代','金'].includes(t) && date.startsWith(t)))
  if (periods.length>1) return result(multiple)
  if (/以前|之前|以后|之后|以来|至今|代前|代后|至近代/.test(date)) return result(uncertain)
  return result(periods[0] || unresolved)
}

export const timelineCaution = '含共同上游及村间路径，公元年份与朝代分列，朝代内不排先后。相同路段的材料可能同源，未关联地名不自动并入村档。反向整理记录不重复列入。'

/** @param {Village[]} villages @param {Village[]} selected */
export function migrationTimeline(villages,selected) {
  /** @type {Map<string,Segment>} */
  const segments = new Map()
  const known = new Map([...villages,...selected].map(v=>[v.id,v]))
  const seen = new Set()
  const groups = [...crossRoutes(villages,selected),...commonOrigins(villages,selected)]
  for (const leg of originLegs(groups.flatMap(group=>group.paths))) {
    const key = JSON.stringify([leg.from.id,leg.to.id])
    segments.set(key,{key,title:leg.from.name+' → '+leg.to.name,records:leg.records,path:true,linked:true})
    for (const {ref} of leg.records) seen.add(ref)
  }
  for (const owner of selected) {
    for (const side of ['from','to']) {
      for (const [index,ref] of (owner.migrations?.[side] || []).entries()) {
        if (ref.derived || seen.has(ref)) continue
        const peer = ref.villageId && known.get(ref.villageId)
        const names = [owner.name,peer?.name || ref.place || '地名待核']
        if (side==='from') names.reverse()
        const key=JSON.stringify([owner.id,side,index])
        segments.set(key,{key,title:names.join(' → '),records:[{owner,ref}],path:false,linked:!!peer})
      }
    }
  }
  return [...segments.values()].map(row=>{
    const dates = row.records.map(r=>r.ref.dynastyOrPeriod || '')
    const time = chronology(dates)
    return {...row,...time,pending:time.group===uncertain || time.group===unresolved}
  }).sort((a,b)=>a.order-b.order || a.year-b.year)
}

/** @param {Village[]} villages @param {Village[]} selected @returns {string[]} */
export function timelineNotes(villages,selected) {
  const rows = migrationTimeline(villages,selected)
  if (!rows.length) return []
  return [timelineCaution,...rows.map(row=>row.group+' · '+row.title+(row.linked?'':'（未关联地名）')+' · '+
    row.records.map(({owner,ref})=>owner.name+'载「'+(ref.dynastyOrPeriod || '年代未载')+'」'+(ref.ancestor?' '+ref.ancestor:'')).join(' / '))]
}
