import { RouteEvidence } from '../components/EvidenceLink';
import { flattenPoemChars, generationAt } from '../utils/poemEvidence.js';
import { hallEvidence } from '../utils/hallEvidence.js';
import { navigationLabel } from '../navigation.js';
import { FamilyTree } from '../components/FamilyTree';
import {topics,coverage,residenceNote,relatedRecords,findingEvidence,isOriginalArtifact} from '../coverage.js';
import peopleDb from '../../data/people/people.json';
import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  Camera,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileEdit,
  GitBranch,
  GitCommitHorizontal,
  Image as ImageIcon,
  Map as MapIcon,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Newspaper,
  PenLine,
  Satellite,
  ScrollText,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { useUserShelf } from '../hooks/useUserShelf';
import { ImageLightbox, type LightboxItem } from '../components/ImageLightbox';
import { PrintButton, PrintChronicleSheetHeader } from '../components/PrintChronicleBar';
import { DetailPageSkeleton } from '../components/ParchmentSkeleton';
import { RegionClusterMap } from '../components/RegionClusterMap';
import { AmapVillageMap } from '../components/AmapVillageMap';
import {
  SourceGradeBadge,
  VerificationBadge,
} from '../components/StatusBadges';
import { buildAmapNavigationUrl, getVillageCity, shortCityName } from '../utils/region';

const GenerationCalculatorModal = lazy(() =>
  import('../components/GenerationCalculatorModal').then((m) => ({
    default: m.GenerationCalculatorModal,
  }))
);

