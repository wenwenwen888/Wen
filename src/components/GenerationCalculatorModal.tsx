import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  GitBranch,
  Loader2,
  MapPin,
  Search,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { normalizeText } from '../search.js';
import type { LineageBranch, Village } from '../types/wen';
import {
  compareKinshipGap,
  computeNineGenerations,
  flattenPoemChars,
  isMeaningfulText,
  renderGenerationCardPoster,
  type GenerationCardStyle,
} from '../utils/generationCardPoster';

export interface GenerationCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  initialVillage?: Village | null;
  initialBranch?: LineageBranch | null;
  initialChar?: string;
}

type SourceMode = 'village' | 'branch';
type ActiveTab = 'calculator' | 'poster';
type PickTarget = 'self' | 'peer';

function getVillageRegionLabel(v: Village): string {
  const parts = [
    v.regionPath?.[0],
    v.city || v.regionPath?.[1],
    v.district || v.regionPath?.[2],
    v.town || v.regionPath?.[3],
  ].filter((part, idx, arr): part is string => Boolean(part) && part !== arr[idx - 1]);
  return parts.join(' · ');
}

function extractTargetChar(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const hanMatch = trimmed.match(/[\u3400-\u9FFF\uF900-\uFAFF□]/u);
  if (hanMatch) return hanMatch[0];
  // 忽略中文拼音输入法未上屏的纯英文字母
  if (/^[a-zA-Z'\s]+$/.test(trimmed)) return '';
  return Array.from(trimmed)[0] || '';
}

function findCharIndices(poemChars: string[], rawChar: string): number[] {
  const extracted = extractTargetChar(rawChar);
  const target = normalizeText(extracted).slice(0, 1);
  if (!target) return [];
  const hits: number[] = [];
  poemChars.forEach((ch, idx) => {
    if (normalizeText(ch) === target) {
      hits.push(idx);
    }
  });
  return hits;
}

export const GenerationCalculatorModal: React.FC<GenerationCalculatorModalProps> = ({
  open,
  onClose,
  initialVillage,
  initialBranch,
  initialChar,
}) => {
  const { villages, lineageData, ensureLineageLoaded, theme } = useApp();

  // 全站含字辈村落（403 村）与含字辈支脉（82 支）
  const poemVillages = useMemo(
    () =>
      villages.filter((v) => flattenPoemChars(v.lineage?.generationPoem).length > 0),
    [villages]
  );

  const poemBranches = useMemo(
    () =>
      lineageData.branches.filter((b) => flattenPoemChars(b.generationPoem).length > 0),
    [lineageData.branches]
  );

  const [sourceMode, setSourceMode] = useState<SourceMode>('village');
  const [selectedVillageId, setSelectedVillageId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');

  // 数据源切换抽屉
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherTab, setSwitcherTab] = useState<SourceMode>('village');
  const [sourceQuery, setSourceQuery] = useState('');
  const [switcherLimit, setSwitcherLimit] = useState(36);

  // 主交互状态
  const [activeTab, setActiveTab] = useState<ActiveTab>('calculator');
  const [pickTarget, setPickTarget] = useState<PickTarget>('self');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [charInput, setCharInput] = useState<string>('');
  const [peerIndex, setPeerIndex] = useState<number | null>(null);
  const [peerInput, setPeerInput] = useState<string>('');

  // 字辈卡海报状态
  const [userName, setUserName] = useState<string>('');
  const [debouncedUserName, setDebouncedUserName] = useState<string>('');
  const [posterStyle, setPosterStyle] = useState<GenerationCardStyle>(() =>
    theme === 'museum' ? 'museum' : 'cinnabar'
  );
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [generating, setGenerating] = useState<boolean>(false);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [nativeSharing, setNativeSharing] = useState<boolean>(false);

  // 防抖称呼输入，避免海报频繁重绘
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedUserName(userName.trim());
    }, 180);
    return () => window.clearTimeout(timer);
  }, [userName]);

  // 锁定 body 滚动并监听 ESC 关闭
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  // 打开时确保支脉数据已加载
  useEffect(() => {
    if (open) {
      void ensureLineageLoaded();
    }
  }, [open, ensureLineageLoaded]);

  // 打开时根据 initialVillage / initialBranch / initialChar 初始化选中状态
  useEffect(() => {
    if (!open) return;
    setActiveTab('calculator');
    setPickTarget('self');
    setSwitcherOpen(false);
    setSourceQuery('');
    setPeerIndex(null);
    setPeerInput('');
    setCopied(false);
    setPosterStyle(theme === 'museum' ? 'museum' : 'cinnabar');

    let nextChars: string[] = [];
    if (initialVillage && flattenPoemChars(initialVillage.lineage?.generationPoem).length > 0) {
      setSourceMode('village');
      setSelectedVillageId(initialVillage.id);
      nextChars = flattenPoemChars(initialVillage.lineage?.generationPoem);
    } else if (initialBranch && flattenPoemChars(initialBranch.generationPoem).length > 0) {
      setSourceMode('branch');
      setSelectedBranchId(initialBranch.id);
      nextChars = flattenPoemChars(initialBranch.generationPoem);
    } else if (
      initialVillage?.lineage?.branchId &&
      poemBranches.some((b) => b.id === initialVillage.lineage.branchId)
    ) {
      const matched = poemBranches.find((b) => b.id === initialVillage.lineage.branchId)!;
      setSourceMode('branch');
      setSelectedBranchId(matched.id);
      nextChars = flattenPoemChars(matched.generationPoem);
    } else if (poemVillages.length > 0) {
      const preferred =
        poemVillages.find((v) => v.id === 'gd-qy-qc-lt-jtl' || v.name.includes('井头寮')) ||
        poemVillages[0];
      setSourceMode('village');
      setSelectedVillageId(preferred.id);
      nextChars = flattenPoemChars(preferred.lineage?.generationPoem);
    } else if (poemBranches.length > 0) {
      setSourceMode('branch');
      setSelectedBranchId(poemBranches[0].id);
      nextChars = flattenPoemChars(poemBranches[0].generationPoem);
    }

    if (initialChar && nextChars.length > 0) {
      const hits = findCharIndices(nextChars, initialChar);
      setCharInput(Array.from(initialChar.trim())[0] || '');
      if (hits.length > 0) {
        setSelectedIndex(hits[0]);
      } else {
        setSelectedIndex(Math.min(4, Math.max(0, nextChars.length - 1)));
      }
    } else {
      setCharInput('');
      setSelectedIndex(nextChars.length >= 6 ? 3 : 0);
    }
  }, [open, initialVillage, initialBranch, initialChar, theme]);

  // 当异步数据首次就绪且尚未选中有效项时补齐默认项（不覆盖由 initialVillage / initialBranch 触发的初始化）
  useEffect(() => {
    if (!open || initialVillage || initialBranch) return;
    if (sourceMode === 'village' && !selectedVillageId && poemVillages.length > 0) {
      const preferred =
        poemVillages.find((v) => v.id === 'gd-qy-qc-lt-jtl' || v.name.includes('井头寮')) ||
        poemVillages[0];
      setSelectedVillageId(preferred.id);
      const chars = flattenPoemChars(preferred.lineage?.generationPoem);
      setSelectedIndex(chars.length >= 6 ? 3 : 0);
    } else if (sourceMode === 'branch' && !selectedBranchId && poemBranches.length > 0) {
      setSelectedBranchId(poemBranches[0].id);
      const chars = flattenPoemChars(poemBranches[0].generationPoem);
      setSelectedIndex(chars.length >= 6 ? 3 : 0);
    }
  }, [open, sourceMode, selectedVillageId, selectedBranchId, poemVillages, poemBranches]);

  // 解析当前生效的村落或支脉
  const activeVillage = useMemo(() => {
    if (sourceMode !== 'village') return null;
    if (initialVillage && initialVillage.id === selectedVillageId) return initialVillage;
    return poemVillages.find((v) => v.id === selectedVillageId) || poemVillages[0] || null;
  }, [sourceMode, initialVillage, selectedVillageId, poemVillages]);

  const activeBranch = useMemo(() => {
    if (sourceMode !== 'branch') return null;
    if (initialBranch && initialBranch.id === selectedBranchId) return initialBranch;
    return poemBranches.find((b) => b.id === selectedBranchId) || poemBranches[0] || null;
  }, [sourceMode, initialBranch, selectedBranchId, poemBranches]);

  const activeSource = useMemo(() => {
    if (sourceMode === 'village' && activeVillage) {
      const chars = flattenPoemChars(activeVillage.lineage?.generationPoem);
      return {
        type: 'village' as const,
        id: activeVillage.id,
        title: activeVillage.name,
        regionLabel: getVillageRegionLabel(activeVillage),
        hallName: isMeaningfulText(activeVillage.ancestralHall?.hallName)
          ? activeVillage.ancestralHall.hallName.trim()
          : '太原堂',
        founder: isMeaningfulText(activeVillage.lineage?.founder)
          ? activeVillage.lineage.founder.trim()
          : isMeaningfulText(activeVillage.lineage?.branchName)
            ? activeVillage.lineage.branchName.trim()
            : '',
        poemChars: chars,
        poemStartGeneration: activeVillage.lineage?.poemStartGeneration ?? null,
        poemNote: activeVillage.lineage?.generationPoemNote || '',
      };
    }
    if (activeBranch) {
      const chars = flattenPoemChars(activeBranch.generationPoem);
      return {
        type: 'branch' as const,
        id: activeBranch.id,
        title: activeBranch.name,
        regionLabel: activeBranch.representativeAreas?.slice(0, 3).join(' · ') || '',
        hallName: isMeaningfulText(activeBranch.hallName)
          ? activeBranch.hallName.trim()
          : '太原堂',
        founder: isMeaningfulText(activeBranch.baseAncestor)
          ? activeBranch.baseAncestor.trim()
          : '',
        poemChars: chars,
        poemStartGeneration: null as number | null,
        poemNote: activeBranch.poemSourceNote || '',
      };
    }
    return null;
  }, [sourceMode, activeVillage, activeBranch]);

  const poemChars = activeSource?.poemChars ?? [];
  const safeSelectedIndex =
    poemChars.length > 0 ? Math.max(0, Math.min(selectedIndex, poemChars.length - 1)) : 0;
  const myChar = poemChars[safeSelectedIndex] || '';

  const hasExactStart =
    typeof activeSource?.poemStartGeneration === 'number' &&
    Number.isFinite(activeSource.poemStartGeneration) &&
    activeSource.poemStartGeneration > 0;

  // 输入字匹配列表（兼容繁简、拼音输入法上屏与同字多处出现）
  const activeSelfQueryChar = useMemo(() => extractTargetChar(charInput), [charInput]);
  const activePeerQueryChar = useMemo(() => extractTargetChar(peerInput), [peerInput]);

  const selfInputMatches = useMemo(
    () => findCharIndices(poemChars, charInput),
    [poemChars, charInput]
  );

  const peerInputMatches = useMemo(
    () => findCharIndices(poemChars, peerInput),
    [poemChars, peerInput]
  );

  // 九族上下五代图谱数据
  const nineGenerations = useMemo(
    () =>
      computeNineGenerations(
        poemChars,
        safeSelectedIndex,
        activeSource?.poemStartGeneration ?? null
      ),
    [poemChars, safeSelectedIndex, activeSource?.poemStartGeneration]
  );

  // 宗亲辈分差速算结果
  const kinshipResult = useMemo(() => {
    if (peerIndex === null || peerIndex < 0 || peerIndex >= poemChars.length) return null;
    return compareKinshipGap(
      safeSelectedIndex,
      peerIndex,
      poemChars[safeSelectedIndex],
      poemChars[peerIndex]
    );
  }, [safeSelectedIndex, peerIndex, poemChars]);

  // 数据源搜索过滤（繁简兼容 normalizeText）
  const filteredVillages = useMemo(() => {
    const q = normalizeText(sourceQuery);
    if (!q) return poemVillages;
    return poemVillages.filter((v) => {
      const hay = normalizeText(
        [
          v.name,
          ...(v.aliases || []),
          ...(v.regionPath || []),
          v.city,
          v.district,
          v.town,
          v.ancestralHall?.hallName,
          v.lineage?.founder,
          v.lineage?.branchName,
          flattenPoemChars(v.lineage?.generationPoem).join(''),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(q);
    });
  }, [poemVillages, sourceQuery]);

  const filteredBranches = useMemo(() => {
    const q = normalizeText(sourceQuery);
    if (!q) return poemBranches;
    return poemBranches.filter((b) => {
      const hay = normalizeText(
        [
          b.name,
          b.hallName,
          b.baseAncestor,
          b.originRoute,
          ...(b.representativeAreas || []),
          flattenPoemChars(b.generationPoem).join(''),
        ]
          .filter(Boolean)
          .join(' ')
      );
      return hay.includes(q);
    });
  }, [poemBranches, sourceQuery]);

  // 寻根二维码链接
  const targetUrl = useMemo(() => {
    if (typeof window === 'undefined' || !activeSource) return '';
    if (activeSource.type === 'village') {
      return `${window.location.origin}/villages/${encodeURIComponent(activeSource.id)}`;
    }
    const poemStr = activeSource.poemChars.join('');
    return `${window.location.origin}/lineage?poem=${encodeURIComponent(poemStr)}&from=${encodeURIComponent(activeSource.title)}#lineage-poem`;
  }, [activeSource]);

  // 切换到海报页签时在本地 Canvas 渲染 1080×1560 字辈卡 PNG
  useEffect(() => {
    if (!open || activeTab !== 'poster' || !activeSource || poemChars.length === 0 || !targetUrl) {
      return;
    }
    let cancelled = false;
    setGenerating(true);
    setPosterError(null);

    renderGenerationCardPoster({
      style: posterStyle,
      url: targetUrl,
      sourceType: activeSource.type,
      sourceTitle: activeSource.title,
      regionLabel: activeSource.regionLabel,
      hallName: activeSource.hallName,
      founder: activeSource.founder,
      poemChars: activeSource.poemChars,
      selectedIndex: safeSelectedIndex,
      poemStartGeneration: activeSource.poemStartGeneration,
      poemNote: activeSource.poemNote,
      userName: debouncedUserName,
    })
      .then((dataUrl) => {
        if (!cancelled) setPosterUrl(dataUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setPosterError(err instanceof Error ? err.message : '字辈卡生成失败，请稍后重试');
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    activeTab,
    activeSource,
    poemChars.length,
    targetUrl,
    posterStyle,
    safeSelectedIndex,
    debouncedUserName,
  ]);

  if (!open) return null;

  const handleSelectVillage = (v: Village) => {
    setSourceMode('village');
    setSelectedVillageId(v.id);
    const chars = flattenPoemChars(v.lineage?.generationPoem);
    const qHits = charInput ? findCharIndices(chars, charInput) : [];
    setSelectedIndex(qHits.length > 0 ? qHits[0] : chars.length >= 6 ? 3 : 0);
    setPeerIndex(null);
    setPeerInput('');
    setSwitcherOpen(false);
  };

  const handleSelectBranch = (b: LineageBranch) => {
    setSourceMode('branch');
    setSelectedBranchId(b.id);
    const chars = flattenPoemChars(b.generationPoem);
    const qHits = charInput ? findCharIndices(chars, charInput) : [];
    setSelectedIndex(qHits.length > 0 ? qHits[0] : chars.length >= 6 ? 3 : 0);
    setPeerIndex(null);
    setPeerInput('');
    setSwitcherOpen(false);
  };

  const handleSelfCharChange = (val: string) => {
    setCharInput(val);
    const extracted = extractTargetChar(val);
    if (!extracted) return;
    const hits = findCharIndices(poemChars, extracted);
    if (hits.length > 0) {
      setSelectedIndex(hits[0]);
    }
  };

  const handlePeerCharChange = (val: string) => {
    setPeerInput(val);
    if (!val.trim()) {
      setPeerIndex(null);
      return;
    }
    const extracted = extractTargetChar(val);
    if (!extracted) return;
    const hits = findCharIndices(poemChars, extracted);
    if (hits.length > 0) {
      setPeerIndex(hits[0]);
    }
  };

  const handleCellClick = (idx: number) => {
    if (pickTarget === 'peer') {
      setPeerIndex(idx);
      setPeerInput(poemChars[idx] || '');
    } else {
      setSelectedIndex(idx);
      setCharInput(poemChars[idx] || '');
    }
  };

  const handleSearchCharAcrossAll = (ch: string) => {
    setSourceQuery(ch);
    setSwitcherTab('village');
    setSwitcherLimit(36);
    setSwitcherOpen(true);
  };

  const handleDownloadPoster = () => {
    if (!posterUrl || !activeSource) return;
    const link = document.createElement('a');
    link.download = `${activeSource.hallName}-温氏字辈卡-${activeSource.title}-${myChar}字辈.png`;
    link.href = posterUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLink = async () => {
    if (!targetUrl) return;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = targetUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare || !posterUrl || !activeSource) return;
    setNativeSharing(true);
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `${activeSource.hallName}-温氏字辈卡-${myChar}字辈.png`,
        { type: 'image/png' }
      );
      const shareData: ShareData = {
        title: `${activeSource.hallName} · 温氏字辈卡（${myChar}字辈）`,
        text: `${activeSource.title}派行「${myChar}」字辈传承卡 · 中华温氏村落志`,
        url: targetUrl,
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ ...shareData, files: [file] });
      } else {
        await navigator.share(shareData);
      }
    } catch {
      // 用户取消系统分享面板
    } finally {
      setNativeSharing(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="温氏字辈辈分计算器与专属字辈卡"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc px-3.5 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="seal-mark h-8 w-8 shrink-0 rounded-lg bg-accent text-sm font-bold text-white">
              辈
            </span>
            <div className="min-w-0">
              <h3 className="truncate font-serif text-sm font-bold text-ink sm:text-base">
                温氏字辈辈分计算器 · 专属字辈卡
              </h3>
              <p className="truncate text-[11px] text-ink-muted">
                点选字辈算九族上下五代、宗亲辈分差，一键生成太原堂字辈卡
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭字辈计算器弹窗"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 功能切换栏：辈分推算 / 专属字辈卡 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc bg-canvas/70 px-3.5 py-2 sm:px-5">
          <div className="inline-flex rounded-xl border border-borderc bg-surface p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('calculator')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition sm:px-3 ${
                activeTab === 'calculator'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>辈分推算与速算</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('poster')}
              disabled={!activeSource || poemChars.length === 0}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition disabled:opacity-45 sm:px-3 ${
                activeTab === 'poster'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>生成温氏字辈卡</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSwitcherTab(sourceMode);
              setSwitcherLimit(36);
              setSwitcherOpen((v) => !v);
            }}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-accent" />
            <span className="hidden sm:inline">切换村落/支脉</span>
            <span className="sm:hidden">切换派行</span>
            {switcherOpen ? (
              <ChevronUp className="h-3.5 w-3.5 text-ink-muted" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
            )}
          </button>
        </div>

        {/* 主体滚动区 */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 sm:px-5 sm:py-4">
          {/* 当前选中数据源概览条 */}
          {activeSource ? (
            <div className="rounded-xl border border-borderc bg-canvas/75 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-md bg-accent px-2 py-0.5 font-serif text-[11px] font-bold text-white">
                    {activeSource.hallName}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md border border-borderc bg-surface px-2 py-0.5 text-[11px] text-ink-muted">
                    {activeSource.type === 'village' ? (
                      <>
                        <MapPin className="h-3 w-3 text-accent" />
                        <span>村落派行</span>
                      </>
                    ) : (
                      <>
                        <GitBranch className="h-3 w-3 text-accent" />
                        <span>支脉派行</span>
                      </>
                    )}
                  </span>
                  <h4 className="min-w-0 break-words font-serif text-sm font-bold text-ink sm:text-base">
                    {activeSource.title}
                  </h4>
                </div>
                <span className="shrink-0 text-[11px] font-medium text-ink-muted">
                  共 {poemChars.length} 字
                </span>
              </div>

              {(activeSource.regionLabel || activeSource.founder) && (
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-muted">
                  {activeSource.regionLabel && (
                    <span className="break-words">地域：{activeSource.regionLabel}</span>
                  )}
                  {activeSource.founder && (
                    <span className="break-words">始祖：{activeSource.founder}</span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-borderc bg-canvas/60 p-6 text-center text-xs text-ink-muted">
              正在加载全国温氏字辈数据…
            </div>
          )}

          {/* 展开的数据源切换器（403 村 + 82 支脉，繁简模糊筛选） */}
          {switcherOpen && (
            <div className="mt-3 rounded-xl border border-accent/35 bg-surface p-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherTab('village');
                      setSwitcherLimit(36);
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      switcherTab === 'village'
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    全部村落（{poemVillages.length} 村）
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherTab('branch');
                      setSwitcherLimit(36);
                    }}
                    className={`rounded-md px-2.5 py-1 font-medium transition ${
                      switcherTab === 'branch'
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    主要支脉（{poemBranches.length} 支）
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen(false)}
                  className="text-xs text-ink-muted hover:text-ink"
                >
                  收起
                </button>
              </div>

              <div className="relative mt-2.5">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                <input
                  type="text"
                  value={sourceQuery}
                  onChange={(e) => {
                    setSourceQuery(e.target.value);
                    setSwitcherLimit(36);
                  }}
                  placeholder="搜村名、地名、堂号、始祖或字辈汉字（支持繁简模糊筛选）"
                  className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-8 pr-8 text-xs text-ink placeholder:text-ink-muted/75 focus:border-accent focus:outline-none"
                />
                {sourceQuery && (
                  <button
                    type="button"
                    onClick={() => setSourceQuery('')}
                    aria-label="清空筛选"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-0.5">
                {switcherTab === 'village' ? (
                  filteredVillages.length === 0 ? (
                    <p className="py-5 text-center text-xs text-ink-muted">
                      未找到匹配的含字辈村落，可尝试切换「主要支脉」或更换关键字。
                    </p>
                  ) : (
                    <>
                      {filteredVillages.slice(0, switcherLimit).map((v) => {
                        const chars = flattenPoemChars(v.lineage?.generationPoem);
                        const isSelected =
                          sourceMode === 'village' && activeSource?.id === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => handleSelectVillage(v)}
                            className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                              isSelected
                                ? 'border-accent bg-accent-soft/75'
                                : 'border-borderc bg-canvas/50 hover:border-accent/60'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate font-serif text-xs font-bold text-ink sm:text-sm">
                                  {v.name}
                                </span>
                                {isMeaningfulText(v.ancestralHall?.hallName) && (
                                  <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink-muted">
                                    {v.ancestralHall.hallName}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                                {getVillageRegionLabel(v)}
                              </p>
                              <p className="mt-1 truncate font-serif text-xs tracking-wider text-accent">
                                {chars.slice(0, 14).join(' ')}
                                {chars.length > 14 ? ' …' : ''}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] text-ink-muted">
                              {chars.length}字
                            </span>
                          </button>
                        );
                      })}
                      {filteredVillages.length > switcherLimit && (
                        <button
                          type="button"
                          onClick={() => setSwitcherLimit((n) => n + 40)}
                          className="w-full rounded-lg border border-dashed border-borderc py-1.5 text-center text-xs text-accent hover:border-accent"
                        >
                          加载更多（已显示 {switcherLimit} / {filteredVillages.length} 村）
                        </button>
                      )}
                    </>
                  )
                ) : filteredBranches.length === 0 ? (
                  <p className="py-5 text-center text-xs text-ink-muted">
                    未找到匹配的支脉，请更换关键字。
                  </p>
                ) : (
                  <>
                    {filteredBranches.slice(0, switcherLimit).map((b) => {
                      const chars = flattenPoemChars(b.generationPoem);
                      const isSelected =
                        sourceMode === 'branch' && activeSource?.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSelectBranch(b)}
                          className={`flex w-full items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition ${
                            isSelected
                              ? 'border-accent bg-accent-soft/75'
                              : 'border-borderc bg-canvas/50 hover:border-accent/60'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-serif text-xs font-bold text-ink sm:text-sm">
                                {b.name}
                              </span>
                              {isMeaningfulText(b.hallName) && (
                                <span className="shrink-0 rounded bg-surface px-1.5 py-0.5 text-[10px] text-ink-muted">
                                  {b.hallName}
                                </span>
                              )}
                            </div>
                            {b.representativeAreas?.length > 0 && (
                              <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                                分布：{b.representativeAreas.slice(0, 3).join(' · ')}
                              </p>
                            )}
                            <p className="mt-1 truncate font-serif text-xs tracking-wider text-accent">
                              {chars.slice(0, 14).join(' ')}
                              {chars.length > 14 ? ' …' : ''}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] text-ink-muted">
                            {chars.length}字
                          </span>
                        </button>
                      );
                    })}
                    {filteredBranches.length > switcherLimit && (
                      <button
                        type="button"
                        onClick={() => setSwitcherLimit((n) => n + 40)}
                        className="w-full rounded-lg border border-dashed border-borderc py-1.5 text-center text-xs text-accent hover:border-accent"
                      >
                        加载更多（已显示 {switcherLimit} / {filteredBranches.length} 支）
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* ===================== TAB 1: 辈分推算与宗亲速算 ===================== */}
          {activeTab === 'calculator' && activeSource && poemChars.length > 0 && (
            <div className="mt-3.5 space-y-4">
              {/* 1. 输入 / 点选我的字辈 */}
              <section className="rounded-xl border border-borderc bg-surface p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-4 w-1 rounded-full bg-accent" />
                    <h4 className="font-serif text-sm font-bold text-ink">
                      一、点选或输入「我的字辈」
                    </h4>
                  </div>

                  {/* 点选字格模式切换（本人 vs 宗亲） */}
                  <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPickTarget('self')}
                      className={`rounded-md px-2 py-0.5 font-medium transition ${
                        pickTarget === 'self'
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      点格选本人
                    </button>
                    <button
                      type="button"
                      onClick={() => setPickTarget('peer')}
                      className={`rounded-md px-2 py-0.5 font-medium transition ${
                        pickTarget === 'peer'
                          ? 'bg-accent-secondary text-white shadow-sm'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      点格选宗亲
                    </button>
                  </div>
                </div>

                {/* 单字直输框（繁简自动兼容） */}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <div className="relative flex min-w-0 flex-1 items-center">
                    <input
                      type="text"
                      value={charInput}
                      onChange={(e) => handleSelfCharChange(e.target.value)}
                      placeholder="输入我的字辈单字（支持繁简，如：秉 / 觀 / 树）"
                      className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-xs text-ink placeholder:text-ink-muted/75 focus:border-accent focus:outline-none sm:text-sm"
                    />
                    {charInput && (
                      <button
                        type="button"
                        onClick={() => setCharInput('')}
                        aria-label="清空字辈输入"
                        className="absolute right-2.5 text-ink-muted hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-accent/35 bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent">
                    <span>已选：</span>
                    <span className="font-serif text-base font-bold leading-none">{myChar}</span>
                    <span className="text-[11px] font-medium">
                      {hasExactStart
                        ? `第${Math.round(activeSource.poemStartGeneration!) + safeSelectedIndex}世`
                        : `派行第${safeSelectedIndex + 1}字`}
                    </span>
                  </div>
                </div>

                {/* 若该字在字辈诗中出现多次，允许自由切换 */}
                {activeSelfQueryChar && selfInputMatches.length > 1 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-accent-soft/60 px-2.5 py-1.5 text-[11px] text-ink">
                    <span>
                      「{activeSelfQueryChar}」在本派行出现 {selfInputMatches.length} 次，请选定位置：
                    </span>
                    {selfInputMatches.map((idx, order) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${
                          safeSelectedIndex === idx
                            ? 'bg-accent text-white'
                            : 'border border-borderc bg-surface text-ink hover:border-accent'
                        }`}
                      >
                        第 {order + 1} 处（
                        {hasExactStart
                          ? `第${Math.round(activeSource.poemStartGeneration!) + idx}世`
                          : `第${idx + 1}字`}
                        ）
                      </button>
                    ))}
                  </div>
                )}

                {/* 若输入字不在当前字辈诗中，友好提示并支持全库反查 */}
                {activeSelfQueryChar && selfInputMatches.length === 0 && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900">
                    <span>
                      当前派行未收录「{activeSelfQueryChar}」字，可直接点选下方字格或跨村查找。
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSearchCharAcrossAll(activeSelfQueryChar)}
                      className="shrink-0 font-semibold text-accent underline underline-offset-2"
                    >
                      在全部村落中找「{activeSelfQueryChar}」字
                    </button>
                  </div>
                )}

                {/* 方志印格字辈诗（移动端 6 列、桌面端 8 列，零横向溢出） */}
                <div className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-8 sm:gap-2">
                  {poemChars.map((ch, idx) => {
                    const isMe = idx === safeSelectedIndex;
                    const isPeer = peerIndex !== null && idx === peerIndex;
                    const isNear = !isMe && !isPeer && Math.abs(idx - safeSelectedIndex) <= 2;
                    const genLabel = hasExactStart
                      ? `第${Math.round(activeSource.poemStartGeneration!) + idx}世`
                      : `第${idx + 1}字`;

                    return (
                      <button
                        key={`${ch}-${idx}`}
                        type="button"
                        onClick={() => handleCellClick(idx)}
                        title={
                          hasExactStart
                            ? `第${Math.round(activeSource.poemStartGeneration!) + idx}世 · 派行第${idx + 1}字「${ch}」`
                            : `派行第${idx + 1}字「${ch}」`
                        }
                        className={`relative flex min-w-0 flex-col items-center justify-center rounded-lg border px-1 py-1.5 transition ${
                          isMe
                            ? 'border-accent bg-accent text-white shadow-sm ring-2 ring-accent/25'
                            : isPeer
                              ? 'border-accent-secondary bg-accent-secondary text-white shadow-sm ring-2 ring-accent-secondary/25'
                              : isNear
                                ? 'border-accent/35 bg-accent-soft/55 text-ink hover:border-accent'
                                : 'border-borderc bg-canvas/55 text-ink hover:border-accent/70 hover:bg-surface'
                        }`}
                      >
                        {isMe && (
                          <span className="absolute -right-1 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-white bg-[#C49A52] text-[9px] font-bold text-[#3D120C]">
                            我
                          </span>
                        )}
                        {!isMe && isPeer && (
                          <span className="absolute -right-1 -top-1 inline-flex h-4 w-4 items-center justify-center rounded-full border border-white bg-amber-300 text-[9px] font-bold text-slate-900">
                            亲
                          </span>
                        )}
                        <span
                          className={`truncate text-[9px] leading-tight ${
                            isMe || isPeer ? 'text-white/85' : 'text-ink-muted'
                          }`}
                        >
                          {genLabel}
                        </span>
                        <span className="mt-0.5 font-serif text-base font-bold leading-none sm:text-lg">
                          {ch}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeSource.poemNote && (
                  <p className="mt-2.5 rounded-lg bg-canvas/75 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink-muted">
                    <span className="font-semibold text-ink">原谱说明：</span>
                    {activeSource.poemNote}
                  </p>
                )}
              </section>

              {/* 2. 九族上下五代辈分图谱卡片 */}
              <section className="rounded-xl border border-borderc bg-surface p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="h-4 w-1 rounded-full bg-accent" />
                    <h4 className="font-serif text-sm font-bold text-ink">
                      二、九族上下五代辈分图谱
                    </h4>
                  </div>
                  <span className="text-[11px] text-ink-muted">
                    {hasExactStart
                      ? '依原谱确切世次推演'
                      : '依派行字序推演（原谱未注起排世次，绝不虚构）'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-9 sm:gap-1.5">
                  {nineGenerations.map((row) => {
                    const isSelf = row.offset === 0;
                    const isOut = row.outOfBounds !== null;

                    return (
                      <div
                        key={row.offset}
                        className={`flex min-w-0 flex-col items-center justify-between rounded-xl border px-1.5 py-2 text-center transition ${
                          isSelf
                            ? 'border-accent bg-accent text-white shadow-md ring-2 ring-accent/25'
                            : isOut
                              ? 'border-dashed border-borderc bg-canvas/40 text-ink-muted'
                              : Math.abs(row.offset) <= 2
                                ? 'border-accent/30 bg-accent-soft/45 text-ink'
                                : 'border-borderc bg-canvas/65 text-ink'
                        }`}
                      >
                        <div className="flex flex-col items-center">
                          <span
                            className={`text-[11px] font-bold leading-tight ${
                              isSelf ? 'text-amber-100' : 'text-ink'
                            }`}
                          >
                            {row.label}
                          </span>
                          <span
                            className={`text-[9px] leading-tight ${
                              isSelf ? 'text-white/80' : 'text-ink-muted'
                            }`}
                          >
                            {row.tierLabel}
                          </span>
                        </div>

                        <div
                          className={`my-1.5 flex h-9 w-9 items-center justify-center rounded-lg font-serif text-xl font-bold leading-none ${
                            isSelf
                              ? 'border border-amber-200/70 bg-white/15 text-white'
                              : isOut
                                ? 'border border-dashed border-borderc bg-surface/60 text-sm text-ink-muted/60'
                                : 'border border-borderc bg-surface text-ink'
                          }`}
                        >
                          {row.char ?? '—'}
                        </div>

                        <span
                          className={`w-full truncate text-[9px] leading-tight ${
                            isSelf
                              ? 'font-medium text-amber-100'
                              : isOut
                                ? 'text-ink-muted/85'
                                : 'text-ink-muted'
                          }`}
                        >
                          {isOut
                            ? row.outOfBounds === 'before'
                              ? '超出本派行首'
                              : '超出本派行尾'
                            : row.generationNumber
                              ? `第${row.generationNumber}世`
                              : `派行第${(row.index ?? 0) + 1}字`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 3. 宗亲辈分差速算 */}
              <section className="rounded-xl border border-borderc bg-surface p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-accent-secondary" />
                    <h4 className="font-serif text-sm font-bold text-ink">
                      三、宗亲辈分差速算与传统称谓
                    </h4>
                  </div>
                  {peerIndex !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setPeerIndex(null);
                        setPeerInput('');
                      }}
                      className="text-[11px] text-ink-muted hover:text-accent"
                    >
                      重置对比
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[160px] flex-1">
                    <input
                      type="text"
                      value={peerInput}
                      onChange={(e) => handlePeerCharChange(e.target.value)}
                      placeholder="输入对方字辈单字，或从右侧下拉选"
                      className="w-full rounded-lg border border-borderc bg-canvas px-3 py-2 text-xs text-ink placeholder:text-ink-muted/75 focus:border-accent-secondary focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="选择第二位宗亲字辈"
                    value={peerIndex === null ? '' : String(peerIndex)}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        setPeerIndex(null);
                        setPeerInput('');
                      } else {
                        const idx = Number(e.target.value);
                        setPeerIndex(idx);
                        setPeerInput(poemChars[idx] || '');
                      }
                    }}
                    className="min-w-[136px] rounded-lg border border-borderc bg-canvas px-2.5 py-2 text-xs text-ink focus:border-accent-secondary focus:outline-none"
                  >
                    <option value="">选择宗亲字辈…</option>
                    {poemChars.map((ch, idx) => (
                      <option key={`${ch}-${idx}`} value={idx}>
                        {hasExactStart
                          ? `第${Math.round(activeSource.poemStartGeneration!) + idx}世「${ch}」`
                          : `第${idx + 1}字「${ch}」`}
                      </option>
                    ))}
                  </select>
                </div>

                {activePeerQueryChar && peerInputMatches.length > 1 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                    <span>对方「{activePeerQueryChar}」字出现多处：</span>
                    {peerInputMatches.map((idx, order) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPeerIndex(idx)}
                        className={`rounded-md px-2 py-0.5 font-medium ${
                          peerIndex === idx
                            ? 'bg-accent-secondary text-white'
                            : 'border border-borderc bg-canvas text-ink'
                        }`}
                      >
                        第{order + 1}处（
                        {hasExactStart
                          ? `第${Math.round(activeSource.poemStartGeneration!) + idx}世`
                          : `第${idx + 1}字`}
                        ）
                      </button>
                    ))}
                  </div>
                )}

                {activePeerQueryChar && peerInputMatches.length === 0 && (
                  <p className="mt-2 text-[11px] text-amber-800">
                    本派行未见「{activePeerQueryChar}」字，请从上方下拉框或切换「点格选宗亲」选取。
                  </p>
                )}

                {kinshipResult ? (
                  <div className="mt-3 rounded-xl border border-accent-secondary/30 bg-canvas/85 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-serif text-sm font-bold text-ink sm:text-base">
                        {kinshipResult.headline}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          kinshipResult.relation === 'elder'
                            ? 'bg-accent text-white'
                            : kinshipResult.relation === 'peer'
                              ? 'bg-emerald-700 text-white'
                              : 'bg-accent-secondary text-white'
                        }`}
                      >
                        {kinshipResult.relation === 'elder'
                          ? `长 ${kinshipResult.absDiff} 辈`
                          : kinshipResult.relation === 'peer'
                            ? '平辈同辈'
                            : `晚 ${kinshipResult.absDiff} 辈`}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-baseline gap-1.5 text-xs">
                      <span className="font-semibold text-accent">传统礼仪称谓参考：</span>
                      <span className="font-serif font-bold text-ink">
                        {kinshipResult.etiquetteTitle}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
                      {kinshipResult.etiquetteNote}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2.5 text-[11px] text-ink-muted">
                    选定第二位宗亲字辈后，将即时推算长幼辈差并给出传统宗族礼仪称谓参考（也可点击上方「点格选宗亲」直接在字格中选取）。
                  </p>
                )}
              </section>
            </div>
          )}

          {/* ===================== TAB 2: 生成「太原堂 · 温氏字辈卡」海报 ===================== */}
          {activeTab === 'poster' && activeSource && poemChars.length > 0 && (
            <div className="mt-3.5 space-y-3">
              {/* 称呼输入 & 双风格切换 */}
              <div className="flex flex-col gap-2.5 rounded-xl border border-borderc bg-canvas/70 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="wen-gen-card-name"
                    className="block text-[11px] font-medium text-ink-muted"
                  >
                    卡面署名 / 称呼（选填，留空则显示通用宗亲款）
                  </label>
                  <input
                    id="wen-gen-card-name"
                    type="text"
                    maxLength={16}
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="如：温氏宗亲 / 温某某"
                    className="mt-1 w-full rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </div>

                <div className="shrink-0">
                  <span className="block text-[11px] font-medium text-ink-muted">字辈卡风格</span>
                  <div className="mt-1 inline-flex rounded-lg border border-borderc bg-surface p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setPosterStyle('cinnabar')}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        posterStyle === 'cinnabar'
                          ? 'bg-[#9A2E24] text-white shadow-sm'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      朱砂宣纸
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosterStyle('museum')}
                      className={`rounded-md px-2.5 py-1 font-medium transition ${
                        posterStyle === 'museum'
                          ? 'bg-[#1D5456] text-white shadow-sm'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      黛青博物
                    </button>
                  </div>
                </div>
              </div>

              {/* 真实 <img> 展示 1080×1560 字辈卡（手机微信支持长按保存/直接转发家族群） */}
              <div className="relative mx-auto flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-borderc bg-canvas/85 p-2">
                {generating && !posterUrl && (
                  <div className="flex flex-col items-center gap-2 py-20 text-xs text-ink-muted">
                    <Loader2 className="h-6 w-6 animate-spin text-accent" />
                    <span>正在绘制 1080×1560 高清「{activeSource.hallName} · 温氏字辈卡」…</span>
                  </div>
                )}

                {posterError && (
                  <div className="px-4 py-12 text-center text-xs text-red-600">{posterError}</div>
                )}

                {posterUrl && (
                  <img
                    src={posterUrl}
                    alt={`${activeSource.hallName}温氏字辈传承卡（${activeSource.title} · ${myChar}字辈）`}
                    className={`mx-auto max-h-[56vh] w-auto rounded-lg object-contain shadow-md transition-opacity duration-200 ${
                      generating ? 'opacity-60' : 'opacity-100'
                    }`}
                    style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
                  />
                )}

                {generating && posterUrl && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs text-white backdrop-blur-sm">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>更新字辈卡中…</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-center gap-2 rounded-xl border border-accent/25 bg-accent-soft/80 px-3 py-2 text-center text-xs font-medium text-accent">
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>长按上方字辈卡图片</strong>即可保存相册或直接转发至微信家族群、朋友圈
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 底部操作栏 */}
        <div className="flex flex-wrap items-center gap-2 border-t border-borderc bg-canvas/70 px-3.5 py-3 sm:px-5">
          {activeTab === 'calculator' ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('poster')}
                disabled={!activeSource || poemChars.length === 0}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 sm:text-sm"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  生成我的「{activeSource?.hallName || '太原堂'} · {myChar || '温'}字辈卡」海报
                </span>
              </button>
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!targetUrl}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent disabled:opacity-50 sm:text-sm"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-emerald-700">已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-accent" />
                    <span>复制寻根链接</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleDownloadPoster}
                disabled={!posterUrl || generating}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 sm:text-sm"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>保存字辈卡 PNG</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!targetUrl}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent disabled:opacity-50 sm:text-sm"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-emerald-700">已复制链接</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0 text-accent" />
                    <span>复制寻根链接</span>
                  </>
                )}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={!posterUrl || nativeSharing}
                  title="调用系统原生分享菜单"
                  className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent disabled:opacity-50 sm:text-sm"
                >
                  <Share2 className="h-4 w-4 shrink-0 text-accent" />
                  <span>转发</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
