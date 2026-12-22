import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Landmark,
  MapPin,
  MessageSquarePlus,
  Mountain,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { normalizeText } from '../search.js';
import type { Village } from '../types/wen';

type VillageImage = Village['images'][number];

type GalleryCategory = 'all' | 'genealogy' | 'shrine' | 'village' | 'landmark';

interface CuratedExhibit {
  url: string;
  caption: string;
  source: string;
  sourceUrl?: string;
  kind: VillageImage['kind'];
  category: Exclude<GalleryCategory, 'all'>;
  provinces: string[];
  primaryProvince: string;
  villages: Array<{ id: string; name: string; regionShort: string }>;
  priority: number;
}

const CATEGORY_TABS: Array<{
  id: GalleryCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: '全部实拍与原件', icon: Camera },
  { id: 'shrine', label: '宗祠门楼与祖屋', icon: Building2 },
  { id: 'genealogy', label: '族谱古籍与原件', icon: BookOpen },
  { id: 'village', label: '古村风貌与航拍', icon: Mountain },
  { id: 'landmark', label: '碑刻名贤与史迹', icon: Landmark },
];

function shortProv(prov: string): string {
  return prov.replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '');
}

function classifyImage(img: VillageImage): Exclude<GalleryCategory, 'all'> {
  const text = `${img.caption || ''} ${img.subject || ''} ${img.source || ''}`;
  if (
    img.kind === 'historical_doc' ||
    /族谱|世系|谱页|家谱|谱表|书影|古籍|县志|写卷|名录|地名表/.test(text)
  ) {
    return 'genealogy';
  }
  if (/温公祠|宗祠|家庙|祖祠|祠堂|门楼|牌坊|祖屋|会馆|堂号/.test(text)) {
    return 'shrine';
  }
  if (/航拍|全景|古村|排屋|民居|聚落|围屋|风景|村落|自然村/.test(text)) {
    return 'village';
  }
  return 'landmark';
}

function computePriority(url: string, cat: Exclude<GalleryCategory, 'all'>): number {
  if (url.startsWith('/images/real/qingyuan/')) return 100;
  if (url.startsWith('/images/real/genealogy/')) return 96;
  if (url.startsWith('/images/archive/')) return cat === 'shrine' ? 88 : 80;
  if (cat === 'shrine') return 72;
  if (cat === 'genealogy') return 68;
  if (cat === 'village') return 60;
  return 50;
}

const CATEGORY_BADGE: Record<Exclude<GalleryCategory, 'all'>, { label: string; cls: string }> = {
  shrine: { label: '宗祠祖屋', cls: 'bg-[#9A2E24]/90 text-white' },
  genealogy: { label: '谱牒原件', cls: 'bg-[#6E4B1F]/90 text-white' },
  village: { label: '古村实拍', cls: 'bg-[#1D5456]/90 text-white' },
  landmark: { label: '文保史迹', cls: 'bg-slate-800/85 text-white' },
};

