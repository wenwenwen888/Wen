import {storyNotes} from './migrationStory.js'
import {originNotes} from './commonOrigins.js'
import {timelineNotes} from './migrationTimeline.js'
import {describeRootMatch,rankRoots} from './smartRoots.js'
import {ancestorNotes} from './ancestorClues.js'
import {routeNotes} from './crossRoutes.js'
import {coverage, findingEvidence, residenceNote} from '../coverage.js'
import {hallEvidence} from './hallEvidence.js'
import {flattenPoemChars, generationAt} from './poemEvidence.js'
import {sharedRuns} from './lineageReading.js'
import {lookupPoems, validatePoemQuery} from './poemLookup.js'
import {rootKinship} from './rootKinship.js'

/** @typedef {import('../types/wen').Village} Village */
/** @typedef {{region?:string,keyword?:string,poem:string,founder:string,origin:string,destination:string,notes:string}} Clues */

/** @param {Village} v @param {string} query */
function positions(v,query) {
  if (!query.trim()) return ''
  if (validatePoemQuery(query)) return '所查字辈 · 输入格式需核对'
  const hit = lookupPoems([v],query)[0]
  if (!hit) return '所查字辈 · 未找到完整连续原文'
  const hits = hit.positions.map(pos=>{
    const gen = generationAt(v.lineage.poemStartGeneration,pos)
    return '第'+(pos+1)+'字'+(gen ? '（本支第'+gen+'世）' : '')
  })
  return (hit.exact ? '所查字辈 · ' : '仅部分重合 '+hit.length+' 字 · ')+hits.join('、')+'起'
}

/** @param {Clues} clues */
export function clueLines(clues) {
  const lines = [
    ['祖籍或所在地',clues.region||''],['姓名、堂号或支脉',clues.keyword||''],['字辈',clues.poem],['先祖',clues.founder],['迁出地',clues.origin],['迁入地',clues.destination],['个人笔记',clues.notes],
  ].filter(([,value])=>value.trim()).map(([key,value])=>key+' · '+value.trim())
  return lines.length ? lines : ['未填写，按所选村档整理。']
}

