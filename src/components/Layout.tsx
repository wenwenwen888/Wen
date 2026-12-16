import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  FileEdit,
  GitBranch,
  Landmark,
  Menu,
  Palette,
  Type,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GlossaryModal } from './GlossaryModal';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme, toggleTheme, fontScale, toggleFontScale, openGlossary, isLocalEditable } =
    useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: '起源展厅', icon: Landmark, end: true },
    { to: '/villages', label: '地区筛选与群落地图', icon: Compass, end: false },
    { to: '/lineage', label: '迁徙脉络与字辈', icon: GitBranch, end: false },
    {
      to: '/editor',
      label: '本地录入编辑',
      icon: FileEdit,
      end: false,
    },
  ].filter(item => item.to !== '/editor' || isLocalEditable);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 h-[var(--header-h)] border-b border-borderc bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="seal-mark h-8 w-8 shrink-0 rounded text-base font-bold text-accent sm:h-9 sm:w-9 sm:text-lg">
              温
            </span>
            <div className="min-w-0">
              <div className="truncate font-serif text-sm font-bold tracking-wide text-ink sm:text-lg">
                中华温氏村落志
              </div>
              <div className="truncate text-[10px] tracking-wider text-ink-muted sm:text-[11px]">
                第二阶段 · 广东省全域（含清远精编卷）
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      isActive
                        ? 'bg-accent text-white shadow-sm'
                        : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title="切换页面视觉风格"
              className="flex items-center gap-1.5 rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent"
            >
              <Palette className="h-3.5 w-3.5 text-accent" />
              <span className="hidden sm:inline">
                {theme === 'museum' ? '博物馆展陈' : '新中式方志'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleFontScale}
              title="切换标准或大字阅读模式"
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                fontScale === 'large'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-borderc bg-canvas text-ink hover:border-accent'
              }`}
            >
              <Type className="h-3.5 w-3.5" />
              <span>{fontScale === 'large' ? '大字' : '标准'}</span>
            </button>

            <button
              type="button"
              onClick={() => openGlossary()}
              title="打开宗族文化白话小词典"
              className="hidden items-center gap-1 rounded-lg border border-borderc bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink transition hover:border-accent md:flex"
            >
              <BookOpen className="h-3.5 w-3.5 text-accent" />
              <span>文化词典</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-borderc p-2 text-ink lg:hidden"
              aria-label="展开导航菜单"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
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
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-surface-muted"
              >
                <BookOpen className="h-4 w-4 text-accent" />
                <span>宗族文化白话词典</span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 border-t border-borderc bg-surface py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <div className="flex items-center gap-2 font-serif text-base font-bold text-ink">
                <span className="seal-mark h-6 w-6 rounded text-xs text-accent">温</span>
                <span>中华温氏村落志</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                以通俗、严谨、可视化的方式整理全国（含港澳台）温姓村落与迁徙脉络。当前已进入第二阶段（广东省 21 市全域 + 高德精准村口地图），后续将扩展至全国与港澳台。
              </p>
              {import.meta.env.PROD && (
                <a href="/qingyuan-review.html" className="mt-3 inline-flex text-sm font-medium text-accent hover:underline">
                  清远卷 · 资料验收 →
                </a>
              )}
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                史料与配图规范
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                所有村落资料均标注来源可信等级（A 权威志书政务 / B 宗亲族谱文献 / C
                民间待考线索）；AI 历史配图均显式标注“AI 生成示意”，不冒充历史实景照片。
              </p>
            </div>
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-ink">
                本地协作与演进
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                {isLocalEditable
                  ? '当前运行于本地开发模式：可在“本地录入编辑”页直接补充或修改广东省 21 市温姓村落，保存后自动回写本地 JSON 文件。'
                  : '当前为静态浏览模式：本地开发运行 npm run dev 即可开启可视化 JSON 录入编辑能力。'}
              </p>
            </div>
          </div>
        </div>
      </footer>

      <GlossaryModal />
    </div>
  );
};
