import {coverage, findingEvidence, isOriginalArtifact} from '../coverage.js'
import {hallEvidence} from './hallEvidence.js'
import {flattenPoemChars, generationAt} from './poemEvidence.js'

/** @typedef {import('../types/wen').Village} Village */
/** @param {Village['images'][number]} image */
export function imageLabel(image) {
  if (image.kind.startsWith('ai_') || image.url.startsWith('/images/ai/')) return 'AI 示意图 · 不作实景依据'
  if (image.kind==='location_map') return '位置示意图'
  if (!isOriginalArtifact(image)) return '参考图 · 不能据此确认村貌'
  return image.kind==='historical_doc' ? '史料原件' : '实拍照片'
}

/** @param {Village} v */
export function bookletData(v) {
  const cov=coverage(v)
  const findings=(v.findings || []).map((f,i)=>({...f,no:i+1,evidence:findingEvidence(v,f)}))
  // Cite only an explicit, unambiguous local finding. Keep derived records
  // distinguishable even when the archive also has a similarly named source.
  const routes=(['from','to']).flatMap(side=> v.migrations[side].map(ref=>{
    const cited=findings.filter(f=>ref.findingItem && ref.findingItem===f.item)
    return {ref, direction:side==='from'?'迁自':'迁往',no:cited.length===1?cited[0].no:null}
  }))
  const images=v.images.filter(m=>m.url)
  const photo=images.find(m=>m.kind==='public_photo' && isOriginalArtifact(m))
  const document=images.find(m=>m.kind==='historical_doc' && isOriginalArtifact(m))
  const cover=photo || document || images[0]
  const plates=[cover,photo && document].filter(m=>m!==undefined).map(image=>({image,label:imageLabel(image)}))
  const chars=flattenPoemChars(v.lineage.generationPoem)
  const start=generationAt(v.lineage.poemStartGeneration)
  const hall=hallEvidence(v.ancestralHall)
  return {cov,findings,routes,plates,chars,start,hall}
}
