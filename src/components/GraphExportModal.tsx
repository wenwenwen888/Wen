import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  Image as ImageIcon,
  Loader2,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import type { ExportMode } from '../utils/exportDiagramPng';

interface GraphExportModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  fileName: string;
  shareUrl?: string;
  renderPng: (mode: ExportMode) => Promise<string>;
  renderSvg?: () => Promise<string>;
}

export const GraphExportModal: React.FC<GraphExportModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  fileName,
  shareUrl,
  renderPng,
  renderSvg,
}) => {
  const [mode, setMode] = useState<ExportMode>('framed');
  const [pngUrl, setPngUrl] = useState<string>('');
  const [imgDims, setImgDims] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [svgBusy, setSvgBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);

  const effectiveUrl =
    shareUrl || (typeof window !== 'undefined' ? window.location.href : 'https://www.wenxing.wiki/');

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setBusy(true);
    setError(null);
    renderPng(mode)
      .then((dataUrl) => {
        if (!cancelled) setPngUrl(dataUrl);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '高清 PNG 导出失败，请稍后重试');
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, mode, renderPng]);

  if (!open) return null;

  const safeBaseName = fileName.replace(/[\\/:*?"<>|\s]+/g, '-');
  const safeFileName = `${safeBaseName}-${mode === 'framed' ? '典藏分享版' : '纯净原图'}.png`;

  const handleDownload = () => {
    if (!pngUrl) return;
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = safeFileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDownloadSvg = async () => {
    if (!renderSvg) return;
    setSvgBusy(true);
    try {
      const svgText = await renderSvg();
      const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeBaseName}-矢量无损版.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setSvgBusy(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(effectiveUrl);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = effectiveUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleNativeShare = async () => {
    if (!canNativeShare || !pngUrl) return;
    setSharing(true);
    try {
      const blob = await (await fetch(pngUrl)).blob();
      const file = new File([blob], safeFileName, { type: 'image/png' });
      const data: ShareData = {
        title: `${title} · 中华温氏村落志`,
        text: subtitle || '中华温氏村落志高清图谱与世系树图',
        url: effectiveUrl,
      };
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ ...data, files: [file] });
      } else {
        await navigator.share(data);
      }
    } catch {
      // 用户取消系统分享
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="导出高清 PNG 图谱与分享"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <ImageIcon className="h-4 w-4 shrink-0" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate font-serif text-sm font-bold text-ink sm:text-base">
                导出高清 PNG · {title}
              </h3>
              <p className="truncate text-[11px] text-ink-muted">
                完整高清无裁切渲染 · 适合微信群转发、打印或编修族谱插图
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导出窗口"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* 模式切换与预览区 */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-borderc bg-canvas p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMode('framed')}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  mode === 'framed'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                典藏分享版（含抬头与二维码）
              </button>
              <button
                type="button"
                onClick={() => setMode('clean')}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  mode === 'clean'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                纯净原图版（适合打印插图）
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {imgDims && (
                <span className="rounded-md border border-emerald-500/30 bg-emerald-50/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
                  {imgDims.w} × {imgDims.h} px · 超清原图
                </span>
              )}
              {subtitle && <span className="text-[11px] text-ink-muted">{subtitle}</span>}
            </div>
          </div>

          {/* 真实 <img> 渲染，支持微信/iOS/Android 长按保存转发 */}
          <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-xl border border-borderc bg-canvas/85 p-2">
            {busy && !pngUrl && (
              <div className="flex flex-col items-center gap-2 py-16 text-xs text-ink-muted">
                <Loader2 className="h-6 w-6 animate-spin text-accent" />
                <span>正在合成超清 PNG 图谱与二维码…</span>
              </div>
            )}
            {error && <div className="px-4 py-12 text-center text-xs text-red-600">{error}</div>}
            {pngUrl && (
              <img
                src={pngUrl}
                alt={`${title} 高清导出图`}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth && el.naturalHeight) {
                    setImgDims({ w: el.naturalWidth, h: el.naturalHeight });
                  }
                }}
                className={`mx-auto max-h-[54vh] w-auto rounded-lg object-contain shadow-md transition-opacity ${
                  busy ? 'opacity-55' : 'opacity-100'
                }`}
                style={{ WebkitTouchCallout: 'default', userSelect: 'auto' }}
              />
            )}
            {busy && pngUrl && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-xs text-white">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>正在切换版式…</span>
                </div>
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-accent/25 bg-accent-soft/80 px-3 py-2 text-center text-xs font-medium text-accent">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              手机端<strong>长按上方图片</strong>可直接保存相册或转发给温氏宗亲群、朋友圈
            </span>
          </div>
        </div>

        {/* 底部操作栏（移动端双行防挤压） */}
        <div className="border-t border-borderc bg-canvas/70 px-4 py-3 sm:px-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleDownload}
              disabled={!pngUrl || busy}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50 sm:flex-1 sm:text-sm"
            >
              <Download className="h-4 w-4 shrink-0" />
              <span>保存高清 PNG 图片</span>
            </button>

            <div className="flex flex-wrap gap-2 sm:shrink-0">
              {renderSvg && (
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  disabled={svgBusy}
                  title="导出纯矢量 SVG 文件，无论多少世代均可无限放大绝不模糊"
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-accent/45 bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white disabled:opacity-50 sm:flex-none sm:text-sm"
                >
                  <FileCode2 className="h-4 w-4 shrink-0" />
                  <span>{svgBusy ? '生成中…' : '导出矢量 SVG'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-borderc bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:border-accent sm:flex-none sm:text-sm"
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

              {canNativeShare ? (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={!pngUrl || sharing}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-accent/40 bg-surface px-3.5 py-2 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent-soft disabled:opacity-50 sm:text-sm"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span>转发图片</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-borderc bg-surface px-3.5 py-2 text-xs font-medium text-ink-muted transition hover:border-accent hover:text-ink sm:text-sm"
                >
                  关闭预览
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
