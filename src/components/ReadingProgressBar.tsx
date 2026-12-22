import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * 固定在顶栏底缘的 2px 朱砂极细阅读进度条。
 * 页面未滚动或内容不足一屏时自动淡隐，长文阅读时平滑推进。
 */
export const ReadingProgressBar: React.FC = () => {
  const { pathname, search } = useLocation();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      const doc = document.documentElement;
      const maxScroll = doc.scrollHeight - window.innerHeight;
      if (maxScroll <= 120) {
        setProgress(0);
        return;
      }
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      setProgress(ratio);
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [pathname, search]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden bg-transparent"
    >
      <div
        className="h-full origin-left bg-accent transition-[opacity] duration-200"
        style={{
          transform: `scaleX(${progress})`,
          opacity: progress > 0.01 ? 0.92 : 0,
        }}
      />
    </div>
  );
};
