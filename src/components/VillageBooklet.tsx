import { residenceNote } from '../coverage.js';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';
import type { MediaAsset, Village } from '../types/wen';
import { bookletData } from '../utils/villageBooklet.js';
import '../styles/village-booklet.css';

function Source({name,url}:{name:string;url?:string}) {
  return url && /^https?:\/\//i.test(url) ?
    <a href={url} target="_blank" rel="noreferrer">{name || '查看原文'}<span className="print-only">{url}</span></a>
    : <>{name || '来源待补'}</>;
}

function Plate({image,label}:{image:MediaAsset;label:string}) {
  const [failed,setFailed] = useState(false);
  return <figure>
    {failed ? <p>图片未载入，保留原图注与出处。</p> :
      <img src={image.url} alt={image.caption || label} onError={()=>setFailed(true)}/>}
    <figcaption><b>{label}</b>　{image.caption}<br/><Source name={image.source} url={image.sourceUrl}/></figcaption>
  </figure>;
}

export function VillageBooklet({village:v}:{village:Village}) {
  const {cov,findings,routes,plates,chars,start,hall}=bookletData(v);
  const {lineage:l,ancestralHall:h}=v;
  const path='/villages/'+encodeURIComponent(v.id);
  const origin=typeof window==='undefined' ? '' : window.location.origin;
  const [printing,setPrinting]=useState(false);
  const [notice,setNotice]=useState('');
  async function printBooklet() {
    setPrinting(true);
    setNotice('');
    try {
      const pictures=Array.from(document.querySelectorAll<HTMLImageElement>('.village-book img'));
      await Promise.all(pictures.map(img=>img.decode?.().catch(()=>{})));
      await document.fonts?.ready;
      window.print();
    } catch { setNotice('无法调起打印，请使用浏览器的打印功能。'); }
    finally { setPrinting(false); }
  }
  return <div className="village-book">
    <nav className="print-hidden" aria-label="档案册操作">
      <Link to={path}><ArrowLeft size={16}/>返回村档</Link>
      <button disabled={printing} onClick={printBooklet}><Printer size={16}/>{printing?'准备中…':'打印 / 存为 PDF'}</button>
      <span role="status">{notice}</span>
    </nav>
    <article className="print-allow-split">
      <header>
        <div className="book-running">
          <span>中华温氏村落志</span>
          <span className="inline-flex items-center gap-2">
            <span>村落档案册</span>
            <span className="han-stamp han-stamp-square han-stamp-sm print-hidden" aria-hidden="true">
              档册
            </span>
          </span>
        </div>
        <h1>{v.name}</h1>
        <p className="book-region">{v.regionPath.slice(0,4).map((part,i)=><span key={i}>{part}</span>)}</p>
        <p className="book-note">档案更新　{v.updatedAt || '日期待补'}</p>
      </header>
      {plates.map(({image,label})=><Plate key={image.url} image={image} label={label}/>)}
      {!plates.length && <p className="book-note">本档暂未收录影像。</p>}
      <h2>壹　村落概况</h2>
      <p className="book-note">{residenceNote(cov)}</p>
      {v.aliases?.length ? <p>别名与旧称　{v.aliases.join('、')}</p> : null}
      <p>{v.introduction || v.summary || '村落介绍待补。'}</p>
      <div className="book-note">
        {cov.score===null ? <p>本档暂未评估材料覆盖。</p> : <>
          <p>有据项目　{cov.complete.join('、') || '暂无'}</p>
          {!!cov.pending.length && <p>仍待核查　{cov.pending.join('、')}</p>}
          {!!cov.missing.length && <p>材料待补　{cov.missing.join('、')}</p>}
        </>}
        <p>各项按材料分别核对。地名、同姓或相同字辈不能单独证明同宗。</p>
      </div>
      <h2>贰　宗祠与世系</h2>
      <dl>
        {[
          ['宗祠',hall.shrineName],['堂号',hall.hallName],['所属支脉',l.branchName],
          ['开基或始迁祖',l.founder],['档载世次',l.generationNumber ? '第 '+l.generationNumber+' 世' : ''],
          ['起算依据',l.generationBase],
        ].map(([title,value])=><div key={title}><dt>{title}</dt><dd>{value || '待核'}</dd></div>)}
      </dl>
      {h.locationNote && <p>{h.locationNote}</p>}
      {h.description && <p>{h.description}</p>}
      <h3>字辈与原注</h3>
      {chars.length ? <>
        <p className="book-poem">{chars.join('')}</p>
        <p>{start?'首字从本支第 '+start+' 世起排。':'首字世次待核，仅列原字序。'}</p>
      </> : <p>未收录字辈。</p>}
      {l.generationPoemNote && <p className="book-note">{l.generationPoemNote}</p>}
      <h2>叁　迁徙与沿革</h2>
      {!routes.length && <p>暂无迁徙记录。</p>}
      {routes.map(({direction,ref,no},i)=><div className="book-entry" key={i}>
        <h3>{direction}　{ref.place || '地名待核'}</h3>
        <p>{[ref.dynastyOrPeriod || '年代待核',ref.ancestor,ref.detail].filter(Boolean).join(' · ')}</p>
        {ref.derived && <p className="book-note">由关联村档反向整理，不作独立互证。</p>}
        {ref.findingItem && <p className="book-note">{no?'见考证〔'+no+'〕':'档注'}　{ref.findingItem}</p>}
        {ref.targetFindingItem && <p className="book-note">关联村考证　{ref.targetFindingItem}</p>}
      </div>)}
      {!!v.timeline.length && <h3>村史纪事</h3>}
      {v.timeline.map((event,i)=><div className="book-entry" key={i}><b>{event.period}　{event.title}</b><p>{event.detail}</p></div>)}
      <h2>肆　考证与出处</h2>
      {!findings.length && <p>本档暂未收录逐项考证。</p>}
      {findings.map(f=><div key={f.no} className="book-entry">
        <h3>〔{f.no}〕{f.item}　<small>{f.status || '状态待核'}</small></h3>
        <p>{f.detail}</p>
        {f.evidence.reason && <p className="book-note">{f.evidence.reason}</p>}
        <p className="book-note">出处　<Source name={f.source} url={f.url}/></p>
      </div>)}
      {!!v.newsAndSources.length && <h3>报道与参考资料</h3>}
      {v.newsAndSources.map((r,i)=><div key={i} className="book-entry">
        <Source name={r.title} url={r.url}/>　{[r.publisher,r.date].filter(Boolean).join(' · ')}
        {r.summary && <p className="book-note">{r.summary}</p>}
      </div>)}
      <footer>村档编号　{v.id}<br/><Link to={path}>{origin+path}</Link></footer>
    </article>
  </div>;
}
