import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Crosshair,
  Download,
  GitBranch,
  Maximize2,
  Minimize2,
  Scan,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import type { Family, Person } from '../kinship.js'
import type { ExportMode } from '../utils/exportDiagramPng'

const GraphExportModal = lazy(() =>
  import('./GraphExportModal').then(m => ({ default: m.GraphExportModal }))
)

interface FamilyTreeGraphProps {
  family: Family
  focusId: string
  onSelect: (personId: string) => void
  highlightVillageId?: string
  villageNameById: Map<string, string>
}

interface LayoutNode {
  person: Person
  x: number
  y: number
  gen: number
  rowIndex: number
  isRoot: boolean
  shortMeta: string
}

interface LayoutEdge {
  id: string
  from: LayoutNode
  to: LayoutNode
  kind: 'fatherSon' | 'greatGrandson' | 'brothers'
  source: string
  status: string
}

interface TreeLayout {
  nodes: LayoutNode[]
  edges: LayoutEdge[]
  brotherBridges: Array<{ id: string; left: LayoutNode; right: LayoutNode }>
  rowGens: number[]
  rowLabels: string[]
  width: number
  height: number
  componentIds: Set<string>
}

const NODE_W = 176
const NODE_H = 70
const GAP_X = 18
const ROW_STEP_Y = 116
const PAD_X = 36
const PAD_Y = 30
const GUTTER_W = 76

const JIULANG_20GEN_LABELS: Record<number, string> = {
  0: '十三世',
  1: '十四世',
  2: '十五世',
  3: '十六世',
  4: '十七世',
  5: '十八世',
  6: '十九世',
  7: '二十世',
  8: '二十一世',
  9: '二十二世',
  10: '二十三世',
  11: '二十四世',
  12: '二十五世',
  13: '二十六世',
  14: '二十七世',
  15: '二十八世',
  16: '二十九世',
  17: '三十世',
  18: '三十一世',
  19: '三十二世',
}

function extractShortMeta(person: Person, villageName?: string): string {
  const role = person.role || ''
  // 优先提取「·」后的精炼落籍地/身份短语
  const parts = role.split('·').map(s => s.trim()).filter(Boolean)
  if (parts.length >= 2) {
    const tail = parts[parts.length - 1]
    if (tail.length <= 16) return tail
    return tail.slice(0, 15) + '…'
  }
  if (role) return role.length <= 16 ? role : role.slice(0, 15) + '…'
  if (villageName) return villageName.length <= 14 ? villageName : villageName.slice(0, 13) + '…'
  return person.status
}

