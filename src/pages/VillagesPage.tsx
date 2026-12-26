import { directoryParams, groupMatches, compareSelection } from '../utils/directory.js';
import { CompareVillages } from '../components/CompareVillages';
import { hallEvidence } from '../utils/hallEvidence.js';
import peopleDb from '../../data/people/people.json';
import { coverage } from '../coverage.js';
import { matchesPerson, normalizeText, poemIndex } from '../search.js';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Fuse from 'fuse.js';
import {
  ArrowLeft,
  ArrowUpDown,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Clock,
  FilePlus2,
  Filter,
  GitCompareArrows,
  Landmark,
  LayoutGrid,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Satellite,
  ScrollText,
  Search,
  Sparkles,
  SplitSquareHorizontal,
  Star,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useUserShelf } from '../hooks/useUserShelf';
import { useCompactReading } from '../hooks/useCompactReading';
import { RegionClusterMap } from '../components/RegionClusterMap';
import { AmapVillageMap } from '../components/AmapVillageMap';
import { CardSkeletonGrid } from '../components/ParchmentSkeleton';
import { VerificationBadge } from '../components/StatusBadges';
import { getVillageCity, shortCityName } from '../utils/region';
import { getCardThumbUrl } from '../utils/thumbUrl';
import type { Village } from '../types/wen';

type ViewMode = 'split' | 'map' | 'list';
type MapEngine = 'offline' | 'amap';
type FeatureFilter = '' | 'recent' | 'favorites' | 'real_photo' | 'poem' | 'hall' | 'hall_name' | 'hall_clue' | 'high_cov' | 'people';
type SortBy = 'default' | 'coverage_desc' | 'findings_desc' | 'real_first';

const FEATURE_LABELS: Record<Exclude<FeatureFilter, ''>, string> = {
  recent: '最近浏览',
  favorites: '我的收藏',
  real_photo: '有公版实拍/原件',
  poem: '有字辈派行',
  hall: '有宗祠名称',
  hall_name: '有堂号',
  hall_clue: '另有宗祠材料',
  high_cov: '高丰度（≥43%）',
  people: '关联实证人物',
};

