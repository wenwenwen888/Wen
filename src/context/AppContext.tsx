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
import historyJson from '../../data/history/wen-history.json';
import lineagesJson from '../../data/lineages/qingyuan-lineages.json';
import regionsJson from '../../data/regions/regions-index.json';

// 静态打包所有 data/villages/**/*.json，既保证生产构建纯静态可用，也能作为本地初始化数据
const villageModules = import.meta.glob('../../data/villages/**/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, Village[]>;

const INITIAL_STATIC_VILLAGES: Village[] = Object.values(villageModules)
  .flatMap((arr) => (Array.isArray(arr) ? arr : []))
  .sort((a, b) => a.district.localeCompare(b.district, 'zh-CN') || a.name.localeCompare(b.name, 'zh-CN'));

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  fontScale: FontScaleMode;
  toggleFontScale: () => void;
  villages: Village[];
  loadingVillages: boolean;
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
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('wen-theme');
    return saved === 'chronicle' ? 'chronicle' : 'museum';
  });

  const [fontScale, setFontScale] = useState<FontScaleMode>(() => {
    const saved = localStorage.getItem('wen-font-scale');
    return saved === 'large' ? 'large' : 'normal';
  });

  const [villages, setVillages] = useState<Village[]>(INITIAL_STATIC_VILLAGES);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [isLocalEditable, setIsLocalEditable] = useState(false);

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [activeGlossaryTerm, setActiveGlossaryTerm] = useState<GlossaryItem | null>(null);

  const historyData = historyJson as WenHistoryData;
  const lineageData = lineagesJson as LineageDataset;
  const regionIndex = regionsJson as RegionIndex;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('wen-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    localStorage.setItem('wen-font-scale', fontScale);
  }, [fontScale]);

  const refreshVillages = useCallback(async () => {
    if (!import.meta.env.DEV) {
      setIsLocalEditable(false);
      return;
    }
    setLoadingVillages(true);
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
        }
      }
    } catch {
      setIsLocalEditable(false);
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
        // 静态模式降级为内存更新并提示可导出 JSON
        setVillages((prev) => {
          const exists = prev.some((v) => v.id === village.id);
          return exists ? prev.map((v) => (v.id === village.id ? village : v)) : [...prev, village];
        });
        return { ok: true, file: '仅当前浏览器会话生效（请导出 JSON 备份）' };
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
        setVillages((prev) => prev.filter((v) => v.id !== id));
        return { ok: true };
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

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      fontScale,
      toggleFontScale,
      villages,
      loadingVillages,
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
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      fontScale,
      toggleFontScale,
      villages,
      loadingVillages,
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
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp 必须在 AppProvider 内部使用');
  return ctx;
}
