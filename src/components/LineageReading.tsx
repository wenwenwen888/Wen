import { useCompactReading } from '../hooks/useCompactReading';
import { FieldSource, RouteEvidence } from './EvidenceLink';
import { hallEvidence } from '../utils/hallEvidence.js';
import family from '../../data/people/people.json';
import type { Family } from '../kinship.js';
import { rootKinship } from '../utils/rootKinship.js';
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { Village, MigrationNodeRef } from '../types/wen';
import { findingEvidence } from '../coverage.js';
import { flattenPoemChars, generationAt } from '../utils/poemEvidence.js';
import { needsReading, runPosition, sharedRuns } from '../utils/lineageReading.js';

function Wording({text}:{text?:string}) {
  if (!text) return null;
  return <p className="whitespace-pre-wrap">
    {needsReading(text) && <span className="mr-1 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-amber-900">多说或存疑 · 请核原文</span>}
    {text}
  </p>;
}

function Routes({id,items}:{id:string;items:MigrationNodeRef[]}) {
  if (!items.length) return <>暂无记录</>;
  return <ul className="space-y-3">{items.map((m,i)=>
    <li key={i}>
      {m.villageId ? <Link target="_blank" rel="noreferrer" className="text-accent underline" to={'/villages/'+m.villageId}>{m.place}</Link> : m.place}
      <Wording text={[m.ancestor,m.dynastyOrPeriod].filter(Boolean).join(' · ')} />
      <Wording text={m.detail}/>
      {m.derived && <p className="text-xs text-ink-muted">由关联村档反向整理，不能作为独立互证。</p>}
      <RouteEvidence id={id} route={m}/>
    </li>
  )}</ul>;
}

function Records({v}:{v:Village}) {
  const relevant = (v.findings || []).filter(f=>{
    const {complete,pending} = findingEvidence(v,f);
    return [...complete,...pending].some(t=>['世系','迁徙','字辈','宗祠'].includes(t)) ||
      needsReading(f.item+f.detail) ||
      [...v.migrations.from,...v.migrations.to].some(m=>m.findingItem===f.item);
  });
  if (!relevant.length) return <>暂无对应考证，详见村档。</>;
  return <div className="space-y-3">{relevant.map((f,i)=>
    <div key={i} className="border-l-2 border-borderc pl-2">
      <p className="font-medium">{f.item}</p>
      <p className="text-xs text-ink-muted">{f.status}</p>
      <Wording text={f.detail}/>
      {f.url && /^https?:\/\//i.test(f.url) ?
        <a className="text-xs text-accent underline" href={f.url} target="_blank" rel="noreferrer">{f.source || '原始出处'} ↗</a>
        : <p className="text-xs text-ink-muted">{f.source || '出处待补'}</p>}
    </div>)}</div>;
}

const fields: [string,(v:Village)=>ReactNode][] = [
  ['所在地区',v=>v.regionPath.slice(0,4).join(' · ')],
  ['宗祠',v=>hallEvidence(v.ancestralHall).shrineName],
  ['堂号',v=>hallEvidence(v.ancestralHall).hallName],
  ['所属支脉',v=>v.lineage.branchName],
  ['开基或始迁祖',v=>v.lineage.founder && <Wording text={v.lineage.founder}/>],
  ['世次依据',v=><>
    {v.lineage.generationNumber ? '第'+v.lineage.generationNumber+'世' : '世次待核'}
    <Wording text={v.lineage.generationBase || '起算基准祖待核'}/>
  </>],
  ['派行起排',v=>generationAt(v.lineage.poemStartGeneration) ? '首字为第'+v.lineage.poemStartGeneration+'世' : '起排待核'],
  ['字辈与原注',v=><>
    <p className="font-serif text-base tracking-wide">{flattenPoemChars(v.lineage.generationPoem).join('') || '暂无字辈'}</p>
    <Wording text={v.lineage.generationPoemNote}/>
  </>],
  ['迁入记载',v=><Routes id={v.id} items={v.migrations.from}/>],
  ['迁出记载',v=><Routes id={v.id} items={v.migrations.to}/>],
  ['考证与出处',v=><Records v={v}/>],
];

