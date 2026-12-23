import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Compass, MapPin, Star, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useUserShelf } from '../hooks/useUserShelf';
import type { Village } from '../types/wen';

interface ShelfModalProps {
  open: boolean;
  onClose: () => void;
}

export const ShelfModal: React.FC<ShelfModalProps> = ({ open, onClose }) => {
  const { villages } = useApp();
  const { favoriteIds, recentIds, toggleFavorite, clearRecent } = useUserShelf();
  const navigate = useNavigate();
  const location = useLocation();
  const workspaceParams = new URLSearchParams(location.pathname==='/roots' ? location.search : '');
  workspaceParams.set('workspace','1');
  const [tab, setTab] = useState<'favorites' | 'recent'>('favorites');

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const villageById = useMemo(
    () => new Map(villages.map((v) => [v.id, v])),
    [villages]
  );

  const favoriteVillages = useMemo(
    () => favoriteIds.map((id) => villageById.get(id)).filter((v): v is Village => Boolean(v)),
    [favoriteIds, villageById]
  );

  const recentVillages = useMemo(
    () => recentIds.map((id) => villageById.get(id)).filter((v): v is Village => Boolean(v)),
    [recentIds, villageById]
  );

  if (!open) return null;

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="我的收藏夹与寻根足迹"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Star className="h-4 w-4 shrink-0 fill-amber-500 text-amber-500" />
            </span>
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-ink sm:text-lg">
                我的收藏夹与寻根足迹
              </h2>
              <p className="text-[11px] text-ink-muted">
                保存在当前浏览器本地 · 无需登录，随时回看家乡与待核谱村落
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭收藏夹"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* 切换标签 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc bg-canvas/60 px-4 py-2.5 sm:px-5">
          <div className="inline-flex rounded-lg border border-borderc bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab('favorites')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                tab === 'favorites'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Star className="h-3.5 w-3.5 shrink-0" />
              <span>我的收藏（{favoriteVillages.length}）</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('recent')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                tab === 'recent'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>最近浏览（{recentVillages.length}）</span>
            </button>
          </div>

          {tab === 'favorites' && favoriteVillages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/villages?feature=favorites');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>在地图中查看 →</span>
            </button>
          )}
          {tab === 'recent' && recentVillages.length > 0 && (
            <button
              type="button"
              onClick={clearRecent}
              className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-accent"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" />
              <span>清空足迹</span>
            </button>
          )}
        </div>

        {tab==='favorites' && <Link onClick={onClose} to={'/roots?'+workspaceParams.toString()}
          state={location.pathname==='/roots' ? location.state : null}
          className="flex items-center justify-between gap-2 border-b border-borderc px-4 py-3 text-sm font-medium text-accent sm:px-5">
          <span>寻根工作台 · 选村对读与恢复进度</span><ArrowRight size={16} aria-hidden/>
        </Link>}
        {/* 列表正文 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === 'favorites' ? (
            favoriteVillages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderc bg-canvas/60 px-5 py-10 text-center">
                <Star className="mx-auto h-8 w-8 text-amber-400/80" />
                <p className="mt-3 font-serif text-base font-bold text-ink">还没有收藏任何温姓村落</p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  进入任意村落档案页，点击村名右侧的「☆ 收藏本村」即可加入此处，方便跨省核谱对比或随时分享给家人。
                </p>
                <Link
                  to="/villages"
                  onClick={onClose}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0" />
                  <span>去全国村落名录逛逛</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {favoriteVillages.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-borderc bg-canvas/75 p-3 transition hover:border-accent hover:bg-surface"
                  >
                    <Link
                      to={`/villages/${v.id}`}
                      onClick={onClose}
                      className="min-w-0 flex-1"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-serif text-sm font-bold text-ink hover:text-accent">
                          {v.name}
                        </span>
                        {v.ancestralHall?.shrineName && (
                          <span className="hidden shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent sm:inline">
                            {v.ancestralHall.shrineName}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-muted">
                        <MapPin className="h-3 w-3 shrink-0 text-accent" />
                        <span className="truncate">{v.regionPath.slice(0, 4).join(' · ')}</span>
                      </div>
                    </Link>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleFavorite(v.id)}
                        title="取消收藏"
                        aria-label={`取消收藏 ${v.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-50 text-amber-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
                      >
                        <Star className="h-3.5 w-3.5 shrink-0 fill-current" />
                      </button>
                      <Link
                        to={`/villages/${v.id}`}
                        onClick={onClose}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-borderc bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
                      >
                        <span>查看</span>
                        <ArrowRight className="h-3 w-3 shrink-0" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : recentVillages.length === 0 ? (
            <div className="rounded-xl border border-dashed border-borderc bg-canvas/60 px-5 py-10 text-center">
              <Clock className="mx-auto h-8 w-8 text-ink-muted/60" />
              <p className="mt-3 font-serif text-base font-bold text-ink">暂无最近浏览足迹</p>
              <p className="mt-1.5 text-xs text-ink-muted">
                浏览过的温姓村落会自动记录最近 10 处在此，方便快速来回对照。
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentVillages.map((v) => (
                <Link
                  key={v.id}
                  to={`/villages/${v.id}`}
                  onClick={onClose}
                  className="flex items-center justify-between gap-3 rounded-xl border border-borderc bg-canvas/75 px-3.5 py-2.5 transition hover:border-accent hover:bg-surface"
                >
                  <div className="min-w-0">
                    <div className="truncate font-serif text-sm font-bold text-ink">{v.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                      {v.regionPath.slice(0, 4).join(' · ')}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
