import {firmRelation} from './familyGraph.js'

const width = 1080
const height = 1760
const teal = '#1d5456'
const muted = '#495d5b'
const amber = '#995009'
const escape = value => String(value).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const text = (x,y,value,size=21,color=muted,bold=false) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${bold?'bold':'normal'}">${escape(value)}</text>`

// Budget a full em even for Latin characters. Preserve supplementary Han characters.
function wrap(value,limit) {
  const chars = Array.from(value.replace(/\s+/gu,' ').trim())
  const lines = []
  for (let i=0;i<chars.length;i+=limit) lines.push(chars.slice(i,i+limit).join(''))
  return lines
}

/** @param {ReturnType<typeof import('./familyGraph.js').familyGraph>} tree
 * @param {Pick<import('../types/wen').Village,'id'|'name'>[]} selected */
export function familySheet(tree,selected) {
  const parts = []
  const name = id=>tree.people.get(id).name
  const villages = selected.map(v=>v.name).join('　·　')
  const header = wrap(villages,39)
  const top = 165+header.length*31
  const bottom = height-86
  const pages = []
  let y = top
  let page = []
  const push = ()=>{
    pages.push(page.join(''))
    page = []
    y = top
  }
  if (!tree.count || top>bottom-240) throw Error('无法排版所选村档')
  function card(level,heading,rows,edge) {
    const x = 56+Math.min(level,9)*36
    const room = width-x-92
    const solid = !edge || firmRelation(edge.status)
    const color = solid?teal:amber
    const stroke = `stroke="${color}" stroke-width="3"${solid?'':' stroke-dasharray="9 6"'}`
    const lines = [
      ...wrap(heading,Math.floor(room/29)).map(s=>[s,27,teal,true]),
      ...rows.flatMap((r,i)=>wrap(r,Math.floor(room/23)).map(s=>[s,21,edge&&i===0?color:muted,false])),
    ]
    const h = 32+lines.reduce((n,l)=>n+l[1]+10,0)
    if (h>bottom-top) throw Error('单条材料过长，无法完整排版')
    if (y+h>bottom) push()
    if (level) page.push(`<path d="M${x-18} ${y-10} v46 h18" fill="none" ${stroke}/>`)
    page.push(`<rect x="${x}" y="${y}" width="${width-x-52}" height="${h}" rx="12" fill="#fff" stroke="#d5dcd7"/>`,
      `<path d="M${x+2} ${y+9} v${h-18}" ${stroke}/>`)
    let baseline = y+9
    for (const [label,size,fill,bold] of lines) {
      baseline += size+10
      page.push(text(x+20,baseline,label,size,fill,bold))
    }
    y+=h+18
  }
  const seen = new Set()
  function branch(id,level,edge) {
    if (seen.has(id)) throw Error('世系记录有重复，请先核对')
    seen.add(id)
    const p = tree.people.get(id)
    const linked = selected.filter(v=>v.id===p.villageId||v.id===p.relatedVillageId).map(v=>v.name)
    const rows = []
    if (edge) rows.push(
      name(edge.from)+' → '+p.name+'　·　'+(edge.kind==='fatherSon'?'父子':'曾祖与曾孙（中间两代未展开）')+'　·　'+edge.status,
      '关系出处　'+edge.source)
    rows.push('人物材料　'+p.status+'　·　'+p.source)
    card(level,p.name+'　·　'+(linked.length?'关联 '+linked.join('、'):'由亲属记录上溯'),rows,edge)
    for (const child of tree.children.get(id)||[]) branch(child.to,level+1,child)
  }
  for (const id of tree.roots) branch(id,0)
  if (seen.size!==tree.count) throw Error('世系记录不完整')
  for (const r of tree.brothers) card(0,name(r.from)+' 与 '+name(r.to),[
    '兄弟记载（不据此推算父亲）　·　'+r.status,'关系出处　'+r.source],r)
  if (page.length) push()

  for (const [i,body] of pages.entries()) {
    parts.push([
      `<rect width="${width}" height="${height}" fill="#f5f3ed"/>`,
      text(52,67,'温氏世系关系树',38,teal,true),text(823,64,'中华温氏村落志',24,teal),
      ...header.map((s,j)=>text(52,111+j*31,s,24,teal)),
      text(52,top-22,'实线 · 文献或原件记载　　虚线 · 待核或仅见目录　　关联村档不等于籍贯'),
      body,
      text(52,height-36,'仅列档载关系，树首为目前可追溯的人物。各条出处须分别核对。',20),
      text(820,height-36,tree.count+' 人　·　'+(i+1)+' / '+pages.length,20,teal),
    ].join(''))
  }
  return {parts,width,height}
}

/** @param {ReturnType<typeof familySheet>} sheet @param {number} [page] */
export function sheetSvg({parts,width,height},page) {
  const subset = page===undefined ? parts : [parts[page]]
  if (!subset.length || !subset[0]) throw Error('页码无效')
  const h = height*subset.length
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width*2}" height="${h*2}" viewBox="0 0 ${width} ${h}" font-family="PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif"><title>温氏世系关系树</title>`+
    subset.map((body,i)=>`<g transform="translate(0 ${height*i})">${body}</g>`).join('')+'</svg>'
}
