import React from 'react';

interface CardSkeletonGridProps {
  count?: number;
  columnsClass?: string;
  label?: string;
}

/**
 * 宣纸/展陈风卡片骨架屏，用于全国 2,664 村与实拍画廊首屏数据分片拉取时的平滑过渡。
 */
export const CardSkeletonGrid: React.FC<CardSkeletonGridProps> = ({
  count = 6,
  columnsClass = 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
  label = '正在载入档案分片…',
}) => (
  <div aria-busy="true" aria-label={label}>
    <div className="mb-3 flex items-center gap-2 text-xs text-ink-muted">
      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent" />
      <span>{label}</span>
    </div>
    <div className={columnsClass}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="exhibit-card overflow-hidden rounded-2xl"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-surface-muted" />
          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3 w-28 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-14 animate-pulse rounded-full bg-surface-muted" />
            </div>
            <div className="h-5 w-3/4 animate-pulse rounded bg-surface-muted" />
            <div className="space-y-1.5">
              <div className="h-3 w-full animate-pulse rounded bg-surface-muted" />
              <div className="h-3 w-5/6 animate-pulse rounded bg-surface-muted" />
            </div>
            <div className="flex items-center gap-2 border-t border-borderc/60 pt-3">
              <div className="h-5 w-16 animate-pulse rounded-full bg-surface-muted" />
              <div className="h-5 w-20 animate-pulse rounded-full bg-surface-muted" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

/**
 * 村落详情页首屏骨架屏。
 */
export const DetailPageSkeleton: React.FC = () => (
  <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6" aria-busy="true" aria-label="正在载入村落档案…">
    <div className="h-4 w-56 animate-pulse rounded bg-surface-muted" />
    <div className="exhibit-card mt-4 grid gap-6 rounded-2xl p-5 sm:p-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">
        <div className="h-9 w-2/3 animate-pulse rounded-lg bg-surface-muted" />
        <div className="flex flex-wrap gap-2">
          <div className="h-5 w-20 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-5 w-24 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-5 w-16 animate-pulse rounded-full bg-surface-muted" />
        </div>
        <div className="space-y-2 pt-2">
          <div className="h-3.5 w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-3.5 w-11/12 animate-pulse rounded bg-surface-muted" />
          <div className="h-3.5 w-4/5 animate-pulse rounded bg-surface-muted" />
        </div>
        <div className="grid gap-3 pt-2 sm:grid-cols-2">
          <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
          <div className="h-24 animate-pulse rounded-xl bg-surface-muted" />
        </div>
      </div>
      <div className="lg:col-span-5">
        <div className="h-[305px] w-full animate-pulse rounded-xl bg-surface-muted" />
      </div>
    </div>
  </div>
);