export const VillagesPage: React.FC = () => {
  const {
    isLocalEditable,
    villages: allVillages,
    loadingVillages,
    villagesError,
    refreshVillages,
    lineageData,
    regionIndex,
    ensureRegionsLoaded,
    ensureLineageLoaded,
    openContribution,
  } = useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    void ensureRegionsLoaded();
    void ensureLineageLoaded();
  }, [ensureRegionsLoaded, ensureLineageLoaded]);

  const read = (key: string) => searchParams.get(key) || '';
  const update = (values: Record<string,string>, keepPage = false) => {
    setSearchParams(directoryParams(searchParams,values,keepPage), {replace:true});
  };
  const field = (key: string) => (value: string) => update({[key]:value});
  const selectedProvince = read('province'), selectedCity = read('city'), selectedDistrict = read('district');
  const villages = useMemo(() => selectedProvince
    ? allVillages.filter(v => v.regionPath[0] === selectedProvince)
    : allVillages, [selectedProvince, allVillages]);
  const seoPlace = [selectedProvince, selectedCity, selectedDistrict]
    .filter((s, i, a) => Boolean(s) && s !== a[i - 1])
    .join('');
  useDocumentMeta({
    title: seoPlace ? `${seoPlace}温姓村落名录与地图` : '全国温姓村落名录与群落地图',
    description: seoPlace
      ? `查阅${seoPlace}温姓聚居村落、宗祠堂号、世系字辈与地方志史料。`
      : `按省/市/县/镇逐级筛选全国 34 省温姓村落档案，支持地图定位、宗祠与字辈检索。`,
    canonicalPath: selectedProvince
      ? `/villages?province=${encodeURIComponent(selectedProvince)}`
      : '/villages',
  });
  const selectedTown = read('town'), setSelectedTown = field('town');
  const selectedBranch = read('branch'), setSelectedBranch = field('branch');
  const auditGroup = read('audit'), setAuditGroup = field('audit');
  const selectedStatus = read('status'), setSelectedStatus = field('status');
  const selectedDialect = read('dialect'), setSelectedDialect = field('dialect');
  // 低频筛选项（镇街、直达村落、支脉、核验状态、民系）默认收起；已有取值时自动展开
  const advancedFilterCount = [selectedTown, selectedBranch, selectedStatus, selectedDialect].filter(Boolean).length;
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const showMoreFilters = moreFiltersOpen || advancedFilterCount > 0;
  const [moreFeatures, setMoreFeatures] = useState(false);
  const featureFilter = (Object.prototype.hasOwnProperty.call(FEATURE_LABELS, read('feature')) ? read('feature') : '') as FeatureFilter;
  const { favoriteIds, recentIds, toggleFavorite } = useUserShelf();
  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const sortBy = (['coverage_desc','findings_desc','real_first'].includes(read('sort')) ? read('sort') : 'default') as SortBy;
  const setSortBy = field('sort');
  const query = read('q'), setQuery = (q:string) => update({q, fuzzy:''});
  const showFuzzy = read('fuzzy') === '1';
  const selected = [...new Set(read('compare').split(',').slice(0,3))].map(id => allVillages.find(v=>v.id===id))
    .filter((v):v is Village => !!v).slice(0,3);
  const compareIds = selected.map(v=>v.id);
  const toggleCompare = (id:string) => update({compare:compareSelection(compareIds,id).join(',')},true);
  const listState = {fromDirectory:true};
  const ningdu = useMemo(()=>allVillages.filter(v=>v.district==='宁都县'),[allVillages]);

  // 预计算当前省/全国村落特征指标（快速支撑精选胶囊统计与多维排序）
  const personVillageIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of peopleDb.people) {
      if (p.villageId) set.add(p.villageId);
      if (p.relatedVillageId) set.add(p.relatedVillageId);
    }
    return set;
  }, []);

  const villageMetaMap = useMemo(() => {
    const map = new Map<
      string,
      {
        score: number;
        hasRealPhoto: boolean;
        hasPoem: boolean;
        shrineName: string;
        hallName: string;
        hasHallClue: boolean;
        hasPerson: boolean;
        findingsCount: number;
      }
    >();
    for (const v of allVillages) {
      const cov = coverage(v);
      const { shrineName, hallName } = hallEvidence(v.ancestralHall);
      map.set(v.id, {
        score: cov.score ?? -1,
        hasRealPhoto: cov.complete.includes('实拍或原件'),
        hasPoem: Array.isArray(v.lineage?.generationPoem) && v.lineage.generationPoem.length > 0,
        shrineName,
        hallName,
        hasHallClue: !shrineName && cov.complete.includes('宗祠'),
        hasPerson: personVillageIds.has(v.id),
        findingsCount: v._fc ?? v.findings?.length ?? 0,
      });
    }
    return map;
  }, [allVillages, personVillageIds]);

  const featureCounts = useMemo(() => {
    const counts = { real_photo: 0, poem: 0, hall: 0, hall_name: 0, hall_clue: 0, high_cov: 0, people: 0 };
    for (const v of villages) {
      const m = villageMetaMap.get(v.id);
      if (!m) continue;
      if (m.hasRealPhoto) counts.real_photo++;
      if (m.hasPoem) counts.poem++;
      if (m.shrineName) counts.hall++;
      if (m.hallName) counts.hall_name++;
      if (m.hasHallClue) counts.hall_clue++;
      if (m.score >= 43) counts.high_cov++;
      if (m.hasPerson) counts.people++;
    }
    return counts;
  }, [villages, villageMetaMap]);
  const viewMode = (['list','map'].includes(read('view')) ? read('view') : 'split') as ViewMode;
  const setViewMode = field('view');
  const mapEngine: MapEngine = read('map')==='amap' ? 'amap' : 'offline';
  const setMapEngine = field('map');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const compactMap = useCompactReading();
  const visibleCount = Math.max(36, Math.min(3600, parseInt(read('limit'),10)||36));

  const availableCities = useMemo(() => {
    return regionIndex.provinces
      .filter(p => !selectedProvince || selectedProvince === p.name)
      .flatMap(p => p.cities);
  }, [regionIndex, selectedProvince]);

  const currentCityMeta = useMemo(
    () => availableCities.find((c) => c.name === selectedCity),
    [availableCities, selectedCity]
  );

  const cityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of villages) {
      const c = getVillageCity(v);
      map[c] = (map[c] || 0) + 1;
    }
    return map;
  }, [villages]);

  const districtCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of villages) {
      if (selectedCity && getVillageCity(v) !== selectedCity) continue;
      map[v.district] = (map[v.district] || 0) + 1;
    }
    return map;
  }, [villages, selectedCity]);

  const availableDistricts = useMemo(() => {
    if (currentCityMeta?.districts && currentCityMeta.districts.length > 0) {
      const names = currentCityMeta.districts.map((d) => d.name);
      // 补入数据里可能新增的其他区县
      for (const d of Object.keys(districtCounts)) {
        if (!names.includes(d)) names.push(d);
      }
      return names;
    }
    return Object.keys(districtCounts).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [currentCityMeta, districtCounts]);

  const availableTowns = useMemo(() => {
    const set = new Set<string>();
    villages
      .filter((v) => {
        if (selectedCity && getVillageCity(v) !== selectedCity) return false;
        if (selectedDistrict && v.district !== selectedDistrict) return false;
        return true;
      })
      .forEach((v) => set.add(v.town));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [villages, selectedCity, selectedDistrict]);

  const availableVillagesInFilter = useMemo(() => {
    return villages.filter((v) => {
      if (selectedCity && getVillageCity(v) !== selectedCity) return false;
      if (selectedDistrict && v.district !== selectedDistrict) return false;
      if (selectedTown && v.town !== selectedTown) return false;
      return true;
    });
  }, [villages, selectedCity, selectedDistrict, selectedTown]);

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
          { name: 'city', weight: 1.2 },
          { name: 'lineage.founder', weight: 1.6 },
          { name: 'lineage.branchName', weight: 1.2 },
          { name: 'ancestralHall.shrineName', weight: 1.8 },
          { name: 'ancestralHall.hallName', weight: 1.2 },
          { name: 'findings.detail', weight: 1.6 },
          { name: 'tags', weight: 1.2 },
          { name: 'summary', weight: 0.9 },
        ],
      }),
    [villages]
  );

  const matches = useMemo(() => {
    const term = normalizeText(query);
    const hits = new Map<string,string>();
    if (!term) return hits;
    for (const v of villages) {
      const has = (s?:string) => normalizeText(s).includes(term);
      const hall = hallEvidence(v.ancestralHall);
      const field = normalizeText(v.name)===term ? '村名精确' : has(v.name) ? '村名'
        : v.aliases?.some(has) ? '别名' : poemIndex(v.lineage.generationPoem,term)>=0 ? '字辈'
        : has(hall.shrineName) ? '祠名' : has(hall.hallName) ? '堂号'
        : has(v.lineage.founder) || has(v.lineage.branchName) ? '先祖或支脉'
        : v.regionPath.some(has) ? '地名' : has(v.summary) || v.findings?.some(f=>has(f.detail)) ? '资料'
        : v.tags.some(has) ? '标签' : '';
      if (field) hits.set(v.id,field);
    }
    for (const p of peopleDb.people.filter(p=>matchesPerson(p,term))) {
      for (const id of [p.villageId,p.relatedVillageId]) if (id && !hits.has(id)) hits.set(id,'人物');
    }
    for (const {item} of fuse.search(term)) if (!hits.has(item.id)) hits.set(item.id,'近似');
    return hits;
  }, [villages, fuse, query]);

  const candidates = useMemo(() => {
    const base = villages;
    const searching = !!normalizeText(query);
    const filtered = base.filter((v) => {
      if (selectedCity && getVillageCity(v) !== selectedCity) return false;
      if (selectedDistrict && v.district !== selectedDistrict) return false;
      if (selectedTown && v.town !== selectedTown) return false;
      if (searching && !matches.has(v.id)) return false;
      if (featureFilter==='recent' && !recentIds.includes(v.id)) return false;
      if (selectedBranch && v.lineage.branchId !== selectedBranch) return false;
      if (auditGroup && v.auditGroup !== auditGroup) return false;
      if (selectedStatus && v.verificationStatus !== selectedStatus) return false;
      if (selectedDialect && v.dialectGroup !== selectedDialect) return false;
      if (featureFilter) {
        if (featureFilter === 'favorites') {
          if (!favoriteIdSet.has(v.id)) return false;
        } else {
          const m = villageMetaMap.get(v.id);
          if (!m) return false;
          if (featureFilter === 'real_photo' && !m.hasRealPhoto) return false;
          if (featureFilter === 'poem' && !m.hasPoem) return false;
          if (featureFilter === 'hall' && !m.shrineName) return false;
          if (featureFilter === 'hall_name' && !m.hallName) return false;
          if (featureFilter === 'hall_clue' && !m.hasHallClue) return false;
          if (featureFilter === 'high_cov' && m.score < 43) return false;
          if (featureFilter === 'people' && !m.hasPerson) return false;
        }
      }
      return true;
    });

    if (sortBy === 'default') {
      if (normalizeText(query)) {
        const order = ['村名精确','村名','别名','字辈','祠名','堂号','先祖或支脉','人物','地名','标签','资料','近似'];
        const rank = (v:Village) => order.indexOf(matches.get(v.id)||'');
        return filtered.sort((a,b)=>rank(a)-rank(b));
      }
      if (featureFilter==='recent') return filtered.sort((a,b)=>recentIds.indexOf(a.id)-recentIds.indexOf(b.id));
      // 默认浏览态优先展示有实拍/原件、有温姓居住记载、含字辈与高材料覆盖的精品村档
      return [...filtered].sort((a, b) => {
        const ma = villageMetaMap.get(a.id);
        const mb = villageMetaMap.get(b.id);
        const qa =
          (ma?.hasRealPhoto ? 40 : 0) +
          (a.verificationStatus === 'verified' ? 16 : 0) +
          (ma?.hasPoem ? 14 : 0) +
          (ma?.score ?? 0) * 0.25 +
          Math.min(ma?.findingsCount ?? 0, 12);
        const qb =
          (mb?.hasRealPhoto ? 40 : 0) +
          (b.verificationStatus === 'verified' ? 16 : 0) +
          (mb?.hasPoem ? 14 : 0) +
          (mb?.score ?? 0) * 0.25 +
          Math.min(mb?.findingsCount ?? 0, 12);
        return qb - qa;
      });
    }
    return [...filtered].sort((a, b) => {
      const ma = villageMetaMap.get(a.id);
      const mb = villageMetaMap.get(b.id);
      if (sortBy === 'coverage_desc') {
        const d = (mb?.score ?? -1) - (ma?.score ?? -1);
        return d !== 0 ? d : (mb?.findingsCount ?? 0) - (ma?.findingsCount ?? 0);
      }
      if (sortBy === 'findings_desc') {
        const d = (mb?.findingsCount ?? 0) - (ma?.findingsCount ?? 0);
        return d !== 0 ? d : (mb?.score ?? -1) - (ma?.score ?? -1);
      }
      if (sortBy === 'real_first') {
        const r = Number(Boolean(mb?.hasRealPhoto)) - Number(Boolean(ma?.hasRealPhoto));
        if (r !== 0) return r;
        return (mb?.score ?? -1) - (ma?.score ?? -1);
      }
      return 0;
    });
  }, [
    villages,
    query,
    selectedCity,
    selectedDistrict,
    selectedTown,
    matches, recentIds,
    selectedBranch,
    selectedDialect,
    auditGroup,
    selectedStatus,
    featureFilter,
    favoriteIdSet,
    sortBy,
    villageMetaMap,
  ]);

  const {direct,fuzzy,filteredVillages} = useMemo(()=>groupMatches(candidates,matches,showFuzzy),
    [candidates, matches, showFuzzy]);
  const activeFilterCount = [
    selectedProvince,
    selectedCity,
    selectedDistrict,
    selectedTown,
    selectedBranch,
    selectedDialect,
    auditGroup,
    selectedStatus,
    featureFilter,
    query.trim(),
  ].filter(Boolean).length;

  const handleDistrictChange = (district:string) => update({district,town:'',audit:''});
  const handleCityChange = (city:string) => update({city,district:'',town:'',audit:''});
  const handleProvinceChange = (province:string) => update({province,city:'',district:'',town:'',audit:'',branch:'',dialect:''});
  const resetAllFilters = () => setSearchParams(new URLSearchParams(
    [...searchParams].filter(([k])=>['view','map','compare'].includes(k))),{replace:true});

  const scope = selectedProvince || '全国';
  const showGuangdong = selectedProvince === '广东省' ||
    (!selectedProvince && regionIndex.provinces.find(p => p.name === '广东省')?.cities.some(c => c.name === selectedCity));
  const resolvedMapProvince = selectedProvince || (showGuangdong ? '广东省' : '');
  const isQingyuanDrilldown = selectedCity === '清远市';
  const currentMapScope: 'china' | 'province' | 'guangdong' | 'qingyuan' = isQingyuanDrilldown
    ? 'qingyuan'
    : resolvedMapProvince === '广东省'
      ? 'guangdong'
      : resolvedMapProvince
        ? 'province'
        : 'china';
  const activeCitiesWithData = useMemo(
    () => availableCities.filter((c) => (cityCounts[c.name] || 0) > 0),
    [availableCities, cityCounts]
  );
  const provinceCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of allVillages) {
      const p = v.regionPath[0];
      if (p) map[p] = (map[p] || 0) + 1;
    }
    return map;
  }, [allVillages]);

  return (
    <div className={selected.length?'pb-32':'pb-10'}>
      <CompareVillages villages={selected} remove={toggleCompare} clear={()=>update({compare:''},true)} />
      {/* 下滑吸顶：地区筛选与视图切换标题栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="h-4 w-4 shrink-0 text-accent" />
            <div className="truncate text-xs sm:text-sm">
              <span className="font-serif font-bold text-ink">
                {selectedDistrict
                  ? `${shortCityName(selectedCity || scope)} · ${selectedDistrict}`
                  : selectedCity || scope}
              </span>
              {selectedTown && <span className="text-ink-muted"> · {selectedTown}</span>}
              <span className="ml-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-semibold text-accent">
                {filteredVillages.length} 处
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-expanded={mobileFiltersOpen} aria-controls="directory-filters"
              onClick={() => {
                setMobileFiltersOpen(!mobileFiltersOpen);
                if (!mobileFiltersOpen) requestAnimationFrame(()=>document.getElementById('directory-filters')?.scrollIntoView());
              }}
              className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium lg:hidden ${
                mobileFiltersOpen || activeFilterCount > 0
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-borderc bg-canvas text-ink'
              }`}
            >
              <Filter className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">筛选{activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
              {mobileFiltersOpen ? (
                <ChevronUp className="h-3 w-3 shrink-0" />
              ) : (
                <ChevronDown className="h-3 w-3 shrink-0" />
              )}
            </button>

            <div className="inline-flex h-8 items-center rounded-lg border border-borderc bg-canvas p-0.5 text-2xs sm:text-xs">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex h-full items-center justify-center gap-1 rounded-md px-2 font-medium transition sm:px-2.5 ${
                  viewMode === 'split' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden whitespace-nowrap sm:inline">图列对照</span>
                <span className="whitespace-nowrap sm:hidden">综合</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex h-full items-center justify-center gap-1 rounded-md px-2 font-medium transition sm:px-2.5 ${
                  viewMode === 'map' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">地图</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex h-full items-center justify-center gap-1 rounded-md px-2 font-medium transition sm:px-2.5 ${
                  viewMode === 'list' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">列表</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 展厅云纹页头 */}
      <section className="wen-hero-atmosphere border-b border-borderc">
        <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif text-xl font-bold tracking-wide text-ink sm:text-3xl">
                  全国温姓村落与宗祠
                </h1>
                <span
                  className="han-stamp han-stamp-square han-stamp-sm hidden sm:inline-grid"
                  aria-hidden="true"
                >
                  名录
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-10 bg-accent" />
                <span className="h-[1px] w-20 bg-borderc" />
              </div>
              <p className="mt-2 text-xs text-ink-muted sm:text-sm">
                已收录 {new Set(allVillages.map(v => v.regionPath[0])).size} 个省级地区的 {allVillages.length} 条档案，含历史地名和待核线索。
              </p>
            </div>
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-accent/35 bg-surface px-3 py-1.5 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置筛选</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6">

        {/* 移动端常驻搜索框 + 地市/区县横向胶囊条 */}
        <div className="mt-4 space-y-2.5 lg:hidden">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜村名（井头寮、珠玑巷、马辂、在思堂）或字辈..."
              className="w-full rounded-xl border border-borderc bg-surface py-2.5 pl-9 pr-9 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="清空搜索词"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
            {!selectedProvince ? (
              <>
                <button
                  type="button"
                  onClick={() => handleProvinceChange('')}
                  className="shrink-0 rounded-full border border-accent bg-accent px-3 py-1 text-xs font-medium text-white"
                >
                  全国 34 省 ({allVillages.length})
                </button>
                {[...regionIndex.provinces]
                  .sort((a, b) => (provinceCounts[b.name] || 0) - (provinceCounts[a.name] || 0))
                  .map((p) => {
                    const count = provinceCounts[p.name] || 0;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => handleProvinceChange(p.name)}
                        className="shrink-0 rounded-full border border-borderc bg-surface px-3 py-1 text-xs font-medium text-ink"
                      >
                        {p.name.replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '')} · {count}
                      </button>
                    );
                  })}
              </>
            ) : isQingyuanDrilldown ? (
              <>
                <button
                  type="button"
                  onClick={() => handleCityChange('')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/50 bg-accent-soft px-3 py-1 text-xs font-medium text-accent"
                >
                  <ArrowLeft className="h-3 w-3 shrink-0" />
                  <span>返回{scope}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDistrictChange('')}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                    !selectedDistrict
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink'
                  }`}
                >
                  清远全部 ({cityCounts['清远市'] || 0})
                </button>
                {availableDistricts.map((d) => {
                  const count = districtCounts[d] || 0;
                  const active = selectedDistrict === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleDistrictChange(active ? '' : d)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                        active
                          ? 'border-accent bg-accent text-white'
                          : 'border-borderc bg-surface text-ink'
                      }`}
                    >
                      {d.replace('壮族瑶族自治县', '').replace('瑶族自治县', '')} · {count}
                    </button>
                  );
                })}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleProvinceChange('')}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/50 bg-accent-soft px-3 py-1 text-xs font-medium text-accent"
                >
                  <ArrowLeft className="h-3 w-3 shrink-0" />
                  <span>全国</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCityChange('')}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                    !selectedCity
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink'
                  }`}
                >
                  {scope} ({villages.length})
                </button>
                {activeCitiesWithData.map((c) => {
                  const count = cityCounts[c.name] || 0;
                  const active = selectedCity === c.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleCityChange(active ? '' : c.name)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                        active
                          ? 'border-accent bg-accent text-white'
                          : 'border-borderc bg-surface text-ink'
                      }`}
                    >
                      {shortCityName(c.name)} · {count}
                    </button>
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* 五级行政区划完整筛选面板 */}
        <div
          id="directory-filters" className={`exhibit-card mt-4 scroll-mt-32 rounded-2xl p-4 sm:p-5 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Filter className="h-3.5 w-3.5 text-accent" />
              <span>按地区筛选 · 持续补充各地温姓村落档案</span>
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

          <div className={`grid gap-3 sm:grid-cols-2 ${showMoreFilters ? 'lg:grid-cols-5' : 'lg:grid-cols-3'}`}>
            <div>
              <label className="mb-1 block text-2xs font-medium text-ink-muted">
                1. 省 / 直辖市 / 港澳台
              </label>
              <select
                value={selectedProvince}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">全国 ({allVillages.length})</option>
                {regionIndex.provinces.map((p) => (
                  <option key={p.name} value={p.name} disabled={p.status !== 'active'}>
                    {p.name} · {allVillages.filter(v => v.regionPath[0] === p.name).length || '待补录'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-2xs font-medium text-ink-muted">
                2. 市 / 地区
              </label>
              <select
                value={selectedCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">全部{scope} ({villages.length})</option>
                {availableCities.map((c) => {
                  const count = cityCounts[c.name] || 0;
                  return (
                    <option key={c.name} value={c.name}>
                      {c.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-2xs font-medium text-ink-muted">
                3. 区 / 县 / 县级市
              </label>
              <select
                value={selectedDistrict}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">
                  {selectedCity
                    ? `全部${shortCityName(selectedCity)}区县 (${availableDistricts.length})`
                    : `全部已收录区县 (${availableDistricts.length})`}
                </option>
                {availableDistricts.map((d) => (
                  <option key={d} value={d}>
                    {d} ({districtCounts[d] || 0})
                  </option>
                ))}
              </select>
            </div>

            {showMoreFilters && (<>
            <div>
              <label className="mb-1 block text-2xs font-medium text-ink-muted">
                4. 镇 / 街道
              </label>
              <select
                value={selectedTown}
                onChange={(e) => {
                  setSelectedTown(e.target.value);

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
              <label className="mb-1 block text-2xs font-medium text-ink-muted">
                5. 具体村落 / 地名
              </label>
              <select
                value=""
                onChange={(e) => {
                  const id = e.target.value;

                  if (id) {
                    navigate(`/villages/${id}`,{state:listState});
                  }
                }}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">选择村落直达详情...</option>
                {availableVillagesInFilter.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}（{shortCityName(getVillageCity(v))} · {v.town}）
                  </option>
                ))}
              </select>
            </div>
            </>)}
          </div>

          <div className="mt-4 grid gap-3 border-t border-borderc pt-4 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative hidden lg:col-span-4 lg:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜村名、先祖或字辈（必福景 / 世运登熙）"
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-9 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="清空搜索词"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
            {showMoreFilters ? (<>
            <div className="lg:col-span-3">
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">按迁徙支脉筛选（全部 {lineageData.branches.length} 支）</option>
                {lineageData.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="按核验状态筛选"
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">按核验状态筛选（全部）</option>
                <option value="verified">有温姓居住记载</option>
                <option value="partial">其他材料有据</option>
                <option value="clue">仅有线索或未评分</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-2">
              <select
                value={selectedDialect}
                onChange={(e) => setSelectedDialect(e.target.value)}
                className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="">按民系筛选</option>
                <option value="客家民系">客家民系</option>
                <option value="广府民系">广府民系</option>
                <option value="潮汕民系">潮汕民系</option>
                <option value="广府与客家交融">广府与客家交融</option>
                <option value="潮汕与客家交融">潮汕与客家交融</option>
              </select>
            </div>
            </>) : null}
            <div className={`flex items-center ${showMoreFilters ? 'sm:col-span-2 lg:col-span-12' : 'sm:col-span-2 lg:col-span-8'}`}>
              <button
                type="button"
                aria-expanded={showMoreFilters}
                disabled={advancedFilterCount > 0}
                onClick={() => setMoreFiltersOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-accent transition hover:bg-accent-soft disabled:cursor-default disabled:hover:bg-transparent"
              >
                {showMoreFilters ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>{showMoreFilters ? (advancedFilterCount > 0 ? '更多筛选已启用' : '收起更多筛选') : '更多筛选：镇街、支脉、核验状态、民系'}</span>
                {advancedFilterCount > 0 && (
                  <span className="rounded-full bg-accent px-1.5 text-2xs font-semibold leading-4 text-white">{advancedFilterCount}</span>
                )}
              </button>
            </div>
          </div>
          <button className="mt-3 w-full rounded-lg bg-accent py-3 text-sm text-white lg:hidden" onClick={()=>{
            setMobileFiltersOpen(false);
            requestAnimationFrame(()=>document.getElementById('directory-results')?.scrollIntoView());
          }}>查看 {filteredVillages.length} 条结果</button>
        </div>

        {/* 精品特征快捷筛选 + 智能排序条（移动端与桌面端常驻） */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            {(
              [
                {
                  id: 'favorites',
                  label: '我的收藏',
                  count: villages.filter((v) => favoriteIdSet.has(v.id)).length,
                  Icon: Star,
                },
                { id:'recent', label:'最近浏览', count:villages.filter(v=>recentIds.includes(v.id)).length, Icon:Clock },
                { id: 'real_photo', label: '实拍/原件', count: featureCounts.real_photo, Icon: Camera },
                { id: 'poem', label: '有字辈', count: featureCounts.poem, Icon: ScrollText },
                { id: 'hall', label: FEATURE_LABELS.hall, count: featureCounts.hall, Icon: Landmark },
                { id: 'hall_name', label: FEATURE_LABELS.hall_name, count: featureCounts.hall_name, Icon: ScrollText },
                { id: 'hall_clue', label: FEATURE_LABELS.hall_clue, count: featureCounts.hall_clue, Icon: Landmark },
                { id: 'high_cov', label: '高丰度 ≥43%', count: featureCounts.high_cov, Icon: Sparkles },
                { id: 'people', label: '关联人物', count: featureCounts.people, Icon: Users },
              ] as const
            ).filter(({ id }, i) => moreFeatures || i < 5 || featureFilter === id).map(({ id, label, count, Icon }) => {
              const active = featureFilter === id;
              const isFavChip = id === 'favorites';
              return (
                <button
                  key={id}
                  aria-pressed={active}
                  type="button"
                  onClick={() => {
                    const next = active ? '' : id;
                    field('feature')(next);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 font-medium transition ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : isFavChip && count > 0
                        ? 'border-amber-500/45 bg-amber-50/90 text-amber-800 hover:border-amber-500'
                        : 'border-borderc bg-surface text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isFavChip && !active && count > 0 ? 'fill-amber-500 text-amber-500' : ''
                    }`}
                  />
                  <span>{label}</span>
                  <span className={`tabular-nums text-2xs ${active ? 'text-white/85' : 'text-ink-muted'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreFeatures((v) => !v)}
              aria-expanded={moreFeatures}
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 font-medium text-accent hover:underline"
            >
              {moreFeatures ? '收起' : '更多特征'}
              {moreFeatures ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            {featureFilter && (
              <button
                type="button"
                onClick={() => {
                  field('feature')('');
                }}
                className="shrink-0 rounded-full px-2 py-1 text-xs font-medium text-accent hover:underline"
              >
                清除特征 ({FEATURE_LABELS[featureFilter]})
              </button>
            )}
          </div>

          <div className="inline-flex shrink-0 items-center gap-1.5 text-xs">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
            <select
              aria-label="排序方式"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortBy)}
              className="rounded-lg border border-borderc bg-surface px-2.5 py-1 text-xs font-medium text-ink focus:border-accent focus:outline-none"
            >
              <option value="default">默认排序</option>
              <option value="coverage_desc">材料覆盖率从高到低</option>
              <option value="findings_desc">考证条数从多到少</option>
              <option value="real_first">优先显示公版实拍</option>
            </select>
          </div>
        </div>

        {featureFilter === 'hall' && (
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">按祠名栏筛选，包括多村共祀和历史记载，建筑是否现存请查村档。</p>
        )}
        {featureFilter === 'hall_name' && (
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">堂号是家族称号。不同村落可共用同一堂号，不能据此认定同支或当地建有宗祠。</p>
        )}
        {featureFilter === 'hall_clue' && (
          <p className="mt-2 text-xs leading-relaxed text-ink-muted">这些村档有宗祠、祖屋或祭祀材料，但未识别出明确祠名。请查看村档中的考证依据。</p>
        )}

        {normalizeText(query) && <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted" aria-live="polite">
          <span>直接命中 {direct.length} 条 · 近似 {fuzzy.length} 条</span>
          {!!fuzzy.length && (direct.length ? <button className="text-accent underline" onClick={()=>field('fuzzy')(showFuzzy?'':'1')}>{showFuzzy?'收起近似结果':'同时显示近似结果'}</button> : <span>未找到直接命中，以下为近似结果</span>)}
        </div>}
        <div id="directory-results" className="scroll-mt-32" />
        {/* 主体：双模地图 + 列表（桌面端图列对照左右严格等高对齐） */}
        <div
          className={`mt-5 grid gap-5 sm:mt-6 sm:gap-6 ${
            viewMode === 'split' ? 'lg:grid-cols-12 lg:items-stretch' : 'grid-cols-1'
          }`}
        >
          {viewMode !== 'list' && (
            <div className={viewMode === 'split' ? 'flex min-w-0 flex-col lg:col-span-7' : 'col-span-1 min-w-0'}>
              <div className="exhibit-card flex flex-1 flex-col overflow-hidden rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-3.5 py-2.5 sm:px-4 sm:py-3">
                  <div>
                    <h2 className="font-serif text-sm font-bold text-ink sm:text-base">
                      {mapEngine === 'amap'
                        ? '高德位置参考'
                        : currentMapScope === 'china'
                          ? '全国 34 省温姓群落全景标点图'
                          : currentMapScope === 'qingyuan'
                            ? '清远市 8 县市区下钻群落图'
                            : `${resolvedMapProvince}温姓群落分布图`}
                    </h2>
                    <p className="text-2xs text-ink-muted">
                      {mapEngine === 'amap'
                        ? '区县参考点仅表示大致区域，不能用于村口导航。'
                        : currentMapScope === 'china'
                          ? '点击任意省份切换至该省地图，点击标点直达村落档案；默认滑页优先'
                          : currentMapScope === 'qingyuan'
                            ? '点击区县筛选或点击点位直达档案；左上角可一键返回广东或全国全景'
                            : resolvedMapProvince === '广东省'
                              ? '点击「清远市」下钻 8 县市区详情；点击其他地市筛选，左上角可返回全国全景'
                              : '点击地市/区县筛选该地区档案，点击标点直达村落详情；左上角可返回全国全景'}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-surface p-0.5 text-2xs">
                    <button
                      type="button"
                      onClick={() => setMapEngine('offline')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        mapEngine === 'offline'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <MapIcon className="h-3 w-3" />
                      <span>{currentMapScope === 'china' ? '全国群落图' : '离线群落图'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapEngine('amap')}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        mapEngine === 'amap'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Satellite className="h-3 w-3" />
                      <span>高德地图</span>
                    </button>
                  </div>
                </div>

                <div className="p-1.5 sm:p-2">
                  {mapEngine === 'offline' ? (
                    <RegionClusterMap
                      mapScope={currentMapScope}
                      provinceName={resolvedMapProvince}
                      villages={filteredVillages}
                      branches={lineageData.branches}
                      selectedProvince={selectedProvince}
                      selectedCity={selectedCity}
                      selectedDistrict={selectedDistrict}
                      height={viewMode === 'map' ? (compactMap ? 420 : 600) : compactMap ? 380 : 580}
                      onSelectProvince={handleProvinceChange}
                      onSelectCity={handleCityChange}
                      onSelectDistrict={handleDistrictChange}
                      onBackToNational={() => handleProvinceChange('')}
                      onBackToProvince={() => handleCityChange('')}
                      onSelectVillage={(v) => navigate(`/villages/${v.id}`,{state:listState})}
                    />
                  ) : (
                    <AmapVillageMap
                      villages={filteredVillages}
                      branches={lineageData.branches}
                      height={viewMode === 'map' ? (compactMap ? 420 : 600) : compactMap ? 380 : 580}
                      onSelectVillage={(v) => navigate(`/villages/${v.id}`,{state:listState})}
                    />
                  )}
                </div>

                {/* 桌面端底部省/市/区县快捷计数条 */}
                <div className="hidden flex-wrap gap-1.5 border-t border-borderc bg-canvas/60 px-4 py-3 lg:flex">
                  {currentMapScope === 'china' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleProvinceChange('')}
                        className="rounded-full border border-accent bg-accent px-2.5 py-1 text-xs text-white"
                      >
                        全国 34 省 · {villages.length}
                      </button>
                      {[...regionIndex.provinces]
                        .sort((a, b) => (provinceCounts[b.name] || 0) - (provinceCounts[a.name] || 0))
                        .map((p) => {
                          const count = provinceCounts[p.name] || 0;
                          return (
                            <button
                              key={p.name}
                              type="button"
                              onClick={() => handleProvinceChange(p.name)}
                              className="rounded-full border border-borderc bg-surface px-2.5 py-1 text-xs text-ink transition hover:border-accent hover:text-accent"
                            >
                              {p.name
                                .replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '')}{' '}
                              · {count}
                            </button>
                          );
                        })}
                    </>
                  ) : isQingyuanDrilldown ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleCityChange('')}
                        className="inline-flex items-center gap-1 rounded-full border border-accent/50 bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent hover:text-white"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>返回{scope}</span>
                      </button>
                      {availableDistricts.map((d) => {
                        const count = districtCounts[d] || 0;
                        const active = selectedDistrict === d;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => handleDistrictChange(active ? '' : d)}
                            className={`rounded-full border px-2.5 py-1 text-xs transition ${
                              active
                                ? 'border-accent bg-accent text-white'
                                : count > 0
                                  ? 'border-borderc bg-surface text-ink hover:border-accent'
                                  : 'border-dashed border-borderc bg-canvas text-ink-muted hover:border-accent'
                            }`}
                          >
                            {d.replace('壮族瑶族自治县', '').replace('瑶族自治县', '')} · {count}
                          </button>
                        );
                      })}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleProvinceChange('')}
                        className="inline-flex items-center gap-1 rounded-full border border-accent/50 bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent hover:text-white"
                      >
                        <ArrowLeft className="h-3 w-3" />
                        <span>全国全景</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCityChange('')}
                        className={`rounded-full border px-2.5 py-1 text-xs transition ${
                          !selectedCity
                            ? 'border-accent bg-accent text-white'
                            : 'border-borderc bg-surface text-ink hover:border-accent'
                        }`}
                      >
                        {scope} · {provinceCounts[resolvedMapProvince] || filteredVillages.length}
                      </button>
                      {availableCities.map((c) => {
                        const count = cityCounts[c.name] || 0;
                        const active = selectedCity === c.name;
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => handleCityChange(active ? '' : c.name)}
                            className={`rounded-full border px-2.5 py-1 text-xs transition ${
                              active
                                ? 'border-accent bg-accent text-white'
                                : count > 0
                                  ? 'border-borderc bg-surface text-ink hover:border-accent'
                                  : 'border-dashed border-borderc bg-canvas text-ink-muted hover:border-accent'
                            }`}
                          >
                            {shortCityName(c.name)} · {count}
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {viewMode !== 'map' && (
            <div
              className={
                viewMode === 'split'
                  ? 'min-w-0 lg:relative lg:col-span-5'
                  : 'col-span-1 min-w-0'
              }
            >
              <div
                className={
                  viewMode === 'split'
                    ? 'exhibit-card flex flex-col overflow-hidden rounded-2xl lg:absolute lg:inset-0'
                    : ''
                }
              >
                <div
                  className={
                    viewMode === 'split'
                      ? 'flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-3.5 py-3 text-xs sm:px-4 sm:text-sm'
                      : 'mb-3 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm'
                  }
                >
                  <span className="font-medium text-ink">
                    共匹配 <strong className="text-accent">{filteredVillages.length}</strong> 处温姓村落/档案
                  </span>
                  {isLocalEditable && showGuangdong && (
                    <Link
                      to={`/editor${selectedCity ? `?city=${encodeURIComponent(selectedCity)}` : ''}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      <span>补充新村落</span>
                    </Link>
                  )}
                </div>

                <div className={viewMode === 'split' ? 'flex min-h-0 flex-1 flex-col p-3.5' : ''}>

              {activeFilterCount > 0 && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5 text-2xs">
                  {selectedProvince && (
                    <button
                      type="button"
                      onClick={() => handleProvinceChange('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{selectedProvince}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedCity && (
                    <button
                      type="button"
                      onClick={() => handleCityChange('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{selectedCity}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedDistrict && (
                    <button
                      type="button"
                      onClick={() => handleDistrictChange('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{selectedDistrict}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedTown && (
                    <button
                      type="button"
                      onClick={() => setSelectedTown('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{selectedTown}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedBranch && (
                    <button
                      type="button"
                      onClick={() => setSelectedBranch('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>支脉：{lineageData.branches.find((b) => b.id === selectedBranch)?.name || selectedBranch}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedDialect && (
                    <button
                      type="button"
                      onClick={() => setSelectedDialect('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{selectedDialect}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {selectedStatus && (
                    <button
                      type="button"
                      onClick={() => setSelectedStatus('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>
                        {selectedStatus === 'verified'
                          ? '有温姓居住记载'
                          : selectedStatus === 'partial'
                            ? '其他材料有据'
                            : '仅有线索或未评分'}
                      </span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {auditGroup && (
                    <button
                      type="button"
                      onClick={() => setAuditGroup('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>{auditGroup}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                  {query.trim() && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                    >
                      <span>关键词：{query.trim()}</span>
                      <X className="h-3 w-3 shrink-0" />
                    </button>
                  )}
                </div>
              )}

              {selectedDistrict === '宁都县' && (
                <aside className="mb-4 rounded-xl border border-borderc bg-surface p-4 text-sm leading-relaxed text-ink">
                  <h3 className="font-semibold">宁都温姓村居核查</h3>
                  <Link className="text-accent underline" to="/lineage#ningdu">查四房、谱局线索与卷册出处 →</Link>
                  <p className="mt-1 text-ink-muted">
                    <a className="text-accent underline" href="https://wen1.zupu.cn/yuanliu/343774.jhtml" target="_blank" rel="noreferrer">2009 年温氏概况</a>
                    提到 169 个村居，未附名单。下列登记线索来自 2024、2025 年农业公示，可能涉及异地耕作，不能据此确认常住、祖籍或宗支。
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['', ...new Set(ningdu.map(v=>v.auditGroup || '').filter(Boolean))].map(group => (
                      <button key={group} type="button" aria-pressed={auditGroup === group}
                        className="rounded-lg border border-borderc px-3 py-1 text-xs aria-pressed:bg-accent aria-pressed:text-white"
                        onClick={() => setAuditGroup(group)}>
                        {group.replace('宁都 · ', '') || '全部依据'} · {group ? ningdu.filter(v=>v.auditGroup===group).length : ningdu.length}
                      </button>
                    ))}
                  </div>
                </aside>
              )}
              {loadingVillages && allVillages.length === 0 ? (
                <CardSkeletonGrid
                  count={6}
                  columnsClass={
                    viewMode === 'split'
                      ? 'grid gap-4 md:grid-cols-2'
                      : 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                  }
                  label="正在拉取全国 34 省温姓村落档案分片，加载完成后将自动缓存提速…"
                />
              ) : villagesError && allVillages.length === 0 ? (
                <div className="exhibit-card rounded-2xl p-8 text-center">
                  <p className="font-serif text-base font-semibold text-ink">村落档案加载遇到网络波动</p>
                  <p className="mt-2 text-xs text-ink-muted">{villagesError}</p>
                  <button
                    type="button"
                    onClick={() => void refreshVillages()}
                    className="mt-4 rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
                  >
                    重新加载档案
                  </button>
                </div>
              ) : filteredVillages.length === 0 ? (
                <div className="exhibit-card rounded-2xl p-6 text-center sm:p-8">
                  <p className="font-serif text-base font-semibold text-ink sm:text-lg">
                    {selectedCity
                      ? `「${selectedCity}」暂未收录具体温姓村落档案`
                      : '暂无符合当前筛选条件的村落'}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                    试试清除关键词或放宽地区筛选。部分村落仅有历史地名记录。
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="rounded-lg border border-borderc bg-canvas px-4 py-2 text-xs font-medium text-ink hover:border-accent"
                    >
                      查看全国档案
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openContribution({
                          mode: 'new_village',
                          region: [selectedProvince, selectedCity, selectedDistrict]
                            .filter((s, i, a) => Boolean(s) && s !== a[i - 1])
                            .join(' '),
                          villageName: query.trim(),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                    >
                      <FilePlus2 className="h-3.5 w-3.5 shrink-0" />
                      <span>未找到家乡？申报未收录温姓村落</span>
                    </button>
                    {isLocalEditable && showGuangdong && (
                      <Link
                        to={`/editor${selectedCity ? `?city=${encodeURIComponent(selectedCity)}` : ''}`}
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-medium text-white"
                      >
                        前往本地表单补充 →
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  id="directory-cards" className={
                    viewMode === 'list'
                      ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                      : 'grid gap-3.5 sm:grid-cols-2 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pr-1'
                  }
                >
                  {filteredVillages.slice(0, visibleCount).map((v) => {
                    const city = getVillageCity(v);
                    const meta = villageMetaMap.get(v.id);
                    return (
                      <article key={v.id} className="exhibit-card group flex min-w-0 shrink-0 flex-col overflow-hidden rounded-xl hover:border-accent">
                      <Link state={listState}
                        to={`/villages/${v.id}`}
                        className="flex flex-1 flex-col"
                      >
                        {v.images[0] && (
                          <div className="relative h-36 w-full shrink-0 overflow-hidden bg-surface-muted">
                            <img
                              src={getCardThumbUrl(v.images[0].url)}
                              alt={v.images[0].regionalFallback ? `${city}区域风貌示意` : v.images[0].caption}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                            />
                            <div className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-2 py-0.5 text-2xs font-medium text-white backdrop-blur-sm">
                              {shortCityName(city)}
                            </div>
                          </div>
                        )}
                        <div className="flex flex-1 flex-col p-3.5 sm:p-4">
                          <div className="flex flex-wrap items-start justify-between gap-1.5">
                            <span className="inline-flex min-w-0 items-start gap-1 text-2xs font-medium leading-snug text-ink-muted">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-accent" />
                              <span>{[v.regionPath[0], shortCityName(city), v.district, v.district === v.town ? '' : v.town].filter(Boolean).join(' · ')}</span>
                            </span>
                            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                              <VerificationBadge status={v.verificationStatus} />
                            </div>
                          </div>

                          {matches.has(v.id) && <p className="mt-2 text-xs text-accent">{matches.get(v.id)==='近似'?'近似结果':matches.get(v.id)+'匹配'}</p>}
                          <h3 className="mt-2 font-serif text-base font-bold text-ink group-hover:text-accent sm:text-lg">
                            {v.name}
                          </h3>

                          {featureFilter === 'hall' && meta?.shrineName && (
                            <p className="mt-1 text-xs leading-relaxed text-accent">祠名 · {meta.shrineName}</p>
                          )}
                          {featureFilter === 'hall_name' && meta?.hallName && (
                            <p className="mt-1 text-xs leading-relaxed text-accent">堂号 · {meta.hallName}</p>
                          )}
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                            {v.summary}
                          </p>

                          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                            {v.dialectGroup && !/待考|待核|未知/.test(v.dialectGroup) && (
                              <span className="rounded bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent">
                                {v.dialectGroup}
                              </span>
                            )}
                            {(v._fc ?? v.findings?.length ?? 0) >= 2 && (
                              <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-2xs font-medium text-emerald-800">
                                {v._fc ?? v.findings?.length ?? 0} 项考证
                              </span>
                            )}
                            {v.tags
                              .slice(0, 2)
                              .map((tag) => (
                              <span
                                key={tag}
                                className="rounded border border-borderc bg-canvas px-2 py-0.5 text-2xs text-ink-muted"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </Link>
                      {/* 收藏 / 对比放进卡片底栏，与卡片成为一体 */}
                      <div className="flex items-stretch border-t border-borderc/70 text-xs">
                        <button
                          type="button"
                          aria-pressed={favoriteIdSet.has(v.id)}
                          aria-label={(favoriteIdSet.has(v.id) ? '取消收藏' : '收藏') + v.name}
                          onClick={() => toggleFavorite(v.id)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 py-2.5 font-medium transition hover:bg-surface-muted/60 ${
                            favoriteIdSet.has(v.id) ? 'text-amber-700' : 'text-ink-muted hover:text-accent'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${favoriteIdSet.has(v.id) ? 'fill-amber-500 text-amber-500' : ''}`} />
                          <span>{favoriteIdSet.has(v.id) ? '已收藏' : '收藏'}</span>
                        </button>
                        <span aria-hidden className="my-2 w-px bg-borderc/70" />
                        <button
                          type="button"
                          aria-pressed={compareIds.includes(v.id)}
                          disabled={selected.length >= 3 && !compareIds.includes(v.id)}
                          onClick={() => toggleCompare(v.id)}
                          className={`inline-flex flex-1 items-center justify-center gap-1.5 py-2.5 font-medium transition hover:bg-surface-muted/60 disabled:cursor-not-allowed disabled:opacity-45 ${
                            compareIds.includes(v.id) ? 'text-accent' : 'text-ink-muted hover:text-accent'
                          }`}
                        >
                          {compareIds.includes(v.id) ? <Check className="h-4 w-4" /> : <GitCompareArrows className="h-4 w-4" />}
                          <span>{compareIds.includes(v.id) ? '已加入对比' : selected.length >= 3 ? '对比已满 3 村' : '加入对比'}</span>
                        </button>
                      </div>
                      </article>
                    );
                  })}
                  {filteredVillages.length > visibleCount && (
                    <div className={viewMode === 'list' ? 'col-span-full pt-2 text-center' : 'col-span-full py-2 text-center'}>
                      <button
                        type="button"
                        onClick={() => update({limit:String(visibleCount+36)},true)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-accent bg-surface px-5 py-2 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
                      >
                        <span>加载更多（已显示 {visibleCount} / {filteredVillages.length} 处）</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
