import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Landmark } from 'lucide-react';

export type SpecialExhibitSlug = 'wanyilang' | 'tang-sangong' | 'hakka-shicheng';

const EXHIBITIONS: Array<{
  slug: SpecialExhibitSlug;
  to: string;
  shortTitle: string;
  era: string;
}> = [
  {
    slug: 'wanyilang',
    to: '/special/wanyilang',
    shortTitle: '万一郎公 · 粤北至清远支脉',
    era: '明成化六年 · 22村',
  },
  {
    slug: 'tang-sangong',
    to: '/special/tang-sangong',
    shortTitle: '盛唐一门三公 · 太原与济源金石',
    era: '晋唐郡望 · 碑刻实证',
  },
  {
    slug: 'hakka-shicheng',
    to: '/special/hakka-shicheng',
    shortTitle: '赣闽粤客家祖地 · 石城宁都与粤东',
    era: '唐宋南迁 · 客家大宗',
  },
];

interface SpecialExhibitionNavProps {
  current: SpecialExhibitSlug;
  badgeText: string;
}

export const SpecialExhibitionNav: React.FC<SpecialExhibitionNavProps> = ({
  current,
  badgeText,
}) => {
  return (
    <div className="mb-5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          to="/"
          className="inline-flex items-center gap-1 font-medium text-ink-muted transition hover:text-accent"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          <span>返回中华温氏村落志首页</span>
        </Link>
        <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
          {badgeText}
        </span>
      </div>

      {/* 三大标杆数字特展一键互切栏 */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-ink-muted">
          <Landmark className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span>系列特展：</span>
        </span>
        {EXHIBITIONS.map((ex) => {
          const active = ex.slug === current;
          return (
            <Link
              key={ex.slug}
              to={ex.to}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 font-medium transition ${
                active
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              <span>{ex.shortTitle}</span>
              <span className={`hidden text-[10px] sm:inline ${active ? 'text-white/80' : 'text-ink-muted'}`}>
                · {ex.era}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
