import { MigrationStory } from '../components/MigrationStory';
import { RootShare } from '../components/RootShare';
import { OriginMap } from '../components/OriginMap';
import { MigrationTimeline } from '../components/MigrationTimeline';
import { readingPanels, readingPanel } from '../utils/readingPanels.js';
import { RouteGraph } from '../components/RouteGraph';
import { FamilyGraph } from '../components/FamilyGraph';
import { RootWorkspace, type RootSnapshot } from '../components/RootWorkspace';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { AncestorClues } from '../components/AncestorClues';
import { CrossRoutes } from '../components/CrossRoutes';
import { sampleAncestors, sampleRoute } from '../utils/readingSelection.js';
import { SmartLookup } from '../components/SmartLookup';
import { FolderOpen, Compass, BookOpen, FileText, Route, ScrollText, X } from 'lucide-react';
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
  ['smart','智能寻根',Compass], ['poem','字辈反查',ScrollText], ['migration','迁徙寻踪',Route],
  ['read','世系对读',BookOpen], ['report','寻根报告',FileText],
] as const;
const blank = {region:'',keyword:'',poem:'',founder:'',origin:'',destination:'',notes:''};

export default function RootsPage() {
  useDocumentMeta({title:'温氏寻根 · 查字辈、追迁徙、对读村档',canonicalPath:'/roots'});
  const {villages,loadingVillages,villagesError,refreshVillages,ensureVillageDetail} = useApp();
  const [params,setParams] = useSearchParams();
  const location = useLocation();
  const [clues,setClues] = useState(()=>({...blank,region:typeof location.state?.region==='string'?location.state.region:'',keyword:typeof location.state?.keyword==='string'?location.state.keyword:'',poem:typeof location.state?.poem==='string'?location.state.poem:''}));
  const change = (key:keyof typeof blank,value:string)=>setClues(old=>({...old,[key]:value}));
  const tab = tabs.find(([key])=>key===params.get('tab'))?.[0] || (location.state?.poem ? 'poem' : 'smart');
  const panel = readingPanel(params.get('view'))?.[0] || 'records';
  const workspace = params.get('workspace')==='1';
  const controls = useRef<HTMLDivElement>(null);
  const jumpToControls = ()=>{
    controls.current?.focus({preventScroll:true});
    controls.current?.scrollIntoView?.({block:'start',behavior:'instant'});
  };
  const workspaceButton = useRef<HTMLButtonElement>(null);
  const [revision,setRevision] = useState(0);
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
  const select = (ids:string[],next=tab,view=panel,open=false)=>{
    const q = new URLSearchParams({tab:next});
    if (ids.length) q.set('ids',ids.join(','));
    if (view!=='records' && ids.length) q.set('view',view);
    if (open) q.set('workspace','1');
    setParams(q,{replace:true});
    if (workspace !== open || next!==tab) {
      if (workspace && !open) workspaceButton.current?.focus({preventScroll:true});
      controls.current?.scrollIntoView?.({block:'start',behavior:'instant'});
    }
  };
  const onToggle = (id:string)=>select(compareSelection(selectedIds,id),tab,panel,workspace);
  const restore = (snapshot:RootSnapshot)=>{
    setVillageQuery('');
    setClues({...snapshot.clues});
    setRevision(n=>n+1);
    select(snapshot.selectedIds,snapshot.tab,snapshot.panel);
  };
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
  return <div className="roots-page mx-auto min-w-0 max-w-6xl px-3 pb-28 pt-5 sm:px-6 sm:pt-8">
    <div className="print-hidden mb-5">
      <div className="wen-han-album wen-hero-atmosphere overflow-hidden rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-bold tracking-wide text-ink sm:text-3xl">温氏寻根</h1>
            <span
              className="han-stamp han-stamp-square han-stamp-sm hidden sm:inline-grid"
              aria-hidden="true"
            >
              寻根
            </span>
          </div>
          <button ref={workspaceButton} type="button" aria-expanded={workspace} aria-controls="root-workspace"
            onClick={()=>select(selectedIds,tab,panel,!workspace)}
            className="inline-flex items-center gap-2 rounded-lg border border-accent/40 bg-surface px-3 py-2 text-sm font-medium text-accent shadow-sm transition hover:bg-accent-soft aria-expanded:bg-accent aria-expanded:text-white">
            <FolderOpen size={16} aria-hidden/>{workspace?'收起工作台':'寻根工作台'}
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2" aria-hidden="true">
          <span className="h-[2px] w-10 bg-accent" />
          <span className="h-[1px] w-20 bg-borderc" />
        </div>
        <div className="mt-2.5 flex flex-wrap justify-between gap-2">
          <span className="text-xs font-medium text-accent">{villages.length.toLocaleString()} 份村档 · {villages.filter(v=>v.lineage.generationPoem?.length).length} 份含字辈</span>
          <span className="text-xs text-ink-muted">在工作台查看收藏、保存进度和管理待核问题</span>
        </div>
        <p className="mt-2 text-sm leading-6 text-ink-muted">从家里记得的几个辈字或一个旧地名开始。选出候选村档，在世系对读中按年代追踪迁徙，对照共同上游村和人物记载，再带着报告向长辈求证。</p>
      </div>
      <div tabIndex={-1} ref={controls} className="wen-stele-bar mt-4 grid scroll-mt-[calc(var(--header-h)+8px)] grid-cols-5 gap-1 rounded-xl p-1">
        {tabs.map(([key,name,Icon])=><button key={key} type="button" aria-pressed={!workspace && key===tab} onClick={()=>select(selectedIds,key)}
          className="flex flex-col items-center justify-center gap-1 rounded-lg py-3 text-xs font-medium text-ink-muted transition hover:text-accent aria-pressed:bg-accent aria-pressed:text-white aria-pressed:shadow-sm sm:flex-row sm:gap-2 sm:text-sm">
          <Icon size={17}/>{name}
        </button>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span role="status" className="py-2 font-medium">已选 {selectedIds.length}/3 村</span>
        {selectedIds.map(id=><button className="inline-flex max-w-full items-center gap-1 rounded-full border border-borderc bg-surface px-3 py-2 text-accent" key={id} onClick={()=>onToggle(id)} aria-label={'移除'+byId.get(id)!.name}>
          <span className="truncate">{byId.get(id)!.name}</span><X size={13} className="shrink-0"/>
        </button>)}
        {!!selectedIds.length && !reading && !workspace && <button className="hidden rounded-lg bg-accent px-3 py-2 text-white md:block" onClick={()=>select(selectedIds,'read')}>查看对读 →</button>}
        {!workspace && tab==='read' && ready && <button className="hidden rounded-lg bg-accent px-3 py-2 text-white md:block" onClick={()=>select(selectedIds,'report')}>生成个人报告 →</button>}
        {!workspace && <button className="ml-auto p-2 text-ink-muted underline" onClick={()=>{
          if (clues.notes.trim() && !window.confirm('清空本次线索和个人笔记？工作台已保存的进度会保留。')) return;
          setVillageQuery('');setClues(blank);setRevision(n=>n+1);select([],'smart');
        }}>清空本次线索</button>}
      </div>
      {!workspace && reading && !selectedIds.length && <div className="my-3 grid gap-3 sm:grid-cols-2">
        {sampleRoute.every(id=>byId.has(id)) &&
          <button className="rounded-xl border border-borderc bg-surface p-4 text-left text-sm hover:border-accent"
            onClick={()=>select(sampleRoute,'read','routes')}>
            <span className="mb-1 block font-medium text-accent">试读 · 跨村迁徙 →</span>
            定公围与合胜村之间，经过哪座村落？
          </button>}
        {sampleAncestors.every(id=>byId.has(id)) &&
          <button className="rounded-xl border border-borderc bg-surface p-4 text-left text-sm hover:border-accent"
            onClick={()=>select(sampleAncestors,'read','ancestors')}>
            <span className="mb-1 block font-medium text-accent">试读 · 共同祖先线索 →</span>
            合胜村与花街巷村的亲属记载，哪一条仍待核？
          </button>}
      </div>}
      {!workspace && tab==='read' && !selectedIds.length && <div className="flex flex-wrap gap-x-5 text-sm text-accent">
        {sampleAncestors.every(id=>byId.has(id)) && <button className="py-2 underline underline-offset-4" onClick={()=>select(sampleAncestors,'read','origins')}>看两村共同祖源地图 →</button>}
        {sampleRoute.every(id=>byId.has(id)) && <button className="py-2 underline underline-offset-4" onClick={()=>select(sampleRoute,'read','story')}>读定公围至合胜村的迁徙故事 →</button>}
        {sampleRoute.every(id=>byId.has(id)) && <button className="py-2 underline underline-offset-4" onClick={()=>select(sampleRoute,'read','timeline')}>按年代读迁徙记录 →</button>}
      </div>}
      {!workspace && reading && selectedIds.length<3 && <div className="mt-2">
        <input className="w-full rounded-lg border border-borderc bg-surface px-3 py-2.5 text-base" type="search" aria-label="按村名添加村档" placeholder="按村名或别名添加村档，如井头寮村" value={villageQuery} onChange={e=>setVillageQuery(e.target.value)}/>
        {villageQuery.trim() && <div className="divide-y divide-borderc rounded-xl bg-surface text-sm">
          {options.length ? options.map(v=><button key={v.id} disabled={selectedIds.includes(v.id)} onClick={()=>{onToggle(v.id);setVillageQuery('');}} className="flex w-full items-center justify-between gap-2 p-3 text-left disabled:opacity-60">
            <span>{v.name}<small className="block text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</small></span>
            <span className="shrink-0 text-accent">{selectedIds.includes(v.id)?'已选':'添加'}</span>
          </button>):<p className="p-3">未找到村档，可改用旧地名或缩短关键词。</p>}
        </div>}
      </div>}
    </div>
    {!!selectedIds.length && !workspace &&
      <nav aria-label="寻根快捷操作" className="sticky-subbar print-hidden -mx-3 mb-3 flex items-center justify-between gap-1 px-3 py-1 text-xs text-accent sm:-mx-6 sm:px-6 md:hidden">
        <button onClick={jumpToControls} className="px-1 font-medium">已选 {selectedIds.length}/3 · 管理</button>
        <button onClick={()=>select(selectedIds,tab,panel,true)} className="px-2">工作台</button>
        {tab==='read' ?
          <button disabled={!ready} onClick={()=>select(selectedIds,'report')} className="rounded-lg bg-accent px-3 text-white disabled:opacity-50">生成报告</button>
          : <button onClick={()=>select(selectedIds,'read')} className="rounded-lg bg-accent px-3 text-white">{tab==='report'?'返回对读':'查看对读'}</button>}
      </nav>}
    <div id="root-workspace" hidden={!workspace} className="print-hidden">
      {workspace && <RootWorkspace villages={villages} snapshot={{clues,selectedIds,tab,panel}}
        onRestore={restore} onToggle={onToggle} onRead={()=>select(selectedIds,'read')}/>}
    </div>
    <div key={revision} hidden={workspace}>
      {tab==='smart' && <SmartLookup {...lookup} query={clues} onChange={input=>setClues(old=>({...old,...input}))} onRead={()=>select(selectedIds,'read')}/>}
      {tab==='poem' && <PoemLookup {...lookup} query={clues.poem} onQuery={q=>change('poem',q)}/>}
      {tab==='migration' && <section className="exhibit-card rounded-xl p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-lg font-bold">按人物与迁徙地查找</h2>
          <button className="text-xs text-accent underline" onClick={()=>setClues(old=>({...old,founder:'',origin:'井头寮',destination:'合胜村'}))}>试查井头寮 → 合胜村</button>
        </div>
        <MigrationLookup {...lookup} onTrace={ids=>select(ids,'read','routes')} founder={clues.founder} origin={clues.origin} destination={clues.destination} onChange={change}/>
      </section>}
      {reading && ready && <RootShare selected={details} panel={tab==='report'?'report':panel}/>}
      {reading && (!selectedIds.length ? <p className="rounded-xl border border-dashed border-borderc p-6 text-center text-sm">请先添加村档。选一村可查本支记载，选两至三村可对读。</p>
        : failed ? <p role="alert">部分详情未能载入，请联网后<button className="p-2 text-accent underline" onClick={()=>setRetry(n=>n+1)}>重试</button></p>
        : !ready ? <p role="status">正在载入考证与原注…</p>
        : tab==='read' ? <div className="min-w-0 space-y-4">
          <div role="group" aria-label="选择对读内容" className="grid grid-cols-3 gap-1 border-b border-borderc pb-3 sm:gap-2 lg:grid-cols-6">
            {readingPanels.map(([key,label,short])=><button key={key} aria-label={label} aria-pressed={panel===key}
              onClick={()=>select(selectedIds,'read',key)}
              className="rounded-lg border border-borderc bg-surface px-1 py-2 text-xs text-accent sm:px-3 sm:text-sm aria-pressed:bg-accent aria-pressed:text-white">
              <span className="min-[360px]:hidden">{short}</span><span className="hidden min-[360px]:inline">{label}</span>
            </button>)}
          </div>
          {panel==='story' ? <MigrationStory villages={villages} selected={details}/>
            : panel==='origins' ? <OriginMap villages={villages} selected={details}/>
            : panel==='timeline' ? <MigrationTimeline villages={villages} selected={details}/>
            : panel==='routes' ? <>
            <RouteGraph villages={villages} selected={details} onAdd={onToggle}/>
            <CrossRoutes onAdd={onToggle} villages={villages} selected={details}/>
          </> : panel==='ancestors' ? <>
            <FamilyGraph selected={details}/>
            <AncestorClues selected={details}/>
          </>
            : <LineageReading villages={details}/>}
        </div>
        : <RootReport index={villages} villages={details} clues={clues} setNotes={notes=>change('notes',notes)}/>)}
    </div>
  </div>;
}
