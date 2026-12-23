import family from '../../data/people/people.json';
import type { Family } from '../kinship';
import type { Village } from '../types/wen';
import { ancestorClues } from '../utils/ancestorClues.js';
import { EvidenceLink } from './EvidenceLink';

export function AncestorClues({selected}:{selected:Village[]}) {
  const pairs = ancestorClues(selected,family as Family);
  return <section aria-label="共同祖先线索" className="min-w-0 space-y-3 text-sm leading-relaxed">
    <h3 className="font-serif text-lg font-bold">共同祖先线索</h3>
    {!pairs.length ? <p className="text-ink-muted">再选一村，可对读开基祖、迁入人物与亲属记载。</p> : <>
      <p className="text-ink-muted">先在各村关联人物中核对开基祖或迁入人物的名讳，再沿父子、曾祖与曾孙记录上溯。各条保留原核查状态，不能据此认定两村同宗。</p>
      {pairs.map(({a,b,common,shared,names})=>
        <article key={a.id+'-'+b.id} className="space-y-3 break-words rounded-xl border border-borderc bg-surface p-4">
          <h4 className="font-medium">{a.name} × {b.name}</h4>
          {common.map((c,i)=><div key={i} className="space-y-2 border-l-2 border-accent pl-3">
            <p className="font-medium text-accent">{c.direct?'上下代记载':'共同上溯至 '+c.ancestor.name+' 的线索'} · {c.left.name} 与 {c.right.name}</p>
            {c.steps.map((step,j)=><div key={j}>
              <p>{step.text}</p>
              <p className="text-xs text-ink-muted">{step.status} · {step.source}</p>
            </div>)}
            <details className="text-xs text-ink-muted">
              <summary className="cursor-pointer text-accent">核对两端人物出处</summary>
              {[c.left,c.right].map((p,j)=><p key={p.id} className="mt-2">
                {j?b.name:a.name} · {p.name} · {p.role} · {p.status} · {p.source}
              </p>)}
            </details>
          </div>)}
          {!common.length && <p className="text-ink-muted">暂未找到可连接两档祖先的亲属记录。可核对两地谱页的父子名讳与房次。</p>}
          {!!shared.length && <details>
            <summary className="cursor-pointer text-accent">两档关联同一人物条目 · {shared.length} 位</summary>
            <p className="my-1 text-xs text-ink-muted">关联可能来自迁居、祖籍或祠堂，并不表明此人是两村共同祖先。</p>
            {shared.map(p=><p key={p.id}>{p.name} · {p.role} · {p.status} · {p.source}</p>)}
          </details>}
          {!!names.length && <div className="space-y-2">
            <p className="font-medium">名讳相合 · 人物身份待核</p>
            {names.map((n,i)=><div key={i} className="grid gap-2 sm:grid-cols-2">
              {[n.left,n.right].map((entry,j)=><div key={j}>
                <p>{j?b.name:a.name} · {entry.source} · {entry.value}</p>
                <EvidenceLink village={j?b:a} topic={entry.source==='迁入人物'?'迁徙':'世系'}/>
              </div>)}
            </div>)}
          </div>}
        </article>)}
    </>}
  </section>;
}
