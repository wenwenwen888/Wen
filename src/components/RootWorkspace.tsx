import { readingPanel } from '../utils/readingPanels.js';
import { WorkspaceBackup } from './WorkspaceBackup';
import { useMemo, useState } from 'react';
import type { Village } from '../types/wen';
import { useUserShelf } from '../hooks/useUserShelf';
import { readWorkspace, restoreSnapshot, workspaceKey, writeWorkspace, type Progress, type RootSnapshot } from '../utils/rootWorkspace.js';

export type { RootSnapshot };
type Props = {
  villages:Village[];
  snapshot:RootSnapshot;
  onRestore:(state:RootSnapshot)=>void;
  onToggle:(id:string)=>void;
  onRead:()=>void;
};
const input = 'min-w-0 flex-1 rounded-lg border border-borderc bg-canvas px-3 py-2 text-base';
const action = 'rounded-lg border border-borderc px-3 py-2 text-accent disabled:opacity-50';
const primary = 'rounded-lg bg-accent px-3 py-2 text-white disabled:opacity-50';
const tabs = {smart:'智能寻根',poem:'字辈反查',migration:'迁徙寻踪',read:'世系对读',report:'寻根报告'};

function viewLabel(s:RootSnapshot) {
  return s.tab==='read' ? readingPanel(s.panel)?.[1] : tabs[s.tab];
}

