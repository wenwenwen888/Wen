import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { commonOrigins, originLegs, originCaution, originEmpty } from '../utils/commonOrigins.js';
import { routeTitle } from '../utils/crossRoutes.js';
import { RouteMap } from './RouteMap';
import { RouteEvidence } from './EvidenceLink';

type Group = ReturnType<typeof commonOrigins>[number];

function Branches({group,total}:{group:Group;total:number}) {
  const legs=useMemo(()=>originLegs(group.paths),[group]);
  const [index,setIndex]=useState(0);
  const active=index<legs.length ? index : 0;
  const current=legs[active];
  return <>
    <p className="text-xs text-ink-muted">该上游关联 {group.paths.length}/{total} 个所选村。按所关联的村数、路径总段数排序，不代表可信度。</p>
    <ol className="space-y-1">
      {group.paths.map(path=><li key={path[path.length-1].to.id} className="border-l-2 border-accent pl-3">
        {routeTitle(path)}
      </li>)}
    </ol>
    <RouteMap legs={legs} active={active} hits={legs.map((_,i)=>i)} onChange={setIndex}/>
    <label className="block text-xs">逐段核对记载
      <select className="mt-1 block min-h-11 w-full truncate rounded-lg border border-borderc bg-surface px-2 text-base"
        value={active} onChange={e=>setIndex(Number(e.target.value))}>
        {legs.map((l,i)=><option key={i} value={i}>{l.from.name} → {l.to.name}</option>)}
      </select>
    </label>
    <div className="space-y-2 rounded-lg bg-canvas p-3">
      <h4 role="status" className="font-medium">{current.from.name} → {current.to.name}</h4>
      {current.records.map(({owner,ref},i)=><div key={i} className="border-t border-borderc pt-2 text-xs leading-6">
        <Link className="text-accent underline" target="_blank" rel="noreferrer" to={'/villages/'+owner.id+'#sec-migration'}>
          {owner.name} · {owner.id===current.from.id?'迁出':'迁入'}记载 ↗
        </Link>
        <p>{[ref.ancestor,ref.dynastyOrPeriod].filter(Boolean).join(' · ') || '人物和年代待核'}</p>
        {ref.detail && <p>{ref.detail}</p>}
        <RouteEvidence id={owner.id} route={ref}/>
      </div>)}
      {current.records.length>1 && <p className="text-xs text-ink-muted">多条记载可能同源，请核对原始出处。</p>}
    </div>
  </>;
}

export function OriginMap({villages,selected}:{villages:Village[];selected:Village[]}) {
  const groups=useMemo(()=>commonOrigins(villages,selected),[villages,selected]);
  const [id,setId]=useState('');
  const group=groups.find(g=>g.origin.id===id) || groups[0];
  return <section aria-label="共同祖源地图" className="min-w-0 space-y-3 break-words rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed">
    <h3 className="font-serif text-lg font-bold">共同祖源地图</h3>
    {!group ? <p className="text-ink-muted">{selected.length<2?'再选一村，即可查找共同上游村落。':originEmpty}</p> : <>
      <p className="text-xs text-ink-muted">{originCaution}</p>
      <label className="block text-xs">共同上游村落（{groups.length} 处）
        <select className="mt-1 block min-h-11 w-full truncate rounded-lg border border-borderc bg-surface px-2 text-base"
          value={group.origin.id} onChange={e=>setId(e.target.value)}>
          {groups.map(({origin})=><option key={origin.id} value={origin.id}>{origin.name} · {origin.regionPath.slice(0,4).join(' ')}</option>)}
        </select>
      </label>
      <Branches key={JSON.stringify([group.origin.id,...selected.map(v=>v.id)])} group={group} total={selected.length}/>
    </>}
  </section>;
}
