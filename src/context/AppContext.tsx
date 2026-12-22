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
import { projectArchive } from '../kinship.js';
import { loadStaticVillages } from '../utils/loadVillages';
import historyJson from '../../data/history/wen-history.json';
import lineagesJson from '../../data/lineages/qingyuan-lineages.json';
import regionsJson from '../../data/regions/regions-index.json';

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

  const [rawVillages, setVillages] = useState<Village[]>([]);
  const [loadingVillages, setLoadingVillages] = useState(true);
  const [villagesError, setVillagesError] = useState<string | null>(null);
  const [isLocalEditable, setIsLocalEditable] = useState(false);

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [activeGlossaryTerm, setActiveGlossaryTerm] = useState<GlossaryItem | null>(null);
  const [contributionOpen, setContributionOpen] = useState(false);
  const [contributionPrefill, setContributionPrefill] = useState<ContributionPrefill | null>(null);

  const historyData = historyJson as WenHistoryData;
  const { villages, graph: lineageData } = useMemo(() => {
    if (rawVillages.length === 0) {
      return { villages: [] as Village[], graph: lineagesJson as LineageDataset };
    }
    return projectArchive(rawVillages, lineagesJson as LineageDataset);
  }, [rawVillages]);
  const regionIndex = regionsJson as RegionIndex;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('wen-theme-v2', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    localStorage.setItem('wen-font-scale', fontScale);
  }, [fontScale]);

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
            const sorted = [...data.villages].sort(
              (a: Village, b: Village) =>
                a.district.localeCompare(b.district, 'zh-CN') || a.name.localeCompare(b.name, 'zh-CN')
            );
            setVillages(sorted);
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
      const staticRows = await loadStaticVillages();
      setVillages(staticRows);
    } catch (err) {
      setVillagesError(err instanceof Error ? err.message : '村落档案加载失败，请稍后重试');
    } finally {
      setLoadingVillages(false);
    }
  }, []);

  useEffect(() => {
    void refreshVillages();
  }, [refreshVillages]);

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
