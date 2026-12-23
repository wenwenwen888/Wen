import { normalizeText } from '../search.js'
import { flattenPoemChars, generationAt } from './poemEvidence.js'

// Scan each alignment once. Do not coalesce repeated strings at different
// positions or walk across a missing character, even if both copies lack it.
export function sharedRuns(poemA, poemB) {
  const a = flattenPoemChars(poemA)
  const b = flattenPoemChars(poemB)
  const leftChars = a.map(ch => normalizeText(ch))
  const rightChars = b.map(ch => normalizeText(ch))
  const runs = []
  for (let offset = 1 - b.length; offset < a.length; offset++) {
    let i = Math.max(offset, 0)
    let j = i - offset
    while (i < a.length && j < b.length) {
      const left = i, right = j
      while (i < a.length && j < b.length &&
        leftChars[i] === rightChars[j] && /^\p{Script=Han}$/u.test(leftChars[i])) {
        i++
        j++
      }
      if (i - left >= 2) {
        runs.push({ left, right, length:i-left, text:a.slice(left,i).join(''), otherText:b.slice(right,j).join('') })
      }
      i++
      j++
    }
  }
  return runs.sort((x,y) => y.length-x.length || x.left-y.left || x.right-y.right)
}

export function runPosition(start, index, length) {
  const first = generationAt(start, index)
  const last = generationAt(start, index+length-1)
  const position = '第'+(index+1)+'–'+(index+length)+'字'
  return first && last ? position+' · 第'+first+'–'+last+'世' : position+' · 起排待核'
}

// Surface source wording without deciding whether two statements conflict.
export function needsReading(text = '') {
  return /异说|另说|一说|二说|说法有二|说法不一|不同说法|有争议|不一致|有出入|存疑|又载|另载|《[^》]+》记[^。]*《[^》]+》记/.test(text)
}
