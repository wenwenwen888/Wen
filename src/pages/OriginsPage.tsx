import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Compass, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { HlsVideoPlayer } from '../components/HlsVideoPlayer';

const SECTIONS = [
  { id: 'film', label: '短片 · 一字乡关' },
  { id: 'origins', label: '三大渊源' },
  { id: 'timeline', label: '三千年演变' },
  { id: 'figures', label: '先贤风范' },
];

/** 温氏源流：首页精简后，完整的短片、姓源、郡望堂号、时间轴与先贤在此集中阅读。 */
export const OriginsPage: React.FC = () => {
  const { historyData, openGlossary } = useApp();
  const activeSection = useScrollSpy(SECTIONS.map((s) => s.id));
  useDocumentMeta({
    title: '温氏源流 · 三千年演变',
    description: '白话读懂温姓三大渊源、太原郡望与堂号、先秦至今的历史演变时间轴，以及温峤、温大雅、温庭筠等历代代表人物。',
    canonicalPath: '/origins',
  });

  return (
    <div className="pb-12">
      <section className="wen-hero-atmosphere border-b border-borderc bg-surface">
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <Link to="/" className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-accent">
            <ArrowRight className="h-3.5 w-3.5 rotate-180" />
            <span>返回起源展厅</span>
          </Link>
          <div className="mt-3 flex items-center gap-3">
            <h1 className="font-serif text-3xl font-bold tracking-wide text-ink sm:text-4xl">温氏源流</h1>
            <span
              className="han-stamp"
              style={{ width: '30px', height: '30px', fontSize: '0.8rem', padding: 0 }}
              aria-hidden
            >
              源
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-[1.8] text-ink-muted sm:text-base">
            从黄河之滨的古温邑，到太原郡望、唐宋南迁与明清播迁四海。先看四分钟短片，再按渊源、演变、人物三个展厅慢慢读。
          </p>
        </div>
      </section>

      <div className="sticky-subbar">
        <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2.5 text-xs sm:px-6">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={'#' + s.id}
              aria-current={activeSection === s.id ? 'location' : undefined}
              className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                activeSection === s.id
                  ? 'border-accent bg-accent text-white shadow-sm'
                  : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
              }`}
            >
              {s.label}
            </a>
          ))}
        </div>
      </div>

      <section id="film" className="anchor-section mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
        <div className="exhibit-card grid items-center gap-4 overflow-hidden rounded-2xl p-3.5 sm:gap-6 sm:p-6 lg:grid-cols-5">
          <div className="min-w-0 px-1 lg:col-span-2">
            <p className="text-xs font-medium tracking-wider text-accent-secondary">
              中华温氏源流 · 历史纪录短片　04:16
            </p>
            <h2 className="mt-1.5 font-serif text-xl font-bold text-ink sm:text-2xl">一字乡关</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              从黄河之滨的古温邑，到山西太原郡望，再到东晋南渡、盛唐“一门三公”、唐宋入闽入粤与明清播迁全国及港澳台——四分钟宏观读懂中华温氏三千年源流与发展。
            </p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-xl bg-black shadow-sm lg:col-span-3 lg:row-span-2 lg:col-start-3 lg:row-start-1">
            <HlsVideoPlayer
              src="/film/hls/wen.m3u8"
              poster="/film/poster.jpg"
              vttSrc="/film/wen.vtt"
              vttLabel="中文字幕（画面已内嵌字幕）"
              ariaLabel="一字乡关，中华温氏三千年源流与发展，含中文字幕"
            />
          </div>
          <details className="min-w-0 px-1 text-xs leading-relaxed text-ink-muted lg:col-span-2">
            <summary className="cursor-pointer py-1 font-medium text-accent">
              史料、画面与声音来源
            </summary>
            <p className="mt-2">
              姓源脉络参考宋代邓名世{' '}
              <a
                className="underline"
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
      </section>

      {/* 展厅一：温姓的来源（白话读懂） */}
      <section id="origins" className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              第 1 展 · 姓氏源流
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
                  <span className="rounded bg-accent-soft px-2 py-0.5 text-2xs font-medium text-accent">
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
      <section id="timeline" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              第 2 展 · 历史演变
            </div>
            <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
              从先秦古温邑到播迁四海：温姓三千年演变时间轴
            </h2>
          </div>
          <Link
            to="/lineage#migration-map"
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-3.5 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>观看三千年迁徙动态飞线地图 →</span>
          </Link>
        </div>

        <div className="mt-8 space-y-6">
          {historyData.timeline.map((epoch, index) => (
            <div
              key={epoch.id}
              className="exhibit-card overflow-hidden rounded-2xl p-5 sm:p-7"
            >
              <div className="grid items-center gap-6 lg:grid-cols-12">
                <div className={epoch.illustration ? 'min-w-0 lg:col-span-7' : 'min-w-0 lg:col-span-12'}>
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold leading-none text-white">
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
                  <div className="min-w-0 lg:col-span-5">
                    <figure className="overflow-hidden rounded-xl border border-borderc bg-canvas p-2">
                      <div className="relative overflow-hidden rounded-lg">
                        <img
                          src={epoch.illustration.url}
                          alt={epoch.illustration.caption}
                          className="aspect-[16/10] w-full object-cover"
                        />
                      </div>
                      <figcaption className="px-1.5 pt-2 text-2xs text-ink-muted">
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
      <section id="figures" className="anchor-section mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
          第 3 展 · 先贤风范
        </div>
        <h2 className="mt-1.5 font-serif text-2xl font-bold text-ink sm:text-3xl">
          温氏历史代表人物与岭南迁徙关键先祖
        </h2>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {historyData.figures.map((fig) => (
            <div key={fig.name} className="exhibit-card flex flex-col rounded-xl p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-bold text-ink">{fig.name}</h3>
                <span className="shrink-0 whitespace-nowrap rounded-full border border-borderc bg-canvas px-2 py-0.5 text-2xs text-ink-muted">
                  {fig.era}
                </span>
              </div>
              <div className="mt-1 text-xs font-medium text-accent">{fig.title}</div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">{fig.brief}</p>
              <div className="mt-auto pt-4">
                <div className="rounded-lg bg-surface-muted p-2.5 text-2xs leading-relaxed text-ink">
                  <span className="font-semibold text-accent-secondary">文化印记：</span>
                  {fig.culturalImpact}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default OriginsPage;
