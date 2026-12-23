import { validatePoemQuery } from '../utils/poemLookup.js';
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  FilePlus2,
  GitBranch,
  MapPin,
  RotateCcw,
  ScrollText,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { VerificationBadge } from './StatusBadges';
import { matchRoots, type RootQuery } from '../utils/rootMatcher';
import { flattenPoemChars } from '../utils/poemEvidence.js';
import type { Family } from '../kinship.js';
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

const PRESETS: Array<{ label: string; query: RootQuery }> = [
  {
    label: '清远 · 大所道秉观能',
    query: { region: '清远', poem: '大所道秉观能', keyword: '' },
  },
  {
    label: '闽西 · 上杭九郎公总脉',
    query: { region: '上杭', poem: '', keyword: '九郎' },
  },
  {
    label: '粤北 · 万一郎公脉络',
    query: { region: '', poem: '', keyword: '万一郎' },
  },
  {
    label: '粤东 · 梅县兴宁/五华',
    query: { region: '梅州', poem: '', keyword: '良善' },
  },
  {
    label: '客家 · 德若斯云',
    query: { region: '', poem: '德若斯云', keyword: '' },
  },
  {
    label: '赣南 · 宁都温氏',
    query: { region: '宁都', poem: '', keyword: '如璋' },
  },
  {
    label: '太原 · 盛唐温彦博',
    query: { region: '', poem: '', keyword: '温彦博' },
  },
];

function renderHighlightedPoem(poem: string[], matchedText: string, start = 0) {
  if (!poem.length) return null;
  const chars = flattenPoemChars(poem);
  const offset = Math.max(0,start-4);
  const length = Array.from(matchedText).length;
  const display = chars.slice(offset, offset+Math.max(28, length+4));
  const startIdx = start-offset;
  const endIdx = startIdx+length;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px]">
      <span className="mr-0.5 text-ink-muted">字辈：{offset>0 && "…"}</span>
      {display.map((ch, i) => {
        const hit = startIdx >= 0 && i >= startIdx && i < endIdx;
        return (
          <span
            key={`${ch}-${i}`}
            className={
              hit
                ? 'inline-flex h-5 w-5 items-center justify-center rounded bg-accent font-serif text-xs font-bold text-white shadow-sm'
                : 'inline-flex h-5 w-5 items-center justify-center rounded border border-borderc/80 bg-canvas font-serif text-[11px] text-ink'
            }
          >
            {ch}
          </span>
        );
      })}
      {chars.length > display.length && <span className="text-[10px] text-ink-muted">共{chars.length}字</span>}
    </div>
  );
}

