import { FamilyDownload } from './FamilyDownload';
import { useMemo, useState } from 'react';
import family from '../../data/people/people.json';
import type { Family } from '../kinship';
import type { Village } from '../types/wen';
import { familyGraph, firmRelation } from '../utils/familyGraph.js';

type Edge = Family['relations'][number];

function Citation({edge}:{edge:Edge}) {
  return <details className="text-xs text-ink-muted">
    <summary className="cursor-pointer py-1">{edge.status} · 查关系出处</summary>
    <p className="py-1 leading-relaxed">{edge.source}</p>
  </details>;
}

export function FamilyGraph({selected}:{selected:Village[]}) {
  return <Tree key={selected.map(v=>v.id).join(',')} selected={selected}/>;
}

function Tree({selected}:{selected:Village[]}) {
  const tree = useMemo(()=>familyGraph(family as Family,selected.map(v=>v.id)),[selected]);
  const [open,setOpen] = useState(()=>new Set(tree.roots));
  if (!tree.count) return <p className="rounded-xl border border-borderc p-4 text-sm text-ink-muted">
    所选村档还没有关联人物条目，暂无法绘制世系树。可在下方核对村档中的名讳。
  </p>;

  const uncovered = selected.filter(v=>!tree.anchors.some(p=>p.villageId===v.id || p.relatedVillageId===v.id));
  function branch(id:string, edge?:Edge, level=0) {
    const person = tree.people.get(id)!;
    const links = tree.children.get(id) || [];
    const expanded = open.has(id);
    const villages = selected.filter(v=>v.id===person.villageId || v.id===person.relatedVillageId);
    return <li key={id} className={edge?'relative pt-3':''}>
      {edge && <div className={'relative mb-1 border-l-2 pl-3 text-xs '+(firmRelation(edge.status)
        ? 'border-accent text-accent':'border-dashed border-amber-600 text-ink')}>
        <span aria-hidden="true" className={'absolute -left-3 top-2 w-3 border-t-2 sm:-left-6 sm:w-6 '+(firmRelation(edge.status)
          ? 'border-accent':'border-dashed border-amber-600')}/>
        {tree.people.get(edge.from)!.name} → {person.name} · {edge.kind==='greatGrandson'?'曾祖与曾孙（中间两代未展开）':'父子'}
        <Citation edge={edge}/>
      </div>}
      <div className="rounded-lg border border-borderc bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-serif text-base font-bold">{person.name}</h4>
          {!!links.length && <button type="button" className="rounded-md border border-accent/40 px-3 py-2 text-xs text-accent"
            aria-expanded={expanded} aria-label={(expanded?'收起':'展开')+person.name+'的后代记录'}
            onClick={()=>setOpen(current=>{
              const next = new Set(current);
              if (expanded) next.delete(id); else next.add(id);
              return next;
            })}>{expanded?'收起':'展开'}后代 · {links.length}</button>}
        </div>
        <p className="mt-1 text-xs text-accent">{villages.length?'关联村档 · '+villages.map(v=>v.name).join('、'):'由亲属记录上溯'}</p>
        <details className="mt-1 text-xs leading-relaxed text-ink-muted">
          <summary className="cursor-pointer py-1">人物材料 · {person.status}</summary>
          {person.role && <p>{person.role}</p>}
          <p>{person.note}</p>
          <p className="mt-1">出处 · {person.source}</p>
          {person.url?.startsWith('https://') && <a href={person.url} className="text-accent underline" target="_blank" rel="noreferrer">查阅原文 ↗</a>}
        </details>
      </div>
      {expanded && !!links.length && <ul className={level<4?'ml-1 border-l border-borderc pl-2.5 sm:pl-5':'border-l border-borderc pl-1'}>
        {links.map(r=>branch(r.to,r,level+1))}
      </ul>}
    </li>;
  }

  return <section aria-label="多村世系关系树" className="min-w-0 space-y-3 break-words rounded-xl border border-borderc bg-canvas p-4 text-sm text-ink">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-serif text-lg font-bold">世系关系树 · {tree.count} 人</h3>
      {!!tree.children.size && <div className="flex gap-3 text-xs text-accent">
        <button type="button" className="py-2" onClick={()=>setOpen(new Set(tree.children.keys()))}>全部展开</button>
        <button type="button" className="py-2" onClick={()=>setOpen(new Set())}>全部收起</button>
      </div>}
    </div>
    <p className="text-xs leading-relaxed text-ink-muted">从所选村档关联的 {tree.anchors.length} 人沿明载关系上溯。各树顶部仅为现有记录所及，关联村档不等于籍贯。人物材料与亲属关系分开核对。</p>
    {!!uncovered.length && <p className="text-xs text-ink-muted">{uncovered.map(v=>v.name).join('、')}暂无关联人物，未列入树中。</p>}
    <div className="flex flex-wrap gap-3 text-xs">
      <span><span aria-hidden="true" className="mr-1 inline-block w-6 align-middle border-t-2 border-accent"/>文献或原件记载</span>
      <span><span aria-hidden="true" className="mr-1 inline-block w-6 align-middle border-t-2 border-dashed border-amber-600"/>待核或仅见目录</span>
    </div>
    <FamilyDownload tree={tree} selected={selected}/>
    <ul className="space-y-3">{tree.roots.map(id=>branch(id))}</ul>
    {!!tree.brothers.length && <details className="rounded-lg border border-borderc bg-surface p-3">
      <summary className="cursor-pointer">兄弟记载 · {tree.brothers.length} 条（不据此推算父亲）</summary>
      {tree.brothers.map(r=><div key={r.from+':'+r.to} className={'mt-3 border-l-2 pl-2 '+(firmRelation(r.status)?'border-accent':'border-dashed border-amber-600')}>
        {tree.people.get(r.from)!.name} 与 {tree.people.get(r.to)!.name}
        <Citation edge={r}/>
      </div>)}
    </details>}
  </section>;
}