export const GalleryPage: React.FC = () => {
  const { villages, loadingVillages, openContribution } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [category, setCategory] = useState<GalleryCategory>(
    () => (searchParams.get('cat') as GalleryCategory) || 'all'
  );
  const [province, setProvince] = useState<string>(() => searchParams.get('province') || '全部');
  const [query, setQuery] = useState<string>(() => searchParams.get('q') || '');
  const [showAllProvs, setShowAllProvs] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useDocumentMeta({
    title:
      province !== '全部'
        ? `${shortProv(province)}温氏宗祠与原件实拍画廊`
        : '全国温氏宗祠与历史原件实拍总画廊',
    description:
      '汇集全国 34 省（含港澳台）108 幅真实宗祠实拍、古村航拍、族谱原页书影、古籍县志与文保名贤史迹的高清图志画廊，绝不混入 AI 示意图。',
    canonicalPath: '/gallery',
  });

  // 从全库 2,664 村中提取全部真实非 AI 图片并按 URL 去重聚合关联村落
  const exhibits = useMemo<CuratedExhibit[]>(() => {
    const map = new Map<string, CuratedExhibit>();

    for (const v of villages as Village[]) {
      const prov = v.regionPath?.[0] || '其他';
      const regionShort = [shortProv(prov), v.district || v.regionPath?.[1] || '']
        .filter((s, i, a) => Boolean(s) && s !== a[i - 1])
        .join(' · ');

      for (const img of v.images || []) {
        const isReal =
          ['public_photo', 'historical_doc'].includes(img.kind) &&
          Boolean(img.url) &&
          !img.url.startsWith('/images/ai/');
        if (!isReal) continue;

        const existing = map.get(img.url);
        if (existing) {
          if (!existing.villages.some((x) => x.id === v.id)) {
            existing.villages.push({ id: v.id, name: v.name, regionShort });
          }
          if (!existing.provinces.includes(prov)) {
            existing.provinces.push(prov);
          }
        } else {
          const cat = classifyImage(img);
          map.set(img.url, {
            url: img.url,
            caption: img.caption || `${v.name} 实拍`,
            source: img.source || '公开实拍档案',
            sourceUrl: img.sourceUrl,
            kind: img.kind,
            category: cat,
            provinces: [prov],
            primaryProvince: prov,
            villages: [{ id: v.id, name: v.name, regionShort }],
            priority: computePriority(img.url, cat),
          });
        }
      }
    }

    return [...map.values()].sort(
      (a, b) =>
        b.priority - a.priority ||
        b.villages.length - a.villages.length ||
        a.primaryProvince.localeCompare(b.primaryProvince, 'zh-CN')
    );
  }, [villages]);

  const categoryCounts = useMemo(() => {
    const counts: Record<GalleryCategory, number> = {
      all: exhibits.length,
      shrine: 0,
      genealogy: 0,
      village: 0,
      landmark: 0,
    };
    for (const ex of exhibits) counts[ex.category]++;
    return counts;
  }, [exhibits]);

  const provinceStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ex of exhibits) {
      for (const p of ex.provinces) {
        counts.set(p, (counts.get(p) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN'));
  }, [exhibits]);

  const filtered = useMemo(() => {
    const normQ = normalizeText(query.trim());
    return exhibits.filter((ex) => {
      if (category !== 'all' && ex.category !== category) return false;
      if (province !== '全部' && !ex.provinces.includes(province)) return false;
      if (!normQ) return true;
      const haystack = normalizeText(
        `${ex.caption} ${ex.source} ${ex.provinces.join(' ')} ${ex.villages.map((v) => `${v.name} ${v.regionShort}`).join(' ')}`
      );
      return haystack.includes(normQ);
    });
  }, [exhibits, category, province, query]);

  const displayed = filtered.slice(0, visibleLimit);

  // 同步筛选参数到地址栏（便于直接分享某省/某类画廊）
  useEffect(() => {
    const next = new URLSearchParams();
    if (category !== 'all') next.set('cat', category);
    if (province !== '全部') next.set('province', province);
    if (query.trim()) next.set('q', query.trim());
    setSearchParams(next, { replace: true });
  }, [category, province, query, setSearchParams]);

  // 灯箱键盘导航
  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowLeft' && filtered.length > 1) {
        setLightboxIdx((i) => (i === null ? null : (i - 1 + filtered.length) % filtered.length));
      } else if (e.key === 'ArrowRight' && filtered.length > 1) {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [lightboxIdx, filtered.length]);

  const visibleProvs = showAllProvs ? provinceStats : provinceStats.slice(0, 12);

  return (
    <div className="pb-14">
      {/* 画廊头部展牌 */}
      <section
        className="border-b border-borderc bg-surface"
        style={{
          backgroundImage:
            'radial-gradient(circle at 88% 15%, color-mix(in srgb, var(--accent) 8%, transparent), transparent 45%)',
        }}
      >
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-canvas px-3 py-1 text-[11px] font-medium text-accent">
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>纯真实影像策展 · 绝不混入 AI 示意图</span>
              </div>
              <h1 className="mt-3 font-serif text-2xl font-bold text-ink sm:text-4xl">
                全国温氏宗祠与原件实拍总画廊
              </h1>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-muted sm:text-sm">
                集中陈列全库覆盖全国{' '}
                <strong>{provinceStats.length || 34}</strong> 个省级行政区（含港澳台）的{' '}
                <strong>{exhibits.length || 108}</strong>{' '}
                幅真实宗祠实拍、古村航拍、族谱原页书影、古籍县志与文保史迹影像；每幅展品均可高清放大并一键跳转对应村落档案。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/special/wanyilang"
                className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>万一郎公数字特展</span>
              </Link>
              <button
                type="button"
                onClick={() => openContribution({ mode: 'photo_genealogy' })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                <span>投稿家乡宗祠实拍</span>
              </button>
            </div>
          </div>

          {/* 分类筛选标签 + 搜索框 */}
          <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORY_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setCategory(tab.id);
                      setVisibleLimit(24);
                      setLightboxIdx(null);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-accent bg-accent text-white shadow-sm'
                        : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    <span className={active ? 'text-white/85' : 'text-ink-muted'}>
                      （{categoryCounts[tab.id]}）
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(24);
                  setLightboxIdx(null);
                }}
                placeholder="搜地名、祠堂、族谱、人物…"
                className="w-full rounded-xl border border-borderc bg-canvas py-2 pl-9 pr-8 text-xs text-ink focus:border-accent focus:outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  aria-label="清空搜索"
                  onClick={() => setQuery('')}
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* 34 省地区筛选条 */}
          {provinceStats.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-borderc/70 pt-3 text-xs">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                <MapPin className="h-3 w-3 shrink-0 text-accent" />
                <span>按省区：</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setProvince('全部');
                  setVisibleLimit(24);
                }}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                  province === '全部'
                    ? 'border-accent bg-accent text-white'
                    : 'border-borderc bg-canvas text-ink hover:border-accent'
                }`}
              >
                全国 34 省
              </button>
              {visibleProvs.map(([p, count]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setProvince(p);
                    setVisibleLimit(24);
                  }}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                    province === p
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-canvas text-ink hover:border-accent'
                  }`}
                >
                  {shortProv(p)}
                  <span className={province === p ? 'ml-0.5 text-white/80' : 'ml-0.5 text-ink-muted'}>
                    {count}
                  </span>
                </button>
              ))}
              {provinceStats.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowAllProvs((v) => !v)}
                  className="rounded-md px-2 py-0.5 text-[11px] font-semibold text-accent hover:underline"
                >
                  {showAllProvs ? '收起省区' : `展开全部 ${provinceStats.length} 省 →`}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 画廊陈列网格 */}
      <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        {loadingVillages && exhibits.length === 0 ? (
          <div className="exhibit-card rounded-2xl p-10 text-center">
            <p className="font-serif text-base font-bold text-ink">正在载入全国实拍与原件画廊…</p>
            <p className="mt-1.5 text-xs text-ink-muted">正在汇总全国 34 省宗祠实拍与谱牒原件</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="exhibit-card rounded-2xl p-8 text-center">
            <p className="font-serif text-base font-bold text-ink">暂无符合条件的影像展品</p>
            <p className="mt-1.5 text-xs text-ink-muted">
              可切换分类或清空关键词；也欢迎您补充该地区温氏宗祠实拍或老族谱书影。
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setProvince('全部');
                  setQuery('');
                }}
                className="rounded-lg border border-borderc bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-accent"
              >
                重置全部筛选
              </button>
              <button
                type="button"
                onClick={() =>
                  openContribution({
                    mode: 'photo_genealogy',
                    region: province !== '全部' ? province : '',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                <span>投稿该地区实拍照片</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
              <span>
                当前共展示 <strong className="text-ink">{filtered.length}</strong> 幅真实影像（点击任意展品高清放大）
              </span>
              {(category !== 'all' || province !== '全部' || query.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory('all');
                    setProvince('全部');
                    setQuery('');
                  }}
                  className="font-semibold text-accent hover:underline"
                >
                  重置筛选
                </button>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayed.map((ex, idx) => {
                const badge = CATEGORY_BADGE[ex.category];
                return (
                  <figure
                    key={ex.url}
                    className="exhibit-card group flex min-w-0 flex-col overflow-hidden rounded-2xl"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="relative overflow-hidden bg-surface-muted text-left"
                    >
                      <img
                        src={ex.url}
                        alt={ex.caption}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                          {shortProv(ex.primaryProvince)}
                        </span>
                      </div>
                    </button>

                    <figcaption className="flex flex-1 flex-col justify-between p-3.5">
                      <div>
                        <p className="line-clamp-2 break-words font-serif text-sm font-bold leading-snug text-ink">
                          {ex.caption}
                        </p>
                        <p className="mt-1.5 truncate text-[11px] text-ink-muted">
                          来源：{ex.source}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-borderc/70 pt-2.5">
                        {ex.villages.slice(0, 3).map((v) => (
                          <Link
                            key={v.id}
                            to={`/villages/${v.id}`}
                            className="inline-flex max-w-full items-center gap-1 rounded-full border border-borderc bg-canvas px-2.5 py-0.5 text-[11px] font-medium text-ink transition hover:border-accent hover:text-accent"
                          >
                            <span className="truncate">{v.name}</span>
                            <ArrowRight className="h-3 w-3 shrink-0 text-accent" />
                          </Link>
                        ))}
                        {ex.villages.length > 3 && (
                          <span className="text-[10px] text-ink-muted">
                            +{ex.villages.length - 3} 关联村
                          </span>
                        )}
                      </div>
                    </figcaption>
                  </figure>
                );
              })}
            </div>

            {filtered.length > visibleLimit && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 24)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-accent/40 bg-surface px-6 py-2.5 text-xs font-semibold text-accent shadow-sm transition hover:bg-accent hover:text-white sm:text-sm"
                >
                  <span>
                    加载更多展品（已显示 {displayed.length} / {filtered.length} 幅）
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 全屏高清灯箱 */}
      {lightboxIdx !== null && filtered[lightboxIdx] && (() => {
        const cur = filtered[lightboxIdx];
        const total = filtered.length;
        const badge = CATEGORY_BADGE[cur.category];
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5"
            onClick={() => setLightboxIdx(null)}
          >
            <div
              className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-surface p-3 sm:p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="关闭大图"
                className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
              >
                <X className="h-5 w-5 shrink-0" />
              </button>

              <div className="relative flex items-center justify-center">
                {total > 1 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + total) % total)}
                    aria-label="上一幅"
                    className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
                  >
                    <ChevronLeft className="h-5 w-5 shrink-0" />
                  </button>
                )}
                <img
                  src={cur.url}
                  alt={cur.caption}
                  className="max-h-[65vh] w-full rounded-lg bg-black/10 object-contain"
                />
                {total > 1 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % total)}
                    aria-label="下一幅"
                    className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
                  >
                    <ChevronRight className="h-5 w-5 shrink-0" />
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-2 overflow-y-auto px-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      {lightboxIdx + 1} / {total}
                    </span>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <span className="font-medium text-ink-muted">
                      {cur.provinces.map(shortProv).join(' · ')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                    <span>来源：{cur.source}</span>
                    {cur.sourceUrl && /^https?:\/\//.test(cur.sourceUrl) && (
                      <a
                        href={cur.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-accent underline"
                      >
                        <span>原图档案</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}
                  </div>
                </div>

                <p className="font-serif text-sm font-bold leading-relaxed text-ink">
                  {cur.caption}
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-ink-muted">关联村落档案：</span>
                  {cur.villages.map((v) => (
                    <Link
                      key={v.id}
                      to={`/villages/${v.id}`}
                      onClick={() => setLightboxIdx(null)}
                      className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent hover:text-white"
                    >
                      <span>
                        {v.regionShort} · {v.name}
                      </span>
                      <ArrowRight className="h-3 w-3 shrink-0" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
