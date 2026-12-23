// Use only explicit records. A place link is not a parent-child relationship.
/** @param {import('../kinship').Family} family @param {string[]} ids */
export function rootKinship(family, ids) {
  const selected = new Set(ids)
  const people = family.people.filter(p=>selected.has(p.villageId) ||
    (p.relatedVillageId && selected.has(p.relatedVillageId)))
  const byId = new Map(people.map(p=>[p.id,p]))
  const links = []
  for (const r of family.relations) {
    const a=byId.get(r.from), b=byId.get(r.to)
    if (!a || !b) continue
    const relation = {fatherSon:'父子',brothers:'兄弟',greatGrandson:'曾祖与曾孙'}[r.kind]
    links.push([a.name+' / '+b.name,relation,r.status,r.source].join(' · '))
  }
  return {people,links}
}
