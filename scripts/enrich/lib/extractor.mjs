import { isLikelyFalsePositive } from './data.mjs'

/**
 * 0 额度纯规则结构化抽取器：从已抓取的官方原文（国家地名库/方志）提取确定性事实
 * 严格遵循“只从原文抽取、绝不脑补编造”原则。
 */
export function extractStructuredFactsFromMca(mcaRecord) {
  const combined = [
    mcaRecord.placeMeaning,
    mcaRecord.placeOrigin,
    mcaRecord.placeHistory,
    mcaRecord.governmentHistory,
  ].filter(Boolean).join('；')

  const facts = {
    dynasty: null,
    originPlace: null,
    founder: null,
    hallName: null,
    surnameConfirmed: false,
    migrationDetail: null,
    timelineEvents: [],
  }

  if (!combined) return facts

  // 1. 姓氏确认（兼容“温”姓、“温”氏等引号写法）
  if (/(温[”"」]?姓|温[”"」]?氏|姓[“"「]?温|温家|温屋|温公|因温[”"」]?姓)/.test(combined)) {
    facts.surnameConfirmed = true
  }

  // 2. 朝代/年代提取（如 明洪武、明嘉靖（1522-1566）、清康熙、南宋、元末）
  const dynastyMatch = combined.match(/((?:北宋|南宋|宋|元|明|清)(?:初|末|代|朝|中叶|中期|后期|洪武|永乐|宣德|正统|景泰|天顺|成化|弘治|正德|嘉靖|隆庆|万历|天启|崇祯|顺治|康熙|雍正|乾隆|嘉庆|道光|咸丰|同治|光绪|宣统)?(?:[（(][^）)]{2,18}[）)])?(?:年间|初年|末年)?)/)
  if (dynastyMatch && dynastyMatch[1].length >= 2) {
    facts.dynasty = dynastyMatch[1]
  }

  // 3. 迁出地提取（如 “由山东迁此落户”“从山西洪洞迁来”“自福建上杭迁入”）
  const migMatch = combined.match(/(?:由|从|自)([\u4e00-\u9fa5]{2,12}?)(?:迁|徙|移居|搬迁|迁入|迁来|迁至|迁此|迁居)([^。；;]{0,35})/)
  if (migMatch) {
    facts.originPlace = migMatch[1].replace(/(一带|等地|县城)$/, '').trim()
    const sentence = combined.split(/[。；;]/).find(s => s.includes(migMatch[0]))
    facts.migrationDetail = (sentence || migMatch[0]).trim()
  } else if (/(迁此|迁入|迁来|迁居|落户|立村|建村|定居)/.test(combined) && facts.surnameConfirmed) {
    const sentence = combined.split(/[。；;]/).find(s => /(迁此|迁入|迁来|迁居|落户|立村|建村|定居)/.test(s))
    if (sentence) facts.migrationDetail = sentence.trim()
  }

  // 4. 始祖提取（仅当原文明确点名具体人名，严格排除“温姓居民/温姓人家/温氏族人”等泛称）
  const founderMatch = combined.match(/(?:始祖|开基祖|先祖|祖先|由|温姓)[^\u4e00-\u9fa5]{0,2}(温[\u4e00-\u9fa5]{1,3})(?:公)?(?:迁|徙|建村|立村|定居|落户|始居|携)/)
  if (
    founderMatch &&
    !/^温(?:姓|氏|家|族|村|庄|屋|泉|塘|水)/.test(founderMatch[1]) &&
    !/(?:人家|居民|村民|族人|先祖|祖先|后裔|兄弟|夫妇|父子|迁民|人氏|人群)/.test(founderMatch[1])
  ) {
    facts.founder = founderMatch[1]
  }

  // 5. 宗祠提取
  const hallMatch = combined.match(/([\u4e00-\u9fa5]{0,4}(?:温氏宗祠|温氏家庙|温公祠|温氏祖祠|温氏大宗祠))/)
  if (hallMatch) {
    facts.hallName = hallMatch[1]
  }

  // 6. 历史沿革时间轴提取（按分号/句号拆分，提取带年份或朝代的建制节点，最多 4 条）
  const historyParts = (mcaRecord.placeHistory || '').split(/[；;。]/).map(s => s.trim()).filter(Boolean)
  for (const part of historyParts) {
    const m = part.match(/^((?:19|20)\d{2}年(?:\d{1,2}月)?|(?:明|清|民国|宋|元)[\u4e00-\u9fa5（()）0-9-]{1,16})[，,、：:\s]*(.+)$/)
    if (m && m[2].length >= 4) {
      facts.timelineEvents.push({
        period: m[1].trim(),
        event: m[2].trim().slice(0, 80),
      })
    }
    if (facts.timelineEvents.length >= 4) break
  }

  return facts
}

/**
 * 可选插件：接入用户自备 API Key 进行联网检索 + 结构化提炼
 * 默认关闭！仅当用户显式传入 --use-api 并在 .env.enrich 中配置 Key 时执行。
 * 支持两种模式：
 *   1) GEMINI_API_KEY（使用 Gemini 2.5 Flash + Google Search Grounding 一步联网查证）
 *   2) BOCHA_API_KEY / SERPER_API_KEY + LLM_API_KEY / LLM_BASE_URL（DeepSeek / OpenAI 兼容 / 本地 Ollama）
 */
