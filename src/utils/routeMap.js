import { navigationLabel } from '../navigation.js'

/** @typedef {import('../types/wen').Village} Village */
/** @param {Village} v */
export function mapStation(v) {
  const c = v.coordinates
  if (!c || c.navigation==='invalid' || !Number.isFinite(c.lng) || !Number.isFinite(c.lat) ||
    !(c.lng>73 && c.lng<136 && c.lat>3 && c.lat<54)) return null
  return {lng:c.lng,lat:c.lat,label:navigationLabel(c)}
}

/** Keep missing stops in their original slots. Never connect across a gap.
 * @param {Village[]} stops */
export function mapLayout(stops) {
  const coordinates=stops.map(mapStation)
  const valid=coordinates.filter(/** @returns {c is NonNullable<typeof c>} */ c=>!!c)
  if (!valid.length) return null
  const xs=valid.map(c=>c.lng),ys=valid.map(c=>c.lat)
  const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys)
  const midX=(west+east)/2,midY=(south+north)/2
  const ratio=Math.cos(midY*Math.PI/180)
  const sy=Math.min(408/Math.max((east-west)*ratio,.06),226/Math.max(north-south,.04))
  const sx=sy*ratio
  const project=(lng,lat)=>({x:240+(lng-midX)*sx,y:145-(lat-midY)*sy})
  const points=coordinates.map(c=>c && {...c,...project(c.lng,c.lat)})
  // Keep close coordinates untouched, combine their numbered labels only.
  /** @type {{x:number,y:number,numbers:number[]}[]} */
  const labels=[]
  points.forEach((p,i)=>{
    if (!p) return
    const near=labels.find(g=>Math.hypot(g.x-p.x,g.y-p.y)<40)
    if (near) near.numbers.push(i+1)
    else labels.push({x:p.x,y:p.y,numbers:[i+1]})
  })
  const legs=points.slice(1).map((to,i)=>{
    const from=points[i]
    return from && to && (from.lng!==to.lng || from.lat!==to.lat) ? {from,to} : null
  })
  return {points,labels,legs,project,transform:'translate(240 145) scale('+sx+' '+(-sy)+') translate('+(-midX)+' '+(-midY)+')'}
}
