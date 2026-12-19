import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import { relatives, validateFamily, type Family, type Kind } from '../kinship.js'
import { matchesPerson } from '../search.js'
import db from '../../data/people/people.json'

const field = 'rounded-lg border border-borderc bg-canvas p-2 min-w-0 w-full text-sm'
const action = 'inline-flex min-h-[40px] items-center justify-center rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white transition hover:opacity-95'
const initial = db as Family

export function FamilyTree({villageId}: {villageId?:string}) {
  const {villages,isLocalEditable} = useApp()
  const [family,setFamily] = useState(initial)
  const [draft,setDraft] = useState<Family|null>(null)
  const [message,setMessage] = useState('')
  const [query,setQuery] = useState('')
  const [selected,setSelected] = useState('')
  const [busy,setBusy] = useState(false)
  const local = family.people.filter(p=>!villageId || p.villageId===villageId || p.relatedVillageId===villageId)
  const matches = local.filter(p=>matchesPerson(p,query))
  const focus = family.people.find(p=>p.id===selected) || matches.find(p=>p.villageId===villageId) || matches[0]
  if(villageId && !local.length) return null

  async function save(){
    if(!draft || busy) return
    setBusy(true)
    try {
      validateFamily(draft,new Set(villages.map(v=>v.id)))
      const res = await fetch('/api/local-data/family',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({previous:family,family:draft})})
      const data = await res.json()
      if(!res.ok || !data.ok) throw Error(data.error)
      setFamily(draft); setDraft(null); setMessage('已保存人物与关系'); setSelected(''); setQuery('')
    } catch(e){setMessage(e instanceof Error?e.message:'保存失败')}
    finally{setBusy(false)}
  }
  const links = focus ? relatives(family,focus.id) : []
  return <section id="family" className="anchor-section exhibit-card my-5 rounded-2xl p-4 sm:p-6">
    <h2 className="font-serif text-xl font-bold">人物世系</h2>
    <p className="my-2 text-sm text-ink-muted">选中人物可切换视角。代距以当前人物为准，空缺代次不推定姓名。关联村档也收录上游线索，不代表本人定居于此。</p>
    {!villageId && <input className={field} placeholder="查姓名或别称，如秉习、念五" value={query}
      onChange={e=>{setQuery(e.target.value);setSelected('')}}/>}
    <div className="my-3 flex flex-wrap gap-2">{matches.map(p=><button key={p.id} aria-pressed={focus?.id===p.id}
      className={focus?.id===p.id?action:'min-h-[40px] rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink transition hover:border-accent'} onClick={()=>setSelected(p.id)}>{p.name}</button>)}</div>
    {focus ? <>
      <div className="rounded-xl bg-canvas p-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <b className="font-serif text-xl text-ink">{focus.name}</b>
          <Link to={'/villages/'+focus.villageId} className="text-sm text-accent underline">{villages.find(v=>v.id===focus.villageId)?.name}</Link>
        </div>
        {focus.role && <p className="mt-2 text-sm font-medium text-accent">{focus.role}</p>}
        <p className="my-1">{focus.note}</p>
        <small>{focus.url ? <a className="text-accent underline" href={focus.url} target="_blank" rel="noreferrer">{focus.source} ↗</a> : focus.source} · {focus.status}</small>
        {focus.routeUrl && <a className="mt-2 block text-sm text-accent underline" href={focus.routeUrl} target="_blank" rel="noreferrer">迁徙出处 · 23魔方（二手条目） ↗</a>}
        {focus.relatedVillageId && <Link className="mt-2 block text-sm text-accent" to={'/villages/'+focus.relatedVillageId+'#family'}>相关村档 · {villages.find(v=>v.id===focus.relatedVillageId)?.name} ›</Link>}
      </div>
      <div className="ml-4 border-l-2 border-borderc pl-4">
      {links.map(r=><div key={r.person.id} className="py-3">
        {Math.abs(r.gap)===3 && <div className="mb-2 text-sm text-ink-muted">{r.gap>0?'下一代 → 下两代':'上一代 → 上两代'} · 两代名讳待核</div>}
        <button type="button" className="min-h-[44px] w-full rounded-xl border border-borderc bg-canvas px-3.5 py-2.5 text-left text-sm text-accent transition hover:border-accent sm:w-auto" onClick={()=>setSelected(r.person.id)}>
          {r.role}　<b>{r.person.name}</b> ›</button>
        <p className="mt-1 text-xs text-ink-muted">{r.source} · {r.status}</p>
      </div>)}
      {!links.length && <p>尚无亲属关系记录。</p>}
      </div>
    </>:<p>未找到相关人物。</p>}
    {isLocalEditable && !villageId && !draft && <button className={action} onClick={()=>{setDraft(structuredClone(family));setMessage('')}}>维护人物与关系</button>}
    {draft && <fieldset disabled={busy} className="mt-4 space-y-4">
      <legend>人物档案 · 请勿录入在世村民的敏感信息</legend>
      {draft.people.map((p,i)=><div className="grid gap-2 border-t border-borderc pt-3 sm:grid-cols-2" key={p.id}>
        <select aria-label="所属村落" className={field} value={p.villageId} onChange={e=>{p.villageId=e.target.value;setDraft({...draft})}}>
          {villages.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
        {(['name','note','source','status'] as const).map((k,n)=><label key={k}>{['姓名','人物说明','来源','核实状态'][n]}
          <input className={field} value={p[k]} onChange={e=>{p[k]=e.target.value;setDraft({...draft})}}/></label>)}
        <button disabled={draft.relations.some(r=>[r.from,r.to].includes(p.id))} className="disabled:opacity-40"
          onClick={()=>{draft.people.splice(i,1);setDraft({...draft})}}>移除未关联人物</button>
      </div>)}
      <button className={action} onClick={()=>{draft.people.push({id:crypto.randomUUID(),name:'',note:'',villageId:villages[0].id,source:'',status:'待核'});setDraft({...draft})}}>新增人物</button>
      <h3>亲属关系 · 从左到右读取</h3>
      {draft.relations.map((r,i)=><div key={i} className="grid gap-2 sm:grid-cols-3">
        {(['from','kind','to'] as const).map(k=>k==='kind'?
          <select key={k} className={field} aria-label="关系" value={r.kind} onChange={e=>{r.kind=e.target.value as Kind;setDraft({...draft})}}>
            <option value="fatherSon">的儿子是</option><option value="brothers">的兄弟是</option><option value="greatGrandson">的曾孙是</option></select>:
          <select key={k} className={field} aria-label={k==='from'?'起点':'亲属'} value={r[k]} onChange={e=>{r[k]=e.target.value;setDraft({...draft})}}>
            {draft.people.map(p=><option key={p.id} value={p.id}>{p.name} · {villages.find(v=>v.id===p.villageId)?.name}</option>)}</select>)}
        {(['source','status'] as const).map(k=><label key={k}>{k==='source'?'关系来源':'核实状态'}<input className={field} value={r[k]} onChange={e=>{r[k]=e.target.value;setDraft({...draft})}}/></label>)}
        <button onClick={()=>{draft.relations.splice(i,1);setDraft({...draft})}}>移除关系</button>
      </div>)}
      <div className="flex flex-wrap gap-3">
        <button className={action} disabled={draft.people.length<2} onClick={()=>{draft.relations.push({from:draft.people[0].id,to:draft.people[1].id,kind:'fatherSon',source:'',status:'待核'});setDraft({...draft})}}>新增关系</button>
        <button className={action} onClick={save}>保存人物与关系</button>
        <button onClick={()=>{setDraft(null);setMessage('')}}>取消</button>
      </div>
    </fieldset>}
    <p role="status">{message}</p>
  </section>
}
