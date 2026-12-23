export const terms = {
  fatherSon: ['儿子', '父亲', 1],
  brothers: ['兄弟', '兄弟', 0],
  greatGrandson: ['曾孙', '曾祖父', 3],
}

export function validateFamily(data, villageIds) {
  const ids = new Set()
  const required = (...items) => items.every(s => typeof s === 'string' && s.trim() && s.length <= 500)
  for (const p of data.people) {
    if (!required(p.id, p.name, p.source, p.status) || !/^[a-z0-9-]+$/.test(p.id) ||
        ids.has(p.id) || !villageIds.has(p.villageId) || typeof p.note !== 'string')
      throw Error('请检查人物编号、姓名、所属村落及资料来源')
    ids.add(p.id)
    if (p.relatedVillageId && !villageIds.has(p.relatedVillageId)) throw Error('关联村档不存在')
    if ([p.url,p.routeUrl].some(url=>url && !/^https:\/\//.test(url))) throw Error('人物来源须为 HTTPS 链接')
  }
  const adjacent = new Map([...ids].map(id => [id, []]))
  const pairs = new Set(), fathers = new Set()
  for (const r of data.relations) {
    const pair = [r.from,r.to].sort().join('/')
    if (!ids.has(r.from) || !ids.has(r.to) || r.from === r.to ||
        !Object.hasOwn(terms,r.kind) || !required(r.source,r.status) || pairs.has(pair))
      throw Error('亲属关系重复、缺少来源或人物引用无效')
    pairs.add(pair)
    if (r.kind === 'fatherSon') {
      if (fathers.has(r.to)) throw Error('同一人物有多个父亲记录，请先考证')
      fathers.add(r.to)
    }
    const gap = terms[r.kind][2]
    adjacent.get(r.from).push([r.to,gap])
    adjacent.get(r.to).push([r.from,-gap])
  }
  const generation = new Map()
  for (const id of ids) {
    if (generation.has(id)) continue
    generation.set(id,0)
    const queue = [id]
    while (queue.length) {
      const current = queue.pop()
      for (const [next,delta] of adjacent.get(current)) {
        const level = generation.get(current) + delta
        if (generation.has(next)) {
          if (generation.get(next) !== level) throw Error('世代关系冲突，请检查父子、兄弟和曾孙的方向')
        } else {
          generation.set(next,level)
          queue.push(next)
        }
      }
    }
  }
}

// 以选中人物为基准。只展示档案明载的直接关系，不推断中间人的身份。
export function relatives(data, id) {
  return data.relations.filter(r => r.from === id || r.to === id).map(r => {
    const forward = r.from === id
    const [down, up, distance] = terms[r.kind]
    return {
      person: data.people.find(p => p.id === (forward ? r.to : r.from)),
      role: forward ? down : up,
      gap: forward ? distance : -distance,
      source: r.source, status: r.status,
    }
  }).sort((a,b) => a.gap-b.gap)
}

// 只绘制明确标注的迁徙。没有独立村档的历史地名不进入村落统计。
export function projectArchive(raw, base) {
  const villages = structuredClone(raw), graph = structuredClone(base)
  const byId = new Map(villages.map(v=>[v.id,v]))
  const nodes = new Map()
  for (const node of graph.graphNodes) {
    if (!node.villageId) continue
    const v = byId.get(node.villageId)
    if (!v) throw Error('图谱缺少对应档案 '+node.id)
    nodes.set(v.id,node.id)
    node.name = v.town + ' · ' + v.name
    node.description = v.summary
  }
  function categoryFor(v) {
    return v.regionPath?.[0] && v.regionPath[0] !== '广东省' ? '全国迁徙记录' : '清远支脉/村落'
  }
  function ensure(v) {
    if (!nodes.has(v.id)) {
      const id = 'village-'+v.id
      graph.graphNodes.push({id,villageId:v.id,name:v.name.includes(v.town) ? v.name : v.town+' · '+v.name,
        description:v.summary,category:categoryFor(v),era:'年代待考'})
      nodes.set(v.id,id)
    }
    return nodes.get(v.id)
  }
  function citation(v,m) {
    if (!m.findingItem) return {}
    const matches = v.findings?.filter(f=>f.item===m.findingItem)
    if (matches?.length!==1) throw Error(v.name+' 迁徙依据缺失或不唯一')
    const {status,source,url,detail}=matches[0]
    return {status,reference:source,url,detail}
  }
  for (const v of villages) for (const m of v.migrations.from) {
    if (!m.graphLabel || m.villageId) continue
    const evidence=citation(v,m)
    if (!evidence.url || !m.place) throw Error(v.name+' 迁出地需要地名及来源')
    const source='origin-'+v.id+'-'+m.place
    if (graph.graphNodes.some(n=>n.id===source)) throw Error(v.name+' 迁入记录重复')
    const era=m.dynastyOrPeriod||'年代待考'
    graph.graphNodes.push({id:source,name:m.place,description:m.detail,category:categoryFor(v),era})
    graph.graphEdges.push({source,target:ensure(v),label:m.graphLabel,era,...evidence})
  }
  for (const v of villages) for (const m of v.migrations.to) {
    if (!m.graphLabel) continue
    const other = byId.get(m.villageId)
    if (!other || other===v) throw Error(v.name+' 迁出目标无效')
    const source = ensure(v), target = ensure(other)
    if (graph.graphEdges.some(e=>(e.source===source && e.target===target)||(e.source===target && e.target===source)))
      throw Error(v.name+' 迁徙连线重复或方向冲突')
    if (m.targetFindingItem && m.findingItem) throw Error(v.name+' 迁徙依据不能同时指定两端')
    const evidence = m.targetFindingItem
      ? citation(other, {findingItem:m.targetFindingItem})
      : citation(v,m)
    if (m.targetFindingItem && !evidence.url) throw Error(other.name+' 迁入地依据缺少链接')
    graph.graphEdges.push({source,target,label:m.graphLabel,era:m.dynastyOrPeriod||'年代待考',...evidence})
    m.place = other.name.includes(other.town) ? other.name : other.town+' · '+other.name
    if (!other.migrations.from.some(x=>x.villageId===v.id)) {
      other.migrations.from.push({place:v.town+' · '+v.name,villageId:v.id,
        detail:m.detail,dynastyOrPeriod:m.dynastyOrPeriod,derived:true})
    }
  }
  return {villages,graph}
}
