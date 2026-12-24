import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';

/**
 * 阅读设置：把「视觉风格 / 字号 / 白话词典」三个低频开关收进一个弹层，
 * 让顶栏只保留搜索、收藏、分享等高频操作，长辈也更容易找到「大字」。
 */
export const ReadingSettingsMenu: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { theme, toggleTheme, fontScale, toggleFontScale, openGlossary } = useApp();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const themes = [
    { id: 'chronicle', label: '方志风', hint: '宣纸 · 朱砂', swatch: ['#f7f2e7', '#9a3328'] },
    { id: 'museum', label: '博物馆', hint: '素白 · 青绿', swatch: ['#f3f1ec', '#1d5456'] },
  ] as const;
  const sizes = [
    { id: 'normal', label: '标准', sample: 'text-sm' },
    { id: 'large', label: '大字', sample: 'text-lg' },
  ] as const;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="阅读设置：风格、字号与词典"
        title="阅读设置：风格、字号与词典"
        className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition ${
          open || fontScale === 'large'
            ? 'border-accent bg-accent-soft text-accent'
            : 'border-borderc bg-canvas text-ink hover:border-accent'
        }`}
      >
        <SlidersHorizontal className="h-4 w-4 shrink-0 text-accent" />
        <span className="hidden min-[380px]:inline lg:hidden xl:inline">阅读</span>
        {fontScale === 'large' && <span className="text-2xs font-semibold">大字</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="阅读设置"
          className="modal-panel z-50 rounded-2xl border border-borderc bg-surface p-3.5 text-ink max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(var(--header-h)+6px)] sm:absolute sm:right-0 sm:top-[calc(100%+8px)] sm:w-[17.5rem]"
        >
          <p className="text-2xs font-semibold tracking-wider text-ink-muted">视觉风格</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {themes.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => !active && toggleTheme()}
                  className={`relative flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                    active ? 'border-accent bg-accent-soft/60' : 'border-borderc hover:border-accent/60'
                  }`}
                >
                  <span
                    aria-hidden
                    className="h-7 w-7 shrink-0 rounded-lg border border-black/10"
                    style={{ background: `linear-gradient(135deg, ${t.swatch[0]} 50%, ${t.swatch[1]} 50%)` }}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold">{t.label}</span>
                    <span className="block text-2xs text-ink-muted">{t.hint}</span>
                  </span>
                  {active && <Check className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-accent" />}
                </button>
              );
            })}
          </div>

          <p className="mt-3.5 text-2xs font-semibold tracking-wider text-ink-muted">字号</p>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-xl border border-borderc bg-canvas p-1">
            {sizes.map((s) => {
              const active = (fontScale === 'large' ? 'large' : 'normal') === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => !active && toggleFontScale()}
                  className={`flex items-baseline justify-center gap-1 rounded-lg py-1.5 font-medium transition ${
                    active ? 'bg-accent text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span className={`font-serif ${s.sample}`}>温</span>
                  <span className="text-xs">{s.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-2xs leading-relaxed text-ink-muted">大字模式会整体放大全站文字，适合长辈阅读。</p>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openGlossary();
            }}
            className="mt-3 flex w-full items-center gap-2 rounded-xl border border-borderc bg-canvas px-3 py-2 text-left text-xs font-medium transition hover:border-accent hover:text-accent"
          >
            <BookOpen className="h-4 w-4 text-accent" />
            <span className="flex-1">宗族文化白话词典</span>
            <span className="text-2xs text-ink-muted">堂号、世、房…</span>
          </button>
        </div>
      )}
    </div>
  );
};