export const VillageDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isLocalEditable,
    villages,
    loadingVillages,
    villagesError,
    refreshVillages,
    lineageData,
    ensureLineageLoaded,
    getVillageDetail,
    ensureVillageDetail,
    openGlossary,
    openContribution,
  } = useApp();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [showAllFindings, setShowAllFindings] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [calcIndex, setCalcIndex] = useState<number>();
  const [detailMapTab, setDetailMapTab] = useState<'photo' | 'offline' | 'amap'>('offline');
  const [loadingDetail, setLoadingDetail] = useState(false);
  const { favoriteIds, isFavorite, toggleFavorite, recordRecent } = useUserShelf();
  const activeSection = useScrollSpy([
    'sec-intro',
    'sec-lineage',
    'sec-poem',
    'sec-timeline',
    'sec-gallery',
    'sec-news',
  ]);

  const [cachedId,setCachedId] = useState('');
  const village = id ? getVillageDetail(id) : undefined;

  useEffect(()=>{
    if (!import.meta.env.PROD || !village?._detailLoaded || !village._shard || !('serviceWorker' in navigator)) return;
    const channel = new MessageChannel();
    let active = true;
    channel.port1.onmessage = e=>{ if (active && e.data===true) setCachedId(village.id); };
    void navigator.serviceWorker.ready.then(reg=>{
      if (active) reg.active?.postMessage({type:'SAVE_DETAIL',shard:village._shard,id:village.id},[channel.port2]);
    }).catch(()=>{});
    return ()=>{ active=false; channel.port1.close(); };
  },[village?.id,village?._shard,village?._detailLoaded]);

  useEffect(() => {
    void ensureLineageLoaded();
  }, [ensureLineageLoaded]);

  useEffect(() => {
    if (!id) return;
    if (village?._detailLoaded) {
      setLoadingDetail(false);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    void ensureVillageDetail(id)
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, village?._detailLoaded, ensureVillageDetail]);

  const realPhotos = useMemo(() => {
    if (!village) return [];
    return village.images
      .map((img, idx) => ({ img, idx }))
      .filter(({ img }) => isOriginalArtifact(img));
  }, [village]);

  const hasRealPhotos = realPhotos.length > 0;

  const lightboxItems = useMemo<LightboxItem[]>(() => {
    if (!village) return [];
    return village.images.map((img) => {
      const isReal =
        ['public_photo', 'historical_doc'].includes(img.kind) &&
        !img.url.startsWith('/images/ai/');
      return {
        url: img.url,
        caption: img.caption,
        badgeText:
          img.kind === 'historical_doc'
            ? '历史原件'
            : isReal
              ? '公版实拍'
              : 'AI 风貌示意',
        badgeTone: isReal ? 'emerald' : 'muted',
        source: img.source,
        sourceUrl: img.sourceUrl,
      };
    });
  }, [village]);

  const { hallName, shrineName } = hallEvidence(village?.ancestralHall);
  const poemChars = flattenPoemChars(village?.lineage?.generationPoem);
  const seoRegionLabel = village
    ? [village.regionPath[0], shortCityName(getVillageCity(village)), village.district]
        .filter((s, i, a) => Boolean(s) && s !== a[i - 1])
        .join('')
    : '';
  useDocumentMeta({
    title: village ? `${village.name}（${seoRegionLabel}）` : '村落档案',
    description: village
      ? `${seoRegionLabel}${village.town}${village.name}温姓村落档案：${shrineName ? `${shrineName}，` : ''}${village.summary}`
      : undefined,
    canonicalPath: id ? `/villages/${encodeURIComponent(id)}` : '/villages',
  });

  useEffect(() => {
    setLightboxIndex(null);
    setShowAllFindings(false);
  }, [id]);

  useEffect(() => {
    setDetailMapTab(hasRealPhotos ? 'photo' : 'offline');
  }, [village?.id, hasRealPhotos]);

  useEffect(() => {
    if (village?._detailLoaded) recordRecent(village.id);
  }, [village?.id, village?._detailLoaded, recordRecent]);

  const sortedFindings = useMemo(() => {
    if (!village) return [];
    return (village.findings ?? [])
      .map(f => ({ f, evidence: findingEvidence(village, f) }))
      .sort((a, b) => b.evidence.complete.length - a.evidence.complete.length);
  }, [village]);

  const params = new URLSearchParams(location.search);
  const finding = params.get('finding');
  const requestedTopic = params.get('topic') || '';
  const evidenceTopics = topics.filter(t=>t!=='实拍或原件');
  const activeTopic = evidenceTopics.includes(requestedTopic) ? requestedTopic : '';
  const byTopic = (topic:string) => sortedFindings.filter(({evidence}) =>
    evidence.complete.includes(topic) || evidence.pending.includes(topic));
  const shownFindings = finding ? sortedFindings.filter(({f})=>f.item===finding) : activeTopic ? byTopic(activeTopic) : sortedFindings;

  if (!village || (!village._detailLoaded && loadingDetail)) {
    if (loadingDetail || (loadingVillages && villages.length === 0)) {
      return <DetailPageSkeleton />;
    }
    if (villagesError) {
      return (
        <div className="mx-auto max-w-4xl px-4 py-20 text-center">
          <h1 className="font-serif text-xl font-bold text-ink">村落档案加载波动</h1>
          <p className="mt-2 text-xs text-ink-muted">{villagesError}</p>
          <button
            type="button"
            onClick={() => void refreshVillages()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white"
          >
            <span>重新加载档案</span>
          </button>
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-serif text-2xl font-bold text-ink">未找到该村落档案</h1>
        <p className="mt-2 text-sm text-ink-muted">该村落可能尚未收录或链接编号有误。</p>
        <Link
          to="/villages"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回全国村落名录</span>
        </Link>
      </div>
    );
  }

  if (!village._detailLoaded) return (
    <section className="mx-auto max-w-xl p-8 text-center">
      <h1 className="font-serif text-xl">{village.name}</h1>
      <p className="my-4">当前设备尚未载入完整村档，请联网后重试。</p>
      <button className="mr-4 text-accent underline" onClick={()=>window.location.reload()}>重新加载</button>
      <Link to="/villages">返回名录</Link>
    </section>
  );

  const inGuangdong = village.regionPath[0] === '广东省';
  const villageCity = getVillageCity(village);
  const navigationUrl = buildAmapNavigationUrl(village);
  const isQingyuanVillage = villageCity === '清远市';
  const materials = coverage(village);
  const nearbyVillages = villages
    .filter((v) => v.id !== village.id && (v.district === village.district || getVillageCity(v) === villageCity))
    .sort((a, b) => (a.district === village.district ? -1 : 1) - (b.district === village.district ? -1 : 1))
    .slice(0, 4);

  return (
    <div className="pb-10">
      {/* 下滑吸顶：村落档案专属标题栏 + 章节锚点速达 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                to={`/villages?province=${encodeURIComponent(village.regionPath[0])}&city=${encodeURIComponent(villageCity)}${isQingyuanVillage ? `&district=${encodeURIComponent(village.district)}` : ''}`}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink hover:border-accent hover:text-accent"
                onClick={event=>{
                  if (location.state?.fromDirectory && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
                    event.preventDefault();
                    navigate(-1);
                  }
                }}
                aria-label="返回村落列表"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </Link>
              <div className="min-w-0">
                <div className="truncate font-serif text-sm font-bold text-ink sm:text-base">
                  {village.name}
                </div>
                <div className="truncate text-[10px] text-ink-muted sm:text-[11px]">
                  {[shortCityName(villageCity),village.district,village.town].filter((s,i,a) => s !== a[i-1]).join(' · ')}
                </div>
              </div>
            </div>

            {isLocalEditable && inGuangdong && (<Link
              to={`/editor?id=${encodeURIComponent(village.id)}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink hover:border-accent hover:text-accent sm:hidden"
            >
              <FileEdit className="h-3 w-3" />
              <span>编辑</span>
            </Link>)}
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-[11px] sm:text-xs">
            {[
              { id: 'sec-intro', href: '#sec-intro', label: '概况' },
              { id: 'sec-lineage', href: '#sec-lineage', label: '迁徙世系' },
              { id: 'sec-poem', href: '#sec-poem', label: '字辈' },
              { id: 'sec-timeline', href: '#sec-timeline', label: '历史' },
              { id: 'sec-gallery', href: '#sec-gallery', label: '图库' },
              { id: 'sec-news', href: '#sec-news', label: '新闻来源' },
            ].map((item) => {
              const active = activeSection === item.id;
              return (
                <Link
                  key={item.href}
                  replace state={location.state}
                  to={location.pathname+location.search+item.href}
                  aria-current={active ? 'location' : undefined}
                  className={`shrink-0 rounded-full border px-2.5 py-1 font-medium transition ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {isLocalEditable && inGuangdong && (<Link
              to={`/editor?id=${encodeURIComponent(village.id)}`}
              className="hidden shrink-0 items-center gap-1 rounded-full bg-accent px-3 py-1 font-medium text-white hover:opacity-95 sm:inline-flex"
            >
              <FileEdit className="h-3 w-3" />
              <span>补充/编辑</span>
            </Link>)}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-3 pt-4 sm:px-6 sm:pt-6">
        {/* A4 打印/PDF 专用方志抬头（屏幕隐藏，打印时显现） */}
        <PrintChronicleSheetHeader
          title={village.name}
          region={village.regionPath.filter((s, i, a) => Boolean(s) && s !== a[i - 1]).join(' · ')}
          subtitle={[hallName, shrineName].filter(Boolean).join(' · ')}
          eyebrow="中华温氏村落志 · 单村典藏方志印本"
        />

        {/* 面包屑（移动端单行清爽滑动） */}
        <div className="print-hidden no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-xs text-ink-muted">
          <Link to="/" className="hover:text-accent">
            首页
          </Link>
          <span>/</span>
          <Link to="/villages" className="hover:text-accent">
            村落检索
          </Link>
          <span>/</span>
          <Link
            to={`/villages?province=${encodeURIComponent(village.regionPath[0])}&city=${encodeURIComponent(villageCity)}`}
            className="hover:text-accent"
          >
            {villageCity}
          </Link>
          <span>/</span>
          <Link
            to={`/villages?province=${encodeURIComponent(village.regionPath[0])}&city=${encodeURIComponent(villageCity)}&district=${encodeURIComponent(village.district)}`}
            className="hover:text-accent"
          >
            {village.district}
          </Link>
          <span>/</span>
          <span className="font-medium text-ink">{village.name}</span>
        </div>

        {/* 1. 基础名片 + 迷你区位群落图 */}
        <section className="exhibit-card mt-4 overflow-hidden rounded-2xl">
          <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-12 lg:gap-6 lg:p-8">
            <div className="min-w-0 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <h1 className="min-w-0 flex-1 font-serif text-2xl font-bold leading-snug text-ink sm:text-3xl lg:text-4xl">
                  {village.name}
                </h1>
                <div className="print-hidden flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(village.id)}
                    aria-pressed={isFavorite(village.id)}
                    title={isFavorite(village.id) ? '取消收藏本村' : '收藏本村到收藏夹'}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      isFavorite(village.id)
                        ? 'border-amber-500/45 bg-amber-50 text-amber-800 shadow-sm dark:bg-amber-950/50 dark:text-amber-200'
                        : 'border-borderc bg-canvas text-ink-muted hover:border-accent hover:text-accent'
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isFavorite(village.id) ? 'fill-amber-500 text-amber-500' : ''
                      }`}
                    />
                    <span>{isFavorite(village.id) ? '已收藏' : '收藏本村'}</span>
                  </button>
                  <PrintButton
                    compact
                    label="打印/PDF"
                    onBeforePrint={() => setShowAllFindings(true)}
                    className="rounded-full"
                  />
                  {isFavorite(village.id) && (
                    <Link
                      to="/villages?feature=favorites"
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-borderc bg-canvas px-2.5 py-1.5 text-[11px] font-medium text-accent transition hover:border-accent hover:bg-accent-soft"
                    >
                      <span>收藏夹 ({favoriteIds.length}) →</span>
                    </Link>
                  )}
                </div>
              </div>

              {village.aliases && village.aliases.length > 0 && (
                <p className="mt-1.5 text-xs text-ink-muted">
                  别名 / 俗称：{village.aliases.join('、')}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <VerificationBadge status={village.verificationStatus} />
                <Link className="rounded-full border border-accent/40 px-3 py-1 text-xs font-medium text-accent" to={'/roots?tab=read&ids='+encodeURIComponent(village.id)}>以此村寻根 →</Link>
                <Link className="rounded-full border border-accent/40 px-3 py-2 text-xs font-medium text-accent" to={'/villages/'+encodeURIComponent(village.id)+'/booklet'}>村落档案册 · 查看与打印</Link>
                {cachedId===village.id && <span className="text-[11px] text-ink-muted">文字已缓存，可离线回看 · 图片和地图可能需联网</span>}
                {materials.score !== null && !materials.complete.includes('温姓居住') &&
                  sortedFindings.some(({ evidence }) => evidence.reason.includes('农业登记')) && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] text-amber-800">
                      有农业登记 · 居住待核
                    </span>
                  )}
                {sortedFindings.some(({ f, evidence }) => evidence.complete.includes('世系') &&
                  /族谱|谱页|家谱|宗谱/.test(f.source + f.item)) && materials.score !== null && (
                    <span className="rounded-full border border-borderc bg-canvas px-2.5 py-0.5 text-[11px] text-ink-muted">
                      世系有谱牒依据
                    </span>
                  )}
                {materials.score !== null && (
                  <a
                    href="#sec-lineage"
                    onClick={e=>{
                      e.preventDefault();
                      navigate(location.pathname+location.search+'#sec-lineage',{replace:true,state:location.state});
                    }}
                    className="inline-flex items-center rounded-full border border-accent/30 bg-accent-soft/70 px-2.5 py-0.5 text-[11px] font-medium text-accent transition hover:bg-accent hover:text-white"
                  >
                    材料覆盖 {materials.score}%
                  </a>
                )}
                {village.dialectGroup && !/待考|待核|未知/.test(village.dialectGroup) && (
                  <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                    {village.dialectGroup}
                  </span>
                )}
                <span className="inline-flex items-center rounded-full border border-borderc bg-canvas px-2.5 py-0.5 text-[11px] text-ink-muted">
                  {village.settlementType}
                </span>
                {village.auditGroup &&
                  !/P\d|逐县|深挖|扫盲|下沉|补录|补查|普查|收录|深化|2026/.test(village.auditGroup) && (
                    <span className="inline-flex items-center rounded-full border border-borderc bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                      {village.auditGroup}
                    </span>
                  )}
              </div>

            <div className="mt-4 flex items-start gap-2 text-sm text-ink">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <span className="font-medium">{village.regionPath.filter((s,i,a) => s !== a[i-1]).join(' / ')}</span>
            </div>

            {!materials.complete.includes('温姓居住') && <p className="mt-4 border-l-2 border-accent pl-3 text-sm text-ink">
              {residenceNote(materials)} <Link className="text-accent underline" state={location.state} to="?topic=温姓居住#sec-evidence">核对材料</Link>
            </p>}
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">{village.summary}</p>

            {/* 堂号与宗祠速览卡片 */}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-borderc bg-canvas/80 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <Building2 className="h-3.5 w-3.5 text-accent" />
                  <span>
                    所属
                    <button
                      type="button"
                      onClick={() => openGlossary('堂号')}
                      className="glossary-trigger ml-1"
                    >
                      堂号
                    </button>
                    与宗祠
                  </span>
                </div>
                <div className="mt-1 font-serif text-base font-bold text-ink">
                  {hallName || '堂号待核'}
                </div>
                {shrineName && (
                  <div className="mt-0.5 text-xs font-medium text-accent">
                    {shrineName}
                  </div>
                )}
                {village.ancestralHall.locationNote && (
                  <div className="mt-1 text-[11px] text-ink-muted">
                    {village.ancestralHall.locationNote}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-borderc bg-canvas/80 p-3.5">
                <div className="flex items-center gap-1.5 text-xs text-ink-muted">
                  <ScrollText className="h-3.5 w-3.5 text-accent" />
                  <span>所属温氏支脉群落</span>
                </div>
                <div className="mt-1 text-sm font-bold text-ink">{village.lineage.branchName}</div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  参考坐标：{village.coordinates.lng.toFixed(3)}°E,{' '}
                  {village.coordinates.lat.toFixed(3)}°N
                </div>
                <div className="mt-1 text-[11px] text-accent-secondary">
                  {navigationLabel(village.coordinates)}
                  {village.coordinates.note && <div>{village.coordinates.note}</div>}
                  {village.coordinates.source && <div>坐标来源 · {village.coordinates.source}</div>}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {village.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-borderc bg-surface-muted px-2.5 py-0.5 text-xs text-ink-muted"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* 右侧展窗：宗祠实拍前置（有实拍时默认展示） ↔ 离线行政群落图 ↔ 高德村口导航 */}
          <div className="min-w-0 lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-borderc bg-canvas">
              <div className="print-hidden flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted px-3 py-2 text-xs">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-borderc bg-surface p-0.5 text-[11px]">
                  {hasRealPhotos && (
                    <button
                      type="button"
                      onClick={() => setDetailMapTab('photo')}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition ${
                        detailMapTab === 'photo'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      <Camera className="h-3 w-3 shrink-0" />
                      <span>实拍封面</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDetailMapTab('offline')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition ${
                      detailMapTab === 'offline'
                        ? 'bg-accent text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <MapIcon className="h-3 w-3 shrink-0" />
                    <span>
                      {isQingyuanVillage
                        ? '清远区位图'
                        : `${village.regionPath[0].replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '')}区位图`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailMapTab('amap')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition ${
                      detailMapTab === 'amap'
                        ? 'bg-accent text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <Satellite className="h-3 w-3 shrink-0" />
                    <span>{navigationUrl ? '高德村口' : '高德参考'}</span>
                  </button>
                </div>

                {navigationUrl && <a
                  href={navigationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                >
                  <Navigation className="h-3 w-3 shrink-0" />
                  <span>高德导航去村口 ↗</span>
                </a>}
              </div>

              {detailMapTab === 'photo' && hasRealPhotos ? (() => {
                const heroPhoto = realPhotos[0];
                return (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(heroPhoto.idx)}
                    className="group relative block h-[265px] w-full overflow-hidden bg-surface-muted text-left"
                  >
                    <img
                      src={heroPhoto.img.url}
                      alt={heroPhoto.img.caption}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                      <Camera className="h-3 w-3 shrink-0" />
                      <span>
                        {heroPhoto.img.kind === 'historical_doc' ? '历史原件' : '宗祠 / 村貌实拍'}
                      </span>
                    </div>
                    <div className="absolute right-2.5 top-2.5 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                      {realPhotos.length > 1
                        ? `共 ${realPhotos.length} 张实拍 · 点击高清放大`
                        : '点击高清放大'}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-3.5 pb-3 pt-8 text-white">
                      <div className="line-clamp-1 font-serif text-sm font-bold leading-snug">
                        {heroPhoto.img.caption}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-white/80">
                        来源：{heroPhoto.img.source}
                      </div>
                    </div>
                  </button>
                );
              })() : detailMapTab === 'offline' ? (
                <RegionClusterMap
                  mapScope={isQingyuanVillage ? 'qingyuan' : inGuangdong ? 'guangdong' : 'province'}
                  provinceName={village.regionPath[0]}
                  villages={villages.filter((v) => v.regionPath[0] === village.regionPath[0])}
                  branches={lineageData.branches}
                  highlightVillageId={village.id}
                  compact
                  height={265}
                  onSelectVillage={(target) => {
                    if (target.id !== village.id) navigate(`/villages/${target.id}`);
                  }}
                />
              ) : (
                <AmapVillageMap
                  villages={villages}
                  branches={lineageData.branches}
                  focusVillage={village}
                  compact
                  height={265}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 主体两栏布局 */}
      <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-12 lg:gap-8">
        <div className="min-w-0 space-y-6 sm:space-y-8 lg:col-span-8">
          {/* 2. 村落详细介绍 */}
          <section id="sec-intro" className="anchor-section exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6 lg:p-7">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <BookOpen className="h-5 w-5 shrink-0 text-accent" />
              <span>一、村落概况与风物介绍</span>
            </h2>
            <p className="mt-4 break-words whitespace-pre-line text-sm leading-loose text-ink">
              {village.introduction.split(" 原档摘记")[0]}
            </p>
            {village.introduction.includes(' 原档摘记') && <details className="my-3 break-words text-sm"><summary>查看旧档摘记（待核）</summary>{village.introduction.split(' 原档摘记')[1]}</details>}
            {village.ancestralHall.description && (
              <div className="exhibit-plaque mt-5 break-words rounded-r-lg p-4 text-xs leading-relaxed text-ink">
                <span className="font-semibold text-accent">祠堂与人文说明：</span>
                {village.ancestralHall.description}
              </div>
            )}
          </section>

          {/* 3. 祖辈迁徙与世系（重点） */}
          <section id="sec-lineage" className="anchor-section exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6 lg:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
                <GitBranch className="h-5 w-5 shrink-0 text-accent" />
                <span>二、祖辈迁徙脉络、世次与辈分排序</span>
              </h2>
              <Link to="/lineage" className="text-xs font-medium text-accent hover:underline">
                查看全局迁徙图谱 →
              </Link>
            </div>
            <FamilyTree key={village.id} villageId={village.id} />
            {relatedRecords(village,villages,peopleDb.people).map(other=>
              <Link className="my-3 block text-accent underline" key={other.id} to={'/villages/'+other.id}>人物与祠名关联 · 身份待核 · {other.name} ›</Link>)}
            {materials.score !== null && (
              <section className="my-4 rounded-xl border border-borderc bg-canvas/60 p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    材料覆盖 <strong className="text-accent">{materials.score}%</strong> · {materials.complete.length}/7 项有材料依据
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    每项最多计一次，覆盖率不表示可信度
                  </span>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${materials.score}%` }}
                  />
                </div>
                <div className="mt-3 space-y-1.5 text-xs">
                  <p className="leading-relaxed text-ink-muted">居住记载含历史迁居，不能据此判断现居人口。登记、口述与区域统计仅作居住线索。下方逐项列出依据。</p>
                  {materials.complete.length > 0 && (
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="shrink-0 font-medium text-emerald-700">已有依据：</span>
                      <span className="text-ink">{materials.complete.join('、')}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="shrink-0 font-medium text-amber-700">有线索待核：</span>
                    <span className="text-ink-muted">{materials.pending.join('、') || '无'}</span>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="shrink-0 font-medium text-ink-muted">缺直接材料：</span>
                    <span className="text-ink-muted">{materials.missing.join('、') || '无'}</span>
                  </div>
                  {village.images.map((img, index) => isOriginalArtifact(img) && (
                    <button key={index} type="button" onClick={() => setLightboxIndex(index)}
                      className="block text-left text-accent underline">实拍或原件 · {img.caption}（{img.source}）</button>
                  ))}
                </div>
              </section>
            )}
            {sortedFindings.length || location.hash==='#sec-evidence' ? (
              <div id="sec-evidence" className="anchor-section mt-4 rounded-xl border border-borderc bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-accent">逐项考证（{sortedFindings.length} 项）</h3>
                  <span className="text-[11px] text-ink-muted">按支持项目数排序，原核查状态随出处保留</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  <nav aria-label="按考证主题筛选" className="flex flex-wrap gap-2">
                    {['',...evidenceTopics].map(t=><Link key={t} replace state={location.state}
                      to={location.pathname+(t?'?topic='+encodeURIComponent(t):'')+'#sec-evidence'}
                      onClick={()=>setShowAllFindings(false)} aria-current={!finding && activeTopic===t?'true':undefined}
                      className="rounded-full border border-borderc bg-surface px-3 py-2 text-xs aria-[current=true]:bg-accent aria-[current=true]:text-white">
                      {t||'全部'} · {t?byTopic(t).length:sortedFindings.length}
                    </Link>)}
                  </nav>
                  {finding && <p className="break-words text-xs">按迁徙记录定位 · {finding}</p>}
                  {!shownFindings.length && <p className="py-3 text-sm text-ink-muted">暂无{activeTopic}对应考证。可查看全部材料或向当地宗亲补证。</p>}
                  {(showAllFindings ? shownFindings : shownFindings.slice(0, 4)).map(({ f, evidence }, fIdx) => {
                    const isPrimary = evidence.complete.length > 0;
                    return (
                      <div
                        key={`${f.item}-${fIdx}`}
                        className={`rounded-lg border border-borderc border-l-[3px] bg-surface p-3 ${
                          isPrimary ? 'border-l-accent' : 'border-l-amber-500/70'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <b className="text-sm text-ink">{f.item}</b>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                              isPrimary
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-amber-200 bg-amber-50 text-amber-800'
                            }`}
                          >
                            {f.status}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-ink-muted">
                          来源：
                          {/^https?:\/\//.test(f.url || '') ? (
                            <a href={f.url} target="_blank" rel="noreferrer" className="break-all text-accent underline">
                              {f.source} ↗
                            </a>
                          ) : (
                            f.source
                          )}
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink">{f.detail}</p>
                        {materials.score !== null && (
                          <div className="mt-2 text-xs leading-relaxed">
                            {isPrimary && <p className="text-emerald-700">支持项目 · {evidence.complete.join('、')}</p>}
                            {evidence.pending.length > 0 && <p className="text-amber-700">待核项目 · {evidence.pending.join('、')}</p>}
                            {evidence.reason && <p className="text-ink-muted">{evidence.reason}</p>}
                            {!isPrimary && !evidence.pending.length && <p className="text-ink-muted">背景材料，未计入覆盖率</p>}
                          </div>
                        )}
                        {village.images
                          .map((img, imgIdx) => ({ img, imgIdx }))
                          .filter(({ img }) => img.subject?.trim() === f.item.trim())
                          .map(({ img, imgIdx }) => (
                            <button
                              key={img.url}
                              type="button"
                              className="mr-2 mt-1.5 text-xs font-medium text-accent underline"
                              onClick={() => setLightboxIndex(imgIdx)}
                            >
                              查看图片 · {img.caption}
                            </button>
                          ))}
                      </div>
                    );
                  })}
                </div>
                {shownFindings.length > 4 && (
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      onClick={() => setShowAllFindings((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface px-4 py-1.5 text-xs font-medium text-accent transition hover:border-accent"
                    >
                      {showAllFindings ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                          <span>收起考证（保留前 4 项）</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                          <span>展开查看其余 {shownFindings.length - 4} 项考证（共 {shownFindings.length} 项）</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {/* 开基始祖与世次起算基准 */}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
                <div className="text-xs text-ink-muted">
                  <button
                    type="button"
                    onClick={() => openGlossary('开基祖')}
                    className="glossary-trigger"
                  >
                    开基祖 / 始迁祖
                  </button>
                </div>
                <div className="mt-1.5 font-serif text-base font-bold text-ink">
                  {village.lineage.founder}
                </div>
              </div>

              <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
                <div className="text-xs text-ink-muted">
                  <button
                    type="button"
                    onClick={() => openGlossary('世次')}
                    className="glossary-trigger"
                  >
                    隶属世次与起算基准祖
                  </button>
                </div>
                <div className="mt-1.5 text-sm font-bold text-accent">
                  {village.lineage.generationNumber
                    ? `关键世次：第 ${village.lineage.generationNumber} 世`
                    : '具体世次待核实族谱'}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                  {village.lineage.generationBase || '请以本村现存纸质族谱核对起算基准祖。'}
                </p>
              </div>
            </div>

            {/* 迁徙上下游链路 */}
            <div id="sec-migration" className="anchor-section mt-6">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <GitCommitHorizontal className="h-4 w-4 text-accent" />
                <span>祖辈迁徙联系（从何处迁来 → 本村 → 分迁何处）</span>
              </h3>

              <Link className="mt-2 inline-block py-1 text-sm text-accent underline underline-offset-4"
                to={'/roots?tab=read&view=routes&ids='+encodeURIComponent(village.id)}>追踪本村上下游路径 →</Link>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div className="min-w-0 rounded-xl border border-borderc bg-canvas/60 p-4">
                  <div className="text-xs font-semibold text-accent">上游祖源（迁出地）</div>
                  {village.migrations.from.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">暂无明确公开上游迁徙记载。</p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {village.migrations.from.map((m, idx) => (
                        <div
                          key={`${m.place}-${idx}`}
                          className="rounded-lg border border-borderc bg-surface p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-ink">{m.place}</span>
                            {m.dynastyOrPeriod && (
                              <span className="text-[11px] text-accent-secondary">
                                {m.dynastyOrPeriod}
                              </span>
                            )}
                          </div>
                          {m.ancestor && (
                            <div className="mt-1 text-[11px] text-accent">
                              相关先祖：{m.ancestor}
                            </div>
                          )}
                          <p className="mt-1 leading-relaxed text-ink-muted">{m.detail}</p>
                          <RouteEvidence id={village.id} route={m}/>
                          {m.villageId && (
                            <Link
                              to={`/villages/${m.villageId}`}
                              className="mt-1.5 inline-flex items-center gap-1 font-medium text-accent hover:underline"
                            >
                              <span>查看关联村落档案</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="min-w-0 rounded-xl border border-borderc bg-canvas/60 p-4">
                  <div className="text-xs font-semibold text-accent-secondary">
                    下游分支 / 关联村落（外迁去向）
                  </div>
                  {village.migrations.to.length === 0 ? (
                    <p className="mt-2 text-xs text-ink-muted">
                      暂未记录公开下游分支，欢迎宗亲发邮件至{' '}
                      <a
                        href="mailto:wenwenwen888@live.com?subject=%E4%B8%AD%E5%8D%8E%E6%B8%A9%E6%B0%8F%E6%9D%91%E8%90%BD%E5%BF%97%20%C2%B7%20%E5%A4%96%E8%BF%81%E6%94%AF%E8%84%89%E8%A1%A5%E5%85%85"
                        className="font-medium text-accent underline"
                      >
                        wenwenwen888@live.com
                      </a>{' '}
                      补充外迁支脉。
                    </p>
                  ) : (
                    <div className="mt-3 space-y-3">
                      {village.migrations.to.map((m, idx) => (
                        <div
                          key={`${m.place}-${idx}`}
                          className="rounded-lg border border-borderc bg-surface p-3 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-ink">{m.place}</span>
                            {m.dynastyOrPeriod && (
                              <span className="text-[11px] text-accent-secondary">
                                {m.dynastyOrPeriod}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 leading-relaxed text-ink-muted">{m.detail}</p>
                          <RouteEvidence id={village.id} route={m}/>
                          {m.villageId && (
                            <Link
                              to={`/villages/${m.villageId}`}
                              className="mt-1.5 inline-flex items-center gap-1 font-medium text-accent hover:underline"
                            >
                              <span>跳转查看分支村落</span>
                              <ArrowRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 辈分排序（字辈诗） */}
            <div id="sec-poem" className="anchor-section mt-6 rounded-xl border border-borderc bg-canvas/80 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  <button
                    type="button"
                    onClick={() => openGlossary('字辈')}
                    className="glossary-trigger"
                  >
                    辈分排序（字辈 / 派行）
                  </button>
                </h3>
                {poemChars.length > 0 ? (
                  <div className="print-hidden flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCalcIndex(undefined);
                        setCalcOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:opacity-95"
                    >
                      <Calculator className="h-3 w-3 shrink-0" />
                      <span>排辈计算 & 字辈卡</span>
                    </button>
                    <Link
                      to={`/lineage?poem=${encodeURIComponent(poemChars.join(''))}&from=${encodeURIComponent(village.name)}#lineage-poem`}
                      className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent transition hover:bg-accent hover:text-white"
                    >
                      <Users className="h-3 w-3 shrink-0" />
                      <span>比对全国字辈</span>
                      <ArrowRight className="h-3 w-3 shrink-0" />
                    </Link>
                  </div>
                ) : (
                  <span className="text-[11px] text-ink-muted">按顺序逐代排列</span>
                )}
              </div>

              {poemChars.length > 0 ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {poemChars.map((char, i) => (
                      <button
                        key={`${char}-${i}`}
                        type="button"
                        onClick={() => {
                          setCalcIndex(i);
                          setCalcOpen(true);
                        }}
                        title={`点击「${char}」字辈测算上下五代称谓并生成专属字辈卡`}
                        className="flex min-w-[46px] flex-col items-center justify-center rounded-lg border border-borderc bg-surface px-2 py-1.5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent hover:bg-accent-soft/60"
                      >
                        <span className="text-[10px] leading-tight text-ink-muted">
                          {generationAt(village.lineage.poemStartGeneration, i)
                            ? `${generationAt(village.lineage.poemStartGeneration, i)}世`
                            : `第${i + 1}字`}
                        </span>
                        <span className="mt-0.5 font-serif text-base font-bold leading-none text-ink">{char}</span>
                      </button>
                    ))}
                  </div>
                  <p className="print-hidden mt-2 text-[11px] text-ink-muted">
                    提示：点击任意字辈方格，即可测算上下五代辈分称谓并生成「温氏字辈卡」海报。
                  </p>
                </>
              ) : (
                <p className="mt-2 text-xs text-ink-muted">
                  当前暂缺公开网络核实的本村字辈诗，待补充原谱。
                </p>
              )}

              {village.lineage.generationPoemNote && (
                <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                  <span className="font-medium text-ink">说明：</span>
                  {village.lineage.generationPoemNote}
                </p>
              )}
            </div>
          </section>

          {/* 4. 村落历史进程时间轴 */}
          <section id="sec-timeline" className="anchor-section exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6 lg:p-7">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <Calendar className="h-5 w-5 text-accent" />
              <span>三、村落历史进程</span>
            </h2>

            {village.timeline.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">暂无时间轴节点记录。</p>
            ) : (
              <ol className="mt-5 space-y-5 border-l-2 border-borderc pl-5">
                {village.timeline.map((ev, idx) => (
                  <li key={`${ev.period}-${idx}`} className="relative">
                    <span className="absolute -left-[calc(1.25rem+1px)] top-1.5 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-surface bg-accent" />
                    <div className="text-xs font-semibold text-accent">{ev.period}</div>
                    <h3 className="mt-0.5 font-serif text-base font-bold text-ink">{ev.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">{ev.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* 5. 村落公开图片库 */}
          <section id="sec-gallery" className="anchor-section exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6 lg:p-7">
            <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-ink">
              <ImageIcon className="h-5 w-5 text-accent" />
              <span>四、村落公开图片资料</span>
            </h2>

            {village.images.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-borderc bg-canvas/70 p-6 text-center">
                <p className="text-sm font-medium text-ink">暂无已核实的公开实景图片</p>
                <p className="mt-1.5 text-xs text-ink-muted">
                  为避免误用不相关网图，本平台坚持仅收录确属本村的公开实拍图或宗祠资料图。如果您手头有本村村貌、宗祠或碑刻照片，欢迎发送至{' '}
                  <a
                    href="mailto:wenwenwen888@live.com?subject=%E4%B8%AD%E5%8D%8E%E6%B8%A9%E6%B0%8F%E6%9D%91%E8%90%BD%E5%BF%97%20%C2%B7%20%E6%9D%91%E8%90%BD%E5%AE%9E%E6%8B%8D%E6%8A%95%E7%A8%BF"
                    className="font-medium text-accent underline"
                  >
                    wenwenwen888@live.com
                  </a>
                  ，核实后将署来源展示。
                </p>
                {isLocalEditable && inGuangdong && (<Link
                  to={`/editor?id=${encodeURIComponent(village.id)}`}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2 text-xs font-medium text-accent hover:border-accent"
                >
                  <FileEdit className="h-3.5 w-3.5" />
                  <span>前往为本村补充图片</span>
                </Link>)}
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {village.images.map((img, idx) => {
                  const isReal = ['public_photo', 'historical_doc'].includes(img.kind) && !img.url.startsWith('/images/ai/');
                  return (
                    <div
                      key={`${img.url}-${idx}`}
                      className="group flex flex-col overflow-hidden rounded-xl border border-borderc bg-canvas text-left"
                    >
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(idx)}
                        className="relative block w-full overflow-hidden text-left"
                      >
                        <img
                          src={img.url}
                          alt={img.caption}
                          loading="lazy"
                          className="aspect-[16/10] w-full object-cover transition group-hover:scale-105"
                        />
                      </button>
                      <div className="flex flex-1 flex-col p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isReal
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-surface-muted text-ink-muted'
                            }`}
                          >
                            {isReal && <Camera className="h-2.5 w-2.5 shrink-0" />}
                            <span>{img.kind === 'historical_doc' ? '历史原件' : isReal ? '公版实拍' : 'AI 风貌示意'}</span>
                          </span>
                          <span className="text-xs font-medium text-ink">{img.caption}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-ink-muted">
                          来源：{img.source}
                          {img.subject ? ` · ${img.subject}` : ''}
                        </div>
                        {img.sourceUrl && /^https?:\/\//.test(img.sourceUrl) && (
                          <a
                            href={img.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                          >
                            <span>查看公开图源档案</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* 右侧边栏：相关新闻、参考文献与同区县村落 */}
        <aside id="sec-news" className="anchor-section min-w-0 space-y-6 lg:col-span-4">
          <section className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-ink">
              <Newspaper className="h-4 w-4 text-accent" />
              <span>相关新闻与资料来源</span>
            </h2>
            <p className="mt-1 text-[11px] text-ink-muted">
              标明 A/B/C 可信度分级，确保每条村史有据可查
            </p>

            <div className="mt-4 space-y-3">
              {village.newsAndSources.map((src, idx) => (
                <div
                  key={`${src.title}-${idx}`}
                  className="rounded-xl border border-borderc bg-canvas/70 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <SourceGradeBadge grade={src.grade} />
                    {src.date && <span className="text-[11px] text-ink-muted">{src.date}</span>}
                  </div>
                  <h3 className="mt-2 break-words font-semibold text-ink">
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-accent hover:underline"
                      >
                        {src.title}
                      </a>
                    ) : (
                      src.title
                    )}
                  </h3>
                  <div className="mt-0.5 text-[11px] text-accent-secondary">{src.publisher}</div>
                  <p className="mt-1.5 leading-relaxed text-ink-muted">{src.summary}</p>
                  {src.url && (
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-borderc bg-surface px-2.5 py-1 text-[11px] font-medium text-accent transition hover:border-accent hover:bg-accent hover:text-white"
                    >
                      <span>跳转阅读公开原文</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 共同完善本村档案：零运维宗亲投稿/勘误入口 */}
          <section className="exhibit-card overflow-hidden rounded-2xl border-accent/25 bg-accent-soft/35 p-4 sm:p-5">
            <h2 className="flex items-center gap-2 font-serif text-base font-bold text-ink sm:text-lg">
              <MessageSquarePlus className="h-4 w-4 shrink-0 text-accent" />
              <span>共同完善本村档案</span>
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              若您是本村或周边温氏宗亲，发现信息有出入，或手头有老族谱、字辈、宗祠实拍，欢迎一键提交，核实后将第一时间补录致谢。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  openContribution({
                    mode: 'correction',
                    villageId: village.id,
                    villageName: village.name,
                    region: Array.from(
                      new Set([...village.regionPath.slice(0, 4), village.town].filter(Boolean))
                    ).join(' '),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <PenLine className="h-3.5 w-3.5 shrink-0" />
                <span>补充 / 纠错本村资料</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openContribution({
                    mode: 'photo_genealogy',
                    villageId: village.id,
                    villageName: village.name,
                    region: Array.from(
                      new Set([...village.regionPath.slice(0, 4), village.town].filter(Boolean))
                    ).join(' '),
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-surface px-3 py-2 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent-soft"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>提供实拍 / 族谱书影</span>
              </button>
            </div>
          </section>

          {nearbyVillages.length > 0 && (
            <section className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-5">
              <h2 className="font-serif text-lg font-bold text-ink">
                同属「{shortCityName(villageCity)}」的其他温姓村落
              </h2>
              <div className="mt-3 space-y-2.5">
                {nearbyVillages.map((nv) => (
                  <Link
                    key={nv.id}
                    to={`/villages/${nv.id}`}
                    className="block min-w-0 overflow-hidden rounded-xl border border-borderc bg-canvas/70 p-3 transition hover:border-accent"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 truncate font-serif text-sm font-bold text-ink">{nv.name}</span>
                      <span className="shrink-0 text-[11px] text-ink-muted">{nv.town}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 break-words text-[11px] text-ink-muted">{nv.summary}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>

      {/* 底部便捷返回栏 */}
      <div className="print-hidden mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borderc bg-surface px-4 py-3.5 text-xs sm:px-6">
        <Link
          to={`/villages?province=${encodeURIComponent(village.regionPath[0])}&city=${encodeURIComponent(villageCity)}&district=${encodeURIComponent(village.district)}`}
          className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
          <span>返回「{village.district}」全部温姓村落</span>
        </Link>
        <Link
          to="/lineage"
          className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-accent"
        >
          <span>前往迁徙图谱与字辈反查</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
        </Link>
      </div>
      </div>

      {/* 全站统一高清缩放灯箱（支持 1×~3.2× 缩放、双击放大、拖拽平移与左右滑切） */}
      <ImageLightbox
        items={lightboxItems}
        index={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />

      {calcOpen && (
        <Suspense fallback={null}>
          <GenerationCalculatorModal
            open={calcOpen}
            onClose={() => setCalcOpen(false)}
            initialVillage={village}
            initialIndex={calcIndex}
          />
        </Suspense>
      )}
    </div>
  );
};
