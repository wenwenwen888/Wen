import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { crossRoutes, routeCaution, routeTitle } from '../utils/crossRoutes.js';
import { EvidenceLink, RouteEvidence } from './EvidenceLink';

type Path = ReturnType<typeof crossRoutes>[number]['paths'][number];

type Selection = {selected:Village[];onAdd?:(id:string)=>void};

function Route({path,selected,onAdd}:{path:Path} & Selection) {
  const options = [path[0].from,...path.map(l=>l.to)].filter(v=>!selected.some(s=>s.id===v.id));
  return <details className="rounded-lg border border-borderc bg-surface px-3">
    <summary className="cursor-pointer py-3 font-medium text-accent">
      {routeTitle(path)} · {path.length} 段
    </summary>
    {onAdd && selected.length<3 && options.length>0 && <div className="mb-3 flex flex-wrap gap-2">
      {options.map(v=><button key={v.id} type="button" className="rounded-lg border border-accent/40 px-3 py-2 text-xs text-accent"
        onClick={()=>onAdd(v.id)}>＋ {v.name} 加入对读</button>)}
    </div>}
    <ol className="space-y-4 pb-4">
      {path.map(({from,to,records},index)=><li key={from.id} className="border-l-2 border-borderc pl-3">
        <p className="font-medium">第 {index+1} 段 · {from.name} → {to.name}</p>
        {records.map(({owner,ref},i)=><div className="mt-2 text-xs leading-6" key={i}>
          <Link className="text-accent underline" target="_blank" rel="noreferrer"
            to={'/villages/'+owner.id+'#sec-migration'}>{owner.name} · {owner===from?'迁出':'迁入'}记载 ↗</Link>
          <p>{[ref.ancestor,ref.dynastyOrPeriod].filter(Boolean).join(' · ') || '人物、年代待核'}</p>
          {ref.detail && <p className="text-ink-muted">{ref.detail}</p>}
          <RouteEvidence id={owner.id} route={ref}/>
          {!ref.findingItem && <p className="text-ink-muted">未指定本村考证条目 · <EvidenceLink village={owner} topic="迁徙"/></p>}
        </div>)}
      </li>)}
    </ol>
  </details>;
}

export function CrossRoutes({villages,selected,onAdd}:{villages:Village[]} & Selection) {
  const groups = useMemo(()=>crossRoutes(villages,selected),[villages,selected]);
  if (!groups.length) return null;
  return <section aria-label="跨村迁徙路径" className="space-y-4 break-words text-sm leading-relaxed text-ink">
    <h3 className="font-serif text-lg font-bold">全部路径与分段出处</h3>
    <p className="text-ink-muted">{routeCaution} 下列原始记录不受路线图年代筛选影响，两地记载可能同源。</p>
    {groups.map(({label,paths},index)=><div key={index} className="space-y-2">
      <h4 className="font-medium">{label} · {paths.length} 条</h4>
      {!paths.length && <p className="text-ink-muted">暂无相连路径。可到「迁徙寻踪」核对尚未关联村档的旧地名。</p>}
      {paths.slice(0,4).map(p=><Route key={JSON.stringify(p.map(l=>l.from.id+':'+l.to.id))} path={p} selected={selected} onAdd={onAdd}/>)}
      {paths.length>4 && <details className="space-y-2">
        <summary className="cursor-pointer py-2 text-accent">其余 {paths.length-4} 条路径</summary>
        {paths.slice(4).map((p,i)=><Route key={i} path={p} selected={selected} onAdd={onAdd}/>)}
      </details>}
    </div>)}
  </section>;
}
