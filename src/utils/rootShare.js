import {readingPanel} from './readingPanels.js'

// Build from an explicit allowlist. Never forward the location query, hash,
// history state, report contents, saved progress or user-written notes.
/** @param {string} base @param {string[]} ids @param {string} panel */
export function publicRootLink(base,ids,panel) {
  if (!Array.isArray(ids) || !ids.length || ids.length>3 ||
      new Set(ids).size!==ids.length ||
      !ids.every(id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,160}$/.test(id))) return null
  let url
  try {
    const source = new URL(base)
    if (!['http:','https:'].includes(source.protocol)) return null
    url = new URL('/roots',source.origin)
  } catch { return null }
  const report = panel==='report'
  const [key,label] = readingPanel(panel) || ['records','村档对读']
  url.searchParams.set('tab',report?'report':'read')
  if (!report && key!=='records') url.searchParams.set('view',key)
  url.searchParams.set('ids',ids.join(','))
  return {
    url:url.href,
    title:'中华温氏村落志 · '+(report?'公开村档报告':label),
    preview:!['wenxing.wiki','www.wenxing.wiki'].includes(url.hostname),
  }
}
