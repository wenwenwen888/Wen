import { PROVINCE_CODES, cleanVillageQueryName, stripSettlementSuffix, extractHamletTail } from './data.mjs'

const MCA_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Referer': 'https://dmfw.mca.gov.cn/',
  'Accept': 'application/json, text/plain, */*',
}

export const sleep = ms => new Promise(r => setTimeout(r, ms))

function extractCoordsFromGeometry(geom) {
  if (!geom || !geom.type || !geom.coordinates) return null
  const type = String(geom.type).toLowerCase()
  const c = geom.coordinates
  let pt = null
  if (type === 'point' && Array.isArray(c) && c.length >= 2) {
    pt = c
  } else if (type === 'multipoint' && Array.isArray(c) && Array.isArray(c[0])) {
    pt = c[0]
  } else if (type === 'linestring' && Array.isArray(c) && c.length) {
    pt = c[Math.floor(c.length / 2)]
  } else if (type === 'polygon' && Array.isArray(c[0]) && c[0].length) {
    const ring = c[0]
    const lng = ring.reduce((s, p) => s + Number(p[0] || 0), 0) / ring.length
    const lat = ring.reduce((s, p) => s + Number(p[1] || 0), 0) / ring.length
    pt = [lng, lat]
  } else if (type === 'multipolygon' && Array.isArray(c[0]?.[0]) && c[0][0].length) {
    const ring = c[0][0]
    const lng = ring.reduce((s, p) => s + Number(p[0] || 0), 0) / ring.length
    const lat = ring.reduce((s, p) => s + Number(p[1] || 0), 0) / ring.length
    pt = [lng, lat]
  }
  if (!pt) return null
  const lng = Number(pt[0]), lat = Number(pt[1])
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null
  if (lng < 72 || lng > 136 || lat < 3 || lat > 55) return null
  return { lng: Number(lng.toFixed(6)), lat: Number(lat.toFixed(6)) }
}

function normAdmin(s) {
  return String(s || '')
    .replace(/(省|市|区|县|镇|乡|街道|自治县|自治州|自治区|特别行政区|土家族|苗族|壮族|瑶族|回族|藏族|布依族|侗族|黎族|满族|朝鲜族|蒙古族|彝族|白族|傣族|哈尼族)/g, '')
    .trim()
}

function scoreCandidate(rec, entry, cleanName) {
  let score = 0
  const prov = normAdmin(entry.province)
  const city = normAdmin(entry.city)
  const dist = normAdmin(entry.district)
  const town = normAdmin(entry.town)

  const rProv = normAdmin(rec.province_name)
  const rCity = normAdmin(rec.city_name)
  const rArea = normAdmin(rec.area_name)
  const rName = String(rec.standard_name || '').trim()

  // 省份必须一致
  if (prov && rProv && prov !== rProv) return -100
  if (prov && rProv === prov) score += 20

  // 县/区必须一致（防跨县同名村误配）
  if (dist && rArea) {
    if (dist === rArea || rArea.includes(dist) || dist.includes(rArea)) {
      score += 40
    } else {
      return -100
    }
  } else if (city && rCity && city !== rCity) {
    return -100
  }

  // 名称匹配度
  const strippedTarget = stripSettlementSuffix(cleanName)
  const strippedRec = stripSettlementSuffix(rName)
  if (rName === cleanName) score += 45
  else if (strippedRec === strippedTarget && strippedTarget.length >= 2) score += 35
  else if (rName.includes(strippedTarget) || strippedTarget.includes(strippedRec)) score += 18
  else return -100

  // 聚落类型优先（农村居民点/村委会/自然村 > 道路/沟谷/山峰）
  const ptype = String(rec.place_type || '')
  if (/居民点|村委会|村民委员会|自然村|村落|社区/.test(ptype)) score += 15
  else if (/山|水|河|溪|塘|路|街|桥|站|校|厂/.test(ptype)) score -= 25

  // 乡镇名称校验（若 details 里有 history/meaning，会在二级打分加权）
  if (town && (String(rec.place_history || '').includes(town) || String(rec.place_meaning || '').includes(town))) {
    score += 20
  }
  return score
}

