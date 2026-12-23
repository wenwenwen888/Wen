import {readingPanel} from './readingPanels.js'
/** @typedef {import('./rootWorkspace.js').Progress} Progress */
const format = 'wen-root-workspace'
export const maxBackupBytes = 8 * 1024 * 1024
const fields = ['region','keyword','poem','founder','origin','destination','notes']
const exact = (o, keys) => !!o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).length===keys.length && keys.every(k=>Object.hasOwn(o,k))

// Validate the complete payload before preview or download. Imported objects
// must not carry arbitrary keys into persisted state, the router or reports.
function validItem(item) {
  if (!exact(item,['id','title','saved','snapshot','questions'])) return false
  const s = item.snapshot
  return typeof item.id==='string' && /^[a-zA-Z0-9_-]{1,160}$/.test(item.id) &&
    typeof item.title==='string' && item.title.trim() && item.title.length<=512 &&
    Number.isSafeInteger(item.saved) && item.saved>=0 && Number.isFinite(new Date(item.saved).getTime()) &&
    exact(s,['clues','selectedIds','tab','panel']) &&
    ['smart','poem','migration','read','report'].includes(s.tab) &&
    !!readingPanel(s.panel) &&
    exact(s.clues,fields) && fields.every(k=>typeof s.clues[k]==='string' && s.clues[k].length<=8192) &&
    Array.isArray(s.selectedIds) && s.selectedIds.length<=3 && new Set(s.selectedIds).size===s.selectedIds.length &&
    s.selectedIds.every(id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,160}$/.test(id)) &&
    Array.isArray(item.questions) && item.questions.length<=1000 &&
    item.questions.every(q=>exact(q,['text','done']) && typeof q.done==='boolean' &&
      typeof q.text==='string' && q.text.trim() && q.text.length<=300)
}

/** @param {string} raw @returns {Progress[]} */
export function parseBackup(raw) {
  if (new TextEncoder().encode(raw).length>maxBackupBytes) throw Error('文件超过 8 MB。')
  let data
  try { data = JSON.parse(raw.replace(/^\uFEFF/,'')) }
  catch { throw Error('无法解析 JSON，请使用寻根工作台导出的文件。') }
  if (!exact(data,['format','version','items']) || data.format!==format || data.version!==1)
    throw Error('文件类型或版本不受支持，请选择寻根工作台的第 1 版备份。')
  if (!Array.isArray(data.items) || !data.items.length || data.items.length>3000 ||
      !data.items.every(validItem) || new Set(data.items.map(p=>p.id)).size!==data.items.length)
    throw Error('进度数据为空、字段异常、编号重复或超过容量限制。')
  return data.items
}

/** @param {Progress[]} items */
export function exportBackup(items) {
  const raw = JSON.stringify({format,version:1,items})
  parseBackup(raw)
  return raw
}

// Preserve distinct saved versions. Ignore object property order and physical
// IDs so a re-import of a previously copied conflict can also be skipped.
function fingerprint({title,saved,snapshot:s,questions}) {
  return JSON.stringify([title,saved,s.tab,s.panel,s.selectedIds,fields.map(k=>s.clues[k]),
    questions.map(q=>[q.text,q.done])])
}

/** @param {Progress[]} current @param {Progress[]} incoming */
export function planBackup(current,incoming) {
  const seen = new Set(current.map(fingerprint))
  const taken = new Set(current.map(p=>p.id))
  const reserved = new Set(incoming.map(p=>p.id))
  /** @type {Progress[]} */
  const additions = []
  let conflicts=0, next=0
  for (const entry of incoming) {
    const key = fingerprint(entry)
    if (seen.has(key)) continue
    seen.add(key)
    let id = entry.id
    if (taken.has(id)) {
      do { id='copy-'+entry.saved+'-'+(++next) } while (taken.has(id) || reserved.has(id))
      conflicts++
    }
    taken.add(id)
    additions.push({...entry,id})
  }
  const merged = [...additions,...current]
  // Keep a merged workspace exportable.
  if (additions.length) exportBackup(merged)
  return {additions,merged,conflicts,skipped:incoming.length-additions.length}
}