function buildTreeLayout(
  family: Family,
  focusId: string,
  villageNameById: Map<string, string>
): TreeLayout {
  const peopleById = new Map(family.people.map(p => [p.id, p]))
  const orderById = new Map(family.people.map((p, idx) => [p.id, idx]))

  // 1. 找出包含 focusId 的整个连通分量
  const undirected = new Map<string, Array<{ to: string; delta: number }>>()
  for (const p of family.people) undirected.set(p.id, [])
  for (const r of family.relations) {
    const delta = r.kind === 'fatherSon' ? 1 : r.kind === 'greatGrandson' ? 3 : 0
    undirected.get(r.from)?.push({ to: r.to, delta })
    undirected.get(r.to)?.push({ to: r.from, delta: -delta })
  }

  const componentIds = new Set<string>()
  const genMap = new Map<string, number>()
  if (peopleById.has(focusId)) {
    componentIds.add(focusId)
    genMap.set(focusId, 0)
    const queue = [focusId]
    while (queue.length) {
      const cur = queue.shift()!
      const curGen = genMap.get(cur) ?? 0
      for (const edge of undirected.get(cur) ?? []) {
        if (!componentIds.has(edge.to)) {
          componentIds.add(edge.to)
          genMap.set(edge.to, curGen + edge.delta)
          queue.push(edge.to)
        }
      }
    }
  }

  // 归一化世代数，使最老一代为 0
  let minGen = Infinity
  for (const g of genMap.values()) {
    if (g < minGen) minGen = g
  }
  if (!Number.isFinite(minGen)) minGen = 0
  for (const [id, g] of genMap.entries()) {
    genMap.set(id, g - minGen)
  }

  // 压缩空世代行（例如 0, 1, 3 -> 行 0, 1, 2），但保留原始 gen 差值用于虚线标注
  const uniqueGens = [...new Set(genMap.values())].sort((a, b) => a - b)
  const genToRow = new Map(uniqueGens.map((g, idx) => [g, idx]))

  // 2. 构建父子/曾孙有向树结构
  const childrenMap = new Map<string, Array<{ to: string; kind: 'fatherSon' | 'greatGrandson'; source: string; status: string }>>()
  const hasParent = new Set<string>()
  for (const id of componentIds) childrenMap.set(id, [])

  const compRelations = family.relations.filter(
    r => componentIds.has(r.from) && componentIds.has(r.to)
  )

  for (const r of compRelations) {
    if (r.kind === 'fatherSon' || r.kind === 'greatGrandson') {
      childrenMap.get(r.from)?.push({
        to: r.to,
        kind: r.kind,
        source: r.source,
        status: r.status,
      })
      hasParent.add(r.to)
    }
  }

  // 子节点按原始录入顺序排序（长子→次子→三子…），同时把 greatGrandson 放到最右侧视觉更清晰
  for (const [, list] of childrenMap) {
    list.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'fatherSon' ? -1 : 1
      return (orderById.get(a.to) ?? 0) - (orderById.get(b.to) ?? 0)
    })
  }

  const roots = [...componentIds]
    .filter(id => !hasParent.has(id))
    .sort((a, b) => {
      const ga = genMap.get(a) ?? 0
      const gb = genMap.get(b) ?? 0
      if (ga !== gb) return ga - gb
      return (orderById.get(a) ?? 0) - (orderById.get(b) ?? 0)
    })

  // 3. 按世代行轮廓紧凑排布（Reingold-Tilford 行级轮廓压缩）：
  // 同一世代行绝不重叠，不同世代行无冲突分支自动紧致拼合，消除多层长树多余横向留白
  const slotStep = NODE_W + GAP_X
  const slotPos = new Map<string, number>()

  interface SubtreeLayout {
    ids: string[]
    leftContour: Map<number, number>
    rightContour: Map<number, number>
    rootX: number
  }

  const visitedSubtree = new Set<string>()
  function layoutSubtree(id: string): SubtreeLayout {
    visitedSubtree.add(id)
    const row = genToRow.get(genMap.get(id) ?? 0) ?? 0
    const kids = (childrenMap.get(id) ?? []).filter(k => !visitedSubtree.has(k.to))

    if (!kids.length) {
      slotPos.set(id, 0)
      return {
        ids: [id],
        leftContour: new Map([[row, 0]]),
        rightContour: new Map([[row, 0]]),
        rootX: 0,
      }
    }

    const subs = kids.map(k => layoutSubtree(k.to))
    const mergedIds: string[] = [...subs[0].ids]
    const mergedLeft = new Map(subs[0].leftContour)
    const mergedRight = new Map(subs[0].rightContour)
    const childRootXs: number[] = [subs[0].rootX]

    for (let i = 1; i < subs.length; i++) {
      const sub = subs[i]
      let shift = -Infinity
      for (const [r, subLeftX] of sub.leftContour.entries()) {
        const prevRightX = mergedRight.get(r)
        if (prevRightX !== undefined) {
          shift = Math.max(shift, prevRightX + 1.0 - subLeftX)
        }
      }
      // 若两个兄弟子树跨越的世代行完全无交集，按前一个兄弟节点右侧顺排
      if (!Number.isFinite(shift)) {
        shift = childRootXs[i - 1] + 1.0 - sub.rootX
      } else {
        shift = Math.max(shift, childRootXs[i - 1] + 1.0 - sub.rootX)
      }

      for (const nid of sub.ids) {
        slotPos.set(nid, (slotPos.get(nid) ?? 0) + shift)
        mergedIds.push(nid)
      }
      for (const [r, lx] of sub.leftContour.entries()) {
        const shifted = lx + shift
        const cur = mergedLeft.get(r)
        if (cur === undefined || shifted < cur) mergedLeft.set(r, shifted)
      }
      for (const [r, rx] of sub.rightContour.entries()) {
        const shifted = rx + shift
        const cur = mergedRight.get(r)
        if (cur === undefined || shifted > cur) mergedRight.set(r, shifted)
      }
      childRootXs.push(sub.rootX + shift)
    }

    const parentX = (childRootXs[0] + childRootXs[childRootXs.length - 1]) / 2
    slotPos.set(id, parentX)
    mergedIds.push(id)
    mergedLeft.set(row, parentX)
    mergedRight.set(row, parentX)

    return {
      ids: mergedIds,
      leftContour: mergedLeft,
      rightContour: mergedRight,
      rootX: parentX,
    }
  }

  const rootSubs = roots.filter(rId => !visitedSubtree.has(rId)).map(rId => layoutSubtree(rId))
  if (rootSubs.length > 1) {
    const mergedRight = new Map(rootSubs[0].rightContour)
    let prevRootX = rootSubs[0].rootX
    for (let i = 1; i < rootSubs.length; i++) {
      const sub = rootSubs[i]
      let shift = -Infinity
      for (const [r, subLeftX] of sub.leftContour.entries()) {
        const prevRightX = mergedRight.get(r)
        if (prevRightX !== undefined) {
          shift = Math.max(shift, prevRightX + 1.15 - subLeftX)
        }
      }
      if (!Number.isFinite(shift)) shift = prevRootX + 1.15 - sub.rootX
      for (const nid of sub.ids) {
        slotPos.set(nid, (slotPos.get(nid) ?? 0) + shift)
      }
      for (const [r, rx] of sub.rightContour.entries()) {
        const shifted = rx + shift
        const cur = mergedRight.get(r)
        if (cur === undefined || shifted > cur) mergedRight.set(r, shifted)
      }
      prevRootX = sub.rootX + shift
    }
  }

  let minSlot = Infinity
  for (const s of slotPos.values()) {
    if (s < minSlot) minSlot = s
  }
  if (!Number.isFinite(minSlot)) minSlot = 0

  const nodeMap = new Map<string, LayoutNode>()
  for (const id of componentIds) {
    const person = peopleById.get(id)!
    const gen = genMap.get(id) ?? 0
    const rowIndex = genToRow.get(gen) ?? 0
    const normalizedSlot = (slotPos.get(id) ?? 0) - minSlot
    const x = GUTTER_W + PAD_X + (normalizedSlot + 0.5) * slotStep
    const y = PAD_Y + rowIndex * ROW_STEP_Y + NODE_H / 2
    nodeMap.set(id, {
      person,
      x,
      y,
      gen,
      rowIndex,
      isRoot: !hasParent.has(id),
      shortMeta: extractShortMeta(person, villageNameById.get(person.villageId)),
    })
  }

  const nodes = [...nodeMap.values()]
  const edges: LayoutEdge[] = []
  for (const r of compRelations) {
    if (r.kind === 'fatherSon' || r.kind === 'greatGrandson') {
      const from = nodeMap.get(r.from)
      const to = nodeMap.get(r.to)
      if (from && to) {
        edges.push({
          id: `${r.from}->${r.to}`,
          from,
          to,
          kind: r.kind,
          source: r.source,
          status: r.status,
        })
      }
    }
  }

  // 针对无共同父亲的纯同辈兄弟图（如宁都温氏四房），补绘顶部同辈连线
  const brotherBridges: Array<{ id: string; left: LayoutNode; right: LayoutNode }> = []
  for (const r of compRelations) {
    if (r.kind === 'brothers' && !hasParent.has(r.from) && !hasParent.has(r.to)) {
      const a = nodeMap.get(r.from)
      const b = nodeMap.get(r.to)
      if (a && b) {
        const [left, right] = a.x <= b.x ? [a, b] : [b, a]
        brotherBridges.push({ id: `bro-${left.person.id}-${right.person.id}`, left, right })
      }
    }
  }

  const isJiulangSuperTree = componentIds.has('wen-junquan') && componentIds.has('wen-wanyilang')
  const isBingxiTree = componentIds.has('bingxi')
  const rowLabels = uniqueGens.map(g => {
    if (isJiulangSuperTree && JIULANG_20GEN_LABELS[g]) return JIULANG_20GEN_LABELS[g]
    if (isBingxiTree) {
      if (g === 0) return '始祖一世'
      if (g === 1) return '二世三房'
      if (g === 3) return '四世曾孙'
    }
    return `第 ${g + 1} 代`
  })

  const maxX = nodes.reduce((m, n) => Math.max(m, n.x + NODE_W / 2), GUTTER_W + 300)
  const maxY = nodes.reduce((m, n) => Math.max(m, n.y + NODE_H / 2), 140)

  return {
    nodes,
    edges,
    brotherBridges,
    rowGens: uniqueGens,
    rowLabels,
    width: Math.ceil(maxX + PAD_X),
    height: Math.ceil(maxY + PAD_Y + (brotherBridges.length ? 16 : 0)),
    componentIds,
  }
}

