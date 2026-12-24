import { Star } from 'lucide-react';
import { useUserShelf } from '../hooks/useUserShelf';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import people from '../../data/people/people.json';
import type { Family } from '../kinship.js';
import { rankRoots, describeRootMatch } from '../utils/smartRoots.js';
import { validatePoemQuery } from '../utils/poemLookup.js';
import type { Village } from '../types/wen';
import { EvidenceLink } from './EvidenceLink';

type Input = {region:string; keyword:string; poem:string};
export function SmartLookup({villages,query,onChange,selectedIds,onToggle,onRead}:{
  villages:Village[]; query:Input; onChange:(input:Input)=>void;
  selectedIds:string[]; onToggle:(id:string)=>void; onRead:()=>void;
}) {
  const { isFavorite, toggleFavorite } = useUserShelf();
  const [failedId,setFailedId] = useState('');
  const [strict,setStrict] = useState(false);
  const [limit,setLimit] = useState(8);
  const {region,keyword,poem} = query;
  const error = validatePoemQuery(poem);
  const results = useMemo(()=>error ? [] : rankRoots(villages,(people as Family).people,{region,keyword,poem}),
    [villages,region,keyword,poem,error]);
  const complete = results.filter(r=>!r.missing.length);
  const rows = strict ? complete : results;
  const update = (value:Input)=>{setLimit(8); onChange(value);};
  return <section aria-label="智能寻根" className="space-y-4">
    <div className="exhibit-card rounded-xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-bold">你还记得哪些线索？</h2>
        <button className="py-2 text-xs text-accent underline" onClick={()=>update({region:'清远',keyword:'',poem:'大所道秉观能'})}>试查清远「大所道秉观能」</button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {([['region','祖籍或所在地','如 清远 龙塘'],['keyword','先祖姓名、堂号或支脉','如 秉习'],['poem','连续字辈','如 大所道秉观能']] as const).map(([key,label,hint])=>
          <label key={key} className="text-sm font-medium">{label}
            <input type="search" autoComplete="off" className="mt-2 w-full rounded-lg border border-borderc bg-canvas px-3 py-2.5 text-base focus:border-accent focus:outline-none" placeholder={hint}
              value={query[key]} onChange={e=>update({region,keyword,poem,[key]:e.target.value})}/>
          </label>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={strict} onChange={e=>{setStrict(e.target.checked);setLimit(8);}}/>只看全部线索匹配</label>
        <p className="text-ink-muted">任填一项，多词用空格隔开。按完整匹配的项数排序，同名、同字不能证明亲缘。</p>
      </div>
    </div>
    {!error && !(region.trim()||keyword.trim()||poem.trim()) && <div className="grid gap-3 sm:grid-cols-3">
      {([
        ['1','填一条记得的线索','祖籍地、太公名字、祖祠堂号或几个连续辈分字，任填一项即可开始。'],
        ['2','勾选最多三个候选村','结果按符合项数排序，可打开村档看原文出处，再加入对比。'],
        ['3','对读世系、生成报告','在「世系对读」里核对年代与迁徙，带着「寻根报告」向长辈求证。'],
      ] as const).map(([n,title,desc])=>
        <div key={n} className="rounded-xl border border-dashed border-borderc bg-surface/60 p-4">
          <div className="flex items-center gap-2">
            <span className="seal-mark h-6 w-6 rounded-md text-xs text-accent">{n}</span>
            <span className="font-serif text-sm font-bold text-ink">{title}</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">{desc}</p>
        </div>)}
      <div className="flex flex-wrap items-center gap-2 text-xs sm:col-span-3">
        <span className="text-ink-muted">试试看：</span>
        {([
          ['清远 · 大所道秉观能',{region:'清远',keyword:'',poem:'大所道秉观能'}],
          ['新丰 · 万一郎',{region:'新丰',keyword:'万一郎',poem:''}],
          ['宁都',{region:'宁都',keyword:'',poem:''}],
          ['太原堂',{region:'',keyword:'太原堂',poem:''}],
        ] as const).map(([label,value])=>
          <button key={label} type="button" onClick={()=>update({...value})}
            className="rounded-full border border-borderc bg-canvas px-3 py-1.5 font-medium text-ink transition hover:border-accent hover:text-accent">{label}</button>)}
      </div>
    </div>}
    {error ? <p role="alert">{error}</p> : !!(region.trim()||keyword.trim()||poem.trim()) && <>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <p role="status">全部符合 <b className="text-accent">{complete.length}</b> 份 · 其他线索 {results.length-complete.length} 份</p>
        {!!selectedIds.length && <button className="rounded-lg bg-accent px-4 py-2 text-white" onClick={onRead}>{selectedIds.length===1?'核对出处':'对比已选村落'} →</button>}
      </div>
      {!!rows.length && <aside className="rounded-lg bg-canvas px-4 py-3 text-xs leading-5 text-ink-muted">
        <strong className="text-ink">如何读结果</strong>　符合项数按输入栏计算，姓名和地名可匹配部分文字。材料状态按村档主题汇总，“有据”仅表示该主题有材料通过核查，具体人物与世次仍须查原文。排名不代表亲缘概率。
      </aside>}
      {!rows.length && <p className="rounded-xl border border-dashed border-borderc p-6 text-center text-sm">
        {strict && results.length ? <button className="text-accent underline" onClick={()=>setStrict(false)}>暂无全部匹配，查看部分符合的村档</button> : '未找到匹配村档。试试旧村名、先祖别名或缩短字辈。'}
      </p>}
      <div className="grid gap-3 md:grid-cols-2">
        {rows.slice(0,limit).map(match=>{
          const {village:v,reasons,missing,count}=match;
          const {materials,checks}=describeRootMatch(match);
          const checked=selectedIds.includes(v.id);
          return <article key={v.id} className="flex min-w-0 flex-col rounded-xl border border-borderc bg-surface p-4">
            <div className="flex items-start justify-between gap-3">
              <Link target="_blank" rel="noreferrer" className="break-words font-serif font-bold hover:text-accent" to={'/villages/'+v.id}>{v.name}</Link>
              <span className="shrink-0 rounded-md bg-accent-soft px-2 py-1 text-xs text-accent">{count-missing.length}/{count} 项符合</span>
            </div>
            <p className="my-2 text-xs text-ink-muted">{v.regionPath.slice(0,4).join(' · ')}</p>
            <ul className="mb-3 flex-1 space-y-1 break-words text-sm">{reasons.map(r=><li key={r}>{r}</li>)}
              {!!missing.length && <li className="text-xs text-ink-muted">未完整匹配 · {missing.join('、')}</li>}</ul>
            <div className="mb-3 rounded-lg bg-canvas px-3 py-2 text-xs leading-5">
              <p><span className="font-medium text-accent">建议核对　</span>{checks[0]}</p>
              {checks.length>1 && <details>
                <summary className="cursor-pointer py-1 text-accent">另有 {checks.length-1} 条核对建议</summary>
                <ul className="list-disc pl-4">{checks.slice(1).map(c=><li key={c}>{c}</li>)}</ul>
              </details>}
            </div>
            <div className="flex flex-wrap items-center gap-3 border-t border-borderc pt-3 text-xs">
              {materials.length ? materials.map(({topic,status})=><Link key={topic}
                target="_blank" rel="noreferrer" className="py-1 text-accent underline underline-offset-4"
                to={'/villages/'+v.id+'?topic='+encodeURIComponent(topic)+'#sec-evidence'}>
                {topic} · {status} ↗
              </Link>) : <EvidenceLink village={v}/>}
              <button type="button" aria-pressed={isFavorite(v.id)} aria-label={'收藏'+v.name}
                className="ml-auto inline-flex items-center gap-1 py-2 text-accent"
                onClick={()=>setFailedId(toggleFavorite(v.id)?'':v.id)}>
                <Star size={15} fill={isFavorite(v.id)?'currentColor':'none'} aria-hidden/>
                {isFavorite(v.id)?'已收藏':'收藏'}
              </button>
              {failedId===v.id && <span role="alert">浏览器无法保存收藏，请检查本机存储空间或权限。</span>}
              <button disabled={!checked&&selectedIds.length>=3} aria-pressed={checked} onClick={()=>onToggle(v.id)}
                className="rounded-lg border border-accent/40 px-3 py-2 text-accent aria-pressed:bg-accent aria-pressed:text-white disabled:opacity-50">{checked?'移出对比':selectedIds.length>=3?'已选满三村':'加入对比'}</button>
            </div>
          </article>
        })}
      </div>
      {rows.length>limit && <button className="w-full rounded-lg border border-borderc py-3 text-sm text-accent" onClick={()=>setLimit(n=>n+8)}>再看 {Math.min(8,rows.length-limit)} 份</button>}
    </>}
  </section>;
}