/** @param {Village[]} villages @param {Clues} clues @param {string} site @param {string} date @param {import("../kinship").Family} [family] @param {Village[]} [indexVillages] */
export function rootReport(villages, clues, site, date, family, indexVillages) {
  if (!villages.length || villages.some(v=>!v._detailLoaded)) throw Error('请先载入完整村档')
  const lines = clueLines(clues)
  const sections = [{
    title:'个人寻根报告',
    lines:['中华温氏村落志　'+date+'　'+villages.length+' 份村档',
      '本报告整理所选村档。相同字辈、地名或堂号不能单独证明同宗，历史迁居也不能确认当前居住地。'],
  },{title:'我提供的线索（未经核实）',lines}]
  const hits = rankRoots(villages,family?.people || [],clues)
  if (hits.length) {
    const summary = ['按祖籍或所在地、姓名或堂号、字辈核对。材料状态仅指主题覆盖，不能证明具体人物身份或亲缘。']
    for (const hit of hits) {
      const {materials,checks} = describeRootMatch(hit)
      summary.push(hit.village.name+' · '+hit.reasons.join(' · '))
      if (hit.missing.length) summary.push('未完整匹配 · '+hit.missing.join('、'))
      if (materials.length) summary.push('主题材料 · '+materials.map(m=>m.topic+'（'+m.status+'）').join('、'))
      summary.push(...checks)
    }
    sections.push({title:'智能寻根 · 已选村档中的匹配线索',lines:summary})
  }
  if (indexVillages) {
    if (villages.length>1) {
      const shared = originNotes(indexVillages,villages)
      if (shared.length) sections.push({title:'共同祖源地图 · 上游村档对照',lines:shared})
    }
    const story = storyNotes(indexVillages,villages)
    if (story.length) sections.push({title:'迁徙故事 · 分段记载',lines:story})
    const timeline = timelineNotes(indexVillages,villages)
    if (timeline.length) sections.push({title:'迁徙时间轴 · 据原记录整理',lines:timeline})
    const routes = routeNotes(indexVillages,villages)
    if (routes.length) sections.push({title:'跨村迁徙 · 按村档引用追踪',lines:routes})
  }
  if (family && villages.length>1) {
    const ancestors = ancestorNotes(villages,family)
    if (ancestors.length) sections.push({title:'共同祖先线索 · 请逐代核谱',lines:ancestors})
  }
  const pairs = []
  for (const [i,a] of villages.entries()) for (const b of villages.slice(i+1)) {
    const runs = sharedRuns(a.lineage.generationPoem||[], b.lineage.generationPoem||[])
    const pair = a.name+' × '+b.name+' · '
    const best = [...runs].sort((x,y)=>y.length-x.length)[0]
    pairs.push(pair+(best ? '连续重合“'+best.text+'”，分别从第'+(best.left+1)+'字和第'+(best.right+1)+'字起。'
      : '可比材料不足或未检出连续重合。'))
  }
  if (pairs.length) sections.push({title:'字辈对读摘记', lines:pairs})
  if (family) {
    const kin = rootKinship(family,villages.map(v=>v.id))
    if (kin.links.length) sections.push({title:'相关人物与亲属记录（按原标记核对）',lines:kin.links})
  }
  const questions = new Set()
  for (const [index,v] of villages.entries()) {
    const l = v.lineage, hall = hallEvidence(v.ancestralHall), cov = coverage(v)
    const poem = flattenPoemChars(l.generationPoem)
    const start = generationAt(l.poemStartGeneration)
    const body = [
      v.regionPath.join(' / '),
      residenceNote(cov),
      '村档更新 · '+(v.updatedAt || '未注明'),
      '支脉 · '+(l.branchName || '待考')+'　开基祖 · '+(l.founder || '待考'),
      '宗祠 · '+(hall.shrineName || '待核')+'　堂号 · '+(hall.hallName || '待核'),
      l.generationNumber && '档载世次 · 第'+l.generationNumber+'世',
      l.generationBase && '世次基准 · '+l.generationBase,
      '派行 · '+(poem.join('') || '尚未收录'),
      poem.length && (start ? '首字起排 · 第'+start+'世' : '首字起排待核，仅列字序。'),
      l.generationPoemNote && '原注 · '+l.generationPoemNote,
      positions(v,clues.poem),
    ].filter(Boolean).map(String)
    for (const dir of ['from','to']) {
      for (const m of v.migrations[dir]) {
        body.push([dir==='from'?'迁自':'迁往',m.place,m.ancestor,m.dynastyOrPeriod,m.detail,
          m.derived?'由关联村档反向整理，不能作为第二份独立证据':'',m.findingItem].filter(Boolean).join(' · '))
      }
    }
    body.push('村档链接',site+'/villages/'+encodeURIComponent(v.id))
    sections.push({title:(index+1)+'　'+v.name,lines:body})
    const evidence = []
    for (const f of v.findings || []) {
      const result = findingEvidence(v,f)
      evidence.push('【'+f.item+'】'+f.detail,'出处 · '+f.source+'　原标记 · '+f.status)
      if (cov.score!==null && result.complete.length) evidence.push('支持项目 · '+result.complete.join('、'))
      if (result.reason) evidence.push(result.reason)
      if (/^https?:\/\//i.test(f.url||'')) evidence.push(f.url)
    }
    if (!evidence.length) for (const ref of v.newsAndSources) {
      evidence.push(ref.title+' · '+ref.publisher)
      if (ref.url) evidence.push(ref.url)
    }
    sections.push({title:v.name+' · 考证与出处',lines:evidence.length ? evidence : ['未收录可引用的出处。']})
    if (!start || !cov.complete.includes('字辈')) questions.add(v.name+' · 请查本支字辈原页、首字世次及续派记录。')
    if (!cov.complete.includes('迁徙')) questions.add(v.name+' · 请找出原籍与落籍两地记载的迁居时间、人物和旧地名。')
    if (!cov.complete.includes('世系')) questions.add(v.name+' · 请查开基祖上下两代的名讳、房次及谱页。')
  }
  questions.add('将同名人物的生卒年、配偶、父子和兄弟记载逐项核对。不同版本请保留卷次和页码。')
  sections.push({title:'下一步核谱',lines:[...questions]})
  return sections
}
