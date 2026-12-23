import { crossRoutes, routeTitle } from './crossRoutes.js'
import { commonOrigins } from './commonOrigins.js'

/** @typedef {import('../types/wen').Village} Village */
/** @typedef {ReturnType<typeof crossRoutes>[number]['paths'][number]} Path */
/** @typedef {Path[number]} Leg */

export const storyCaution = '按村档明载的方向逐段阅读，每对起止村只取一条最短路径。前后段可能来自不同年代、不同房支，不能据此认定同一家族连续迁居。'
export const storyEmpty = '暂未找到有明确村档引用的相连路径。可先在时间轴核对未关联地名，或只选一村查找上下游。'

/** Keep branches independent even if they share a long prefix.
 * @param {Village[]} villages @param {Village[]} selected */
export function migrationStories(villages,selected) {
  const groups = [...crossRoutes(villages,selected), ...commonOrigins(villages,selected)]
  /** @type {Map<string,Path>} */
  const unique = new Map()
  for (const {paths} of groups) for (const path of paths) {
    const key = JSON.stringify([path[0].from.id,...path.map(l=>l.to.id)])
    if (!unique.has(key)) unique.set(key,path)
  }
  return [...unique].map(([key,path])=>({key,path,title:routeTitle(path)}))
}

/** @param {Leg} leg */
export function chapter(leg) {
  const dates = new Set()
  const lines = leg.records.map(({owner,ref})=>{
    const from = owner.id===leg.from.id
    const period = ref.dynastyOrPeriod?.trim()
    if (period) dates.add(period)
    const place = ref.place || (from ? leg.to.name : leg.from.name)
    return owner.name+'的'+(from?'迁出':'迁入')+'记录将'+(from?'去向':'来处')+'写作「'+place+'」。'+
      (period?'年代记为「'+period+'」。':'这条记录没有注明年代。')+
      (ref.ancestor?'人物栏记有「'+ref.ancestor+'」。':'')
  })
  const wording = leg.records.map(({ref})=>[ref.dynastyOrPeriod,ref.ancestor,ref.place,ref.detail].join(' ')).join(' ')
  const caution = dates.size>1 || /异说|或|一说|又载|另载|记.{1,30}间.{0,15}记/.test(wording)
    ? '年代或说法需对读，暂不择定。'
    : !dates.size || /口述|相传|待核|未证|待考|不详|推测|存疑|不明/.test(wording)
      ? '有未明或待核之处，请核对原件。' : ''
  return {title:leg.from.name+' → '+leg.to.name,lines,caution}
}

// Separate each hand-off between sources from any claim about descent.
/** @param {Path} path @param {number} step */
export function chapterLead(path,step) {
  const {from,to} = path[step]
  if (!step) return '从'+from.name+'读起。沿村档中的迁徙线索，第一站是'+to.name+'。'
  return '上一段的落脚地'+from.name+'，在这一段成了出发地。去往'+to.name+'的是哪一房，仍需对照两段的名讳和谱页。'
}

/** @param {Village[]} villages @param {Village[]} selected @returns {string[]} */
export function storyNotes(villages,selected) {
  if (!selected.length) return []
  const stories = migrationStories(villages,selected)
  if (!stories.length) return [storyEmpty]
  const notes = [storyCaution]
  // The complete route list is in the interactive reader. Avoid repeating
  // identical legs in a long report with many upstream branches.
  const seen = new Set()
  for (const {title,path} of stories.slice(0,3)) {
    notes.push('线路 · '+title)
    for (const [step,leg] of path.entries()) {
      const id = JSON.stringify([leg.from.id,leg.to.id])
      if (seen.has(id)) continue
      seen.add(id)
      const c = chapter(leg)
      notes.push(chapterLead(path,step)+' '+c.lines.join(' ')+c.caution)
      for (const {owner,ref} of leg.records) {
        if (ref.findingItem) notes.push('查证 · '+owner.name+'《'+ref.findingItem+'》')
      }
    }
  }
  if (stories.length>3) notes.push('另有 '+(stories.length-3)+' 条线路，可在迁徙故事中切换阅读。')
  return notes
}
