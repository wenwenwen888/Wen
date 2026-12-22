import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Check, Copy, Download, Loader2, Share2, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  renderSharePoster,
  type PosterStyle,
  type VillagePosterPayload,
} from '../utils/sharePoster';
import peopleDb from '../../data/people/people.json';

interface SharePosterModalProps {
  open: boolean;
  onClose: () => void;
}

export const SharePosterModal: React.FC<SharePosterModalProps> = ({ open, onClose }) => {
  const location = useLocation();
  const { villages, lineageData, regionIndex, theme } = useApp();

  const [posterStyle, setPosterStyle] = useState<PosterStyle>(() =>
    theme === 'museum' ? 'museum' : 'cinnabar'
  );
  const [shareScope, setShareScope] = useState<'current' | 'home'>('current');
  const [posterUrl, setPosterUrl] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [nativeSharing, setNativeSharing] = useState(false);

  // Detect if user is currently viewing a specific village detail page or the Wanyilang special exhibition
  const activeVillage = useMemo(() => {
    const match = location.pathname.match(/^\/villages\/([^/]+)$/);
    if (!match) return null;
    const id = decodeURIComponent(match[1]);
    return villages.find((v) => v.id === id) || null;
  }, [location.pathname, villages]);

  const isOnWanyilangSpecial = location.pathname === '/special/wanyilang';
  const isOnGallery = location.pathname === '/gallery';
  const isOnHome = location.pathname === '/' || location.pathname === '';

  const targetUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (shareScope === 'home' || isOnHome) {
      return `${window.location.origin}/`;
    }
    return window.location.href;
  }, [shareScope, isOnHome, location.pathname, location.search]);

  const provinceCount = useMemo(() => {
    const provinces = regionIndex?.provinces?.length;
    if (provinces && provinces > 0) return provinces;
    return new Set(villages.map((v) => v.regionPath?.[0]).filter(Boolean)).size || 34;
  }, [regionIndex, villages]);

  const peopleCount = Array.isArray(peopleDb?.people) ? peopleDb.people.length : 47;

  // Lock page scroll & listen for Escape when modal is open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  // Reset scope to current page whenever modal opens
  useEffect(() => {
    if (open) {
      setShareScope('current');
      setCopied(false);
    }
  }, [open]);

  // Render poster image whenever modal opens or options change
  useEffect(() => {
    if (!open || !targetUrl) return;
    let cancelled = false;
    setGenerating(true);
    setError(null);

    const villagePayload: VillagePosterPayload | null =
      shareScope === 'current' && activeVillage
        ? {
            name: activeVillage.name,
            province: activeVillage.regionPath?.[0] || '',
            city: activeVillage.city || activeVillage.regionPath?.[1] || '',
            district: activeVillage.district || activeVillage.regionPath?.[2] || '',
            town: activeVillage.town || activeVillage.regionPath?.[3] || '',
            summary: activeVillage.summary || '',
            introduction: activeVillage.introduction || '',
            hallName: activeVillage.ancestralHall?.hallName,
            shrineName: activeVillage.ancestralHall?.shrineName,
            founder: activeVillage.lineage?.founder,
            branchName: activeVillage.lineage?.branchName,
            generationPoem: activeVillage.lineage?.generationPoem,
            dialectGroup: activeVillage.dialectGroup,
            settlementType: activeVillage.settlementType,
            migrationFrom: activeVillage.migrations?.from?.[0]?.place,
            timelineHighlight: activeVillage.timeline?.[0]
              ? `${activeVillage.timeline[0].period} · ${activeVillage.timeline[0].title}`
              : undefined,
            coverImageUrl: activeVillage.images?.[0]?.url,
            findingsCount:
              activeVillage.findings?.length || activeVillage.newsAndSources?.length || 0,
            tags: activeVillage.tags,
          }
        : shareScope === 'current' && isOnWanyilangSpecial
          ? {
              name: '万一郎公 · 粤北至清远支脉数字特展',
              province: '广东省',
              city: '韶关 · 清远 · 广州',
              district: '翁源 · 新丰 · 清城 · 佛冈 · 英德',
              town: '遥田定公围 / 龙塘定安',
              summary:
                '明成化六年（1470）温万一郎公自福建上杭迁粤开基翁源墨岭，传百一郎公迁新丰遥田富头、温显公开基定公围、温政公十子九传宗，平行南播清远定安秉習公三大房及粤北广府 22 座同源村落。',
              introduction:
                '收录《太原温氏万一郎公族谱》4 页高清原书影、9 张定公围与清远祠堂航拍实拍、28 位实证先祖交互式族谱树与 22 座同源村落专档。',
              hallName: '太原堂',
              shrineName: '定公围祖祠 · 秉習温公祠',
              founder: '温万一郎公（永良）→ 温政公 → 秉習公',
              branchName: '上杭九郎公 → 万一郎公支脉',
              generationPoem: Array.from(
                '大所道秉观能以正立定乃汝则必福景玉树宝文可泰锡晋仁敬子惠奕世永庆'
              ),
              migrationFrom: '福建上杭瓦子巷棉村 → 翁源墨岭 → 新丰遥田定公围',
              timelineHighlight: '1470 迁翁源墨岭 · 1481 迁新丰富头 · 1996 定安寻根认祖',
              coverImageUrl: '/images/real/qingyuan/xinfeng-dinggongwei-gate.jpg',
              findingsCount: 22,
              tags: ['数字特展', '族谱原页', '实拍画廊', '交互世系树'],
            }
          : shareScope === 'current' && isOnGallery
            ? {
                name: '全国温氏宗祠与原件实拍总画廊',
                province: '全国 34 省',
                city: '含港澳台实拍档案',
                district: '纯真实实拍与谱牒原件',
                town: '108 幅高清典藏',
                summary:
                  '汇集全国 34 省级行政区（含港澳台）108 幅真实温氏宗祠门楼、古村航拍全景、《太原温氏万一郎公族谱》原页书影、历代古籍县志与文保史迹实拍，绝不混入 AI 示意图。',
                introduction:
                  '支持按宗祠祖屋、谱牒原件、古村实拍、文保史迹与全国 34 省快速筛选，每幅展品均可高清放大并一键跳转对应村落详细档案。',
                hallName: '太原堂 · 三公堂',
                shrineName: '全国 34 省宗祠实拍与谱牒原件',
                founder: '全库真实非 AI 影像总览',
                migrationFrom: '覆盖粤、港、闽、台、赣、桂、晋、豫、浙、沪等 34 省区',
                coverImageUrl: '/images/real/qingyuan/jingtouliao-citang.jpg',
                findingsCount: 108,
                tags: ['宗祠实拍', '族谱原页', '34省全覆盖', '高清灯箱'],
              }
            : null;

    renderSharePoster({
      url: targetUrl,
      style: posterStyle,
      villageCount: villages.length,
      provinceCount,
      nodeCount: lineageData.graphNodes.length,
      peopleCount,
      village: villagePayload,
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setPosterUrl(dataUrl);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '海报生成失败，请稍后重试');
        }
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    targetUrl,
    posterStyle,
    shareScope,
    activeVillage,
    isOnWanyilangSpecial,
    isOnGallery,
    villages.length,
    provinceCount,
    lineageData.graphNodes.length,
    peopleCount,
  ]);

  if (!open) return null;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = targetUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownload = () => {
    if (!posterUrl) return;
    const link = document.createElement('a');
    const suffix =
      shareScope === 'current' && activeVillage
        ? `-${activeVillage.name}`
        : '';
    link.download = `中华温氏村落志-寻根分享海报${suffix}.png`;
    link.href = posterUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare || !posterUrl) return;
    setNativeSharing(true);
    try {
      const res = await fetch(posterUrl);
      const blob = await res.blob();
      const file = new File([blob], '中华温氏村落志-温姓寻根海报.png', {
        type: 'image/png',
      });
      const shareData: ShareData = {
        title:
          shareScope === 'current' && activeVillage
            ? `${activeVillage.name} · 中华温氏村落志`
            : '中华温氏村落志 · 一脉温氏，寻根中华',
        text: '查全国 34 省温姓村落、跨省迁徙脉络、字辈排行与历史名贤世系。',
        url: targetUrl,
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ ...shareData, files: [file] });
      } else {
        await navigator.share(shareData);
      }
    } catch {
      // User cancelled native share sheet
    } finally {
      setNativeSharing(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="分享中华温氏村落志海报"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-borderc px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-serif text-sm font-bold text-ink sm:text-base">
                {shareScope === 'current' && activeVillage
                  ? `${activeVillage.name} · 村落分享海报`
                  : shareScope === 'current' && isOnWanyilangSpecial
                    ? '万一郎公数字特展 · 专属分享海报'
                    : shareScope === 'current' && isOnGallery
                      ? '全国宗祠实拍画廊 · 专属分享海报'
                      : '温氏寻根 · 专属分享海报'}
              </h3>
              <p className="text-[11px] text-ink-muted">
                长按海报图片可直接保存或转发微信 / 朋友圈
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭分享弹窗"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Poster Preview Area */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {/* Style & Scope Switchers */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setPosterStyle('cinnabar')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  posterStyle === 'cinnabar'
                    ? 'bg-[#9A2E24] text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                朱砂宣纸
              </button>
              <button
                type="button"
                onClick={() => setPosterStyle('museum')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  posterStyle === 'museum'
                    ? 'bg-[#1D5456] text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                黛青博物
              </button>
            </div>

            {!isOnHome && (
              <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setShareScope('current')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    shareScope === 'current'
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {activeVillage
                    ? '当前村落'
                    : isOnWanyilangSpecial
                      ? '本特展页'
                      : isOnGallery
                        ? '影像画廊'
                        : '当前页面'}
                </button>
                <button
                  type="button"
                  onClick={() => setShareScope('home')}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    shareScope === 'home'
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  全站首页
                </button>
              </div>
            )}
          </div>

          {/* Generated Poster Image (real <img> for native mobile long-press share/save!) */}
          <div className="relative mx-auto flex min-h-[340px] items-center justify-center overflow-hidden rounded-xl border border-borderc bg-canvas/80 p-1.5">
            {generating && !posterUrl && (
              <div className="flex flex-col items-center gap-2 py-20 text-xs text-ink-muted">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
                <span>正在绘制温氏寻根海报与二维码…</span>
              </div>
            )}

            {error && (
              <div className="px-4 py-12 text-center text-xs text-red-600">{error}</div>
            )}

            {posterUrl && (
              <img
                src={posterUrl}
                alt="中华温氏村落志分享海报（含二维码与温姓简介）"
                className={`mx-auto max-h-[56vh] w-auto rounded-lg object-contain shadow-md transition-opacity duration-200 ${
                  generating ? 'opacity-60' : 'opacity-100'
                }`}
                style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
              />
            )}

            {generating && posterUrl && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs text-white backdrop-blur-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>更新海报中…</span>
                </div>
              </div>
            )}
          </div>

          {/* Prominent Mobile Long-Press Share Prompt */}
          <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-accent/25 bg-accent-soft/80 px-3 py-2 text-center text-xs font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>长按上方图片</strong>即可保存相册或直接分享给宗亲好友、朋友圈与小红书
            </span>
          </div>
        </div>

        {/* Bottom Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 border-t border-borderc bg-canvas/60 px-4 py-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!posterUrl || generating}
            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 sm:text-sm"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>保存海报图片</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                <span className="text-emerald-700">已复制链接</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0 text-accent" />
                <span>复制链接</span>
              </>
            )}
          </button>

          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={!posterUrl || nativeSharing}
              title="调用系统原生分享菜单"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent disabled:opacity-50 sm:text-sm"
            >
              <Share2 className="h-4 w-4 shrink-0 text-accent" />
              <span>转发</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
