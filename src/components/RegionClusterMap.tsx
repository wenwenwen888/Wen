import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { ArrowLeft, Lock, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import guangdongGeo from '../../data/regions/guangdong.geo.json';
import qingyuanGeo from '../../data/regions/qingyuan.geo.json';
import type { LineageBranch, Village } from '../types/wen';
import { useApp } from '../context/AppContext';
import { GUANGDONG_21_CITIES, getVillageCity, shortCityName } from '../utils/region';

let mapsRegistered = false;

function ensureMapsRegistered() {
  if (!mapsRegistered) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    echarts.registerMap('guangdong', guangdongGeo as any);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    echarts.registerMap('qingyuan', qingyuanGeo as any);
    mapsRegistered = true;
  }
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

export interface RegionClusterMapProps {
  villages: Village[];
  branches: LineageBranch[];
  mapScope?: 'guangdong' | 'qingyuan';
  selectedCity?: string;
  selectedDistrict?: string;
  highlightVillageId?: string;
  height?: number | string;
  compact?: boolean;
  pickCoordinateMode?: boolean;
  pickedCoordinate?: { lng: number; lat: number } | null;
  onSelectCity?: (city: string) => void;
  onSelectDistrict?: (district: string) => void;
  onBackToProvince?: () => void;
  onSelectVillage?: (village: Village) => void;
  onPickCoordinate?: (coord: { lng: number; lat: number }) => void;
}

export const RegionClusterMap: React.FC<RegionClusterMapProps> = ({
  villages,
  branches,
  mapScope = 'guangdong',
  selectedCity = '',
  selectedDistrict = '',
  highlightVillageId,
  height = 520,
  compact = false,
  pickCoordinateMode = false,
  pickedCoordinate = null,
  onSelectCity,
  onSelectDistrict,
  onBackToProvince,
  onSelectVillage,
  onPickCoordinate,
}) => {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const { theme } = useApp();

  // 默认关闭手势拖拽，保证手机端单指顺滑滚动页面
  const [roamEnabled, setRoamEnabled] = useState(false);
  const defaultZoom = mapScope === 'qingyuan' ? (compact ? 1.15 : 1.08) : compact ? 1.18 : 1.12;
  const [zoomLevel, setZoomLevel] = useState(defaultZoom);

  useEffect(() => {
    setZoomLevel(mapScope === 'qingyuan' ? (compact ? 1.15 : 1.08) : compact ? 1.18 : 1.12);
    setRoamEnabled(false);
  }, [mapScope, compact]);

  const branchColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) {
      map[b.name] = b.color;
    }
    return map;
  }, [branches]);

  useEffect(() => {
    ensureMapsRegistered();
    if (!chartContainerRef.current) return;

    const instance = echarts.init(chartContainerRef.current);
    chartRef.current = instance;

    const handleResize = () => instance.resize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(chartContainerRef.current);

    return () => {
      observer.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;

    const isMuseum = theme === 'museum';
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 640;
    const isQingyuan = mapScope === 'qingyuan';

    // 过滤出可在地图打点的村落（保留所有 P2 广东村落及清远非普查入口/文物线索村落）
    const mapped = villages.filter((v) => {
      if (v.auditGroup === '普查入口' || v.auditGroup === '文物线索') return false;
      if (isQingyuan && getVillageCity(v) !== '清远市') return false;
      return true;
    });

    const areaCountMap: Record<string, number> = {};
    if (isQingyuan) {
      for (const d of ALL_QINGYUAN_DISTRICTS) areaCountMap[d] = 0;
      for (const v of mapped) {
        areaCountMap[v.district] = (areaCountMap[v.district] || 0) + 1;
      }
    } else {
      for (const c of GUANGDONG_21_CITIES) areaCountMap[c] = 0;
      for (const v of mapped) {
        const c = getVillageCity(v);
        areaCountMap[c] = (areaCountMap[c] || 0) + 1;
      }
    }

    const regionSeriesData = isQingyuan
      ? ALL_QINGYUAN_DISTRICTS.map((name) => ({
          name,
          value: areaCountMap[name] || 0,
          selected: selectedDistrict === name,
        }))
      : GUANGDONG_21_CITIES.map((name) => ({
          name,
          value: areaCountMap[name] || 0,
          selected: selectedCity === name,
        }));

    const groupNames = Array.from(new Set(mapped.map((v) => v.clusterGroup)));
    const scatterSeries = groupNames.map((group) => {
      const color = branchColorMap[group] || (isMuseum ? '#1d5456' : '#9a3328');
      const items = mapped
        .filter((v) => v.clusterGroup === group)
        .map((v) => {
          const isHighlighted = highlightVillageId === v.id;
          return {
            name: v.name,
            value: [v.coordinates.lng, v.coordinates.lat, 1],
            village: v,
            symbolSize: isHighlighted
              ? 18
              : compact
                ? 9
                : isQingyuan
                  ? isSmallScreen
                    ? 11
                    : 13
                  : isSmallScreen
                    ? 9
                    : 11,
            itemStyle: {
              color: isHighlighted ? '#C84B31' : color,
              borderColor: '#FFFFFF',
              borderWidth: isHighlighted ? 3 : 1.8,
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
        emphasis: { scale: 1.35 },
      };
    });

    const highlightVillage = highlightVillageId
      ? mapped.find((v) => v.id === highlightVillageId) ||
        villages.find((v) => v.id === highlightVillageId)
      : null;

    const extraSeries: echarts.SeriesOption[] = [];
    if (highlightVillage) {
      extraSeries.push({
        name: '当前村落',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        zlevel: 5,
        rippleEffect: { brushType: 'stroke', scale: 3.2 },
        symbolSize: 15,
        itemStyle: { color: '#C84B31', borderColor: '#fff', borderWidth: 2 },
        label: {
          show: true,
          formatter: highlightVillage.name,
          position: 'top',
          fontSize: 11,
          fontWeight: 600,
          color: '#FFFFFF',
          backgroundColor: '#C84B31',
          padding: [3, 7],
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

    if (pickCoordinateMode && pickedCoordinate && pickedCoordinate.lng > 100 && pickedCoordinate.lat > 18) {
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
          formatter: `(${pickedCoordinate.lng.toFixed(3)}, ${pickedCoordinate.lat.toFixed(3)})`,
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
        confine: true,
        backgroundColor: isMuseum ? 'rgba(26, 35, 38, 0.94)' : 'rgba(35, 29, 23, 0.94)',
        borderColor: isMuseum ? '#395c5e' : '#8a5a44',
        borderWidth: 1,
        padding: [8, 12],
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
            const city = getVillageCity(v);
            return `
              <div style="max-width:220px;white-space:normal">
                <div style="font-weight:700;font-size:13px;margin-bottom:3px">${v.name}</div>
                <div style="opacity:0.85;font-size:11px">${city} · ${v.district} · ${v.town}</div>
                <div style="margin-top:4px;font-size:11px;color:#E7D3A3">${v.clusterGroup}</div>
                <div style="font-size:11px;opacity:0.8;margin-top:2px">点击查看完整档案 →</div>
              </div>
            `;
          }
          const count = typeof p.value === 'number' ? p.value : 0;
          const hint = isQingyuan
            ? '点击区县筛选列表'
            : p.name === '清远市'
              ? '点击下钻清远 8 县市区详情图 →'
              : '点击地市筛选该市村落';
          return `
            <div>
              <div style="font-weight:700;font-size:13px">${p.name}</div>
              <div style="margin-top:3px;font-size:12px">已收录温姓档案：<b>${count}</b> 处</div>
              <div style="font-size:11px;opacity:0.75;margin-top:2px">${hint}</div>
            </div>
          `;
        },
      },
      visualMap:
        compact || isSmallScreen
          ? undefined
          : {
              show: true,
              min: 0,
              max: isQingyuan
                ? Math.max(8, ...Object.values(areaCountMap))
                : Math.max(12, ...Object.values(areaCountMap).filter((n) => n < 30), 20),
              left: 12,
              bottom: 12,
              text: ['收录密集', '待补录'],
              seriesIndex: [0],
              inRange: {
                color: isMuseum
                  ? ['#EAE6DE', '#D5E3E2', '#9EC1C0', '#589091']
                  : ['#F2EADA', '#EDD5C2', '#D89E82', '#B55E48'],
              },
              textStyle: { color: isMuseum ? '#5a6468' : '#665a4c', fontSize: 11 },
              itemWidth: 11,
              itemHeight: 60,
            },
      legend: compact
        ? undefined
        : {
            type: 'scroll',
            top: 4,
            left: 8,
            right: 8,
            textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 11 },
            data: groupNames,
          },
      geo: {
        map: isQingyuan ? 'qingyuan' : 'guangdong',
        roam: !compact && roamEnabled,
        zoom: zoomLevel,
        center: isQingyuan ? [112.95, 24.22] : [113.45, 23.02],
        label: {
          show: true,
          fontSize: compact || isSmallScreen ? (isQingyuan ? 9 : 8) : isQingyuan ? 11 : 10,
          color: isMuseum ? '#2f3d40' : '#3d3024',
          formatter: (p: { name: string }) =>
            isQingyuan
              ? p.name.replace('壮族瑶族自治县', '').replace('瑶族自治县', '')
              : shortCityName(p.name),
        },
        itemStyle: {
          areaColor: isMuseum ? '#EAE6DE' : '#EFE6D4',
          borderColor: isMuseum ? '#9BA7A8' : '#B8A48A',
          borderWidth: 1.1,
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
          name: isQingyuan ? '清远区县分布' : '广东 21 市分布',
          type: 'map',
          map: isQingyuan ? 'qingyuan' : 'guangdong',
          geoIndex: 0,
          data: regionSeriesData,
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
      if (p.seriesType === 'map' && p.name && !pickCoordinateMode) {
        if (isQingyuan && onSelectDistrict) {
          onSelectDistrict(p.name === selectedDistrict ? '' : p.name);
        } else if (!isQingyuan && onSelectCity) {
          onSelectCity(p.name === selectedCity ? '' : p.name);
        }
      }
    });

    const zr = instance.getZr();
    if (pickCoordinateMode && onPickCoordinate) {
      const pick = (event: { offsetX: number; offsetY: number }) => {
        const geoCoord = instance.convertFromPixel('geo', [event.offsetX, event.offsetY]);
        if (Array.isArray(geoCoord) && geoCoord.length === 2 && !Number.isNaN(geoCoord[0])) {
          onPickCoordinate({
            lng: Number(geoCoord[0].toFixed(4)),
            lat: Number(geoCoord[1].toFixed(4)),
          });
        }
      };
      zr.on('click', pick);
      return () => {
        zr.off('click', pick);
      };
    }
  }, [
    villages,
    branches,
    branchColorMap,
    mapScope,
    selectedCity,
    selectedDistrict,
    highlightVillageId,
    compact,
    pickCoordinateMode,
    pickedCoordinate,
    roamEnabled,
    zoomLevel,
    theme,
    onSelectCity,
    onSelectDistrict,
    onSelectVillage,
    onPickCoordinate,
  ]);

  return (
    <div className="relative w-full">
      {/* 清远下钻视图时提供一键返回广东省 21 市全景按钮 */}
      {mapScope === 'qingyuan' && onBackToProvince && !compact && (
        <button
          type="button"
          onClick={onBackToProvince}
          className="absolute left-2.5 top-9 z-10 inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-surface/95 px-2.5 py-1.5 text-xs font-medium text-accent shadow-sm backdrop-blur-sm transition hover:bg-accent hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>返回广东 21 市全景</span>
        </button>
      )}

      <div
        ref={chartContainerRef}
        style={{
          height: typeof height === 'number' ? `${height}px` : height,
          touchAction: !compact && roamEnabled ? 'none' : 'pan-y',
        }}
        className={`w-full select-none ${pickCoordinateMode ? 'cursor-crosshair' : ''}`}
      />

      {/* 防滑动冲突手势开关 + 便捷缩放按钮 */}
      {!compact && (
        <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 rounded-lg border border-borderc bg-surface/95 p-1 text-[11px] shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setRoamEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
              roamEnabled
                ? 'bg-accent text-white'
                : 'bg-canvas text-ink hover:bg-surface-muted'
            }`}
            title={roamEnabled ? '锁定地图，恢复页面顺滑上下滚动' : '解锁单指拖动与缩放地图'}
          >
            {roamEnabled ? <Move className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            <span>{roamEnabled ? '地图拖动中' : '滑页优先'}</span>
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(3.2, Number((z + 0.25).toFixed(2))))}
            className="rounded p-1 text-ink hover:bg-surface-muted"
            aria-label="放大地图"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
            className="rounded p-1 text-ink hover:bg-surface-muted"
            aria-label="缩小地图"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomLevel(defaultZoom);
              setRoamEnabled(false);
            }}
            className="rounded p-1 text-ink hover:bg-surface-muted"
            aria-label="重置地图视图"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
