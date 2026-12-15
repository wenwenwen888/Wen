import peopleDb from '../../data/people/people.json';
import {hallMatches} from '../coverage.js';
import { matchesPerson, normalizeText, poemIndex } from '../search.js';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Fuse from 'fuse.js';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  FilePlus2,
  Filter,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Satellite,
  Search,
  SplitSquareHorizontal,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { QingyuanClusterMap } from '../components/QingyuanClusterMap';
import { ImageKindBadge, VerificationBadge } from '../components/StatusBadges';
import type { Village } from '../types/wen';

type ViewMode = 'split' | 'map' | 'list';

export const VillagesPage: React.FC = () => {
  const { isLocalEditable, villages, lineageData, regionIndex } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedProvince, setSelectedProvince] = useState('广东省');
  const [selectedCity, setSelectedCity] = useState('清远市');
  const [selectedDistrict, setSelectedDistrict] = useState(searchParams.get('district') || '');
  const [selectedTown, setSelectedTown] = useState('');
  const [selectedVillageId, setSelectedVillageId] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(searchParams.get('branch') || '');
  const [auditGroup,setAuditGroup] = useState('');
  const [selectedDialect, setSelectedDialect] = useState('');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [showAmapNotice, setShowAmapNotice] = useState(false);
  // 移动端默认收起五级级联下拉，先展示搜索+区县胶囊+群落地图，减少首屏冗长
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const qingyuanMeta = useMemo(() => {
    const gd = regionIndex.provinces.find((p) => p.name === '广东省');
    return gd?.cities.find((c) => c.name === '清远市');
  }, [regionIndex]);

  const districtCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of villages) {
      map[v.district] = (map[v.district] || 0) + 1;
    }
    return map;
  }, [villages]);

  const availableTowns = useMemo(() => {
    const set = new Set<string>();
    villages
      .filter((v) => !selectedDistrict || v.district === selectedDistrict)
      .forEach((v) => set.add(v.town));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [villages, selectedDistrict]);

  const availableVillagesInFilter = useMemo(() => {
    return villages.filter((v) => {
      if (selectedDistrict && v.district !== selectedDistrict) return false;
      if (selectedTown && v.town !== selectedTown) return false;
      return true;
    });
  }, [villages, selectedDistrict, selectedTown]);

  const fuse = useMemo(
    () =>
      new Fuse(villages, {
        threshold: 0.35,
        ignoreLocation: true,
        keys: [
          { name: 'name', weight: 2.2 },
          { name: 'aliases', weight: 1.8 },
          { name: 'town', weight: 1.4 },
          { name: 'district', weight: 1.2 },
          { name: 'lineage.founder', weight: 1.6 },
          { name: 'lineage.branchName', weight: 1.2 },
          { name: 'ancestralHall.shrineName', weight: 1.8 },
          { name: 'findings.detail', weight: 1.6 },
          { name: 'tags', weight: 1.2 },
          { name: 'summary', weight: 0.9 },
        ],
      }),
    [villages]
  );

  const filteredVillages = useMemo(() => {
    let base: Village[] = villages;
    const trimmed = normalizeText(query);
    if (trimmed) {
      const poemMatches = villages.filter((v) =>
        hallMatches(v,peopleDb.people).some(p=>normalizeText(p.name).includes(trimmed)) ||
        peopleDb.people.some(p=>(p.villageId===v.id || p.relatedVillageId===v.id) && matchesPerson(p,trimmed)) ||
        poemIndex(v.lineage.generationPoem, trimmed) >= 0 ||
        normalizeText(v.ancestralHall.shrineName).includes(trimmed) ||
        v.findings?.some(f => normalizeText(f.detail).includes(trimmed))
      );
      const fuseResults = fuse.search(trimmed).map((r) => r.item);
      const mergedMap = new Map<string, Village>();
      for (const v of [...poemMatches, ...fuseResults]) {
        mergedMap.set(v.id, v);
      }
      base = Array.from(mergedMap.values());
    }

    return base.filter((v) => {
      if (selectedDistrict && v.district !== selectedDistrict) return false;
      if (selectedTown && v.town !== selectedTown) return false;
      if (selectedVillageId && v.id !== selectedVillageId) return false;
      if (selectedBranch && v.lineage.branchId !== selectedBranch) return false;
      if (auditGroup && v.auditGroup !== auditGroup) return false;
      if (selectedDialect && v.dialectGroup !== selectedDialect) return false;
      return true;
    });
  }, [
    villages,
    fuse,
    query,
    selectedDistrict,
    selectedTown,
    selectedVillageId,
    selectedBranch,
    selectedDialect,
    auditGroup,
  ]);

  const activeFilterCount = [
    selectedDistrict,
    selectedTown,
    selectedBranch,
    selectedDialect,
    auditGroup,
    query.trim(),
  ].filter(Boolean).length;

  const handleDistrictChange = (district: string) => {
    setSelectedDistrict(district);
    setSelectedTown('');
    setSelectedVillageId('');
    const next = new URLSearchParams(searchParams);
    if (district) next.set('district', district);
    else next.delete('district');
    setSearchParams(next, { replace: true });
  };

  const resetAllFilters = () => {
    setSelectedProvince('广东省');
    setSelectedCity('清远市');
    setSelectedDistrict('');
    setSelectedTown('');
    setSelectedVillageId('');
    setSelectedBranch('');
    setSelectedDialect('');
    setAuditGroup('');
    setQuery('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="pb-10">
      {/* 下滑吸顶：地区筛选与视图切换标题栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="h-4 w-4 shrink-0 text-accent" />
            <div className="truncate text-xs sm:text-sm">
              <span className="font-serif font-bold text-ink">
                {selectedDistrict || '清远市 8 县市区'}
              </span>
              {selectedTown && <span className="text-ink-muted"> · {selectedTown}</span>}
              <span className="ml-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                {filteredVillages.length} 处
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium lg:hidden ${
                mobileFiltersOpen || activeFilterCount > 0
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-borderc bg-canvas text-ink'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>筛选{activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
              {mobileFiltersOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-[11px] sm:text-xs">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition sm:px-2.5 ${
                  viewMode === 'split' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">图列对照</span>
                <span className="sm:hidden">综合</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition sm:px-2.5 ${
                  viewMode === 'map' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>地图</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition sm:px-2.5 ${
                  viewMode === 'list' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>列表</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 pt-5 sm:px-6 sm:pt-7">
        {/* 页头简介 */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-xl font-bold text-ink sm:text-3xl">
              温姓村落五级筛选与姓氏群落分布图
            </h1>
            <p className="mt-1 text-xs text-ink-muted sm:text-sm">
              按“省 / 市 / 区县 / 镇街 / 村落”逐级查找，并在清远离线地图上直观查看各支脉温姓群落分布。
            </p>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置筛选</span>
            </button>
          )}
        </div>

        {/* 移动端常驻搜索框 + 区县横向胶囊条（无需展开即可快速找村） */}
        <div className="mt-4 space-y-2.5 lg:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜村名（井头寮、仓边、温屋）或字辈..."
              className="w-full rounded-xl border border-borderc bg-surface py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => handleDistrictChange('')}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                !selectedDistrict
                  ? 'border-accent bg-accent text-white'
                  : 'border-borderc bg-surface text-ink'
              }`}
            >
              全部 ({villages.length})
            </button>
            {(qingyuanMeta?.districts || []).map((d) => {
              const count = districtCounts[d.name] || 0;
              const active = selectedDistrict === d.name;
              return (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => handleDistrictChange(active ? '' : d.name)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                    active
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink'
                  }`}
                >
                  {d.name.replace('壮族瑶族自治县', '').replace('瑶族自治县', '')} · {count}
                </button>
              );
            })}
          </div>
        </div>

        {/* 五级行政区划完整筛选面板（桌面端常展，移动端点击顶栏“筛选”展开） */}
        <div
          className={`exhibit-card mt-4 rounded-2xl p-4 sm:p-5 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Filter className="h-3.5 w-3.5 text-accent" />
              <span>五级行政区划筛选（已预留港澳台与全国层级结构）</span>
            </span>
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-accent hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重置全部筛选</span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                1. 省 / 直辖市 / 港澳台
              </label>
              <select
                value={selectedProvince}
                onChange={(e) => setSelectedProvince(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {regionIndex.provinces.map((p) => (
                  <option key={p.name} value={p.name} disabled={p.status !== 'active'}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">2. 地级市</label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                {(regionIndex.provinces[0]?.cities || []).map((c) => (
                  <option key={c.name} value={c.name} disabled={c.status !== 'active'}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                3. 区 / 县 / 县级市
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">全部清远 8 县市区 ({villages.length})</option>
                {(qingyuanMeta?.districts || []).map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name} ({districtCounts[d.name] || 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                4. 镇 / 街道
              </label>
              <select
                value={selectedTown}
                onChange={(e) => {
                  setSelectedTown(e.target.value);
                  setSelectedVillageId('');
                }}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">全部镇街 ({availableTowns.length})</option>
                {availableTowns.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-ink-muted">
                5. 具体村落 / 地名
              </label>
              <select
                value={selectedVillageId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedVillageId(id);
                  if (id) {
                    navigate(`/villages/${id}`);
                  }
                }}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">选择村落直达详情...</option>
                {availableVillagesInFilter.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}（{v.town}）
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid gap-3 border-t border-borderc pt-4 md:grid-cols-12">
            <div className="relative hidden lg:block md:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜村名（如井头寮、仓边、温屋）、先祖或字辈（如必福景）"
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
            <div className="md:col-span-6 lg:col-span-4">
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">按迁徙支脉筛选（全部）</option>
                {lineageData.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-6 lg:col-span-3">
              <select
                value={auditGroup} onChange={e=>setAuditGroup(e.target.value)} aria-label="核实范围"
                className="mb-2 w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm">
                <option value="">全部核实范围</option>
                {Array.from(new Set(villages.map(v=>v.auditGroup))).filter(Boolean).map(g=><option key={g} value={g}>{g}</option>)}
              </select>
              <select
                value={selectedDialect}
                onChange={(e) => setSelectedDialect(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">按民系筛选（全部）</option>
                <option value="客家民系">客家民系</option>
                <option value="广府民系">广府民系</option>
                <option value="广府与客家交融">广府与客家交融</option>
              </select>
            </div>
          </div>
        </div>

        {/* 主体：地图 + 列表（移动端彻底取消内部嵌套滚动，整页顺滑单指滑动） */}
        <div
          className={`mt-5 grid gap-5 sm:mt-6 sm:gap-6 ${
            viewMode === 'split' ? 'lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {viewMode !== 'list' && (
            <div className={viewMode === 'split' ? 'lg:col-span-7' : 'col-span-1'}>
              <div className="exhibit-card overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <div>
                    <h2 className="font-serif text-sm font-bold text-ink sm:text-base">
                      清远村落与调查线索（不含普查入口、文物线索）
                    </h2>
                    <p className="text-[11px] text-ink-muted">
                      默认“滑页优先”防止手机滑动冲突；点击点位直达档案，右下角可解锁拖动缩放
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="rounded-md bg-accent px-2 py-1 font-medium text-white">
                      离线群落图
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAmapNotice((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-1 text-ink-muted hover:border-accent hover:text-ink"
                    >
                      <Satellite className="h-3 w-3" />
                      <span>高德(P2)</span>
                    </button>
                  </div>
                </div>

                {showAmapNotice && (
                  <div className="border-b border-borderc bg-accent-soft/70 px-4 py-2.5 text-xs text-ink">
                    <span className="font-semibold text-accent">第二阶段演进说明：</span>
                    每条村落 JSON 已预留经纬度坐标与精度字段，P2 广东省全域阶段将接入高德地图图层，支持切换卫星图精准看村口与宗祠。
                  </div>
                )}

                <div className="p-1.5 sm:p-2">
                  <QingyuanClusterMap
                    villages={filteredVillages}
                    branches={lineageData.branches}
                    selectedDistrict={selectedDistrict}
                    height={viewMode === 'map' ? 540 : 420}
                    onSelectDistrict={handleDistrictChange}
                    onSelectVillage={(v) => navigate(`/villages/${v.id}`)}
                  />
                </div>

                {/* 桌面端底部 8 县市区快捷计数条 */}
                <div className="hidden flex-wrap gap-1.5 border-t border-borderc bg-canvas/60 px-4 py-3 lg:flex">
                  {(qingyuanMeta?.districts || []).map((d) => {
                    const count = districtCounts[d.name] || 0;
                    const active = selectedDistrict === d.name;
                    return (
                      <button
                        key={d.name}
                        type="button"
                        onClick={() => handleDistrictChange(active ? '' : d.name)}
                        className={`rounded-full border px-2.5 py-1 text-xs transition ${
                          active
                            ? 'border-accent bg-accent text-white'
                            : count > 0
                              ? 'border-borderc bg-surface text-ink hover:border-accent'
                              : 'border-dashed border-borderc bg-canvas text-ink-muted hover:border-accent'
                        }`}
                      >
                        {d.name.replace('壮族瑶族自治县', '').replace('瑶族自治县', '')} · {count}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {viewMode !== 'map' && (
            <div className={viewMode === 'split' ? 'lg:col-span-5' : 'col-span-1'}>
              <div className="mb-3 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-medium text-ink">
                  共匹配 <strong className="text-accent">{filteredVillages.length}</strong> 处温姓村落/档案
                </span>
                {isLocalEditable && (<Link
                  to="/editor"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  <span>补充新村落</span>
                </Link>)}
              </div>

              {filteredVillages.length === 0 ? (
                <div className="exhibit-card rounded-2xl p-6 text-center sm:p-8">
                  <p className="font-serif text-base font-semibold text-ink sm:text-lg">
                    暂无符合当前筛选条件的村落
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    你可以重置筛选，或直接通过本地录入表单一键补充该地区温姓村落资料。
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="rounded-lg border border-borderc bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-accent"
                    >
                      查看全部清远村落
                    </button>
                    {isLocalEditable && (<Link
                      to={`/editor${selectedDistrict ? `?district=${encodeURIComponent(selectedDistrict)}` : ''}`}
                      className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
                    >
                      前往本地表单补充 →
                    </Link>)}
                  </div>
                </div>
              ) : (
                <div
                  className={
                    viewMode === 'list'
                      ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                      : 'grid gap-3.5 sm:grid-cols-2 lg:max-h-[580px] lg:grid-cols-1 lg:overflow-y-auto lg:pr-1'
                  }
                >
                  {filteredVillages.map((v) => (
                    <Link
                      key={v.id}
                      to={`/villages/${v.id}`}
                      className="exhibit-card group block overflow-hidden rounded-xl hover:border-accent"
                    >
                      {v.images[0] && (
                        <div className="relative h-36 w-full overflow-hidden bg-surface-muted">
                          <img
                            src={v.images[0].url}
                            alt={v.images[0].caption}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                          />
                          <div className="absolute right-2 top-2">
                            <ImageKindBadge kind={v.images[0].kind} />
                          </div>
                        </div>
                      )}
                      <div className="p-3.5 sm:p-4">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                            <MapPin className="h-3 w-3 text-accent" />
                            {v.district} · {v.town}
                          </span>
                          <span className="text-xs text-accent">{v.auditGroup}</span><VerificationBadge status={v.verificationStatus} />
                        </div>

                        <h3 className="mt-2 font-serif text-base font-bold text-ink group-hover:text-accent sm:text-lg">
                          {v.name}
                        </h3>

                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                          {v.summary}
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          <span className="rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                            {v.dialectGroup}
                          </span>
                          {v.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="rounded border border-borderc bg-canvas px-2 py-0.5 text-[11px] text-ink-muted"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
