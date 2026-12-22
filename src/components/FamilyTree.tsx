import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, GitBranch, ListTree, Search, Users, X } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { relatives, validateFamily, type Family, type Kind } from '../kinship.js'
import { matchesPerson } from '../search.js'
import { FamilyTreeGraph } from './FamilyTreeGraph'
import db from '../../data/people/people.json'

const field = 'rounded-lg border border-borderc bg-canvas p-2 min-w-0 w-full text-sm'
const action = 'inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition hover:opacity-95'
const initial = db as Family

const WANYILANG_IDS = [
  'wen-qianbalang',
  'wen-wanyilang',
  'wen-wanerlang',
  'wen-wansilang',
  'wen-wanwulang',
  'wen-baiyilang',
  'wen-baierlang',
  'wen-baisanlang',
  'wen-run-14',
  'wen-xian-dgw',
  'wen-chong-wwj',
  'wen-fu-wx',
  'wen-hua-tp',
  'wen-duan-qt',
  'wen-zheng-dgw',
  'wen-zongzhou',
  'wen-zongkui',
  'wen-zongxu',
  'wen-zongyue',
  'wen-zongxun',
  'wen-zongjiu',
  'wen-zongang',
  'wen-zongxuan',
  'wen-zongmao',
  'bingxi',
  'guangong',
  'guanjing',
  'guanchang',
  'yilin',
]

const HAKKA_ROOT_IDS = [
  'wen-tongbao',
  'wen-xun-sc',
  'wen-yuangao',
  'wen-junquan',
  'wen-linwulang',
  'wen-wuerlang-15',
  'wen-shiliulang-16',
  'wen-wulang-17',
  'wen-shisanlang-18',
  'wen-sanwulang-19',
  'wen-shiyilang-bl',
  'wen-shisilang-20',
  'wen-sanliulang-nd',
  'wen-sanwulang-21',
  'wen-shijiulang-22',
  'wen-sanjiulang-byk',
  'wen-nianliulang-23',
  'wen-wuqilang-24',
  'wen-baiwulang-wp',
  'wen-bailiulang-hf',
  'wen-baiqilang-25',
  'wen-liangshan',
  'wen-ziliang-xn',
  'wen-zijun-xn',
  'wen-guihe',
  'wen-dayilang-wh',
  'wen-liangzheng-ml',
]

const PERSON_GROUPS: Array<{ id: string; label: string; defaultFocus?: string; match: (id: string) => boolean }> = [
  {
    id: 'wanyilang',
    label: '万一郎—新丰—清远',
    defaultFocus: 'wen-wanyilang',
    match: id => WANYILANG_IDS.includes(id),
  },
  {
    id: 'hakka_jiulang',
    label: '石城—上杭九郎—粤东客家',
    defaultFocus: 'wen-junquan',
    match: id => HAKKA_ROOT_IDS.includes(id),
  },
  { id: 'all', label: '全部人物', defaultFocus: 'wen-wanyilang', match: () => true },
  {
    id: 'tang',
    label: '盛唐三公与左山八世碑',
    defaultFocus: 'wen-daya',
    match: id => ['wen-junyou', 'wen-daya', 'wen-yanbo', 'wen-dayou', 'wen-zhen', 'wen-ting', 'wen-wuyin', 'wen-jinchong', 'wen-renli', 'wen-jingqian', 'wen-ji', 'wen-miao', 'wen-zao', 'wen-xun-tang'].includes(id),
  },
  {
    id: 'jin',
    label: '东晋南渡·郭家山墓志',
    defaultFocus: 'wen-qiao',
    match: id => ['wen-gong', 'wen-dan', 'wen-qiao', 'wen-fangzhi', 'wen-shizhi'].includes(id),
  },
  {
    id: 'lingnan',
    label: '广府鹤山与清远诸支',
    defaultFocus: 'wen-wenning',
    match: id => ['wen-wenning', 'wen-zhongfu', 'wen-zhongdian', 'wen-zhongmei', 'wen-nangang', 'wen-zhaoji', 'wen-jiulang'].includes(id),
  },
  {
    id: 'ganzhe',
    label: '赣南宁都与浙南碗窑',
    defaultFocus: 'wen-ruzhang',
    match: id => ['wen-ruzhang', 'wen-rugui', 'wen-ruyu', 'wen-rujin', 'wen-tianxing', 'wen-dazhu', 'wen-zhongzhang', 'wen-yuanmiao', 'wen-yuanfa', 'wen-yuanpan'].includes(id),
  },
  {
    id: 'national',
    label: '渡台·关中·巴蜀·京华',
    defaultFocus: 'wen-zanbao',
    match: id => ['wen-zanbao', 'wen-dazhan', 'wen-xingzhai', 'wen-chun', 'wen-jiaxiang', 'wen-keru', 'wen-rushi', 'wen-su', 'wen-yuanning'].includes(id),
  },
]

