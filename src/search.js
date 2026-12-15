// 仅折合本库中已知的繁简异写，保留原始展示文本和重复字。
const forms = new Map(Array.from('觀則樹寶錫晉慶習溫頭寮勝欽遠長國興發榮華賢連過潤貞謀詒聖節禮傳雲儉').map((ch,i)=>[ch,'观则树宝锡晋庆习温头寮胜钦远长国兴发荣华贤连过润贞谋诒圣节礼传云俭'[i]]))
forms.set('綱','纲')
export function normalizeText(value = '') {
  return Array.from(value.replace(/[\s，。、,.;；·]+/gu, ''), ch => forms.get(ch) || ch).join('')
}
export function matchesPerson(person, query) {
  return [person.name, ...(person.aliases || [])].some(name=>normalizeText(name).includes(normalizeText(query)))
}
export function poemIndex(chars = [''], query = '') {
  return query ? normalizeText(chars.join('')).indexOf(normalizeText(query)) : -1
}
