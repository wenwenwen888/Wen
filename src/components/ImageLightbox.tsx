import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export interface LightboxItem {
  url: string;
  title?: string;
  caption: string;
  badgeText?: string;
  badgeTone?: 'emerald' | 'accent' | 'muted';
  source?: string;
  sourceUrl?: string;
  villages?: Array<{ id: string; label: string }>;
}

interface ImageLightboxProps {
  items: LightboxItem[];
  index: number | null;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  items,
  index,
  onChangeIndex,
  onClose,
}) => {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });

  const total = items.length;
  const current = index !== null ? items[index] : null;

  // 切图或关闭时复原缩放和平移
  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, [index]);

  useEffect(() => {
    if (index === null || !current) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && total > 1) {
        onChangeIndex((index - 1 + total) % total);
      } else if (e.key === 'ArrowRight' && total > 1) {
        onChangeIndex((index + 1) % total);
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(3.2, Number((s + 0.5).toFixed(2))));
      } else if (e.key === '-') {
        setScale((s) => {
          const next = Math.max(1, Number((s - 0.5).toFixed(2)));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [index, current, total, onClose, onChangeIndex]);

  if (index === null || !current) return null;

  const zoomIn = () => setScale((s) => Math.min(3.2, Number((s + 0.6).toFixed(2))));
  const zoomOut = () =>
    setScale((s) => {
      const next = Math.max(1, Number((s - 0.6).toFixed(2)));
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const toggleDoubleZoom = () => {
    if (scale > 1.1) resetZoom();
    else setScale(2.2);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) st.moved = true;
    if (scale > 1) {
      setOffset({ x: st.origX + dx, y: st.origY + dy });
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st.active) return;
    st.active = false;
    const dx = e.clientX - st.startX;
    // 未缩放时支持手指/鼠标左右轻滑切换上下张
    if (scale === 1 && total > 1 && Math.abs(dx) > 56) {
      if (dx > 0) onChangeIndex((index - 1 + total) % total);
      else onChangeIndex((index + 1) % total);
    }
  };

  const badgeCls =
    current.badgeTone === 'emerald'
      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
      : current.badgeTone === 'accent'
        ? 'bg-accent-soft text-accent'
        : 'bg-surface-muted text-ink-muted';

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm sm:bg-black/85 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="高清展品灯箱查看"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-surface shadow-2xl sm:h-auto sm:max-h-[95vh] sm:rounded-2xl sm:border sm:border-borderc"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部工具栏：页码 + 放大镜缩放控件 + 关闭 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface px-3 py-2 sm:px-4" style={{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))' }}>
          <div className="flex items-center gap-1.5 text-xs">
            {total > 1 && (
              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-2xs font-semibold text-ink">
                {index + 1} / {total}
              </span>
            )}
            {current.badgeText && (
              <span className={`rounded px-2 py-0.5 text-2xs font-semibold ${badgeCls}`}>
                {current.badgeText}
              </span>
            )}
            <span className="hidden text-2xs text-ink-muted sm:inline">
              双击图片或点放大镜可查看族谱细字，放大后可拖拽平移
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={zoomOut}
              disabled={scale <= 1}
              aria-label="缩小图片"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent disabled:opacity-40"
            >
              <ZoomOut className="h-3.5 w-3.5 shrink-0" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-2xs font-semibold text-ink">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={zoomIn}
              disabled={scale >= 3.2}
              aria-label="放大图片"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent disabled:opacity-40"
            >
              <ZoomIn className="h-3.5 w-3.5 shrink-0" />
            </button>
            {scale > 1 && (
              <button
                type="button"
                onClick={resetZoom}
                aria-label="复原缩放"
                title="复原 100%"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭灯箱"
              className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
            >
              <X className="h-4 w-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* 中央可缩放/拖拽/滑动看图舞台 */}
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onDoubleClick={toggleDoubleZoom}
          className={`relative flex min-h-[46vh] flex-1 items-center justify-center overflow-hidden bg-black/90 select-none ${
            scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
          style={{ touchAction: 'none' }}
        >
          {total > 1 && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onChangeIndex((index - 1 + total) % total);
              }}
              aria-label="上一张"
              className="absolute left-2.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/85"
            >
              <ChevronLeft className="h-5 w-5 shrink-0" />
            </button>
          )}

          <img
            src={current.url}
            alt={current.title || current.caption}
            draggable={false}
            className="max-h-[calc(100dvh-14rem)] max-w-full object-contain transition-transform duration-150 sm:max-h-[64vh]"
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            }}
          />

          {total > 1 && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onChangeIndex((index + 1) % total);
              }}
              aria-label="下一张"
              className="absolute right-2.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition hover:bg-black/85"
            >
              <ChevronRight className="h-5 w-5 shrink-0" />
            </button>
          )}
        </div>

        {/* 底部展品说明、出处与关联村档直达 */}
        <div className="max-h-[30vh] space-y-1.5 overflow-y-auto border-t border-borderc bg-surface px-3.5 py-3 text-xs sm:max-h-[24vh] sm:px-5" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          {current.title && (
            <div className="font-serif text-sm font-bold leading-snug text-ink sm:text-base">{current.title}</div>
          )}
          {current.caption && <p className="leading-relaxed text-ink-muted">{current.caption}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-2xs text-ink-muted">
            <div className="flex flex-wrap items-center gap-2">
              {current.source && <span>来源：{current.source}</span>}
              {current.sourceUrl && /^https?:\/\//.test(current.sourceUrl) && (
                <a
                  href={current.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-accent underline"
                >
                  <span>原图档案</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </div>
            {current.villages && current.villages.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {current.villages.map((v) => (
                  <Link
                    key={v.id}
                    to={`/villages/${v.id}`}
                    onClick={onClose}
                    className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-2xs font-semibold text-accent hover:bg-accent hover:text-white"
                  >
                    <span>{v.label}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
