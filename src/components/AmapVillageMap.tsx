import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  MapPin,
  Move,
  Navigation,
  RotateCcw,
  Satellite,
  Settings2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { LineageBranch, Village } from '../types/wen';
import {
  buildAmapMarkerUrl,
  buildAmapNavigationUrl,
  getVillageCity,
} from '../utils/region';

interface AmapVillageMapProps {
  villages: Village[];
  branches: LineageBranch[];
  focusVillage?: Village | null;
  height?: number;
  compact?: boolean;
  onSelectVillage?: (village: Village) => void;
}

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    AMap?: any;
    _AMapSecurityConfig?: { securityJsCode?: string };
  }
}

const STORAGE_KEY = 'wen-amap-js-key';
const STORAGE_SEC = 'wen-amap-security-code';

let amapScriptPromise: Promise<unknown> | null = null;
let loadedKey = '';

function loadAmapScript(key: string, securityCode: string): Promise<unknown> {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  if (window.AMap && loadedKey === key) return Promise.resolve(window.AMap);

  if (amapScriptPromise && loadedKey === key) return amapScriptPromise;

  loadedKey = key;
  if (securityCode) {
    window._AMapSecurityConfig = { securityJsCode: securityCode };
  }

  amapScriptPromise = new Promise((resolve, reject) => {
    const old = document.getElementById('wen-amap-sdk');
    if (old) old.remove();

    const script = document.createElement('script');
    script.id = 'wen-amap-sdk';
    script.async = true;
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(key)}`;
    script.onload = () => {
      if (window.AMap) resolve(window.AMap);
      else reject(new Error('高德地图 SDK 未初始化（请检查 Key 或控制台 Referer 域名白名单是否放行当前访问地址）'));
    };
    script.onerror = () => reject(new Error('无法加载高德地图脚本（请检查网络、Key 或域名白名单）'));
    document.head.appendChild(script);
  });

  return amapScriptPromise;
}

export const AmapVillageMap: React.FC<AmapVillageMapProps> = ({
  villages,
  branches,
  focusVillage = null,
  height = 440,
  compact = false,
  onSelectVillage,
}) => {
  const envKey = (import.meta.env.VITE_AMAP_KEY as string | undefined)?.trim() || '';
  const envSec = (import.meta.env.VITE_AMAP_SECURITY_CODE as string | undefined)?.trim() || '';
  const hasEnvKey = Boolean(envKey);
  const isTouchDevice =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches);

  const [apiKey, setApiKey] = useState<string>(() => envKey || localStorage.getItem(STORAGE_KEY) || '');
  const [secCode, setSecCode] = useState<string>(() => envSec || localStorage.getItem(STORAGE_SEC) || '');
  // 绝不把环境变量中的站点 Key / 密钥回填进页面输入框
  const [draftKey, setDraftKey] = useState(() => (hasEnvKey ? '' : localStorage.getItem(STORAGE_KEY) || ''));
  const [draftSec, setDraftSec] = useState(() => (hasEnvKey ? '' : localStorage.getItem(STORAGE_SEC) || ''));
  const [showKeyForm, setShowKeyForm] = useState(false);

  const [layerMode, setLayerMode] = useState<'satellite' | 'standard'>('satellite');
  // 桌面端默认开启滚轮缩放与拖拽平移，手机触屏默认「滑页优先」防页面滚动冲突
  const [roamEnabled, setRoamEnabled] = useState<boolean>(() => !isTouchDevice);
  const [sdkStatus, setSdkStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [sdkError, setSdkError] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layersRef = useRef<{ satellite?: any; roadNet?: any }>({});

  const branchColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of branches) map[b.name] = b.color;
    return map;
  }, [branches]);

  const mappedVillages = useMemo(() => {
    if (focusVillage) return [focusVillage];
    return villages.filter(
      (v) =>
        v.auditGroup !== '普查入口' &&
        v.auditGroup !== '文物线索' &&
        v.coordinates.lng > 73 &&
        v.coordinates.lat > 3
    );
  }, [villages, focusVillage]);

  // 有 Key 时加载并初始化高德地图 JS API v2
  useEffect(() => {
    if (!apiKey || !mapContainerRef.current) {
      setSdkStatus('idle');
      return;
    }

    let cancelled = false;
    setSdkStatus('loading');
    setSdkError('');

    loadAmapScript(apiKey, secCode)
      .then(() => {
        if (cancelled || !mapContainerRef.current || !window.AMap) return;
        const AMap = window.AMap;

        const useVectorDots = !focusVillage && mappedVillages.length > 200;
        let minLng = Infinity;
        let maxLng = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;
        for (const v of mappedVillages) {
          if (v.coordinates.lng < minLng) minLng = v.coordinates.lng;
          if (v.coordinates.lng > maxLng) maxLng = v.coordinates.lng;
          if (v.coordinates.lat < minLat) minLat = v.coordinates.lat;
          if (v.coordinates.lat > maxLat) maxLat = v.coordinates.lat;
        }
        const isWideNational = !focusVillage && mappedVillages.length > 1 && maxLng - minLng > 28;
        const center = focusVillage
          ? [focusVillage.coordinates.lng, focusVillage.coordinates.lat]
          : isWideNational
            ? [105.5, 35.0]
            : mappedVillages.length >= 1
              ? [(minLng + maxLng) / 2, (minLat + maxLat) / 2]
              : [113.45, 23.2];

        const map = new AMap.Map(mapContainerRef.current, {
          zoom: focusVillage ? 16 : isWideNational ? 4.3 : 7.5,
          center,
          dragEnable: roamEnabled,
          scrollWheel: roamEnabled,
          touchZoom: roamEnabled,
          doubleClickZoom: roamEnabled,
        });

        const satellite = new AMap.TileLayer.Satellite();
        const roadNet = new AMap.TileLayer.RoadNet();
        layersRef.current = { satellite, roadNet };
        if (layerMode === 'satellite') {
          map.add([satellite, roadNet]);
        }

        const infoWindow = new AMap.InfoWindow({
          offset: new AMap.Pixel(0, useVectorDots ? -10 : -24),
        });

        const openVillageInfo = (v: Village, pos: unknown) => {
          const city = getVillageCity(v);
          const markerUrl = buildAmapMarkerUrl(v.coordinates.lng, v.coordinates.lat, v.name);
          const navUrl = buildAmapNavigationUrl(v.coordinates.lng, v.coordinates.lat, v.name);
          const html = `
            <div style="font-family:system-ui;min-width:210px;max-width:260px;padding:2px 4px;">
              <div style="font-weight:700;font-size:14px;color:#1a2326;">${v.name}</div>
              <div style="font-size:11px;color:#5a6468;margin-top:2px;">${city} · ${v.district} · ${v.town}</div>
              <div style="font-size:11px;color:#1d5456;margin-top:4px;">${v.ancestralHall.shrineName || v.ancestralHall.hallName}</div>
              <div style="font-size:11px;color:#7a6a58;margin-top:2px;">坐标：${v.coordinates.lng.toFixed(4)}°E, ${v.coordinates.lat.toFixed(4)}°N</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
                ${v.coordinates.precision === 'exact' ? `<a href="${navUrl}" target="_blank" rel="noopener noreferrer" style="background:#1d5456;color:#fff;padding:4px 8px;border-radius:6px;font-size:11px;text-decoration:none;">高德导航到村口 ↗</a>` : '区域参考点，非村口'}
                <a href="${markerUrl}" target="_blank" rel="noopener noreferrer" style="border:1px solid #cbd2c6;color:#1a2326;padding:4px 8px;border-radius:6px;font-size:11px;text-decoration:none;">高德打开 ↗</a>
              </div>
            </div>
          `;
          infoWindow.setContent(html);
          infoWindow.open(map, pos);
          if (!focusVillage && onSelectVillage && mappedVillages.length === 1) {
            onSelectVillage(v);
          }
        };

        // 超过 200 处海量标点时改用矢量 CircleMarker 渲染，确保 60fps 流畅不卡顿
        const overlays = mappedVillages.map((v) => {
          const color =
            focusVillage?.id === v.id ? '#C84B31' : branchColorMap[v.clusterGroup] || '#1D5456';
          if (useVectorDots) {
            const dot = new AMap.CircleMarker({
              center: [v.coordinates.lng, v.coordinates.lat],
              radius: 5.5,
              fillColor: color,
              fillOpacity: 0.88,
              strokeColor: '#ffffff',
              strokeWeight: 1.2,
              cursor: 'pointer',
              zIndex: 10,
            });
            dot.on('click', () => openVillageInfo(v, [v.coordinates.lng, v.coordinates.lat]));
            return dot;
          }

          const marker = new AMap.Marker({
            position: [v.coordinates.lng, v.coordinates.lat],
            title: v.name,
            content: `<div style="display:flex;align-items:center;gap:4px;transform:translate(-50%,-100%);">
              <span style="width:14px;height:14px;border-radius:999px;background:${color};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);display:inline-block;"></span>
              ${
                focusVillage || mappedVillages.length <= 12
                  ? `<span style="background:rgba(20,30,32,.88);color:#fff;font-size:11px;padding:1px 6px;border-radius:4px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.25);">${v.name}</span>`
                  : ''
              }
            </div>`,
          });

          marker.on('click', () => openVillageInfo(v, marker.getPosition()));
          return marker;
        });

        map.add(overlays);
        if (!focusVillage && !isWideNational && mappedVillages.length > 1) {
          if (useVectorDots && Number.isFinite(minLng) && maxLng > minLng && maxLat > minLat) {
            const bounds = new AMap.Bounds([minLng, minLat], [maxLng, maxLat]);
            map.setBounds(bounds, false, [40, 40, 40, 40]);
          } else {
            map.setFitView(overlays, false, [45, 45, 45, 45]);
          }
        }

        mapInstanceRef.current = map;
        setSdkStatus('ready');
      })
      .catch((err) => {
        if (!cancelled) {
          setSdkStatus('error');
          setSdkError(err instanceof Error ? err.message : '高德地图加载失败');
        }
      });

    return () => {
      cancelled = true;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.destroy();
        mapInstanceRef.current = null;
      }
    };
  }, [apiKey, secCode, focusVillage, mappedVillages, branchColorMap, onSelectVillage]);

  // 动态切换标准/卫星图层
  useEffect(() => {
    const map = mapInstanceRef.current;
    const { satellite, roadNet } = layersRef.current;
    if (!map || !satellite || !roadNet) return;
    if (layerMode === 'satellite') {
      map.add([satellite, roadNet]);
    } else {
      map.remove([satellite, roadNet]);
    }
  }, [layerMode]);

  // 动态切换手势防冲突锁定
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    map.setStatus({
      dragEnable: roamEnabled,
      scrollWheel: roamEnabled,
      touchZoom: roamEnabled,
      doubleClickZoom: roamEnabled,
    });
  }, [roamEnabled]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = draftKey.trim();
    const cleanedSec = draftSec.trim();
    if (cleanedKey) {
      localStorage.setItem(STORAGE_KEY, cleanedKey);
      if (cleanedSec) localStorage.setItem(STORAGE_SEC, cleanedSec);
      else localStorage.removeItem(STORAGE_SEC);
    } else {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_SEC);
    }
    setApiKey(cleanedKey);
    setSecCode(cleanedSec);
    setShowKeyForm(false);
  };

  // 无 Key 或加载报错时：提供“零 Key 直达高德精准村口”体验 + 一键配置 Key 入口
  if (!apiKey || sdkStatus === 'error') {
    const precisionLabel = (p?: string) =>
      p === 'exact' ? '精确村口/宗祠坐标' : p === 'town' ? '镇街级近似坐标' : '区县级近似坐标';

    return (
      <div className="rounded-xl bg-canvas/80 p-3.5 sm:p-5">
        {sdkStatus === 'error' && (
          <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            站内高德图层未能加载（{sdkError}），已自动切换为免 Key 直达高德精准村口模式。
          </div>
        )}

        {focusVillage ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                  <Satellite className="h-3.5 w-3.5" />
                  <span>{focusVillage.coordinates.precision === 'exact' ? '高德精准村口定位与一键导航' : '区域参考点，非村口'}</span>
                </div>
                <div className="mt-1 font-serif text-base font-bold text-ink">
                  {focusVillage.name}
                  {focusVillage.ancestralHall.shrineName
                    ? ` · ${focusVillage.ancestralHall.shrineName}`
                    : ''}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  经纬度：{focusVillage.coordinates.lng.toFixed(4)}°E,{' '}
                  {focusVillage.coordinates.lat.toFixed(4)}°N（
                  {precisionLabel(focusVillage.coordinates.precision)}）
                </div>
                {focusVillage.coordinates.note && (
                  <div className="mt-0.5 text-[11px] text-accent-secondary">
                    {focusVillage.coordinates.note}
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <a
                href={buildAmapMarkerUrl(
                  focusVillage.coordinates.lng,
                  focusVillage.coordinates.lat,
                  focusVillage.name
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2.5 text-xs font-medium text-white shadow-sm transition hover:opacity-95"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>高德地图查看位置</span>
                <ExternalLink className="h-3 w-3" />
              </a>
              {focusVillage.coordinates.precision === 'exact' && <a
                href={buildAmapNavigationUrl(
                  focusVillage.coordinates.lng,
                  focusVillage.coordinates.lat,
                  focusVillage.name
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-accent bg-surface px-3.5 py-2.5 text-xs font-medium text-accent transition hover:bg-accent-soft"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>高德一键路线导航</span>
                <ExternalLink className="h-3 w-3" />
              </a>}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Satellite className="h-4 w-4 text-accent" />
                  <span>高德地图快速查看（免 Key 即刻可用）</span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">
                  镇街和区县参考点不代表村口。点击可在高德地图查看位置；若配置免费高德
                  Web JS Key，还可直接在本页嵌入可交互卫星地图。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowKeyForm((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                <KeyRound className="h-3.5 w-3.5 text-accent" />
                <span>{showKeyForm ? '收起 Key 配置' : '配置高德 Key 开启站内卫星图'}</span>
              </button>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {mappedVillages.slice(0, 12).map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between rounded-xl border border-borderc bg-surface p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 text-[11px] text-ink-muted">
                      <span>
                        {getVillageCity(v)} · {v.district}
                      </span>
                      <span className="font-mono text-[10px]">
                        {v.coordinates.lng.toFixed(2)}, {v.coordinates.lat.toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-1 font-serif text-sm font-bold text-ink">{v.name}</div>
                    <div className="mt-0.5 truncate text-[11px] text-accent-secondary">
                      {v.ancestralHall.shrineName || v.town}
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <a
                      href={buildAmapMarkerUrl(v.coordinates.lng, v.coordinates.lat, v.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-accent px-2 py-1.5 text-[11px] font-medium text-white hover:opacity-95"
                    >
                      <Compass className="h-3 w-3" />
                      <span>{v.coordinates.precision === 'exact' ? '高德看村口' : '高德看区域'} ↗</span>
                    </a>
                    {onSelectVillage && (
                      <button
                        type="button"
                        onClick={() => onSelectVillage(v)}
                        className="rounded-md border border-borderc bg-canvas px-2 py-1.5 text-[11px] text-ink hover:border-accent"
                      >
                        档案
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {mappedVillages.length > 12 && (
              <p className="mt-3 text-center text-[11px] text-ink-muted">
                当前筛选共 {mappedVillages.length} 处村落，以上展示前 12 处快捷入口；可按地市或区县缩小范围，或点入任意村落详情页一键高德导航。
              </p>
            )}
          </div>
        )}

        {/* 单村详情页下的折叠配置 Key 按钮（仅在未配置站点环境变量时可见） */}
        {!hasEnvKey && focusVillage && (
          <div className="mt-3 border-t border-borderc pt-2.5">
            <button
              type="button"
              onClick={() => setShowKeyForm((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-accent"
            >
              <KeyRound className="h-3 w-3" />
              <span>{showKeyForm ? '收起站内卫星图 Key 设置' : '有高德 Web JS Key？点此开启站内交互卫星图'}</span>
            </button>
          </div>
        )}

        {!hasEnvKey && showKeyForm && (
          <form
            onSubmit={handleSaveKey}
            className="mt-3 rounded-xl border border-borderc bg-surface p-3.5 text-xs"
          >
            <div className="font-semibold text-ink">
              配置高德开放平台 Web 端 (JS API) Key（仅保存在本机浏览器）
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              也可在项目根目录 `.env.local` 中写入 `VITE_AMAP_KEY` 与 `VITE_AMAP_SECURITY_CODE`。
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={draftKey}
                onChange={(e) => setDraftKey(e.target.value)}
                placeholder="输入高德 Web JS Key"
                className="w-full rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
              <input
                type="password"
                value={draftSec}
                onChange={(e) => setDraftSec(e.target.value)}
                placeholder="安全密钥 securityJsCode（推荐填写）"
                className="w-full rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="submit"
                className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white"
              >
                保存并开启站内高德卫星图
              </button>
              {apiKey && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    localStorage.removeItem(STORAGE_SEC);
                    setApiKey('');
                    setSecCode('');
                    setDraftKey('');
                    setDraftSec('');
                    setShowKeyForm(false);
                  }}
                  className="rounded-lg border border-borderc px-3 py-1.5 text-xs text-ink-muted hover:text-ink"
                >
                  清除已保存 Key
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    );
  }

  // 已配置 Key：展示实时可交互高德地图（支持卫星影像 + 路网 + 防滑冲突控制）
  return (
    <div className="relative w-full">
      <div
        ref={mapContainerRef}
        style={{
          height: `${height}px`,
          touchAction: roamEnabled ? 'none' : 'pan-y',
        }}
        className="w-full bg-surface-muted"
      />

      {sdkStatus === 'loading' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-canvas/80 text-xs text-ink-muted backdrop-blur-sm">
          正在加载高德精准村口卫星图...
        </div>
      )}

      {/* 左上角图层切换：卫星影像 ↔ 标准地图 */}
      <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1 rounded-lg border border-borderc bg-surface/95 p-1 text-[11px] shadow-sm backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setLayerMode('satellite')}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
            layerMode === 'satellite' ? 'bg-accent text-white' : 'text-ink hover:bg-surface-muted'
          }`}
        >
          <Satellite className="h-3 w-3" />
          <span>卫星村口</span>
        </button>
        <button
          type="button"
          onClick={() => setLayerMode('standard')}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium transition ${
            layerMode === 'standard' ? 'bg-accent text-white' : 'text-ink hover:bg-surface-muted'
          }`}
        >
          <Layers className="h-3 w-3" />
          <span>标准图</span>
        </button>
      </div>

      {/* 右上角快捷：单村高德直达（站点环境变量已配置 Key 时绝不暴露设置与密钥表单） */}
      <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1">
        {focusVillage?.coordinates.precision === 'exact' && (
          <a
            href={buildAmapNavigationUrl(
              focusVillage.coordinates.lng,
              focusVillage.coordinates.lat,
              focusVillage.name
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-medium text-white shadow-sm hover:opacity-95"
          >
            <Navigation className="h-3 w-3" />
            <span>导航去村口</span>
          </a>
        )}
        {!hasEnvKey && (
          <button
            type="button"
            onClick={() => setShowKeyForm((v) => !v)}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderc bg-surface/95 text-ink shadow-sm backdrop-blur-sm transition hover:text-accent"
            title="本地自定义高德 Key 设置"
          >
            <Settings2 className="h-3.5 w-3.5 shrink-0" />
          </button>
        )}
      </div>

      {!hasEnvKey && showKeyForm && (
        <form
          onSubmit={handleSaveKey}
          className="absolute right-2.5 top-12 z-20 w-72 rounded-xl border border-borderc bg-surface p-3 text-xs shadow-lg"
        >
          <div className="font-semibold text-ink">修改或清除本地高德 Web JS Key</div>
          <input
            type="text"
            value={draftKey}
            onChange={(e) => setDraftKey(e.target.value)}
            placeholder="高德 Web JS Key"
            className="mt-2 w-full rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs text-ink"
          />
          <input
            type="password"
            value={draftSec}
            onChange={(e) => setDraftSec(e.target.value)}
            placeholder="安全密钥 securityJsCode"
            className="mt-1.5 w-full rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs text-ink"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="submit" className="rounded bg-accent px-2.5 py-1 text-white">
              应用
            </button>
            <button
              type="button"
              onClick={() => {
                localStorage.removeItem(STORAGE_KEY);
                localStorage.removeItem(STORAGE_SEC);
                setApiKey('');
                setSecCode('');
                setDraftKey('');
                setDraftSec('');
                setShowKeyForm(false);
              }}
              className="text-ink-muted hover:text-red-600"
            >
              切回免 Key 模式
            </button>
          </div>
        </form>
      )}

      {/* 右下角：交互锁定切换 + 放大缩小 + 重置 */}
      <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 rounded-lg border border-borderc bg-surface/95 p-1 text-[11px] shadow-sm backdrop-blur-sm">
        {!compact && (
          <button
            type="button"
            onClick={() => setRoamEnabled((v) => !v)}
            className={`inline-flex h-7 items-center justify-center gap-1 rounded px-2 font-medium transition ${
              roamEnabled ? 'bg-accent text-white' : 'bg-canvas text-ink hover:bg-surface-muted'
            }`}
          >
            {roamEnabled ? <Move className="h-3 w-3 shrink-0" /> : <Lock className="h-3 w-3 shrink-0" />}
            <span className="whitespace-nowrap">{roamEnabled ? '可缩放拖拽' : '滑页优先'}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomIn()}
          className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
          aria-label="放大"
        >
          <ZoomIn className="h-3.5 w-3.5 shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => mapInstanceRef.current?.zoomOut()}
          className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
          aria-label="缩小"
        >
          <ZoomOut className="h-3.5 w-3.5 shrink-0" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapInstanceRef.current;
            if (!map) return;
            if (focusVillage) {
              map.setZoomAndCenter(16, [
                focusVillage.coordinates.lng,
                focusVillage.coordinates.lat,
              ]);
            } else if (mappedVillages.length > 1) {
              let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
              for (const v of mappedVillages) {
                if (v.coordinates.lng < minLng) minLng = v.coordinates.lng;
                if (v.coordinates.lng > maxLng) maxLng = v.coordinates.lng;
                if (v.coordinates.lat < minLat) minLat = v.coordinates.lat;
                if (v.coordinates.lat > maxLat) maxLat = v.coordinates.lat;
              }
              if (maxLng - minLng > 28) {
                map.setZoomAndCenter(4.3, [105.5, 35.0]);
              } else if (window.AMap && maxLng > minLng && maxLat > minLat) {
                map.setBounds(new window.AMap.Bounds([minLng, minLat], [maxLng, maxLat]), false, [40, 40, 40, 40]);
              } else {
                map.setFitView();
              }
            }
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
          aria-label="重置视图"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
    </div>
  );
};
