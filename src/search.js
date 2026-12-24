// 仅折合本库中已知的繁简异写，保留原始展示文本和重复字。
const TRAD = '觀則樹寶錫晉慶習溫頭寮勝欽遠長國興發榮華賢連過潤貞謀詒聖節禮傳雲儉綱臺灣門鹽鄉濃讚灘縣東龍巖連陽蔣贛廣壯區萬澤達開運繼啟輝業鴻書詩義學鳳飛漢陽寧樂誠實銀錦繡蘭聯駿傑偉壯強煥顯揚聲譽勳績銘鐘鑄鎮紀維統緒續紹經緯綸順應時際會風載養氣憲規準繩衛護輔贊濟愛豐穀倉積餘廳廟孫來從進舉選貴壽謙讓純潔麗'
const SIMP = '观则树宝锡晋庆习温头寮胜钦远长国兴发荣华贤连过润贞谋诒圣节礼传云俭纲台湾门盐乡浓赞滩县东龙岩连阳蒋赣广壮区万泽达开运继启辉业鸿书诗义学凤飞汉阳宁乐诚实银锦绣兰联骏杰伟壮强焕显扬声誉勋绩铭钟铸镇纪维统绪续绍经纬纶顺应时际会风载养气宪规准绳卫护辅赞济爱丰谷仓积余厅庙孙来从进举选贵寿谦让纯洁丽'

const forms = new Map([['峯','峰'],['迴','回']])
const tradArr = Array.from(TRAD)
const simpArr = Array.from(SIMP)
for (let i = 0; i < tradArr.length && i < simpArr.length; i++) {
  forms.set(tradArr[i], simpArr[i])
}

export function normalizeText(value = '') {
  return Array.from(String(value).replace(/[\s，。、,.;；·\-—/]+/gu, ''), ch => forms.get(ch) || ch).join('')
}

export function matchesPerson(person, query) {
  return [person.name, ...(person.aliases || [])].some(name => normalizeText(name).includes(normalizeText(query)))
}

export function poemIndex(chars = [''], query = '') {
  if (!query || !Array.isArray(chars) || chars.length === 0) return -1
  return normalizeText(chars.join('')).indexOf(normalizeText(query))
}

// 查找两套字辈之间的最长连续重合子串（用于跨省同宗字辈比对，仅作寻根核谱线索）
export function findSharedPoemRuns(poemA = [], poemB = [], minLen = 2) {
  const a = normalizeText(Array.isArray(poemA) ? poemA.join('') : String(poemA || ''))
  const b = normalizeText(Array.isArray(poemB) ? poemB.join('') : String(poemB || ''))
  if (a.length < minLen || b.length < minLen) return []
  const hits = []
  const seen = new Set()
  for (let i = 0; i <= a.length - minLen; i++) {
    let len = 0
    while (i + len < a.length) {
      const sub = a.slice(i, i + len + 1)
      if (b.includes(sub)) {
        len++
      } else {
        break
      }
    }
    if (len >= minLen) {
      const sub = a.slice(i, i + len)
      if (!seen.has(sub)) {
        // 避免被已收录的更长父串覆盖
        if (!hits.some(h => h.text.includes(sub))) {
          seen.add(sub)
          hits.push({ text: sub, indexInB: b.indexOf(sub), length: len })
        }
      }
      i += len - 1
    }
  }
  return hits.sort((x, y) => y.length - x.length)
}
