import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  GitBranch,
  Landmark,
  MapPin,
  Play,
  ScrollText,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { coverage } from '../coverage.js';
import { VerificationBadge } from '../components/StatusBadges';
import { HlsVideoPlayer } from '../components/HlsVideoPlayer';
import { HeroBannerCarousel } from '../components/HeroBannerCarousel';
import { RootFinderSection } from '../components/RootFinderSection';
import { useCompactReading } from '../hooks/useCompactReading';
import { getCardThumbUrl } from '../utils/thumbUrl';


export const HomePage: React.FC = () => {
  const { historyData, villages, loadingVillages, lineageData, siteStats, openGlossary } = useApp();
  const [showAllProvinces, setShowAllProvinces] = useState(false);
  const compact = useCompactReading();
  const provinceLimit = compact ? 6 : 12;
  const activeSection = useScrollSpy([
    'gallery-film',
    'root-finder',
    'special-exhibit',
    'gallery-origins',
    'gallery-timeline',
    'gallery-figures',
    'gallery-provinces',
    'gallery-qingyuan',
  ]);
  const heroSlides = useMemo(
    () =>
      historyData.hero.coverImages && historyData.hero.coverImages.length > 0
        ? historyData.hero.coverImages
        : [{ url: historyData.hero.coverImage.url, caption: historyData.hero.coverImage.caption }],
    [historyData.hero]
  );

  useDocumentMeta({
    description: `公益数字文化展厅，收录全国 34 省级行政区（含港澳台）${villages.length || 2679} 份温姓村落与历史地名档案、宗祠堂号、迁徙脉络、可视化世系树与字辈反查。`,
    canonicalPath: '/',
  });

  const coveredProvinces = Array.from(new Set(villages.map((v) => v.regionPath[0])));
  const coveredCitiesCount = new Set(villages.map((v) => `${v.regionPath[0]}/${v.regionPath[1]}`)).size;
  const totalFindingsCount = villages.reduce((sum, v) => sum + (v._fc ?? v.findings?.length ?? 0), 0);

  const provinceBoard = useMemo(() => {
    const map = new Map<
      string,
      {
        province: string;
        shortName: string;
        total: number;
        covered: number;
        realPhotoCount: number;
        poemCount: number;
      }
    >();
    for (const v of villages) {
      const prov = v.regionPath[0] || '其他';
      if (!map.has(prov)) {
        map.set(prov, {
          province: prov,
          shortName: prov.replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, ''),
          total: 0,
          covered: 0,
          realPhotoCount: 0,
          poemCount: 0,
        });
      }
      const row = map.get(prov)!;
      row.total++;
      const cov = coverage(v);
      if (cov.complete.includes('温姓居住')) row.covered++;
      if (cov.complete.includes('实拍或原件')) row.realPhotoCount++;
      if (Array.isArray(v.lineage?.generationPoem) && v.lineage.generationPoem.length > 0) row.poemCount++;
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  }, [villages]);

  const totalRealPhotoVillages = useMemo(
    () => provinceBoard.reduce((s, r) => s + r.realPhotoCount, 0),
    [provinceBoard]
  );
  const totalRealPhotoProvs = useMemo(
    () => provinceBoard.filter((r) => r.realPhotoCount > 0).length,
    [provinceBoard]
  );
  const featuredIds = [
    'gd-qy-qc-lt-jtl',
    'fj-ly-zg',
    'jx-gz-cl',
    'gx-bh-slc',
    'hk-tp-zst',
    'tw-pt-ys',
  ];
  const featuredVillages = featuredIds
    .map((id) => villages.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  return (
    <div className="pb-12">
      {/* 博物馆展厅英雄区 */}
      <section
        className="wen-hero-atmosphere border-b border-borderc bg-surface"
        style={{
          backgroundImage:
            'radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--accent) 7%, transparent), transparent 46%)',
        }}
      >
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:py-14">
          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-canvas px-3 py-1 text-2xs font-medium text-accent sm:text-xs">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>{historyData.hero.badge}</span>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <h1 className="font-serif text-3xl font-bold leading-tight tracking-[0.06em] text-ink sm:text-4xl lg:text-[2.85rem]">
                  {historyData.hero.title}
                </h1>
                <span
                  aria-hidden
                  className="han-stamp mt-1 hidden shrink-0 sm:inline-flex"
                  style={{ width: '34px', height: '34px', fontSize: '0.85rem', padding: 0 }}
                >
                  太原
                </span>
              </div>

              {/* 古籍书眉双线 */}
              <div className="mt-3.5 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-12 bg-accent" />
                <span className="h-px flex-1 max-w-[140px] bg-gradient-to-r from-borderc to-transparent" />
              </div>

              <p className="mt-3 font-serif text-base tracking-wide text-accent-secondary sm:text-lg">
                {historyData.hero.subtitle}
              </p>

              <p className="mt-3 max-w-xl text-sm leading-[1.8] text-ink-muted sm:text-base">
                {historyData.hero.lead}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:mt-6 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
                <a
                  href="#root-finder"
                  className="wen-seal-cta inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-xs font-semibold text-white transition active:scale-[0.98] sm:px-4 sm:text-sm"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span>30 秒寻根匹配</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                </a>
                <a
                  href="#gallery-film"
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-accent/45 bg-accent-soft/80 px-3 py-2.5 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent hover:text-white active:scale-[0.98] sm:px-3.5 sm:text-sm"
                >
                  <Play className="h-3.5 w-3.5 shrink-0 fill-current" />
                  <span>看源流短片</span>
                </a>
                <Link
                  to="/villages"
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-borderc bg-canvas px-3 py-2.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent active:scale-[0.98] sm:px-3.5 sm:text-sm"
                >
                  <Compass className="h-3.5 w-3.5 shrink-0 text-accent sm:h-4 sm:w-4" />
                  <span>全国村落地图</span>
                </Link>
                <Link
                  to="/lineage"
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-borderc bg-canvas px-3 py-2.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent active:scale-[0.98] sm:px-3.5 sm:text-sm"
                >
                  <GitBranch className="h-3.5 w-3.5 shrink-0 text-accent sm:h-4 sm:w-4" />
                  <span>世系树与字辈</span>
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-6">
              <HeroBannerCarousel slides={heroSlides} />
            </div>
          </div>

          {/* 展厅数据碑帖条（一体式方志四格铭牌，均可点击钻取） */}
          <div className="wen-stele-bar mt-8 grid grid-cols-2 divide-x divide-y divide-borderc/80 overflow-hidden rounded-lg sm:mt-10 sm:grid-cols-4 sm:divide-y-0">
            <Link
              to="/villages"
              className="group flex flex-col justify-between p-3.5 transition hover:bg-accent-soft/35 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="truncate">收录温姓村落</span>
                <span className="shrink-0 whitespace-nowrap font-serif text-2xs text-accent/80 transition group-hover:translate-x-0.5 group-hover:text-accent">
                  壹 · ↗
                </span>
              </div>
              <div className="mt-2 font-serif text-2xl font-bold leading-none text-accent sm:text-[1.7rem]">
                {villages.length > 0 ? villages.length : siteStats?.villages || (loadingVillages ? '…' : 0)}{' '}
                <span className="text-sm font-normal text-ink-muted">处</span>
              </div>
            </Link>
            <a
              href="#gallery-provinces"
              className="group flex flex-col justify-between p-3.5 transition hover:bg-accent-soft/35 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="truncate">覆盖省 / 地市</span>
                <span className="shrink-0 whitespace-nowrap font-serif text-2xs text-accent/80 transition group-hover:translate-y-0.5 group-hover:text-accent">
                  贰 · ↓
                </span>
              </div>
              <div className="mt-2 font-serif text-2xl font-bold leading-none text-ink group-hover:text-accent sm:text-[1.7rem]">
                {coveredProvinces.length > 0 ? coveredProvinces.length : loadingVillages ? 34 : 0}{' '}
                <span className="text-sm font-normal text-ink-muted">
                  省 · {coveredCitiesCount > 0 ? coveredCitiesCount : loadingVillages ? '300+' : 0} 市
                </span>
              </div>
            </a>
            <Link
              to="/lineage"
              className="group flex flex-col justify-between p-3.5 transition hover:bg-accent-soft/35 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="truncate">梳理主要迁徙支脉</span>
                <span className="shrink-0 whitespace-nowrap font-serif text-2xs text-accent/80 transition group-hover:translate-x-0.5 group-hover:text-accent">
                  叁 · ↗
                </span>
              </div>
              <div className="mt-2 font-serif text-2xl font-bold leading-none text-ink group-hover:text-accent sm:text-[1.7rem]">
                {lineageData.branches.length > 0 ? lineageData.branches.length : siteStats?.branches || 192}{' '}
                <span className="text-sm font-normal text-ink-muted">支</span>
              </div>
            </Link>
            <Link
              to="/villages?sort=findings_desc"
              className="group flex flex-col justify-between p-3.5 transition hover:bg-accent-soft/35 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="truncate">逐条史料考证记录</span>
                <span className="shrink-0 whitespace-nowrap font-serif text-2xs text-accent/80 transition group-hover:translate-x-0.5 group-hover:text-accent">
                  肆 · ↗
                </span>
              </div>
              <div className="mt-2 font-serif text-2xl font-bold leading-none text-accent-secondary group-hover:text-accent sm:text-[1.7rem]">
                {totalFindingsCount > 0 ? totalFindingsCount.toLocaleString() : siteStats?.findings ? siteStats.findings.toLocaleString() : loadingVillages ? '8,215' : 0}{' '}
                <span className="text-sm font-normal text-ink-muted">项</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 下滑吸顶：首页展厅导览栏 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <span className="hidden shrink-0 font-serif text-xs font-bold text-ink sm:inline">
            温姓文化展厅导览
          </span>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
            {[
              { id: 'gallery-film', href: '#gallery-film', label: '短片 · 04:16' },
              { id: 'root-finder', href: '#root-finder', label: '寻根匹配' },
              { id: 'special-exhibit', href: '#special-exhibit', label: '五大特展' },
              { id: 'gallery-origins', href: '#gallery-origins', label: '三大渊源' },
              { id: 'gallery-timeline', href: '#gallery-timeline', label: '三千年演变' },
              { id: 'gallery-figures', href: '#gallery-figures', label: '先贤风范' },
              { id: 'gallery-provinces', href: '#gallery-provinces', label: '全国大盘' },
              { id: 'gallery-qingyuan', href: '#gallery-qingyuan', label: '村落精选' },
            ].map((tab) => {
              const active = activeSection === tab.id;
              return (
                <a
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? 'location' : undefined}
                  className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {tab.label}
                </a>
              );
            })}
          </div>
          <Link
            to="/villages"
            className="hidden shrink-0 text-xs font-medium text-accent hover:underline md:inline-flex"
          >
            浏览全国档案 →
          </Link>
        </div>
      </div>

      {/* 开篇纪录短片《一字乡关》：Han 玄墨鎏金放映展厅，形成强烈明暗展陈对比 */}
      <section
        id="gallery-film"
        className="anchor-section mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8"
      >
        <div className="wen-ink-stage grid items-center gap-5 rounded-xl p-5 sm:gap-7 sm:p-7 lg:grid-cols-12">
          <div className="relative z-10 min-w-0 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#d4ae6a]/45 bg-[#d4ae6a]/15 px-3 py-0.5 text-2xs font-semibold text-[#f3d9a4]">
                <Play className="h-3 w-3 shrink-0 fill-current" />
                <span>序厅放映 · 温氏源流纪录短片 · 04:16</span>
              </div>
              <span
                aria-hidden
                className="han-stamp hidden shrink-0 sm:inline-flex"
                style={{ width: '28px', height: '28px', fontSize: '0.75rem', padding: 0 }}
              >
                影
              </span>
            </div>

            <h2 className="mt-3.5 font-serif text-2xl font-bold tracking-[0.1em] text-[#fdf7eb] sm:text-3xl">
              一字乡关
            </h2>
            <p className="wen-ink-stage-gold mt-1.5 font-serif text-sm tracking-wide">
              四分钟宏观读懂中华温氏三千年源流与迁徙
            </p>
            <p className="wen-ink-stage-muted mt-3 text-sm leading-[1.8]">
              从黄河之滨的古温邑，到山西太原郡望，再到东晋南渡、盛唐「一门三公」、唐宋入闽入粤与明清播迁全国及港澳台——一脉相承的温氏迁徙史诗，由此展开。
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 text-2xs">
              {[
                ['壹', '河内古温邑得姓'],
                ['贰', '山西太原郡望'],
                ['叁', '盛唐一门三公'],
                ['肆', '南迁入粤播四海'],
              ].map(([num, label]) => (
                <div
                  key={num}
                  className="flex items-center gap-2 rounded-md border border-[#d4ae6a]/25 bg-black/25 px-2.5 py-1.5 text-[#f3ead8]"
                >
                  <span className="font-serif font-bold text-[#e3be7a]">{num}</span>
                  <span className="truncate">{label}</span>
                </div>
              ))}
            </div>

            <details className="wen-ink-stage-muted mt-4 text-xs leading-relaxed">
              <summary className="cursor-pointer py-1 font-medium text-[#e3be7a] hover:underline">
                史料、画面与声音来源
              </summary>
              <p className="mt-2">
                姓源脉络参考宋代邓名世{' '}
                <a
                  className="text-[#f3d9a4] underline"
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://www.shidianguji.com/book/SK1964/chapter/1m1ei4crj3v9l"
                >
                  《古今姓氏书辩证》温条
                </a>
                ，太原祁县温峤事迹见《晋书》，唐初温大雅、温彦博、温大有“一门三公”与温庭筠传记见《旧唐书》《新唐书》。
              </p>
              <p className="mt-2">
                实景素材来自 Wikimedia Commons 公版/CC 摄影（河南黄河段、福建客家土楼、广东梅州兴宁围龙屋、广州陈家祠，遵循 CC BY-SA 4.0），其余历史场景为 AI 文案插画示意。旁白采用神经网络央视播音男声，配乐选用古典中国风曲目《Shenyang》（Kevin MacLeod, CC BY 3.0）与《Guzheng Morning》（Antti Luode, CC BY 3.0）。
              </p>
            </details>
          </div>

          <div className="relative z-10 min-w-0 overflow-hidden rounded-lg border border-[#d4ae6a]/40 bg-black shadow-2xl lg:col-span-7">
            <HlsVideoPlayer
              src="/film/hls/wen.m3u8"
              poster="/film/poster.jpg"
              vttSrc="/film/wen.vtt"
              vttLabel="中文字幕（画面已内嵌字幕）"
              ariaLabel="一字乡关，中华温氏三千年源流与发展，含中文字幕"
            />
          </div>
        </div>
      </section>

      {/* 30 秒跨省寻根智能匹配助手 */}
      <RootFinderSection />

      {/* Han 水墨印章分章线 */}
      <div className="wen-chapter-divider" aria-hidden="true">
        <div className="han-divider-ink han-divider-ink--double han-divider-ink--seal">
          <span className="han-divider-dot">展</span>
        </div>
      </div>

      {/* 五大标杆数字特展联展入口 */}
      <section
        id="special-exhibit"
        className="anchor-section mx-auto max-w-7xl px-4 pt-4 sm:px-6 sm:pt-5"
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent">
              <Landmark className="h-3.5 w-3.5 shrink-0" />
              <span>主题策展 · 五大标杆数字特展</span>
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              从太原郡望盛唐三公，到客家祖地、巴蜀湖广与港澳台侨脉
            </h2>
          </div>
          <Link
            to="/lineage#family"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
          >
            <span>查看全库实证世系树</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </Link>
        </div>

        {/* 主推旗舰特展：Han 线装古籍册页风 */}
        <Link
          to="/special/wanyilang"
          className="wen-han-album group grid items-center gap-4 overflow-hidden rounded-xl p-4 transition hover:border-accent hover:shadow-lg sm:gap-6 sm:p-6 lg:grid-cols-12"
        >
          <div className="min-w-0 lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-0.5 text-2xs font-semibold text-white">
              <Landmark className="h-3 w-3 shrink-0" />
              <span>特展一 · 一手族谱书影与祠堂实拍</span>
            </div>
            <h3 className="mt-2.5 font-serif text-xl font-bold text-ink transition group-hover:text-accent sm:text-2xl">
              万一郎公 · 粤北至清远支脉数字特展
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted sm:text-sm">
              完整串联明成化六年（1470）温万一郎公由福建上杭入粤翁源墨岭、新丰遥田定公围，再平行南播清远定安秉習公三大房及佛冈、英德、增城、从化、曲江 22 座同源村落——内含 4 页《太原温氏族谱》高清原书影、9 张宗祠航拍实拍与交互式连续族谱树。
            </p>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent sm:text-sm">
              <span>进入四大展厅沉浸漫游</span>
              <ArrowRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 lg:col-span-5">
            <img
              src={getCardThumbUrl('/images/real/qingyuan/xinfeng-dinggongwei-gate.jpg')}
              alt="新丰遥田定公围门楼"
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full rounded-xl object-cover shadow-sm"
            />
            <img
              src={getCardThumbUrl('/images/real/qingyuan/jingtouliao-citang.jpg')}
              alt="清远井头寮秉習温公祠"
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full rounded-xl object-cover shadow-sm"
            />
            <img
              src={getCardThumbUrl('/images/real/genealogy/wanyilang-qiyuan-p32.jpg')}
              alt="万一郎族谱原页书影"
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full rounded-xl object-cover shadow-sm"
            />
          </div>
        </Link>

        {/* 2×2 四大专题联展：盛唐三公、赣闽粤客家祖地、巴蜀湖广、港澳台海外 */}
        <div className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 [&>a]:w-[86%] [&>a]:shrink-0 [&>a]:snap-start md:[&>a]:w-auto">
          <Link
            to="/special/tang-sangong"
            className="exhibit-card group flex flex-col justify-between overflow-hidden rounded-2xl border-borderc p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md sm:p-5"
          >
            <div>
              <div className="grid grid-cols-3 gap-2">
                <img
                  src={getCardThumbUrl('/images/real/sn-p3-xy-lq-yanyu-wenyanbo.jpg')}
                  alt="唐欧阳询书虞恭公温彦博碑拓本"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/js-p3-nj-gl-wenqiaomudi.jpg')}
                  alt="东晋温峤墓志出土原石"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/ha-jz-wx-shangyuan.jpg')}
                  alt="河南温县古温国故城遗址"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              </div>
              <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-2xs font-semibold text-accent">
                <ScrollText className="h-3 w-3 shrink-0" />
                <span>特展二 · 晋唐郡望与金石考古实证</span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-bold text-ink transition group-hover:text-accent sm:text-xl">
                盛唐一门三公 · 太原郡望与济源左山金石特展
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                以正史《旧唐书》《新唐书》《晋书》与欧阳询《虞恭公温彦博碑》、南京郭家山《温峤墓志》原石为据，系统展陈太原祁县望族、初唐大雅/彦博/大有「一门三公」与晚唐济源左山温造—温璋—温庭筠一门五世实证世系。
              </p>
            </div>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
              <span>参观晋唐金石与三公世系展厅</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/special/hakka-shicheng"
            className="exhibit-card group flex flex-col justify-between overflow-hidden rounded-2xl border-borderc p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md sm:p-5"
          >
            <div>
              <div className="grid grid-cols-3 gap-2">
                <img
                  src={getCardThumbUrl('/images/real/genealogy/jiulang-shixi-p56-57.jpg')}
                  alt="上杭九郎公世系族谱原页"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/fj-p4-ly-ct-shexiajiao.jpg')}
                  alt="福建汀州古城墙实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/hk-tp-zst.jpg')}
                  alt="香港大埔樟树滩温氏宗祠实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              </div>
              <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-2xs font-semibold text-accent">
                <GitBranch className="h-3 w-3 shrink-0" />
                <span>特展三 · 唐宋南迁与客家大宗</span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-bold text-ink transition group-hover:text-accent sm:text-xl">
                赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗特展
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                聚焦唐末五代温同保公南迁江西石城温坊，串联宁都温誗与长乐四房（德/行/忠/信）、福建上杭九郎公二十世连续世系、梅州兴宁五华、普宁新峰敦睦堂与揭西马辂及港台海外客家温氏宗祠群落，支持五大实证世系树一键切换。
              </p>
            </div>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
              <span>进入客家祖地与四房世系展厅</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/special/bashu-huguang"
            className="exhibit-card group flex flex-col justify-between overflow-hidden rounded-2xl border-borderc p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md sm:p-5"
          >
            <div>
              <div className="grid grid-cols-3 gap-2">
                <img
                  src={getCardThumbUrl('/images/real/p15s-sc-xindu-xianzhi.jpg')}
                  alt="清代新都县志刻本原件书影"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/p15s-cq-hechuan-diaoyucheng.jpg')}
                  alt="重庆合川钓鱼城摩崖石刻实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/p15s-sc-qianwei-wenmiao.jpg')}
                  alt="四川乐山犍为文庙实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              </div>
              <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-2xs font-semibold text-accent">
                <Compass className="h-3 w-3 shrink-0" />
                <span>特展四 · 湖广填四川与两湖大宗</span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-bold text-ink transition group-hover:text-accent sm:text-xl">
                巴蜀湖广 · 湖广填四川与两湖温氏大迁徙特展
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                全景呈现鄂东清河堂（旧黄冈关山寨今武汉新洲凤凰）、湖广资兴衡山浏阳、明代成都华阳五世科举望族、广安南宋进士温次开、犍为十一卷宗谱、合川与黔江辛亥义士温朝钟等川渝湘鄂四省温氏脉络与古籍方志原件。
              </p>
            </div>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
              <span>进入巴蜀湖广迁徙与望族展厅</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
            </div>
          </Link>

          <Link
            to="/special/hmt-overseas"
            className="exhibit-card group flex flex-col justify-between overflow-hidden rounded-2xl border-borderc p-4 transition hover:-translate-y-0.5 hover:border-accent hover:shadow-md sm:p-5"
          >
            <div>
              <div className="grid grid-cols-3 gap-2">
                <img
                  src={getCardThumbUrl('/images/real/p15n-hk-maliushui-paifang.jpg')}
                  alt="香港粉岭马料水新村牌坊实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/p15n-tw-futougang-wenrong-stele.jpg')}
                  alt="台南清嘉庆台湾县知县温溶立碑实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <img
                  src={getCardThumbUrl('/images/real/p15n-mo-sanzhandeng.jpg')}
                  alt="澳门花王堂区新桥三盏灯实拍"
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
              </div>
              <div className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-accent-soft px-2.5 py-0.5 text-2xs font-semibold text-accent">
                <Landmark className="h-3 w-3 shrink-0" />
                <span>特展五 · 港澳台古祠与南洋侨脉</span>
              </div>
              <h3 className="mt-2 font-serif text-lg font-bold text-ink transition group-hover:text-accent sm:text-xl">
                跨海越洋 · 港澳台温氏古祠与海外华侨脉络特展
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
                汇集香港大埔樟树滩、粉岭狮头岭、沙头角榕树凹与马料水新村古祠实拍，澳门同善堂温连与三盏灯记忆，台湾六堆万峦「温半庄」、新竹峨眉道开公「温五德」、台南温溶原碑、鹿野新元昌茶厂及梅县闽南下南洋侨领史话。
              </p>
            </div>
            <div className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
              <span>进入港澳台古祠与侨脉展厅</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 transition group-hover:translate-x-0.5" />
            </div>
          </Link>
        </div>
      </section>

      {/* Han 水墨印章分章线 */}
      <div className="wen-chapter-divider" aria-hidden="true">
        <div className="han-divider-ink han-divider-ink--double han-divider-ink--seal">
          <span className="han-divider-dot">源</span>
        </div>
      </div>

      {/* 展厅一：温姓的来源（首页精简版，完整内容见 /origins） */}
      <section id="gallery-origins" className="anchor-section mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold tracking-[0.2em] text-accent">第一展 · 姓氏源流</div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">温姓从何而来？三大渊源</h2>
          </div>
          <button
            type="button"
            onClick={() => openGlossary()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <BookOpen className="h-4 w-4" />
            <span>不懂术语？查白话词典</span>
          </button>
        </div>

        <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
          {historyData.origins.map((item, idx) => (
            <article
              key={item.id}
              className="exhibit-card flex w-[84%] shrink-0 snap-start flex-col rounded-lg border-t-2 border-t-accent/70 p-5 md:w-auto"
            >
              <div className="flex items-center gap-2.5">
                <span className="seal-mark h-7 w-7 rounded text-xs font-bold text-accent">
                  {['壹', '贰', '叁'][idx] ?? idx + 1}
                </span>
                <h3 className="font-serif text-base font-bold text-ink sm:text-lg">{item.title}</h3>
              </div>
              <p className="mt-1.5 text-xs font-medium text-accent-secondary">{item.subtitle}</p>
              <div className="exhibit-plaque mt-3 rounded-r-md p-3 text-xs leading-[1.75] text-ink sm:text-sm">
                <span className="font-semibold text-accent">白话：</span>
                {item.plainExplanation}
              </div>
              <div className="mt-auto pt-3 text-xs text-ink-muted">{item.keyFact}</div>
            </article>
          ))}
        </div>

        {/* Han 宗祠堂号黑漆鎏金小匾额展墙 */}
        <div className="exhibit-card mt-6 rounded-xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc/80 pb-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-serif text-base font-bold text-ink">
                一眼认出温氏宗祠：
                <button type="button" onClick={() => openGlossary('郡望')} className="glossary-trigger mx-1">
                  郡望
                </button>
                与
                <button type="button" onClick={() => openGlossary('堂号')} className="glossary-trigger mx-1">
                  堂号
                </button>
              </span>
            </div>
            <Link
              to="/origins#origins"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <span>读完整姓源与堂号详解</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {historyData.hallMarks.map((hm) => (
              <div
                key={hm.name}
                className="wen-mini-plaque flex flex-col items-center px-3.5 py-4 text-center"
              >
                <span className="rounded border border-[#d4ae6a]/45 bg-[#d4ae6a]/15 px-2 py-0.5 text-2xs font-medium tracking-widest text-[#e8c682]">
                  {hm.type}
                </span>
                <span className="mt-2 font-serif text-xl font-bold tracking-[0.22em] text-[#fdf6e7]">
                  {hm.name}
                </span>
                <p className="mt-2 line-clamp-2 text-2xs leading-relaxed text-[#cfc2ab]">
                  {hm.meaning}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 展厅二：三千年演变（精简时间条，完整插画版见 /origins#timeline） */}
      <section id="gallery-timeline" className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold tracking-[0.2em] text-accent">第二展 · 历史演变</div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              {historyData.timeline.length} 个时代读懂温姓三千年
            </h2>
          </div>
          <Link
            to="/lineage#migration-map"
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>看迁徙动态地图</span>
          </Link>
        </div>

        <ol className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
          {historyData.timeline.map((epoch, index) => (
            <li key={epoch.id} className="w-[72%] shrink-0 snap-start sm:w-[44%] lg:w-auto">
              <Link
                to="/origins#timeline"
                className="exhibit-card group relative flex h-full flex-col rounded-xl p-4 transition hover:border-accent"
              >
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="font-serif text-sm font-bold text-ink">{epoch.era}</span>
                </div>
                <p className="mt-1.5 text-2xs text-ink-muted">{epoch.years}</p>
                <p className="mt-2 text-sm font-medium leading-snug text-accent group-hover:underline">{epoch.title}</p>
                {index < historyData.timeline.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute -right-2.5 top-1/2 hidden h-px w-2 bg-borderc lg:block"
                  />
                )}
              </Link>
            </li>
          ))}
        </ol>

        <Link
          to="/origins#timeline"
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
        >
          <span>看带插画的完整时间轴</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* 展厅三：历史代表人物与岭南迁徙关键先祖（直接展示，移动端横向轻滑） */}
      <section id="gallery-figures" className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold tracking-[0.2em] text-accent">第三展 · 先贤风范</div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              温氏历史代表人物与岭南迁徙关键先祖
            </h2>
          </div>
          <Link
            to="/lineage#family"
            className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
          >
            <Users className="h-4 w-4 shrink-0" />
            <span>查看 199 位实证先祖世系树</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {historyData.figures.map((fig) => (
            <article
              key={fig.name}
              className="exhibit-card flex w-[82%] shrink-0 snap-start flex-col rounded-xl p-5 sm:w-auto"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-ink">{fig.name}</h3>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-borderc bg-canvas px-2 py-0.5 text-2xs text-ink-muted">
                  {fig.era}
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-accent">{fig.title}</div>
              <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">{fig.brief}</p>
              <div className="mt-auto pt-3.5">
                <div className="rounded-lg bg-surface-muted p-2.5 text-2xs leading-relaxed text-ink">
                  <span className="font-semibold text-accent-secondary">文化印记：</span>
                  {fig.culturalImpact}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Han 水墨印章分章线 */}
      <div className="wen-chapter-divider" aria-hidden="true">
        <div className="han-divider-ink han-divider-ink--double han-divider-ink--seal">
          <span className="han-divider-dot">志</span>
        </div>
      </div>

      {/* 展厅三点五：全国 34 省收录与覆盖进度大盘 */}
      <section id="gallery-provinces" className="anchor-section mx-auto max-w-7xl px-4 pt-5 sm:px-6 sm:pt-6">
        <div className="exhibit-card rounded-2xl p-4 sm:p-6 lg:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-borderc pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                National Survey · 全国普查大盘
              </div>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                全国 {provinceBoard.length} 个省级行政区收录与考证进度
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                已收录 {villages.length} 处村档 · {totalRealPhotoVillages} 处含公版实拍/文物原件（覆盖 {totalRealPhotoProvs} 省区）· 进度条表示有温姓居住记载的档案占比，含历史迁居，不代表现住人口
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                to="/gallery"
                className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>进入宗祠实拍总画廊 →</span>
              </Link>
              <Link
                to="/villages?feature=real_photo"
                className="inline-flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft px-3 py-1 font-medium text-accent transition hover:bg-accent hover:text-white"
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>只看实拍村落（{totalRealPhotoVillages}）</span>
              </Link>
              <Link
                to="/villages?feature=poem"
                className="inline-flex items-center gap-1 rounded-full border border-borderc bg-canvas px-3 py-1 font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                <ScrollText className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>有字辈村落</span>
              </Link>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {(showAllProvinces ? provinceBoard : provinceBoard.slice(0, provinceLimit)).map((row) => {
              const rate = row.total > 0 ? Math.round((row.covered / row.total) * 100) : 0;
              return (
                <Link
                  key={row.province}
                  to={`/villages?province=${encodeURIComponent(row.province)}`}
                  className="group rounded-xl border border-borderc bg-canvas/75 p-3 transition hover:border-accent hover:bg-surface"
                >
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="font-serif text-sm font-bold text-ink group-hover:text-accent">
                      {row.shortName}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-accent">
                      {row.total} 村
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-full rounded-full bg-accent/80 transition-all"
                      style={{ width: `${rate}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-2xs text-ink-muted">
                    <span>居住记载 {rate}%</span>
                    <span className="truncate">
                      {row.realPhotoCount > 0 ? `实拍 ${row.realPhotoCount}` : row.poemCount > 0 ? `字辈 ${row.poemCount}` : '已建档'}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>

          {provinceBoard.length > provinceLimit && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setShowAllProvinces((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-canvas px-4 py-1.5 text-xs font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {showAllProvinces ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                    <span>收起至前 {provinceLimit} 个温姓重点省区</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                    <span>展开查看全部 {provinceBoard.length} 个省区市（含港澳台）</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 展厅四：全国代表村落精选 */}
      <section id="gallery-qingyuan" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Gallery 04 · 全国普查精选
            </div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              温姓村落与宗祠速览
            </h2>
          </div>
          <Link
            to="/villages"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <span>查看全部 {villages.length} 条档案</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 lg:grid-cols-3 [&>a]:w-[80%] [&>a]:shrink-0 [&>a]:snap-start sm:[&>a]:w-auto">
          {featuredVillages.map((v) => (
            <Link
              key={v.id}
              to={`/villages/${v.id}`}
              className="exhibit-card group flex flex-col overflow-hidden rounded-xl hover:border-accent"
            >
              {v.images[0] && (
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-muted">
                  <img
                    src={getCardThumbUrl(v.images[0].url)}
                    alt={v.images[0].caption}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute left-2.5 top-2.5 rounded-md bg-black/55 px-2 py-0.5 text-2xs font-medium text-white backdrop-blur-sm">
                    {v.regionPath[0].replace(/特别行政区$|维吾尔自治区$|壮族自治区$|回族自治区$|自治区$|[省市]$/, '')}
                  </div>
                </div>
              )}
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="inline-flex min-w-0 items-start gap-1.5 text-xs text-ink-muted">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span className="leading-snug">{v.regionPath.filter((s,i,a) => s !== a[i-1]).slice(0, 4).join(' / ')}</span>
                  </span>
                  <VerificationBadge status={v.verificationStatus} />
                </div>

                <h3 className="mt-2.5 font-serif text-lg font-bold text-ink group-hover:text-accent sm:text-xl">
                  {v.name}
                </h3>

                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-ink-muted sm:text-sm">{v.summary}</p>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-3 text-xs">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-accent-secondary">
                    <ScrollText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{v.lineage.branchName}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-accent transition group-hover:translate-x-0.5">
                    查阅档案 →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
