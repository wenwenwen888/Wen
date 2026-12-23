import { validatePoemQuery } from './poemLookup.js'
import { normalizeText } from '../search.js'
import { sharedRuns } from './lineageReading.js'
import { coverage } from '../coverage.js'
import { flattenPoemChars, poemCautions } from './poemEvidence.js'
import { hallEvidence } from './hallEvidence.js'

const terms = value => [...new Set((value || '').split(/[\s,，、/·—-]+/u).map(normalizeText).filter(Boolean))]
const usable = value => value && !/^(待考|待核|不详|未知|暂无|未核实)$/.test(value)

// Match independent clues before ranking. Descriptive text and a partial poem
// may suggest another archive to read, but never satisfy strict matching.
export function rankRoots(villages, people, query) {
  const places = terms(query.region)
  const names = terms(query.keyword)
  if (validatePoemQuery(query.poem || '')) return []
  const poem = normalizeText(query.poem || '')
  const count = Number(!!places.length) + Number(!!names.length) + Number(!!poem)
  if (!count) return []
  const byVillage = new Map()
  for (const p of people) {
    if (!byVillage.has(p.villageId)) byVillage.set(p.villageId, [])
    byVillage.get(p.villageId).push(p)
  }
  const results = []
  for (const village of villages) {
    const reasons = [], missing = [], topics = new Set()
    const lineage = village.lineage || {}
    const from = village.migrations?.from || []
    let derived = false, summaryHit = false
    let score = 0, matchedPoemText, matchedPoemIndex
    if (places.length) {
      const location = [...(village.regionPath || []), village.name, ...(village.aliases || [])]
      const local = location.filter(usable).map(normalizeText)
      const path = normalizeText((village.regionPath || []).join(''))
      const origins = from.filter(m => usable(m.place))
      const hits = places.map(place => {
        if (local.some(s => s.includes(place)) || path.includes(place)) return '村名区划'
        const sources = origins.filter(m => normalizeText(m.place).includes(place))
        if (sources.length) return sources.every(m=>m.derived) ? '反向迁徙' : '迁徙'
        return null
      })
      if (hits.every(Boolean)) {
        derived = hits.includes('反向迁徙')
        hits.forEach(t=>topics.add(t==='反向迁徙'?'迁徙':t))
        const labels = new Set(hits.map(t=>t==='村名区划'?'所在地或别名':'迁出地'))
        score += 35
        reasons.push([...labels].join('、')+'匹配「'+places.join(' · ')+'」')
      } else missing.push('地名')
    }
    if (names.length) {
      const hall = hallEvidence(village.ancestralHall)
      const routes = [...from,...(village.migrations?.to||[])]
      const fields = [
        ['人物库','世系',(byVillage.get(village.id)||[]).flatMap(p => [p.name,...(p.aliases||[])])],
        ['开基祖栏','世系',[lineage.founder]],
        ['迁徙人物','迁徙',routes.filter(m=>!m.derived).map(m=>m.ancestor)],
        ['反向整理的迁徙人物','迁徙',routes.filter(m=>m.derived).map(m=>m.ancestor)],
        ['宗祠','宗祠',[hall.shrineName]],['堂号','宗祠',[hall.hallName]],
        ['支脉','世系',[lineage.branchName]],
      ]
      const hits = names.map(term => fields.find(([, ,values]) => values.some(x=>usable(x)&&normalizeText(x).includes(term))))
      if (hits.every(Boolean)) {
        reasons.push([...new Set(hits.map(h=>h[0]))].join('、')+'匹配「'+names.join(' · ')+'」')
        if (hits.some(h=>h[0]==='反向整理的迁徙人物')) derived = true
        hits.forEach(h=>topics.add(h[1]))
        score += hits.some(h=>h[0]==='人物库') ? 65 : 48
      } else {
        missing.push('姓名或堂号')
        if (names.every(n=>normalizeText(village.summary||'').includes(n))) {
          summaryHit = true
          score += 4
          reasons.push('简介提及「'+names.join(' · ')+'」')
        }
      }
    }
    if (poem) {
      const chars = flattenPoemChars(lineage.generationPoem)
      const first = chars.findIndex(ch=>normalizeText(ch)===poem && /^\p{Script=Han}$/u.test(ch))
      const run = first>=0 ? {right:first,length:1,otherText:chars[first]} :
        chars.length && Array.from(poem).length>1 ? sharedRuns(Array.from(poem),chars)[0] : null
      const exact = run && run.length===Array.from(poem).length
      if (!exact) missing.push('完整字辈')
      if (run) {
        matchedPoemText = run.otherText
        matchedPoemIndex = run.right
        score += (exact ? 50 : 10) + Math.min(30,run.length*3)
        topics.add('字辈')
        reasons.push((exact?'字辈':'部分字辈')+'「'+run.otherText+'」从第'+(run.right+1)+'字起')
      }
    }
    if (score) results.push({ village,score,reasons,missing,count,derived,summaryHit,topics:[...topics],matchedPoemIndex,matchedPoemText })
  }
  return results.sort((a,b)=>a.missing.length-b.missing.length || b.score-a.score ||
    (b.village._fc??b.village.findings?.length??0)-(a.village._fc??a.village.findings?.length??0))
}

// Evaluate only displayed candidates. Topic coverage cannot verify a specific name,
// place or generation. Use the same masks as village detail, never the rank score.
export function describeRootMatch({village, topics, derived, summaryHit, matchedPoemText, missing}) {
  const cov = coverage(village)
  const materials = topics.map(topic => ({
    topic,
    status: cov.score === null ? '未评估' : cov.complete.includes(topic) ? '有据'
      : cov.pending.includes(topic) ? '待核' : '未收录考证',
  }))
  const checks = []
  if (summaryHit) checks.push('简介提到关键词，请先查原文中的人物、堂号或房支。')
  if (derived) checks.push('有迁徙线索由关联村反向整理，请回查原村记录，勿重复计证。')
  if (matchedPoemText) {
    const caution = poemCautions(village.lineage?.generationPoemNote)
    if (caution) checks.push('字辈原注含「'+caution+'」，请核对原谱派行页。')
    if (Array.from(matchedPoemText).length===1) checks.push('仅一字相同，请补充前后相邻的辈分字。')
    else if (missing.includes('完整字辈')) checks.push('仅部分字辈连续相同，请核对缺字、异写和前后次序。')
    else if (!caution) checks.push('请核对本支派行首字的起排世次和续派记录。')
  }
  if (topics.includes('世系')) checks.push('请比对谱中父子姓名、房次和生卒年，排除同名。')
  if (topics.includes('宗祠')) checks.push('请查祠碑和谱序，核对奉祀祖先及所属房支。')
  if (topics.includes('迁徙') && !derived) checks.push('请对照迁出、迁入两地的祖名和年代。')
  if (!checks.length) checks.push('请查旧地名和区划沿革，再核对温氏在当地的居住记录。')
  return {materials,checks}
}
