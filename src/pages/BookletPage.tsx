import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { VillageBooklet } from '../components/VillageBooklet';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import type { Village } from '../types/wen';

export default function BookletPage() {
  const {id = ''} = useParams();
  const {villages,loadingVillages,villagesError,refreshVillages,ensureVillageDetail} = useApp();
  const entry = villages.find(v=>v.id===id);
  const [loaded,setLoaded] = useState<Village|null>(null);
  const [failed,setFailed] = useState('');
  const [retry,setRetry] = useState(0);
  useDocumentMeta({title:(entry?.name || '温氏村落')+' · 村落档案册',canonicalPath:'/villages/'+encodeURIComponent(id)});
  useEffect(()=>{
    if (!entry || loadingVillages || villagesError) return;
    let active=true;
    setFailed('');
    void ensureVillageDetail(id).then(row=>{
      if (!active) return;
      if (row?._detailLoaded && row.id===id) setLoaded(row);
      else setFailed(id);
    }).catch(()=>{if (active) setFailed(id);});
    return ()=>{active=false;};
  },[entry,id,loadingVillages,villagesError,ensureVillageDetail,retry]);
  if (villagesError || failed===id) return <p role="alert" className="p-8">
    档案册未能载入，请检查网络。
    <button className="p-2 text-accent underline" onClick={()=>villagesError?void refreshVillages():setRetry(n=>n+1)}>重新载入</button>
  </p>;
  if (!loadingVillages && !entry) return <p className="p-8">未找到村档。<Link className="text-accent underline" to="/villages">返回村落名录</Link></p>;
  if (loadingVillages || !loaded || loaded.id!==id) return <p role="status" className="p-8">正在编排村落档案册…</p>;
  return <VillageBooklet key={id} village={loaded}/>;
}
