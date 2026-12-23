import { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { BookOpen, FileText, Route, ScrollText, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { PoemLookup } from '../components/PoemLookup';
import { MigrationLookup } from '../components/MigrationLookup';
import { LineageReading } from '../components/LineageReading';
import { RootReport } from '../components/RootReport';
import { normalizeText } from '../search.js';
import { compareSelection } from '../utils/directory.js';
import type { Village } from '../types/wen';

const tabs = [
  ['poem','字辈反查',ScrollText], ['migration','迁徙寻踪',Route],
  ['read','世系对读',BookOpen], ['report','寻根报告',FileText],
] as const;
const blank = {poem:'',founder:'',origin:'',destination:'',notes:''};

export default function RootsPage() {
  useDocumentMeta({title:'温氏寻根 · 查字辈、追迁徙、对读村档',canonicalPath:'/roots'});
  const {villages,loadingVillages,villagesError,refreshVillages,ensureVillageDetail} = useApp();
  const [params,setParams] = useSearchParams();
  const location = useLocation();
  const [clues,setClues] = useState(()=>({...blank,poem:typeof location.state?.poem==='string'?location.state.poem:''}));
  const change = (key:keyof typeof blank,value:string)=>setClues(old=>({...old,[key]:value}));
  const tab = tabs.find(([key])=>key===params.get('tab'))?.[0] || 'poem';
  const selectedKey = params.get('ids') || '';
  const byId = useMemo(()=>new Map(villages.map(v=>[v.id,v])),[villages]);
  const selectedIds = useMemo(()=>[...new Set(selectedKey.split(',').filter(Boolean))].filter(id=>byId.has(id)).slice(0,3),[selectedKey,byId]);
  const [villageQuery,setVillageQuery] = useState('');
  const [retry,setRetry] = useState(0);
  const [details,setDetails] = useState<Village[]>([]);
  const [failed,setFailed] = useState(false);
  const ready = selectedIds.length>0 && details.length===selectedIds.length && details.every((v,i)=>v.id===selectedIds[i]);
  useEffect(()=>{
    let cancelled = false;
    setFailed(false);
    setDetails([]);
    if (selectedIds.length) void Promise.all(selectedIds.map(id=>ensureVillageDetail(id))).then(rows=>{
      if (cancelled) return;
      const full = rows.filter((row):row is Village=>!!row?._detailLoaded);
      if (full.length===selectedIds.length) setDetails(full);
      else setFailed(true);
    }).catch(()=>{ if (!cancelled) setFailed(true); });
    return ()=>{cancelled=true;};
  },[selectedIds,ensureVillageDetail,retry]);
  const select = (ids:string[],next=tab)=>{
    const q = new URLSearchParams({tab:next});
    if (ids.length) q.set('ids',ids.join(','));
    setParams(q,{replace:true});
  };
  const onToggle = (id:string)=>select(compareSelection(selectedIds,id));
  const options = useMemo(()=>{
    const q = normalizeText(villageQuery);
    if (!q) return [];
    return villages.filter(v=>[v.name,...v.regionPath,...v.aliases||[]].some(s=>normalizeText(s).includes(q)))
      .sort((a,b)=>Number(normalizeText(b.name)===q)-Number(normalizeText(a.name)===q)).slice(0,8);
  },[villageQuery,villages]);
  const lookup = {villages,selectedIds,onToggle};
  const reading = tab==='read' || tab==='report';
  if (loadingVillages) return <p role="status" className="p-8 text-center">正在查阅村落名录…</p>;
  if (villagesError) return <p className="p-8 text-center">村档载入失败。<button className="text-accent underline" onClick={()=>void refreshVillages()}>重新载入</button></p>;
  return <div className="mx-auto max-w-6xl px-3 pb-28 pt-6 sm:px-6 sm:pt-9">
    <div className="print-hidden mb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-serif text-2xl font-bold sm:text-3xl">温氏寻根</h1>
        <span className="text-xs text-ink-muted">{villages.length.toLocaleString()} 份村档 · {villages.filter(v=>v.lineage.generationPoem?.length).length} 份含字辈</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-ink-muted">从家里记得的几个辈字或一个旧地名开始。选出候选村档，核对各支的谱文与迁徙记录，再带着报告向长辈求证。</p>
      <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl border border-borderc bg-surface p-1">
        {tabs.map(([key,name,Icon])=><button key={key} type="button" aria-pressed={key===tab} onClick={()=>select(selectedIds,key)}
          className="flex flex-col items-center justify-center gap-1 rounded-lg py-3 text-xs font-medium text-ink-muted aria-pressed:bg-accent aria-pressed:text-white sm:flex-row sm:gap-2 sm:text-sm">
          <Icon size={17}/>{name}
        </button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span role="status" className="py-2 font-medium">已选 {selectedIds.length}/3 村</span>
        {selectedIds.map(id=><button className="inline-flex max-w-full items-center gap-1 rounded-full border border-borderc bg-surface px-3 py-2 text-accent" key={id} onClick={()=>onToggle(id)} aria-label={'移除'+byId.get(id)!.name}>
          <span className="truncate">{byId.get(id)!.name}</span><X size={13} className="shrink-0"/>
        </button>)}
        {!!selectedIds.length && !reading && <button className="rounded-lg bg-accent px-3 py-2 text-white" onClick={()=>select(selectedIds,'read')}>查看对读 →</button>}
        {tab==='read' && ready && <button className="rounded-lg bg-accent px-3 py-2 text-white" onClick={()=>select(selectedIds,'report')}>生成个人报告 →</button>}
        <button className="ml-auto p-2 text-ink-muted underline" onClick={()=>{setVillageQuery('');setClues(blank);select([],'poem');}}>清空本次线索</button>
      </div>
      {reading && selectedIds.length<3 && <div className="mt-2">
        <input className="w-full rounded-lg border border-borderc bg-surface px-3 py-2.5 text-base" type="search" aria-label="按村名添加村档" placeholder="按村名或别名添加村档，如井头寮村" value={villageQuery} onChange={e=>setVillageQuery(e.target.value)}/>
        {villageQuery.trim() && <div className="divide-y divide-borderc rounded-xl bg-surface text-sm">
          {options.length ? options.map(v=><button key={v.id} disabled={selectedIds.includes(v.id)} onClick={()=>{onToggle(v.id);setVillageQuery('');}} className="flex w-full items-center justify-between gap-2 p-3 text-left disabled:opacity-60">
            <span>{v.name}<small className="block text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</small></span>
            <span className="shrink-0 text-accent">{selectedIds.includes(v.id)?'已选':'添加'}</span>
          </button>):<p className="p-3">未找到村档，可改用旧地名或缩短关键词。</p>}
        </div>}
      </div>}
    </div>
    {tab==='poem' && <PoemLookup {...lookup} query={clues.poem} onQuery={q=>change('poem',q)}/>}
    {tab==='migration' && <section className="exhibit-card rounded-xl p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-bold">按人物与迁徙地查找</h2>
        <button className="text-xs text-accent underline" onClick={()=>setClues(old=>({...old,founder:'',origin:'井头寮',destination:'合胜村'}))}>试查井头寮 → 合胜村</button>
      </div>
      <MigrationLookup {...lookup} founder={clues.founder} origin={clues.origin} destination={clues.destination} onChange={change}/>
    </section>}
    {reading && (!selectedIds.length ? <p className="rounded-xl border border-dashed border-borderc p-6 text-center text-sm">请先添加村档。选一村可查本支记载，选两至三村可对读。</p>
      : failed ? <p role="alert">部分详情未能载入，请联网后<button className="p-2 text-accent underline" onClick={()=>setRetry(n=>n+1)}>重试</button></p>
      : !ready ? <p role="status">正在载入考证与原注…</p>
      : tab==='read' ? <LineageReading villages={details}/>
      : <RootReport villages={details} clues={clues} setNotes={notes=>change('notes',notes)}/>)}
  </div>;
}
