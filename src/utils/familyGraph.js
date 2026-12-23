/** @typedef {import('../kinship').Family} Family */
/** @typedef {Family['relations'][number]} Relation */

/** 目录核对不能代替关系原文。未辨明的标记也使用虚线。
 * @param {string} status */
export function firmRelation(status) {
  return ['已核原文','已核文献','宗亲文献实录','宗亲实拍与文献已核','族谱原页书影已核'].includes(status)
}

/** 以村档关联人物为起点，仅补入档载上代。兄弟另列，避免假设共父。
 * @param {Family} family @param {string[]} ids */
export function familyGraph(family, ids) {
  const selected = new Set(ids)
  const people = new Map(family.people.map(p=>[p.id,p]))
  const anchors = family.people.filter(p=>selected.has(p.villageId)||selected.has(p.relatedVillageId))
  const included = new Set(anchors.map(p=>p.id))
  const lineage = family.relations.filter(r=>
    (r.kind==='fatherSon'||r.kind==='greatGrandson') && people.has(r.from) && people.has(r.to))
  // Set iteration visits parents added during the traversal, once per ID.
  for (const id of included) {
    for (const r of lineage) if (r.to===id) included.add(r.from)
  }
  /** @type {Map<string, Relation[]>} */
  const children = new Map()
  const descendants = new Set()
  for (const edge of lineage) {
    if (!included.has(edge.to)) continue
    if (!children.has(edge.from)) children.set(edge.from,[])
    children.get(edge.from).push(edge)
    descendants.add(edge.to)
  }
  const roots = [...included].filter(id=>!descendants.has(id))
  const brothers = family.relations.filter(r=>r.kind==='brothers' && included.has(r.from) && included.has(r.to))
  return {people, anchors, roots, children, brothers, count:included.size}
}
