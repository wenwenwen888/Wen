import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  Compass,
  Copy,
  FileEdit,
  GitBranch,
  Landmark,
  Mail,
  Menu,
  MessageSquarePlus,
  Palette,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Type,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useUserShelf } from '../hooks/useUserShelf';
import { GlossaryModal } from './GlossaryModal';
import { ReadingProgressBar } from './ReadingProgressBar';
import { CONTACT_EMAIL, SourceAndFeedbackModal } from './SourceAndFeedbackModal';

const SharePosterModal = lazy(() =>
  import('./SharePosterModal').then((m) => ({ default: m.SharePosterModal }))
);
const ContributionModal = lazy(() =>
  import('./ContributionModal').then((m) => ({ default: m.ContributionModal }))
);
const GlobalSearchModal = lazy(() =>
  import('./GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);
const ShelfModal = lazy(() =>
  import('./ShelfModal').then((m) => ({ default: m.ShelfModal }))
);

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    theme,
    toggleTheme,
    fontScale,
    toggleFontScale,
    openGlossary,
    isLocalEditable,
    contributionOpen,
    contributionPrefill,
    openContribution,
    closeContribution,
  } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const { favoriteIds } = useUserShelf();
  const [emailCopied, setEmailCopied] = useState(false);
  const {pathname,search} = useLocation();
  const rootParams = new URLSearchParams(search);
  const hasReadingBar = pathname==='/roots' && rootParams.has('ids') && rootParams.get('workspace')!=='1';
  const [showBackTop, setShowBackTop] = useState(false);

  // 全局 Cmd/Ctrl + K 快捷搜索
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCopyContactEmail = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = CONTACT_EMAIL;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setEmailCopied(true);
    setTimeout(() => setEmailCopied(false), 2200);
  };

  useEffect(() => {
    const onScroll = () => setShowBackTop(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems = [
    { to: '/', label: '起源展厅', mobileLabel: '起源展厅', icon: Landmark, end: true },
    { to: '/villages', label: '全国村落', mobileLabel: '地区筛选与群落地图', icon: Compass, end: false },
    { to: '/lineage', label: '迁徙世系', mobileLabel: '迁徙脉络与字辈', icon: GitBranch, end: false },
    { to: '/roots', label: '寻根', mobileLabel: '个人寻根与村档对读', icon: BookOpen, end: false },
    { to: '/gallery', label: '影像画廊', mobileLabel: '宗祠影像画廊', icon: Camera, end: false },
    {
      to: '/editor',
      label: '录入编辑',
      mobileLabel: '本地录入编辑',
      icon: FileEdit,
      end: false,
    },
  ].filter(item => item.to !== '/editor' || isLocalEditable);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="print-hidden sticky top-0 z-40 h-[var(--header-h)] border-b border-borderc bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-5 lg:px-6">
          <div className="flex min-w-0 items-center gap-2 lg:gap-4">
            <Link
              to="/"
              aria-label="中华温氏村落志 · 返回首页"
              title="中华温氏村落志 · 返回首页"
              className="group inline-flex shrink-0 items-center rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/40"
            >
              <img
                src="/images/wen-seal.png"
                alt="温 · 中华温氏村落志"
                className="h-9 w-9 rounded-xl shadow-sm transition duration-200 group-hover:scale-105 group-hover:shadow sm:h-10 sm:w-10"
              />
            </Link>

            <nav className="hidden shrink-0 items-center gap-1 lg:flex">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 xl:px-3 text-sm font-medium transition ${
                        isActive
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="全站快捷搜索（支持 Cmd/Ctrl + K）"
              aria-label="全站快捷搜索"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-borderc bg-canvas text-xs font-medium text-ink transition hover:border-accent sm:h-9 sm:w-auto sm:px-2.5"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="hidden text-ink-muted xl:inline">搜索</span>
              <kbd className="hidden rounded border border-borderc bg-surface px-1 py-0.5 font-mono text-[10px] leading-none text-ink-muted lg:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setShelfOpen(true)}
              title="查看我收藏的温姓村落与最近浏览足迹"
              aria-label="我的收藏与足迹"
              className={`relative inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition sm:h-9 sm:px-2.5 ${
                favoriteIds.length > 0
                  ? 'border-amber-500/45 bg-amber-50/90 text-amber-800 hover:border-amber-500'
                  : 'border-borderc bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 shrink-0 ${
                  favoriteIds.length > 0 ? 'fill-amber-500 text-amber-500' : 'text-accent'
                }`}
              />
              <span className="hidden xl:inline">收藏</span>
              {favoriteIds.length > 0 && (
                <span className="inline-flex min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold leading-4 text-white">
                  {favoriteIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={`当前：${theme === 'museum' ? '博物馆展陈' : '新中式方志'}，点击切换`}
              aria-label="切换页面视觉风格"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-borderc bg-canvas text-xs font-medium text-ink transition hover:border-accent sm:h-9 sm:w-9 xl:w-auto xl:px-2.5"
            >
              <Palette className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="hidden xl:inline">
                {theme === 'museum' ? '博物馆' : '方志风'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleFontScale}
              title="切换标准或大字阅读模式"
              aria-label="切换字号模式"
              className={`inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 text-xs font-medium transition sm:h-9 sm:px-2.5 ${
                fontScale === 'large'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-borderc bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Type className="h-3.5 w-3.5 shrink-0" />
              <span>{fontScale === 'large' ? '大字' : '标准'}</span>
            </button>

            <button
              type="button"
              onClick={() => openGlossary()}
              title="打开宗族文化白话小词典"
              aria-label="宗族文化词典"
              className="hidden h-9 w-9 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-borderc bg-canvas text-xs font-medium text-ink transition hover:border-accent md:inline-flex xl:w-auto xl:px-2.5"
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="hidden xl:inline">词典</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              title="生成温氏寻根分享海报与二维码"
              aria-label="分享海报"
              className="inline-flex h-8 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-accent/40 bg-accent-soft px-2.5 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent hover:text-white sm:h-9 sm:px-3"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>分享</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink transition hover:border-accent sm:h-9 sm:w-9 lg:hidden"
              aria-label="展开导航菜单"
            >
              {mobileMenuOpen ? <X className="h-4 w-4 shrink-0" /> : <Menu className="h-4 w-4 shrink-0" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-borderc bg-surface px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${
                        isActive ? 'bg-accent text-white' : 'text-ink hover:bg-surface-muted'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.mobileLabel}</span>
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShelfOpen(true);
                }}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-surface-muted"
              >
                <span className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500" />
                  <span>我的收藏与寻根足迹</span>
                </span>
                {favoriteIds.length > 0 && (
                  <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700">
                    {favoriteIds.length} 村
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openGlossary();
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-surface-muted"
              >
                <BookOpen className="h-4 w-4 text-accent" />
                <span>宗族文化白话词典</span>
              </button>
            </div>
          </div>
        )}
        <ReadingProgressBar />
      </header>

      <main className="flex-1 pb-16 lg:pb-0">{children}</main>

      <footer className="print-hidden mt-16 border-t border-borderc bg-surface pb-24 pt-10 lg:pb-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2 font-serif text-base font-bold text-ink">
                <span className="seal-mark h-6 w-6 rounded text-xs text-accent">温</span>
                <span>中华温氏村落志</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                公益数字文化展厅，以通俗、严谨、可视化的方式整理全国 34 省级行政区（含港澳台）温姓村落、宗祠、历史迁徙脉络与世系字辈，方便海内外温氏宗亲寻根问祖。
              </p>
              <p className="mt-2.5 inline-block rounded-md border border-borderc bg-canvas/80 px-2.5 py-1 text-xs font-medium text-ink">
                本网站资料由清远井头寮村秉習公后人收集整理
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                数据来源与核验规范
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                全站资料整理自民政部国家地名信息库、各级政务与文保官网、历代古籍县志及公开族谱文献，按 A/B/C 分级并附原文出处；实拍与示意配图均清晰标注来源属性，不虚构世系与字辈。
              </p>
              <button
                type="button"
                onClick={() => setSourceModalOpen(true)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>查看完整数据来源与纠错说明 →</span>
              </button>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                资料纠错与宗亲投稿
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                因大量老族谱与自然村现状尚未上网，公开史料难免有遗漏或误差。欢迎提供家乡村落信息、族谱字辈、宗祠实拍或勘误建议，核实后将第一时间更新入库。
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openContribution({ mode: 'new_village' })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                  <span>在线投稿 / 村落纠错</span>
                </button>
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('中华温氏村落志 · 资料补录/勘误')}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyContactEmail}
                  className="inline-flex items-center gap-1 rounded-md border border-borderc bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink-muted transition hover:border-accent hover:text-ink"
                >
                  {emailCopied ? (
                    <>
                      <Check className="h-3 w-3 shrink-0 text-emerald-600" />
                      <span className="text-emerald-700">已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 shrink-0" />
                      <span>复制邮箱</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="返回顶部"
          title="返回顶部"
          className={(hasReadingBar?'hidden md:inline-flex ':'inline-flex ')+"print-hidden fixed bottom-20 right-4 z-40 h-10 w-10 items-center justify-center rounded-full border border-borderc bg-surface/95 text-accent shadow-lg backdrop-blur-md transition hover:border-accent hover:bg-accent hover:text-white lg:bottom-6 lg:right-6"}
        >
          <ArrowUp className="h-4 w-4 shrink-0" />
        </button>
      )}

      {/* 移动端底部原生感 Tab 导航栏（五栏直达全站核心展厅） */}
      <nav
        aria-label="移动端快捷导航"
        className="print-hidden fixed inset-x-0 bottom-0 z-40 border-t border-borderc bg-surface/[0.98] shadow-[0_-6px_22px_-10px_rgba(35,29,23,0.16)] backdrop-blur-md lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {[
            { to: '/', label: '起源展厅', icon: Landmark, end: true },
            { to: '/villages', label: '全国村落', icon: Compass, end: false },
            { to: '/lineage', label: '迁徙字辈', icon: GitBranch, end: false },
            { to: '/gallery', label: '影像画廊', icon: Camera, end: false },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition ${
                    isActive ? 'font-semibold text-accent' : 'text-ink-muted hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              openGlossary();
            }}
            className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium text-ink-muted transition hover:text-accent"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>文化词典</span>
          </button>
        </div>
      </nav>

      <GlossaryModal />
      <SourceAndFeedbackModal
        open={sourceModalOpen}
        onClose={() => setSourceModalOpen(false)}
        onOpenContribution={() => {
          setSourceModalOpen(false);
          openContribution({ mode: 'new_village' });
        }}
      />
      {contributionOpen && (
        <Suspense fallback={null}>
          <ContributionModal
            open={contributionOpen}
            prefill={contributionPrefill}
            onClose={closeContribution}
          />
        </Suspense>
      )}
      {shareOpen && (
        <Suspense fallback={null}>
          <SharePosterModal open={shareOpen} onClose={() => setShareOpen(false)} />
        </Suspense>
      )}
      {searchOpen && (
        <Suspense fallback={null}>
          <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      {shelfOpen && (
        <Suspense fallback={null}>
          <ShelfModal open={shelfOpen} onClose={() => setShelfOpen(false)} />
        </Suspense>
      )}
    </div>
  );
};
