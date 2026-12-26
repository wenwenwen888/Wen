import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Landmark } from 'lucide-react';

export type SpecialExhibitSlug =
  | 'wanyilang'
  | 'tang-sangong'
  | 'hakka-shicheng'
  | 'bashu-huguang'
  | 'hmt-overseas';

const EXHIBITIONS: Array<{
  slug: SpecialExhibitSlug;
  to: string;
  shortTitle: string;
  era: string;
}> = [
  {
    slug: 'wanyilang',
    to: '/special/wanyilang',
    shortTitle: '一 · 万一郎公粤北清远',
    era: '明成化六年',
  },
  {
    slug: 'tang-sangong',
    to: '/special/tang-sangong',
    shortTitle: '二 · 盛唐一门三公',
    era: '晋唐金石',
  },
  {
    slug: 'hakka-shicheng',
    to: '/special/hakka-shicheng',
    shortTitle: '三 · 赣闽粤客家祖地',
    era: '石城宁都',
  },
  {
    slug: 'bashu-huguang',
    to: '/special/bashu-huguang',
    shortTitle: '四 · 巴蜀湖广迁徙',
    era: '两湖填川',
  },
  {
    slug: 'hmt-overseas',
    to: '/special/hmt-overseas',
    shortTitle: '五 · 港澳台与海外侨脉',
    era: '香江六堆',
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
    <div className="mb-6 space-y-2.5 border-b border-borderc/80 pb-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          to="/"
          className="inline-flex items-center gap-1 font-medium text-ink-muted transition hover:text-accent"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          <span>返回中华温氏村落志首页</span>
        </Link>
        <span className="rounded-full border border-accent/30 bg-surface/90 px-2.5 py-0.5 text-2xs font-semibold text-accent shadow-sm">
          {badgeText}
        </span>
      </div>

      {/* 五大标杆数字特展一键互切栏 */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
        <span className="inline-flex shrink-0 items-center gap-1 text-2xs font-medium text-ink-muted">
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
                  ? 'wen-seal-cta border-accent text-white'
                  : 'border-borderc bg-surface/85 text-ink hover:border-accent hover:text-accent'
              }`}
            >
              <span>{ex.shortTitle}</span>
              <span className={`hidden text-2xs 2xl:inline ${active ? 'text-white/80' : 'text-ink-muted'}`}>
                · {ex.era}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
