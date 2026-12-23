import { useRef, useState } from 'react';
import type { Progress } from '../utils/rootWorkspace.js';
import { exportBackup, maxBackupBytes, parseBackup, planBackup } from '../utils/workspaceBackup.js';

type Props = {
  items:Progress[];
  commit:(items:Progress[],message:string)=>boolean;
  names:(ids:string[])=>string;
};
const button = 'rounded-lg border border-borderc bg-surface px-3 py-2 text-accent disabled:opacity-50';

export function WorkspaceBackup({items,commit,names}:Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [preview,setPreview] = useState<{base:Progress[];plan:ReturnType<typeof planBackup>}>();
  const plan = preview?.plan;
  function download() {
    setError('');
    try {
      const blob = new Blob([exportBackup(items)],{type:'application/json'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download='温氏寻根进度-'+new Date().toISOString().slice(0,10)+'.json';
      link.href=url;
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    } catch (e) { setError(e instanceof Error ? e.message : '无法导出，请检查浏览器下载权限。'); }
  }
  async function inspect(file:File) {
    setPreview(undefined);
    setError('');
    setBusy(true);
    try {
      if (file.size>maxBackupBytes) throw Error('文件超过 8 MB。');
      const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
      setPreview({base:items,plan:planBackup(items,parseBackup(text))});
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : '请检查文件能否读取及是否为 UTF-8 编码。');
    } finally { setBusy(false); }
  }
  return <div className="space-y-2 rounded-lg bg-canvas p-3">
    <h3 className="font-medium">进度备份与迁移</h3>
    <p className="text-xs leading-5 text-ink-muted">JSON 文件含已保存的线索、笔记、村档选择和待核问题，未加密，请妥善保管。仅在本机处理，收藏夹和未保存的内容不随备份迁移。</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} disabled={!items.length} onClick={download}>导出备份</button>
      <input type="file" hidden ref={input} accept=".json,application/json" onChange={e=>{
        const file = e.target.files?.[0];
        e.target.value='';
        if (file) void inspect(file);
      }}/>
      <button type="button" className={button} disabled={busy} onClick={()=>input.current?.click()}>{busy?'正在读取…':'导入备份'}</button>
      <span className="self-center text-xs text-ink-muted">最多 8 MB</span>
    </div>
    {error && <p role="alert" className="break-words text-xs">{error}</p>}
    {plan && <div className="space-y-2 border-t border-borderc pt-2">
      <p role="status">导入预览 · 新增 {plan.additions.length} 份，跳过重复 {plan.skipped} 份</p>
      {plan.conflicts>0 && <p className="text-xs">新增中有 {plan.conflicts} 份编号冲突，将另存副本，原进度保留。</p>}
      {plan.additions.length>0 && <ul className="max-h-48 space-y-2 overflow-auto text-xs" tabIndex={0}>
        {plan.additions.map(p=><li className="break-words" key={p.id}>{p.title} · {new Date(p.saved).toLocaleString('zh-CN')} · 待核 {p.questions.filter(q=>!q.done).length}/{p.questions.length}
          <div className="text-ink-muted">{names(p.snapshot.selectedIds)}</div>
        </li>)}
      </ul>}
      {preview.base!==items && <p role="alert">本机进度已变化，请重新选择备份。</p>}
      <div className="flex flex-wrap gap-2">
        {plan.additions.length>0 && <button type="button" disabled={preview.base!==items} className="rounded-lg bg-accent px-3 py-2 text-white disabled:opacity-50" onClick={()=>{
          if (commit(plan.merged,'已导入 '+plan.additions.length+' 份进度，原进度保留。')) setPreview(undefined);
        }}>确认导入</button>}
        <button type="button" className={button} onClick={()=>setPreview(undefined)}>取消预览</button>
      </div>
    </div>}
  </div>;
}
