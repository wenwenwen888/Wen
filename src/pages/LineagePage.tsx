import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as echarts from 'echarts';
import { BookOpen, GitBranch, Lock, Move, Search, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LineagePage: React.FC = () => {
  const { lineageData, villages, historyData, theme } = useApp();
  const navigate = useNavigate();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [poemQuery, setPoemQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [graphRoamEnabled, setGraphRoamEnabled] = useState(false);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const chart = echarts.init(chartContainerRef.current);
    const isMuseum = theme === 'museum';
    const isSmall = typeof window !== 'undefined' && window.innerWidth < 640;

    const categories = [
      { name: '发源地', itemStyle: { color: '#9A3328' } },
      { name: '中转祖地', itemStyle: { color: '#B37A2D' } },
      { name: '广东枢纽', itemStyle: { color: '#385B7C' } },
      { name: '清远支脉/村落', itemStyle: { color: isMuseum ? '#1D5456' : '#2F6F5E' } },
    ];
    const catIndexMap: Record<string, number> = {
      发源地: 0,
      中转祖地: 1,
      广东枢纽: 2,
      '清远支脉/村落': 3,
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
          roam: graphRoamEnabled,
          draggable: graphRoamEnabled,
          categories,
          force: {
            repulsion: isSmall ? 260 : 440,
            edgeLength: isSmall ? [65, 115] : [95, 165],
            gravity: 0.1,
          },
          edgeSymbol: ['circle', 'arrow'],
          edgeSymbolSize: [4, 9],
          edgeLabel: {
            show: !isSmall,
            fontSize: 10,
            color: isMuseum ? '#5a6468' : '#665a4c',
            formatter: (params: unknown) => {
              const p = params as { data?: { labelText?: string } };
              return p.data?.labelText || '';
            },
          },
          label: {
            show: true,
            position: 'bottom',
            fontSize: isSmall ? 10 : 11,
            fontWeight: 600,
            color: isMuseum ? '#1a2326' : '#231d17',
          },
          lineStyle: {
            color: isMuseum ? '#8CA2A4' : '#B59B7C',
            width: 1.6,
            curveness: 0.14,
          },
          emphasis: {
            focus: 'adjacency',
            lineStyle: { width: 3 },
          },
          data: lineageData.graphNodes.map((n) => ({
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
                    ? 18
                    : 24
                  : isSmall
                    ? 22
                    : 28,
            era: n.era,
            description: n.description,
            villageId: n.villageId,
          })),
          links: lineageData.graphEdges.map((e) => ({
            source: e.source,
            target: e.target,
            labelText: e.label,
            era: e.era,
          })),
        },
      ],
    };

    chart.setOption(option);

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

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
    };
  }, [lineageData, theme, graphRoamEnabled, navigate]);

  const cleanedQueryChars = useMemo(
    () =>
      Array.from(
        new Set(
          poemQuery
            .replace(/\s+/g, '')
            .split('')
            .filter(Boolean)
        )
      ),
    [poemQuery]
  );

  const matchedBranches = useMemo(() => {
    if (cleanedQueryChars.length === 0) return lineageData.branches;
    return lineageData.branches.filter((b) => {
      const joined = b.generationPoem.join('');
      return cleanedQueryChars.some((ch) => joined.includes(ch));
    });
  }, [lineageData.branches, cleanedQueryChars]);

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
          直观理清“河南温县 → 山西太原 → 闽赣中转 → 广东新丰/嘉应州/珠玑巷 → 清远诸村”的血缘联系，并可按家族字辈反查所属支脉。
        </p>

        {/* 1. ECharts 迁徙关系网络图 */}
        <section
          id="lineage-graph"
          className="anchor-section exhibit-card mt-5 overflow-hidden rounded-2xl sm:mt-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-4 py-3 sm:px-5">
            <div>
              <h2 className="font-serif text-sm font-bold text-ink sm:text-base">
                温氏南迁入清远脉络关系图
              </h2>
              <p className="text-[11px] text-ink-muted">
                点击清远村落节点直达档案；默认“滑页优先”防手机滑动冲突，点右侧可解锁拖拽缩放
              </p>
            </div>
            <div className="flex items-center gap-2">
              {selectedNode && (
                <span className="hidden rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent sm:inline-flex">
                  {selectedNode.name}（{selectedNode.era}）
                </span>
              )}
              <button
                type="button"
                onClick={() => setGraphRoamEnabled((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                  graphRoamEnabled
                    ? 'border-accent bg-accent text-white'
                    : 'border-borderc bg-surface text-ink hover:border-accent'
                }`}
              >
                {graphRoamEnabled ? <Move className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                <span>{graphRoamEnabled ? '图谱拖动中' : '滑页优先'}</span>
              </button>
            </div>
          </div>
          <div
            ref={chartContainerRef}
            style={{ touchAction: graphRoamEnabled ? 'none' : 'pan-y' }}
            className="h-[360px] w-full sm:h-[480px]"
          />
        </section>

        {/* 2. 字辈反查工具 */}
        <section
          id="lineage-poem"
          className="anchor-section exhibit-card mt-6 rounded-2xl p-4 sm:mt-8 sm:p-6 lg:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink sm:text-xl">
                <Sparkles className="h-5 w-5 text-accent" />
                <span>辈分排序（字辈）对照与反查工具</span>
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                输入自家记住的 2~4 个辈分字（如“必福景”、“清远长安”、“超光奕世”），系统自动高亮匹配支脉与清远村落
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={poemQuery}
                onChange={(e) => setPoemQuery(e.target.value)}
                placeholder="输入辈分字，如：必福景 / 清远长安"
                className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 space-y-4 sm:mt-6 sm:space-y-5">
            {matchedBranches.length === 0 ? (
              <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
                暂未在清远首批字辈库中匹配到「{poemQuery}」。你可以前往“本地录入编辑”补充自家字辈。
              </div>
            ) : (
              matchedBranches.map((branch) => {
                const relatedVillages = villages.filter((v) => v.lineage.branchId === branch.id);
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
                            const hit = cleanedQueryChars.includes(ch);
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
                          关联清远村落（{relatedVillages.length}）：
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
