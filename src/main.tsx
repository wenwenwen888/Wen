import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';
import './styles/print.css';

// 标记前端入口已成功接管，防止 index.html 兜底看门狗误触发
(window as unknown as { __WEN_MOUNTED__?: boolean }).__WEN_MOUNTED__ = true;

// 仅在生产环境注册 PWA Service Worker（支持离线查阅已访问村落与地图，网络优先防白屏）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// 清理自动恢复刷新时附带的临时 _r 参数，保持地址栏干净
try {
  const curUrl = new URL(window.location.href);
  if (curUrl.searchParams.has('_r')) {
    curUrl.searchParams.delete('_r');
    window.history.replaceState(null, '', curUrl.pathname + curUrl.search + curUrl.hash);
  }
} catch {}

// 处理发布更新后旧页面异步分片哈希失效导致的 Vite preloadError（单次自动无感刷新）
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'wen_chunk_reload_at';
    const last = Number(sessionStorage.getItem(key) || '0');
    if (Date.now() - last > 15000) {
      sessionStorage.setItem(key, String(Date.now()));
      const u = new URL(window.location.href);
      u.searchParams.set('_r', String(Date.now()));
      window.location.replace(u.toString());
    }
  } catch {
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
