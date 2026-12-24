import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface HeroBannerSlide {
  url: string;
  caption: string;
  region?: string;
}

interface HeroBannerCarouselProps {
  slides: HeroBannerSlide[];
  intervalMs?: number;
}

/**
 * 首页首屏「温氏宗祠」写实风貌轮播 Banner：
 * - 自动平滑淡入淡出轮播（悬停、聚焦、切后台或系统开启减少动态效果时自动暂停）
 * - 支持左右按钮、圆点直达与触屏左右滑动切换
 */
export const HeroBannerCarousel: React.FC<HeroBannerCarouselProps> = ({
  slides,
  intervalMs = 5500,
}) => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const count = slides.length;

  const go = useCallback(
    (delta: number) => {
      if (count <= 1) return;
      setActive((i) => (i + delta + count) % count);
    },
    [count]
  );

  useEffect(() => {
    if (count <= 1 || paused) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setActive((i) => (i + 1) % count);
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [count, paused, intervalMs]);

  if (count === 0) return null;
  const current = slides[active] ?? slides[0];

  return (
    <figure
      className="exhibit-card overflow-hidden rounded-2xl p-2.5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        className="group relative aspect-[16/10] w-full select-none overflow-hidden rounded-xl bg-surface-muted"
        role="region"
        aria-roledescription="carousel"
        aria-label="温氏宗祠风貌轮播"
        onTouchStart={(e) => {
          swipeStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (swipeStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? swipeStartX.current;
          const dx = endX - swipeStartX.current;
          swipeStartX.current = null;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        }}
      >
        {slides.map((slide, idx) => {
          const isCurrent = idx === active;
          return (
            <img
              key={slide.url}
              src={slide.url}
              alt={slide.caption}
              {...(idx === 0 ? { fetchpriority: 'high' } : { loading: 'lazy' })}
              decoding="async"
              aria-hidden={!isCurrent}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
                isCurrent ? 'z-10 opacity-100' : 'z-0 opacity-0'
              }`}
            />
          );
        })}

        {/* 底部极轻渐变，确保轮播指示器在亮/暗画面下均清晰可读 */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-16 bg-gradient-to-t from-black/45 via-black/15 to-transparent"
        />

        {/* 左上角地域风貌小签 */}
        {current.region && (
          <div className="pointer-events-none absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-2xs font-medium text-white backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            <span>{current.region}</span>
          </div>
        )}

        {/* 左右切换按钮 */}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="上一张宗祠风貌"
              className="absolute left-2.5 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/65 sm:h-9 sm:w-9 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="下一张宗祠风貌"
              className="absolute right-2.5 top-1/2 z-20 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition hover:bg-black/65 sm:h-9 sm:w-9 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </>
        )}

        {/* 底部轮播进度圆点 */}
        {count > 1 && (
          <div
            className="absolute bottom-2.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1.5 backdrop-blur-sm"
            role="tablist"
            aria-label="选择宗祠风貌照片"
          >
            {slides.map((slide, idx) => {
              const isCurrent = idx === active;
              return (
                <button
                  key={slide.url}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`第 ${idx + 1} 张：${slide.caption}`}
                  onClick={() => setActive(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    isCurrent ? 'w-5 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/85'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      <figcaption className="flex items-center justify-between gap-2 px-2 pb-1 pt-3 text-xs text-ink-muted">
        <span className="truncate font-medium text-ink/90">{current.caption}</span>
        {count > 1 && (
          <span className="shrink-0 font-mono text-2xs tabular-nums text-ink-muted">
            {active + 1} / {count}
          </span>
        )}
      </figcaption>
    </figure>
  );
};
