import fs from 'node:fs'
import path from 'node:path'
import { coverage } from '../../../src/coverage.js'

// GB/T 2260 省级两位行政区划代码，用于国家地名信息库精准限定省份检索
export const PROVINCE_CODES = {
  '北京市': '11', '天津市': '12', '河北省': '13', '山西省': '14', '内蒙古自治区': '15',
  '辽宁省': '21', '吉林省': '22', '黑龙江省': '23', '上海市': '31', '江苏省': '32',
  '浙江省': '33', '安徽省': '34', '福建省': '35', '江西省': '36', '山东省': '37',
  '河南省': '41', '湖北省': '42', '湖南省': '43', '广东省': '44', '广西壮族自治区': '45',
  '海南省': '46', '重庆市': '50', '四川省': '51', '贵州省': '52', '云南省': '53',
  '西藏自治区': '54', '陕西省': '61', '甘肃省': '62', '青海省': '63', '宁夏回族自治区': '64',
  '新疆维吾尔自治区': '65', '台湾省': '71', '香港特别行政区': '81', '澳门特别行政区': '82',
}

// P5 分阶段批次划分（对应 DEV_PLAN P5.1 - P5.5）
export const P5_BATCHES = {
  'p5.1': {
    label: 'P5.1 华南客家核心（粤/闽/赣非宁都/桂）',
    provinces: ['广东省', '福建省', '江西省', '广西壮族自治区'],
    excludeNingduGroup: true,
  },
  'p5.2': {
    label: 'P5.2 华北中原渊源（鲁/豫/晋/冀）',
    provinces: ['山东省', '河南省', '山西省', '河北省'],
  },
  'p5.3': {
    label: 'P5.3 巴蜀湖广华东（川/渝/湘/鄂/浙/苏/皖）',
    provinces: ['四川省', '重庆市', '湖南省', '湖北省', '浙江省', '江苏省', '安徽省'],
  },
  'p5.4': {
    label: 'P5.4 西北西南东北边疆港澳台琼沪（其余 19 省区市）',
    provinces: [
      '陕西省', '甘肃省', '云南省', '贵州省', '辽宁省', '吉林省', '黑龙江省',
      '北京市', '天津市', '内蒙古自治区', '青海省', '宁夏回族自治区', '新疆维吾尔自治区',
      '西藏自治区', '台湾省', '香港特别行政区', '澳门特别行政区', '海南省', '上海市',
    ],
  },
  'p5.5': {
    label: 'P5.5 江西宁都小组专题补全',
    provinces: ['江西省'],
    onlyNingduGroup: true,
  },
}

// 假阳性拦截词：严格过滤非温姓相关的热词、自然地名与企业名
const FALSE_POSITIVE_RE = /(温泉|温塘|温水|温室|温度|温差|温带|保温|恒温|低温|高温|温氏股份|温氏食品|温氏集团|温州医学院|温州市人民政府|温江区人民政府)/

export function isLikelyFalsePositive(text, villageName = '') {
  if (!text) return false
  // 若村名本身不含「温泉/温塘/温水」，但正文几乎都在讲温泉或温氏股份，则判定假阳性
  const clean = String(text)
  if (!/温泉|温塘|温水/.test(villageName) && /温氏股份|温氏食品|温泉度假|温泉旅游/.test(clean)) {
    return true
  }
  if (FALSE_POSITIVE_RE.test(clean) && !/(温姓|温氏|姓温|温公|温家|温屋|温村|温庄)/.test(clean)) {
    return true
  }
  return false
}

export function walkVillageFiles(dir = 'data/villages', out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walkVillageFiles(full, out)
    else if (ent.name.endsWith('.json')) out.push(full)
  }
  return out.sort()
}

export function loadAllVillages() {
  const files = walkVillageFiles()
  const items = []
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
    const arr = Array.isArray(raw) ? raw : [raw]
    for (let index = 0; index < arr.length; index++) {
      const v = arr[index]
      if (!v || !v.id) continue
      items.push({
        file,
        index,
        isArray: Array.isArray(raw),
        village: v,
        province: v.regionPath?.[0] || v.province || '',
        city: v.regionPath?.[1] || v.city || '',
        district: v.regionPath?.[2] || v.district || '',
        town: v.regionPath?.[3] || v.town || '',
        coverage: coverage(v),
      })
    }
  }
  return items
}

export function isRealText(val) {
  if (!val || typeof val !== 'string') return false
  const t = val.trim()
  if (t.length < 2) return false
  if (/^(待考|待查|待补|待核|未载|不详|暂无|未见|未查到|无记录|—|-|\/|未知)/.test(t)) return false
  if (/待进一步|暂未查到|尚未查得|未见记载|暂缺|待实地|有待/.test(t)) return false
  return true
}

export function isThinVillage(entry) {
  const v = entry.village
  const h = v.ancestralHall || {}
  const l = v.lineage || {}
  const hallStr = h.shrineName || h.hallName || ''
  const hasSpecHall = isRealText(hallStr) && hallStr.trim() !== '太原堂'
  const hasFounder = isRealText(l.founder)
  const hasPoem = Array.isArray(l.generationPoem) ? l.generationPoem.length > 0 : isRealText(l.generationPoem)
  const hasMca = (v.findings || []).some(f => /dmfw\.mca\.gov\.cn/.test(f.url || ''))
  return (!hasSpecHall && !hasFounder && !hasPoem) || !hasMca || (entry.coverage.score !== null && entry.coverage.score < 30)
}

