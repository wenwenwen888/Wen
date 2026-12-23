/** @param {URLSearchParams} current @param {Record<string,string>} fields */
export function directoryParams(current, fields, keepPage = false) {
  const next = new URLSearchParams(current)
  if (!keepPage) next.delete('limit')
  for (const [key,value] of Object.entries(fields)) {
    if (value) next.set(key,value)
    else next.delete(key)
  }
  return next
}

/** @template {{id:string}} T @param {T[]} items @param {Map<string,string>} labels */
export function groupMatches(items, labels, showFuzzy=false) {
  const direct = [], fuzzy = []
  for (const item of items) {
    if (labels.get(item.id)==='近似') fuzzy.push(item)
    else direct.push(item)
  }
  return {direct, fuzzy, filteredVillages:showFuzzy || !direct.length ? [...direct,...fuzzy] : direct}
}

/** @param {string[]} ids @param {string} id */
export function compareSelection(ids,id) {
  return ids.includes(id) ? ids.filter(x=>x!==id) : [...ids,id].slice(0,3)
}
