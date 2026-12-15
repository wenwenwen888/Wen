import React, { useEffect, useMemo, useRef } from 'react';
import * as echarts from 'echarts';
import qingyuanGeo from '../../data/regions/qingyuan.geo.json';
import type { LineageBranch, Village } from '../types/wen';
import { useApp } from '../context/AppContext';

let qingyuanMapRegistered = false;

function ensureQingyuanMapRegistered() {
  if (!qingyuanMapRegistered) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    echarts.registerMap('qingyuan', qingyuanGeo as any);
    qingyuanMapRegistered = true;
  }
}

interface QingyuanClusterMapProps {
  villages: Village[];
  branches: LineageBranch[];
  selectedDistrict?: string;
  highlightVillageId?: string;
  height?: number | string;
  compact?: boolean;
  pickCoordinateMode?: boolean;
  pickedCoordinate?: { lng: number; lat: number } | null;
  onSelectDistrict?: (district: string) => void;
  onSelectVillage?: (village: Village) => void;
  onPickCoordinate?: (coord: { lng: number; lat: number }) => void;
}

const ALL_QINGYUAN_DISTRICTS = [
  '清城区',
  '清新区',
  '英德市',
  '佛冈县',
  '阳山县',
  '连州市',
  '连山壮族瑶族自治县',
  '连南瑶族自治县',
];

