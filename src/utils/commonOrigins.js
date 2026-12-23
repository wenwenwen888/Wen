import {crossRoutes,routeTitle} from './crossRoutes.js'

/** @typedef {import('../types/wen').Village} Village */
/** @typedef {ReturnType<typeof crossRoutes>[number]['paths'][number]} Path */

// A shared village ID must reach two distinct destinations. If the source
// is reachable back from a destination, its upstream direction is ambiguous.
/** @param {Village[]} villages @param {Village[]} selected */
export function commonOrigins(villages,selected) {
  const targets = [...new Map(selected.map(v=>[v.id,v])).values()]
  if (targets.length<2) return []
  const all = [...villages,...targets]
  /** @type {Map<string,{origin:Village,paths:Path[],distance:number}>} */
  const groups = new Map()
  for (const v of targets) {
    const [up,down] = crossRoutes(all,[v])
    const circular = new Set(down.paths.map(path=>path[path.length-1].to.id))
    for (const path of up.paths) {
      const origin=path[0].from
      if (circular.has(origin.id)) continue
      const group=groups.get(origin.id) || {origin,paths:[],distance:0}
      group.paths.push(path)
      group.distance+=path.length
      groups.set(origin.id,group)
    }
  }
  return [...groups.values()].filter(g=>g.paths.length>=2)
    .sort((a,b)=>b.paths.length-a.paths.length || a.distance-b.distance || a.origin.id.localeCompare(b.origin.id))
}

/** @param {Path[]} paths */
export function originLegs(paths) {
  const key=leg=>JSON.stringify([leg.from.id,leg.to.id])
  return [...new Map(paths.flat().map(leg=>[key(leg),leg])).values()]
}

export const originCaution='仅按村档明确引用的迁徙方向查找，每个终点显示一条最短路径。相同上游地名不能证明同宗，也不能证明同一房支连续迁居。'
export const originEmpty='未找到能沿明确迁徙方向到达至少两个所选村的共同上游。可核对旧地名和缺少关联的迁徙记载。'

/** @param {Village[]} villages @param {Village[]} selected @returns {string[]} */
export function originNotes(villages,selected) {
  if (selected.length<2) return []
  const groups=commonOrigins(villages,selected)
  if (!groups.length) return [originEmpty]
  return [originCaution,...groups.flatMap(({origin,paths})=>[
    origin.name+' · 关联 '+paths.length+'/'+selected.length+' 个所选村',
    ...paths.map(routeTitle),
  ])]
}
