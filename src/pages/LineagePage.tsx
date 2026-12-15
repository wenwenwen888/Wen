import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as echarts from 'echarts';
import { BookOpen, GitBranch, Search, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const LineagePage: React.FC = () => {
  const { lineageData, villages, historyData, theme } = useApp();
  const navigate = useNavigate();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [poemQuery, setPoemQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;
    const chart = echarts.init(chartContainerRef.current);
    const isMuseum = theme === 'museum';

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
              <div style="max-width:260px;white-space:normal">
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
        top: 8,
        data: categories.map((c) => c.name),
        textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 12 },
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          categories,
          force: {
            repulsion: 460,
            edgeLength: [95, 165],
            gravity: 0.08,
          },
          edgeSymbol: ['circle', 'arrow'],
          edgeSymbolSize: [4, 10],
          edgeLabel: {
            show: true,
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
            fontSize: 11,
            fontWeight: 600,
            color: isMuseum ? '#1a2326' : '#231d17',
          },
          lineStyle: {
            color: isMuseum ? '#8CA2A4' : '#B59B7C',
            width: 1.8,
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
            symbolSize: n.category === '发源地' ? 34 : n.category === '清远支脉/村落' ? 24 : 28,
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
  }, [lineageData, theme, navigate]);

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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
        <GitBranch className="h-3.5 w-3.5" />
        <span>Migration Network & Generation Poem Lookup</span>
      </div>
      <h1 className="mt-1 font-serif text-2xl font-bold text-ink sm:text-3xl">
        温氏迁徙脉络图谱与辈分字辈反查
      </h1>
      <p className="mt-1.5 text-sm text-ink-muted">
        直观理清“河南温县 → 山西太原 → 闽赣中转 → 广东新丰/嘉应州/珠玑巷 → 清远诸村”的血缘联系，并可按家族字辈反查所属支脉。
      </p>

      {/* 1. ECharts 迁徙关系网络图 */}
      <section className="exhibit-card mt-6 overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/70 px-5 py-3">
          <div>
            <h2 className="font-serif text-base font-bold text-ink">
              温氏南迁入清远脉络关系图（可拖拽、滚轮缩放）
            </h2>
            <p className="text-[11px] text-ink-muted">
              悬停节点高亮关联支脉，点击青绿色清远村落节点可直接进入该村详细档案
            </p>
          </div>
          {selectedNode && (
            <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
              当前焦点：{selectedNode.name}（{selectedNode.era}）
            </span>
          )}
        </div>
        <div ref={chartContainerRef} className="h-[480px] w-full" />
      </section>

      {/* 2. 字辈反查工具 */}
      <section className="exhibit-card mt-8 rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <Sparkles className="h-5 w-5 text-accent" />
              <span>辈分排序（字辈）对照与反查工具</span>
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              输入自家记住的 2~4 个辈分字（例如试试输入“清远长安”、“超光奕世”或“忠武”），系统自动高亮匹配支脉与清远村落
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={poemQuery}
              onChange={(e) => setPoemQuery(e.target.value)}
              placeholder="输入辈分字，如：清远长安 / 奕世连"
              className="w-full rounded-lg border border-borderc bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 space-y-5">
          {matchedBranches.length === 0 ? (
            <div className="rounded-xl border border-dashed border-borderc bg-canvas p-6 text-center text-sm text-ink-muted">
              暂未在清远首批公开字辈库中匹配到「{poemQuery}」。由于各房小分支字辈繁多，你可以前往“本地录入编辑”补充自家字辈。
            </div>
          ) : (
            matchedBranches.map((branch) => {
              const relatedVillages = villages.filter((v) => v.lineage.branchId === branch.id);
              return (
                <div
                  key={branch.id}
                  className="rounded-xl border border-borderc bg-canvas/70 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: branch.color }}
                      />
                      <h3 className="font-serif text-lg font-bold text-ink">{branch.name}</h3>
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
                              className={`inline-flex h-9 w-9 flex-col items-center justify-center rounded-lg border text-sm font-serif font-bold transition ${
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
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-borderc pt-3 text-xs">
                      <span className="text-ink-muted">关联清远村落（{relatedVillages.length}）：</span>
                      {relatedVillages.map((v) => (
                        <Link
                          key={v.id}
                          to={`/villages/${v.id}`}
                          className="rounded-full border border-borderc bg-surface px-3 py-0.5 font-medium text-ink transition hover:border-accent hover:text-accent"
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
      <section className="exhibit-card mt-8 rounded-2xl p-6 sm:p-7">
        <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
          <BookOpen className="h-5 w-5 text-accent" />
          <span>宗族与族谱常用词白话小词典</span>
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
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
  );
};
