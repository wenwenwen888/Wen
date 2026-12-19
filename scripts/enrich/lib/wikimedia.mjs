import { cleanVillageQueryName, isLikelyFalsePositive } from './data.mjs'
import { sleep } from './mca.mjs'

const WIKI_HEADERS = {
  'User-Agent': 'WenVillageChronicle/1.0 (https://github.com/wenwenwen888/Wen; local research script)',
  'Accept': 'application/json',
}

function stripHtml(s) {
  return String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}

function normCounty(s) {
  return String(s || '').replace(/(省|市|区|县|自治县|自治州|自治区)$/g, '').trim()
}

async function mediaWikiSearch(host, query, { limit = 5, namespace = 0 } = {}) {
  const url = `https://${host}/w/api.php?action=query&list=search&srnamespace=${namespace}&srsearch=${encodeURIComponent(query)}&srlimit=${limit}&format=json`
  try {
    const res = await fetch(url, { headers: WIKI_HEADERS, signal: AbortSignal.timeout(10000) })
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}`, hits: [] }
    const data = await res.json()
    if (data.error) return { ok: false, error: data.error.code || data.error.info, hits: [] }
    return { ok: true, hits: data.query?.search || [] }
  } catch (err) {
    return { ok: false, error: err.message, hits: [] }
  }
}

/**
 * 免费查询中文维基文库（数字化县志/府志/通志）与中文维基百科
 */
export async function queryWikimediaForVillage(entry, { delayMs = 700 } = {}) {
  const vName = cleanVillageQueryName(entry.village)
  const county = normCounty(entry.district)
  const out = { wikisource: [], wikipedia: [] }
  if (!county || county.length < 2) return out

  // 1. 维基文库检索：同时包含县名与村名（或宗祠/温氏）
  const wsQuery = vName.length >= 2 ? `"${county}" "${vName}" 温` : `"${county}" "温氏"`
  const wsRes = await mediaWikiSearch('zh.wikisource.org', wsQuery, { limit: 4 })
  await sleep(delayMs)

  if (wsRes.ok) {
    for (const h of wsRes.hits) {
      const snippet = stripHtml(h.snippet)
      const title = h.title || ''
      const combined = `${title} ${snippet}`
      if (isLikelyFalsePositive(combined, vName)) continue
      // 要求标题或摘要同时命中县名或村名，且出现“温”姓语境
      const hasPlace = combined.includes(county) || combined.includes(vName)
      const hasWen = /(温氏|温姓|温公|温家|温村|温庄|温屋|温坊|溫氏|溫姓|溫公)/.test(combined) || combined.includes(vName)
      if (!hasPlace || !hasWen) continue
      out.wikisource.push({
        title,
        snippet,
        url: `https://zh.wikisource.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
      })
    }
  }

  // 2. 中文维基百科检索：精准查该村名条目或地方宗祠条目
  if (vName.length >= 2) {
    const wpQuery = `"${vName}" "${county}"`
    const wpRes = await mediaWikiSearch('zh.wikipedia.org', wpQuery, { limit: 3 })
    await sleep(delayMs)
    if (wpRes.ok) {
      for (const h of wpRes.hits) {
        const snippet = stripHtml(h.snippet)
        const title = h.title || ''
        const combined = `${title} ${snippet}`
        if (isLikelyFalsePositive(combined, vName)) continue
        if (!combined.includes(county) || (!title.includes(vName) && !snippet.includes(vName))) continue
        // 避免只匹配到无村史的纯行政区划列表页
        if (/行政区划|乡级行政区|列表/.test(title) && !/(宗祠|始祖|迁|温氏|温姓)/.test(snippet)) continue
        out.wikipedia.push({
          title,
          snippet,
          url: `https://zh.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
        })
      }
    }
  }

  return out
}