export function LineageReading({villages}:{villages:Village[]}) {
  const pairs = useMemo(()=>villages.flatMap((a,i)=>villages.slice(i+1).map(b=>({
    a,b,runs:sharedRuns(a.lineage.generationPoem,b.lineage.generationPoem),
  }))),[villages]);
  const compact = useCompactReading();
  const kin = rootKinship(family as Family, villages.map(v=>v.id));
  if (!villages.length) return null;
  return <section className="min-w-0 space-y-4 text-sm leading-relaxed text-ink" aria-label="世系对读">
    <div>
      <h3 className="font-serif text-lg font-bold">世系对读</h3>
      <p className="text-ink-muted">{villages.length===1?'再选一村可比较连续字辈。':'逐对列出连续两字以上的相同片段，折合已知繁简异写。'}各谱独立起算，同字、同名或同世次均不能证明亲缘。</p>
    </div>
    {!!kin.people.length && <details className="rounded-xl border border-borderc bg-surface p-4">
      <summary className="cursor-pointer font-medium text-accent">相关人物 {kin.people.length} 位 · 亲属关系记录 {kin.links.length} 条</summary>
      <p className="my-2 text-xs text-ink-muted">仅列与所选村档有关的人物和库中明载的关系。各条核查状态独立，关联村档不等于籍贯。</p>
      {kin.links.map((line,i)=><p key={i} className="border-l-2 border-accent pl-2 text-xs leading-6">{line}</p>)}
      {kin.people.map(p=><div key={p.id} className="mt-3 border-t border-borderc pt-2">
        <strong>{p.name}</strong> · {p.status}
        <p>{p.note}</p>
        <p className="text-xs text-ink-muted">{p.source}</p>
      </div>)}
    </details>}
    {pairs.map(({a,b,runs})=>
      <div key={a.id+'-'+b.id} className="rounded-xl border border-borderc bg-canvas p-3">
        <h4 className="font-medium">{a.name} 与 {b.name}</h4>
        {runs.length ? <div className="mt-2">
          <p className="text-xs text-ink-muted">最长连续 {runs[0].length} 字 · 共 {runs.length} 处，重字按位置分别列出</p>
          <div className="max-h-64 divide-y divide-borderc overflow-y-auto" tabIndex={0}>
            {runs.map(r=><div key={r.left+'-'+r.right} className="grid gap-2 py-2 sm:grid-cols-2">
              {[a,b].map((v,i)=><div key={v.id} className="min-w-0">
                <p className="text-xs text-ink-muted">{v.name} · {runPosition(v.lineage.poemStartGeneration,i?r.right:r.left,r.length)}</p>
                <p className="break-all font-serif text-base font-semibold tracking-wider text-accent">{i?r.otherText:r.text}</p>
              </div>)}
            </div>)}
          </div>
        </div> : <p className="mt-1 text-ink-muted">{a.lineage.generationPoem?.length && b.lineage.generationPoem?.length ? '当前派行未见连续两字相同。' : '字辈资料不足，暂不能比较。'}</p>}
      </div>
    )}
    {compact ? <div className="space-y-2">
      <p className="text-xs text-ink-muted">按主题展开各村原文，可同时展开多项。点村名在新窗口核对原档。</p>
      {fields.map(([name,render],index)=><details key={name} open={index===0}
        className="rounded-xl border border-borderc bg-surface px-3">
        <summary className="cursor-pointer py-3 font-medium text-accent">{name}</summary>
        {villages.map((v,i)=><div key={v.id} className="space-y-1 break-words border-t border-borderc py-3">
          <Link target="_blank" rel="noreferrer" to={'/villages/'+v.id+'#sec-lineage'} className="font-medium text-accent underline">
            {i+1} · {v.name} ↗
          </Link>
          {villages.some(other=>other.id!==v.id && other.name===v.name) &&
            <p className="text-xs text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</p>}
          <div>{render(v)||'待考'}</div>
          <FieldSource v={v} label={name}/>
        </div>)}
      </details>)}
    </div> : <>
    <p className="text-xs text-ink-muted">按村档原文并列，异说提示仅依据措辞，未判定正误。{villages.length>1?'可左右滑动查看各村，点村名核对原档。':''}</p>
    <div className="max-h-[70vh] overflow-auto rounded-xl border border-borderc" tabIndex={0} role="region" aria-label="各村世系、迁徙与考证原文">
      <table className="w-full table-fixed text-left text-sm" style={{minWidth:80+villages.length*214}}>
        <thead className="sticky top-0 z-10 bg-surface">
          <tr><th className="sticky left-0 w-20 bg-surface p-3">村档</th>
            {villages.map(v=><th key={v.id} scope="col" className="break-words p-3">
              <Link target="_blank" rel="noreferrer" to={'/villages/'+v.id+'#sec-lineage'} className="text-accent underline">{v.name}</Link>
              <p className="text-xs font-normal text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</p>
              {v._detailLoaded===false && <p className="text-xs text-amber-700">仅有索引摘要，迁徙与考证可能不全</p>}
            </th>)}
          </tr>
        </thead>
        <tbody>{fields.map(([name,render])=><tr key={name} className="border-t border-borderc align-top odd:bg-canvas">
          <th scope="row" className="sticky left-0 bg-surface p-3 text-xs text-ink-muted">{name}</th>
          {villages.map(v=><td key={v.id} className="break-words p-3">{render(v)||'待考'}<FieldSource v={v} label={name}/></td>)}
        </tr>)}</tbody>
      </table>
    </div>
    </>}
  </section>;
}
