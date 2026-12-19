import React from 'react';
import type { ImageKind, SourceGrade, VerificationStatus } from '../types/wen';

export const VerificationBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  const config: Record<VerificationStatus, { label: string; className: string }> = {
    verified: {
      label: '史志/公开资料已核实',
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    partial: {
      label: '部分事项有据',
      className: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    clue: {
      label: '地方线索 · 待进一步考证',
      className: 'bg-stone-100 text-stone-700 border-stone-300',
    },
  };
  const item = config[status] || config.clue;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${item.className}`}
    >
      {item.label}
    </span>
  );
};

export const SourceGradeBadge: React.FC<{ grade: SourceGrade }> = ({ grade }) => {
  const config: Record<SourceGrade, { label: string; className: string }> = {
    A: { label: 'A 级 · 权威志书/政务', className: 'bg-teal-50 text-teal-800 border-teal-200' },
    B: { label: 'B 级 · 文献与报道', className: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
    C: { label: 'C 级 · 民间线索参考', className: 'bg-stone-100 text-stone-700 border-stone-300' },
  };
  const item = config[grade] || config.B;
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${item.className}`}
    >
      {item.label}
    </span>
  );
};

export const ImageKindBadge: React.FC<{ kind: ImageKind }> = ({ kind }) => {

  const map: Record<ImageKind, { label: string; className: string }> = {
    public_photo: { label: '公开实景资料', className: 'bg-emerald-900/80 text-white' },
    location_map: { label: '区位与规划图', className: 'bg-teal-900/80 text-white' },
    historical_doc: { label: '历史文献图像', className: 'bg-stone-900/80 text-amber-100' },
    ai_guofeng: { label: 'AI 国风插画示意', className: 'bg-black/70 text-amber-200' },
    ai_realistic: { label: 'AI 写实示意 · 非实景', className: 'bg-black/70 text-stone-100' },
  };
  const item = map[kind] || map.ai_realistic;
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium backdrop-blur-sm ${item.className}`}
    >
      {item.label}
    </span>
  );
};
