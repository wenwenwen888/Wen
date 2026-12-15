import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Compass,
  GitBranch,
  Landmark,
  MapPin,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ImageKindBadge, VerificationBadge } from '../components/StatusBadges';

export const HomePage: React.FC = () => {
  const { historyData, villages, lineageData, openGlossary } = useApp();

  const coveredDistricts = Array.from(new Set(villages.map((v) => v.district)));
  const featuredIds = [
    'gd-qy-qc-lt-jtl',
    'gd-qy-fg-st-cb',
    'gd-qy-qc-yt-hl',
    'gd-qy-yd-wb-bg',
  ];
  const featuredVillages = featuredIds
    .map((id) => villages.find((v) => v.id === id))
    .filter((v): v is NonNullable<typeof v> => Boolean(v));

  return (
    <div className="pb-12">
      {/* 博物馆展厅英雄区 */}
      <section className="border-b border-borderc bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:py-14">
          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-borderc bg-canvas px-3 py-1 text-[11px] font-medium text-accent sm:text-xs">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>{historyData.hero.badge}</span>
              </div>

              <h1 className="mt-4 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl lg:text-5xl">
                {historyData.hero.title}
              </h1>

              <p className="mt-3 font-serif text-base text-accent-secondary sm:text-lg">
                {historyData.hero.subtitle}
              </p>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
                {historyData.hero.lead}
              </p>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                <Link
                  to="/villages"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:opacity-95 sm:w-auto"
                >
                  <Compass className="h-4 w-4" />
                  <span>探索清远温姓村落与群落地图</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/lineage"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-borderc bg-canvas px-5 py-3 text-sm font-medium text-ink transition hover:border-accent sm:w-auto"
                >
                  <GitBranch className="h-4 w-4 text-accent" />
                  <span>迁徙脉络与字辈反查</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <figure className="exhibit-card overflow-hidden rounded-2xl p-2.5">
                <div className="relative overflow-hidden rounded-xl bg-surface-muted">
                  <img
                    src={historyData.hero.coverImage.url}
                    alt={historyData.hero.coverImage.caption}
                    className="aspect-[16/10] w-full object-cover"
                  />
                  <div className="absolute right-3 top-3">
                    <ImageKindBadge kind={historyData.hero.coverImage.kind} />
                  </div>
                </div>
                <figcaption className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1 pt-3 text-xs text-ink-muted">
                  <span>{historyData.hero.coverImage.caption}</span>
                  <span className="text-[11px] opacity-80">{historyData.hero.coverImage.source}</span>
                </figcaption>
              </figure>
            </div>
          </div>

          {/* 展厅数据概览条 */}
          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
              <div className="text-xs text-ink-muted">当前收录温姓村落/聚落</div>
              <div className="mt-1 font-serif text-2xl font-bold text-accent">
                {villages.length} <span className="text-sm font-normal text-ink-muted">处</span>
              </div>
            </div>
            <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
              <div className="text-xs text-ink-muted">清远已建档区县</div>
              <div className="mt-1 font-serif text-2xl font-bold text-ink">
                {coveredDistricts.length}{' '}
                <span className="text-sm font-normal text-ink-muted">/ 8 县市区</span>
              </div>
            </div>
            <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
              <div className="text-xs text-ink-muted">已梳理主要迁徙支脉</div>
              <div className="mt-1 font-serif text-2xl font-bold text-ink">
                {lineageData.branches.length}{' '}
                <span className="text-sm font-normal text-ink-muted">支</span>
              </div>
            </div>
            <div className="rounded-xl border border-borderc bg-canvas/80 p-4">
              <div className="text-xs text-ink-muted">建设路线进度</div>
              <div className="mt-1 text-sm font-semibold text-accent-secondary">
                清远试点 → 广东 → 全国(含港澳台)
              </div>
            </div>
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
              { href: '#gallery-film', label: '看短片 · 03:00' },
              { href: '#gallery-origins', label: '01 姓氏源流' },
              { href: '#gallery-timeline', label: '02 历史演变' },
              { href: '#gallery-figures', label: '03 先贤风范' },
              { href: '#gallery-qingyuan', label: '04 清远试点' },
            ].map((tab) => (
              <a
                key={tab.href}
                href={tab.href}
                className="shrink-0 rounded-full border border-borderc bg-canvas px-3 py-1 font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {tab.label}
              </a>
            ))}
          </div>
          <Link
            to="/villages"
            className="hidden shrink-0 text-xs font-medium text-accent hover:underline md:inline-flex"
          >
            直达清远群落图 →
          </Link>
        </div>
      </div>

      <section id="gallery-film" className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <div className="exhibit-card grid items-center gap-4 overflow-hidden rounded-2xl p-3 sm:gap-6 sm:p-6 lg:grid-cols-5">
          <div className="px-1 lg:col-span-2">
            <p className="text-xs font-medium tracking-wider text-accent-secondary">清远篇 · 文化短片　03:00</p>
            <h2 className="mt-2 font-serif text-2xl font-bold text-ink">一字乡关</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              井头寮的三十二字派行，从“大”念到“庆”。排在名字最前面的“温”，又是从哪里来的？
            </p>
          </div>
          <video className="aspect-video w-full rounded-xl bg-black lg:col-span-3 lg:row-span-2 lg:col-start-3 lg:row-start-1"
            controls playsInline preload="none" poster="/film/poster.jpg" aria-label="一字乡关，温氏源流清远篇，含中文字幕">
            <source src="/film/wen.mp4" type="video/mp4" />
            <track kind="captions" src="/film/wen.vtt" srcLang="zh-CN" label="中文（画面已含字幕）" />
            <a href="/film/wen.mp4">打开影片</a>
          </video>
          <details className="px-1 text-xs leading-relaxed text-ink-muted lg:col-span-2">
            <summary className="cursor-pointer font-medium text-accent">史料、画面与声音来源</summary>
            <p className="mt-2">姓源取自邓名世 <a className="underline" href="https://www.shidianguji.com/book/SK1964/chapter/1m1ei4crj3v9l">《古今姓氏书辩证》温条</a>，温峤籍贯见《晋书》卷六十七。井头寮字辈与祠名据宗亲口述。姓源有多种说法，片中未认定本村与古人的直系关系。</p>
            <p className="mt-2">黄河实景由 <a className="underline" href="https://commons.wikimedia.org/wiki/File:20260810_Yellow_River_in_Zhengzhou_and_Jiaozuo.jpg">Windmemories 摄影</a>，裁切、运镜后的实景片段沿用 <a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>。其余画面为 AI 示意，非村落实拍。普通话合成旁白，原创五声调式配乐。</p>
          </details>
        </div>
      </section>

      {/* 展厅一：温姓的来源（白话读懂） */}
      <section id="gallery-origins" className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Gallery 01 · 姓氏源流
            </div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              温姓从何而来？三分钟看懂三大渊源
            </h2>
          </div>
          <button
            type="button"
            onClick={() => openGlossary()}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <BookOpen className="h-4 w-4" />
            <span>不懂传统术语？点开白话小词典</span>
          </button>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {historyData.origins.map((item, idx) => (
            <article key={item.id} className="exhibit-card flex flex-col rounded-xl p-6">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span className="font-mono font-semibold text-accent">0{idx + 1}</span>
                <span>史志溯源</span>
              </div>
              <h3 className="mt-3 font-serif text-lg font-bold text-ink">{item.title}</h3>
              <p className="mt-1 text-xs font-medium text-accent-secondary">{item.subtitle}</p>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{item.summary}</p>
              <div className="exhibit-plaque mt-4 rounded-r-lg p-3.5 text-xs leading-relaxed text-ink">
                <span className="font-semibold text-accent">白话解读：</span>
                {item.plainExplanation}
              </div>
              <div className="mt-auto pt-4 text-xs font-medium text-ink-muted">{item.keyFact}</div>
            </article>
          ))}
        </div>

        {/* 郡望与堂号展签 */}
        <div className="exhibit-card mt-8 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderc pb-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-ink">
                一眼认出温氏宗祠：
                <button
                  type="button"
                  onClick={() => openGlossary('郡望')}
                  className="glossary-trigger mx-1"
                >
                  郡望
                </button>
                与
                <button
                  type="button"
                  onClick={() => openGlossary('堂号')}
                  className="glossary-trigger mx-1"
                >
                  堂号
                </button>
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                点击虚线名词可随时查看白话释义
              </p>
            </div>
            <span className="seal-mark rounded px-2.5 py-1 text-sm font-bold text-accent">
              太原流芳
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {historyData.hallMarks.map((hm) => (
              <div
                key={hm.name}
                className="rounded-xl border border-borderc bg-canvas/70 p-4 transition hover:border-accent"
              >
                <div className="flex items-center justify-between">
                  <span className="font-serif text-lg font-bold text-ink">{hm.name}</span>
                  <span className="rounded bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                    {hm.type}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-medium text-accent-secondary">{hm.meaning}</p>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{hm.plainNote}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 展厅二：历史演变时间轴（带 AI 国风插画） */}
      <section id="gallery-timeline" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Gallery 02 · 历史演变
        </div>
        <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
          从先秦古温邑到岭南清远：温姓三千年演变时间轴
        </h2>

        <div className="mt-8 space-y-6">
          {historyData.timeline.map((epoch, index) => (
            <div
              key={epoch.id}
              className="exhibit-card overflow-hidden rounded-2xl p-6 sm:p-7"
            >
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className={epoch.illustration ? 'lg:col-span-7' : 'lg:col-span-12'}>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="font-serif text-lg font-bold text-ink">{epoch.era}</span>
                    <span className="rounded-full border border-borderc bg-canvas px-3 py-0.5 text-xs text-ink-muted">
                      {epoch.years}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-bold text-accent">{epoch.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">{epoch.summary}</p>
                  <ul className="mt-4 space-y-1.5">
                    {epoch.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-ink sm:text-sm">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-secondary" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {epoch.illustration && (
                  <div className="lg:col-span-5">
                    <figure className="overflow-hidden rounded-xl border border-borderc bg-canvas p-2">
                      <div className="relative overflow-hidden rounded-lg">
                        <img
                          src={epoch.illustration.url}
                          alt={epoch.illustration.caption}
                          className="aspect-[16/10] w-full object-cover"
                        />
                        <div className="absolute right-2.5 top-2.5">
                          <ImageKindBadge kind={epoch.illustration.kind} />
                        </div>
                      </div>
                      <figcaption className="px-1.5 pt-2 text-[11px] text-ink-muted">
                        {epoch.illustration.caption}
                      </figcaption>
                    </figure>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 展厅三：历史代表人物 */}
      <section id="gallery-figures" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          Gallery 03 · 先贤风范
        </div>
        <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
          温氏历史代表人物与岭南迁徙关键先祖
        </h2>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {historyData.figures.map((fig) => (
            <div key={fig.name} className="exhibit-card flex flex-col rounded-xl p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-ink">{fig.name}</h3>
                <span className="text-[11px] text-ink-muted">{fig.era}</span>
              </div>
              <div className="mt-1 text-xs font-medium text-accent">{fig.title}</div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">{fig.brief}</p>
              <div className="mt-auto pt-4">
                <div className="rounded-lg bg-surface-muted p-2.5 text-[11px] leading-relaxed text-ink">
                  <span className="font-semibold text-accent-secondary">文化印记：</span>
                  {fig.culturalImpact}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 展厅四：第一阶段清远精选村落样板 */}
      <section id="gallery-qingyuan" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Gallery 04 · 第一阶段试点精选
            </div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              广东省清远市 · 温姓代表村落速览
            </h2>
          </div>
          <Link
            to="/villages"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
          >
            <span>查看全部 {villages.length} 处清远村落与群落地图</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {featuredVillages.map((v) => (
            <Link
              key={v.id}
              to={`/villages/${v.id}`}
              className="exhibit-card group flex flex-col rounded-xl p-5 hover:border-accent"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
                  <MapPin className="h-3.5 w-3.5 text-accent" />
                  {v.regionPath.join(' / ')}
                </span>
                <VerificationBadge status={v.verificationStatus} />
              </div>

              <h3 className="mt-3 font-serif text-xl font-bold text-ink group-hover:text-accent">
                {v.name}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{v.summary}</p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borderc pt-3 text-xs">
                <span className="inline-flex items-center gap-1 text-accent-secondary">
                  <ScrollText className="h-3.5 w-3.5" />
                  {v.lineage.branchName}
                </span>
                <span className="font-medium text-accent group-hover:translate-x-0.5">
                  查阅村落档案 →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
};
