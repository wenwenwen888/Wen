import { flattenPoemChars, generationAt } from '../utils/poemEvidence.js';
import { hallEvidence } from '../utils/hallEvidence.js';
import { NingduGenealogy } from '../components/NingduGenealogy';
import { FamilyTree } from '../components/FamilyTree';
import { findSharedPoemRuns, normalizeText, poemIndex } from '../search.js';
import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as echarts from 'echarts';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Compass,
  Download,
  GitBranch,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import type { ExportMode } from '../utils/exportDiagramPng';
import type { MigrationGraphEdge, MigrationGraphNode, Village } from '../types/wen';

/** 省级汇总节点 id 前缀：`prov:广东省` */
const PROVINCE_NODE_PREFIX = 'prov:';
const TRUNK_CATEGORIES = new Set(['发源地', '中转祖地', '广东枢纽']);
type ViewNode = Omit<MigrationGraphNode, 'category'> & {
  category: MigrationGraphNode['category'] | '省级汇总';
  count?: number;
};
type ViewEdge = MigrationGraphEdge & { count?: number };

/** 节点大小：发源地最大，省级汇总按折叠数量放大，清远村落略小 */
const graphNodeSize = (n: ViewNode, isSmall: boolean) =>
  n.category === '省级汇总'
    ? Math.min(isSmall ? 40 : 52, (isSmall ? 16 : 20) + Math.sqrt(n.count ?? 1) * 3)
    : n.category === '发源地'
      ? isSmall ? 26 : 34
      : n.category === '清远支脉/村落'
        ? isSmall ? 16 : 22
        : isSmall ? 19 : 24;

const shortProvince = (p: string) =>
  p.replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '');

/**
 * 省级主干视图：保留发源地、中转祖地与广东枢纽，其余村落节点按所在省份折叠成一个汇总节点；
 * 指定 expanded 时只展开该省村落。250+ 节点的力导向图因此降到约 70 个节点，一眼看清主干。
 */
function buildProvinceTrunk(
  nodes: MigrationGraphNode[],
  edges: MigrationGraphEdge[],
  villageProvince: Map<string, string>,
  expanded: string | null
): { visibleNodes: ViewNode[]; visibleEdges: ViewEdge[] } {
  const provinceOf = (n: MigrationGraphNode): string | undefined => {
    if (n.villageId && villageProvince.has(n.villageId)) return villageProvince.get(n.villageId);
    // origin-<村档id>-<地名>：逐段回退匹配村档 id
    if (n.id.startsWith('origin-')) {
      const parts = n.id.slice(7).split('-');
      for (let i = parts.length - 1; i > 0; i--) {
        const p = villageProvince.get(parts.slice(0, i).join('-'));
        if (p) return p;
      }
    }
    return undefined;
  };

  const mapTo = new Map<string, string>();
  const provinceMembers = new Map<string, number>();
  const kept: ViewNode[] = [];
  for (const n of nodes) {
    const prov = TRUNK_CATEGORIES.has(n.category) ? undefined : provinceOf(n);
    if (!prov || prov === expanded) {
      mapTo.set(n.id, n.id);
      kept.push(n);
    } else {
      mapTo.set(n.id, PROVINCE_NODE_PREFIX + prov);
      provinceMembers.set(prov, (provinceMembers.get(prov) || 0) + 1);
    }
  }

  const merged = new Map<string, ViewEdge>();
  for (const e of edges) {
    const s = mapTo.get(e.source);
    const t = mapTo.get(e.target);
    if (!s || !t || s === t) continue;
    const key = s + '→' + t;
    const prev = merged.get(key);
    if (!prev) merged.set(key, { ...e, source: s, target: t, count: 1 });
    else {
      prev.count = (prev.count || 1) + 1;
      prev.label = `${prev.count} 条迁徙记录`;
      if (prev.status !== e.status) prev.status = '';
    }
  }
  const visibleEdges = [...merged.values()];
  const connected = new Set(visibleEdges.flatMap((e) => [e.source, e.target]));

  const aggregates: ViewNode[] = [...provinceMembers].map(([prov, count]) => ({
    id: PROVINCE_NODE_PREFIX + prov,
    name: `${shortProvince(prov)} · ${count} 处`,
    category: '省级汇总',
    era: '',
    description: `${prov}共 ${count} 个迁徙节点已折叠。点击展开该省村落，再点一次收起。`,
    count,
  }));

  return {
    visibleNodes: [...kept, ...aggregates].filter((n) => connected.has(n.id)),
    visibleEdges,
  };
}

const GraphExportModal = lazy(() =>
  import('../components/GraphExportModal').then((m) => ({ default: m.GraphExportModal }))
);
const MigrationHistoryMap = lazy(() =>
  import('../components/MigrationHistoryMap').then((m) => ({ default: m.MigrationHistoryMap }))
);
const GenerationCalculatorModal = lazy(() =>
  import('../components/GenerationCalculatorModal').then((m) => ({
    default: m.GenerationCalculatorModal,
  }))
);

