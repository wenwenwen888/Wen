import { NingduGenealogy } from '../components/NingduGenealogy';
import { FamilyTree } from '../components/FamilyTree';
import { normalizeText, poemIndex } from '../search.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as echarts from 'echarts';
import {
  ArrowRight,
  BookOpen,
  GitBranch,
  Lock,
  Maximize2,
  Minimize2,
  Move,
  RotateCcw,
  Search,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LineagePage: React.FC = () => {
  const { lineageData, villages, historyData, theme } = useApp();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [poemQuery, setPoemQuery] = useState('');
  const [onlyWithPoem, setOnlyWithPoem] = useState(true);
  const [showAllBranches, setShowAllBranches] = useState(false);
  const [graphScope, setGraphScope] = useState<'national' | 'guangdong' | 'all'>('national');
  const [nodeSearch, setNodeSearch] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [graphRoamEnabled, setGraphRoamEnabled] = useState(false);
  const [isGraphFullscreen, setIsGraphFullscreen] = useState(false);
  const graph = useRef<echarts.ECharts | null>(null);
  const [zoom, setZoom] = useState(100);
  const isTouchDevice =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768);

  const { visibleNodes, visibleEdges } = useMemo(() => {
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
    return { visibleNodes: nodes, visibleEdges: edges };
  }, [lineageData, graphScope]);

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
    setZoom(Math.round(next * 100));
  }, []);

  const focusNodeOnGraph = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      const inCurrent = visibleNodes.some((n) => n.id === nodeId);
      if (!inCurrent) {
        setGraphScope('all');
        return;
      }
      const chart = graph.current;
      if (!chart) return;
      const dataIndex = visibleNodes.findIndex((n) => n.id === nodeId);
      if (dataIndex >= 0) {
        chart.dispatchAction({ type: 'downplay', seriesIndex: 0 });
        chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex });
        chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex });
      }
    },
    [visibleNodes]
  );

  // 全屏时锁定背景滚动并支持 ESC 键退出，同时触发图谱自适应尺寸
  useEffect(() => {
    if (!isGraphFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsGraphFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => graph.current?.resize(), 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
      window.setTimeout(() => graph.current?.resize(), 60);
    };
  }, [isGraphFullscreen]);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const chart = echarts.init(chartContainerRef.current);
    graph.current = chart;
    setZoom(100);
    const isMuseum = theme === 'museum';
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;

    const categories = [
      { name: '发源地', itemStyle: { color: '#9A3328' } },
      { name: '中转祖地', itemStyle: { color: '#B37A2D' } },
      { name: '广东枢纽', itemStyle: { color: '#385B7C' } },
      { name: '清远支脉/村落', itemStyle: { color: isMuseum ? '#1D5456' : '#2F6F5E' } },
      { name: '全国迁徙记录', itemStyle: { color: '#685593' } },
      { name: '广东其他地市村落', itemStyle: { color: '#C86D3B' } },
    ];
    const catIndexMap: Record<string, number> = {
      发源地: 0,
      中转祖地: 1,
      广东枢纽: 2,
      '清远支脉/村落': 3,
      全国迁徙记录: 4,
      广东其他地市村落: 5,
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
        textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 11 },
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: false,
          draggable: false,
          scaleLimit: { min: 0.45, max: 4.5 },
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
            fontSize: 10,
            color: isMuseum ? '#5a6468' : '#665a4c',
            formatter: (params: unknown) => {
              const p = params as { data?: { labelText?: string } };
              return p.data?.labelText || '';
            },
          },
          label: {
            show: !(isSmall && visibleNodes.length > 150),
            position: 'bottom',
            fontSize: isSmall ? 9.5 : 10.5,
            fontWeight: 600,
            color: isMuseum ? '#1a2326' : '#231d17',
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
            symbolSize:
              n.category === '发源地'
                ? isSmall
                  ? 26
                  : 34
                : n.category === '清远支脉/村落'
                  ? isSmall
                    ? 16
                    : 22
                  : isSmall
                    ? 19
                    : 24,
            era: n.era,
            description: n.description,
            villageId: n.villageId,
          })),
          links: visibleEdges.map((e) => ({
            source: e.source,
            target: e.target,
            labelText: e.label + (e.status ? ' · ' + e.status : ''),
            lineStyle: { type: e.status === '已核原文' ? 'solid' : 'dashed', opacity: e.status ? 0.95 : 0.55 },
            era: e.era,
          })),
        },
      ],
    };

    chart.setOption(option);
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
        // 单击仅选中节点并弹出底部详情与上下游导航卡，避免拖动或探索时误跳转
        setSelectedNodeId(p.data.id);
      }
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartContainerRef.current);
    return () => {
      observer.disconnect();
      graph.current = null;
      chart.dispose();
    };
  }, [visibleNodes, visibleEdges, theme]);

  // 全屏或主动解锁时开启完整缩放+拖动；非全屏时 PC 端默认支持鼠标平移画布（不锁滚轮），移动端默认滑页优先防误触
  const effectiveRoam: boolean | 'move' = isGraphFullscreen || graphRoamEnabled
    ? true
    : isTouchDevice
      ? false
      : 'move';

  useEffect(() => {
    graph.current?.setOption({ series: [{ roam: effectiveRoam, draggable: false }] });
  }, [visibleNodes, visibleEdges, theme, effectiveRoam]);

  const query = normalizeText(poemQuery);
  const totalBranchesWithPoem = useMemo(
    () => lineageData.branches.filter((b) => b.generationPoem.length > 0).length,
    [lineageData.branches]
  );
  const villagePoems = villages.filter(v =>
    !v.lineage.branchId && v.lineage.generationPoem?.length &&
    (!query || poemIndex(v.lineage.generationPoem, query) >= 0)
  );
  const matchedBranches = lineageData.branches.filter(b => {
    if (query) {
      return (
        poemIndex(b.generationPoem, query) >= 0 ||
        villages.some(v => v.lineage.branchId === b.id && poemIndex(v.lineage.generationPoem, query) >= 0)
      );
    }
    return onlyWithPoem ? b.generationPoem.length > 0 : true;
  });
  const displayedBranches = query || showAllBranches ? matchedBranches : matchedBranches.slice(0, 18);

  const routeNodes = useMemo(
    () => new Map(lineageData.graphNodes.map((n) => [n.id, n])),
    [lineageData.graphNodes]
  );
  const routes = lineageData.graphEdges.filter(edge => edge.reference);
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
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px] sm:text-xs">
            {[
              { href: '#lineage-graph', label: '迁徙图谱' },
              { href: '#routes', label: '迁徙出处' },
              { href: '#family', label: '人物世系' },
              { href: '#ningdu', label: '宁都四房' },
              { href: '#lineage-poem', label: '字辈反查' },
              { href: '#lineage-glossary', label: '白话词典' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full border border-borderc bg-canvas px-3 py-1 font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 pt-5 sm:px-6 sm:pt-7">
        <h1 className="font-serif text-xl font-bold text-ink sm:text-3xl">
          温氏迁徙脉络图谱与辈分字辈反查
        </h1>
        <p className="mt-1.5 text-xs text-ink-muted sm:text-sm">
          图谱保留旧档迁徙假说，连线和字辈匹配仅供寻根比对。各项核实范围见村落详情。
        </p>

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
              <p className="text-[11px] text-ink-muted">
                当前 {visibleNodes.length} 节点 / {visibleEdges.length} 连线 ·{' '}
                {isGraphFullscreen
                  ? '全屏自由操作：单指/鼠标拖动画布，双指/滚轮缩放，点击节点查上下游'
                  : isTouchDevice
                    ? '点右侧「全屏操作」即可顺滑单指拖动与双指缩放'
                    : '鼠标可直接拖动画布，点「全屏操作」可沉浸缩放探索'}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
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

              {!isGraphFullscreen && (
                <button
                  type="button"
                  aria-pressed={graphRoamEnabled}
                  onClick={() => setGraphRoamEnabled((v) => !v)}
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                    graphRoamEnabled
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink hover:border-accent'
                  }`}
                  title={graphRoamEnabled ? '锁定缩放手势，恢复页面顺滑滚动' : '解锁单指/滚轮自由缩放'}
                >
                  {graphRoamEnabled ? (
                    <Move className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="whitespace-nowrap">
                    {graphRoamEnabled ? '手势已开' : isTouchDevice ? '拖图' : '滚轮缩放'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsGraphFullscreen((v) => !v)}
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
                  { id: 'national', label: '全国主干与跨省脉络' },
                  { id: 'guangdong', label: '广东与清远详图' },
                  { id: 'all', label: `全部节点（${lineageData.graphNodes.length}）` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGraphScope(tab.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                    graphScope === tab.id
                      ? 'border-accent bg-accent text-white'
                      : 'border-borderc bg-surface text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={nodeSearch}
                onChange={(e) => setNodeSearch(e.target.value)}
                placeholder="速查节点（如：温峤/宁都/台湾）"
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
              <div className="absolute inset-x-2.5 bottom-2.5 z-20 mx-auto max-w-2xl rounded-xl border border-borderc bg-surface/95 p-3 shadow-lg backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-sm font-bold text-ink sm:text-base">
                        {selectedNode.name}
                      </h3>
                      {selectedNode.era && (
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                          {selectedNode.era}
                        </span>
                      )}
                      <span className="rounded-full border border-borderc bg-canvas px-2 py-0.5 text-[10px] text-ink-muted">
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
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="关闭节点详情"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-ink"
                  >
                    <X className="h-4 w-4 shrink-0" />
                  </button>
                </div>

                {(selectedUpstream.length > 0 || selectedDownstream.length > 0) && (
                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-borderc pt-2 text-[11px]">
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

                {selectedNode.villageId && (
                  <div className="mt-2.5 flex justify-end">
                    <Link
                      to={`/villages/${selectedNode.villageId}`}
                      onClick={() => setIsGraphFullscreen(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:opacity-95"
                    >
                      <span>查看该村落完整档案</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        <section id="routes" className="anchor-section exhibit-card mt-5 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-xl font-bold text-ink">迁徙记录与出处（{routes.length} 条）</h2>
            <span className="text-xs text-ink-muted">实线为公开村情明载，虚线为二手/口述/待核</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
            箭头仅表示地缘迁徙方向，不推定亲属关系；点击条目可展开详情与原始出处。
          </p>
          <div className="mt-4 space-y-2.5">
            {routes.map(edge => {
              const from = routeNodes.get(edge.source)!;
              const to = routeNodes.get(edge.target)!;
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
                      {from.name} <span className="mx-1 text-accent">→</span> {to.name}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px]">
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
            })}
          </div>
        </section>
        <FamilyTree />
        <NingduGenealogy />
        {/* 2. 字辈反查工具 */}
        <section
          id="lineage-poem"
          className="anchor-section exhibit-card mt-6 rounded-2xl p-4 sm:mt-8 sm:p-6 lg:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
                <Sparkles className="h-5 w-5 text-accent" />
                <span>全国跨省辈分排序（字辈）对照与反查库</span>
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                全库已整理 {lineageData.branches.length} 条支脉（含 {totalBranchesWithPoem} 套公开支脉字辈及 {villagePoems.length} 处独立村档派行）。输入连续字辈按原顺序查找，单字命中仅供参考。
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={poemQuery}
                onChange={(e) => setPoemQuery(e.target.value)}
                placeholder="输入辈分字，如：必福景 / 世运登熙 / 永定登科"
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-9 text-sm text-ink focus:border-accent focus:outline-none"
              />
              {poemQuery && (
                <button
                  type="button"
                  onClick={() => setPoemQuery('')}
                  aria-label="清空字辈搜索"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-ink-muted">跨省常用派语速查：</span>
              {['必福景', '世运登熙', '永定登科', '崇仁承祖训', '文明开景运', '玉秀文凤冠'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPoemQuery(poemQuery === sample ? '' : sample)}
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
                  onClick={() => setPoemQuery('')}
                  className="rounded-full px-2 py-0.5 text-accent underline"
                >
                  清空
                </button>
              )}
            </div>
            {!query && (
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

          <div className="mt-5 space-y-4 sm:mt-6 sm:space-y-5">
            {villagePoems.map(v => {
              const chars = v.lineage.generationPoem!;
              const start = poemIndex(chars, query);
              return (
                <article key={v.id} className="rounded-xl border border-borderc bg-canvas p-4">
                  <Link className="font-medium text-accent hover:underline" to={`/villages/${v.id}#sec-poem`}>{v.name} · 村档派行</Link>
                  <p className="my-2 font-serif text-lg tracking-widest">
                    {chars.map((ch, i) => start >= 0 && i >= start && i < start + query.length
                      ? <mark key={i} className="bg-amber-200 text-stone-900">{ch}</mark> : ch)}
                  </p>
                  <small className="text-ink-muted">{v.lineage.generationPoemNote}</small>
                </article>
              );
            })}
            {matchedBranches.length === 0 && villagePoems.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
                暂未在温氏字辈库中匹配到「{poemQuery}」。可缩短字数后重试。
              </div>
            ) : (
              displayedBranches.map((branch) => {
                const start = poemIndex(branch.generationPoem, query);
              const relatedVillages = villages.filter(v => v.lineage.branchId === branch.id &&
                (!query || poemIndex(v.lineage.generationPoem, query) >= 0));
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
                          {branch.name}{query && (start >= 0 ? ' · 派行第' + (start + 1) + '字起' : ' · 仅村档匹配')}
                        </h3>
                      </div>
                      <span className="rounded bg-surface px-2.5 py-0.5 text-xs font-medium text-accent">
                        堂号：{branch.hallName}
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

                    {branch.generationPoem.length > 0 ? (
                      <div className="mt-4">
                        <div className="flex flex-wrap gap-1.5">
                          {branch.generationPoem.map((ch, idx) => {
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
                        <p className="mt-2 text-[11px] text-ink-muted">{branch.poemSourceNote}</p>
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
            {!query && matchedBranches.length > 18 && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setShowAllBranches((v) => !v)}
                  className="rounded-full border border-accent bg-surface px-5 py-2 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
                >
                  {showAllBranches
                    ? '收起至前 18 条支脉'
                    : `展开查看其余 ${matchedBranches.length - 18} 条支脉（共 ${matchedBranches.length} 条）`}
                </button>
              </div>
            )}
          </div>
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
    </div>
  );
};