export const QingyuanClusterMap: React.FC<QingyuanClusterMapProps> = ({
  villages,
  branches,
  selectedDistrict,
  highlightVillageId,
  height = 520,
  compact = false,
  pickCoordinateMode = false,
  pickedCoordinate = null,
  onSelectDistrict,
  onSelectVillage,
  onPickCoordinate,
}) => {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const { theme } = useApp();

  const branchColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) {
      map[b.name] = b.color;
    }
    return map;
  }, [branches]);

  useEffect(() => {
    ensureQingyuanMapRegistered();
    if (!chartContainerRef.current) return;

    const instance = echarts.init(chartContainerRef.current);
    chartRef.current = instance;

    const handleResize = () => instance.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;

    const isMuseum = theme === 'museum';
    const districtCountMap: Record<string, number> = {};
    for (const d of ALL_QINGYUAN_DISTRICTS) districtCountMap[d] = 0;
    for (const v of villages) {
      districtCountMap[v.district] = (districtCountMap[v.district] || 0) + 1;
    }

    const districtSeriesData = ALL_QINGYUAN_DISTRICTS.map((name) => ({
      name,
      value: districtCountMap[name] || 0,
      selected: selectedDistrict === name,
    }));

    // 按群落/支脉分组生成散点系列，形成清晰“姓氏群落图示”
    const groupNames = Array.from(new Set(villages.map((v) => v.clusterGroup)));
    const scatterSeries = groupNames.map((group) => {
      const color = branchColorMap[group] || (isMuseum ? '#1d5456' : '#9a3328');
      const items = villages
        .filter((v) => v.clusterGroup === group)
        .map((v) => {
          const isHighlighted = highlightVillageId === v.id;
          return {
            name: v.name,
            value: [v.coordinates.lng, v.coordinates.lat, 1],
            village: v,
            symbolSize: isHighlighted ? 18 : compact ? 10 : 13,
            itemStyle: {
              color: isHighlighted ? '#C84B31' : color,
              borderColor: '#FFFFFF',
              borderWidth: isHighlighted ? 3 : 2,
              shadowBlur: isHighlighted ? 14 : 6,
              shadowColor: 'rgba(0,0,0,0.22)',
            },
          };
        });

      return {
        name: group,
        type: 'scatter' as const,
        coordinateSystem: 'geo' as const,
        data: items,
        zlevel: 3,
        emphasis: {
          scale: 1.35,
        },
        label: compact
          ? undefined
          : {
              show: false,
              formatter: '{b}',
              position: 'right' as const,
              fontSize: 11,
              color: isMuseum ? '#1a2326' : '#231d17',
              backgroundColor: 'rgba(255,255,255,0.88)',
              padding: [2, 5],
              borderRadius: 4,
            },
      };
    });

    // 如高亮单村，叠加涟漪强调标点
    const highlightVillage = highlightVillageId
      ? villages.find((v) => v.id === highlightVillageId)
      : null;

    const extraSeries: echarts.SeriesOption[] = [];
    if (highlightVillage) {
      extraSeries.push({
        name: '当前村落',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        zlevel: 5,
        rippleEffect: { brushType: 'stroke', scale: 3.2 },
        symbolSize: 16,
        itemStyle: { color: '#C84B31', borderColor: '#fff', borderWidth: 2 },
        label: {
          show: true,
          formatter: highlightVillage.name,
          position: 'top',
          fontSize: 12,
          fontWeight: 600,
          color: '#FFFFFF',
          backgroundColor: '#C84B31',
          padding: [3, 8],
          borderRadius: 6,
        },
        data: [
          {
            name: highlightVillage.name,
            value: [highlightVillage.coordinates.lng, highlightVillage.coordinates.lat, 1],
            village: highlightVillage,
          } as unknown as Record<string, unknown>,
        ],
      });
    }

    if (pickCoordinateMode && pickedCoordinate) {
      extraSeries.push({
        name: '已选定位点',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        zlevel: 6,
        rippleEffect: { brushType: 'stroke', scale: 3 },
        symbolSize: 15,
        itemStyle: { color: '#D97706', borderColor: '#fff', borderWidth: 2 },
        label: {
          show: true,
          formatter: `已选点 (${pickedCoordinate.lng.toFixed(3)}, ${pickedCoordinate.lat.toFixed(3)})`,
          position: 'top',
          fontSize: 11,
          color: '#FFFFFF',
          backgroundColor: '#B45309',
          padding: [3, 7],
          borderRadius: 5,
        },
        data: [{ name: '选定点', value: [pickedCoordinate.lng, pickedCoordinate.lat, 1] }],
      });
    }

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        backgroundColor: isMuseum ? 'rgba(26, 35, 38, 0.94)' : 'rgba(35, 29, 23, 0.94)',
        borderColor: isMuseum ? '#395c5e' : '#8a5a44',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: { color: '#F9F8F4', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            seriesType?: string;
            name?: string;
            value?: number | number[];
            data?: { village?: Village };
          };
          if (p.data?.village) {
            const v = p.data.village;
            return `
              <div style="min-width:190px">
                <div style="font-weight:700;font-size:14px;margin-bottom:4px">${v.name}</div>
                <div style="opacity:0.85;font-size:12px">${v.regionPath.slice(2).join(' · ')}</div>
                <div style="margin-top:6px;font-size:11px;color:#E7D3A3">支脉：${v.clusterGroup}</div>
                <div style="font-size:11px;opacity:0.8;margin-top:2px">点击查看村落完整档案 →</div>
              </div>
            `;
          }
          const count = typeof p.value === 'number' ? p.value : 0;
          return `
            <div>
              <div style="font-weight:700;font-size:13px">${p.name}</div>
              <div style="margin-top:3px;font-size:12px">已收录温姓村落/聚落：<b>${count}</b> 处</div>
              <div style="font-size:11px;opacity:0.75;margin-top:2px">${
                count > 0 ? '点击区县筛选列表' : '公开独姓村线索待考，可在本地表单补充'
              }</div>
            </div>
          `;
        },
      },
      visualMap: compact
        ? undefined
        : {
            show: true,
            min: 0,
            max: Math.max(8, ...Object.values(districtCountMap)),
            left: 14,
            bottom: 14,
            text: ['村落密集', '待补充'],
            seriesIndex: [0],
            inRange: {
              color: isMuseum
                ? ['#EAE6DE', '#D5E3E2', '#9EC1C0', '#589091']
                : ['#F2EADA', '#EDD5C2', '#D89E82', '#B55E48'],
            },
            textStyle: { color: isMuseum ? '#5a6468' : '#665a4c', fontSize: 11 },
            itemWidth: 12,
            itemHeight: 72,
          },
      legend: compact
        ? undefined
        : {
            type: 'scroll',
            top: 8,
            left: 12,
            right: 12,
            textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 11 },
            data: groupNames,
          },
      geo: {
        map: 'qingyuan',
        roam: !compact,
        zoom: compact ? 1.15 : 1.08,
        center: [112.95, 24.22],
        label: {
          show: true,
          fontSize: compact ? 10 : 11,
          color: isMuseum ? '#2f3d40' : '#3d3024',
          formatter: (p: { name: string }) =>
            p.name.replace('壮族瑶族自治县', '').replace('瑶族自治县', ''),
        },
        itemStyle: {
          areaColor: isMuseum ? '#EAE6DE' : '#EFE6D4',
          borderColor: isMuseum ? '#9BA7A8' : '#B8A48A',
          borderWidth: 1.2,
        },
        emphasis: {
          label: { color: isMuseum ? '#102A2C' : '#5E1B14', fontWeight: 600 },
          itemStyle: { areaColor: isMuseum ? '#C7DEDC' : '#EBC6B5' },
        },
        select: {
          label: { color: '#FFFFFF', fontWeight: 700 },
          itemStyle: { areaColor: isMuseum ? '#1d5456' : '#9a3328' },
        },
      },
      series: [
        {
          name: '清远区县分布',
          type: 'map',
          map: 'qingyuan',
          geoIndex: 0,
          data: districtSeriesData,
        },
        ...(scatterSeries as unknown as echarts.SeriesOption[]),
        ...extraSeries,
      ],
    };

    instance.setOption(option, true);

    instance.off('click');
    instance.on('click', (params: unknown) => {
      const p = params as {
        seriesType?: string;
        name?: string;
        data?: { village?: Village };
      };
      if (p.data?.village && onSelectVillage && !pickCoordinateMode) {
        onSelectVillage(p.data.village);
        return;
      }
      if (p.seriesType === 'map' && p.name && onSelectDistrict && !pickCoordinateMode) {
        onSelectDistrict(p.name === selectedDistrict ? '' : p.name);
      }
    });

    const zr = instance.getZr();
    zr.off('click');
    if (pickCoordinateMode && onPickCoordinate) {
      zr.on('click', (event: { offsetX: number; offsetY: number }) => {
        const geoCoord = instance.convertFromPixel('geo', [event.offsetX, event.offsetY]);
        if (Array.isArray(geoCoord) && geoCoord.length === 2 && !Number.isNaN(geoCoord[0])) {
          onPickCoordinate({
            lng: Number(geoCoord[0].toFixed(4)),
            lat: Number(geoCoord[1].toFixed(4)),
          });
        }
      });
    }
  }, [
    villages,
    branches,
    branchColorMap,
    selectedDistrict,
    highlightVillageId,
    compact,
    pickCoordinateMode,
    pickedCoordinate,
    theme,
    onSelectDistrict,
    onSelectVillage,
    onPickCoordinate,
  ]);

  return (
    <div
      ref={chartContainerRef}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
      className={`w-full select-none ${pickCoordinateMode ? 'cursor-crosshair' : ''}`}
    />
  );
};
