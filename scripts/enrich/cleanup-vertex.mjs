#!/usr/bin/env node
/**
 * 彻底清零全库残留的 vertexaisearch 临时跳转链接：
 * 1. 优先用缓存与实时 3xx Location 还原真实永久 URL；
 * 2. 若还原出 http://，先探测对应主机是否支持 https://，支持则自动升级，不支持则保留永久 http:// 直链；
 * 3. 若临时链接本身已彻底失效无法解析，则诚实移除失效 URL（且对应已核原文降级为二手资料待核），确保全库 0 临时跳转链。
 */
import fs from 'node:fs'
import path from 'node:path'
import { walkVillageFiles } from './lib/data.mjs'

const REDIRECT_HOST = 'vertexaisearch.cloud.google.com/grounding-api-redirect/'
const CACHE_PATH = path.resolve('data/enrichment-queue/redirect-cache.json')

async function resolveOne(url) {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
    })
    let loc = res.headers.get('location')
    if (!loc && (res.status === 405 || res.status === 400)) {
      const r2 = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      })
      loc = r2.headers.get('location')
    }
    if (loc && /^https?:\/\//.test(loc) && !loc.includes(REDIRECT_HOST)) {
      return { ok: true, resolved: loc }
    }
    return { ok: false, status: res.status }
  } catch (err) {
    return { ok: false, error: err.message }
  }
}

async function tryHttpsUpgrade(httpUrl, hostCache) {
  try {
    const u = new URL(httpUrl)
    const host = u.hostname
    if (hostCache.has(host)) {
      return hostCache.get(host) ? httpUrl.replace(/^http:\/\//, 'https://') : httpUrl
    }
    const httpsUrl = httpUrl.replace(/^http:\/\//, 'https://')
    const res = await fetch(httpsUrl, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(3500),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    })
    const ok = res.status > 0 && res.status < 500
    hostCache.set(host, ok)
    return ok ? httpsUrl : httpUrl
  } catch {
    try { hostCache.set(new URL(httpUrl).hostname, false) } catch {}
    return httpUrl
  }
}

async function main() {
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true })
  const cache = fs.existsSync(CACHE_PATH) ? JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')) : {}
  const files = walkVillageFiles()

  const uniqueUrls = new Set()
  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
    const arr = Array.isArray(raw) ? raw : [raw]
    for (const v of arr) {
      for (const item of [...(v.findings || []), ...(v.newsAndSources || [])]) {
        if (item.url && item.url.includes(REDIRECT_HOST)) uniqueUrls.add(item.url)
      }
    }
  }

  const todo = [...uniqueUrls].filter(u => !cache[u]?.resolved)
  console.log(`发现 ${uniqueUrls.size} 个唯一 vertexaisearch 链接（缓存命中 ${uniqueUrls.size - todo.length}，待解析 ${todo.length}）`)

  const queue = [...todo]
  await Promise.all(Array.from({ length: Math.min(8, Math.max(1, queue.length)) }, async () => {
    while (queue.length) {
      const url = queue.shift()
      cache[url] = await resolveOne(url)
    }
  }))
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2))

  // 对解析为 http:// 的域名探测一次 https:// 升级
  const httpCandidates = [...uniqueUrls]
    .map(u => cache[u]?.resolved)
    .filter(r => r && r.startsWith('http://'))
  const hostCache = new Map()
  const uniqueHosts = [...new Set(httpCandidates.map(r => { try { return new URL(r).hostname } catch { return '' } }).filter(Boolean))]
  console.log(`探测 ${uniqueHosts.length} 个 http:// 域名是否支持 https:// 升级...`)
  const hostQueue = [...uniqueHosts]
  await Promise.all(Array.from({ length: Math.min(10, Math.max(1, hostQueue.length)) }, async () => {
    while (hostQueue.length) {
      const h = hostQueue.shift()
      await tryHttpsUpgrade(`http://${h}/`, hostCache)
    }
  }))

  let filesUpdated = 0, replacedHttps = 0, replacedHttp = 0, clearedDead = 0

  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
    const arr = Array.isArray(raw) ? raw : [raw]
    let fileChanged = false

    for (const v of arr) {
      const resolveField = (oldUrl) => {
        if (!oldUrl || !oldUrl.includes(REDIRECT_HOST)) return { changed: false, url: oldUrl }
        const hit = cache[oldUrl]
        if (hit?.ok && hit.resolved) {
          let next = hit.resolved
          if (next.startsWith('http://')) {
            try {
              const host = new URL(next).hostname
              if (hostCache.get(host)) next = next.replace(/^http:\/\//, 'https://')
            } catch {}
          }
          if (next.startsWith('https://')) replacedHttps++
          else replacedHttp++
          return { changed: true, url: next }
        }
        clearedDead++
        return { changed: true, url: '' }
      }

      for (const item of v.findings || []) {
        const res = resolveField(item.url)
        if (res.changed) {
          item.url = res.url
          if (!res.url && String(item.status || '').includes('已核原文')) {
            item.status = '二手资料待核'
          }
          fileChanged = true
        }
      }

      for (const item of v.newsAndSources || []) {
        const res = resolveField(item.url)
        if (res.changed) {
          item.url = res.url
          fileChanged = true
        }
      }

      // 确保 findings 中每个带 url 的项在 newsAndSources 里也有对应记录（满足 review.mjs 校验）
      if (fileChanged) {
        const newsUrls = new Set((v.newsAndSources || []).map(s => s.url).filter(Boolean))
        for (const item of v.findings || []) {
          if (item.url && !newsUrls.has(item.url)) {
            v.newsAndSources = v.newsAndSources || []
            v.newsAndSources.push({
              title: `${item.source} · ${item.item}`,
              publisher: item.source,
              date: '',
              url: item.url,
              summary: item.detail,
              grade: String(item.status || '').includes('已核原文') ? 'A' : 'B',
            })
            newsUrls.add(item.url)
          }
        }
      }
    }

    if (fileChanged) {
      fs.writeFileSync(f, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n', 'utf8')
      filesUpdated++
    }
  }

  console.log({ filesUpdated, replacedHttps, replacedHttp, clearedDead })
}

main()
