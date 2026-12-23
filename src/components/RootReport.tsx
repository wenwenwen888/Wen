import family from '../../data/people/people.json';
import type { Family } from '../kinship.js';
import { useState } from 'react';
import type { Village } from '../types/wen';
import { rootReport } from '../utils/rootReport.js';

type Clues = Parameters<typeof rootReport>[1];

export function RootReport({ index, villages, clues, setNotes }: {
  index: Village[]; villages: Village[]; clues: Clues; setNotes:(text:string)=>void;
}) {
  const [notice, setNotice] = useState('');
  const date = new Date().toLocaleDateString('zh-CN');
  const sections = rootReport(villages,clues,window.location.origin,date,family as Family,index);
  const text = sections.map(s=>[s.title,...s.lines].join('\n')).join('\n\n');
  function save() {
    const url = URL.createObjectURL(new Blob(['\ufeff', text],{type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href=url;
    link.download='温氏寻根报告-'+date.split('/').join('-')+'.txt';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  return <>
    <div className="print-hidden mb-4 rounded-xl border border-borderc bg-surface p-4">
      <label className="text-sm font-medium">个人笔记（选填）
        <textarea className="mt-2 block w-full rounded-lg border border-borderc bg-canvas p-3 text-base" rows={3}
          value={clues.notes} maxLength={2000} placeholder="例如，老谱上的祖籍写作长宁，需向长辈核对旧地名。"
          onChange={e=>setNotes(e.target.value)} />
      </label>
      <p className="my-3 text-xs leading-relaxed text-ink-muted">笔记和检索词仅在本机处理，会写入导出的报告。链接只含村档选择和当前栏目。离开前可在寻根工作台保存本机进度，或下载报告。</p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button className="rounded-lg bg-accent px-4 py-2 text-white" onClick={save}>下载文字报告</button>
        <button className="rounded-lg border border-borderc px-4 py-2" onClick={()=>window.print()}>打印 / 存为 PDF</button>
        <button className="p-2 text-accent" onClick={async()=>{
          try { await navigator.clipboard.writeText(text); setNotice('已复制报告'); }
          catch { setNotice('无法使用剪贴板，请下载文字报告。'); }
        }}>复制全文</button>
        <span role="status">{notice}</span>
      </div>
    </div>
    <article className="print-allow-split space-y-6 rounded-xl border border-borderc bg-surface p-5 sm:p-8">
      {sections.map(({title,lines},i)=><section key={i} className="print-allow-split space-y-2">
        <h2 className="border-b border-borderc pb-2 font-serif text-lg font-bold text-accent">{title}</h2>
        {lines.map((line,j)=><p className="whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]" key={j}>
          {/^https?:\/\/\S+$/i.test(line) ? <a className="text-accent underline" href={line} target="_blank" rel="noreferrer">{line}</a> : line}
        </p>)}
      </section>)}
    </article>
  </>;
}
