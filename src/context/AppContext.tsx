import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  FontScaleMode,
  GlossaryItem,
  LineageDataset,
  RegionIndex,
  ThemeMode,
  Village,
  WenHistoryData,
} from '../types/wen';
import type { ContributionPrefill } from '../components/ContributionModal';
import { auditNavigation } from '../navigation.js';
import { coverage, evidenceStatus } from '../coverage.js';
import { projectArchive } from '../kinship.js';
import {
  clearStaticDataCaches,
  getCachedVillageDetail,
  loadDataManifest,
  loadStaticLineage,
  loadStaticRegions,
  loadStaticVillages,
  loadVillageShardDetail,
  type StaticDataManifest,
} from '../utils/loadVillages';
import historyJson from '../../data/history/wen-history.json';

const EMPTY_LINEAGE: LineageDataset = {
  branches: [],
  graphNodes: [],
  graphEdges: [],
};

const EMPTY_REGIONS: RegionIndex = {
  currentStage: '全国 34 省级行政区全覆盖',
  levelLabels: {
    mainland: ['省/直辖市/自治区', '地级市/州', '区/县/县级市', '镇/街道/乡', '行政村/自然村'],
    hk: ['特别行政区', '区域', '区', '乡/社区', '村落'],
    mo: ['特别行政区', '半岛/离岛', '堂区', '片区', '村落/街区'],
    tw: ['台湾省/直辖市', '县/市', '乡/镇/区', '村/里', '聚落/宗祠'],
  },
  provinces: [],
};

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  fontScale: FontScaleMode;
  toggleFontScale: () => void;
  rawVillages: Village[];
  villages: Village[];
  loadingVillages: boolean;
  villagesError: string | null;
  isLocalEditable: boolean;
  historyData: WenHistoryData;
  lineageData: LineageDataset;
  regionIndex: RegionIndex;
  siteStats: StaticDataManifest['stats'] | null;
  ensureLineageLoaded: () => Promise<void>;
  ensureRegionsLoaded: () => Promise<void>;
  getVillageDetail: (id: string) => Village | undefined;
  ensureVillageDetail: (id: string) => Promise<Village | null>;
  refreshVillages: () => Promise<void>;
  saveVillageLocal: (village: Village) => Promise<{ ok: boolean; file?: string; error?: string }>;
  deleteVillageLocal: (id: string) => Promise<{ ok: boolean; error?: string }>;
  activeGlossaryTerm: GlossaryItem | null;
  openGlossary: (termOrItem?: string | GlossaryItem) => void;
  closeGlossary: () => void;
  glossaryOpen: boolean;
  contributionOpen: boolean;
  contributionPrefill: ContributionPrefill | null;
  openContribution: (prefill?: ContributionPrefill) => void;
  closeContribution: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('wen-theme-v2');
    return saved === 'museum' ? 'museum' : 'chronicle';
  });

  const [fontScale, setFontScale] = useState<FontScaleMode>(() => {
    const saved = localStorage.getItem('wen-font-scale');
    return saved === 'large' ? 'large' : 'normal';
  });

  const [rawVillages, setRawVillages] = useState<Village[]>([]);
  const [loadingVillages, setLoadingVillages] = useState(true);
  const [villagesError, setVillagesError] = useState<string | null>(null);
  const [isLocalEditable, setIsLocalEditable] = useState(false);

  const [siteStats, setSiteStats] = useState<StaticDataManifest['stats'] | null>(null);
  const [lineageData, setLineageData] = useState<LineageDataset>(EMPTY_LINEAGE);
  const [regionIndex, setRegionIndex] = useState<RegionIndex>(EMPTY_REGIONS);
  const [detailTick, setDetailTick] = useState(0);

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [activeGlossaryTerm, setActiveGlossaryTerm] = useState<GlossaryItem | null>(null);
  const [contributionOpen, setContributionOpen] = useState(false);
  const [contributionPrefill, setContributionPrefill] = useState<ContributionPrefill | null>(null);

  const historyData = historyJson as WenHistoryData;

  // Keep the local editor's original decisions separate from directory labels.
  const villages = useMemo(()=> {
    if (!isLocalEditable) return rawVillages;
    const display = rawVillages.map(v=>({...v, coordinates:{...v.coordinates}, verificationStatus:evidenceStatus(coverage(v))}));
    auditNavigation(display);
    return display;
  },[rawVillages,isLocalEditable]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('wen-theme-v2', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    localStorage.setItem('wen-font-scale', fontScale);
  }, [fontScale]);

  const ensureLineageLoaded = useCallback(async () => {
    if (lineageData.branches.length > 0) return;
    try {
      const data = await loadStaticLineage();
      setLineageData(data);
    } catch {
      // ignore transient error; caller can retry
    }
  }, [lineageData.branches.length]);

  const ensureRegionsLoaded = useCallback(async () => {
    if (regionIndex.provinces.length > 0) return;
    try {
      const data = await loadStaticRegions();
      setRegionIndex(data);
    } catch {
      // ignore transient error; caller can retry
    }
  }, [regionIndex.provinces.length]);

  const refreshVillages = useCallback(async () => {
    setLoadingVillages(true);
    setVillagesError(null);
    const canLocalEdit =
      import.meta.env.DEV && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);

    if (canLocalEdit) {
      try {
        const resp = await fetch('/api/local-data/villages');
        if (resp.ok) {
          const data = await resp.json();
          if (data.ok && Array.isArray(data.villages)) {
            const [baseLineageMod, baseRegionsMod] = await Promise.all([
              import('../../data/lineages/qingyuan-lineages.json'),
              import('../../data/regions/regions-index.json'),
            ]);
            const { villages: projected, graph } = projectArchive(
              data.villages,
              baseLineageMod.default as LineageDataset
            );
            const sorted = [...projected]
              .map((v) => ({ ...v, _detailLoaded: true }))
              .sort(
                (a: Village, b: Village) =>
                  a.district.localeCompare(b.district, 'zh-CN') ||
                  a.name.localeCompare(b.name, 'zh-CN')
              );
            setRawVillages(sorted);
            setLineageData(graph as LineageDataset);
            setRegionIndex(baseRegionsMod.default as RegionIndex);
            setIsLocalEditable(true);
            setLoadingVillages(false);
            return;
          }
        }
      } catch {
        setIsLocalEditable(false);
      }
    } else {
      setIsLocalEditable(false);
    }

    try {
      const manifest = await loadDataManifest();
      setSiteStats(manifest.stats);
      const staticRows = await loadStaticVillages();
      setRawVillages(staticRows);
    } catch (err) {
      clearStaticDataCaches();
      setVillagesError(err instanceof Error ? err.message : '村落档案加载失败，请稍后重试');
    } finally {
      setLoadingVillages(false);
    }
  }, []);

  useEffect(() => {
    void refreshVillages();
  }, [refreshVillages]);

  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);

  const getVillageDetail = useCallback(
    (id: string): Village | undefined => {
      void detailTick;
      if (isLocalEditable) return villageById.get(id);
      return getCachedVillageDetail(id) || villageById.get(id);
    },
    [detailTick, isLocalEditable, villageById]
  );

  const ensureVillageDetail = useCallback(
    async (id: string): Promise<Village | null> => {
      if (isLocalEditable) return villageById.get(id) || null;
      const existing = getCachedVillageDetail(id);
      if (existing) return existing;
      const idxEntry = villageById.get(id);
      const loaded = await loadVillageShardDetail(id, idxEntry?._shard);
      if (loaded) {
        setDetailTick((t) => t + 1);
      }
      return loaded;
    },
    [isLocalEditable, villageById]
  );

  const saveVillageLocal = useCallback(
    async (village: Village) => {
      if (!isLocalEditable) {
        return { ok: false, error: '当前为只读预览' };
      }
      try {
        const resp = await fetch('/api/local-data/village', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(village),
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          return { ok: false, error: data.error || '保存失败' };
        }
        await refreshVillages();
        return { ok: true, file: data.file as string };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : '网络请求失败' };
      }
    },
    [isLocalEditable, refreshVillages]
  );

  const deleteVillageLocal = useCallback(
    async (id: string) => {
      if (!isLocalEditable) {
        return { ok: false, error: '当前为只读预览' };
      }
      try {
        const resp = await fetch(`/api/local-data/village/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await resp.json();
        if (!resp.ok || !data.ok) {
          return { ok: false, error: data.error || '删除失败' };
        }
        await refreshVillages();
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : '删除请求失败' };
      }
    },
    [isLocalEditable, refreshVillages]
  );

  const setTheme = useCallback((mode: ThemeMode) => setThemeState(mode), []);
  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'museum' ? 'chronicle' : 'museum'));
  }, []);
  const toggleFontScale = useCallback(() => {
    setFontScale((prev) => (prev === 'normal' ? 'large' : 'normal'));
  }, []);

  const openGlossary = useCallback(
    (termOrItem?: string | GlossaryItem) => {
      if (!termOrItem) {
        setActiveGlossaryTerm(null);
        setGlossaryOpen(true);
        return;
      }
      if (typeof termOrItem === 'string') {
        const found = historyData.glossary.find(
          (g) => g.term.includes(termOrItem) || termOrItem.includes(g.term)
        );
        setActiveGlossaryTerm(found || null);
      } else {
        setActiveGlossaryTerm(termOrItem);
      }
      setGlossaryOpen(true);
    },
    [historyData.glossary]
  );

  const closeGlossary = useCallback(() => {
    setGlossaryOpen(false);
  }, []);

  const openContribution = useCallback((prefill?: ContributionPrefill) => {
    setContributionPrefill(prefill ?? null);
    setContributionOpen(true);
  }, []);

  const closeContribution = useCallback(() => {
    setContributionOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      fontScale,
      toggleFontScale,
      villages,
      rawVillages,
      loadingVillages,
      villagesError,
      isLocalEditable,
      historyData,
      lineageData,
      regionIndex,
      siteStats,
      ensureLineageLoaded,
      ensureRegionsLoaded,
      getVillageDetail,
      ensureVillageDetail,
      refreshVillages,
      saveVillageLocal,
      deleteVillageLocal,
      activeGlossaryTerm,
      openGlossary,
      closeGlossary,
      glossaryOpen,
      contributionOpen,
      contributionPrefill,
      openContribution,
      closeContribution,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      fontScale,
      toggleFontScale,
      villages,
      rawVillages,
      loadingVillages,
      villagesError,
      isLocalEditable,
      historyData,
      lineageData,
      regionIndex,
      siteStats,
      ensureLineageLoaded,
      ensureRegionsLoaded,
      getVillageDetail,
      ensureVillageDetail,
      refreshVillages,
      saveVillageLocal,
      deleteVillageLocal,
      activeGlossaryTerm,
      openGlossary,
      closeGlossary,
      glossaryOpen,
      contributionOpen,
      contributionPrefill,
      openContribution,
      closeContribution,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内部使用');
  return ctx;
}
