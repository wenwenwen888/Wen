import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { migrationTimeline, timelineCaution } from '../utils/migrationTimeline.js';
import { RouteEvidence } from './EvidenceLink';

type Rows = ReturnType<typeof migrationTimeline>;
const filters = [
  ['全部',()=>true],
  ['跨村路径',(r:Rows[number])=>r.path],
  ['未关联地名',(r:Rows[number])=>!r.linked],
  ['年代待核',(r:Rows[number])=>r.pending],
] as const;

export function MigrationTimeline({villages,selected}:{villages:Village[];selected:Village[]}) {
  const rows = useMemo(()=>migrationTimeline(villages,selected),[villages,selected]);
  return <Timeline key={JSON.stringify(selected.map(v=>v.id))} rows={rows}/>;
}

function Timeline({rows}:{rows:Rows}) {
  const [filter,setFilter] = useState(0);
  const [limit,setLimit] = useState(10);
  const visible = rows.filter(filters[filter][1]);
  return <section aria-label="历史迁徙时间轴" className="min-w-0 space-y-3 break-words rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed">
    <h3 className="font-serif text-lg font-bold">历史迁徙时间轴</h3>
    <p className="text-xs leading-5 text-ink-muted">汇集最短路径及所选村档的其他迁徙记载。{timelineCaution} 年代写法不同的记载并列待核，不能据此认定同一支系连续迁居。</p>
    {!rows.length ? <p>暂无可列出的迁徙记载。可换一份村档或补查旧地名。</p> : <>
      <div role="group" aria-label="筛选时间轴" className="flex flex-wrap gap-2">
        {filters.map(([label,test],i)=><button type="button" key={label} aria-pressed={i===filter}
          className="rounded-lg border border-borderc px-3 py-2 text-xs aria-pressed:bg-accent aria-pressed:text-white"
          onClick={()=>{setFilter(i);setLimit(10);}}>{label} · {rows.filter(test).length}</button>)}
      </div>
      <p role="status" className="text-xs text-ink-muted">{visible.length?'显示 '+Math.min(limit,visible.length)+' / '+visible.length+' 条，展开查看原文与出处。':'暂无此类记录，请调整筛选。'}</p>
      <ol className="ml-1 border-l border-borderc pl-4">
        {visible.slice(0,limit).map((row,i)=><li key={row.key} className="relative pb-3">
          {visible[i-1]?.group!==row.group && <h4 className="mb-2 font-medium text-accent">{row.group}</h4>}
          <details className="rounded-lg border border-borderc bg-canvas px-3">
            <summary className="cursor-pointer py-3">
              <span aria-hidden className={'absolute -left-[1.4rem] mt-1.5 h-3 w-3 rounded-full border-2 border-accent '+(row.pending?'bg-surface':'bg-accent')}/>
              <strong>{row.title}</strong>
              <span className="mt-1 block text-xs text-accent">{[...new Set(row.records.map(r=>r.ref.dynastyOrPeriod || '年代未载'))].join(' / ')}</span>
              <span className="mt-1 block text-xs text-ink-muted">{row.path?'跨村路径':row.linked?'所选村其他记载':'未关联地名'} · {row.records.length} 条记载</span>
            </summary>
            {row.records.map(({owner,ref},j)=><div key={j} className="space-y-1 border-t border-borderc py-3 text-xs leading-5">
              <Link className="inline-block py-1 text-accent underline" target="_blank" rel="noreferrer" to={'/villages/'+owner.id+'#sec-migration'}>{owner.name} · 查迁徙记录 ↗</Link>
              <p>{[ref.dynastyOrPeriod || '年代未载',ref.ancestor,ref.place].filter(Boolean).join(' · ')}</p>
              {ref.detail && <p>{ref.detail}</p>}
              <RouteEvidence id={owner.id} route={ref}/>
            </div>)}
          </details>
        </li>)}
      </ol>
      {visible.length>limit && <button className="w-full rounded-lg border border-borderc py-2 text-accent" onClick={()=>setLimit(limit+10)}>继续查看</button>}
    </>}
  </section>;
}
