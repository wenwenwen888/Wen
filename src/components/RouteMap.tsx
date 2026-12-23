import { useEffect, useMemo, useState } from 'react';
import type { Village } from '../types/wen';
import { mapLayout } from '../utils/routeMap.js';

type Point = [number,number];
type Feature = {properties:{name:string;adcode:number;centroid?:Point};geometry:
  {type:'MultiPolygon';coordinates:Point[][][]} | {type:'Polygon';coordinates:Point[][]}};
type Base = {name:string;center?:Point;d:string}[];

async function fetchFeatures(code:number,signal:AbortSignal):Promise<Feature[]> {
  const res = await fetch('/geo/'+code+'.json',{signal});
  if (!res.ok) throw Error('底图缺失');
  const {features} = await res.json();
  if (!features?.length) throw Error('底图为空');
  return features;
}

async function loadBase(province:string,signal:AbortSignal):Promise<Base> {
  const country = await fetchFeatures(100000,signal);
  const code = province && country.find(f=>f.properties.name===province)?.properties.adcode;
  const features = code ? await fetchFeatures(code,signal).catch(()=>country) : country;
  return features.filter(f=>['MultiPolygon','Polygon'].includes(f.geometry?.type)).map(({properties,geometry})=>{
    const rings = geometry.type==='MultiPolygon'?geometry.coordinates.flat():geometry.coordinates;
    return {name:properties.name,center:properties.centroid,d:rings.map(r=>'M'+r.join('L')+'Z').join('')};
  });
}

