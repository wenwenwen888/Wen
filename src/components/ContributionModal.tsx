import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  ExternalLink,
  FilePlus2,
  Mail,
  MessageSquarePlus,
  PenLine,
  ShieldAlert,
  X,
} from 'lucide-react';
import { CONTACT_EMAIL } from './SourceAndFeedbackModal';

export type ContributionMode = 'correction' | 'new_village' | 'photo_genealogy';

export interface ContributionPrefill {
  mode?: ContributionMode;
  villageId?: string;
  villageName?: string;
  region?: string;
}

interface ContributionModalProps {
  open: boolean;
  prefill?: ContributionPrefill | null;
  onClose: () => void;
}

const GITHUB_NEW_ISSUE_BASE = 'https://github.com/wenwenwen888/Wen/issues/new';

const MODE_META: Record<
  ContributionMode,
  { label: string; short: string; desc: string; icon: React.ComponentType<{ className?: string }> }
> = {
  correction: {
    label: '补充 / 纠错已有村落',
    short: '村落纠错',
    desc: '纠正村名、迁徙路线、世次、字辈或补充宗祠与史志出处。',
    icon: PenLine,
  },
  new_village: {
    label: '申报未收录温姓村落',
    short: '申报新村',
    desc: '提交家乡尚未收录的温姓自然村、古村落或宗祠信息。',
    icon: FilePlus2,
  },
  photo_genealogy: {
    label: '提供实拍 / 族谱书影',
    short: '实拍谱影',
    desc: '提供祠堂实拍、门楼牌匾、古村风貌或纸质老族谱书影授权入库。',
    icon: Camera,
  },
};