export async function optionalApiDeepEnrich(entry, env) {
  const v = entry.village
  const label = `${entry.province}${entry.city}${entry.district}${entry.town}${v.name}`

  // 模式 1：Gemini API + Google Search Grounding
  if (env.GEMINI_API_KEY) {
    const model = env.GEMINI_MODEL || 'gemini-2.5-flash'
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`
    const prompt = [
      `请联网检索中国温姓村落「${label}」的公开可查史料（政府网、地方志、文保公告、权威媒体、家谱目录）。`,
      `严禁编造任何未在检索网页中出现的祖先、世次、字辈、宗祠或迁徙路线。`,
      `仅返回 JSON 对象（不要 Markdown 代码块）：`,
      `{"found":boolean,"hallName":"","founder":"","generationNumber":null,"generationPoem":[],"migrationOrigin":"","migrationEra":"","summaryQuote":"","sources":[{"title":"","url":"","item":"宗祠|迁徙|世系|字辈|温姓居住","detail":""}]}`,
      `如果没有找到关于该村温姓宗祠/迁徙/字辈的明确公开资料，返回 {"found":false,"sources":[]}。`,
    ].join('\n')

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.1 },
      }),
    })
    if (!res.ok) {
      return { ok: false, provider: 'gemini-grounding', error: `HTTP ${res.status}` }
    }
    const data = await res.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
    const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    const groundingUrls = chunks.map(c => ({ title: c.web?.title || '', url: c.web?.uri || '' })).filter(x => x.url)
    const jsonMatch = rawText.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return { ok: false, provider: 'gemini-grounding', error: '响应未包含 JSON' }
    try {
      const parsed = JSON.parse(jsonMatch[0])
      if (isLikelyFalsePositive(JSON.stringify(parsed), v.name)) {
        return { ok: true, provider: 'gemini-grounding', found: false, filtered: true }
      }
      return { ok: true, provider: 'gemini-grounding', ...parsed, groundingUrls }
    } catch {
      return { ok: false, provider: 'gemini-grounding', error: 'JSON 解析失败' }
    }
  }

  // 模式 2：Bocha / Serper 联网搜索 + OpenAI 兼容 LLM（如 DeepSeek / 本地 Ollama）
  if ((env.BOCHA_API_KEY || env.SERPER_API_KEY) && (env.LLM_API_KEY || env.LLM_BASE_URL)) {
    const q = `${entry.district} ${v.name} 温氏 宗祠 OR 字辈 OR 始祖 OR 迁徙`
    let snippets = []

    if (env.BOCHA_API_KEY) {
      const r = await fetch('https://api.bochaai.com/v1/web-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.BOCHA_API_KEY}` },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ query: q, count: 5, summary: true }),
      })
      if (r.ok) {
        const d = await r.json()
        snippets = (d?.data?.webPages?.value || []).map(x => ({
          title: x.name, url: x.url, snippet: x.summary || x.snippet || '',
        }))
      }
    } else if (env.SERPER_API_KEY) {
      const r = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-KEY': env.SERPER_API_KEY },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ q, gl: 'cn', hl: 'zh-cn', num: 5 }),
      })
      if (r.ok) {
        const d = await r.json()
        snippets = (d?.organic || []).map(x => ({
          title: x.title, url: x.link, snippet: x.snippet || '',
        }))
      }
    }

    snippets = snippets.filter(s => s.url && !isLikelyFalsePositive(`${s.title} ${s.snippet}`, v.name))
    if (!snippets.length) return { ok: true, provider: 'search+llm', found: false }

    const baseUrl = (env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/$/, '')
    const model = env.LLM_MODEL || 'deepseek-chat'
    const llmRes = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.LLM_API_KEY ? { Authorization: `Bearer ${env.LLM_API_KEY}` } : {}),
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          {
            role: 'system',
            content: '你是严谨的地方志史料核查助手。只允许从用户提供的检索片段中提取明确事实，严禁脑补编造。输出纯 JSON。',
          },
          {
            role: 'user',
            content: `目标村落：${label}\n检索结果：\n${JSON.stringify(snippets, null, 2)}\n\n请提取 JSON：{"found":boolean,"hallName":"","founder":"","generationNumber":null,"generationPoem":[],"migrationOrigin":"","migrationEra":"","sources":[{"title":"","url":"","item":"宗祠|迁徙|世系|字辈|温姓居住","detail":""}]}`,
          },
        ],
      }),
    })
    if (!llmRes.ok) return { ok: false, provider: 'search+llm', error: `LLM HTTP ${llmRes.status}` }
    const llmData = await llmRes.json()
    const content = llmData?.choices?.[0]?.message?.content || ''
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return { ok: false, provider: 'search+llm', error: 'LLM 响应非 JSON' }
    return { ok: true, provider: 'search+llm', ...JSON.parse(jsonMatch[0]) }
  }

  return { ok: false, skipped: true, error: '未配置 .env.enrich API Key' }
}
