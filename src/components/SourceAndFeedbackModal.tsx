import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Copy, Mail, MessageSquarePlus, ShieldCheck, X } from 'lucide-react';

export const CONTACT_EMAIL = 'wenwenwen888@live.com';

interface SourceAndFeedbackModalProps {
  open: boolean;
  onClose: () => void;
  onOpenContribution?: () => void;
}

export const SourceAndFeedbackModal: React.FC<SourceAndFeedbackModalProps> = ({
  open,
  onClose,
  onOpenContribution,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleCopyEmail = async () => {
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
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="数据来源与纠错说明"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-borderc px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <ShieldCheck className="h-4 w-4 shrink-0" />
            </span>
            <div>
              <h2 className="font-serif text-base font-bold text-ink sm:text-lg">
                数据来源与纠错说明
              </h2>
              <p className="text-[11px] text-ink-muted">
                公开史料溯源 · 分级可信核验 · 欢迎温氏宗亲共同完善
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭说明弹窗"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 text-xs leading-relaxed text-ink sm:px-6 sm:py-5 sm:text-sm">
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-ink sm:text-base">
              <BookOpen className="h-4 w-4 shrink-0 text-accent" />
              <span>一、公开信息来源构成</span>
            </h3>
            <p className="text-ink-muted">
              本网站资料由清远井头寮村秉習公后人收集整理，为公益性质的中华温氏数字文化展厅。全站村落、宗祠、迁徙与人物资料均整理自互联网公开合法文献、地方志书及热心宗亲实录投稿，不收录任何未公开个人隐私，亦不杜撰祖先、世次或字辈：
            </p>
            <ul className="space-y-2 rounded-xl border border-borderc bg-canvas/70 p-3.5 text-xs sm:p-4">
              <li>
                <strong className="text-ink">1. 官方地名与政务档案：</strong>
                民政部「中国·国家地名信息库」、各级人民政府网站、农业农村/文旅及文物保护单位名录、香港古物咨询委员会、台湾客委会与文化部国家文化记忆库等。
              </li>
              <li>
                <strong className="text-ink">2. 古籍方志与学术文献：</strong>
                历代县志与府志、识典古籍、维基文库、中国哲学书电子化计划（ctext）、国家图书馆及台湾古籍影像库、高校研究论文等。
              </li>
              <li>
                <strong className="text-ink">3. 公开族谱目录与媒体报道：</strong>
                公开家谱目录与温氏源流文献、地方官方媒体乡村纪实报道与宗亲文化公开文章。
              </li>
              <li>
                <strong className="text-ink">4. 开源地理与公版影像：</strong>
                GeoNames / OpenStreetMap / 阿里云 DataV 公开行政区划地理数据，以及 Wikimedia Commons 等遵循 CC / 公有领域协议的宗祠实拍与文物原件（暂无公版实拍的村落均明确标注为「行政区位示意」或「AI 风貌示意」，绝不冒充历史现场实拍）。
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-serif text-sm font-bold text-ink sm:text-base">
              二、史料可信度分级与核验原则
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-borderc bg-canvas/70 p-3">
                <div className="text-xs font-bold text-accent">A 级 · 权威政务志书</div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  国家地名库、政府官网、文保名录、正史及公开古籍地方志原文。
                </p>
              </div>
              <div className="rounded-xl border border-borderc bg-canvas/70 p-3">
                <div className="text-xs font-bold text-accent-secondary">B 级 · 族谱媒体文献</div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  公开族谱录文、地方新闻报道、宗亲会公开考证与学术论文。
                </p>
              </div>
              <div className="rounded-xl border border-borderc bg-canvas/70 p-3">
                <div className="text-xs font-bold text-amber-700">C 级 · 民间待考线索</div>
                <p className="mt-1 text-[11px] text-ink-muted">
                  口述回忆、目录索引或二手转引，仅作线索留存，待对接原谱复核。
                </p>
              </div>
            </div>
            <p className="text-xs text-ink-muted">
              每个村落详情页下方均附有原始出处链接与逐项考证状态，访客可直接点击原文复核。
            </p>
          </section>

          <section className="rounded-xl border border-accent/25 bg-accent-soft/50 p-4">
            <h3 className="flex items-center gap-1.5 font-serif text-sm font-bold text-ink sm:text-base">
              <Mail className="h-4 w-4 shrink-0 text-accent" />
              <span>三、村落补录、勘误与实拍投稿</span>
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              由于各地大量纸质老族谱与自然村变迁尚未上网，公开网络资料难免存在遗漏或与现状出入。若您发现家乡温姓村落未收录、信息有误，或愿分享真实照片与原谱资料，欢迎随时发邮件联系：
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onOpenContribution && (
                <button
                  type="button"
                  onClick={onOpenContribution}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
                  <span>打开在线投稿 / 纠错表单</span>
                </button>
              )}
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('中华温氏村落志 · 资料补录/勘误')}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-surface px-3.5 py-2 text-xs font-semibold text-accent transition hover:border-accent"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{CONTACT_EMAIL}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink transition hover:border-accent"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="text-emerald-700">已复制邮箱</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>复制邮箱地址</span>
                  </>
                )}
              </button>
            </div>
            <p className="mt-2.5 text-[11px] text-ink-muted">
              来信可附：村落准确行政地名（省/市/县/镇/村）、宗祠与堂号、开基祖与迁徙来源、字辈派行或族谱书影、本村实景/宗祠照片（注明拍摄者及授权署名方式）；核实后将第一时间更新入库。
            </p>
          </section>
        </div>
      </div>
    </div>
  );
};