export const RootFinderSection: React.FC = () => {
  const { villages, loadingVillages, openContribution } = useApp();
  const [region, setRegion] = useState('');
  const [poem, setPoem] = useState('');
  const [keyword, setKeyword] = useState('');
  const [showMore, setShowMore] = useState(false);

  const poemError = validatePoemQuery(poem);
  const hasInput = Boolean(region.trim() || poem.trim() || keyword.trim());

  const result = useMemo(() => {
    if (poemError || !hasInput || villages.length === 0) return null;
    return matchRoots(villages, familyData, { region, poem, keyword }, 12);
  }, [villages, region, poem, keyword, hasInput, poemError]);

  const applyPreset = (q: RootQuery) => {
    setRegion(q.region || '');
    setPoem(q.poem || '');
    setKeyword(q.keyword || '');
    setShowMore(false);
  };

  const resetAll = () => {
    setRegion('');
    setPoem('');
    setKeyword('');
    setShowMore(false);
  };

  const visibleVillages = result ? (showMore ? result.villages : result.villages.slice(0, 6)) : [];

  return (
    <section
      id="root-finder"
      className="anchor-section mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8"
    >
      <div
        className="exhibit-card overflow-hidden rounded-2xl border-accent/25 p-4 sm:p-6"
        style={{
          backgroundImage:
            'radial-gradient(circle at 95% 8%, color-mix(in srgb, var(--accent) 8%, transparent), transparent 45%)',
        }}
      >
        {/* 标题区 */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>全国村档检索</span>
            </div>
            <h2 className="mt-2 font-serif text-xl font-bold text-ink sm:text-2xl">
              温姓寻根智能匹配
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
              任填一项或多项线索（家乡省市、自家辈分字、堂号或始祖名），实时比对全国{' '}
              {villages.length > 0 ? villages.length.toLocaleString() : '…'} 份温姓村落档案、字辈库与{' '}
              {familyData.people.length} 位关联人物世系。
              <Link className="ml-1 inline-block py-2 font-medium text-accent underline" to="/roots?tab=smart" state={{region,poem,keyword}}>深入寻根 · 对读村档与生成报告 →</Link>
            </p>
          </div>
          {hasInput && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-muted transition hover:border-accent hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>清空重查</span>
            </button>
          )}
        </div>

        {/* 三维输入表单 */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block min-w-0">
            <span className="flex items-center gap-1 text-xs font-semibold text-ink">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span>家乡地区（省 / 市 / 县 / 村）</span>
            </span>
            <input
              type="text"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value);
                setShowMore(false);
              }}
              placeholder="如：清远、新丰、梅州、宁都、台湾"
              className="mt-1.5 w-full min-w-0 rounded-xl border border-borderc bg-canvas px-3 py-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none sm:text-sm"
            />
          </label>

          <label className="block min-w-0">
            <span className="flex items-center gap-1 text-xs font-semibold text-ink">
              <ScrollText className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span>自家字辈 / 辈分字（繁简通用）</span>
            </span>
            <input
              type="text"
              value={poem}
              onChange={(e) => {
                setPoem(e.target.value);
                setShowMore(false);
              }}
              placeholder="如：大所道秉观能、德若斯云、正立定"
              className="mt-1.5 w-full min-w-0 rounded-xl border border-borderc bg-canvas px-3 py-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none sm:text-sm"
            />
          </label>

          <label className="block min-w-0">
            <span className="flex items-center gap-1 text-xs font-semibold text-ink">
              <Search className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span>堂号 / 祠堂 / 始祖名（选填）</span>
            </span>
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setShowMore(false);
              }}
              placeholder="如：万一郎、秉習、太原堂、温峤"
              className="mt-1.5 w-full min-w-0 rounded-xl border border-borderc bg-canvas px-3 py-2.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none sm:text-sm"
            />
          </label>
        </div>

        {/* 一键示例体验条 */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-medium text-ink-muted">试试看：</span>
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p.query)}
              className="rounded-full border border-borderc bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-accent hover:bg-accent-soft hover:text-accent"
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* 实时匹配结果面板 */}
        {poemError ? <p role="alert">{poemError}</p> : hasInput && (
          <div className="mt-5 border-t border-borderc pt-5">
            {loadingVillages && villages.length === 0 ? (
              <div className="rounded-xl border border-borderc bg-canvas/70 p-6 text-center text-xs text-ink-muted">
                正在载入全国村落档案库，加载完成后即刻呈现匹配结果…
              </div>
            ) : result && (result.totalMatches > 0 || result.people.length > 0) ? (
              <div className="space-y-4">
                {/* 寻根线索综述条 */}
                <div className="rounded-xl border border-accent/25 bg-accent-soft/45 p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-ink sm:text-sm">
                      共命中 <span className="font-serif text-base text-accent">{result.totalMatches}</span>{' '}
                      份候选村档
                      {result.people.length > 0 && (
                        <>
                          {' '}
                          · <span className="font-serif text-base text-accent">{result.people.length}</span>{' '}
                          位关联人物
                        </>
                      )}
                      {result.matchedProvinces.length > 0 && (
                        <span className="ml-1.5 text-xs font-normal text-ink-muted">
                          （涉及 {result.matchedProvinces.slice(0, 5).join('、')}
                          {result.matchedProvinces.length > 5 ? ' 等省区' : ''}）
                        </span>
                      )}
                    </div>
                    {poem.trim() && (
                      <Link
                        to={`/lineage?poem=${encodeURIComponent(poem.trim())}#lineage-poem`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                      >
                        <span>进入全国字辈深度比对</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                      </Link>
                    )}
                  </div>

                  {result.topOrigins.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                      <GitBranch className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span className="font-medium text-ink">高频明载迁出祖源：</span>
                      {result.topOrigins.map((o) => (
                        <span
                          key={o.place}
                          className="rounded-md border border-borderc bg-surface px-2 py-0.5 text-ink"
                        >
                          {o.place}
                          {o.count > 1 ? `（${o.count}村提及）` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                    提示：跨省同字辈或同堂号仅作寻根核谱线索，严守不强行攀附原则，最终世次衔接仍以本支老族谱为准。
                  </p>
                </div>

                {/* 命中实证先祖直达条 */}
                {result.people.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <Users className="h-3.5 w-3.5 shrink-0 text-accent" />
                      <span>命中实证先祖（点击直达交互式族谱树）</span>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {result.people.map(({ person, villageName, reason }) => (
                        <Link
                          key={person.id}
                          to={`/lineage?person=${encodeURIComponent(person.id)}#family`}
                          className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-borderc bg-canvas/80 px-3 py-2.5 transition hover:border-accent hover:bg-surface"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-serif text-sm font-bold text-ink">
                                {person.name}
                              </span>
                              {villageName && (
                                <span className="truncate rounded bg-surface-muted px-1.5 py-0.5 text-[10px] text-ink-muted">
                                  {villageName}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-accent">{reason}</div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* 高相关温姓村落卡片 */}
                {visibleVillages.length > 0 && (
                  <div className="grid gap-3 md:grid-cols-2">
                    {visibleVillages.map(({ village, reasons, missing, derived, matchedPoemText, matchedPoemIndex }) => (
                      <Link
                        key={village.id}
                        to={`/villages/${village.id}`}
                        className="group flex min-w-0 flex-col justify-between rounded-xl border border-borderc bg-surface p-3.5 transition hover:border-accent hover:shadow-sm"
                      >
                        <div className="min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-serif text-base font-bold text-ink group-hover:text-accent">
                                {village.name}
                              </h3>
                              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                                {village.regionPath.slice(0, 3).join(' · ')}
                                {village.town ? ` · ${village.town}` : ''}
                              </p>
                            </div>
                            <VerificationBadge status={village.verificationStatus} />
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1">
                            {reasons.map((r) => (
                              <span
                                key={r}
                                className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent"
                              >
                                {r}
                              </span>
                            ))}
                          </div>

                          {!!missing.length && <p className="mt-1 text-xs text-ink-muted">未完整匹配 · {missing.join('、')}</p>}
                          {derived && <p className="mt-1 text-xs text-ink-muted">含反向整理的迁徙记录，需回查原村档。</p>}
                          {matchedPoemText &&
                            renderHighlightedPoem(
                              village.lineage?.generationPoem || [],
                              matchedPoemText, matchedPoemIndex
                            )}

                          <p className="mt-2 line-clamp-2 break-words text-xs leading-relaxed text-ink-muted">
                            {village.summary}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-borderc/70 pt-2 text-[11px]">
                          <span className="truncate text-ink-muted">
                            {village.ancestralHall?.shrineName
                              ? `宗祠：${village.ancestralHall.shrineName}`
                              : village.lineage?.founder
                                ? `开基：${village.lineage.founder}`
                                : '查看完整村档与考证出处'}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-accent">
                            <span>详情</span>
                            <ArrowRight className="h-3 w-3 shrink-0" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                <Link className="block rounded-lg bg-accent py-3 text-center text-sm text-white" to="/roots?tab=smart" state={{region,keyword,poem}}>筛选全部匹配 · 对比村落与出处 →</Link>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    {result.villages.length > 6 && (
                      <button
                        type="button"
                        onClick={() => setShowMore((v) => !v)}
                        className="rounded-lg border border-borderc bg-canvas px-3 py-1.5 font-medium text-ink transition hover:border-accent hover:text-accent"
                      >
                        {showMore
                          ? '收起部分结果'
                          : `展开更多匹配村落（共显示前 ${result.villages.length} 条）`}
                      </button>
                    )}
                    <Link
                      to={`/villages${region.trim() ? `?q=${encodeURIComponent(region.trim())}` : ''}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-canvas px-3 py-1.5 font-medium text-ink-muted transition hover:border-accent hover:text-accent"
                    >
                      <Compass className="h-3.5 w-3.5 shrink-0" />
                      <span>在全库地图中继续筛查</span>
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openContribution({
                        mode: 'new_village',
                        region: region.trim(),
                        villageName: keyword.trim(),
                      })
                    }
                    className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                    <span>没找到家乡？免费申报新村落 →</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-borderc bg-canvas/60 p-5 text-center">
                <p className="font-serif text-sm font-bold text-ink sm:text-base">
                  暂未在已公开收录的 {villages.length.toLocaleString()} 处村落中找到完全匹配的记录
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  建议缩短关键词（如仅输入县名或 2–3 个连续字辈），或直接向站长提交您家乡的温姓村落与字辈线索，核实后将第一时间补录入库。
                </p>
                <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openContribution({
                        mode: 'new_village',
                        region: region.trim(),
                        villageName: keyword.trim(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                  >
                    <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                    <span>立即申报家乡温姓村落</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetAll}
                    className="rounded-lg border border-borderc bg-surface px-4 py-2 text-xs font-medium text-ink hover:border-accent"
                  >
                    清空条件重试
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