export function RootWorkspace({villages,snapshot,onRestore,onToggle,onRead}:Props) {
  const { favoriteIds,toggleFavorite } = useUserShelf();
  const byId = useMemo(()=>new Map(villages.map(v=>[v.id,v])),[villages]);
  const [store,setStore] = useState(()=>readWorkspace());
  const [title,setTitle] = useState('');
  const [notice,setNotice] = useState('');
  const [limit,setLimit] = useState(6);
  const {selectedIds,clues} = snapshot;
  const hasContent = selectedIds.length>0 || Object.values(clues).some(x=>x.trim());
  const names = (ids:string[])=>ids.map(id=>byId.get(id)?.name || '已失效村档').join('、');
  const reload = ()=>{setStore(readWorkspace());setNotice('');};
  function commit(next:Progress[],message:string) {
    try {
      setStore(writeWorkspace(store,next));
      setNotice(message);
      return true;
    } catch {
      setNotice('未保存。请检查存储空间与权限。如其他页面已修改进度，请重新读取。');
      return false;
    }
  }
  function save() {
    if (!hasContent) return;
    const saved = Date.now();
    const entry = {
      id:saved+'-'+Math.random().toString(36).slice(2),
      title:title.trim() || names(selectedIds) || tabs[snapshot.tab]+' · '+new Date(saved).toLocaleString('zh-CN'),
      saved,snapshot,questions:[],
    };
    if (commit([entry,...store.items],'已在本机另存进度。')) setTitle('');
  }
  function clearDamaged() {
    if (!window.confirm('无法读取的寻根进度将永久删除。确认清除此项本机数据？')) return;
    try {
      if (localStorage.getItem(workspaceKey)===store.raw) localStorage.removeItem(workspaceKey);
      reload();
    } catch { setNotice('清除失败，请检查浏览器存储权限。'); }
  }
  return <section aria-label="寻根工作台" className="my-4 space-y-4 rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed text-ink print-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-serif text-lg font-bold">寻根工作台</h2>
      <button className="py-2 text-xs text-accent underline" onClick={reload}>重新读取本机进度</button>
    </div>
    <p className="text-xs text-ink-muted">主动保存后，线索、笔记、已选村档和当前栏目会保存在此浏览器。待核问题随操作保存。使用共用设备时请留意隐私，清除浏览器数据会移除进度。</p>
    {store.error ? <p role="alert">
      {store.error==='damaged' ? <>本机进度格式异常，已暂停写入。<button className={action} onClick={clearDamaged}>清除损坏的进度</button></> : '浏览器未允许读取本机存储，暂时无法管理进度。'}
    </p> : <>
      <form className="flex gap-2" onSubmit={e=>{e.preventDefault();save();}}>
        <input className={input} autoComplete="off" aria-label="进度名称" maxLength={60} placeholder="进度名称（可选）" value={title} onChange={e=>setTitle(e.target.value)}/>
        <button className={primary} disabled={!hasContent}>另存进度</button>
      </form>
      <p className="break-words text-xs text-ink-muted">{hasContent ? [viewLabel(snapshot),names(selectedIds),clues.notes.trim() && '含笔记'].filter(Boolean).join(' · ') : '先输入线索或选择村档，再保存进度。'}</p>
      <WorkspaceBackup items={store.items} names={names} commit={commit}/>
    </>}
    <p role="status" className="text-xs font-medium text-accent">{notice}</p>
    {store.items.length>0 && <div className="space-y-2">
      <h3 className="font-medium">本机进度 · {store.items.length}</h3>
      {store.items.map(item=>{
        const restored = restoreSnapshot(item.snapshot,byId);
        const lost = item.snapshot.selectedIds.length-restored.selectedIds.length;
        const remaining = item.questions.filter(q=>!q.done).length;
        const update = (changes:Partial<Progress>)=>commit(store.items.map(p=>p.id===item.id?{...item,...changes}:p),'已更新本机进度。');
        return <details key={item.id} className="rounded-lg border border-borderc px-3">
          <summary className="cursor-pointer break-words py-3 font-medium">
            {item.id.startsWith('copy-') && <span className="mr-2 text-xs text-accent">导入副本</span>}{item.title} · 待核 {remaining}/{item.questions.length}
            <span className="mt-1 block text-xs text-ink-muted">{new Date(item.saved).toLocaleString('zh-CN')} · {viewLabel(item.snapshot)} {names(item.snapshot.selectedIds)}</span>
          </summary>
          {!!lost && <p className="text-xs">恢复时将跳过 {lost} 份失效村档，原进度仍然保留。</p>}
          <div className="flex flex-wrap gap-2">
            <button className={primary} onClick={()=>{
              if (!hasContent || window.confirm('恢复会替换当前线索、笔记和已选村档。确认继续？')) onRestore(restored);
            }}>恢复进度</button>
            <button className={action} disabled={!hasContent} onClick={()=>{
              if (window.confirm('用当前线索、笔记、栏目与已选村档覆盖这份进度？待核问题会保留。')) update({snapshot,saved:Date.now()});
            }}>用当前进度覆盖</button>
            <button className="ml-auto py-2 text-ink-muted underline" onClick={()=>{
              if (window.confirm('确定删除这份进度及其全部待核问题？')) commit(store.items.filter(p=>p.id!==item.id),'已删除本机进度。');
            }}>删除进度</button>
          </div>
          <ul className="mt-3">
            {item.questions.map((q,i)=><li key={i} className="flex items-start gap-3">
              <label className="flex min-w-0 flex-1 items-start gap-2 py-2">
                <input className="mt-1" type="checkbox" checked={q.done} onChange={()=>update({questions:item.questions.map((x,j)=>j===i?{...x,done:!x.done}:x)})}/>
                <span className={q.done?'break-words text-ink-muted line-through':'break-words'}>{q.text}</span>
              </label>
              <button className="shrink-0 py-2 text-xs text-ink-muted" aria-label={'删除问题 '+q.text} onClick={()=>{
                if (window.confirm('删除此问题？')) update({questions:item.questions.filter((_,j)=>j!==i)});
              }}>删除</button>
            </li>)}
          </ul>
          <form className="my-3 flex gap-2" onSubmit={e=>{
            e.preventDefault();
            const field = e.currentTarget.elements.namedItem('question') as HTMLInputElement;
            const text = field.value.trim();
            if (text && update({questions:[...item.questions,{text,done:false}]})) field.value='';
          }}>
            <input className={input} name="question" required autoComplete="off" maxLength={300} aria-label="待核问题" placeholder="如 迁入年代见哪一页？"/>
            <button className={action}>添加问题</button>
          </form>
        </details>;
      })}
    </div>}
    <div className="border-t border-borderc pt-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">收藏候选村 · {favoriteIds.length}</h3>
        {!!selectedIds.length && <button className={action} onClick={onRead}>对读已选 {selectedIds.length} 村</button>}
      </div>
      {!favoriteIds.length && <p className="mt-2 text-xs text-ink-muted">收藏村档后，可在这里选取最多三村对读。</p>}
      {favoriteIds.slice(0,limit).map(id=>{
        const v = byId.get(id);
        const chosen = selectedIds.includes(id);
        return <div key={id} className="flex flex-wrap items-center gap-2 py-2">
          <p className="min-w-[8rem] flex-1 break-words">{v?.name || '已失效村档'}<small className="block text-ink-muted">{v?.regionPath.slice(0,4).join(' · ')}</small></p>
          {v && <button className={action} aria-pressed={chosen} disabled={!chosen && selectedIds.length>=3} onClick={()=>onToggle(id)}>
            {chosen?'移出对读':selectedIds.length>=3?'已选满三村':'加入对读'}
          </button>}
          <button className="py-2 text-xs text-ink-muted" onClick={()=>setNotice(toggleFavorite(id)?'已取消收藏。':'取消收藏失败，请检查存储权限。')}>取消收藏</button>
        </div>;
      })}
      {favoriteIds.length>limit && <button className={action} onClick={()=>setLimit(n=>n+6)}>查看更多收藏</button>}
    </div>
  </section>;
}