export const LineagePage: React.FC = () => {
  const { lineageData, villages, historyData, theme, fontScale, ensureLineageLoaded } = useApp();
  const villageProvince = useMemo(
    () => new Map(villages.map((v) => [v.id, v.regionPath[0]])),
    [villages]
  );

  useEffect(() => {
    void ensureLineageLoaded();
  }, [ensureLineageLoaded]);
  const activeSection = useScrollSpy([
    'migration-map',
    'lineage-graph',
    'routes',
    'family',
    'ningdu',
    'lineage-poem',
    'lineage-glossary',
  ]);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcVillage, setCalcVillage] = useState<Village | null>(null);
  useDocumentMeta({
    title: '全国迁徙脉络、实证世系树与字辈反查',
    description:
      '浏览全国温氏迁徙关系图谱、万一郎—新丰—清远与盛唐三公等交互式世系树图、宁都四房考证及跨省字辈反查。',
    canonicalPath: '/lineage',
  });
  const [searchParams] = useSearchParams();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [poemQuery, setPoemQuery] = useState(() => searchParams.get('poem') || '');
  const [poemTab, setPoemTab] = useState<'villages' | 'kinship' | 'branches'>(() =>
    searchParams.get('poem') ? 'kinship' : 'villages'
  );
  const [poemProvince, setPoemProvince] = useState('全部');
  const [villagePoemLimit, setVillagePoemLimit] = useState(12);
  const [kinshipSourceLabel, setKinshipSourceLabel] = useState(() => searchParams.get('from') || '');

  useEffect(() => {
    const paramPoem = searchParams.get('poem');
    if (paramPoem) {
      setPoemQuery(paramPoem);
      setKinshipSourceLabel(searchParams.get('from') || '');
      setPoemTab('kinship');
      const timer = window.setTimeout(() => {
        document.getElementById('lineage-poem')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [searchParams]);
  const [onlyWithPoem, setOnlyWithPoem] = useState(true);
  const [showAllBranches, setShowAllBranches] = useState(false);
  const [routeQuery, setRouteQuery] = useState('');
  const [routeProvince, setRouteProvince] = useState('全部');
  const [routeLimit, setRouteLimit] = useState(12);
  const [graphScope, setGraphScope] = useState<'trunk' | 'national' | 'guangdong' | 'all'>('trunk');
  // 省级主干视图下当前展开的省份（其余省份仍折叠为一个汇总节点）
  const [expandedProvince, setExpandedProvince] = useState<string | null>(null);
  const [nodeSearch, setNodeSearch] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [focusSubgraph, setFocusSubgraph] = useState(false);
  const [graphRoamEnabled, setGraphRoamEnabled] = useState(false);
  const [isGraphFullscreen, setIsGraphFullscreen] = useState(false);
  const [graphExportOpen, setGraphExportOpen] = useState(false);
  const [graphSnapshotUrl, setGraphSnapshotUrl] = useState<string>('');
  const graph = useRef<echarts.ECharts | null>(null);
  const pendingFocusRef = useRef<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768);

  // 根治 ECharts GraphView 默认只在节点包围盒内响应拖动的限制：放开整个画布（含空白区域）均可拖动与缩放
  const patchFullCanvasRoam = useCallback((chart: echarts.ECharts | null) => {
    if (!chart) return;
    const internal = chart as unknown as {
      _chartsViews?: Array<{
        _controller?: {
          setPointerChecker?: (fn: (e: unknown, x: number, y: number) => boolean) => void;
        };
      }>;
    };
    const controller = internal._chartsViews?.[0]?._controller;
    if (controller?.setPointerChecker) {
      controller.setPointerChecker((e: unknown, x: number, y: number) => {
        const target = (e as { target?: { parent?: { __ecComponentInfo?: { mainType?: string } } } })?.target;
        if (target?.parent?.__ecComponentInfo?.mainType === 'legend') return false;
        return x >= 0 && y >= 0 && x <= chart.getWidth() && y <= chart.getHeight();
      });
    }
  }, []);

  const { visibleNodes, visibleEdges } = useMemo<{ visibleNodes: ViewNode[]; visibleEdges: ViewEdge[] }>(() => {
    // 若开启「只看关联子图」，聚焦选中节点的 1~2 跳上下游迁徙链，画布极度清朗且适合高清导出
    if (focusSubgraph && selectedNodeId) {
      const subIds = new Set<string>([selectedNodeId]);
      const directNeighbors = new Set<string>();
      for (const e of lineageData.graphEdges) {
        if (e.source === selectedNodeId) directNeighbors.add(e.target);
        if (e.target === selectedNodeId) directNeighbors.add(e.source);
      }
      for (const id of directNeighbors) subIds.add(id);
      // 邻居数适中时向外再扩 1 跳，呈现完整上下游迁徙脉络
      if (directNeighbors.size <= 16) {
        for (const e of lineageData.graphEdges) {
          if (directNeighbors.has(e.source)) subIds.add(e.target);
          if (directNeighbors.has(e.target)) subIds.add(e.source);
        }
      }
      const nodes = lineageData.graphNodes.filter((n) => subIds.has(n.id));
      const edges = lineageData.graphEdges.filter(
        (e) => subIds.has(e.source) && subIds.has(e.target)
      );
      return { visibleNodes: nodes, visibleEdges: edges };
    }
    if (graphScope === 'trunk') {
      return buildProvinceTrunk(lineageData.graphNodes, lineageData.graphEdges, villageProvince, expandedProvince);
    }

    const keepCategories =
      graphScope === 'national'
        ? new Set(['发源地', '中转祖地', '广东枢纽', '全国迁徙记录'])
        : graphScope === 'guangdong'
          ? new Set(['发源地', '中转祖地', '广东枢纽', '清远支脉/村落', '广东其他地市村落'])
          : null;
    const nodes = keepCategories
      ? lineageData.graphNodes.filter((n) => keepCategories.has(n.category))
      : lineageData.graphNodes;
    const nodeIds = new Set(nodes.map((n) => n.id));
    const edges = lineageData.graphEdges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target));
    // 范围视图仅展示在本范围内有连线的节点。全部视图仍供搜索定位独立档案。
    const connected = new Set(edges.flatMap(e => [e.source, e.target]));
    return {
      visibleNodes: keepCategories ? nodes.filter(n => connected.has(n.id)) : nodes,
      visibleEdges: edges,
    };
  }, [lineageData, graphScope, focusSubgraph, selectedNodeId, villageProvince, expandedProvince]);

  const matchedGraphNodes = useMemo(() => {
    const q = normalizeText(nodeSearch);
    if (!q) return [];
    return lineageData.graphNodes
      .filter(
        (n) =>
          normalizeText(n.name).includes(q) ||
          normalizeText(n.description || '').includes(q) ||
          normalizeText(n.era || '').includes(q)
      )
      .slice(0, 12);
  }, [lineageData.graphNodes, nodeSearch]);
  const changeZoom = useCallback((factor?: number) => {
    const chart = graph.current;
    if (!chart) return;
    const current = (chart.getOption().series as echarts.GraphSeriesOption[])[0]?.zoom ?? 1;
    const next = factor ? Math.max(0.45, Math.min(4.5, current * factor)) : 1;
    chart.setOption({ series: [{ zoom: next, ...(!factor && { center: null }) }] });
    patchFullCanvasRoam(chart);
    setZoom(Math.round(next * 100));
  }, [patchFullCanvasRoam]);

  const applyCenterAndHighlight = useCallback(
    (chart: echarts.ECharts | null, nodeId: string) => {
      if (!chart) return;
      const dataIndex = visibleNodes.findIndex((n) => n.id === nodeId);
      if (dataIndex < 0) return;

      const internal = chart as unknown as {
        getModel?: () => {
          getSeriesByIndex?: (idx: number) => {
            getGraph?: () => {
              getNodeByIndex?: (i: number) => { getLayout?: () => [number, number] | undefined };
            };
          };
        };
      };
      const layout = internal
        .getModel?.()
        ?.getSeriesByIndex?.(0)
        ?.getGraph?.()
        ?.getNodeByIndex?.(dataIndex)
        ?.getLayout?.();

      const currentSeries = (chart.getOption().series as echarts.GraphSeriesOption[])?.[0];
      const currentZoom = typeof currentSeries?.zoom === 'number' ? currentSeries.zoom : 1;
      const targetZoom = Math.max(currentZoom, visibleNodes.length > 150 ? 2.4 : 1.9);

      // 给命中节点加上持久醒目金边光晕与朱红标签，确保在全部 440 个节点中一眼锁定
      const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    // 大字模式下图谱文字同步放大（ECharts 画在 canvas 上，不跟随 rem）
    const fsk = fontScale === 'large' ? 1.15 : 1;
      const isMuseum = theme === 'museum';
      const catIndexMap: Record<string, number> = {
        发源地: 0,
        中转祖地: 1,
        广东枢纽: 2,
        '清远支脉/村落': 3,
        全国迁徙记录: 4,
        广东其他地市村落: 5,
      };
      const styledData = visibleNodes.map((n) => {
        const baseSize = graphNodeSize(n, isSmall);
        const isHit = n.id === nodeId;
        return {
          id: n.id,
          name: n.name,
          category: catIndexMap[n.category],
          symbolSize: isHit ? baseSize + 12 : baseSize,
          era: n.era,
          description: n.description,
          villageId: n.villageId,
          ...(isHit
            ? {
                itemStyle: {
                  borderColor: '#F59E0B',
                  borderWidth: 4,
                  shadowBlur: 24,
                  shadowColor: 'rgba(245, 158, 11, 0.85)',
                },
                label: {
                  show: true,
                  position: 'top' as const,
                  distance: 8,
                  color: '#FFFFFF',
                  backgroundColor: '#9A3328',
                  borderColor: '#F59E0B',
                  borderWidth: 1,
                  borderRadius: 6,
                  padding: [4, 8],
                  fontSize: isSmall ? 11 : 12,
                  fontWeight: 700,
                },
                z: 20,
              }
            : {
                itemStyle: {
                  borderWidth: 0,
                  shadowBlur: 0,
                },
                label: {
                  show: !(isSmall && visibleNodes.length > 150),
                  position: 'bottom' as const,
                  color: isMuseum ? '#1a2326' : '#231d17',
                  backgroundColor: 'transparent',
                  borderWidth: 0,
                  padding: 0,
                  fontSize: (isSmall ? 11 : 11.5) * fsk,
                  fontWeight: 600,
                },
              }),
        };
      });

      const update: echarts.GraphSeriesOption = { data: styledData };
      if (Array.isArray(layout) && Number.isFinite(layout[0]) && Number.isFinite(layout[1])) {
        update.center = [layout[0], layout[1]];
        update.zoom = targetZoom;
        setZoom(Math.round(targetZoom * 100));
      }

      chart.setOption({ series: [update] });
      patchFullCanvasRoam(chart);
      chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
      chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex });
      chart.dispatchAction({ type: 'hideTip' });
    },
    [visibleNodes, theme, fontScale, patchFullCanvasRoam]
  );

  const focusNodeOnGraph = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      pendingFocusRef.current = nodeId;
      const inCurrent = visibleNodes.some((n) => n.id === nodeId);
      if (!inCurrent) {
        // 省级主干视图：优先展开目标所在省份，而不是直接跳到 400+ 节点的全部视图
        const target = lineageData.graphNodes.find((n) => n.id === nodeId);
        const prov = target?.villageId ? villageProvince.get(target.villageId) : undefined;
        if (graphScope === 'trunk' && prov && prov !== expandedProvince) {
          setExpandedProvince(prov);
          return;
        }
        setGraphScope('all');
        return;
      }
      applyCenterAndHighlight(graph.current, nodeId);
      pendingFocusRef.current = null;
    },
    [visibleNodes, applyCenterAndHighlight, lineageData.graphNodes, villageProvince, graphScope, expandedProvince]
  );

  // 全屏时锁定背景滚动并支持 ESC 键退出，同时触发图谱自适应尺寸与全画布手势响应
  useEffect(() => {
    if (!isGraphFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsGraphFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => {
      graph.current?.resize();
      patchFullCanvasRoam(graph.current);
    }, 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
      window.setTimeout(() => {
        graph.current?.resize();
        patchFullCanvasRoam(graph.current);
      }, 60);
    };
  }, [isGraphFullscreen, patchFullCanvasRoam]);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const chart = echarts.init(chartContainerRef.current);
    graph.current = chart;
    setZoom(100);
    const isMuseum = theme === 'museum';
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;
    // 大字模式下图谱文字同步放大（ECharts 画在 canvas 上，不跟随 rem）
    const fsk = fontScale === 'large' ? 1.15 : 1;

    const categories = [
      { name: '发源地', itemStyle: { color: '#9A3328' } },
      { name: '中转祖地', itemStyle: { color: '#B37A2D' } },
      { name: '广东枢纽', itemStyle: { color: '#385B7C' } },
      { name: '清远支脉/村落', itemStyle: { color: isMuseum ? '#1D5456' : '#2F6F5E' } },
      { name: '全国迁徙记录', itemStyle: { color: '#685593' } },
      { name: '广东其他地市村落', itemStyle: { color: '#C86D3B' } },
      { name: '省级汇总', itemStyle: { color: '#4F3F86', borderColor: '#fff', borderWidth: 2, shadowBlur: 6, shadowColor: 'rgba(79,63,134,0.35)' } },
    ];
    const catIndexMap: Record<string, number> = {
      发源地: 0,
      中转祖地: 1,
      广东枢纽: 2,
      '清远支脉/村落': 3,
      全国迁徙记录: 4,
      广东其他地市村落: 5,
      省级汇总: 6,
    };

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: 'rgba(26, 35, 38, 0.94)',
        borderColor: '#395c5e',
        textStyle: { color: '#fff', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string;
            data?: {
              name?: string;
              era?: string;
              description?: string;
              labelText?: string;
              villageId?: string;
            };
          };
          if (p.dataType === 'edge' && p.data) {
            return `<div><b>${p.data.labelText || ''}</b><br/><span style="opacity:0.8">${p.data.era || ''}</span></div>`;
          }
          if (p.data) {
            return `
              <div style="max-width:240px;white-space:normal">
                <div style="font-weight:700;font-size:13px">${p.data.name}</div>
                <div style="color:#E7D3A3;font-size:11px;margin-top:2px">${p.data.era || ''}</div>
                <div style="margin-top:5px;line-height:1.5">${p.data.description || ''}</div>
                <div style="margin-top:5px;color:#8ED6D6;font-size:11px">点击节点查看详情与上下游迁徙</div>
              </div>
            `;
          }
          return '';
        },
      },
      legend: {
        top: 6,
        type: 'scroll',
        data: categories.map((c) => c.name),
        textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 11 * fsk },
        // 图例浮于节点之上，加半透明底板避免与节点文字互相遮挡
        backgroundColor: isMuseum ? 'rgba(255,255,255,0.92)' : 'rgba(255,253,247,0.92)',
        borderColor: isMuseum ? '#dcd6ca' : '#dfd3bc',
        borderWidth: 1,
        borderRadius: 8,
        padding: [5, 10],
        z: 10,
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: false,
          draggable: false,
          scaleLimit: { min: 0.45, max: 4.5 },
          top: 46,
          bottom: 18,
          left: 18,
          right: 18,
          categories,
          force: {
            repulsion: isSmall ? 260 : visibleNodes.length > 180 ? 340 : 460,
            edgeLength: isSmall ? [60, 110] : visibleNodes.length > 180 ? [80, 145] : [95, 165],
            gravity: visibleNodes.length > 180 ? 0.14 : 0.1,
            friction: 0.25,
          },
          edgeSymbol: ['circle', 'arrow'],
          edgeSymbolSize: [4, 9],
          edgeLabel: {
            show: !isSmall && visibleEdges.length <= 55,
            fontSize: 11 * fsk,
            color: isMuseum ? '#5a6468' : '#665a4c',
            formatter: (params: unknown) => {
              const p = params as { data?: { labelText?: string } };
              return p.data?.labelText || '';
            },
          },
          labelLayout: {
            hideOverlap: true,
          },
          label: {
            show: !(isSmall && visibleNodes.length > 150),
            position: 'bottom',
            fontSize: (isSmall ? 11 : 11.5) * fsk,
            fontWeight: 600,
            color: isMuseum ? '#1a2326' : '#231d17',
            width: isSmall ? 88 : 118,
            overflow: 'truncate',
          },
          lineStyle: {
            color: isMuseum ? '#8CA2A4' : '#B59B7C',
            width: 1.5,
            curveness: 0.14,
          },
          emphasis: {
            focus: 'adjacency',
            lineStyle: { width: 3 },
            label: { show: true },
          },
          data: visibleNodes.map((n) => ({
            id: n.id,
            name: n.name,
            category: catIndexMap[n.category],
            symbolSize: graphNodeSize(n, isSmall),
            era: n.era,
            description: n.description,
            villageId: n.villageId,
          })),
          links: visibleEdges.map((e) => ({
            source: e.source,
            target: e.target,
            labelText: e.label + (e.status ? ' · ' + e.status : ''),
            lineStyle: {
              type: e.status === '已核原文' ? 'solid' : 'dashed',
              opacity: e.status || (e.count ?? 1) > 1 ? 0.95 : 0.55,
              ...((e.count ?? 1) > 1 && { width: Math.min(6, 1.5 + Math.sqrt(e.count ?? 1)) }),
            },
            era: e.era,
          })),
        },
      ],
    };

    chart.setOption(option);
    patchFullCanvasRoam(chart);
    chart.on('graphroam', () => {
      const series = chart.getOption().series as echarts.GraphSeriesOption[];
      setZoom(Math.round((series[0].zoom ?? 1) * 100));
    });

    chart.on('click', (params: unknown) => {
      const p = params as {
        dataType?: string;
        data?: { id?: string; villageId?: string };
      };
      if (p.dataType === 'node' && p.data?.id) {
        // 省级汇总节点：点击展开该省村落，再点收起
        if (p.data.id.startsWith(PROVINCE_NODE_PREFIX)) {
          const prov = p.data.id.slice(PROVINCE_NODE_PREFIX.length);
          setSelectedNodeId(null);
          setExpandedProvince((cur) => (cur === prov ? null : prov));
          return;
        }
        // 单击仅选中节点并弹出底部详情与上下游导航卡，避免拖动或探索时误跳转
        setSelectedNodeId(p.data.id);
      }
    });

    // 若刚通过搜索跨视角切换到「全部节点」，等待力导向初步展开后立即居中并高亮目标节点
    let focusTimer1: number | undefined;
    let focusTimer2: number | undefined;
    const pendingId = pendingFocusRef.current;
    if (pendingId && visibleNodes.some((n) => n.id === pendingId)) {
      focusTimer1 = window.setTimeout(() => applyCenterAndHighlight(chart, pendingId), 200);
      focusTimer2 = window.setTimeout(() => {
        applyCenterAndHighlight(chart, pendingId);
        pendingFocusRef.current = null;
      }, 650);
    }

    const observer = new ResizeObserver(() => {
      chart.resize();
      patchFullCanvasRoam(chart);
    });
    observer.observe(chartContainerRef.current);
    return () => {
      if (focusTimer1) window.clearTimeout(focusTimer1);
      if (focusTimer2) window.clearTimeout(focusTimer2);
      observer.disconnect();
      graph.current = null;
      chart.dispose();
    };
  }, [visibleNodes, visibleEdges, theme, fontScale, patchFullCanvasRoam, applyCenterAndHighlight]);

  const openMigrationGraphExport = useCallback(() => {
    const chart = graph.current;
    if (!chart) return;
    const bg = theme === 'museum' ? '#ffffff' : '#fffdf7';
    const isCoarse =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const snapshot = chart.getDataURL({
      type: 'png',
      pixelRatio: isCoarse ? 2.5 : 3,
      backgroundColor: bg,
    });
    setGraphSnapshotUrl(snapshot);
    setGraphExportOpen(true);
  }, [theme]);

  const migrationScopeLabel =
    focusSubgraph && selectedNodeId
      ? `单点聚焦 · ${lineageData.graphNodes.find((n) => n.id === selectedNodeId)?.name || '关联子图'}`
      : graphScope === 'trunk'
        ? `省级主干${expandedProvince ? ` · 已展开${expandedProvince}` : ''}`
      : graphScope === 'national'
        ? '全国全部跨省脉络'
        : graphScope === 'guangdong'
          ? '广东与清远详图'
          : `全部节点（${lineageData.graphNodes.length}）`;

  const renderMigrationGraphPng = useCallback(
    async (mode: ExportMode) => {
      const { composeDiagramPng } = await import('../utils/exportDiagramPng');
      return composeDiagramPng(graphSnapshotUrl, {
        title: `全国温氏迁徙与村落关系图谱 · ${migrationScopeLabel}`,
        subtitle: `当前视图 ${visibleNodes.length} 个节点 / ${visibleEdges.length} 条迁徙连线`,
        shareUrl:
          typeof window !== 'undefined'
            ? `${window.location.origin}/lineage#lineage-graph`
            : 'https://www.wenxing.wiki/lineage#lineage-graph',
        theme,
        mode,
        badgeText: '迁徙关系图谱',
      });
    },
    [graphSnapshotUrl, migrationScopeLabel, visibleNodes.length, visibleEdges.length, theme]
  );

  // 全屏后默认开启手势（可在全屏顶栏随时切换）；非全屏时 PC 端默认支持鼠标平移画布，移动端默认滑页优先防误触
  const effectiveRoam: boolean | 'move' = graphRoamEnabled
    ? true
    : isTouchDevice
      ? false
      : 'move';

  useEffect(() => {
    graph.current?.setOption({ series: [{ roam: effectiveRoam, draggable: false }] });
    patchFullCanvasRoam(graph.current);
  }, [visibleNodes, visibleEdges, theme, effectiveRoam, patchFullCanvasRoam]);

  const query = normalizeText(poemQuery);
  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);

  const totalBranchesWithPoem = useMemo(
    () => lineageData.branches.filter((b) => (b.generationPoem?.length ?? 0) > 0).length,
    [lineageData.branches]
  );

  // 全库所有带字辈的村落（含已归属支脉和未归属支脉，彻底打通 P6 新挖出的 282+ 村字辈）
  const allVillagesWithPoem = useMemo(
    () => villages.filter((v) => Array.isArray(v.lineage?.generationPoem) && v.lineage.generationPoem.length > 0),
    [villages]
  );

  const poemProvinceStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of allVillagesWithPoem) {
      const p = v.regionPath?.[0] || '其他';
      counts.set(p, (counts.get(p) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [allVillagesWithPoem]);

  const filteredVillagePoems = useMemo(() => {
    return allVillagesWithPoem.filter((v) => {
      if (poemProvince !== '全部' && (v.regionPath?.[0] || '') !== poemProvince) return false;
      if (!query) return true;
      return (
        poemIndex(flattenPoemChars(v.lineage.generationPoem), query) >= 0 ||
        normalizeText(v.name).includes(query) ||
        normalizeText(v.regionPath?.join('') || '').includes(query) ||
        normalizeText(hallEvidence(v.ancestralHall).hallName).includes(query) ||
        normalizeText(hallEvidence(v.ancestralHall).shrineName).includes(query) ||
        normalizeText(v.lineage?.founder || '').includes(query)
      );
    });
  }, [allVillagesWithPoem, poemProvince, query]);

  // 跨省字辈比对：基于输入字辈（或选定村落字辈）检索全国连续子串重合（>=2字）或单字精确命中
  const kinshipMatches = useMemo(() => {
    if (!query) return [];
    const results: Array<{
      village: (typeof villages)[number];
      exactIndex: number;
      runs: Array<{ text: string; indexInB: number; length: number }>;
      bestLen: number;
      totalMatchedChars: number;
      hallOrFounderHit: boolean;
    }> = [];

    for (const v of allVillagesWithPoem) {
      const poem = flattenPoemChars(v.lineage.generationPoem);
      const exactIndex = poemIndex(poem, query);
      const runs =
        exactIndex >= 0
          ? [{ text: query, indexInB: exactIndex, length: query.length }]
          : query.length >= 2
            ? findSharedPoemRuns(Array.from(query), poem, 2)
            : [];
      const hallOrFounderHit =
        query.length >= 2 &&
        (normalizeText(hallEvidence(v.ancestralHall).shrineName).includes(query) ||
          normalizeText(hallEvidence(v.ancestralHall).hallName).includes(query) ||
          normalizeText(v.lineage?.founder || '').includes(query));

      if (exactIndex >= 0 || runs.length > 0 || hallOrFounderHit) {
        const bestLen = exactIndex >= 0 ? query.length : runs[0]?.length || 0;
        const totalMatchedChars = runs.reduce((acc, r) => acc + r.length, 0);
        results.push({ village: v, exactIndex, runs, bestLen, totalMatchedChars, hallOrFounderHit });
      }
    }

    return results.sort((a, b) => {
      if ((a.exactIndex >= 0) !== (b.exactIndex >= 0)) return a.exactIndex >= 0 ? -1 : 1;
      if (b.bestLen !== a.bestLen) return b.bestLen - a.bestLen;
      if (b.totalMatchedChars !== a.totalMatchedChars) return b.totalMatchedChars - a.totalMatchedChars;
      return (a.village.regionPath?.[0] || '').localeCompare(b.village.regionPath?.[0] || '', 'zh-CN');
    });
  }, [allVillagesWithPoem, query]);

  const kinshipProvinceSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of kinshipMatches) {
      const p = item.village.regionPath?.[0] || '其他';
      counts.set(p, (counts.get(p) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [kinshipMatches]);

  const startKinshipCompare = useCallback((poemChars: string[], sourceLabel: string) => {
    setPoemQuery(poemChars.join(''));
    setKinshipSourceLabel(sourceLabel);
    setPoemTab('kinship');
    document.getElementById('lineage-poem')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const matchedBranches = lineageData.branches.filter((b) => {
    const bPoem = b.generationPoem || [];
    if (query) {
      return (
        poemIndex(bPoem, query) >= 0 ||
        normalizeText(b.name).includes(query) ||
        normalizeText(hallEvidence(b).hallName).includes(query) ||
        normalizeText(b.baseAncestor || '').includes(query) ||
        villages.some((v) => v.lineage.branchId === b.id && poemIndex(flattenPoemChars(v.lineage.generationPoem), query) >= 0)
      );
    }
    return onlyWithPoem ? bPoem.length > 0 : true;
  });
  const displayedBranches = query || showAllBranches ? matchedBranches : matchedBranches.slice(0, 12);

  const routeNodes = useMemo(
    () => new Map(lineageData.graphNodes.map((n) => [n.id, n])),
    [lineageData.graphNodes]
  );
  const routes = useMemo(() => {
    return lineageData.graphEdges
      .filter((edge) => edge.reference && routeNodes.has(edge.source) && routeNodes.has(edge.target))
      .map((edge) => {
        const from = routeNodes.get(edge.source)!;
        const to = routeNodes.get(edge.target)!;
        const targetVillage = to.villageId ? villageById.get(to.villageId) : undefined;
        const province = targetVillage?.regionPath?.[0] || '跨省干线';
        return { edge, from, to, province };
      });
  }, [lineageData.graphEdges, routeNodes, villageById]);

  const routeProvinceStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of routes) counts.set(r.province, (counts.get(r.province) || 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [routes]);

  const filteredRoutes = useMemo(() => {
    const rq = normalizeText(routeQuery);
    return routes.filter(({ edge, from, to, province }) => {
      if (routeProvince !== '全部' && province !== routeProvince) return false;
      if (!rq) return true;
      return (
        normalizeText(from.name).includes(rq) ||
        normalizeText(to.name).includes(rq) ||
        normalizeText(edge.label || '').includes(rq) ||
        normalizeText(edge.detail || '').includes(rq) ||
        normalizeText(edge.reference || '').includes(rq) ||
        normalizeText(edge.era || '').includes(rq) ||
        normalizeText(province).includes(rq)
      );
    });
  }, [routes, routeProvince, routeQuery]);
  const selectedNode = lineageData.graphNodes.find((n) => n.id === selectedNodeId);
  const selectedUpstream = useMemo(
    () =>
      selectedNodeId
        ? lineageData.graphEdges
            .filter((e) => e.target === selectedNodeId)
            .map((e) => ({ edge: e, node: routeNodes.get(e.source) }))
            .filter((x) => Boolean(x.node))
        : [],
    [selectedNodeId, lineageData.graphEdges, routeNodes]
  );
  const selectedDownstream = useMemo(
    () =>
      selectedNodeId
        ? lineageData.graphEdges
            .filter((e) => e.source === selectedNodeId)
            .map((e) => ({ edge: e, node: routeNodes.get(e.target) }))
            .filter((x) => Boolean(x.node))
        : [],
    [selectedNodeId, lineageData.graphEdges, routeNodes]
  );

  return (
    <div className="pb-10">
      {/* 下滑吸顶：迁徙与字辈模块标题栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="hidden shrink-0 items-center gap-1.5 font-serif text-xs font-bold text-ink sm:flex sm:text-sm">
            <GitBranch className="h-4 w-4 shrink-0 text-accent" />
            <span className="whitespace-nowrap">迁徙脉络与字辈反查</span>
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-2xs sm:text-xs">
            {[
              { id: 'migration-map', href: '#migration-map', label: '三千年动态图' },
              { id: 'lineage-graph', href: '#lineage-graph', label: '迁徙关系网' },
              { id: 'routes', href: '#routes', label: '迁徙出处' },
              { id: 'family', href: '#family', label: '人物世系' },
              { id: 'ningdu', href: '#ningdu', label: '宁都四房' },
              { id: 'lineage-poem', href: '#lineage-poem', label: '字辈与排辈' },
              { id: 'lineage-glossary', href: '#lineage-glossary', label: '白话词典' },
            ].map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'location' : undefined}
                  className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </div>
      </div>

      {/* 展厅云纹页头 */}
      <section className="wen-hero-atmosphere border-b border-borderc">
        <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-7">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-xl font-bold tracking-wide text-ink sm:text-3xl">
              温氏迁徙脉络图谱与辈分字辈反查
            </h1>
            <span
              className="han-stamp han-stamp-square han-stamp-sm hidden sm:inline-grid"
              aria-hidden="true"
            >
              世系
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2" aria-hidden="true">
            <span className="h-[2px] w-10 bg-accent" />
            <span className="h-[1px] w-20 bg-borderc" />
          </div>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-muted sm:text-sm">
            包含温氏三千年跨朝代动态地理演进地图、{lineageData.graphNodes.length} 节点迁徙关系网络、先祖世系树与字辈派行计算器。
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6">

        {/* 0. 跨朝代「温氏三千年迁徙动态演进地图」 */}
        <section id="migration-map" className="anchor-section mt-5 sm:mt-6">
          <Suspense
            fallback={
              <div className="exhibit-card rounded-2xl p-8 text-center text-xs text-ink-muted">
                正在加载温氏三千年迁徙动态演进地图…
              </div>
            }
          >
            <MigrationHistoryMap />
          </Suspense>
        </section>

        {/* 1. ECharts 迁徙关系网络图（支持全屏操作 + 底部节点详情导航卡） */}
        <section
          id="lineage-graph"
          className={
            isGraphFullscreen
              ? 'fixed inset-0 z-50 flex flex-col bg-surface'
              : 'anchor-section exhibit-card mt-5 overflow-hidden rounded-2xl sm:mt-6'
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/80 px-3.5 py-2.5 sm:px-5 sm:py-3">
            <div className="min-w-0">
              <h2 className="font-serif text-sm font-bold text-ink sm:text-base">
                温氏全国迁徙与村落关系图
              </h2>
              <p className="text-2xs text-ink-muted">
                当前 {visibleNodes.length} 节点 / {visibleEdges.length} 连线 ·{' '}
                {isGraphFullscreen
                  ? '全屏自由操作：单指/鼠标拖动画布，双指/滚轮缩放，点击节点查上下游'
                  : isTouchDevice
                    ? '点右侧「全屏操作」即可顺滑单指拖动与双指缩放'
                    : '鼠标可直接拖动画布，点「全屏操作」可沉浸缩放探索'}
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
              <div className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-borderc bg-surface text-accent">
                <button
                  type="button"
                  className="inline-flex h-full w-8 items-center justify-center transition hover:bg-surface-muted disabled:opacity-40"
                  aria-label="缩小关系图"
                  disabled={zoom <= 45}
                  onClick={() => changeZoom(0.8)}
                >
                  <ZoomOut className="h-4 w-4 shrink-0" />
                </button>
                <output className="inline-flex h-full w-11 items-center justify-center text-center text-xs font-medium tabular-nums">
                  {zoom}%
                </output>
                <button
                  type="button"
                  className="inline-flex h-full w-8 items-center justify-center transition hover:bg-surface-muted disabled:opacity-40"
                  aria-label="放大关系图"
                  disabled={zoom >= 450}
                  onClick={() => changeZoom(1.25)}
                >
                  <ZoomIn className="h-4 w-4 shrink-0" />
                </button>
                <button
                  type="button"
                  className="inline-flex h-full w-8 items-center justify-center border-l border-borderc transition hover:bg-surface-muted"
                  aria-label="重置关系图"
                  title="恢复默认居中视角"
                  onClick={() => changeZoom()}
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                aria-pressed={graphRoamEnabled}
                onClick={() => setGraphRoamEnabled((v) => !v)}
                className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                  graphRoamEnabled
                    ? 'border-accent bg-accent text-white'
                    : 'border-borderc bg-surface text-ink hover:border-accent'
                }`}
                title={graphRoamEnabled ? '关闭自由缩放手势' : '开启单指/滚轮自由拖动与缩放（含空白区）'}
              >
                {graphRoamEnabled ? (
                  <Move className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="whitespace-nowrap">
                  {graphRoamEnabled ? '手势已开' : isTouchDevice ? '开启手势' : '滚轮缩放'}
                </span>
              </button>

              <button
                type="button"
                onClick={openMigrationGraphExport}
                title="导出当前迁徙关系图谱为高清 PNG 并分享"
                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent hover:text-white"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">导出/分享</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setIsGraphFullscreen((prev) => {
                    const next = !prev;
                    if (next) setGraphRoamEnabled(true);
                    return next;
                  })
                }
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-white shadow-sm transition hover:opacity-95"
              >
                {isGraphFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">退出全屏</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">全屏操作</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-canvas/60 px-3.5 py-2 sm:px-5 sm:py-2.5">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
              {(
                [
                  { id: 'trunk', label: '省级主干（推荐）' },
                  { id: 'national', label: '全国全部跨省脉络' },
                  { id: 'guangdong', label: '广东与清远详图' },
                  { id: 'all', label: `全部节点（${lineageData.graphNodes.length}）` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFocusSubgraph(false);
                    setGraphScope(tab.id);
                  }}
                  className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                    !focusSubgraph && graphScope === tab.id
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {graphScope === 'trunk' && !focusSubgraph && (
                expandedProvince ? (
                  <button
                    type="button"
                    onClick={() => setExpandedProvince(null)}
                    className="shrink-0 rounded-full border border-accent/40 bg-accent-soft px-3 py-1 font-semibold text-accent transition hover:bg-accent hover:text-white"
                  >
                    已展开 {expandedProvince} · 收起 ×
                  </button>
                ) : (
                  <span className="shrink-0 text-ink-muted">点击省份圆点可展开该省村落</span>
                )
              )}
              {selectedNodeId && (
                <button
                  type="button"
                  onClick={() => setFocusSubgraph((v) => !v)}
                  className={`shrink-0 rounded-full border px-3 py-1 font-semibold transition ${
                    focusSubgraph
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-accent/40 bg-accent-soft text-accent hover:bg-accent hover:text-white'
                  }`}
                >
                  {focusSubgraph ? '✓ 仅看关联子图（点此复原）' : '只看当前节点关联子图'}
                </button>
              )}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={nodeSearch}
                onChange={(e) => setNodeSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matchedGraphNodes.length > 0) {
                    e.preventDefault();
                    focusNodeOnGraph(matchedGraphNodes[0].id);
                  }
                }}
                placeholder="速查节点（回车或点选即居中高亮）"
                className="w-full rounded-lg border border-borderc bg-surface py-1.5 pl-8 pr-8 text-xs text-ink focus:border-accent focus:outline-none"
              />
              {nodeSearch && (
                <button
                  type="button"
                  onClick={() => setNodeSearch('')}
                  aria-label="清空节点搜索"
                  className="absolute right-1.5 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3 w-3 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {matchedGraphNodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-borderc bg-accent-soft/40 px-3.5 py-2 text-xs sm:px-5">
              <span className="shrink-0 text-ink-muted">点击定位节点：</span>
              {matchedGraphNodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => focusNodeOnGraph(n.id)}
                  className={`rounded-full border px-2.5 py-0.5 font-medium transition ${
                    selectedNodeId === n.id
                      ? 'border-accent bg-accent text-white'
                      : 'border-accent/30 bg-surface text-accent hover:bg-accent hover:text-white'
                  }`}
                >
                  {n.name}
                  {n.era ? ` · ${n.era}` : ''}
                </button>
              ))}
            </div>
          )}

          <div className={`relative w-full ${isGraphFullscreen ? 'min-h-0 flex-1' : ''}`}>
            <div
              ref={chartContainerRef}
              style={{
                touchAction: isGraphFullscreen || graphRoamEnabled ? 'none' : 'pan-y',
              }}
              className={
                isGraphFullscreen
                  ? 'h-full w-full cursor-grab active:cursor-grabbing'
                  : 'h-[400px] w-full cursor-grab active:cursor-grabbing sm:h-[520px]'
              }
            />

            {/* 选中节点详情与上下游导航悬浮卡（替代误跳转） */}
            {selectedNode && (
              <div className="absolute inset-x-2.5 bottom-2.5 z-30 mx-auto max-w-2xl rounded-xl border border-borderc bg-surface p-3 shadow-xl sm:inset-x-4 sm:bottom-4 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-sm font-bold text-ink sm:text-base">
                        {selectedNode.name}
                      </h3>
                      {selectedNode.era && (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent">
                          {selectedNode.era}
                        </span>
                      )}
                      <span className="rounded-full border border-borderc bg-canvas px-2 py-0.5 text-2xs text-ink-muted">
                        {selectedNode.category}
                      </span>
                    </div>
                    {selectedNode.description && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                        {selectedNode.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(null);
                      setFocusSubgraph(false);
                    }}
                    aria-label="关闭节点详情"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-4 w-4 shrink-0" />
                  </button>
                </div>

                {(selectedUpstream.length > 0 || selectedDownstream.length > 0) && (
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-borderc pt-2 text-2xs">
                    {selectedUpstream.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-ink-muted">上游源流：</span>
                        {selectedUpstream.slice(0, 4).map(({ node }) =>
                          node ? (
                            <button
                              key={node.id}
                              type="button"
                              onClick={() => focusNodeOnGraph(node.id)}
                              className="rounded border border-borderc bg-canvas px-1.5 py-0.5 font-medium text-ink hover:border-accent hover:text-accent"
                            >
                              {node.name}
                            </button>
                          ) : null
                        )}
                      </div>
                    )}
                    {selectedDownstream.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-ink-muted">下游分迁：</span>
                        {selectedDownstream.slice(0, 5).map(({ node }) =>
                          node ? (
                            <button
                              key={node.id}
                              type="button"
                              onClick={() => focusNodeOnGraph(node.id)}
                              className="rounded border border-borderc bg-canvas px-1.5 py-0.5 font-medium text-ink hover:border-accent hover:text-accent"
                            >
                              {node.name}
                            </button>
                          ) : null
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFocusSubgraph((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      focusSubgraph
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                    }`}
                  >
                    <GitBranch className="h-3.5 w-3.5 shrink-0" />
                    <span>{focusSubgraph ? '退出子图聚焦' : '只看此节点上下游子图'}</span>
                  </button>
                  {selectedNode.villageId && (
                    <Link
                      to={`/villages/${selectedNode.villageId}`}
                      onClick={() => setIsGraphFullscreen(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:opacity-95"
                    >
                      <span>查看该村落完整档案</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        <section id="routes" className="anchor-section exhibit-card mt-5 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
                <Compass className="h-5 w-5 text-accent" />
                <span>跨省迁徙记录与原始出处（{routes.length} 条）</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                箭头仅表示地缘迁徙方向，不推定亲属关系；可按省份或关键词筛选，点击条目展开原始文献与出处链接。
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={routeQuery}
                onChange={(e) => {
                  setRouteQuery(e.target.value);
                  setRouteLimit(12);
                }}
                placeholder="搜迁出地/村名/朝代，如：洪洞、石壁、明初"
                className="w-full rounded-lg border border-borderc bg-canvas py-1.5 pl-9 pr-8 text-xs text-ink focus:border-accent focus:outline-none sm:text-sm"
              />
              {routeQuery && (
                <button
                  type="button"
                  onClick={() => setRouteQuery('')}
                  aria-label="清空迁徙记录搜索"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          <div className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setRouteProvince('全部');
                setRouteLimit(12);
              }}
              className={`shrink-0 rounded-full border px-2.5 py-1 font-medium transition ${
                routeProvince === '全部'
                  ? 'border-accent bg-accent text-white'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              全部（{routes.length}）
            </button>
            {routeProvinceStats.map(([prov, count]) => (
              <button
                key={prov}
                type="button"
                onClick={() => {
                  setRouteProvince(prov);
                  setRouteLimit(12);
                }}
                className={`shrink-0 rounded-full border px-2.5 py-1 transition ${
                  routeProvince === prov
                    ? 'border-accent bg-accent text-white'
                    : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                }`}
              >
                {prov.replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '')}（{count}）
              </button>
            ))}
          </div>

          <div className="mt-3.5 space-y-2.5">
            {filteredRoutes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-xs text-ink-muted">
                当前筛选下暂无匹配的迁徙记录，请切换省份或清空关键词。
              </div>
            ) : (
              filteredRoutes.slice(0, routeLimit).map(({ edge, from, to, province }) => {
                const place = (n: typeof from) =>
                  n.villageId ? (
                    <Link className="font-medium text-accent underline" to={'/villages/' + n.villageId}>
                      {n.name}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink">{n.name}</span>
                  );
                return (
                  <details
                    key={edge.source + '/' + edge.target}
                    className="group rounded-xl border border-borderc bg-canvas/60 px-3.5 py-2.5 text-sm transition open:border-accent/50 open:bg-surface"
                  >
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 leading-relaxed">
                      <span className="font-medium text-ink">
                        <span className="mr-1.5 rounded bg-surface-muted px-1.5 py-0.5 text-2xs font-normal text-ink-muted">
                          {province.replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '')}
                        </span>
                        {from.name} <span className="mx-1 text-accent">→</span> {to.name}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-2xs">
                        {edge.era && (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
                            {edge.era}
                          </span>
                        )}
                        {edge.status && (
                          <span className="rounded-full border border-borderc bg-surface px-2 py-0.5 text-ink-muted">
                            {edge.status}
                          </span>
                        )}
                      </span>
                    </summary>
                    <div className="mt-2.5 border-t border-borderc pt-2.5 text-xs leading-relaxed">
                      <p className="text-ink-muted">{edge.detail || edge.label}</p>
                      <p className="mt-1.5">
                        关联节点：{place(from)} → {place(to)}
                      </p>
                      <div className="mt-1.5">
                        出处：
                        {edge.url ? (
                          <a className="text-accent underline" href={edge.url} target="_blank" rel="noreferrer">
                            {edge.reference} ↗
                          </a>
                        ) : (
                          <span className="text-ink-muted">{edge.reference}</span>
                        )}
                      </div>
                    </div>
                  </details>
                );
              })
            )}
          </div>

          {filteredRoutes.length > routeLimit && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRouteLimit((n) => n + 24)}
                className="rounded-full border border-accent bg-surface px-4 py-1.5 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
              >
                再展开 24 条（剩余 {filteredRoutes.length - routeLimit} 条）
              </button>
              <button
                type="button"
                onClick={() => setRouteLimit(filteredRoutes.length)}
                className="rounded-full border border-borderc bg-canvas px-4 py-1.5 text-xs text-ink-muted transition hover:border-accent hover:text-accent"
              >
                展开全部 {filteredRoutes.length} 条
              </button>
            </div>
          )}
        </section>
        <FamilyTree />
        <NingduGenealogy />
        {/* 2. 全国字辈反查与跨省字辈比对中心 */}
        <section
          id="lineage-poem"
          className="anchor-section exhibit-card mt-6 rounded-2xl p-4 sm:mt-8 sm:p-6 lg:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
                <Sparkles className="h-5 w-5 text-accent" />
                <span>全国字辈反查与跨省比对</span>
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                全库已收录 <strong className="text-ink">{allVillagesWithPoem.length}</strong> 处村落字辈、
                <strong className="text-ink">{totalBranchesWithPoem}</strong> 套支脉派行（覆盖 {poemProvinceStats.length} 个省级行政区）。支持繁简体检索、连续字辈跨省比对与堂号始祖反查。
                <Link className="inline-block py-2 text-accent underline" to="/roots" state={{poem:poemQuery}}>继续寻根并生成报告 →</Link>
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={poemQuery}
                onChange={(e) => {
                  setPoemQuery(e.target.value);
                  setKinshipSourceLabel('');
                  setVillagePoemLimit(12);
                }}
                placeholder="输入自家字辈/堂号/始祖，如：必福景、三公堂"
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-9 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {poemQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPoemQuery('');
                    setKinshipSourceLabel('');
                  }}
                  aria-label="清空字辈搜索"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* 3 模式切换栏 */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-borderc pb-3 text-xs">
            <button
              type="button"
              onClick={() => setPoemTab('villages')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition ${
                poemTab === 'villages'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>村档字辈库（{filteredVillagePoems.length}）</span>
            </button>
            <button
              type="button"
              onClick={() => setPoemTab('kinship')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition ${
                poemTab === 'kinship'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>
                跨省字辈比对{query ? `（命中 ${kinshipMatches.length} 村）` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPoemTab('branches')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition ${
                poemTab === 'branches'
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" />
              <span>支脉字辈库（{matchedBranches.length}）</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCalcVillage(null);
                setCalcOpen(true);
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-accent bg-accent-soft px-3.5 py-1.5 font-semibold text-accent shadow-sm transition hover:bg-accent hover:text-white"
            >
              <Calculator className="h-3.5 w-3.5 shrink-0" />
              <span>排辈计算器 & 生成字辈卡</span>
            </button>
          </div>

          {/* 快捷派语速查 */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-ink-muted">常用字辈速查：</span>
              {['必福景', '世运登熙', '永定登科', '国泰民安', '文章华国', '光宗耀祖', '克昌厥后', '仁义礼智'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    const next = poemQuery === sample ? '' : sample;
                    setPoemQuery(next);
                    setKinshipSourceLabel('');
                    if (next) setPoemTab('kinship');
                  }}
                  className={`rounded-full border px-2.5 py-0.5 transition ${
                    poemQuery === sample
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {sample}
                </button>
              ))}
              {poemQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setPoemQuery('');
                    setKinshipSourceLabel('');
                  }}
                  className="rounded-full px-2 py-0.5 text-accent underline"
                >
                  清空
                </button>
              )}
            </div>

            {poemTab === 'branches' && !query && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWithPoem(true);
                    setShowAllBranches(false);
                  }}
                  className={`rounded-full border px-2.5 py-0.5 font-medium transition ${
                    onlyWithPoem
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-canvas text-ink hover:border-accent'
                  }`}
                >
                  仅看有字辈（{totalBranchesWithPoem}）
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOnlyWithPoem(false);
                    setShowAllBranches(false);
                  }}
                  className={`rounded-full border px-2.5 py-0.5 font-medium transition ${
                    !onlyWithPoem
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-canvas text-ink hover:border-accent'
                  }`}
                >
                  全部支脉（{lineageData.branches.length}）
                </button>
              </div>
            )}
          </div>

          {/* 模式 1：村档字辈库（282+ 村全覆盖 + 省份筛选 + 一键跨省找同宗） */}
          {poemTab === 'villages' && (
            <div className="mt-4">
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPoemProvince('全部');
                    setVillagePoemLimit(12);
                  }}
                  className={`shrink-0 rounded-full border px-2.5 py-1 font-medium transition ${
                    poemProvince === '全部'
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  全国（{allVillagesWithPoem.length}）
                </button>
                {poemProvinceStats.map(([prov, count]) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => {
                      setPoemProvince(prov);
                      setVillagePoemLimit(12);
                    }}
                    className={`shrink-0 rounded-full border px-2.5 py-1 transition ${
                      poemProvince === prov
                        ? 'border-accent bg-accent text-white'
                        : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                    }`}
                  >
                    {prov.replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '')}（{count}）
                  </button>
                ))}
              </div>

              {filteredVillagePoems.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
                  暂未在村档字辈库中匹配到「{poemQuery}」。可切换到「跨省字辈比对」按连续子串模糊比对，或缩短字数重试。
                </div>
              ) : (
                <div className="mt-4 grid gap-3.5 md:grid-cols-2">
                  {filteredVillagePoems.slice(0, villagePoemLimit).map((v) => {
                    const chars = flattenPoemChars(v.lineage.generationPoem);
                    const { hallName, shrineName } = hallEvidence(v.ancestralHall);
                    const first = generationAt(v.lineage.poemStartGeneration);
                    const start = poemIndex(chars, query);
                    const provShort = (v.regionPath?.[0] || '').replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '');
                    return (
                      <article
                        key={v.id}
                        className="flex flex-col justify-between rounded-xl border border-borderc bg-canvas/70 p-4 transition hover:border-accent/50"
                      >
                        <div>
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                className="font-serif text-base font-bold text-ink transition hover:text-accent hover:underline"
                                to={`/villages/${v.id}#sec-poem`}
                              >
                                {v.name}
                              </Link>
                              <p className="mt-0.5 text-2xs text-ink-muted">
                                {provShort} · {v.city} · {v.district} · {v.town}
                              </p>
                            </div>
                            <span className="max-w-full break-words rounded bg-surface px-2 py-0.5 text-2xs font-medium text-accent">
                              {[hallName, shrineName, first && '第' + first + '世起排'].filter(Boolean).join(' · ') || '起排世次待核'}
                            </span>
                          </div>

                          {(v.lineage?.founder || v.lineage?.generationNumber) && (
                            <p className="mt-1.5 text-2xs text-ink-muted">
                              {v.lineage?.founder ? `始祖/先祖：${v.lineage.founder}` : ''}
                              {v.lineage?.founder && v.lineage?.generationNumber ? ' · ' : ''}
                              {v.lineage?.generationNumber ? `世次：${v.lineage.generationNumber}` : ''}
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-1">
                            {chars.map((ch, i) => {
                              const hit = start >= 0 && i >= start && i < start + query.length;
                              return (
                                <span
                                  key={`${v.id}-${i}`}
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md border font-serif text-xs font-bold ${
                                    hit
                                      ? 'scale-105 border-accent bg-accent text-white shadow-sm'
                                      : 'border-borderc bg-surface text-ink'
                                  }`}
                                >
                                  {ch}
                                </span>
                              );
                            })}
                          </div>

                          {v.lineage.generationPoemNote && (
                            <p className="mt-2 text-2xs leading-relaxed text-ink-muted">
                              {v.lineage.generationPoemNote}
                            </p>
                          )}
                          <div className="mt-2.5 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                setCalcVillage(v);
                                setCalcOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-surface px-2.5 py-1 text-2xs font-medium text-accent transition hover:bg-accent hover:text-white"
                            >
                              <Calculator className="h-3 w-3 shrink-0" />
                              <span>按此村排辈 / 生成字辈卡</span>
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-2.5 text-xs">
                          <button
                            type="button"
                            onClick={() => startKinshipCompare(chars, `${provShort} ${v.name}`)}
                            className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-1 text-2xs font-medium text-accent transition hover:bg-accent hover:text-white"
                          >
                            <Users className="h-3 w-3 shrink-0" />
                            <span>以此字辈找相似村落</span>
                          </button>
                          <Link
                            to={`/villages/${v.id}#sec-poem`}
                            className="inline-flex items-center gap-1 text-2xs font-medium text-accent hover:underline"
                          >
                            <span>查看村档考证</span>
                            <ArrowRight className="h-3 w-3 shrink-0" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {filteredVillagePoems.length > villagePoemLimit && (
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => setVillagePoemLimit((n) => n + 24)}
                    className="rounded-full border border-accent bg-surface px-5 py-2 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
                  >
                    加载更多村档字辈（剩余 {filteredVillagePoems.length - villagePoemLimit} 村）
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 模式 2：跨省字辈比对 */}
          {poemTab === 'kinship' && (
            <div className="mt-4">
              {!query ? (
                <div className="rounded-xl border border-dashed border-borderc bg-canvas/80 p-6 text-center">
                  <Users className="mx-auto h-7 w-7 text-accent/70" />
                  <p className="mt-2 font-serif text-sm font-bold text-ink">输入您家族的 2 个及以上连续辈分字，自动比对全国 34 省温氏村落</p>
                  <p className="mt-1 text-xs text-ink-muted">
                    也支持输入堂号/开基祖（如「三公堂」「六龙堂」「温九郎」），或点击上方常用字辈、任意村落的「以此字辈找相似村落」。
                  </p>
                </div>
              ) : kinshipMatches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
                  暂未在全库 {allVillagesWithPoem.length} 处村档字辈中发现与「{poemQuery}」连续重合的记录。建议尝试拆分输入核心 2-4 字。
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 跨省分布摘要 */}
                  <div className="rounded-xl border border-accent/30 bg-accent-soft/50 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-ink">
                        {kinshipSourceLabel ? `以「${kinshipSourceLabel}」字辈跨省比对：` : `检索「${poemQuery}」：`}
                        共命中 <strong className="text-accent">{kinshipProvinceSummary.length} 个省区</strong>、
                        <strong className="text-accent">{kinshipMatches.length} 座村落</strong>
                      </span>
                      <span className="text-2xs text-ink-muted">
                        注：字辈或堂号重合仅作寻根核谱线索，不等同于已证实同宗世系
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {kinshipProvinceSummary.map(([prov, count]) => (
                        <span
                          key={prov}
                          className="rounded-full border border-accent/30 bg-surface px-2.5 py-0.5 text-2xs font-medium text-ink"
                        >
                          {prov.replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '')}（{count}）
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 比对结果列表 */}
                  <div className="grid gap-3.5 md:grid-cols-2">
                    {kinshipMatches.slice(0, 36).map(({ village: v, exactIndex, runs, hallOrFounderHit }) => {
                      const chars = flattenPoemChars(v.lineage.generationPoem);
                      const { hallName, shrineName } = hallEvidence(v.ancestralHall);
                      const highlightIndices = new Set<number>();
                      for (const r of runs) {
                        for (let k = r.indexInB; k < r.indexInB + r.length; k++) highlightIndices.add(k);
                      }
                      const provShort = (v.regionPath?.[0] || '').replace(/省|市|壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区/g, '');
                      return (
                        <article key={v.id} className="rounded-xl border border-borderc bg-canvas/70 p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <Link
                                to={`/villages/${v.id}#sec-poem`}
                                className="font-serif text-base font-bold text-ink transition hover:text-accent hover:underline"
                              >
                                {v.name}
                              </Link>
                              <p className="mt-0.5 text-2xs text-ink-muted">
                                {provShort} · {v.city} · {v.district} · {v.town}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent">
                              {exactIndex >= 0
                                ? `整段命中 · 第${exactIndex + 1}字起`
                                : runs.length > 0
                                  ? `连续重合 ${runs[0].length} 字：${runs.slice(0, 2).map((r) => r.text).join('、')}`
                                  : hallOrFounderHit
                                    ? '堂号/始祖命中'
                                    : '相关线索'}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap gap-1">
                            {chars.map((ch, idx) => (
                              <span
                                key={`${v.id}-k-${idx}`}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-md border font-serif text-xs font-bold ${
                                  highlightIndices.has(idx)
                                    ? 'scale-105 border-accent bg-accent text-white shadow-sm'
                                    : 'border-borderc bg-surface text-ink'
                                }`}
                              >
                                {ch}
                              </span>
                            ))}
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-2xs text-ink-muted">
                            <span>
                              {[hallName && '堂号：' + hallName, shrineName && '宗祠：' + shrineName, v.lineage?.founder && '先祖：' + v.lineage.founder].filter(Boolean).join(' · ')}
                            </span>
                            <Link
                              to={`/villages/${v.id}#sec-poem`}
                              className="inline-flex items-center gap-0.5 font-medium text-accent hover:underline"
                            >
                              <span>查详情</span>
                              <ArrowRight className="h-3 w-3 shrink-0" />
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 模式 3：支脉字辈库 */}
          {poemTab === 'branches' && (
            <div className="mt-5 space-y-4 sm:mt-6 sm:space-y-5">
              {matchedBranches.length === 0 ? (
                <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
                  暂未在支脉字辈库中匹配到「{poemQuery}」。可切换到「村档字辈库」或「跨省字辈比对」。
                </div>
              ) : (
                displayedBranches.map((branch) => {
                  const bPoem = branch.generationPoem || [];
                  const start = poemIndex(bPoem, query);
                  const relatedVillages = villages.filter(
                    (v) =>
                      v.lineage.branchId === branch.id &&
                      (!query || poemIndex(flattenPoemChars(v.lineage.generationPoem), query) >= 0)
                  );
                  return (
                    <div
                      key={branch.id}
                      className="rounded-xl border border-borderc bg-canvas/70 p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: branch.color }}
                          />
                          <h3 className="font-serif text-base font-bold text-ink sm:text-lg">
                            {branch.name}
                            {query && (start >= 0 ? ' · 派行第' + (start + 1) + '字起' : ' · 关联匹配')}
                          </h3>
                        </div>
                        <span className="rounded bg-surface px-2.5 py-0.5 text-xs font-medium text-accent">
                          堂号：{hallEvidence(branch).hallName || '待核'}
                        </span>
                      </div>

                      <p className="mt-2 text-xs font-medium text-accent-secondary">
                        迁徙路径：{branch.originRoute}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{branch.summary}</p>
                      <p className="mt-1 text-xs text-ink">
                        <span className="text-ink-muted">起算基准祖：</span>
                        {branch.baseAncestor}
                      </p>

                      {bPoem.length > 0 ? (
                        <div className="mt-4">
                          <div className="flex flex-wrap gap-1.5">
                            {bPoem.map((ch, idx) => {
                              const hit = start >= 0 && idx >= start && idx < start + query.length;
                              return (
                                <span
                                  key={`${branch.id}-${ch}-${idx}`}
                                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-serif text-xs font-bold transition sm:h-9 sm:w-9 sm:text-sm ${
                                    hit
                                      ? 'scale-105 border-accent bg-accent text-white shadow'
                                      : 'border-borderc bg-surface text-ink'
                                  }`}
                                >
                                  {ch}
                                </span>
                              );
                            })}
                          </div>
                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-2xs text-ink-muted">{branch.poemSourceNote}</p>
                            <button
                              type="button"
                              onClick={() => startKinshipCompare(bPoem, branch.name)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-2xs font-medium text-accent transition hover:bg-accent hover:text-white"
                            >
                              <Users className="h-3 w-3 shrink-0" />
                              <span>跨省比对字辈</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-xs italic text-ink-muted">{branch.poemSourceNote}</p>
                      )}

                      {relatedVillages.length > 0 && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-borderc pt-3 text-xs">
                          <span className="text-ink-muted">
                            关联村落（{relatedVillages.length}）：
                          </span>
                          {relatedVillages.slice(0, 10).map((v) => (
                            <Link
                              key={v.id}
                              to={`/villages/${v.id}`}
                              className="rounded-full border border-borderc bg-surface px-2.5 py-0.5 font-medium text-ink transition hover:border-accent hover:text-accent"
                            >
                              {v.name}
                            </Link>
                          ))}
                          {relatedVillages.length > 10 && (
                            <Link
                              to={`/villages?branch=${encodeURIComponent(branch.id)}`}
                              className="inline-flex items-center gap-0.5 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 font-medium text-accent transition hover:bg-accent hover:text-white"
                            >
                              <span>查看全部 {relatedVillages.length} 处 →</span>
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              {!query && matchedBranches.length > 12 && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllBranches((v) => !v)}
                    className="rounded-full border border-accent bg-surface px-5 py-2 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
                  >
                    {showAllBranches
                      ? '收起至前 12 条支脉'
                      : `展开查看其余 ${matchedBranches.length - 12} 条支脉（共 ${matchedBranches.length} 条）`}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. 宗族文化白话小词典展区 */}
        <section
          id="lineage-glossary"
          className="anchor-section exhibit-card mt-6 rounded-2xl p-4 sm:mt-8 sm:p-6 lg:p-7"
        >
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
            <BookOpen className="h-5 w-5 text-accent" />
            <span>宗族与族谱常用词白话小词典</span>
          </h2>
          <div className="mt-4 grid gap-3.5 sm:mt-5 sm:gap-4 md:grid-cols-2">
            {historyData.glossary.map((g) => (
              <div key={g.term} className="rounded-xl border border-borderc bg-canvas/70 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-serif text-base font-bold text-ink">{g.term}</h3>
                  {g.pinyin && <span className="text-xs text-ink-muted">{g.pinyin}</span>}
                </div>
                <p className="mt-1 text-xs font-medium text-accent">{g.shortDef}</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{g.plainDetail}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {graphExportOpen && (
        <Suspense fallback={null}>
          <GraphExportModal
            open={graphExportOpen}
            onClose={() => setGraphExportOpen(false)}
            title={`全国温氏迁徙与村落关系图谱 · ${migrationScopeLabel}`}
            subtitle={`${visibleNodes.length} 个节点 / ${visibleEdges.length} 条连线`}
            fileName={`温氏迁徙关系图谱-${migrationScopeLabel}`}
            shareUrl={
              typeof window !== 'undefined'
                ? `${window.location.origin}/lineage#lineage-graph`
                : undefined
            }
            renderPng={renderMigrationGraphPng}
          />
        </Suspense>
      )}

      {calcOpen && (
        <Suspense fallback={null}>
          <GenerationCalculatorModal
            open={calcOpen}
            onClose={() => setCalcOpen(false)}
            initialVillage={calcVillage}
          />
        </Suspense>
      )}
    </div>
  );
};