type Props = {legs:{from:Village;to:Village}[];active:number;hits:number[];onChange:(index:number)=>void};
export function RouteMap({legs,active,hits,onChange}:Props) {
  // Shared routes form branches. Number each village once and connect only
  // the explicit endpoints of each leg, never consecutive array positions.
  const stops=useMemo(()=>[...new Map(legs.flatMap(l=>[l.from,l.to]).map(v=>[v.id,v])).values()],[legs]);
  const edges=useMemo(()=>legs.map(l=>[l.from,l.to].map(v=>stops.findIndex(s=>s.id===v.id))),[legs,stops]);
  const endpoints=edges[active];
  const [focus,setFocus]=useState(false);
  const overall=useMemo(()=>mapLayout(stops,edges),[stops,edges]);
  const local=useMemo(()=>mapLayout(endpoints.map(i=>stops[i])),[stops,endpoints]);
  const focused=focus && !!local?.legs[0] && legs.length>1;
  const layout=focused ? local : overall;
  const province=stops.every(v=>v.regionPath?.[0]===stops[0].regionPath?.[0]) ? stops[0].regionPath?.[0] || '' : '';
  const [base,setBase]=useState<Base|null>(null);
  const [retry,setRetry]=useState(0);
  const available=!!layout;
  useEffect(()=>{
    if (!available) return;
    const controller=new AbortController();
    setBase(null);
    loadBase(province,controller.signal).then(data=>{
      if (!controller.signal.aborted) setBase(data);
    }).catch(()=>{if (!controller.signal.aborted) setBase([]);});
    return ()=>controller.abort();
  },[province,retry,available]);
  if (!layout || !overall) return <p className="text-xs text-ink-muted">沿线村档暂无可用坐标，请按下方地名与材料对读。</p>;
  const {labels,transform,project}=layout;
  const number=(n:number)=>focused ? endpoints[n-1]+1 : n;
  const visibleStops = focused ? endpoints.map(i=>stops[i]) : stops;
  const area:string[] = [];
  for (let i=0;i<4;i++) {
    const name = visibleStops[0].regionPath?.[i];
    if (!name || !visibleStops.every(v=>v.regionPath?.[i]===name)) break;
    if (!area.includes(name)) area.push(name);
  }
  const current=layout.legs[focused ? 0 : active];
  return <figure className="grid items-start gap-3 rounded-xl border border-borderc bg-canvas p-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <div className="min-w-0">
      {!!area.length && <p className="mb-2 text-xs font-medium text-ink-muted">{area.join(' · ')}</p>}
      {base?.length ? <svg role="img" aria-label={'沿线位置示意，当前第'+(active+1)+'段，'+legs[active].from.name+'至'+legs[active].to.name}
        viewBox="0 0 480 290" className="block w-full overflow-hidden rounded-lg bg-[#dcebef]">
        <g transform={transform} fillRule="evenodd" stroke="#a6b5aa" strokeWidth="1">
          {base.map((f,i)=><path key={i} vectorEffect="non-scaling-stroke" fill={i%2?'#f6f3e7':'#eceede'} d={f.d}/>)}
        </g>
        {base.map(({center,name},i)=>{
          if (!center) return null;
          const {x,y}=project(...center);
          if (x<36||x>444||y<20||y>270||labels.some(g=>Math.hypot(g.x-x,g.y-y)<60)) return null;
          return <text key={i} x={x} y={y} fill="#58675c" textAnchor="middle" fontSize="15">{name}</text>;
        })}
        {layout.legs.map((l,i)=>l && !focused && i!==active && <line key={i} x1={l.from.x} y1={l.from.y} x2={l.to.x} y2={l.to.y}
          stroke={hits.includes(i)?'#506a7d':'#939b9e'} strokeWidth="3" strokeDasharray="6 5"/>)}
        {current && <line x1={current.from.x} y1={current.from.y} x2={current.to.x} y2={current.to.y} stroke="#a03924" strokeWidth="5"/>}
        {labels.map(({x,y,numbers})=>{
          const selected=numbers.some((n:number)=>endpoints.includes(number(n)-1));
          const width=20+numbers.length*16;
          return <g key={numbers[0]} transform={'translate('+Math.max(width/2,Math.min(480-width/2,x))+' '+y+')'}>
            <rect x={-width/2} y="-17" width={width} height="34" rx="17" fill={selected?'#963923':'#35546b'} stroke="white" strokeWidth="2"/>
            <text textAnchor="middle" y="6" fill="white" fontSize="18" fontWeight="bold">{numbers.map(number).join('·')}</text>
          </g>;
        })}
        <text x="12" y="23" fontSize="16" fill="#41524b">北 ↑</text>
      </svg> : base===null ? <p role="status">正在读取本地底图…</p> :
        <button className="py-2 text-accent underline" onClick={()=>setRetry(n=>n+1)}>底图未载入，点击重试</button>}
      <p className="mt-2 text-sm font-medium text-accent">{endpoints[0]+1} · {legs[active].from.name} → {endpoints[1]+1} · {legs[active].to.name}</p>
      <p className="mt-2 text-xs leading-5 text-ink-muted">按今行政区和档案坐标示意。相邻点可合并编号，缺坐标处断开。连线仅示关联方向，不代表实际道路，不可用于导航。</p>
    </div>
    <figcaption className="min-w-0 space-y-2">
      <div className="flex flex-wrap gap-2">
        {legs.map((leg,i)=><button key={i} type="button" aria-pressed={i===active} disabled={!hits.includes(i)}
          aria-label={'第'+(i+1)+'段 '+leg.from.name+'至'+leg.to.name} onClick={()=>onChange(i)}
          className="min-h-11 rounded-lg border border-borderc bg-surface px-3 text-sm font-medium aria-pressed:bg-[#963923] aria-pressed:text-white disabled:opacity-50">{edges[i][0]+1} → {edges[i][1]+1}</button>)}
      </div>
      {legs.length>1 && !!base?.length && !!current && <button type="button" aria-pressed={focused}
        className="min-h-11 rounded-lg border border-borderc bg-surface px-3 text-accent" onClick={()=>setFocus(!focused)}>
        {focused?'查看全程':'聚焦所选路段'}
      </button>}
      <ol className="space-y-1">
        {stops.map((v,i)=><li key={v.id} className="text-xs leading-5">
          <span className={endpoints.includes(i)?'font-semibold text-accent':'text-ink'}>{i+1} · {v.name}</span>
          <span className="block text-ink-muted">{overall.points[i]?.label || '位置待核，未标点'}</span>
        </li>)}
      </ol>
      {!current && <p className="text-xs">本段坐标缺失或重合，未绘制连线。</p>}
    </figcaption>
  </figure>;
}