export function cleanVillageQueryName(v) {
  let name = (v.regionPath?.[4] || v.name || '').trim()
  // 先去掉括号备注，避免中间括号阻断省市县镇前缀剥离
  name = name.replace(/[（(][^）)]*[）)]/g, '').trim()
  // 去掉可能混入的省市县镇前缀（循环剥离防止多层嵌套）
  const prefixes = [v.regionPath?.[0], v.regionPath?.[1], v.regionPath?.[2], v.regionPath?.[3], v.province, v.city, v.district, v.town]
    .filter(p => p && p.length >= 2)
  for (let pass = 0; pass < 3; pass++) {
    for (const part of prefixes) {
      if (name.startsWith(part) && name.length > part.length + 1) {
        name = name.slice(part.length).trim()
      }
    }
  }
  return name
}

/**
 * 为“行政村+自然村”复合名（如“光明村温家屯”“中伦村温家洞”）提取末段自然村名作为备用查询词
 */
export function extractHamletTail(cleanName) {
  const m = cleanName.match(/^.+?(?:村民委员会|村委会|社区|行政村|村)(.+)$/)
  if (!m) return ''
  const tail = m[1].replace(/(自然村|村民小组|村组|小组|组)$/, '').trim()
  return tail.length >= 2 ? tail : ''
}

export function stripSettlementSuffix(name) {
  return name
    .replace(/(村民委员会|居民委员会|社区居委会|村民小组|自然村|村委会|行政村|村组|社区|大队)$/, '')
    .replace(/(村|屯|庄|寨|塆|湾|洼|沟|坡|坪|坝|坊|屋|厝)$/, (m, _g, offset, str) => {
      // 保留至少 2 个汉字，避免把“温村”删成单字“温”
      return offset >= 2 ? '' : m
    })
    .trim()
}

export function filterEntries(entries, opts = {}) {
  let list = entries.filter(e => e.coverage.score !== null) // 跳过普查入口/文物线索

  if (opts.batch) {
    const b = P5_BATCHES[opts.batch.toLowerCase()]
    if (!b) throw new Error(`未知批次: ${opts.batch}（可选: ${Object.keys(P5_BATCHES).join(', ')}）`)
    list = list.filter(e => {
      if (!b.provinces.includes(e.province)) return false
      const isNdGroup = e.district === '宁都县' && e.village.verificationStatus === 'clue'
      if (b.excludeNingduGroup && isNdGroup) return false
      if (b.onlyNingduGroup && !isNdGroup) return false
      return true
    })
  }

  if (opts.province) {
    const keys = opts.province.split(',').map(s => s.trim()).filter(Boolean)
    list = list.filter(e => keys.some(k => e.province.includes(k)))
  }

  if (opts.city) {
    list = list.filter(e => e.city.includes(opts.city))
  }

  if (opts.onlyZero) {
    list = list.filter(e => e.coverage.score === 0)
  } else if (opts.onlyThin) {
    list = list.filter(e => isThinVillage(e))
  }

  if (opts.skipHasMca) {
    list = list.filter(e => !(e.village.findings || []).some(f => /dmfw\.mca\.gov\.cn/.test(f.url || '')))
  }

  // 优先处理缺料多、坐标精度低、尚未查过国家地名库的行政村/聚落
  list.sort((a, b) => {
    const sa = (a.coverage.score ?? 100) + (a.village.coordinates?.precision === 'exact' ? 15 : 0)
    const sb = (b.coverage.score ?? 100) + (b.village.coordinates?.precision === 'exact' ? 15 : 0)
    return sa - sb || a.village.id.localeCompare(b.village.id)
  })

  if (opts.sample && opts.sample > 0) {
    // 跨省份均匀抽样（优先大陆可查国家地名库的省份，兼顾南北方代表）
    const byProv = new Map()
    for (const e of list) {
      if (!byProv.has(e.province)) byProv.set(e.province, [])
      byProv.get(e.province).push(e)
    }
    const provs = [...byProv.keys()].sort((a, b) => byProv.get(b).length - byProv.get(a).length)
    const picked = []
    let round = 0
    while (picked.length < opts.sample) {
      let added = false
      for (const p of provs) {
        const arr = byProv.get(p)
        if (round < arr.length) {
          picked.push(arr[round])
          added = true
          if (picked.length >= opts.sample) break
        }
      }
      if (!added) break
      round++
    }
    return picked
  }

  if (opts.limit && opts.limit > 0) {
    return list.slice(0, opts.limit)
  }
  return list
}

export function loadEnvFile(envPath = '.env.enrich') {
  const env = { ...process.env }
  if (!fs.existsSync(envPath)) return env
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq <= 0) continue
    const k = t.slice(0, eq).trim()
    let v = t.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (!env[k]) env[k] = v
  }
  return env
}
