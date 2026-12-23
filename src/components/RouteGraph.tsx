import { RouteMap } from './RouteMap';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { diagramPaths, filterDiagram, periodTags } from '../utils/routeGraph.js';
import { RouteEvidence } from './EvidenceLink';

type Props = {villages:Village[]; selected:Village[]; onAdd:(id:string)=>void};

export function RouteGraph({villages,selected,onAdd}:Props) {
  const paths = useMemo(()=>diagramPaths(villages,selected),[villages,selected]);
  if (!paths.length) return null;
  return <Diagram key={JSON.stringify(selected.map(v=>v.id))} paths={paths} selected={selected} onAdd={onAdd}/>;
}

type DiagramProps = Omit<Props,'villages'> & {paths:ReturnType<typeof diagramPaths>};
function Diagram({paths,selected,onAdd}:DiagramProps) {
  const [era,setEra] = useState('');
  const [key,setKey] = useState('');
  const [index,setIndex] = useState(-1);
  const tags = [...new Set(paths.flatMap(p=>p.legs.flatMap(l=>l.tags)))];
  const rows = filterDiagram(paths,era);
  const path = rows.find(p=>p.key===key) || rows[0];
  const active = path?.hits.includes(index) ? index : path?.hits[0];
  const leg = path?.legs[active];

  function station(v:Village) {
    const chosen = selected.some(s=>s.id===v.id);
    return <div className="relative flex flex-wrap items-center gap-2 py-1">
      <span aria-hidden="true" className={'absolute -left-[1.55rem] h-3 w-3 rounded-full border-2 border-accent '+(chosen?'bg-accent':'bg-surface')}/>
      <Link to={'/villages/'+v.id+'#sec-migration'} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">{v.name} ↗</Link>
      {v.regionPath?.length>1 && <span className="text-xs text-ink-muted">{v.regionPath.slice(1,4).join(' · ')}</span>}
      {chosen ? <span className="text-xs text-ink-muted">已选</span> : selected.length<3 &&
        <button type="button" className="rounded border border-borderc px-2 py-1.5 text-xs text-accent" onClick={()=>onAdd(v.id)}>加入对读</button>}
    </div>;
  }

  return <section aria-label="迁徙路线图" className="min-w-0 space-y-3 break-words rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed text-ink">
    <h3 className="font-serif text-lg font-bold">迁徙路线图</h3>
    <p className="text-xs text-ink-muted">按村档记载的方向连线，点击路段核对出处。年代按原文关键词筛选，跨朝代可同时命中。分段可能涉及不同年代和房支，不能据此认定同一支系连续迁居。</p>
    <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
      <label className="min-w-0">年代记载
        <select className="mt-1 block w-full rounded-lg border border-borderc bg-canvas p-2 text-base" value={era} onChange={e=>{setEra(e.target.value);setIndex(-1);}}>
          <option value="">全部年代</option>
          {tags.map(t=><option key={t}>{t}</option>)}
        </select>
      </label>
      <label className="min-w-0">查看路径（{rows.length} 条）
        <select className="mt-1 block w-full truncate rounded-lg border border-borderc bg-canvas p-2 text-base" value={path?.key || ''} onChange={e=>{setKey(e.target.value);setIndex(-1);}}>
          {rows.map((p,i)=><option key={p.key} value={p.key}>{i+1} · {p.title}</option>)}
        </select>
      </label>
    </div>
    <p className="text-xs text-ink-muted">按年代原文筛选，跨期记载可命中多项。公元纪年指以年份开头的记载，年代未分表示未识别出明确时期。选择路段可查出处。</p>
    {path && leg && <RouteMap key={path.key} legs={path.legs} active={active} hits={path.hits} onChange={setIndex}/>}
    {path && leg ? <div className="grid items-start gap-4 md:grid-cols-2">
      <div className="ml-2 border-l-2 border-accent/40 pl-[18px]">
        {station(path.legs[0].from)}
        {path.legs.map((l,i)=><div key={l.from.id}>
          <button type="button" aria-pressed={active===i} disabled={!path.hits.includes(i)}
            onClick={()=>setIndex(i)} className="my-1 block w-full rounded-lg border border-borderc bg-canvas p-3 text-left text-xs text-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white disabled:text-ink-muted">
            ↓ 第 {i+1} 段 · {path.hits.includes(i)?l.tags.join(' / '):'未命中，仅示路径'}
          </button>
          {station(l.to)}
        </div>)}
      </div>
      <div className="space-y-3 rounded-lg bg-canvas p-3">
        <h4 role="status" className="font-medium">第 {active+1} 段 · {leg.from.name} → {leg.to.name}</h4>
        {leg.records.map(({owner,ref},i)=><div key={i} className="space-y-1 border-t border-borderc pt-2 text-xs leading-6">
          <Link to={'/villages/'+owner.id+'#sec-migration'} target="_blank" rel="noreferrer" className="text-accent underline">{owner.name} · {owner.id===leg.from.id?'迁出':'迁入'}记载 ↗</Link>
          <p>{era && (periodTags(ref.dynastyOrPeriod).includes(era)?'符合筛选 · ':'并列材料 · ')}{ref.dynastyOrPeriod || '年代待核'}</p>
          {ref.ancestor && <p>人物 · {ref.ancestor}</p>}
          {ref.detail && <p>{ref.detail}</p>}
          <RouteEvidence id={owner.id} route={ref}/>
        </div>)}
        {leg.records.length>1 && <p className="text-xs text-ink-muted">同一路段的多条记载可能同源，需核对各自出处。</p>}
      </div>
    </div> : <button className="text-accent underline" onClick={()=>setEra('')}>暂无匹配路段，查看全部年代</button>}
  </section>;
}