async function fetchJsonWithRetry(url, { retries = 2, baseDelay = 2500 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: MCA_HEADERS,
        signal: AbortSignal.timeout(12000),
      })
      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          await sleep(baseDelay * (attempt + 1))
          continue
        }
        return { ok: false, status: res.status, error: `HTTP ${res.status}` }
      }
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` }
      const data = await res.json()
      return { ok: true, status: res.status, data }
    } catch (err) {
      if (attempt < retries) {
        await sleep(baseDelay * (attempt + 1))
        continue
      }
      return { ok: false, status: 0, error: err.message }
    }
  }
  return { ok: false, status: 0, error: 'max retries' }
}

/**
 * 单线程礼貌查询民政部《中国·国家地名信息库》
 * 仅适用于大陆 31 省区市（港澳台自动跳过）
 */
export async function queryMcaForVillage(entry, { delayMs = 1800 } = {}) {
  const provCode = PROVINCE_CODES[entry.province]
  if (!provCode || ['71', '81', '82'].includes(provCode)) {
    return { skipped: true, reason: '非国家地名库覆盖区（港澳台）' }
  }

  const cleanName = cleanVillageQueryName(entry.village)
  const stripped = stripSettlementSuffix(cleanName)
  const hamletTail = extractHamletTail(cleanName)
  const hamletStripped = hamletTail ? stripSettlementSuffix(hamletTail) : ''
  // 优先用末段自然村（若为“行政村+自然村”复合名）或去后缀名称（避开“温家庄村”触发 HTTP 500）
  const queries = [...new Set([hamletStripped, hamletTail, stripped, cleanName].filter(q => q && q.length >= 2))]
  if (!queries.length) return { skipped: true, reason: '村名过短' }

  let best = null
  let bestScore = -1
  let lastError = null

  for (const q of queries) {
    const url = `https://dmfw.mca.gov.cn/9095/stname/listPub?stName=${encodeURIComponent(q)}&code=${provCode}&page=1&size=20`
    const res = await fetchJsonWithRetry(url)
    await sleep(delayMs)
    if (!res.ok) {
      lastError = res.error
      continue
    }
    const records = res.data?.records || []
    for (const rec of records) {
      const sc = scoreCandidate(rec, entry, hamletTail || cleanName)
      if (sc > bestScore) {
        bestScore = sc
        best = rec
      }
    }
    // 同省同县且精确匹配居民点直接停止重试
    if (bestScore >= 95) break
  }

  if (!best || bestScore < 65) {
    return { hit: false, error: lastError, bestScore }
  }

  // 拉取 detailsPub 获取官方地名来历、含义、建制沿革与精确几何坐标
  const detailUrl = `https://dmfw.mca.gov.cn/9095/stname/detailsPub?id=${encodeURIComponent(best.id)}&year=0`
  const detRes = await fetchJsonWithRetry(detailUrl)
  await sleep(delayMs)

  const det = detRes.ok && detRes.data ? detRes.data : best
  const coords = extractCoordsFromGeometry(det.gdm) || extractCoordsFromGeometry(det.pdm) || extractCoordsFromGeometry(best.gdm)

  // 二次核验：若详情里明确写了别的乡镇且本村乡镇非空，降低置信度
  const town = normAdmin(entry.town)
  const historyText = [det.place_meaning, det.place_origin, det.place_history, det.government_history].filter(Boolean).join(' ')
  let townVerified = false
  if (town && historyText.includes(town)) {
    townVerified = true
    bestScore += 20
  }

  const mentionsWenSurname = /(温姓|温氏|姓温|温家|温屋|温公|温氏先祖|温姓先祖|温姓人|温氏后裔)/.test(historyText)

  return {
    hit: true,
    confidence: bestScore >= 100 || townVerified ? 'high' : 'medium',
    score: bestScore,
    townVerified,
    mentionsWenSurname,
    record: {
      id: det.id || best.id,
      placeCode: det.place_code || best.place_code || '',
      standardName: det.standard_name || best.standard_name || '',
      oldName: det.old_name || '',
      placeType: det.place_type || best.place_type || '',
      provinceName: det.province_name || best.province_name || '',
      cityName: det.city_name || best.city_name || '',
      areaName: det.area_name || best.area_name || '',
      placeOrigin: (det.place_origin || '').trim(),
      placeMeaning: (det.place_meaning || '').trim(),
      placeHistory: (det.place_history || '').trim(),
      governmentHistory: (det.government_history || '').trim(),
      coords,
      url: detailUrl,
      portalUrl: 'https://dmfw.mca.gov.cn/',
    },
  }
}