export const ContributionModal: React.FC<ContributionModalProps> = ({
  open,
  prefill,
  onClose,
}) => {
  const [mode, setMode] = useState<ContributionMode>('new_village');
  const [region, setRegion] = useState('');
  const [villageName, setVillageName] = useState('');
  const [shrineAndHall, setShrineAndHall] = useState('');
  const [lineageInfo, setLineageInfo] = useState('');
  const [poem, setPoem] = useState('');
  const [details, setDetails] = useState('');
  const [sourceNote, setSourceNote] = useState('');
  const [contributor, setContributor] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(prefill?.mode || (prefill?.villageName ? 'correction' : 'new_village'));
    setRegion(prefill?.region || '');
    setVillageName(prefill?.villageName || '');
    setShrineAndHall('');
    setLineageInfo('');
    setPoem('');
    setDetails('');
    setSourceNote('');
    setCopied(false);
  }, [open, prefill]);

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

  const pageUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://www.wenxing.wiki/';
    return window.location.href;
  }, [open]);

  const subject = useMemo(() => {
    const tag = MODE_META[mode].short;
    const target = [region.trim(), villageName.trim()].filter(Boolean).join(' · ');
    return `【中华温氏村落志 · ${tag}】${target || '宗亲资料投稿'}`;
  }, [mode, region, villageName]);

  const formattedBody = useMemo(() => {
    const lines: string[] = [
      `投稿类型：${MODE_META[mode].label}`,
      `行政地名（省/市/县/镇/村）：${region.trim() || '（待补充）'}`,
      `村落 / 聚落名称：${villageName.trim() || '（待补充）'}`,
    ];
    if (prefill?.villageId) {
      lines.push(`关联档案编号：${prefill.villageId}`);
    }
    if (shrineAndHall.trim()) {
      lines.push(`宗祠名称与堂号：${shrineAndHall.trim()}`);
    }
    if (lineageInfo.trim()) {
      lines.push(`开基始祖 / 迁徙源流：${lineageInfo.trim()}`);
    }
    if (poem.trim()) {
      lines.push(`字辈派行：${poem.trim()}`);
    }
    lines.push('');
    lines.push(
      mode === 'photo_genealogy'
        ? `实拍 / 族谱书影说明（请在邮件附件中一并发送照片）：\n${details.trim() || '（请写明照片内容、拍摄地点与年份，以及是否允许署名展示）'}`
        : `具体补充或勘误内容：\n${details.trim() || '（请填写详细史料、现状或需要修正的段落）'}`
    );
    if (sourceNote.trim()) {
      lines.push('');
      lines.push(`资料出处 / 依据：${sourceNote.trim()}`);
    }
    if (contributor.trim()) {
      lines.push(`署名 / 联系称呼（选填）：${contributor.trim()}`);
    }
    lines.push('');
    lines.push(`来源页面：${pageUrl}`);
    return lines.join('\n');
  }, [
    mode,
    region,
    villageName,
    prefill?.villageId,
    shrineAndHall,
    lineageInfo,
    poem,
    details,
    sourceNote,
    contributor,
    pageUrl,
  ]);

  if (!open) return null;

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedBody)}`;
  const githubIssueHref = `${GITHUB_NEW_ISSUE_BASE}?title=${encodeURIComponent(subject)}&body=${encodeURIComponent(formattedBody)}`;

  const handleCopyAll = async () => {
    const fullText = `收件邮箱：${CONTACT_EMAIL}\n主题：${subject}\n\n${formattedBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = fullText;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2600);
  };

  const inputClass =
    'mt-1 w-full min-w-0 rounded-lg border border-borderc bg-canvas px-3 py-2 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none sm:text-sm';

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="宗亲在线投稿与资料纠错"
      onClick={onClose}
    >
      <div
        className="modal-panel relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-borderc bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-2 border-b border-borderc px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <MessageSquarePlus className="h-4 w-4 shrink-0" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-serif text-base font-bold text-ink sm:text-lg">
                宗亲投稿 · 村落补录与勘误
              </h2>
              <p className="truncate text-[11px] text-ink-muted">
                无需注册登录 · 填写后一键发邮件或复制发给站长核实入库
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭投稿窗口"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-canvas text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <X className="h-4 w-4 shrink-0" />
          </button>
        </div>

        {/* 内容滚动区 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* 模式切换 */}
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(MODE_META) as ContributionMode[]).map((k) => {
              const Icon = MODE_META[k].icon;
              const active = mode === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setMode(k)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition sm:flex-row sm:gap-1.5 sm:px-3 ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="text-[11px] font-semibold sm:text-xs">{MODE_META[k].short}</span>
                </button>
              );
            })}
          </div>

          <p className="rounded-xl border border-borderc bg-canvas/70 px-3.5 py-2.5 text-xs leading-relaxed text-ink-muted">
            {MODE_META[mode].desc}
          </p>

          {/* 表单字段 */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              <span>所在省 / 市 / 县 / 镇</span>
              <input
                type="text"
                className={inputClass}
                placeholder="例如：广东省清远市清城区龙塘镇"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
              />
            </label>
            <label className="block text-xs font-medium text-ink">
              <span>村落或聚落名称</span>
              <input
                type="text"
                className={inputClass}
                placeholder="例如：定安井头寮村 / 温屋"
                value={villageName}
                onChange={(e) => setVillageName(e.target.value)}
              />
            </label>
          </div>

          {mode !== 'photo_genealogy' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-ink">
                <span>宗祠名称与堂号（选填）</span>
                <input
                  type="text"
                  className={inputClass}
                  placeholder="例如：太原堂 · 秉習温公祠"
                  value={shrineAndHall}
                  onChange={(e) => setShrineAndHall(e.target.value)}
                />
              </label>
              <label className="block text-xs font-medium text-ink">
                <span>开基始祖 / 迁徙源流（选填）</span>
                <input
                  type="text"
                  className={inputClass}
                  placeholder="例如：明末由韶关新丰遥田定公围迁入"
                  value={lineageInfo}
                  onChange={(e) => setLineageInfo(e.target.value)}
                />
              </label>
            </div>
          )}

          {mode !== 'photo_genealogy' && (
            <label className="block text-xs font-medium text-ink">
              <span>字辈派行（选填）</span>
              <input
                type="text"
                className={inputClass}
                placeholder="例如：大所道秉观能以正立定乃汝则必福…"
                value={poem}
                onChange={(e) => setPoem(e.target.value)}
              />
            </label>
          )}

          <label className="block text-xs font-medium text-ink">
            <span>
              {mode === 'correction'
                ? '需要勘误或补充的具体内容'
                : mode === 'photo_genealogy'
                  ? '实拍照片 / 族谱书影说明（发送邮件时可附照片原图）'
                  : '村落概况、历史沿革或特色风物'}
            </span>
            <textarea
              rows={4}
              className={inputClass}
              placeholder={
                mode === 'correction'
                  ? '请说明哪一处信息与实际或老谱有出入，以及正确的记载内容…'
                  : mode === 'photo_genealogy'
                    ? '例如：附上本村温氏宗祠正面实拍 2 张、老族谱世系表照片 3 页，欢迎署名「某某村温氏宗亲」展示…'
                    : '请简述村落由来、现存古建祠堂、大致人口规模或重大民俗记忆…'
              }
              value={details}
              onChange={(e) => setDetails(e.target.value)}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink">
              <span>史料出处 / 核验依据（选填）</span>
              <input
                type="text"
                className={inputClass}
                placeholder="例如：某年重修《温氏族谱》第几页 / 县志 / 本村口述"
                value={sourceNote}
                onChange={(e) => setSourceNote(e.target.value)}
              />
            </label>
            <label className="block text-xs font-medium text-ink">
              <span>您的署名或称呼（选填）</span>
              <input
                type="text"
                className={inputClass}
                placeholder="例如：清远温氏宗亲（核实入库可按意愿致谢）"
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
              />
            </label>
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-50/70 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              为保护个人隐私，请勿填写在世宗亲的身份证号、家庭门牌或手机号等敏感信息；微信内置浏览器若无法直接唤起邮件 App，请点击下方「复制投稿模板」后发送至{' '}
              <b>{CONTACT_EMAIL}</b>。
            </span>
          </div>
        </div>

        {/* 底部提交操作区 */}
        <div className="border-t border-borderc bg-canvas/85 px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:flex-1 sm:text-sm"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 shrink-0" />
                  <span>已复制完整模板与邮箱</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 shrink-0" />
                  <span>复制投稿模板（推荐微信端）</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
              <a
                href={mailtoHref}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-accent/40 bg-surface px-3 py-2 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent-soft sm:px-3.5 sm:text-sm"
              >
                <Mail className="h-4 w-4 shrink-0" />
                <span>唤起邮箱发送</span>
              </a>

              <a
                href={githubIssueHref}
                target="_blank"
                rel="noopener noreferrer"
                title="在 GitHub 公开登记一条待审核资料工单"
                className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-borderc bg-surface px-3 py-2 text-xs font-medium text-ink-muted transition hover:border-accent hover:text-ink"
              >
                <span>GitHub 登记</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
