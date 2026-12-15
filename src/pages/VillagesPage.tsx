import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Fuse from 'fuse.js';
import {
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
  const { villages, lineageData, regionIndex } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedProvince, setSelectedProvince] = useState('广东省');
  const [selectedCity, setSelectedCity] = useState('清远市');
  const [selectedDistrict, setSelectedDistrict] = useState(searchParams.get('district') || '');
  const [selectedTown, setSelectedTown] = useState('');
  const [selectedVillageId, setSelectedVillageId] = useState('');
  const [selectedBranch, setSelectedBranch] = useState(searchParams.get('branch') || '');
  const [selectedDialect, setSelectedDialect] = useState('');
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [showAmapNotice, setShowAmapNotice] = useState(false);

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
          { name: 'lineage.generationPoem', weight: 1.8 },
          { name: 'tags', weight: 1.2 },
          { name: 'summary', weight: 0.9 },
        ],
      }),
    [villages]
  );

  const filteredVillages = useMemo(() => {
    let base: Village[] = villages;
    const trimmed = query.trim();
    if (trimmed) {
      // 同时支持连续字辈字符子串精确匹配
      const poemMatches = villages.filter((v) =>
        (v.lineage.generationPoem || []).join('').includes(trimmed)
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
  ]);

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
    setQuery('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* 页头 */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            <Compass className="h-3.5 w-3.5" />
            <span>Region Explorer & Surname Cluster Map</span>
          </div>
          <h1 className="mt-1 font-serif text-2xl font-bold text-ink sm:text-3xl">
            温姓村落五级筛选与姓氏群落分布图
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            按“省 / 市 / 区县 / 镇街 / 村落”逐级查找，并在清远离线地图上直观查看各支脉温姓群落聚集格局。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-borderc bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === 'split' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
              <span>图列对照</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === 'map' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>全屏群落图</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === 'list' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>卡片列表</span>
            </button>
          </div>
        </div>
      </div>

      {/* 五级行政区划筛选 + 搜索栏 */}
      <div className="exhibit-card mt-6 rounded-2xl p-5">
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
          {/* 1. 省级 */}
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

          {/* 2. 地级市 */}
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

          {/* 3. 区县 */}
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

          {/* 4. 镇街 */}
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

          {/* 5. 村落直达 */}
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

        {/* 关键词搜索 + 支脉/民系过滤 */}
        <div className="mt-4 grid gap-3 border-t border-borderc pt-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜村名（如井头寮、仓边、温屋）、先祖或字辈（如清远长安）"
              className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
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
          <div className="md:col-span-3">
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

      {/* 主体：地图 + 列表 */}
      <div
        className={`mt-6 grid gap-6 ${
          viewMode === 'split' ? 'lg:grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {/* 左侧/全屏离线姓氏群落地图 */}
        {viewMode !== 'list' && (
          <div className={viewMode === 'split' ? 'lg:col-span-7' : 'col-span-1'}>
            <div className="exhibit-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-4 py-3">
                <div>
                  <h2 className="font-serif text-base font-bold text-ink">
                    清远市温姓群落分布图示（离线行政区划图）
                  </h2>
                  <p className="text-[11px] text-ink-muted">
                    颜色深浅代表区县村落密度，彩色标点按迁徙支脉归类；点击区县筛选，点击圆点直达村落详情
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="rounded-md bg-accent px-2.5 py-1 font-medium text-white">
                    离线群落图
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAmapNotice((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2.5 py-1 text-ink-muted hover:border-accent hover:text-ink"
                  >
                    <Satellite className="h-3 w-3" />
                    <span>高德村口图 (P2)</span>
                  </button>
                </div>
              </div>

              {showAmapNotice && (
                <div className="border-b border-borderc bg-accent-soft/70 px-4 py-2.5 text-xs text-ink">
                  <span className="font-semibold text-accent">第二阶段演进说明：</span>
                  每条村落 JSON 已预留经纬度坐标（`coordinates.lng / lat`）与精度字段。进入 P2
                  广东省全域阶段后，将无缝接入高德地图图层，支持切换卫星图精准查看村口与宗祠位置。
                </div>
              )}

              <div className="p-2">
                <QingyuanClusterMap
                  villages={filteredVillages}
                  branches={lineageData.branches}
                  selectedDistrict={selectedDistrict}
                  height={viewMode === 'map' ? 620 : 540}
                  onSelectDistrict={handleDistrictChange}
                  onSelectVillage={(v) => navigate(`/villages/${v.id}`)}
                />
              </div>

              {/* 8县市区快捷计数条 */}
              <div className="flex flex-wrap gap-1.5 border-t border-borderc bg-canvas/60 px-4 py-3">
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

        {/* 右侧/全宽村落列表 */}
        {viewMode !== 'map' && (
          <div className={viewMode === 'split' ? 'lg:col-span-5' : 'col-span-1'}>
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-medium text-ink">
                共匹配 <strong className="text-accent">{filteredVillages.length}</strong> 处温姓村落/聚落
              </span>
              <Link
                to="/editor"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>补充新村落</span>
              </Link>
            </div>

            {filteredVillages.length === 0 ? (
              <div className="exhibit-card rounded-2xl p-8 text-center">
                <p className="font-serif text-lg font-semibold text-ink">
                  {selectedDistrict
                    ? `「${selectedDistrict}」目前公开网络暂未检索到独姓温村记录`
                    : '暂无符合当前筛选条件的村落'}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  我们坚持不杜撰史料。如果你了解该地区温姓自然村、宗祠或字辈线索，可以直接通过本地录入表单一键补充到 JSON 资料库中。
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="rounded-lg border border-borderc bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-accent"
                  >
                    查看全部清远村落
                  </button>
                  <Link
                    to={`/editor${selectedDistrict ? `?district=${encodeURIComponent(selectedDistrict)}` : ''}`}
                    className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
                  >
                    前往本地表单补充 →
                  </Link>
                </div>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'list'
                    ? 'grid gap-4 md:grid-cols-2 lg:grid-cols-3'
                    : 'max-h-[630px] space-y-3 overflow-y-auto pr-1'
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
                    <div className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                          <MapPin className="h-3 w-3 text-accent" />
                          {v.district} · {v.town}
                        </span>
                        <VerificationBadge status={v.verificationStatus} />
                      </div>

                      <h3 className="mt-2 font-serif text-lg font-bold text-ink group-hover:text-accent">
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
  );
};