function getLineageHighlightSet(family: Family, focusId: string): {
  ancestors: Set<string>
  descendants: Set<string>
} {
  const ancestors = new Set<string>()
  const descendants = new Set<string>()

  // 向上溯祖
  const upQueue = [focusId]
  while (upQueue.length) {
    const cur = upQueue.shift()!
    for (const r of family.relations) {
      if ((r.kind === 'fatherSon' || r.kind === 'greatGrandson') && r.to === cur && !ancestors.has(r.from)) {
        ancestors.add(r.from)
        upQueue.push(r.from)
      }
    }
  }

  // 向下延嗣
  const downQueue = [focusId]
  while (downQueue.length) {
    const cur = downQueue.shift()!
    for (const r of family.relations) {
      if ((r.kind === 'fatherSon' || r.kind === 'greatGrandson') && r.from === cur && !descendants.has(r.to)) {
        descendants.add(r.to)
        downQueue.push(r.to)
      }
    }
  }

  return { ancestors, descendants }
}

function elbowPath(x1: number, y1: number, x2: number, y2: number, midY: number): string {
  if (Math.abs(x1 - x2) < 1) {
    return `M ${x1} ${y1} L ${x2} ${y2}`
  }
  const r = Math.min(10, Math.abs(x2 - x1) / 2, Math.abs(midY - y1) / 2, Math.abs(y2 - midY) / 2)
  const dir = x2 > x1 ? 1 : -1
  return [
    `M ${x1} ${y1}`,
    `L ${x1} ${midY - r}`,
    `Q ${x1} ${midY} ${x1 + dir * r} ${midY}`,
    `L ${x2 - dir * r} ${midY}`,
    `Q ${x2} ${midY} ${x2} ${midY + r}`,
    `L ${x2} ${y2}`,
  ].join(' ')
}

