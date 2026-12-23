import { useMemo, useState } from 'react';
import { familySheet, sheetSvg } from '../utils/familySheet.js';
import type { familyGraph } from '../utils/familyGraph.js';
import type { Village } from '../types/wen';

type Sheet = ReturnType<typeof familySheet>;

async function renderPng(svg:Blob,sheet:Sheet) {
  // Rasterize a single 2160 × 3520 page at a time to bound mobile canvas memory.
  const url = URL.createObjectURL(svg);
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    await new Promise<void>((resolve,reject)=>{
      image.onload=()=>resolve();
      image.onerror=()=>reject(new Error('SVG 解码失败'));
      image.src=url;
    });
    canvas.width=sheet.width*2;
    canvas.height=sheet.height*2;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('画布不可用');
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise<Blob>((resolve,reject)=>
      canvas.toBlob(blob=>blob ? resolve(blob) : reject(new Error('PNG 编码失败')),'image/png'));
  } finally {
    URL.revokeObjectURL(url);
    canvas.width=canvas.height=0;
  }
}

export function FamilyDownload({tree,selected}:{tree:ReturnType<typeof familyGraph>;selected:Village[]}) {
  const [page,setPage] = useState(0);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const sheet = useMemo(()=>{
    try {return familySheet(tree,selected);}
    catch {return null;}
  },[tree,selected]);
  if (!sheet) return <p className="text-xs text-ink-muted">无法完整排版当前世系，请减少所选村档后重试。</p>;
  const count = sheet.parts.length;
  async function save(format:'png'|'svg') {
    if (!sheet || busy) return;
    setBusy(true);
    setNotice('正在生成世系图…');
    try {
      const png = format==='png';
      const svg = new Blob([sheetSvg(sheet,png?page:undefined)],{type:'image/svg+xml;charset=utf-8'});
      const file = png ? await renderPng(svg,sheet) : svg;
      const link = document.createElement('a');
      const url = URL.createObjectURL(file);
      link.href=url;
      link.download='温氏世系树-'+selected.map(v=>v.name).join('-').replace(/[\\/:*?"<>|]/g,'-').slice(0,48)+
        (png && count>1 ? '-第'+(page+1)+'页' : '')+'.'+format;
      document.body.append(link);
      try { link.click(); }
      finally { link.remove(); window.setTimeout(()=>URL.revokeObjectURL(url),60000); }
      setNotice((png?'第 '+(page+1)+' 页 PNG':'完整 SVG')+' 已生成，请在下载列表或预览页保存。');
    } catch {
      setNotice(format==='png'?'无法生成 PNG，请改用完整 SVG 或换用其他浏览器。':'导出失败，请检查浏览器下载权限后重试。');
    } finally {setBusy(false);}
  }
  return <details className="rounded-lg border border-borderc bg-surface px-3 text-xs leading-6">
    <summary className="cursor-pointer py-2 font-medium text-accent">导出高清世系树 · {count} 页</summary>
    <p className="text-ink-muted">含收起的分支、关系标记与出处。PNG 每页 2160 × 3520 像素，SVG 含全部页面，可无损放大。</p>
    <div className="my-2 flex flex-wrap items-center gap-2">
      {count>1 && <select aria-label="PNG 页码" disabled={busy} value={page}
        onChange={e=>{setPage(Number(e.target.value));setNotice('');}}
        className="rounded-lg border border-borderc bg-canvas px-2 py-2 text-base">
        {sheet.parts.map((_,i)=><option key={i} value={i}>第 {i+1} 页</option>)}
      </select>}
      <button type="button" disabled={busy} className="rounded-lg bg-accent px-3 py-2 text-white disabled:opacity-50" onClick={()=>save('png')}>下载 PNG</button>
      <button type="button" disabled={busy} className="rounded-lg border border-borderc px-3 py-2 text-accent disabled:opacity-50" onClick={()=>save('svg')}>下载完整 SVG</button>
    </div>
    <p role="status" className="text-ink-muted">{notice}</p>
  </details>;
}
