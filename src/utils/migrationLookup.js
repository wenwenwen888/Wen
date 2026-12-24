import { normalizeText } from '../search.js'
import { findingEvidence } from '../coverage.js'

/** @typedef {import('../types/wen').Village} Village */
/** @typedef {import('../types/wen').MigrationNodeRef & {derived?:boolean}} Ref */

const norm = (text='') => normalizeText(text).toLowerCase()
const person = (name='') => norm(name.split(/[（(]/)[0]).replace(/待考|待查|不详|未知|待核/g,'')

/** Build one row per recorded direction, never a Cartesian product of inbound and outbound places.
 * @param {Village[]} villages
 */
export function migrationIndex(villages) {
  const records = new Map(villages.map(v=>[v.id,v]))
  /** @param {Village | undefined} v */
  const names = v => v ? [v.name, ...v.regionPath, v.regionPath.join(''), ...(v.aliases || [])].map(norm) : []
  return villages.flatMap(v=>{
    const ownerNames = names(v)
    const founder = person(v.lineage.founder)
    /** @param {Ref} m @param {'from'|'to'} direction @param {number} index */
    function route(m,direction,index) {
      const peer = m.villageId ? records.get(m.villageId) : undefined
      const places = [norm(m.place),...names(peer)]
      // An area record may cover unrelated destinations. Keep only their shared administrative prefix.
      const owner = m.ownerPlace ? [...v.regionPath.slice(0,3),m.ownerPlace].map(norm) : ownerNames
      return {id:v.id+'/'+direction+'/'+index, v, peer, founder, ancestor:person(m.ancestor),
        ref:m, direction, index, origin:direction==='from'?places:owner,
        destination:direction==='from'?owner:places}
    }
    return [
      ...v.migrations.from.map((m,i)=>route(m,'from',i)),
      ...v.migrations.to.map((m,i)=>route(m,'to',i))
    ].filter(row=>!row.ref.derived)
  })
}

/** @param {ReturnType<typeof migrationIndex>} rows
 * @param {{founder:string;origin:string;destination:string}} query */
export function migrationMatches(rows,query) {
  const ancestor = person(query.founder)
  const origin = norm(query.origin), destination = norm(query.destination)
  if ((!ancestor && !origin && !destination) || (query.founder.trim() && !ancestor)) return []
  return rows.filter(row=>
    (!ancestor || (row.ancestor || row.founder).includes(ancestor)) &&
    (!origin || row.origin.some(x=>x.includes(origin))) &&
    (!destination || row.destination.some(x=>x.includes(destination)))
  ).sort((a,b)=>Number(!!b.ref.findingItem)-Number(!!a.ref.findingItem) ||
    Number(!!b.peer)-Number(!!a.peer))
}

/** Only use the finding explicitly attached to this route, not the overall village rating.
 * @param {Village} full @param {ReturnType<typeof migrationIndex>[number]} row */
export function migrationCitation(full,row) {
  if (full.id !== row.v.id) return null
  const ref = full.migrations[row.direction][row.index]
  if (!ref || ref.place!==row.ref.place || ref.ownerPlace!==row.ref.ownerPlace || ref.villageId!==row.ref.villageId ||
      ref.findingItem!==row.ref.findingItem) return null
  const matches = ref.findingItem ? full.findings?.filter(f=>f.item===ref.findingItem) : []
  const finding = matches?.length===1 ? matches[0] : undefined
  const limited = /待核|待考|推测|传说|相传|疑似|待查|或为|未证实/.test([ref.place,ref.detail,ref.ancestor].join(''))
  const supported = !!finding && !limited && findingEvidence(full,finding).complete.includes('迁徙')
  return {ref,finding,supported}
}
