import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

const positions = new Map<string, {top:number; list:number}>();

export const ScrollToTop: React.FC = () => {
  const {pathname, hash, key} = useLocation();
  const action = useNavigationType();
  const last = useRef('');
  useLayoutEffect(()=>{
    const original = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return ()=>{ history.scrollRestoration = original; };
  },[]);
  useLayoutEffect(()=>{
    const cards = () => document.getElementById('directory-cards');
    const saved = action === 'POP' ? positions.get(key) : undefined;
    const remember = () => {
      if (pathname !== '/villages') return;
      if (positions.size > 80) positions.delete(positions.keys().next().value!);
      positions.set(key,{top:window.scrollY,list:cards()?.scrollTop || 0});
    };
    const previous = last.current;
    last.current = pathname;
    if (!hash && !saved && pathname!==previous) window.scrollTo({top:0,behavior:'instant'});
    // Lazy routes and async section content can change height after the first paint.
    let stopped = false;
    const move = () => {
      if (stopped) return;
      if (hash) {
        const target = document.getElementById(hash.slice(1));
        if (target) target.scrollIntoView({block:'start',behavior:'instant'});
      } else if (saved) {
        window.scrollTo({top:saved.top,behavior:'instant'});
        cards()?.scrollTo({top:saved.list,behavior:'instant'});
      }
    };
    const observer = new ResizeObserver(move);
    const stop = () => { stopped=true; observer.disconnect(); };
    if (hash || saved) { observer.observe(document.body); move(); }
    const timeout = window.setTimeout(stop,10000);
    const events = ['wheel','touchstart','pointerdown','keydown'];
    events.forEach(name=>window.addEventListener(name,stop,{passive:true}));
    document.addEventListener('scroll',remember,true);
    if (!saved) remember();
    return ()=>{
      stop();
      clearTimeout(timeout);
      events.forEach(name=>window.removeEventListener(name,stop));
      document.removeEventListener('scroll',remember,true);
    };
  },[pathname,hash,key,action]);
  return null;
};
