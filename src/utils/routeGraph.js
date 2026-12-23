import {crossRoutes, routeTitle} from './crossRoutes.js'

/** @typedef {import('../types/wen').Village} Village */

// Match the wording in the migration date field. A date of publication or
// genealogy revision is not a date of migration. Keep every named period.
/** @type {[string,RegExp][]} */
const periods = [
  ['宋',/宋/], ['元',/元代|元朝|元末|元初|元明|宋元|元至大/],
  ['明',/明(?:代|朝|末|初|中|清|时|年|洪武|宣德|成化|弘治|万历|正德|嘉靖)|^明$|洪武|成化|弘治|万历|宣德|嘉靖|正德/],
  ['清',/清(?:代|朝|末|初|中|时|年)|明清|^清$|顺治|康熙|雍正|乾隆|道光|光绪/],
  ['民国',/民国(?!以前|之前)/], ['现代',/现代|当代|至今/],
]

/** @param {string} [raw] @returns {string[]} */
export function periodTags(raw='') {
  const text = (raw || '').replace(/[（(][^（）()]*?(?:修谱|修譜|出版|编纂|刊印|刊行)[^（）()]*[）)]/gu,'')
  const tags = periods.filter(([,re])=>re.test(text)).map(([name])=>name)
  // Avoid assigning a dynasty to bare Gregorian years or a span to one year.
  if (/^约?\d{4}/.test(text) && !/修谱|出版|编纂|刊印|刊行/.test(text)) tags.push('公元纪年')
  if (!tags.length) tags.push('年代未分')
  if (/异说|另说|或|待核|待考|不详|存疑|待查|不明|未知|不清/.test(text) || !text.trim()) tags.push('异说或待核')
  return tags
}

/** @param {Village[]} villages @param {Village[]} selected */
export function diagramPaths(villages,selected) {
  return crossRoutes(villages,selected).flatMap(group=>group.paths.map(path=>({
    key:JSON.stringify([path[0].from.id,...path.map(leg=>leg.to.id)]),
    title:(selected.length===1 ? group.label+' · ' : '')+routeTitle(path),
    legs:path.map(leg=>({...leg,tags:[...new Set(leg.records.flatMap(r=>periodTags(r.ref.dynastyOrPeriod)))]})),
  })))
}

/** @param {ReturnType<typeof diagramPaths>} paths @param {string} era */
export function filterDiagram(paths,era) {
  return paths.map(path=>({...path,
    hits:path.legs.flatMap((leg,i)=>!era || leg.tags.includes(era) ? [i] : []),
  })).filter(path=>path.hits.length)
}
