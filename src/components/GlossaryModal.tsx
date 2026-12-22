import React, { useEffect } from 'react';
import { BookOpen, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const GlossaryModal: React.FC = () => {
  const { glossaryOpen, closeGlossary, activeGlossaryTerm, historyData, openGlossary } = useApp();

  useEffect(() => {
    if (!glossaryOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeGlossary();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [glossaryOpen, closeGlossary]);

  if (!glossaryOpen) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="宗族文化白话小词典"
      onClick={closeGlossary}
    >
      <div
        className="modal-panel exhibit-card max-h-[85vh] w-full max-w-2xl overflow-hidden rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-borderc bg-surface-muted px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <BookOpen className="h-5 w-5 shrink-0 text-accent" />
            <div className="min-w-0">
              <h3 className="font-serif text-base font-semibold text-ink sm:text-lg">宗族文化白话小词典</h3>
              <p className="text-xs text-ink-muted">读懂族谱与村志里的传统名词，人人看得懂</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeGlossary}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface hover:text-ink"
            aria-label="关闭词典"
          >
            <X className="h-5 w-5 shrink-0" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto overscroll-contain p-4 sm:p-6">
          {activeGlossaryTerm ? (
            <div className="space-y-4">
              <div className="exhibit-plaque rounded-r-lg p-4">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-serif text-xl font-bold text-ink">
                    {activeGlossaryTerm.term}
                  </span>
                  {activeGlossaryTerm.pinyin && (
                    <span className="text-sm text-ink-muted">[{activeGlossaryTerm.pinyin}]</span>
                  )}
                </div>
                <p className="mt-2 font-medium text-accent">{activeGlossaryTerm.shortDef}</p>
              </div>
              <p className="text-sm leading-relaxed text-ink">{activeGlossaryTerm.plainDetail}</p>
              {activeGlossaryTerm.example && (
                <div className="rounded-lg border border-borderc bg-canvas p-3.5 text-sm text-ink-muted">
                  <span className="font-medium text-ink">举个例子：</span>
                  {activeGlossaryTerm.example}
                </div>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => openGlossary()}
                  className="text-sm font-medium text-accent hover:underline"
                >
                  ← 查看全部 {historyData.glossary.length} 个词条
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {historyData.glossary.map((item) => (
                <div
                  key={item.term}
                  className="rounded-lg border border-borderc bg-canvas/70 p-4 transition hover:border-accent"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="font-serif text-base font-semibold text-ink">
                      {item.term}{' '}
                      {item.pinyin && (
                        <span className="font-sans text-xs font-normal text-ink-muted">
                          {item.pinyin}
                        </span>
                      )}
                    </h4>
                    <span className="text-xs font-medium text-accent">{item.shortDef}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.plainDetail}</p>
                  {item.example && (
                    <p className="mt-1.5 text-xs text-ink">
                      <span className="text-ink-muted">示例：</span>
                      {item.example}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
