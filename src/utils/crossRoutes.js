/** @typedef {import('../types/wen').Village} Village */
/** @typedef {{owner:Village,ref:import('../types/wen').MigrationNodeRef}} RecordRef */
/** @typedef {{from:Village,to:Village,records:RecordRef[]}} Leg */

/** Use IDs only. Two archives describing one direction form one leg, not two witnesses.
 * @param {Village[]} villages @param {Village[]} selected */
export function crossRoutes(villages,selected) {
  if (!selected.length) return []
  const all = new Map([...villages,...selected].map(v=>[v.id,v]))
  /** @type {Map<string,Leg>} */
  const legs = new Map()
  for (const owner of all.values()) {
    for (const side of /** @type {const} */ (['from','to'])) {
      for (const ref of owner.migrations?.[side] || []) {
        const peer = ref.villageId && all.get(ref.villageId)
        if (ref.derived || !peer || peer===owner) continue
        const [from,to] = side==='from' ? [peer,owner] : [owner,peer]
        const key = JSON.stringify([from.id,to.id])
        const leg = legs.get(key) || {from,to,records:[]}
        leg.records.push({owner,ref})
        legs.set(key,leg)
      }
    }
  }

  /** @param {Village} start @param {boolean} reverse */
  function walk(start,reverse) {
    /** @type {Map<string,Leg[]>} */
    const adj = new Map()
    for (const leg of legs.values()) {
      const key = reverse ? leg.to.id : leg.from.id
      if (!adj.has(key)) adj.set(key,[])
      adj.get(key).push(leg)
    }
    /** @type {Map<string,Leg[]>} */
    const paths = new Map([[start.id,[]]])
    for (const [id,path] of paths) {
      for (const leg of adj.get(id)||[]) {
        const next = reverse ? leg.from.id : leg.to.id
        if (!paths.has(next)) paths.set(next,reverse ? [leg,...path] : [...path,leg])
      }
    }
    paths.delete(start.id)
    return paths
  }
  if (selected.length===1) {
    const start = selected[0]
    return [
      {label:'上游迁入',paths:[...walk(start,true).values()]},
      {label:'下游迁出',paths:[...walk(start,false).values()]},
    ]
  }
  const reach = selected.map(v=>walk(v,false))
  return selected.flatMap((a,i)=>selected.slice(i+1).map((b,j)=>({
    label:a.name+' 与 '+b.name,
    paths:[reach[i].get(b.id),reach[i+j+1].get(a.id)].filter(/** @returns {p is Leg[]} */ p=>!!p),
  })))
}

/** @param {Leg[]} path */
export function routeTitle(path) {
  return [path[0].from.name,...path.map(l=>l.to.name)].join(' → ')
}

export const routeCaution = '只按村档明确关联的迁徙方向追踪，排除反向整理条目。每个方向仅列一条最短路径，分段记录可能来自不同年代、不同房支，不能据此确认连续迁居或亲缘。'

/** @param {Village[]} villages @param {Village[]} selected @returns {string[]} */
export function routeNotes(villages,selected) {
  if (!selected.length) return []
  return [routeCaution,...crossRoutes(villages,selected).flatMap(({label,paths})=>{
    if (!paths.length) return [label+' · 暂无相连路径，仍需核对未关联村档的地名。']
    const lines = paths.slice(0,6).flatMap(p=>{
      if (selected.length===1) return [label+' · '+routeTitle(p)]
      return [routeTitle(p),...p.map(({records},i)=>
        '第 '+(i+1)+' 段 · '+records.map(({owner,ref})=>
          owner.name+'载「'+(ref.dynastyOrPeriod || '年代待核')+'」').join(' / ')
      )]
    })
    if (paths.length>6) lines.push('另有 '+(paths.length-6)+' 条，详见世系对读。')
    return lines
  })]
}
