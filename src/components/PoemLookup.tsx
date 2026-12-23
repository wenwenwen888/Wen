import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { coverage } from '../coverage.js';
import { normalizeText } from '../search.js';
import type { Village } from '../types/wen';
import { generationAt, poemCautions } from '../utils/poemEvidence.js';
import { lookupPoems, validatePoemQuery } from '../utils/poemLookup.js';

type Props = {
  villages: Village[];
  query: string;
  onQuery: (q:string)=>void;
  selectedIds: string[];
  onToggle: (id:string)=>void;
};

type Hit = ReturnType<typeof lookupPoems>[number];

function Entry({ hit, selectedIds, onToggle }: Pick<Props, 'selectedIds'|'onToggle'> & {hit:Hit}) {
  const {village:v, chars, positions, length} = hit;
  const selected = selectedIds.includes(v.id);
  const full = !selected && selectedIds.length >= 3;
  const note = v.lineage.generationPoemNote;
  const caution = poemCautions(note);
  const supported = coverage(v).complete.includes('字辈');
  const start = generationAt(v.lineage.poemStartGeneration);
  const marked = new Set(positions.flatMap(index=>chars.slice(index,index+length).map((_,i)=>index+i)));
  return <article className="flex min-w-0 flex-col rounded-xl border border-borderc bg-canvas p-4 text-sm">
    <p className="text-xs text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</p>
    <h3 className="mt-1 font-serif text-base font-bold text-ink">
      <Link target="_blank" rel="noreferrer" className="hover:underline" to={`/villages/${v.id}#sec-poem`}>{v.name}</Link>
    </h3>
    {v.lineage.branchName && !/待考|未知|待核/.test(v.lineage.branchName) &&
      <p className="mt-1 break-words text-xs text-ink-muted">档载支脉 · {v.lineage.branchName}</p>}
    <div className="my-3 break-all font-serif text-lg leading-8 tracking-widest text-ink">
      {chars.map((c,i)=>marked.has(i) ? <mark key={i} className="rounded bg-accent px-0.5 text-white">{c}</mark> : c)}
    </div>
    <p className="text-xs leading-5 text-ink-muted">
      {hit.exact ? '输入全部匹配' : `仅连续重合 ${length} 字`} · {start ? `原注从第 ${start} 世起排` : '起排世次未核，仅列字序'}
    </p>
    <p className="mt-1 text-xs leading-5 text-accent">{positions.map(i=>{
      const first = start ? start+i : i+1;
      return `「${chars.slice(i,i+length).join('')}」第 ${first}${length>1 ? '–'+(first+length-1) : ''} ${start?'世':'字'}`;
    }).join('、')}</p>
    <p className="my-2 text-xs leading-5 text-ink-muted">
      {supported ? '字辈有材料依据' : '字辈依据待核'}{caution && ' · '+caution}
    </p>
    {note ? <details className="mb-3 text-xs leading-5 text-ink-muted">
      <summary className="cursor-pointer text-accent">查阅字辈原注</summary>
      <p className="mt-1 break-words">{note}</p>
    </details> : <p className="mb-3 text-xs text-ink-muted">暂无字辈原注</p>}
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-3">
      <Link target="_blank" rel="noreferrer" className="text-xs text-accent underline" to={`/villages/${v.id}#sec-lineage`}>查看村档与考证</Link>
      <button type="button" aria-pressed={selected} disabled={full} onClick={()=>onToggle(v.id)}
        className="rounded-lg border border-accent px-3 py-2 text-xs font-medium text-accent aria-pressed:bg-accent aria-pressed:text-white disabled:opacity-60">
        {selected?'移出对读':full?'已选满 3 村':'加入对读'}
      </button>
    </div>
  </article>;
}

function Results({ hits, selectedIds, onToggle }: Pick<Props,'selectedIds'|'onToggle'> & {hits:Hit[]}) {
  const exactCount = hits.filter(h=>h.exact).length;
  const [exact, setExact] = useState(exactCount>0);
  const [visible,setVisible] = useState(6);
  const group = hits.filter(h=>h.exact===exact);
  return <>
    <div className="mt-4 flex flex-wrap gap-2" aria-live="polite">
      {[true,false].map(value=>{
        const count = value ? exactCount : hits.length-exactCount;
        return <button type="button" key={String(value)} disabled={!count} aria-pressed={value===exact}
          onClick={()=>{setExact(value); setVisible(6);}}
          className="rounded-full border border-borderc px-3 py-2 text-xs aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent disabled:opacity-60">
          {value?'完整匹配':'部分重合'} · {count}
        </button>;
      })}
    </div>
    {!hits.length ? <p className="mt-4 text-sm text-ink-muted">已收录的派行中暂未找到相同字序。可缩短到相邻两三字，或核对繁简异写后再查。</p>
      : !exact && <p className="mt-3 text-xs text-ink-muted">仅列连续相同的两字及以上片段，按最长重合字数排列。请核对未匹配的字。</p>}
    <div className="mt-3 grid gap-3 lg:grid-cols-2">
      {group.slice(0,visible).map(hit=><Entry key={hit.village.id} hit={hit} selectedIds={selectedIds} onToggle={onToggle} />)}
    </div>
    {group.length>visible && <button type="button" className="mt-3 w-full rounded-lg border border-borderc py-3 text-sm text-accent"
      onClick={()=>setVisible(n=>n+6)}>加载更多（已显示 {visible} / {group.length}）</button>}
  </>;
}

export function PoemLookup({villages,query,onQuery,selectedIds,onToggle}:Props) {
  const hits = useMemo(()=>lookupPoems(villages,query),[villages,query]);
  const error = validatePoemQuery(query);
  const term = normalizeText(query);
  return <section className="exhibit-card rounded-2xl p-4 text-ink sm:p-6">
    <h2 className="font-serif text-xl font-bold">字辈反查</h2>
    <p className="mt-2 text-sm leading-relaxed text-ink-muted">按长幼顺序输入自己和亲人的辈分字，建议连续输入三字以上。常见繁简字可互查，重合只能作为查谱线索。</p>
    <label className="mt-4 flex items-center gap-2 rounded-xl border border-borderc bg-canvas px-3 focus-within:border-accent">
      <Search aria-hidden className="h-4 w-4 shrink-0 text-ink-muted" />
      <input value={query} aria-label="连续辈分字" placeholder="例如，观能以正" onChange={e=>onQuery(e.target.value)}
        className="min-w-0 flex-1 bg-transparent py-3 text-base outline-none" />
      {query && <button type="button" className="p-1 text-xs text-accent" onClick={()=>onQuery('')}>清空</button>}
    </label>
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
      <span>试一试</span>{['观能以正','宗保大应','复廷日光'].map(q=><button type="button" key={q} onClick={()=>onQuery(q)}
        className="rounded-full bg-accent-soft px-3 py-1.5 text-accent">{q}</button>)}
    </div>
    {error ? <p role="alert" className="mt-3 text-sm text-ink-muted">{error}</p> : term && <>
      {Array.from(term).length===1 && <p className="mt-3 text-sm text-ink-muted">单字可能对应多个支系或多个世次，请结合相邻辈分字核对。</p>}
      <Results key={term+'-'+hits.length} hits={hits} selectedIds={selectedIds} onToggle={onToggle} />
    </>}
  </section>;
}
