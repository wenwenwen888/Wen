#!/usr/bin/env node
/**
 * 批量还原临时跳转链接（vertexaisearch.cloud.google.com/grounding-api-redirect/...）为真实永久直链
 * 仅读取 HTTP 3xx Location 响应头，不抓取正文、0 AI 额度、支持并发控速与断点缓存。
 *
 * 用法：
 *   node scripts/enrich/resolve-redirects.mjs --dry-run
 *   node scripts/enrich/resolve-redirects.mjs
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
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
    })
    let loc = res.headers.get('location')
    if (!loc && (res.status === 405 || res.status === 400)) {
      const r2 = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' },
      })
      loc = r2.headers.get('location')
    }
    if (loc && /^https?:\/\//.test(loc) && !loc.includes(REDIRECT_HOST)) {
      // 优先保留 https://（scripts/review.mjs 要求「已核原文」链接为 https://）
      return { ok: true, resolved: loc }
    }
    return { ok: false, status: res.status }
  } catch (err) {
    return { ok: false, error: err.message }
  }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run')
  const concurrency = 8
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
  console.log(`共发现 ${uniqueUrls.size} 个唯一跳转链接（已缓存 ${uniqueUrls.size - todo.length}，待解析 ${todo.length}）...`)

  let done = 0
  let okCount = 0
  let failCount = 0

  async function worker(queue) {
    while (queue.length) {
      const url = queue.shift()
      const res = await resolveOne(url)
      cache[url] = res
      done++
      if (res.ok) okCount++
      else failCount++
      if (done % 50 === 0 || done === todo.length) {
        fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2))
        console.log(`进度: ${done}/${todo.length} | 成功解析 ${okCount} | 未跳转/失效 ${failCount}`)
      }
    }
  }

  const workQueue = [...todo]
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, workQueue.length)) }, () => worker(workQueue)))
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2))

  // 安全回写：仅将已解析为 https:// 的链接替换为永久直链（避免 http:// 触发 review.mjs 对「已核原文」的 https 校验失败）
  let filesUpdated = 0
  let villagesUpdated = 0
  let linksReplaced = 0
  let httpOnlySkipped = 0

  for (const f of files) {
    const raw = JSON.parse(fs.readFileSync(f, 'utf8'))
    const arr = Array.isArray(raw) ? raw : [raw]
    let fileChanged = false

    for (const v of arr) {
      let vChanged = false
      const mapUrl = (oldUrl) => {
        if (!oldUrl || !oldUrl.includes(REDIRECT_HOST)) return oldUrl
        const hit = cache[oldUrl]
        if (!hit?.ok || !hit.resolved) return oldUrl
        if (!hit.resolved.startsWith('https://')) {
          // 若该村有「已核原文」依赖此链接，则保持 https 兼容；否则可替换为 http
          const usedByVerified = (v.findings || []).some(x => x.url === oldUrl && (x.status || '').includes('已核原文'))
          if (usedByVerified) {
            httpOnlySkipped++
            return oldUrl
          }
        }
        return hit.resolved
      }

      for (const item of v.findings || []) {
        const next = mapUrl(item.url)
        if (next !== item.url) { item.url = next; linksReplaced++; vChanged = true }
      }
      for (const item of v.newsAndSources || []) {
        const next = mapUrl(item.url)
        if (next !== item.url) { item.url = next; linksReplaced++; vChanged = true }
      }
      if (vChanged) { villagesUpdated++; fileChanged = true }
    }

    if (fileChanged) {
      filesUpdated++
      if (!dryRun) {
        fs.writeFileSync(f, JSON.stringify(Array.isArray(raw) ? arr : arr[0], null, 2) + '\n')
      }
    }
  }

  const totalResolvedHttps = [...uniqueUrls].filter(u => cache[u]?.ok && cache[u].resolved?.startsWith('https://')).length
  const totalResolvedHttp = [...uniqueUrls].filter(u => cache[u]?.ok && cache[u].resolved?.startsWith('http://')).length
  console.log(`\n=== 跳转链接还原汇总 (${dryRun ? 'DRY-RUN' : '已写入'}) ===`)
  console.log(`唯一跳转链接: ${uniqueUrls.size} | 解析为 https://: ${totalResolvedHttps} | 解析为 http://: ${totalResolvedHttp}`)
  console.log(`更新文件: ${filesUpdated} | 更新村档: ${villagesUpdated} | 替换链接引用: ${linksReplaced} | 因仅支持 http 保留原跳转: ${httpOnlySkipped}`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
