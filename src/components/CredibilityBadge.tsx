import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, ChevronDown, CircleDashed, Minus, ShieldCheck } from 'lucide-react';
import { topics } from '../coverage.js';
import type { VerificationStatus } from '../types/wen';

type Coverage = { score: number | null; complete: string[]; pending: string[]; missing: string[] };

const LEVEL: Record<VerificationStatus, { label: string; cls: string; dot: string }> = {
  verified: { label: '有温姓居住记载', cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', dot: 'bg-emerald-500' },
  partial: { label: '部分材料有据', cls: 'border-amber-200 bg-amber-50 text-amber-800', dot: 'bg-amber-500' },
  clue: { label: '仅有线索', cls: 'border-stone-300 bg-stone-100 text-stone-700', dot: 'bg-stone-400' },
};

/**
 * 村落「可信度」徽章：把居住记载、材料覆盖、谱牒依据、核查分组等原本分散的 5–8 个标签
 * 合并为一个入口，点开后逐项说明，避免用户面对一排语义相近的标签无从判断。
 */
export const CredibilityBadge: React.FC<{
  status: VerificationStatus;
  materials: Coverage;
  notes?: string[];
}> = ({ status, materials, notes = [] }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const level = LEVEL[status] || LEVEL.clue;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const stateOf = (t: string) =>
    materials.complete.includes(t) ? 'ok' : materials.pending.includes(t) ? 'pending' : 'missing';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition hover:shadow-sm ${level.cls}`}
      >
        <span aria-hidden className={`h-2 w-2 rounded-full ${level.dot}`} />
        <span>{level.label}</span>
        {materials.score !== null && (
          <span className="border-l border-current/30 pl-1.5 opacity-80">材料 {materials.score}%</span>
        )}
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="资料可信度说明"
          className="modal-panel absolute left-0 top-[calc(100%+6px)] z-30 w-[min(20rem,calc(100vw-3rem))] rounded-2xl border border-borderc bg-surface p-4 text-ink"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <p className="font-serif text-sm font-bold">资料可信度</p>
          </div>
          <p className="mt-1 text-2xs leading-relaxed text-ink-muted">
            按已核查的考证条目逐项判断；「有据」表示该项有材料通过核查，具体人物与年代仍须查原文。
          </p>

          {materials.score === null ? (
            <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-muted">本档暂未评分。</p>
          ) : (
            <>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-accent/80" style={{ width: `${materials.score}%` }} />
              </div>
              <p className="mt-1 text-2xs text-ink-muted">
                {materials.complete.length}/{topics.length} 项有材料依据
              </p>
              <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                {topics.map((t: string) => {
                  const s = stateOf(t);
                  return (
                    <li key={t} className="flex items-center gap-1.5">
                      {s === 'ok' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : s === 'pending' ? (
                        <CircleDashed className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <Minus className="h-3.5 w-3.5 text-ink-muted/60" />
                      )}
                      <span className={s === 'missing' ? 'text-ink-muted' : ''}>{t}</span>
                      <span className="text-2xs text-ink-muted">
                        {s === 'ok' ? '有据' : s === 'pending' ? '待核' : '缺'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {notes.length > 0 && (
            <ul className="mt-3 space-y-1 border-t border-borderc pt-2.5 text-xs text-ink-muted">
              {notes.map((n) => (
                <li key={n}>· {n}</li>
              ))}
            </ul>
          )}

          <Link
            to={location.pathname + '#sec-evidence'}
            state={location.state}
            onClick={() => setOpen(false)}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            查看逐项考证与原文出处 →
          </Link>
        </div>
      )}
    </div>
  );
};
