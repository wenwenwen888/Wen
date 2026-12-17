import { NingduGenealogy } from '../components/NingduGenealogy';
import { FamilyTree } from '../components/FamilyTree';
import { normalizeText, poemIndex } from '../search.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as echarts from 'echarts';
import { BookOpen, GitBranch, Lock, Move, Search, Sparkles, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LineagePage: React.FC = () => {
  const { lineageData, villages, historyData, theme } = useApp();
  const navigate = useNavigate();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [poemQuery, setPoemQuery] = useState('');
  const [onlyWithPoem, setOnlyWithPoem] = useState(true);
  const [showAllBranches, setShowAllBranches] = useState(false);
  const [graphScope, setGraphScope] = useState<'national' | 'guangdong' | 'all'>('national');
  const [nodeSearch, setNodeSearch] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [graphRoamEnabled, setGraphRoamEnabled] = useState(false);
  const graph = useRef<echarts.ECharts | null>(null);
  const [zoom, setZoom] = useState(100);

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
  const changeZoom = (factor?: number) => {
    const chart = graph.current;
    if (!chart) return;
    const current = (chart.getOption().series as echarts.GraphSeriesOption[])[0].zoom ?? 1;
    const next = factor ? Math.max(0.5, Math.min(4, current * factor)) : 1;
    chart.setOption({ series: [{ zoom: next, ...(!factor && { center: null }) }] });
    setZoom(Math.round(next * 100));
  };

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
                ${p.data.villageId ? '<div style="margin-top:5px;color:#8ED6D6;font-size:11px">点击节点直达该村落档案 →</div>' : ''}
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
          scaleLimit: { min: 0.5, max: 4 },
          categories,
          force: {
            repulsion: isSmall ? 260 : visibleNodes.length > 180 ? 340 : 460,
            edgeLength: isSmall ? [60, 110] : visibleNodes.length > 180 ? [80, 145] : [95, 165],
            gravity: visibleNodes.length > 180 ? 0.14 : 0.1,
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
      if (p.dataType === 'node' && p.data) {
        setSelectedNodeId(p.data.id || null);
        if (p.data.villageId) {
          navigate(`/villages/${p.data.villageId}`);
        }
      }
    });

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartContainerRef.current);
    return () => {
      observer.disconnect();
      graph.current = null;
      chart.dispose();
    };
  }, [visibleNodes, visibleEdges, theme, navigate]);

  useEffect(() => {
    graph.current?.setOption({ series: [{ roam: graphRoamEnabled, draggable: graphRoamEnabled }] });
  }, [visibleNodes, visibleEdges, theme, graphRoamEnabled, navigate]);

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

  const routeNodes = new Map(lineageData.graphNodes.map(n => [n.id,n]));
  const routes = lineageData.graphEdges.filter(edge => edge.reference);
  const selectedNode = lineageData.graphNodes.find((n) => n.id === selectedNodeId);

  return (
    <div className="pb-10">
      {/* 下滑吸顶：迁徙与字辈模块标题栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-1.5 font-serif text-xs font-bold text-ink sm:text-sm">
            <GitBranch className="h-4 w-4 shrink-0 text-accent" />
            <span>迁徙脉络与字辈反查</span>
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

        {/* 1. ECharts 迁徙关系网络图 */}
        <section
          id="lineage-graph"
          className="anchor-section exhibit-card mt-5 overflow-hidden rounded-2xl sm:mt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-4 py-3 sm:px-5">
            <div>
              <h2 className="font-serif text-sm font-bold text-ink sm:text-base">
                温氏全国迁徙与村落关系图
              </h2>
              <p className="text-[11px] text-ink-muted">
                当前展示 {visibleNodes.length} 个节点 / {visibleEdges.length} 条连线（全库共 {lineageData.graphNodes.length} 节点）。点村落节点直达档案，悬停连线查看朝代与出处。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {selectedNode && (
                <span className="hidden rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent sm:inline-flex">
                  {selectedNode.name}（{selectedNode.era}）
                </span>
              )}
              <div className="inline-flex items-center rounded-lg border border-borderc bg-surface text-accent">
                <button type="button" className="p-2.5 disabled:opacity-40" aria-label="缩小关系图" disabled={zoom <= 50} onClick={() => changeZoom(0.8)}><ZoomOut size={17} /></button>
                <output className="w-12 text-center text-xs tabular-nums">{zoom}%</output>
                <button type="button" className="p-2.5 disabled:opacity-40" aria-label="放大关系图" disabled={zoom >= 400} onClick={() => changeZoom(1.25)}><ZoomIn size={17} /></button>
                <button type="button" className="border-l border-borderc p-2.5" aria-label="重置关系图" onClick={() => changeZoom()}><RotateCcw size={16} /></button>
              </div>
              <button
                type="button"
                aria-pressed={graphRoamEnabled}
                onClick={() => setGraphRoamEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  graphRoamEnabled
                    ? 'border-accent bg-accent text-white'
                    : 'border-borderc bg-surface text-ink hover:border-accent'
                }`}
              >
                {graphRoamEnabled ? <Move className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                <span>{graphRoamEnabled ? '锁定手势' : '解锁手势'}</span>
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-canvas/60 px-4 py-2.5 sm:px-5">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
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
                  className={`rounded-full border px-3 py-1 font-medium transition ${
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
                placeholder="速查图谱节点（如：温峤/宁都/台湾）"
                className="w-full rounded-lg border border-borderc bg-surface py-1.5 pl-8 pr-3 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>
          {matchedGraphNodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-borderc bg-accent-soft/40 px-4 py-2 text-xs sm:px-5">
              <span className="text-ink-muted">命中节点：</span>
              {matchedGraphNodes.map((n) =>
                n.villageId ? (
                  <Link
                    key={n.id}
                    to={`/villages/${n.villageId}`}
                    className="rounded-full border border-accent/30 bg-surface px-2.5 py-0.5 font-medium text-accent hover:bg-accent hover:text-white"
                  >
                    {n.name} →
                  </Link>
                ) : (
                  <span
                    key={n.id}
                    className="rounded-full border border-borderc bg-surface px-2.5 py-0.5 text-ink"
                  >
                    {n.name}（{n.era}）
                  </span>
                )
              )}
            </div>
          )}
          <div
            ref={chartContainerRef}
            style={{ touchAction: graphRoamEnabled ? 'none' : 'pan-y' }}
            className="h-[380px] w-full sm:h-[520px]"
          />
        </section>

        <section id="routes" className="anchor-section exhibit-card mt-5 rounded-2xl p-4 sm:p-6">
          <h2 className="font-serif text-xl font-bold">迁徙记录与出处</h2>
          <p className="my-2 text-sm text-ink-muted">图中实线表示公开村情有明确记载，虚线为二手资料、口述或待核路线。箭头仅表示迁徙方向，不推定亲属关系。</p>
          {routes.map(edge=>{
            const from=routeNodes.get(edge.source)!
            const to=routeNodes.get(edge.target)!
            const place=(n:typeof from)=>n.villageId ? <Link className="text-accent underline" to={'/villages/'+n.villageId}>{n.name}</Link> : n.name
            return <details key={edge.source+'/'+edge.target} className="border-t border-borderc py-3 text-sm">
              <summary className="cursor-pointer leading-relaxed">
                <span className="text-accent-secondary">{edge.era} · {edge.status}</span>
                <span className="mt-1 block font-medium">{from.name} → {to.name}</span>
              </summary>
              <p className="my-2 text-ink-muted">{edge.detail || edge.label}</p>
              <p className="my-2">{place(from)} → {place(to)}</p>
              {edge.url ? <a className="text-accent underline" href={edge.url} target="_blank" rel="noreferrer">{edge.reference} ↗</a> : edge.reference}
            </details>
          })}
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
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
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
                        {relatedVillages.map((v) => (
                          <Link
                            key={v.id}
                            to={`/villages/${v.id}`}
                            className="rounded-full border border-borderc bg-surface px-2.5 py-0.5 font-medium text-ink transition hover:border-accent hover:text-accent"
                          >
                            {v.name}
                          </Link>
                        ))}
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
