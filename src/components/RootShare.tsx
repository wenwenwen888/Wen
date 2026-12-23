import { useEffect, useRef, useState } from 'react';
import { Share2 } from 'lucide-react';
import type { Village } from '../types/wen';
import { publicRootLink } from '../utils/rootShare.js';

type Share = NonNullable<ReturnType<typeof publicRootLink>>;
const button = 'min-h-11 rounded-lg border border-borderc bg-surface px-3 py-2 text-sm text-accent';

function ShareActions({link}:{link:Share}) {
  const field = useRef<HTMLInputElement>(null);
  const [notice,setNotice] = useState('');
  const [qr,setQr] = useState('');
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    let active = true;
    import('qrcode').then(({default:QR})=>QR.toDataURL(link.url,{
      width:600,margin:4,errorCorrectionLevel:'M',
    })).then(result=>{if (active) setQr(result);})
      .catch(()=>{if (active) setQr('failed');});
    return ()=>{active=false;};
  },[link.url,retry]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
    } catch {
      field.current?.focus();
      field.current?.select();
      try {
        if (!document.execCommand('copy')) throw Error();
      } catch {
        setNotice('无法自动复制，请长按上方链接手动复制。');
        return;
      }
    }
    setNotice('已复制公开村档链接。');
  }

  async function send() {
    try {
      await navigator.share({title:link.title,url:link.url});
      setNotice('已调用系统分享。');
    } catch (error) {
      setNotice(error instanceof Error && error.name==='AbortError'?'已取消分享。':'系统分享不可用，请复制链接或扫描二维码。');
    }
  }

  return <div className="grid items-center gap-3 pb-4 text-sm leading-relaxed sm:grid-cols-[minmax(0,1fr)_11rem]">
    <div className="min-w-0 space-y-3">
      <p>链接仅包含所选村档编号和栏目。对方会看到当前公开资料，不会收到你的检索词、个人笔记、收藏或待核问题。</p>
      {link.preview && <p className="text-xs text-ink-muted">当前使用预览地址。收件设备须能访问此站点，本机地址仅限本机打开。</p>}
      <input ref={field} aria-label="公开村档链接" readOnly value={link.url} onFocus={e=>e.currentTarget.select()}
        className="block min-h-11 w-full rounded-lg border border-borderc bg-canvas px-3 text-base"/>
      <div className="flex flex-wrap gap-2">
        <button className="min-h-11 rounded-lg bg-accent px-4 py-2 text-white" type="button" onClick={copy}>复制链接</button>
        {typeof navigator!=='undefined' && typeof navigator.share==='function' &&
          <button type="button" className={button} onClick={send}>系统分享</button>}
        <a className={button} target="_blank" rel="noreferrer" href={link.url}>预览分享页 ↗</a>
      </div>
      <p role="status" className="text-xs text-accent">{notice}</p>
    </div>
    <div className="text-center text-xs text-ink-muted">
      {!qr ? <p role="status">正在本机生成二维码…</p> : qr==='failed' ?
        <button type="button" className={button} onClick={()=>{setQr('');setRetry(n=>n+1);}}>二维码生成失败，点此重试</button>
        : <><img className="mx-auto w-44 max-w-full rounded" width={176} height={176} src={qr} alt={link.title+'二维码'}/>
          <a className="inline-block py-3 text-accent underline" href={qr} download="温氏寻根二维码.png">保存二维码</a></>}
    </div>
  </div>;
}

export function RootShare({selected,panel}:{selected:Village[];panel:string}) {
  const [open,setOpen] = useState(false);
  if (!selected.length) return null;
  const link = publicRootLink(typeof window==='undefined'?'https://www.wenxing.wiki':window.location.origin,
    selected.map(v=>v.id),panel);
  if (!link) return <p className="print-hidden text-sm">无法生成链接，请重新选择一至三个村档。</p>;
  return <details className="print-hidden mb-4 rounded-xl border border-borderc bg-surface px-4 text-ink"
    onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary className="flex cursor-pointer items-center gap-2 py-3 text-sm font-medium text-accent">
      <Share2 aria-hidden size={16} />{panel==='report'?'分享公开版报告':'分享所选村档'} · 链接与二维码<span aria-hidden className="ml-auto">{open?'−':'+'}</span>
    </summary>
    {open && <ShareActions key={link.url} link={link}/>}
  </details>;
}