export function FamilyTreeGraph({
  family,
  focusId,
  onSelect,
  highlightVillageId,
  villageNameById,
}: FamilyTreeGraphProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const dragStateRef = useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    scrollLeft: number
    scrollTop: number
  }>({ active: false, moved: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 })

  const { theme } = useApp()
  const [scale, setScale] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const layout = useMemo(
    () => buildTreeLayout(family, focusId, villageNameById),
    [family, focusId, villageNameById]
  )

  const { ancestors, descendants } = useMemo(
    () => getLineageHighlightSet(family, focusId),
    [family, focusId]
  )

  const focusNode = useMemo(
    () => layout.nodes.find(n => n.person.id === focusId),
    [layout.nodes, focusId]
  )

  const centerOnFocus = useCallback(
    (targetScale = scale, smooth = true) => {
      const vp = viewportRef.current
      if (!vp || !focusNode) return
      const targetLeft = Math.max(0, focusNode.x * targetScale - vp.clientWidth / 2)
      const targetTop = Math.max(0, focusNode.y * targetScale - vp.clientHeight / 2)
      vp.scrollTo({
        left: targetLeft,
        top: targetTop,
        behavior: smooth ? 'smooth' : 'auto',
      })
    },
    [focusNode, scale]
  )

  const fitToViewport = useCallback(() => {
    const vp = viewportRef.current
    if (!vp) return
    const availW = Math.max(280, vp.clientWidth - 20)
    const next = Math.max(0.45, Math.min(1, Number((availW / layout.width).toFixed(2))))
    setScale(next)
    window.requestAnimationFrame(() => {
      vp.scrollTo({ left: 0, top: 0, behavior: 'smooth' })
    })
  }, [layout.width])

  // 切换焦点人物时，自动居中定位当前先祖节点
  useEffect(() => {
    const timer = window.setTimeout(() => centerOnFocus(scale, true), 40)
    return () => window.clearTimeout(timer)
  }, [focusId, isFullscreen]) // eslint-disable-line react-hooks/exhaustive-deps

  // 全屏时锁定背景滚动并支持 Esc 退出
  useEffect(() => {
    if (!isFullscreen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isFullscreen])

  // 鼠标拖拽平移画布（触屏保留原生顺滑滚动）
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const vp = viewportRef.current
    if (!vp) return
    dragStateRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: vp.scrollLeft,
      scrollTop: vp.scrollTop,
    }
    setIsDragging(true)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current
    const vp = viewportRef.current
    if (!st.active || !vp) return
    const dx = e.clientX - st.startX
    const dy = e.clientY - st.startY
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) st.moved = true
    vp.scrollLeft = st.scrollLeft - dx
    vp.scrollTop = st.scrollTop - dy
  }

  const endDrag = () => {
    dragStateRef.current.active = false
    setIsDragging(false)
  }

  // 同脉衔接提示（不编造空缺代次，提供一键跳转）
  const bridgeBanner = useMemo(() => {
    if (layout.componentIds.has('wen-junquan') && layout.componentIds.has('wen-wanyilang')) {
      return {
        text: '据《太原温氏族谱》原页实录：十三世上杭一世祖温均全（少九郎公）至三十二世温政公九子共二十世四十二人已全链贯通（含博罗、宁都、白玉窠、武平、海丰、永定河头、翁源、新丰、清远、增城等支）。',
        actions: [
          ...(focusId !== 'wen-junquan'
            ? [{ label: '定位 13世：上杭一世 温均全', id: 'wen-junquan' }]
            : []),
          ...(focusId !== 'wen-wanyilang'
            ? [{ label: '定位 27世：入粤始祖 温万一郎公', id: 'wen-wanyilang' }]
            : []),
          { label: '上溯石城温坊：温同保公', id: 'wen-tongbao' },
          { label: '分支：清远定安 秉習公三大房', id: 'bingxi' },
        ],
      }
    }
    if (layout.componentIds.has('bingxi')) {
      return {
        text: '据《井头寮村文稿》记：秉習公原籍新丰遥田定公围，系万一郎公第11世孙（与佛冈水头仓边温宗昂支系同源平行分支；中间世次待核老谱）。',
        actions: [{ label: '上溯源流：查看 上杭九郎公→万一郎公 二十世总脉树', id: 'wen-wanyilang' }],
      }
    }
    if (focusId === 'wen-tongbao') {
      return {
        text: '温同保公（847—921）为唐末五代江西石城温坊总始祖，宋代裔孙温均全（少九郎公）自石城温坊迁福建上杭开基（因各谱世次略有异说，严守原则不强行画父子连线）。',
        actions: [{ label: '下接迁闽入粤主脉：上杭九郎公 温均全 → 万一郎公世系树', id: 'wen-junquan' }],
      }
    }
    if (layout.componentIds.has('wen-dazhu') && !layout.componentIds.has('wen-zhongzhang')) {
      return {
        text: '瑞安碗窑大珠公一脉下传至五世温仲章公，分迁泰顺坑兜与福鼎林家山（中间三、四世待核全谱）。',
        actions: [{ label: '下接五世：查看 温仲章公 分支世系树', id: 'wen-zhongzhang' }],
      }
    }
    if (layout.componentIds.has('wen-zhongzhang') && !layout.componentIds.has('wen-dazhu')) {
      return {
        text: '温仲章公为瑞安碗窑大珠公五世孙。',
        actions: [{ label: '上溯始迁：查看 温天兴 → 温大珠 世系', id: 'wen-dazhu' }],
      }
    }
    if (layout.componentIds.has('wen-tingyun')) {
      return {
        text: '《旧唐书·温庭筠传》明载晚唐花间词祖温庭筠为虞恭公温彦博裔孙（中间世次正史未载，严守原则不强行填补）。',
        actions: [{ label: '上溯先祖：查看 盛唐一门三公 · 温彦博世系树', id: 'wen-yanbo' }],
      }
    }
    if (layout.componentIds.has('wen-junyou')) {
      return {
        text: '济源左山九世金石链由《温佶神道碑》与 1997 年出土《温邈墓志铭》铁证归属温大雅房下；晚唐温庭筠一门系温彦博裔孙（中间世次待考）。',
        actions: [
          { label: '查看晚唐温庭筠一门', id: 'wen-tingyun' },
          { label: '查看东晋温峤郭家山墓志链', id: 'wen-qiao' },
        ],
      }
    }
    return null
  }, [layout.componentIds, focusId])

  const treeTitle = useMemo(() => {
    if (layout.componentIds.has('wen-junquan') && layout.componentIds.has('wen-wanyilang')) {
      return '上杭九郎公（温均全）→ 万一郎公 · 闽粤二十世连续世系树'
    }
    if (layout.componentIds.has('bingxi')) return '秉習公 · 清远龙塘定安三大房世系树'
    if (layout.componentIds.has('wen-liangshan')) return '梅县石坑—兴宁四大派 · 温良善公支脉世系树'
    if (layout.componentIds.has('wen-guihe')) return '五华古长乐温氏大宗 · 温贵和公五世实证世系树'
    if (layout.componentIds.has('wen-junyou')) return '盛唐一门三公 · 太原温裕至济源左山十世金石世系树'
    if (layout.componentIds.has('wen-tingyun')) return '晚唐花间词祖 · 温庭筠 / 温庭皓 / 温宪一门世系'
    if (layout.componentIds.has('wen-qiao')) return '东晋始安忠武公温峤 · 郭家山墓志五世世系树'
    if (layout.componentIds.has('wen-wenning')) return '宋南雄知州温文宁 · 岭南广府支脉世系树'
    if (layout.componentIds.has('wen-ruzhang')) return '江西宁都温氏四房 · 虔化令温誗父子五人谱系'
    if (layout.componentIds.has('wen-fuan-pn')) return '普宁高埔新峰敦睦堂 · 温福安公四房世系树'
    if (layout.componentIds.has('wen-zhonghe-mx')) return '梅县松口大塘 · 温仲和翰林与温靖侯父子世系'
    if (layout.componentIds.has('wen-shizhen-xl')) return '揭西京溪园新寮 · 温世镇与温世铭胞兄弟世系'
    if (layout.componentIds.has('wen-zhongzhang')) return '浙南瑞安碗窑五至六世 · 温仲章公世系树'
    if (layout.componentIds.has('wen-dazhu')) return '浙南瑞安碗窑始迁祖 · 温天兴—温大珠世系'
    if (layout.componentIds.has('wen-zanbao')) return '粤东梅县渡台屏东—美浓 · 温赞宝父子世系'
    if (layout.componentIds.has('wen-zicheng-hy')) return '四川成都华阳明代五世科举望族 · 温子成至礼部尚书温仁和世系树'
    if (layout.componentIds.has('wen-tiancai-hg')) return '湖北旧黄冈（今武汉新洲凤凰）清河堂 · 温天才三大房世系树'
    if (layout.componentIds.has('wen-chenxun-zx')) return '江西石城迁湖南资兴东冲 · 温臣逊—温甫鼐父子世系'
    if (layout.componentIds.has('wen-jingyu-ly')) return '广东梅县迁湖南浏阳金龟山 · 温景玉—温振彩父子世系'
    if (layout.componentIds.has('wen-youpen-lp')) return '重庆梁山（梁平）清代贞寿坊 · 温友湓—温于濬父子世系'
    if (layout.componentIds.has('wen-daokai-tw')) return '台湾新竹峨眉竹东太原堂 · 温道开—「温五德」六人世系树'
    if (layout.componentIds.has('wen-hanyang-hk')) return '香港大埔樟树滩开基双房 · 温汉杨父子世系树'
    if (layout.componentIds.has('wen-jiaqi-hk')) return '香港沙头角担水坑—榕树凹—西贡 · 温嘉琦三代世系树'
    if (layout.componentIds.has('wen-jinwang-sk')) return '梅县松口车田下南洋雅加达 · 温晋旺—温学润父子世系'
    return `${focusNode?.person.name || '先祖'} · 独立实录档案`
  }, [layout.componentIds, focusNode])

  const scaledW = Math.round(layout.width * scale)
  const scaledH = Math.round(layout.height * scale)

  const buildExportSpec = useCallback(
    () => ({
      width: layout.width,
      height: layout.height,
      nodeW: NODE_W,
      nodeH: NODE_H,
      rowStepY: ROW_STEP_Y,
      padY: PAD_Y,
      rowLabels: layout.rowLabels,
      nodes: layout.nodes.map(n => ({
        id: n.person.id,
        name: n.person.name,
        shortMeta: n.shortMeta,
        x: n.x,
        y: n.y,
        rowIndex: n.rowIndex,
        isFocus: n.person.id === focusId,
        isInLineage: ancestors.has(n.person.id) || descendants.has(n.person.id),
        isCurrentVillage:
          !!highlightVillageId &&
          (n.person.villageId === highlightVillageId ||
            n.person.relatedVillageId === highlightVillageId),
        genLabel: layout.rowLabels[n.rowIndex] || '',
      })),
      edges: layout.edges.map(edge => ({
        fromX: edge.from.x,
        fromY: edge.from.y,
        toX: edge.to.x,
        toY: edge.to.y,
        kind: edge.kind,
        isActive:
          (edge.from.person.id === focusId && descendants.has(edge.to.person.id)) ||
          (edge.to.person.id === focusId && ancestors.has(edge.from.person.id)) ||
          (ancestors.has(edge.from.person.id) && ancestors.has(edge.to.person.id)) ||
          (descendants.has(edge.from.person.id) && descendants.has(edge.to.person.id)),
      })),
      brotherBridges: layout.brotherBridges.map(b => ({
        leftX: b.left.x,
        leftY: b.left.y,
        rightX: b.right.x,
        rightY: b.right.y,
      })),
    }),
    [layout, focusId, ancestors, descendants, highlightVillageId]
  )

  const handleRenderTreePng = useCallback(
    async (mode: ExportMode) => {
      const { renderFamilyTreePosterPng } = await import('../utils/exportDiagramPng')
      const shareUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/lineage?person=${encodeURIComponent(focusId)}#family`
          : 'https://www.wenxing.wiki/lineage#family'

      return renderFamilyTreePosterPng(buildExportSpec(), {
        title: treeTitle,
        subtitle: `共 ${layout.nodes.length} 位实证先祖 · ${layout.rowGens.length} 世 · 当前高亮：${focusNode?.person.name || ''}`,
        shareUrl,
        theme,
        mode,
        badgeText: '实证世系树图',
      })
    },
    [buildExportSpec, focusId, layout.nodes.length, layout.rowGens.length, theme, treeTitle, focusNode]
  )

  const handleRenderTreeSvg = useCallback(async () => {
    const { renderFamilyTreeSvg } = await import('../utils/exportDiagramPng')
    return renderFamilyTreeSvg(buildExportSpec(), {
      title: treeTitle,
      subtitle: `共 ${layout.nodes.length} 位实证先祖 · ${layout.rowGens.length} 世 · 当前高亮：${focusNode?.person.name || ''}`,
      theme,
    })
  }, [buildExportSpec, layout.nodes.length, layout.rowGens.length, theme, treeTitle, focusNode])

  const content = (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-canvas p-3 sm:p-5'
          : 'overflow-hidden rounded-xl border border-borderc bg-canvas/70'
      }
    >
      {/* 顶部标题与缩放/全屏工具栏 */}
      <div className="flex flex-col gap-2.5 border-b border-borderc bg-surface/90 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink sm:text-sm">
            <GitBranch className="h-4 w-4 shrink-0 text-accent" />
            <span className="font-serif leading-snug">{treeTitle}</span>
            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent">
              {layout.nodes.length} 人 · {layout.rowGens.length} 世
            </span>
          </div>
          <p className="mt-0.5 text-2xs leading-relaxed text-ink-muted">
            点击任意节点切换人物并高亮直系血脉，支持左右滑动、拖拽平移与缩放。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <button
            type="button"
            title="缩小"
            aria-label="缩小族谱树"
            onClick={() => setScale(s => Math.max(0.45, Number((s - 0.15).toFixed(2))))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent hover:text-accent"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[44px] text-center text-2xs font-medium tabular-nums text-ink-muted">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            title="放大"
            aria-label="放大族谱树"
            onClick={() => setScale(s => Math.min(1.4, Number((s + 0.15).toFixed(2))))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent hover:text-accent"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="居中当前选中人物"
            onClick={() => centerOnFocus(scale, true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-borderc bg-canvas px-2 text-xs text-ink transition hover:border-accent hover:text-accent"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">居中</span>
          </button>
          {layout.width > 500 && (
            <button
              type="button"
              title="适配全图宽度"
              onClick={fitToViewport}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-borderc bg-canvas px-2 text-xs text-ink transition hover:border-accent hover:text-accent"
            >
              <Scan className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">全览</span>
            </button>
          )}
          <button
            type="button"
            title="导出高清 PNG 世系树图并分享"
            onClick={() => setExportOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            <span>导出/分享</span>
          </button>
          <button
            type="button"
            title={isFullscreen ? '退出全屏' : '全屏查看世系树'}
            onClick={() => setIsFullscreen(v => !v)}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-borderc bg-canvas px-2 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{isFullscreen ? '退出全屏' : '全屏'}</span>
          </button>
        </div>
      </div>

      {/* 可拖拽/滚动的世系树画布 */}
      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className={`relative overflow-auto select-none ${
          isFullscreen ? 'flex-1' : 'max-h-[460px] sm:max-h-[540px]'
        } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--border-color) 65%, transparent) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <div
          className="relative mx-auto"
          style={{
            width: Math.max(scaledW, 300),
            height: Math.max(scaledH, 130),
          }}
        >
          <div
            className="relative origin-top-left"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${scale})`,
            }}
          >
            {/* 世代标尺横线与左侧标签 */}
            {layout.rowLabels.map((label, idx) => {
              const rowY = PAD_Y + idx * ROW_STEP_Y + NODE_H / 2
              return (
                <div
                  key={`${label}-${idx}`}
                  className="pointer-events-none absolute left-0 right-0 flex items-center"
                  style={{ top: rowY - 12 }}
                >
                  <div className="ml-2 flex w-[64px] shrink-0 items-center justify-center rounded-md border border-borderc/80 bg-surface/90 px-1.5 py-0.5 text-2xs font-semibold tracking-wider text-ink-muted shadow-sm">
                    {label}
                  </div>
                  <div className="ml-2 h-px flex-1 border-t border-dashed border-borderc/60" />
                </div>
              )
            })}

            {/* SVG 血脉连线层 */}
            <svg
              width={layout.width}
              height={layout.height}
              className="pointer-events-none absolute inset-0 overflow-visible"
              aria-hidden="true"
            >
              {/* 纯同辈兄弟顶桥（如宁都四房） */}
              {layout.brotherBridges.map(b => {
                const topY = b.left.y - NODE_H / 2 - 14
                const path = `M ${b.left.x} ${b.left.y - NODE_H / 2} L ${b.left.x} ${topY} L ${b.right.x} ${topY} L ${b.right.x} ${b.right.y - NODE_H / 2}`
                return (
                  <path
                    key={b.id}
                    d={path}
                    fill="none"
                    stroke="var(--accent)"
                    strokeOpacity={0.55}
                    strokeWidth={1.6}
                    strokeDasharray="4 3"
                  />
                )
              })}

              {/* 父子 / 曾孙连线 */}
              {layout.edges.map(edge => {
                const isOnActivePath =
                  (edge.from.person.id === focusId && descendants.has(edge.to.person.id)) ||
                  (edge.to.person.id === focusId && ancestors.has(edge.from.person.id)) ||
                  (ancestors.has(edge.from.person.id) && ancestors.has(edge.to.person.id)) ||
                  (descendants.has(edge.from.person.id) && descendants.has(edge.to.person.id))

                const x1 = edge.from.x
                const y1 = edge.from.y + NODE_H / 2
                const x2 = edge.to.x
                const y2 = edge.to.y - NODE_H / 2
                const midY = y1 + (ROW_STEP_Y - NODE_H) * 0.48
                const d = elbowPath(x1, y1, x2, y2, midY)

                return (
                  <g key={edge.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={isOnActivePath ? 'var(--accent)' : 'var(--border-color)'}
                      strokeWidth={isOnActivePath ? 2.4 : 1.5}
                      strokeDasharray={edge.kind === 'greatGrandson' ? '5 4' : undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {edge.kind === 'greatGrandson' && (
                      <g transform={`translate(${x2}, ${(y1 + y2) / 2})`}>
                        <rect
                          x={-52}
                          y={-10}
                          width={104}
                          height={20}
                          rx={10}
                          fill="var(--bg-surface)"
                          stroke="var(--accent)"
                          strokeWidth={1}
                          strokeDasharray="3 2"
                        />
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={11}
                          fill="var(--accent)"
                          fontWeight={600}
                        >
                          曾孙·隔两代待核
                        </text>
                      </g>
                    )}
                  </g>
                )
              })}
            </svg>

            {/* 先祖卡片节点层 */}
            {layout.nodes.map(node => {
              const p = node.person
              const isFocus = p.id === focusId
              const isInLineage = ancestors.has(p.id) || descendants.has(p.id)
              const isCurrentVillage =
                !!highlightVillageId &&
                (p.villageId === highlightVillageId || p.relatedVillageId === highlightVillageId)

              return (
                <button
                  key={p.id}
                  type="button"
                  title={[p.name, layout.rowLabels[node.rowIndex], node.shortMeta].filter(Boolean).join(' · ')}
                  onClick={() => {
                    if (dragStateRef.current.moved) return
                    onSelect(p.id)
                  }}
                  style={{
                    left: node.x - NODE_W / 2,
                    top: node.y - NODE_H / 2,
                    width: NODE_W,
                    height: NODE_H,
                  }}
                  className={`group absolute flex flex-col justify-between rounded-xl border px-2.5 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${
                    isFocus
                      ? 'z-20 border-accent bg-accent-soft/90 shadow-md ring-2 ring-accent/35'
                      : isInLineage
                        ? 'z-10 border-accent/60 bg-surface shadow-sm hover:border-accent'
                        : 'z-10 border-borderc bg-surface/95 hover:border-accent/70 hover:shadow-sm'
                  }`}
                >
                  {/* 世次 / 本村标记做成压在上边框的小签，把整行宽度留给人名，避免「温万一郎公…」被截断 */}
                  {isCurrentVillage ? (
                    <span className="absolute -top-2 right-2 rounded bg-accent px-1.5 py-0.5 text-2xs font-semibold leading-none text-white shadow-sm">
                      本村
                    </span>
                  ) : (
                    <span className="absolute -top-2 right-2 rounded border border-borderc bg-surface px-1.5 py-0.5 text-2xs font-medium leading-none text-ink-muted">
                      {layout.rowLabels[node.rowIndex]}
                    </span>
                  )}
                  <span
                    className={`block truncate font-serif text-[0.8125rem] font-bold leading-snug ${
                      isFocus ? 'text-accent' : 'text-ink group-hover:text-accent'
                    }`}
                  >
                    {p.name}
                  </span>
                  <div className="line-clamp-2 text-2xs leading-tight text-ink-muted">
                    {node.shortMeta}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* 同源支脉衔接栏（严守不伪造空缺代次原则） */}
      {bridgeBanner && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderc bg-surface-muted/60 px-3 py-2 text-xs sm:px-4">
          <span className="leading-relaxed text-ink-muted">{bridgeBanner.text}</span>
          <div className="flex flex-wrap gap-1.5">
            {bridgeBanner.actions.map(act => (
              <button
                key={act.id}
                type="button"
                onClick={() => onSelect(act.id)}
                className="inline-flex items-center rounded-full border border-accent/40 bg-surface px-2.5 py-1 text-2xs font-medium text-accent transition hover:bg-accent hover:text-white"
              >
                {act.label} →
              </button>
            ))}
          </div>
        </div>
      )}
      {exportOpen && (
        <Suspense fallback={null}>
          <GraphExportModal
            open={exportOpen}
            onClose={() => setExportOpen(false)}
            title={treeTitle}
            subtitle={`${layout.nodes.length} 人 · ${layout.rowGens.length} 世`}
            fileName={treeTitle}
            shareUrl={
              typeof window !== 'undefined'
                ? `${window.location.origin}/lineage?person=${encodeURIComponent(focusId)}#family`
                : undefined
            }
            renderPng={handleRenderTreePng}
            renderSvg={handleRenderTreeSvg}
          />
        </Suspense>
      )}
    </div>
  )

  return content
}