export function FamilyTree({ villageId }: { villageId?: string }) {
  const { villages, isLocalEditable } = useApp()
  const [searchParams] = useSearchParams()
  const [family, setFamily] = useState(initial)
  const [draft, setDraft] = useState<Family | null>(null)
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [groupId, setGroupId] = useState('wanyilang')
  const [selected, setSelected] = useState(villageId ? '' : 'wen-wanyilang')
  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree')
  const [busy, setBusy] = useState(false)

  // 支持从首页「寻根智能匹配」通过 ?person=<id>#family 直达指定先祖并展开对应世系树
  useEffect(() => {
    if (villageId) return
    const paramPerson = searchParams.get('person')
    if (!paramPerson) return
    const exists = family.people.some(p => p.id === paramPerson)
    if (!exists) return
    const targetGroup = PERSON_GROUPS.find(g => g.id !== 'all' && g.match(paramPerson))
    if (targetGroup) setGroupId(targetGroup.id)
    setSelected(paramPerson)
    setViewMode('tree')
    const timer = window.setTimeout(() => {
      document.getElementById('family')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [searchParams, villageId, family.people])

  const villageById = useMemo(() => new Map(villages.map(v => [v.id, v])), [villages])
  const villageNameById = useMemo(
    () => new Map(villages.map(v => [v.id, v.name])),
    [villages]
  )

  const local = useMemo(
    () => family.people.filter(p => !villageId || p.villageId === villageId || p.relatedVillageId === villageId),
    [family.people, villageId]
  )

  const currentGroup = useMemo(
    () => PERSON_GROUPS.find(g => g.id === groupId) || PERSON_GROUPS[0],
    [groupId]
  )

  const matches = useMemo(
    () =>
      local.filter(p => {
        if (!villageId && !query.trim() && !currentGroup.match(p.id)) return false
        return !query.trim() || matchesPerson(p, query)
      }),
    [local, villageId, query, currentGroup]
  )

  const focus =
    family.people.find(p => p.id === selected) ||
    matches.find(p => p.villageId === villageId) ||
    matches.find(p => p.id === currentGroup.defaultFocus) ||
    matches[0] ||
    local[0]

  if (villageId && !local.length) return null

  async function save() {
    if (!draft || busy) return
    setBusy(true)
    try {
      validateFamily(draft, new Set(villages.map(v => v.id)))
      const res = await fetch('/api/local-data/family', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ previous: family, family: draft }),
      })
      const data = await res.json()
      if (!res.ok || !data.ok) throw Error(data.error)
      setFamily(draft)
      setDraft(null)
      setMessage('已保存人物与关系')
      setSelected('')
      setQuery('')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '保存失败')
    } finally {
      setBusy(false)
    }
  }

  const links = focus ? relatives(family, focus.id) : []
  const elders = links.filter(r => r.gap < 0)
  const peers = links.filter(r => r.gap === 0)
  const descendants = links.filter(r => r.gap > 0)
  const focusVillage = focus ? villageById.get(focus.villageId) : undefined
  const relatedVillage = focus?.relatedVillageId ? villageById.get(focus.relatedVillageId) : undefined

  const renderRelativeGroup = (title: string, items: typeof links) =>
    items.length > 0 && (
      <div className="space-y-2">
        <div className="text-[11px] font-semibold tracking-wider text-ink-muted">{title}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map(r => (
            <button
              key={r.person.id}
              type="button"
              onClick={() => setSelected(r.person.id)}
              className="flex min-h-[48px] flex-col items-start justify-center rounded-xl border border-borderc bg-canvas px-3.5 py-2.5 text-left transition hover:border-accent"
            >
              {Math.abs(r.gap) === 3 && (
                <span className="mb-1 text-[11px] text-ink-muted">
                  {r.gap > 0 ? '隔两代（中间两代名讳待核）' : '上溯三代（中间两代名讳待核）'}
                </span>
              )}
              <div className="flex w-full items-center justify-between gap-2 text-sm">
                <span>
                  <span className="mr-1.5 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent">
                    {r.role}
                  </span>
                  <b className="font-serif text-ink">{r.person.name}</b>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
              </div>
              <span className="mt-1 line-clamp-1 text-[11px] text-ink-muted">
                {r.source} · {r.status}
              </span>
            </button>
          ))}
        </div>
      </div>
    )

  return (
    <section id="family" className="anchor-section exhibit-card my-5 min-w-0 overflow-hidden rounded-2xl p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
            <Users className="h-5 w-5 shrink-0 text-accent" />
            <span>
              {villageId
                ? `本村实证人物世系（关联 ${local.length} 人）`
                : `全国温氏实证人物世系（${local.length} 人 / ${family.relations.length} 条关系）`}
            </span>
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
            支持可视化族谱树交互漫游与直系血脉高亮。空缺代次绝不推定姓名，每条世系均附族谱原页书影、金石墓志、正史或地方志出处。
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
          {/* 视图切换：树形世系图 vs 关系卡片 */}
          <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('tree')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === 'tree'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>世系树图</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === 'cards'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              <span>亲属卡片</span>
            </button>
          </div>

          {!villageId && (
            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                className="w-full rounded-lg border border-borderc bg-canvas py-1.5 pl-9 pr-8 text-xs text-ink focus:border-accent focus:outline-none sm:text-sm"
                placeholder="查先祖姓名，如：九郎、万一郎、温同保、温良善"
                value={query}
                onChange={e => {
                  setQuery(e.target.value)
                  setSelected('')
                }}
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空人物搜索"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {!villageId && !query.trim() && (
        <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {PERSON_GROUPS.map(g => {
            const count = local.filter(p => g.match(p.id)).length
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setGroupId(g.id)
                  setSelected(g.defaultFocus || '')
                }}
                className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                  groupId === g.id
                    ? 'border-accent bg-accent text-white shadow-sm'
                    : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                }`}
              >
                {g.label}（{count}）
              </button>
            )
          })}
        </div>
      )}

      <div className="no-scrollbar my-3 flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:gap-2 sm:overflow-visible">
        {matches.map(p => (
          <button
            key={p.id}
            type="button"
            aria-pressed={focus?.id === p.id}
            className={
              focus?.id === p.id
                ? 'inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg bg-accent px-2.5 py-1 text-xs font-medium text-white shadow-sm transition sm:px-3 sm:text-sm'
                : 'inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas px-2.5 py-1 text-xs text-ink transition hover:border-accent hover:text-accent sm:px-3 sm:text-sm'
            }
            onClick={() => setSelected(p.id)}
          >
            {p.name}
          </button>
        ))}
      </div>

      {focus ? (
        <div className="space-y-4">
          {/* 可视化交互式世系树图 */}
          {viewMode === 'tree' && (
            <FamilyTreeGraph
              family={family}
              focusId={focus.id}
              onSelect={id => setSelected(id)}
              highlightVillageId={villageId}
              villageNameById={villageNameById}
            />
          )}

          {/* 当前选中先祖详情卡 */}
          <div className="min-w-0 rounded-xl border border-borderc bg-canvas/80 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <b className="font-serif text-xl text-ink">{focus.name}</b>
                {focus.aliases && focus.aliases.length > 0 && (
                  <span className="text-xs text-ink-muted">字号/别称：{focus.aliases.join('、')}</span>
                )}
              </div>
              {focusVillage && (
                <Link
                  to={'/villages/' + focus.villageId}
                  className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent hover:underline"
                >
                  <span className="truncate">
                    {focusVillage.regionPath?.[0]?.replace(/省|市|壮族自治区|自治区|特别行政区/g, '')} · {focusVillage.name}
                  </span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </Link>
              )}
            </div>
            {focus.role && <p className="mt-2 text-xs font-medium text-accent sm:text-sm">{focus.role}</p>}
            <p className="mt-1.5 break-words text-sm leading-relaxed text-ink">{focus.note}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-borderc pt-2 text-xs text-ink-muted">
              <span className="break-words">
                出处：
                {focus.url ? (
                  <a className="text-accent underline" href={focus.url} target="_blank" rel="noreferrer">
                    {focus.source} ↗
                  </a>
                ) : (
                  focus.source
                )}
              </span>
              <span className="rounded-full border border-borderc bg-surface px-2 py-0.5 text-[11px]">
                {focus.status}
              </span>
            </div>
            {focus.routeUrl && (
              <a
                className="mt-2 block text-xs text-accent underline"
                href={focus.routeUrl}
                target="_blank"
                rel="noreferrer"
              >
                迁徙出处 · 23魔方（二手条目） ↗
              </a>
            )}
            {relatedVillage && (
              <Link
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                to={'/villages/' + focus.relatedVillageId + '#family'}
              >
                <span>关联村档 · {relatedVillage.name}</span>
                <ArrowRight className="h-3 w-3 shrink-0" />
              </Link>
            )}
          </div>

          {/* 亲属卡片模式或直接亲属快捷导航 */}
          {viewMode === 'cards' && (
            <div className="space-y-3 border-l-2 border-accent/40 pl-3.5 sm:ml-2 sm:pl-4">
              {renderRelativeGroup('上辈直系（点击上溯）', elders)}
              {renderRelativeGroup('同辈兄弟（点击切换）', peers)}
              {renderRelativeGroup('下辈直系（点击下延）', descendants)}
              {!links.length && (
                <p className="py-1 text-xs text-ink-muted">
                  当前人物暂未建立直接亲属连线（跨代世次未明者严守原则不予强行挂接）。
                </p>
              )}
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-borderc bg-canvas p-5 text-center text-sm text-ink-muted">
          未找到与「{query}」匹配的人物记录。
        </p>
      )}

      {isLocalEditable && !villageId && !draft && (
        <div className="mt-4">
          <button className={action} onClick={() => { setDraft(structuredClone(family)); setMessage('') }}>
            维护人物与关系
          </button>
        </div>
      )}

      {draft && (
        <fieldset disabled={busy} className="mt-4 space-y-4">
          <legend>人物档案 · 请勿录入在世村民的敏感信息</legend>
          {draft.people.map((p, i) => (
            <div className="grid gap-2 border-t border-borderc pt-3 sm:grid-cols-2" key={p.id}>
              <select
                aria-label="所属村落"
                className={field}
                value={p.villageId}
                onChange={e => {
                  p.villageId = e.target.value
                  setDraft({ ...draft })
                }}
              >
                {villages.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
              {(['name', 'note', 'source', 'status'] as const).map((k, n) => (
                <label key={k}>
                  {['姓名', '人物说明', '来源', '核实状态'][n]}
                  <input
                    className={field}
                    value={p[k]}
                    onChange={e => {
                      p[k] = e.target.value
                      setDraft({ ...draft })
                    }}
                  />
                </label>
              ))}
              <button
                disabled={draft.relations.some(r => [r.from, r.to].includes(p.id))}
                className="disabled:opacity-40"
                onClick={() => {
                  draft.people.splice(i, 1)
                  setDraft({ ...draft })
                }}
              >
                移除未关联人物
              </button>
            </div>
          ))}
          <button
            className={action}
            onClick={() => {
              draft.people.push({
                id: crypto.randomUUID(),
                name: '',
                note: '',
                villageId: villages[0].id,
                source: '',
                status: '待核',
              })
              setDraft({ ...draft })
            }}
          >
            新增人物
          </button>
          <h3>亲属关系 · 从左到右读取</h3>
          {draft.relations.map((r, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-3">
              {(['from', 'kind', 'to'] as const).map(k =>
                k === 'kind' ? (
                  <select
                    key={k}
                    className={field}
                    aria-label="关系"
                    value={r.kind}
                    onChange={e => {
                      r.kind = e.target.value as Kind
                      setDraft({ ...draft })
                    }}
                  >
                    <option value="fatherSon">的儿子是</option>
                    <option value="brothers">的兄弟是</option>
                    <option value="greatGrandson">的曾孙是</option>
                  </select>
                ) : (
                  <select
                    key={k}
                    className={field}
                    aria-label={k === 'from' ? '起点' : '亲属'}
                    value={r[k]}
                    onChange={e => {
                      r[k] = e.target.value
                      setDraft({ ...draft })
                    }}
                  >
                    {draft.people.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {villages.find(v => v.id === p.villageId)?.name}
                      </option>
                    ))}
                  </select>
                )
              )}
              {(['source', 'status'] as const).map(k => (
                <label key={k}>
                  {k === 'source' ? '关系来源' : '核实状态'}
                  <input
                    className={field}
                    value={r[k]}
                    onChange={e => {
                      r[k] = e.target.value
                      setDraft({ ...draft })
                    }}
                  />
                </label>
              ))}
              <button
                onClick={() => {
                  draft.relations.splice(i, 1)
                  setDraft({ ...draft })
                }}
              >
                移除关系
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            <button
              className={action}
              disabled={draft.people.length < 2}
              onClick={() => {
                draft.relations.push({
                  from: draft.people[0].id,
                  to: draft.people[1].id,
                  kind: 'fatherSon',
                  source: '',
                  status: '待核',
                })
                setDraft({ ...draft })
              }}
            >
              新增关系
            </button>
            <button className={action} onClick={save}>
              保存人物与关系
            </button>
            <button onClick={() => { setDraft(null); setMessage('') }}>取消</button>
          </div>
        </fieldset>
      )}
      {message && <p role="status" className="mt-2 text-xs text-accent">{message}</p>}
    </section>
  )
}
