import { normalizeText } from '../search.js'

// A name may narrow the set of people already linked to a village. It must
// never create a new relationship, including between identical full names.
function nameKey(raw) {
  const name = normalizeText((raw || '').split(/[（(]/)[0]).replace(/支系$|支脉$/, '')
  if (/待|未知|不详|后裔|先祖|始祖|先民|祖先|不明|失考|温氏|温姓|开基|迁入|未详|某|疑|无名|族人|诸公|一世|房支|派下/.test(name)) return ''
  if (!/^温\p{Script=Han}{1,3}公?$/u.test(name) && !/^\p{Script=Han}{2,3}公$/u.test(name)) return ''
  return name.replace(/^温/, '').replace(/公$/, '')
}

function villageNames(v) {
  const entries = new Map()
  const add = (value, source) => {
    const key = nameKey(value)
    if (key && !entries.has(key)) entries.set(key,{value,source})
  }
  add(v.lineage?.founder,'开基祖栏')
  for (const m of v.migrations?.from || []) if (!m.derived) add(m.ancestor,'迁入人物')
  return entries
}

function anchors(v, people) {
  const names = villageNames(v)
  const linked = people.filter(p=>p.villageId===v.id || p.relatedVillageId===v.id)
  const matches = []
  for (const key of names.keys()) {
    const list = linked.filter(p=>[p.name,...p.aliases||[]].some(n=>nameKey(n)===key))
    if (list.length===1 && !matches.includes(list[0])) matches.push(list[0])
  }
  return {v,names,linked,matches}
}

// Trace only explicit upward edges. A great-grandson entry stays one quoted
// statement, with no invented names for the two intervening generations.
function trace(person, parents) {
  const paths = new Map([[person.id,[]]])
  for (const [id,path] of paths) {
    for (const edge of parents.get(id)||[]) {
      if (!paths.has(edge.from)) paths.set(edge.from,[...path,edge])
    }
  }
  return paths
}

/** @param {import('../types/wen').Village[]} selected @param {import('../kinship').Family} family */
export function ancestorClues(selected, family) {
  const byId = new Map(family.people.map(p=>[p.id,p]))
  const parents = new Map()
  for (const r of family.relations) {
    if (!['fatherSon','greatGrandson'].includes(r.kind) || !byId.has(r.from) || !byId.has(r.to)) continue
    if (!parents.has(r.to)) parents.set(r.to,[])
    parents.get(r.to).push(r)
  }
  const rows = selected.map(v=>anchors(v,family.people))
  return rows.flatMap((a,i)=>rows.slice(i+1).map(b=>{
    const common = []
    const shared = a.linked.filter(p=>b.linked.includes(p))
    const names = []
    for (const [key,left] of a.names) {
      const right = b.names.get(key)
      if (right) names.push({left,right})
    }
    for (const left of a.matches) for (const right of b.matches) {
      if (left.id===right.id) continue
      const lp=trace(left,parents), rp=trace(right,parents)
      for (const [id,l] of lp) {
        const r=rp.get(id)
        if (!r) continue
        // Skip higher ancestors already reached via the same lower person.
        if (l.some(x=>r.some(y=>x.to===y.to))) continue
        const steps = [...l,...r].map(e=>({
          text:byId.get(e.from).name+' → '+byId.get(e.to).name+
            (e.kind==='fatherSon'?'（父子）':'（曾祖与曾孙，中间两代未展开）'),
          source:e.source,status:e.status,
        }))
        common.push({left,right,ancestor:byId.get(id),steps,direct:!l.length || !r.length})
      }
    }
    return {a:a.v,b:b.v,common,shared,names}
  }))
}

/** @param {import('../types/wen').Village[]} selected @param {import('../kinship').Family} family */
export function ancestorNotes(selected,family) {
  return ancestorClues(selected,family).flatMap(({a,b,common,shared,names})=>{
    const lines = [
      ...common.map(c=>[c.direct?'上下代线索':'共同上溯线索',c.left.name+' 与 '+c.right.name,
        ...c.steps.map(s=>s.text+' · '+s.status+' · '+s.source)].join(' / ')),
      ...shared.map(p=>'两档关联同一人物条目 · '+p.name+' · '+p.status+' · '+p.source),
      ...names.map(n=>'仅比对名讳，身份待核 · '+n.left.value+' / '+n.right.value),
    ]
    return [a.name+' × '+b.name+' · 人物及名讳线索不能证明两村同宗。',
      ...(lines.length ? lines : ['暂未检出可对读的祖先线索。'])]
  })
}
