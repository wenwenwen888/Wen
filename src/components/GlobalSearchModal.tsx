import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Clock,
  Compass,
  GitBranch,
  MapPin,
  Search,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useUserShelf } from '../hooks/useUserShelf';
import { matchesPerson, normalizeText, poemIndex } from '../search.js';
import type { Family } from '../kinship.js';
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

interface QuickResultItem {
  id: string;
  group: 'village' | 'person' | 'photo' | 'glossary';
  title: string;
  subtitle: string;
  badge?: string;
  action: () => void;
}

const HOT_KEYWORDS = ['井头寮', '定公围', '万一郎', '大所道秉', '九郎公', '温峤', '温彦博', '宁都'];

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { villages, historyData, openGlossary } = useApp();
  const { favoriteIds, recentIds, clearRecent } = useUserShelf();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const favoriteVillages = useMemo(
    () =>
      favoriteIds
        .map((id) => villageById.get(id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [favoriteIds, villageById]
  );

  const recentVillages = useMemo(
    () =>
      recentIds
        .map((id) => villageById.get(id))
        .filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [recentIds, villageById]
  );

  const grouped = useMemo(() => {
    const raw = query.trim();
    const norm = normalizeText(raw);
    if (!norm) return null;

    // 1. 村落档案（含村名、别名、地区、祠堂、始祖与字辈，按相关性优先排序）
    const scoredVillages: Array<{ score: number; item: QuickResultItem }> = [];
    for (const v of villages) {
      const nameN = normalizeText(v.name);
      const aliasN = normalizeText((v.aliases || []).join(' '));
      const regionN = normalizeText(
        `${v.regionPath.join('')} ${v.district} ${v.town}`
      );
      const shrineN = normalizeText(
        `${v.ancestralHall?.shrineName || ''} ${v.ancestralHall?.hallName || ''} ${v.lineage?.founder || ''}`
      );
      const poemHit = poemIndex(v.lineage?.generationPoem || [], raw) >= 0;

      let score = 0;
      let badge = '';
      if (nameN === norm) {
        score = 100;
        badge = '村名精确';
      } else if (nameN.includes(norm)) {
        score = 88;
        badge = '村名命中';
      } else if (aliasN && aliasN.includes(norm)) {
        score = 76;
        badge = '别名命中';
      } else if (poemHit) {
        score = 68;
        badge = '字辈命中';
      } else if (shrineN.includes(norm)) {
        score = 54;
        badge = '祠堂/始祖';
      } else if (regionN.includes(norm)) {
        score = 38;
        badge = '地望命中';
      }

      if (score > 0) {
        scoredVillages.push({
          score,
          item: {
            id: `v-${v.id}`,
            group: 'village',
            title: v.name,
            subtitle: `${v.regionPath.slice(0, 3).join(' · ')}${v.ancestralHall?.shrineName ? ` · ${v.ancestralHall.shrineName}` : ''}`,
            badge,
            action: () => {
              onClose();
              navigate(`/villages/${v.id}`);
            },
          },
        });
      }
    }
    const villageHits = scoredVillages
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    // 2. 实证先祖世系
    const personHits: QuickResultItem[] = [];
    for (const p of familyData.people) {
      const hit =
        matchesPerson(p, raw) ||
        normalizeText(`${p.role || ''} ${p.note || ''}`).includes(norm);
      if (hit) {
        const vName = villageById.get(p.villageId)?.name;
        personHits.push({
          id: `p-${p.id}`,
          group: 'person',
          title: p.name,
          subtitle: `${p.role || p.note}${vName ? ` · ${vName}` : ''}`,
          badge: '世系树直达',
          action: () => {
            onClose();
            navigate(`/lineage?person=${encodeURIComponent(p.id)}#family`);
          },
        });
        if (personHits.length >= 5) break;
      }
    }

    // 3. 真实影像档案（非 AI，标题/村名命中优先）
    const scoredPhotos: Array<{ score: number; item: QuickResultItem }> = [];
    const seenUrls = new Set<string>();
    for (const v of villages) {
      for (const img of v.images || []) {
        const isReal =
          ['public_photo', 'historical_doc'].includes(img.kind) &&
          img.url &&
          !img.url.startsWith('/images/ai/');
        if (!isReal || seenUrls.has(img.url)) continue;
        const captionN = normalizeText(img.caption || '');
        const villageN = normalizeText(`${v.name} ${v.regionPath.join('')}`);
        const sourceN = normalizeText(img.source || '');
        const score = captionN.includes(norm)
          ? 90
          : villageN.includes(norm)
            ? 70
            : sourceN.includes(norm)
              ? 40
              : 0;
        if (score > 0) {
          seenUrls.add(img.url);
          scoredPhotos.push({
            score,
            item: {
              id: `img-${img.url}`,
              group: 'photo',
              title: img.caption,
              subtitle: `${v.regionPath[0]} · ${v.name} · ${img.source}`,
              badge: img.kind === 'historical_doc' ? '历史原件' : '真实实拍',
              action: () => {
                onClose();
                navigate(`/gallery?q=${encodeURIComponent(raw)}`);
              },
            },
          });
        }
      }
    }
    const photoHits = scoredPhotos
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.item);

    // 4. 文化白话词典
    const glossaryHits: QuickResultItem[] = [];
    for (const g of historyData.glossary) {
      if (normalizeText(`${g.term} ${g.shortDef} ${g.plainDetail}`).includes(norm)) {
        glossaryHits.push({
          id: `g-${g.term}`,
          group: 'glossary',
          title: g.term,
          subtitle: g.shortDef,
          badge: '文化词典',
          action: () => {
            onClose();
            openGlossary(g);
          },
        });
        if (glossaryHits.length >= 3) break;
      }
    }

    return {
      villages: villageHits,
      people: personHits,
      photos: photoHits,
      glossary: glossaryHits,
      flat: [...villageHits, ...personHits, ...photoHits, ...glossaryHits],
    };
  }, [query, villages, villageById, historyData.glossary, navigate, onClose, openGlossary]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const list = grouped?.flat || [];
      if (!list.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % list.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + list.length) % list.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        list[activeIndex]?.action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, grouped, activeIndex, onClose]);

  if (!open) return null;

  const renderSection = (
    title: string,
    Icon: React.ComponentType<{ className?: string }>,
    items: QuickResultItem[],
    offset: number
  ) => {
    if (!items.length) return null;
    return (
      <div>
        <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold tracking-wider text-ink-muted">
          <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span>{title}</span>
        </div>
        <div className="space-y-1">
          {items.map((item, idx) => {
            const globalIdx = offset + idx;
            const isSelected = globalIdx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIndex(globalIdx)}
                onClick={item.action}
                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                  isSelected
                    ? 'border-accent bg-accent-soft/75'
                    : 'border-transparent bg-canvas/70 hover:border-borderc hover:bg-canvas'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-serif text-sm font-bold text-ink">
                      {item.title}
                    </span>
                    {item.badge && (
                      <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-accent">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-ink-muted">{item.subtitle}</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-3 pt-[8vh] backdrop-blur-sm sm:p-5 sm:pt-[10vh]"
      role="dialog"
      aria-modal="true"
      aria-label="全站快捷搜索"
      onClick={onClose}
    >
      <div
        className="modal-panel flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部搜索输入条 */}
        <div className="flex items-center gap-2.5 border-b border-borderc px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-accent" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="全站直达：搜村落、先祖名、祠堂、字辈、影像或词典…"
            className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-muted/75 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="清空搜索词"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭搜索"
            className="inline-flex h-7 items-center justify-center rounded-lg border border-borderc bg-canvas px-2 text-[11px] font-medium text-ink-muted hover:border-accent hover:text-ink"
          >
            ESC
          </button>
        </div>

        {/* 内容区：空态显示热词 + 收藏夹 + 最近浏览；输入态显示四栏实时命中 */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {!grouped ? (
            <>
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
                  <span>热门寻根直达</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {HOT_KEYWORDS.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => setQuery(kw)}
                      className="rounded-full border border-borderc bg-canvas px-3 py-1 text-xs font-medium text-ink transition hover:border-accent hover:bg-accent-soft hover:text-accent"
                    >
                      {kw}
                    </button>
                  ))}
                </div>
              </div>

              {/* 快捷通道（含五大标杆数字特展） */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: '万一郎公特展', to: '/special/wanyilang', icon: Sparkles },
                  { label: '盛唐一门三公特展', to: '/special/tang-sangong', icon: BookOpen },
                  { label: '赣闽粤客家祖地', to: '/special/hakka-shicheng', icon: GitBranch },
                  { label: '巴蜀湖广迁徙特展', to: '/special/bashu-huguang', icon: MapPin },
                  { label: '港澳台海外侨脉', to: '/special/hmt-overseas', icon: Compass },
                  { label: '全国村落地图', to: '/villages', icon: Compass },
                  { label: '交互族谱世系树', to: '/lineage#family', icon: Users },
                  { label: '全国宗祠画廊', to: '/gallery', icon: Camera },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(item.to);
                      }}
                      className="flex items-center gap-1.5 rounded-xl border border-borderc bg-canvas/80 px-3 py-2 text-left text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* 我的收藏村落 */}
              {favoriteVillages.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                    <Star className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
                    <span>我收藏的温姓村落（{favoriteVillages.length}）</span>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {favoriteVillages.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/villages/${v.id}`);
                        }}
                        className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-amber-50/40 px-3 py-2 text-left transition hover:border-accent"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-serif text-xs font-bold text-ink sm:text-sm">
                            {v.name}
                          </div>
                          <div className="truncate text-[10px] text-ink-muted">
                            {v.regionPath.slice(0, 3).join(' · ')}
                          </div>
                        </div>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 最近浏览足迹 */}
              {recentVillages.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span>最近浏览的村落足迹（{recentVillages.length}）</span>
                    </span>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="inline-flex items-center gap-1 text-[11px] text-ink-muted hover:text-accent"
                    >
                      <Trash2 className="h-3 w-3 shrink-0" />
                      <span>清空足迹</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentVillages.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`/villages/${v.id}`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1 text-xs text-ink transition hover:border-accent hover:text-accent"
                      >
                        <MapPin className="h-3 w-3 shrink-0 text-accent" />
                        <span>{v.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : grouped.flat.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-serif text-sm font-bold text-ink">
                未找到与「{query.trim()}」匹配的档案或先祖
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                试试输入更短的县镇名、单个字辈或先祖名讳，也可前往首页「30 秒寻根匹配」多维组合查询。
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {renderSection('村落档案', MapPin, grouped.villages, 0)}
              {renderSection('实证先祖世系', Users, grouped.people, grouped.villages.length)}
              {renderSection(
                '真实实拍与原件',
                Camera,
                grouped.photos,
                grouped.villages.length + grouped.people.length
              )}
              {renderSection(
                '宗族文化词典',
                BookOpen,
                grouped.glossary,
                grouped.villages.length + grouped.people.length + grouped.photos.length
              )}
            </div>
          )}
        </div>

        {/* 底部快捷键提示条 */}
        <div className="hidden items-center justify-between border-t border-borderc bg-canvas/75 px-4 py-2 text-[11px] text-ink-muted sm:flex">
          <span>↑ ↓ 选择条目 · Enter 立即跳转 · ESC 关闭</span>
          <span>支持繁简通用检索全库 {villages.length || 2678} 份档案 · {familyData.people.length} 位先祖</span>
        </div>
      </div>
    </div>
  );
};
