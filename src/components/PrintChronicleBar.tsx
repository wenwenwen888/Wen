import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import QRCode from 'qrcode';

export interface PrintButtonProps {
  /** 按钮文案，默认「打印 / 导出 PDF」 */
  label?: string;
  /** 紧凑模式，适合嵌入吸顶工具栏或卡片右上角 */
  compact?: boolean;
  /** 附加样式类 */
  className?: string;
  /** 打印前钩子（例如用于同步展开页面内部折叠态） */
  onBeforePrint?: () => void;
}

/**
 * 优雅的 A4 典藏村志「打印 / 导出 PDF」按钮
 * 点击调用浏览器原生 window.print()，自身在打印视图中自动隐藏（print-hidden）
 */
export function PrintButton({
  label = '打印 / 导出 PDF',
  compact = false,
  className = '',
  onBeforePrint,
}: PrintButtonProps) {
  const handlePrint = () => {
    onBeforePrint?.();
    // 留出一帧让打印前状态（如有）完成提交后再呼起打印预览
    if (onBeforePrint) {
      window.requestAnimationFrame(() => {
        window.print();
      });
    } else {
      window.print();
    }
  };

  return (
    <button
      type="button"
      onClick={handlePrint}
      title={label}
      aria-label={label}
      className={[
        'print-hidden inline-flex items-center justify-center gap-1.5 rounded-lg border border-borderc bg-surface text-ink transition-colors',
        'hover:border-accent hover:text-accent hover:bg-accent-soft/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40',
        compact
          ? 'px-2.5 py-1.5 text-xs font-medium'
          : 'px-3.5 py-2 text-sm font-medium shadow-card',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Printer className={compact ? 'h-3.5 w-3.5 text-accent' : 'h-4 w-4 text-accent'} />
      <span>{label}</span>
    </button>
  );
}

export interface PrintChronicleSheetHeaderProps {
  /** 典藏主标题（如村落全称、特展名或谱牒卷题） */
  title: string;
  /** 所属行政区划或副标题（如「广东省 · 清远市 · 清新区 · 井头寮村」） */
  subtitle?: string;
  /** 可选：所属行政区划（若与 subtitle 同时传入，会以中点优雅拼接或分行展示） */
  region?: string;
  /** 可选：眉题徽标文案，默认「中华温氏村落志 · 典藏打印本」 */
  eyebrow?: string;
  /** 可选：整理/编录日期，默认自动取当日中文日期 */
  compiledDate?: string;
  /** 可选：扫码回看原文链接，默认取当前页面 window.location.href */
  url?: string;
}

function formatChineseDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}年${m}月${d}日`;
}

function formatCompactUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    const text = `${parsed.host}${path}`;
    return text.length > 44 ? `${text.slice(0, 43)}…` : text;
  } catch {
    return 'www.wenxing.wiki';
  }
}

/**
 * 仅在 @media print（A4 打印与 PDF 导出）时显现的方志封面抬头
 * 含「温」字朱砂印章、典藏标题、行政区划/副标题、整理日期、动态回看二维码与经典落款
 */
export function PrintChronicleSheetHeader({
  title,
  subtitle,
  region,
  eyebrow = '中华温氏村落志 · 典藏方志印本',
  compiledDate,
  url,
}: PrintChronicleSheetHeaderProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string>(url || 'https://www.wenxing.wiki/');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const dateLabel = compiledDate || formatChineseDate(new Date());

  useEffect(() => {
    const targetUrl =
      url || (typeof window !== 'undefined' ? window.location.href : 'https://www.wenxing.wiki/');
    setResolvedUrl(targetUrl);

    let cancelled = false;
    QRCode.toDataURL(targetUrl, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#1A1510',
        light: '#FFFFFF',
      },
    })
      .then((dataUrl) => {
        if (!cancelled) {
          setQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrDataUrl('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [url]);

  const subtitleParts = [region, subtitle].filter(
    (part, idx, arr): part is string => Boolean(part && part.trim()) && arr.indexOf(part) === idx
  );

  return (
    <header className="print-only print-chronicle-header" aria-label="A4 典藏方志打印抬头">
      <div className="flex items-start justify-between gap-4">
        {/* 左侧：温字朱砂印 + 典藏标题与元数据 */}
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <img
            src="/images/wen-seal.png"
            alt="温氏朱砂印"
            className="h-14 w-14 shrink-0 rounded-lg border border-[#c49a52]/70 object-contain"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[9pt] tracking-wider text-[#8e281c]">
              <span className="font-serif font-semibold">{eyebrow}</span>
              <span className="text-[#c49a52]">·</span>
              <span className="text-[#5c4d40]">整理日期：{dateLabel}</span>
            </div>
            <h1 className="mt-1 font-serif text-[20pt] font-bold leading-snug tracking-wide text-[#1a1510]">
              {title}
            </h1>
            {subtitleParts.length > 0 && (
              <p className="mt-1 text-[10pt] leading-relaxed text-[#4a4035]">
                {subtitleParts.join(' · ')}
              </p>
            )}
          </div>
        </div>

        {/* 右侧：动态扫码回看数字原文二维码 */}
        <div className="flex shrink-0 flex-col items-center rounded border border-[#d6cbb8] bg-white px-2 py-1.5 text-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="扫码回看原文二维码"
              className="h-[68px] w-[68px] object-contain"
            />
          ) : (
            <div className="flex h-[68px] w-[68px] items-center justify-center border border-dashed border-[#d6cbb8] text-[8pt] text-[#5c4d40]">
              扫码回看
            </div>
          )}
          <span className="mt-1 text-[7.5pt] font-medium tracking-wide text-[#8e281c]">
            扫码回看原文
          </span>
        </div>
      </div>

      {/* 底部古典刊记落款 */}
      <div className="print-chronicle-colophon flex flex-wrap items-center justify-between gap-2">
        <span className="font-serif">
          中华温氏村落志 · 清远井头寮村秉習公后人收集整理 · www.wenxing.wiki
        </span>
        <span className="font-mono text-[8pt] text-[#6a5c4d]">
          {formatCompactUrl(resolvedUrl)}
        </span>
      </div>
    </header>
  );
}
