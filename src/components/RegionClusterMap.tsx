import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { ArrowLeft, Download, Globe, Lock, Maximize2, Minimize2, Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { LineageBranch, Village } from '../types/wen';
import { useApp } from '../context/AppContext';
import { getVillageCity, shortCityName } from '../utils/region';
import {
  DISTRICT_LEVEL_PROVINCES,
  ensureMapLoaded,
  shortProvinceName,
} from '../utils/geoMaps';
import type { ExportMode } from '../utils/exportDiagramPng';

const GraphExportModal = lazy(() =>
  import('./GraphExportModal').then((m) => ({ default: m.GraphExportModal }))
);

export interface RegionClusterMapProps {
  villages: Village[];
  branches: LineageBranch[];
  mapScope?: 'china' | 'province' | 'guangdong' | 'qingyuan';
  provinceName?: string;
  selectedProvince?: string;
  selectedCity?: string;
  selectedDistrict?: string;
  highlightVillageId?: string;
  height?: number | string;
  compact?: boolean;
  pickCoordinateMode?: boolean;
  pickedCoordinate?: { lng: number; lat: number } | null;
  onSelectProvince?: (province: string) => void;
  onSelectCity?: (city: string) => void;
  onSelectDistrict?: (district: string) => void;
  onBackToNational?: () => void;
  onBackToProvince?: () => void;
  onSelectVillage?: (village: Village) => void;
  onPickCoordinate?: (coord: { lng: number; lat: number }) => void;
}

export const RegionClusterMap: React.FC<RegionClusterMapProps> = ({
  villages,
  branches,
  mapScope = 'guangdong',
  provinceName = '',
  selectedProvince = '',
  selectedCity = '',
  selectedDistrict = '',
  highlightVillageId,
  height = 520,
  compact = false,
  pickCoordinateMode = false,
  pickedCoordinate = null,
  onSelectProvince,
  onSelectCity,
  onSelectDistrict,
  onBackToNational,
  onBackToProvince,
  onSelectVillage,
  onPickCoordinate,
}) => {
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const { theme } = useApp();

  const resolvedProvince =
    mapScope === 'guangdong' ? '广东省' : mapScope === 'province' ? provinceName || selectedProvince : '';

  const [loadedMap, setLoadedMap] = useState<{ mapKey: string; featureNames: string[] } | null>(null);
  const [loadingMap, setLoadingMap] = useState(false);

  // 默认关闭手势拖拽，保证手机端单指顺滑滚动页面；进入全屏自动解锁全手势
  const [roamEnabled, setRoamEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mapSnapshotUrl, setMapSnapshotUrl] = useState('');

  const mapExportTitle = useMemo(() => {
    if (mapScope === 'qingyuan') return '清远市温姓村落群落分布图';
    if (resolvedProvince) return `${resolvedProvince}温姓村落群落分布图`;
    return '全国 34 省温姓村落群落分布总图';
  }, [mapScope, resolvedProvince]);

  const handleOpenMapExport = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const bg = theme === 'museum' ? '#f8f6f2' : '#f7f2e7';
    const isCoarse =
      typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const snapshot = chart.getDataURL({
      type: 'png',
      pixelRatio: isCoarse ? 2.5 : 3,
      backgroundColor: bg,
    });
    setMapSnapshotUrl(snapshot);
    setExportOpen(true);
  }, [theme]);

  const handleRenderMapPng = useCallback(
    async (mode: ExportMode) => {
      const { composeDiagramPng } = await import('../utils/exportDiagramPng');
      return composeDiagramPng(mapSnapshotUrl, {
        title: mapExportTitle,
        subtitle: `当前地图呈现 ${villages.length} 处温姓聚落标点`,
        shareUrl:
          typeof window !== 'undefined'
            ? window.location.href
            : 'https://www.wenxing.wiki/villages',
        theme,
        mode,
        badgeText: '群落分布地图',
      });
    },
    [mapSnapshotUrl, mapExportTitle, villages.length, theme]
  );

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const t = window.setTimeout(() => chartRef.current?.resize(), 60);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(t);
      window.setTimeout(() => chartRef.current?.resize(), 60);
    };
  }, [isFullscreen]);
  const defaultZoom =
    mapScope === 'china'
      ? compact
        ? 1.18
        : 1.16
      : mapScope === 'qingyuan'
        ? compact
          ? 1.15
          : 1.08
        : compact
          ? 1.12
          : 1.06;
  const [zoomLevel, setZoomLevel] = useState(defaultZoom);

  useEffect(() => {
    setZoomLevel(defaultZoom);
    setRoamEnabled(false);
  }, [mapScope, resolvedProvince, defaultZoom]);

  // 按需加载离线 GeoJSON 底图（全国 / 任意省区市 / 清远）
  useEffect(() => {
    let cancelled = false;
    setLoadingMap(true);
    ensureMapLoaded(mapScope, resolvedProvince)
      .then((result) => {
        if (!cancelled) {
          setLoadedMap(result);
          setLoadingMap(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingMap(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mapScope, resolvedProvince]);

  const branchColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) {
      map[b.name] = b.color;
    }
    return map;
  }, [branches]);

  useEffect(() => {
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
    if (!instance || !loadedMap) return;
    if (!echarts.getMap(loadedMap.mapKey)) return;

    const isMuseum = theme === 'museum';
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 640;
    const isChina = mapScope === 'china';
    const isQingyuan = mapScope === 'qingyuan';
    const isDistrictLevelProvince =
      !isChina && !isQingyuan && DISTRICT_LEVEL_PROVINCES.has(resolvedProvince);
    const isTaiwanSingleFeature = !isChina && !isQingyuan && resolvedProvince === '台湾省';

    // 过滤出可在当前地图打点的村落
    const mapped = villages.filter((v) => {
      if (v.auditGroup === '普查入口' || v.auditGroup === '文物线索') return false;
      if (!v.coordinates || !Number.isFinite(v.coordinates.lng) || !Number.isFinite(v.coordinates.lat)) {
        return false;
      }
      if (isQingyuan && getVillageCity(v) !== '清远市') return false;
      if (!isChina && !isQingyuan && resolvedProvince && v.regionPath[0] !== resolvedProvince) {
        return false;
      }
      return true;
    });

    const areaCountMap: Record<string, number> = {};
    for (const name of loadedMap.featureNames) areaCountMap[name] = 0;

    for (const v of mapped) {
      if (isChina) {
        const prov = v.regionPath[0];
        if (prov) areaCountMap[prov] = (areaCountMap[prov] || 0) + 1;
      } else if (isQingyuan || isDistrictLevelProvince) {
        const d = v.district;
        if (d) areaCountMap[d] = (areaCountMap[d] || 0) + 1;
      } else if (isTaiwanSingleFeature) {
        areaCountMap['台湾省'] = (areaCountMap['台湾省'] || 0) + 1;
      } else {
        const c = getVillageCity(v);
        if (c) areaCountMap[c] = (areaCountMap[c] || 0) + 1;
      }
    }

    const regionSeriesData = loadedMap.featureNames.map((name) => ({
      name,
      value: areaCountMap[name] || 0,
      selected: isChina
        ? selectedProvince === name
        : isQingyuan || isDistrictLevelProvince
          ? selectedDistrict === name
          : selectedCity === name,
    }));

    // 对同一坐标（±0.0005° 内）重叠的多村点位应用确定性黄金角螺旋微距散开，避免地图标点互相遮挡
    const displayCoordMap = new Map<string, [number, number]>();
    const coordBuckets = new Map<string, Village[]>();
    for (const v of mapped) {
      const bucketKey = `${Math.round(v.coordinates.lng * 2000)},${Math.round(v.coordinates.lat * 2000)}`;
      const list = coordBuckets.get(bucketKey);
      if (list) list.push(v);
      else coordBuckets.set(bucketKey, [v]);
    }
    const GOLDEN_ANGLE = 2.399963229728653;
    const baseSpread = isChina ? 0.055 : isQingyuan ? 0.008 : 0.022;
    const maxSpread = isChina ? 0.28 : isQingyuan ? 0.035 : 0.11;
    for (const bucket of coordBuckets.values()) {
      if (bucket.length === 1) {
        const v = bucket[0];
        displayCoordMap.set(v.id, [v.coordinates.lng, v.coordinates.lat]);
        continue;
      }
      const sorted = [...bucket].sort((a, b) => a.id.localeCompare(b.id));
      sorted.forEach((v, idx) => {
        if (idx === 0) {
          displayCoordMap.set(v.id, [v.coordinates.lng, v.coordinates.lat]);
          return;
        }
        const r = Math.min(maxSpread, baseSpread * Math.sqrt(idx));
        const theta = idx * GOLDEN_ANGLE;
        displayCoordMap.set(v.id, [
          +(v.coordinates.lng + r * Math.cos(theta) * 1.1).toFixed(4),
          +(v.coordinates.lat + r * Math.sin(theta)).toFixed(4),
        ]);
      });
    }

    // 全国模式下按单系列/分级着色渲染全部标点（避免数百支脉塞爆图例）；省级/清远按支脉着色
    let scatterSeries: echarts.SeriesOption[] = [];
    let legendData: string[] = [];

    if (isChina) {
      const pointItems = mapped.map((v) => {
        const isHighlighted = highlightVillageId === v.id;
        const [dLng, dLat] = displayCoordMap.get(v.id) || [v.coordinates.lng, v.coordinates.lat];
        const verifiedColor =
          v.verificationStatus === 'verified'
            ? isMuseum
              ? '#1D5456'
              : '#9A3328'
            : v.verificationStatus === 'partial'
              ? '#B4691E'
              : '#6B7D7D';
        return {
          name: v.name,
          value: [dLng, dLat, 1],
          village: v,
          symbolSize: isHighlighted ? 16 : compact ? 6 : isSmallScreen ? 6.5 : 7.5,
          itemStyle: {
            color: isHighlighted ? '#C84B31' : verifiedColor,
            borderColor: '#FFFFFF',
            borderWidth: isHighlighted ? 2.5 : 1,
            opacity: isHighlighted ? 1 : 0.88,
          },
        };
      });
      scatterSeries = [
        {
          name: '全国温姓村落与聚落',
          type: 'scatter',
          coordinateSystem: 'geo',
          large: true,
          largeThreshold: 500,
          data: pointItems as unknown as Record<string, unknown>[],
          zlevel: 3,
          emphasis: { scale: 1.5 },
        },
      ];
      legendData = [];
    } else {
      const groupNames = Array.from(new Set(mapped.map((v) => v.clusterGroup)));
      legendData = groupNames.slice(0, 12);
      scatterSeries = groupNames.map((group) => {
        const color = branchColorMap[group] || (isMuseum ? '#1d5456' : '#9a3328');
        const items = mapped
          .filter((v) => v.clusterGroup === group)
          .map((v) => {
            const isHighlighted = highlightVillageId === v.id;
            const [dLng, dLat] = displayCoordMap.get(v.id) || [v.coordinates.lng, v.coordinates.lat];
            return {
              name: v.name,
              value: [dLng, dLat, 1],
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
                      ? 8.5
                      : 10.5,
              itemStyle: {
                color: isHighlighted ? '#C84B31' : color,
                borderColor: '#FFFFFF',
                borderWidth: isHighlighted ? 3 : 1.6,
                shadowBlur: isHighlighted ? 14 : 5,
                shadowColor: 'rgba(0,0,0,0.2)',
              },
            };
          });

        return {
          name: group,
          type: 'scatter',
          coordinateSystem: 'geo',
          data: items as unknown as Record<string, unknown>[],
          zlevel: 3,
          emphasis: { scale: 1.35 },
        };
      });
    }

    const highlightVillage = highlightVillageId
      ? mapped.find((v) => v.id === highlightVillageId) ||
        villages.find((v) => v.id === highlightVillageId)
      : null;

    const extraSeries: echarts.SeriesOption[] = [];
    if (highlightVillage) {
      const [hLng, hLat] = displayCoordMap.get(highlightVillage.id) || [
        highlightVillage.coordinates.lng,
        highlightVillage.coordinates.lat,
      ];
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
            value: [hLng, hLat, 1],
            village: highlightVillage,
          } as unknown as Record<string, unknown>,
        ],
      });
    }

    if (pickCoordinateMode && pickedCoordinate && pickedCoordinate.lng > 70 && pickedCoordinate.lat > 15) {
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

    // 针对全国图用分段式热力阶梯，让 1~300 档案省份都有清晰层次感
    const visualMapConfig: echarts.VisualMapComponentOption | undefined =
      compact || isSmallScreen
        ? undefined
        : isChina
          ? {
              type: 'piecewise',
              show: true,
              left: 12,
              bottom: 12,
              seriesIndex: [0],
              textStyle: { color: isMuseum ? '#5a6468' : '#665a4c', fontSize: 10 },
              itemWidth: 12,
              itemHeight: 10,
              itemGap: 4,
              pieces: isMuseum
                ? [
                    { min: 100, label: '100+ 处', color: '#2B6E70' },
                    { min: 20, max: 99, label: '20–99 处', color: '#589091' },
                    { min: 10, max: 19, label: '10–19 处', color: '#8FB7B6' },
                    { min: 4, max: 9, label: '4–9 处', color: '#BCD5D4' },
                    { min: 1, max: 3, label: '1–3 处', color: '#D9E6E5' },
                    { value: 0, label: '待补录', color: '#EAE6DE' },
                  ]
                : [
                    { min: 100, label: '100+ 处', color: '#9A3328' },
                    { min: 20, max: 99, label: '20–99 处', color: '#B55E48' },
                    { min: 10, max: 19, label: '10–19 处', color: '#D0886B' },
                    { min: 4, max: 9, label: '4–9 处', color: '#E3B49C' },
                    { min: 1, max: 3, label: '1–3 处', color: '#F0D7C7' },
                    { value: 0, label: '待补录', color: '#F2EADA' },
                  ],
            }
          : {
              type: 'continuous',
              show: true,
              min: 0,
              max: isQingyuan
                ? Math.max(8, ...Object.values(areaCountMap))
                : Math.max(4, ...Object.values(areaCountMap).filter((n) => n < 40), 10),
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
              itemHeight: 56,
            };

    // 针对全国图、广东/清远图微调中心点；其他省份交给 ECharts 自动居中适配最佳边界
    const geoCenter = isChina
      ? [104.2, 35.6]
      : isQingyuan
        ? [112.95, 24.22]
        : resolvedProvince === '广东省'
          ? [113.45, 23.02]
          : undefined;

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
            const prov = v.regionPath[0] || '';
            const city = getVillageCity(v);
            return `
              <div style="max-width:230px;white-space:normal">
                <div style="font-weight:700;font-size:13px;margin-bottom:3px">${v.name}</div>
                <div style="opacity:0.85;font-size:11px">${prov} · ${city} · ${v.district} · ${v.town}</div>
                <div style="margin-top:4px;font-size:11px;color:#E7D3A3">${v.clusterGroup}</div>
                <div style="font-size:11px;opacity:0.8;margin-top:2px">点击查看完整档案 →</div>
              </div>
            `;
          }
          const count = typeof p.value === 'number' ? p.value : 0;
          const hint = isChina
            ? '点击切换至该省/地区地图 →'
            : isQingyuan || isDistrictLevelProvince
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
      visualMap: visualMapConfig,
      legend:
        compact || legendData.length === 0
          ? undefined
          : {
              type: 'scroll',
              top: 4,
              left: 8,
              right: 8,
              textStyle: { color: isMuseum ? '#39464a' : '#4a3d31', fontSize: 11 },
              data: legendData,
            },
      geo: {
        map: loadedMap.mapKey,
        roam: !compact && (isFullscreen || roamEnabled),
        zoom: zoomLevel,
        ...(geoCenter ? { center: geoCenter } : {}),
        label: {
          show: !isChina || !isSmallScreen,
          fontSize: isChina
            ? compact
              ? 8
              : 9
            : compact || isSmallScreen
              ? 8
              : 10,
          color: isMuseum ? '#2f3d40' : '#3d3024',
          formatter: (p: { name: string }) => {
            if (isChina) return shortProvinceName(p.name);
            if (isQingyuan) return p.name.replace('壮族瑶族自治县', '').replace('瑶族自治县', '');
            return shortCityName(p.name);
          },
        },
        itemStyle: {
          areaColor: isMuseum ? '#EAE6DE' : '#EFE6D4',
          borderColor: isMuseum ? '#9BA7A8' : '#B8A48A',
          borderWidth: isChina ? 0.9 : 1.1,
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
          name: isChina
            ? '全国 34 省分布'
            : isQingyuan
              ? '清远区县分布'
              : `${shortProvinceName(resolvedProvince)}分布`,
          type: 'map',
          map: loadedMap.mapKey,
          geoIndex: 0,
          data: regionSeriesData,
        },
        ...scatterSeries,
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
        if (isChina && onSelectProvince) {
          onSelectProvince(p.name);
        } else if ((isQingyuan || isDistrictLevelProvince) && onSelectDistrict) {
          onSelectDistrict(p.name === selectedDistrict ? '' : p.name);
        } else if (!isChina && !isQingyuan && !isTaiwanSingleFeature && onSelectCity) {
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
    loadedMap,
    villages,
    branches,
    branchColorMap,
    mapScope,
    resolvedProvince,
    selectedProvince,
    selectedCity,
    selectedDistrict,
    highlightVillageId,
    compact,
    pickCoordinateMode,
    pickedCoordinate,
    roamEnabled,
    isFullscreen,
    zoomLevel,
    theme,
    onSelectProvince,
    onSelectCity,
    onSelectDistrict,
    onSelectVillage,
    onPickCoordinate,
  ]);

  return (
    <div className={isFullscreen ? 'fixed inset-0 z-50 flex flex-col bg-surface' : 'relative w-full'}>
      {isFullscreen && (
        <div className="flex items-center justify-between gap-2 border-b border-borderc bg-surface-muted/90 px-4 py-2.5">
          <div className="min-w-0">
            <div className="truncate font-serif text-sm font-bold text-ink">
              {mapScope === 'china'
                ? '全国 34 省温姓群落全景标点图'
                : mapScope === 'qingyuan'
                  ? '清远市 8 县市区下钻群落图'
                  : `${resolvedProvince}温姓群落分布图`}
            </div>
            <div className="text-[11px] text-ink-muted">
              全屏模式已解锁单指拖动与双指/滚轮缩放，点击标点可查看详情
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-white shadow-sm transition hover:opacity-95"
          >
            <Minimize2 className="h-3.5 w-3.5 shrink-0" />
            <span>退出全屏</span>
          </button>
        </div>
      )}

      <div className={`relative w-full ${isFullscreen ? 'min-h-0 flex-1' : ''}`}>
      {/* 左上角返回上一级 / 全国全景快捷导航 */}
      {!compact && (
        <div className="absolute left-2.5 top-9 z-10 flex flex-wrap items-center gap-1.5">
          {mapScope === 'qingyuan' && onBackToProvince && (
            <button
              type="button"
              onClick={onBackToProvince}
              className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-surface/95 px-2.5 py-1.5 text-xs font-medium text-accent shadow-sm backdrop-blur-sm transition hover:bg-accent hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>返回广东全景</span>
            </button>
          )}
          {mapScope !== 'china' && onBackToNational && (
            <button
              type="button"
              onClick={onBackToNational}
              className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-surface/95 px-2.5 py-1.5 text-xs font-medium text-accent shadow-sm backdrop-blur-sm transition hover:bg-accent hover:text-white"
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>返回全国 34 省全景</span>
            </button>
          )}
        </div>
      )}

      {loadingMap && !loadedMap && (
        <div
          style={{ height: isFullscreen ? '100%' : typeof height === 'number' ? `${height}px` : height }}
          className="flex items-center justify-center text-xs text-ink-muted"
        >
          正在加载离线行政区划地图…
        </div>
      )}

      <div
        ref={chartContainerRef}
        style={{
          height: isFullscreen ? '100%' : typeof height === 'number' ? `${height}px` : height,
          touchAction: !compact && (isFullscreen || roamEnabled) ? 'none' : 'pan-y',
        }}
        className={`w-full select-none ${pickCoordinateMode ? 'cursor-crosshair' : ''}`}
      />

      {/* 防滑动冲突手势开关 + 便捷缩放 + 全屏按钮 */}
      {!compact && (
        <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 rounded-lg border border-borderc bg-surface/95 p-1 text-[11px] shadow-sm backdrop-blur-sm">
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setRoamEnabled((v) => !v)}
              className={`inline-flex h-7 items-center justify-center gap-1 rounded px-2 font-medium transition ${
                roamEnabled
                  ? 'bg-accent text-white'
                  : 'bg-canvas text-ink hover:bg-surface-muted'
              }`}
              title={roamEnabled ? '锁定地图，恢复页面顺滑上下滚动' : '解锁单指拖动与缩放地图'}
            >
              {roamEnabled ? <Move className="h-3 w-3 shrink-0" /> : <Lock className="h-3 w-3 shrink-0" />}
              <span className="whitespace-nowrap">{roamEnabled ? '地图拖动中' : '滑页优先'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(4.0, Number((z + 0.3).toFixed(2))))}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
            aria-label="放大地图"
          >
            <ZoomIn className="h-3.5 w-3.5 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.85, Number((z - 0.3).toFixed(2))))}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
            aria-label="缩小地图"
          >
            <ZoomOut className="h-3.5 w-3.5 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoomLevel(defaultZoom);
              setRoamEnabled(false);
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
            aria-label="重置地图视图"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          </button>
          <button
            type="button"
            onClick={handleOpenMapExport}
            className="inline-flex h-7 items-center justify-center gap-1 rounded border border-accent/40 bg-accent-soft px-2 font-semibold text-accent transition hover:bg-accent hover:text-white"
            aria-label="导出当前群落地图为高清 PNG 并分享"
            title="导出当前群落地图为高清 PNG 并分享"
          >
            <Download className="h-3 w-3 shrink-0" />
            <span className="whitespace-nowrap">导出</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="inline-flex h-7 items-center justify-center gap-1 rounded bg-accent px-2 font-medium text-white transition hover:opacity-95"
            aria-label={isFullscreen ? '退出全屏' : '全屏操作地图'}
          >
            {isFullscreen ? <Minimize2 className="h-3 w-3 shrink-0" /> : <Maximize2 className="h-3 w-3 shrink-0" />}
            <span className="whitespace-nowrap">{isFullscreen ? '退出' : '全屏'}</span>
          </button>
        </div>
      )}
      </div>
      {exportOpen && (
        <Suspense fallback={null}>
          <GraphExportModal
            open={exportOpen}
            onClose={() => setExportOpen(false)}
            title={mapExportTitle}
            subtitle={`共 ${villages.length} 处温姓聚落`}
            fileName={mapExportTitle}
            renderPng={handleRenderMapPng}
          />
        </Suspense>
      )}
    </div>
  );
};
