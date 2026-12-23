import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { useApp } from '../context/AppContext';
import { chapter, chapterLead, migrationStories, storyCaution, storyEmpty } from '../utils/migrationStory.js';
import { RouteEvidence } from './EvidenceLink';

type Story = ReturnType<typeof migrationStories>[number];
type Leg = Story['path'][number];

// Only enrich an indexed reference when it still corresponds to the same
// village, direction and source. Keep the original wording on any mismatch.
function RecordText({leg,record}:{leg:Leg;record:Leg['records'][number]}) {
  const {owner,ref} = record;
  const {ensureVillageDetail} = useApp();
  const [full,setFull] = useState<Village|null>(null);
  const [failed,setFailed] = useState(false);
  useEffect(()=>{
    if (owner._detailLoaded) return;
    let live = true;
    ensureVillageDetail(owner.id).then(v=>{
      if (!live) return;
      if (v?._detailLoaded) setFull(v);
      else setFailed(true);
    }).catch(()=>{if (live) setFailed(true);});
    return ()=>{live=false;};
  },[owner,ensureVillageDetail]);
  const v = owner._detailLoaded ? owner : full;
  const side = owner.id===leg.from.id ? 'to':'from';
  const row = v?.migrations[side][owner.migrations[side].indexOf(ref)];
  const match = row && !row.derived && row.villageId===ref.villageId &&
    row.place===ref.place && row.findingItem===ref.findingItem;
  const route = match ? row : ref;
  const findings = route.findingItem ? v?.findings?.filter(f=>f.item===route.findingItem) : [];
  const finding = findings?.length===1 ? findings[0] : undefined;
  return <div className="mt-2 space-y-1 text-xs leading-6 text-ink-muted">
    {route.detail && <p className="whitespace-pre-wrap border-l-2 border-borderc pl-3">{route.detail}</p>}
    {failed && <p>详情未载入，仅列索引。请打开村档重试。</p>}
    {finding && <p>{finding.status} · {finding.source || '出处待补'}{' '}
      {finding.url && /^https?:\/\//i.test(finding.url) && <a href={finding.url} target="_blank" rel="noreferrer" className="text-accent underline">原始出处 ↗</a>}
    </p>}
    <RouteEvidence id={owner.id} route={route}/>
    {!route.findingItem && <p>本段未绑定本村的逐项考证，需核查原文。</p>}
    <Link to={'/villages/'+owner.id+'#sec-migration'} target="_blank" rel="noreferrer" className="inline-block text-accent underline">{owner.name} · 查迁徙记载 ↗</Link>
  </div>;
}

function Reader({story}:{story:Story}) {
  const [step,setStep] = useState(0);
  const leg = story.path[step];
  const part = chapter(leg);
  return <>
    <div role="group" aria-label="按路段阅读" className="flex flex-wrap gap-2">
      {story.path.map((l,i)=><button key={l.from.id} aria-pressed={step===i} onClick={()=>setStep(i)}
        className="max-w-full rounded-lg border border-borderc px-3 py-2 text-left text-xs text-accent aria-pressed:bg-accent aria-pressed:text-white">
        {i+1} · 至{l.to.name}
      </button>)}
    </div>
    <article className="rounded-xl bg-canvas p-4">
      <div className="flex items-center justify-between text-xs text-accent">
        <button disabled={!step} onClick={()=>setStep(step-1)} className="py-2 disabled:opacity-40">← 上一段</button>
        <span>第 {step+1} / {story.path.length} 段</span>
        <button disabled={step===story.path.length-1} onClick={()=>setStep(step+1)} className="py-2 disabled:opacity-40">下一段 →</button>
      </div>
      <h4 role="status" className="font-serif text-lg font-bold">{part.title}</h4>
      <p className="mt-2 text-sm leading-7">{chapterLead(story.path,step)}</p>
      {part.caution && <p className="my-1 text-sm font-medium text-accent">{part.caution}</p>}
      {leg.records.map((record,i)=><div key={step+'-'+i} className="mt-3 border-t border-borderc pt-3">
        <p className="font-serif text-base leading-8">{part.lines[i]}</p>
        <RecordText leg={leg} record={record}/>
      </div>)}
      {leg.records.length>1 && <p className="mt-2 text-xs text-ink-muted">不同村档可能转引同一材料，不能重复计证。</p>}
    </article>
  </>;
}

export function MigrationStory({villages,selected}:{villages:Village[];selected:Village[]}) {
  const stories = useMemo(()=>migrationStories(villages,selected),[villages,selected]);
  const [key,setKey] = useState('');
  const story = stories.find(s=>s.key===key) || stories[0];
  return <section className="min-w-0 space-y-4 break-words rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed" aria-label="家族迁徙故事">
    <h3 className="font-serif text-lg font-bold">家族迁徙故事</h3>
    {!story ? <p>{storyEmpty}</p> : <>
      <p className="text-xs text-ink-muted">{storyCaution} 共同上游通往不同村落的线路分别列出。</p>
      <label className="block font-medium">选择线路 · {stories.length} 条
        <select className="mt-2 block w-full truncate rounded-lg border border-borderc bg-canvas p-2 text-base" value={story.key} onChange={e=>setKey(e.target.value)}>
          {stories.map((s,i)=><option key={s.key} value={s.key}>{i+1} · {s.title}</option>)}
        </select>
      </label>
      <p className="text-sm text-accent">{story.title}</p>
      <Reader key={story.key} story={story}/>
    </>}
  </section>;
}
