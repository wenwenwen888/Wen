import '../styles/root-report.css';
import family from '../../data/people/people.json';
import type { Family } from '../kinship.js';
import { memo, useMemo, useState } from 'react';
import type { Village } from '../types/wen';
import { clueLines, rootReport } from '../utils/rootReport.js';

type Clues = Parameters<typeof rootReport>[1];

// Keep the same wording and order as the text download. Group a finding
// with its status, source and link so a short citation can print together.
function groupLines(lines:string[], evidence:boolean) {
  const groups:string[][] = [];
  for (const line of lines) {
    const previous = groups[groups.length-1];
    if (previous && ((evidence && !line.startsWith('【') && previous[0].startsWith('【'))
      || /^https?:\/\/\S+$/i.test(line))) previous.push(line);
    else groups.push([line]);
  }
  return groups;
}

function ReportLine({line}:{line:string}) {
  if (/^https?:\/\/\S+$/i.test(line)) return <p className="report-link">
    <a href={line} target="_blank" rel="noreferrer">{line}</a>
  </p>;
  const label = line.match(/^(【[^】]+】|出处 · |原注 · |支持项目 · |派行 · |迁自 · |迁往 · )/)?.[0];
  return <p className={label==='出处 · ' ? 'report-source' : undefined}>
    {label && <strong>{label}</strong>}
    {line.slice(label?.length ?? 0).split(/(待核|待考|口述|异说|未经核实|未完整匹配|不能作为第二份)/).map((part,i)=>
      i%2===1 ? <mark key={i}>{part}</mark> : part)}
  </p>;
}

function jump(id:string) {
  const target = document.getElementById(id);
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'start'});
}

const ReportPart = memo(function ReportPart({title,lines,i}:{title:string;lines:string[];i:number}) {
  const evidence = title.endsWith(' · 考证与出处');
  const checklist = title==='下一步核谱';
  return <section className="report-part print-allow-split anchor-section" id={'report-part-'+i}
    tabIndex={-1} aria-labelledby={'report-title-'+i}>
    <h3 id={'report-title-'+i}><span>{String(i+1).padStart(2,'0')}</span>{title}</h3>
    {groupLines(lines,evidence).map((group,j)=><div key={j}
      className={evidence?'report-citation':checklist?'report-question':'report-line'}>
      {group.map((line,k)=><ReportLine line={line} key={k}/>)}
    </div>)}
    <button className="print-hidden" type="button" onClick={()=>jump('report-index')}>返回目录 ↑</button>
  </section>;
});

export function RootReport({ index, villages, clues, setNotes }: {
  index: Village[]; villages: Village[]; clues: Clues; setNotes:(text:string)=>void;
}) {
  const [notice, setNotice] = useState('');
  const date = new Date().toLocaleDateString('zh-CN');
  const {region,keyword,poem,founder,origin,destination} = clues;
  // Notes affect only the personal clues. Keep all derived sections stable while typing.
  const base = useMemo(()=>rootReport(villages,{region,keyword,poem,founder,origin,destination,notes:''},
    window.location.origin,date,family as Family,index),
    [villages,index,date,region,keyword,poem,founder,origin,destination]);
  const sections = [...base];
  sections[1] = {...base[1],lines:clueLines(clues)};
  const text = ()=>sections.map(s=>[s.title,...s.lines].join('\n')).join('\n\n');
  function save() {
    const url = URL.createObjectURL(new Blob(['\ufeff', text()],{type:'text/plain;charset=utf-8'}));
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
          try { await navigator.clipboard.writeText(text()); setNotice('已复制报告'); }
          catch { setNotice('无法使用剪贴板，请下载文字报告。'); }
        }}>复制全文</button>
        <span role="status">{notice}</span>
      </div>
    </div>
    <article aria-label="个人寻根报告" className="root-report print-allow-split">
      <header className="report-heading">
        <div className="report-seal" aria-hidden="true">温</div>
        <h2>{sections[0].title}</h2>
        <p>{sections[0].lines[0]}</p>
        <p className="report-villages">{villages.map(v=>v.name).join('　·　')}</p>
        {sections[0].lines.slice(1).map((line,i)=><p key={i}>{line}</p>)}
      </header>
      <nav className="report-contents print-hidden anchor-section" id="report-index" tabIndex={-1} aria-label="报告目录">
        <h3>报告目录</h3>
        <ol>
          {sections.slice(1).map(({title},i)=><li key={i}>
            <button onClick={()=>jump('report-part-'+i)} type="button">
              <span>{String(i+1).padStart(2,'0')}</span>{title}
            </button>
          </li>)}
        </ol>
      </nav>
      {sections.slice(1).map(({title,lines},i)=>
        <ReportPart key={i} title={title} lines={lines} i={i}/>
      )}
    </article>
  </>;
}
