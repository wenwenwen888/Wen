import { withRoute } from '../utils/readingSelection.js';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import type { Village } from '../types/wen';
import { migrationCitation, migrationIndex, migrationMatches } from '../utils/migrationLookup.js';

type Field = 'founder' | 'origin' | 'destination';
type Props = Record<Field,string> & {
  villages:Village[];
  selectedIds:string[];
  onChange:(key:Field,value:string)=>void;
  onTrace:(ids:string[])=>void;
  onToggle:(id:string)=>void;
};
type Route = ReturnType<typeof migrationIndex>[number];

function RouteMaterial({row}:{row:Route}) {
  const {ensureVillageDetail} = useApp();
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState(false);
  const [material,setMaterial] = useState<ReturnType<typeof migrationCitation>>(null);
  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const full = row.v._detailLoaded ? row.v : await ensureVillageDetail(row.v.id);
      const result = full && migrationCitation(full,row);
      if (!result) throw Error();
      setMaterial(result);
    } catch { setError(true); }
    finally { setLoading(false); }
  };
  if (!material) return <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
    <span className="text-ink-muted">{error?'未能载入该段材料，请联网重试。':row.ref.findingItem?'有出处索引，需核对原文':'未绑定逐段出处，暂作线索'}</span>
    <button type="button" className="py-2 font-medium text-accent underline" disabled={loading} onClick={load}>{loading?'载入中…':error?'重试':'查看迁徙记录与出处'}</button>
  </div>;
  const {ref,finding,supported} = material;
  return <div className="mt-3 space-y-2 rounded-lg bg-canvas p-3 text-xs leading-relaxed">
    <strong className={supported?'text-accent':'text-amber-700'}>{supported?'迁徙事项有据，具体人物和世次仍需核对':'迁徙线索待核'}</strong>
    {ref.detail && <p>{ref.detail}</p>}
    {finding ? <>
      <p className="font-medium">{finding.item} · {finding.status}</p>
      <p>{finding.detail}</p>
      {finding.url && /^https?:\/\//.test(finding.url)
        ? <a className="inline-block break-all text-accent underline" href={finding.url} target="_blank" rel="noreferrer">{finding.source || '查阅原文'} ↗</a>
        : <p>{finding.source}</p>}
    </> : <p className="text-ink-muted">此段没有唯一对应的考证条目，请查阅记录所在村档。</p>}
  </div>;
}

const fields = [
  ['founder','始迁祖或迁徙人物','如 秉习公'],
  ['origin','迁出地','如 井头寮'],
  ['destination','迁入地','如 合胜村']
] as const;

export function MigrationLookup(props:Props) {
  const {villages,founder,origin,destination,onChange,selectedIds,onToggle} = props;
  const rows = useMemo(()=>migrationIndex(villages),[villages]);
  const hits = useMemo(()=>migrationMatches(rows,{founder,origin,destination}),[rows,founder,origin,destination]);
  const active = fields.some(([key])=>props[key].trim());
  const [limit,setLimit] = useState(6);

  function villageActions(v:Village) {
    const selected = selectedIds.includes(v.id);
    return <div key={v.id} className="flex flex-wrap items-center justify-between gap-x-3">
      <Link target="_blank" rel="noreferrer" className="min-w-0 flex-1 break-words py-2 text-accent underline" to={'/villages/'+v.id+'#sec-lineage'}>{v.name} ↗</Link>
      <button type="button" className="rounded-lg border border-borderc px-3 py-2 text-xs text-accent disabled:opacity-60" aria-pressed={selected}
        disabled={!selected && selectedIds.length>=3} onClick={()=>onToggle(v.id)}>
        {selected?'移出对读':selectedIds.length>=3?'已选满 3 村':'加入对读'}
      </button>
    </div>;
  }
  return <section className="min-w-0 space-y-4 text-sm text-ink" aria-label="迁徙线索查询">
    <p className="text-xs leading-relaxed text-ink-muted">任选一项开始。多项须在同一段迁徙记录中匹配。若该段未列人物，会查记录所在村的开基祖栏，不能据此认定本人迁居。</p>
    <div className="grid gap-3 sm:grid-cols-3">
      {fields.map(([key,label,example])=><label key={key} className="min-w-0 font-medium">
        {label}
        <input type="search" value={props[key]} onChange={e=>{setLimit(6);onChange(key,e.target.value);}}
          className="mt-1.5 w-full rounded-lg border border-borderc bg-canvas px-3 py-2.5 text-base focus:border-accent" placeholder={example}/>
      </label>)}
    </div>
    {!active ? <p className="text-xs text-ink-muted">可试查“井头寮”迁往“合胜村”，展开记录查看分迁依据。</p>
      : <p role="status" className="text-xs leading-relaxed text-ink-muted">{hits.length ? '找到 '+hits.length+' 条记录。同一路段可能见于不同村档，关联按档案引用列出，不代表已证同宗。' : '未找到同时符合条件的迁徙记录。可用旧地名或减少一项条件再查。'}</p>}
    <div className="grid items-start gap-3 lg:grid-cols-2">
      {hits.slice(0,limit).map(row=>{
        const {v,peer,ref} = row;
        const pair = peer && (row.direction==='from' ? withRoute(selectedIds,peer.id,v.id) : withRoute(selectedIds,v.id,peer.id));
        return <article key={row.id} className="min-w-0 break-words rounded-xl border border-borderc bg-surface p-4">
          <p className="text-xs text-ink-muted">{v.regionPath.slice(0,4).join(' · ')} · {ref.dynastyOrPeriod || '年代待考'}</p>
          <h3 className="mt-2 font-serif text-base font-bold">{row.direction==='from'?ref.place:(ref.ownerPlace || v.name)} → {row.direction==='from'?(ref.ownerPlace || v.name):ref.place}</h3>
          <p className="mt-2 text-xs leading-relaxed">{ref.ancestor?'迁徙人物 · '+ref.ancestor:'村档开基祖栏 · '+(v.lineage.founder || '待考')}</p>
          <RouteMaterial row={row}/>
          <div className="mt-3 space-y-1 border-t border-borderc pt-2 text-xs">
            <p className="text-ink-muted">记录所在村档</p>{villageActions(v)}
            {peer && peer.id!==v.id && <>
              <p className="text-ink-muted">该段引用的村档</p>{villageActions(peer)}
              {pair ? <button className="w-full rounded-lg bg-accent px-3 py-2 text-white" onClick={()=>props.onTrace(pair)}>选入两地并追踪迁徙 →</button>
                : <p className="text-ink-muted">加入两地将超过三村，请先移除其他村档。</p>}
            </>}
          </div>
        </article>;
      })}
    </div>
    {hits.length>limit && <button type="button" className="w-full rounded-lg border border-borderc py-3 text-accent" onClick={()=>setLimit(n=>n+6)}>继续查看（已显示 {limit} / {hits.length}）</button>}
  </section>;
}
