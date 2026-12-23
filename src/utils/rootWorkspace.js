import {readingPanel} from './readingPanels.js'
/** @typedef {{clues: Record<'region'|'keyword'|'poem'|'founder'|'origin'|'destination'|'notes',string>,selectedIds:string[],tab:'smart'|'poem'|'migration'|'read'|'report',panel:typeof import('./readingPanels.js').readingPanels[number][0]}} RootSnapshot */
/** @typedef {{id:string,title:string,saved:number,snapshot:RootSnapshot,questions:Array<{text:string,done:boolean}>}} Progress */

export const workspaceKey = 'wen-root-workspace-v1'
const fields = ['region','keyword','poem','founder','origin','destination','notes']
const nonempty = value => typeof value==='string' && !!value.trim()
function valid(entry) {
  const s = entry?.snapshot
  return nonempty(entry?.id) && nonempty(entry.title) && Number.isFinite(new Date(entry.saved).getTime()) &&
    Number.isSafeInteger(entry.saved) && ['smart','poem','migration','read','report'].includes(s?.tab) &&
    !!readingPanel(s.panel) && fields.every(k=>typeof s.clues?.[k]==='string') &&
    Array.isArray(s.selectedIds) && s.selectedIds.length<=3 && s.selectedIds.every(nonempty) &&
    new Set(s.selectedIds).size===s.selectedIds.length &&
    Array.isArray(entry.questions) && entry.questions.every(q=>nonempty(q?.text) && typeof q.done==='boolean')
}

/** @param {string|null} raw @returns {Progress[]} */
function parse(raw) {
  if (raw===null) return []
  const data = JSON.parse(raw)
  if (!Array.isArray(data) || !data.every(valid) || new Set(data.map(p=>p.id)).size!==data.length)
    throw Error('无法识别寻根进度')
  return data
}

/** @param {Storage} [storage] */
export function readWorkspace(storage) {
  try {
    const raw = (storage ?? localStorage).getItem(workspaceKey)
    try { return {raw,items:parse(raw),error:''} }
    catch { return {raw,items:[],error:'damaged'} }
  } catch { return {raw:null,items:[],error:'unavailable'} }
}

// Never replace a damaged or changed snapshot during a normal edit.
/** @param {ReturnType<typeof readWorkspace>} before @param {Progress[]} items @param {Storage} [storage] */
export function writeWorkspace(before,items,storage) {
  if (before.error) throw Error('请先检查本机进度。')
  const db = storage ?? localStorage
  if (db.getItem(workspaceKey)!==before.raw) throw Error('进度已在其他页面更改，请重新读取。')
  const raw = items.length ? JSON.stringify(items) : null
  const checked = parse(raw)
  if (raw===null) db.removeItem(workspaceKey)
  else db.setItem(workspaceKey,raw)
  return {raw,items:checked,error:''}
}

/** @param {RootSnapshot} snapshot @param {Map<string,unknown>} byId */
export function restoreSnapshot(snapshot,byId) {
  return {...snapshot,selectedIds:snapshot.selectedIds.filter(id=>byId.has(id))}
}
