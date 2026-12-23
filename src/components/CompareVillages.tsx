import { FieldSource } from './EvidenceLink';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Village } from '../types/wen';
import { coverage } from '../coverage.js';
import { hallEvidence } from '../utils/hallEvidence.js';

const rows: [string, (v:Village)=>string | undefined][] = [
  ['所在地区', v=>v.regionPath.slice(0,4).join(' · ')],
  ['宗祠', v=>hallEvidence(v.ancestralHall).shrineName],
  ['堂号', v=>hallEvidence(v.ancestralHall).hallName],
  ['支脉', v=>v.lineage.branchName],
  ['开基祖', v=>v.lineage.founder],
  ['迁入线索', v=>v.migrations.from.map(x=>x.place).join('、')],
  ['迁出线索', v=>v.migrations.to.map(x=>x.place).join('、')],
  ['字辈', v=>v.lineage.generationPoem?.join('')],
  ['起排', v=>v.lineage.poemStartGeneration ? '第 '+v.lineage.poemStartGeneration+' 世' : '未核实'],
  ['字辈原注', v=>v.lineage.generationPoemNote],
  ['有据项目', v=>coverage(v).complete.join('、') || '暂无或未评分'],
  ['待核项目', v=>coverage(v).pending.join('、') || '—'],
];

export function CompareVillages({villages,remove,clear}:{villages:Village[]; remove:(id:string)=>void; clear:()=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [differences,setDifferences] = useState(false);
  const visible = differences ? rows.filter(([,value])=>
    new Set(villages.map(v=>value(v)?.trim() || '待考')).size>1) : rows;
  if (!villages.length) return null;
  return <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[45] lg:bottom-5 mx-auto flex max-w-xl items-center gap-3 rounded-xl border border-borderc bg-surface p-3 text-xs text-ink shadow-xl">
    <div className="min-w-0 flex-1">
      <p aria-live="polite" className="mb-1 font-medium">已选 {villages.length}/3 村 · {villages.length===1?'再选一村即可对比':'可跨地区选择'}</p>
      <div className="flex gap-2">{villages.map(v=><button className="truncate text-accent" key={v.id} aria-label={'移除'+v.name} onClick={()=>remove(v.id)}>{v.name} ×</button>)}</div>
    </div>
    <button onClick={clear}>清空</button>
    <button className="rounded-lg bg-accent px-3 py-2 text-white disabled:opacity-50" disabled={villages.length<2} onClick={()=>dialog.current?.showModal()}>开始对比</button>
    <dialog ref={dialog} aria-label="村落对比" className="m-auto max-h-[85dvh] w-[94vw] max-w-4xl rounded-xl bg-surface p-0 text-ink backdrop:bg-black/50">
      <div className="sticky top-0 z-10 flex items-center justify-between bg-surface px-4 py-3"><h2 className="font-serif text-lg font-bold">村落对比</h2><Link className="rounded-lg bg-accent px-3 py-2 text-white" to={'/roots?tab=read&ids='+villages.map(v=>v.id).join(',')}>世系对读与报告</Link><button className="p-2 text-accent" onClick={()=>dialog.current?.close()}>关闭</button></div>
      <p className="px-4 pb-3 text-sm">同堂号、同字辈仅供查谱参考。缺项也计入差异。</p>
      <label className="flex items-center gap-2 px-4 pb-3"><input type="checkbox" checked={differences} onChange={e=>setDifferences(e.target.checked)}/>只看差异（{visible.length} 项）</label>
      <div className="overflow-x-auto">
      <table style={{minWidth:88+villages.length*196}} className="w-full table-fixed text-left text-sm leading-relaxed">
        <thead><tr><th className="sticky left-0 w-20 bg-surface p-2">村档</th>{villages.map(v=><th key={v.id} className="break-words p-2"><Link state={{fromDirectory:true}} className="text-accent underline" to={'/villages/'+v.id}>{v.name}</Link></th>)}</tr></thead>
        <tbody>{!visible.length && <tr><td className="p-4" colSpan={villages.length+1}>所列字段相同，仍需核对原始材料。</td></tr>}{visible.map(([label,value])=><tr key={label} className="border-t border-borderc align-top odd:bg-canvas"><th scope="row" className="sticky left-0 bg-surface p-2 text-xs text-ink-muted">{label}</th>{villages.map(v=><td key={v.id} className="break-words p-2">{value(v)||'待考'}<FieldSource v={v} label={label}/></td>)}</tr>)}</tbody>
      </table>
      </div>
    </dialog>
  </div>
}
