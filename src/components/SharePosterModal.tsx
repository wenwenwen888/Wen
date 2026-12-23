import { publicRootLink } from '../utils/rootShare.js';
import { coverage, evidenceStatus, isOriginalArtifact } from '../coverage.js';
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
  const { villages, lineageData, regionIndex, siteStats, getVillageDetail, ensureLineageLoaded, theme } = useApp();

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
    const match = location.pathname.match(/^\/villages\/([^/]+)(?:\/booklet)?$/);
    if (!match) return null;
    const id = decodeURIComponent(match[1]);
    return getVillageDetail(id) || villages.find((v) => v.id === id) || null;
  }, [location.pathname, getVillageDetail, villages]);

  const isOnWanyilangSpecial = location.pathname === '/special/wanyilang';
  const isOnTangSpecial = location.pathname === '/special/tang-sangong';
  const isOnHakkaSpecial = location.pathname === '/special/hakka-shicheng';
  const isOnBashuSpecial = location.pathname === '/special/bashu-huguang';
  const isOnHmtSpecial = location.pathname === '/special/hmt-overseas';
  const isOnGallery = location.pathname === '/gallery';
  const isOnHome = location.pathname === '/' || location.pathname === '';

  const targetUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (shareScope === 'home' || isOnHome) {
      return `${window.location.origin}/`;
    }
    if (/^\/roots\/?$/.test(location.pathname)) {
      const params = new URLSearchParams(location.search);
      const ids = (params.get('ids') || '').split(',').filter(id=>villages.some(v=>v.id===id));
      const view = params.get('tab')==='report' ? 'report' : params.get('view') || 'records';
      return publicRootLink(window.location.origin,ids,view)?.url || window.location.origin+'/roots';
    }
    return window.location.href;
  }, [shareScope, isOnHome, location.pathname, location.search, location.hash, villages]);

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
      void ensureLineageLoaded();
    }
  }, [open, ensureLineageLoaded]);

  // Render poster image whenever modal opens or options change
  useEffect(() => {
    if (!open || !targetUrl) return;
    let cancelled = false;
    setPosterUrl('');
    setGenerating(true);
    setError(null);

    const cover = activeVillage?.images?.[0];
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
            generationPoemNote: activeVillage.lineage?.generationPoemNote,
            dialectGroup: activeVillage.dialectGroup,
            settlementType: activeVillage.settlementType,
            migrationFrom: activeVillage.migrations?.from?.[0]?.place,
            timelineHighlight: activeVillage.timeline?.[0]
              ? `${activeVillage.timeline[0].period} · ${activeVillage.timeline[0].title}`
              : undefined,
            coverImageUrl: cover?.url,
            coverLabel: cover?.kind?.startsWith('ai_') ? 'AI 示意图 · 非实拍'
              : cover?.kind === 'location_map' ? '区位示意'
              : cover && isOriginalArtifact(cover) ? '实拍或原件' : '参考配图',
            evidenceLabel: {
              verified: '有温姓居住记载',
              partial: '其他材料有据 · 居住待核',
              clue: '仅有线索或未评分',
            }[evidenceStatus(coverage(activeVillage))],
            findingsCount:
              activeVillage._fc ?? activeVillage.findings?.length ?? activeVillage._sc ?? activeVillage.newsAndSources?.length ?? 0,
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
          : shareScope === 'current' && isOnTangSpecial
            ? {
                name: '盛唐一门三公 · 太原郡望与济源左山金石特展',
                province: '晋 · 豫 · 陕 · 苏',
                city: '太原祁县 · 焦作温县 · 济源 · 礼泉昭陵',
                district: '正史与碑志原石双重实证',
                town: '太原堂 · 三公堂',
                summary:
                  '以《旧唐书》《新唐书》《晋书》及欧阳询《虞恭公温彦博碑》、南京郭家山《温峤墓志》出土原石为据，系统呈现东晋温峤、初唐大雅/彦博/大有「一门三公」与晚唐济源左山温造—温庭筠一门五世望族风华。',
                introduction:
                  '内含唐虞恭公碑拓本、东晋温峤墓志、河南古温国故城实拍及四大晋唐正史世系树交互浏览。',
                hallName: '太原堂 · 三公堂',
                shrineName: '太原祁县旧里 · 昭陵虞恭公碑',
                founder: '温峤 · 温大雅 · 温彦博 · 温大有 · 温庭筠',
                branchName: '太原郡望 · 晋唐望族正史支脉',
                migrationFrom: '河南温县古温国 → 山西太原祁县 → 南京幕府山 / 长安昭陵 / 济源左山',
                timelineHighlight: '东晋咸和温峤墓志 · 贞观十一年欧阳询书碑 · 晚唐济源五世蝉联',
                coverImageUrl: '/images/real/sn-p3-xy-lq-yanyu-wenyanbo.jpg',
                findingsCount: 16,
                tags: ['一门三公', '欧阳询碑', '温峤墓志', '太原郡望'],
              }
            : shareScope === 'current' && isOnHakkaSpecial
              ? {
                  name: '赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗特展',
                  province: '赣 · 闽 · 粤 · 港澳台',
                  city: '石城 · 宁都 · 上杭 · 梅州 · 深圳 · 香港',
                  district: '唐宋南迁核心播迁带',
                  town: '温坊 · 长乐 · 古基坑 · 樟树滩',
                  summary:
                    '溯源唐末五代温同保公南迁江西石城温坊，串联宁都温誗与长乐四房、福建上杭九郎公二十世连续世系，并辐射梅州丙村、五华、兴宁、普宁新峰敦睦堂、揭西马辂及深港台湾客家温氏宗祠群落。',
                  introduction:
                    '内含五大客家实证世系树一键切换、《太原温氏族谱》原页书影及汀州古城、南雄珠玑巷、深圳沙尾与香港大埔温氏宗祠实拍。',
                  hallName: '太原堂 · 六龙堂',
                  shrineName: '石城温坊 · 宁都四房 · 香港樟树滩温氏宗祠',
                  founder: '温同保公 → 上杭九郎公 / 宁都温誗四房 / 五华温贵和公',
                  branchName: '赣闽粤客家温氏大宗支脉',
                  migrationFrom: '江西石城温坊 → 宁都长乐 / 福建上杭 → 梅州粤东 / 粤北 / 港台海外',
                  timelineHighlight: '唐末开基石城温坊 · 宋代播迁上杭宁都 · 明清盛行粤东与港台',
                  coverImageUrl: '/images/real/hk-tp-zst.jpg',
                  findingsCount: 28,
                  tags: ['客家祖地', '石城温坊', '宁都四房', '上杭九郎公'],
                }
              : shareScope === 'current' && isOnBashuSpecial
                ? {
                    name: '巴蜀湖广 · 湖广填四川与两湖温氏大迁徙特展',
                    province: '川 · 渝 · 湘 · 鄂',
                    city: '武汉新洲 · 资兴 · 成都华阳 · 犍为 · 合川 · 黔江',
                    district: '两湖大宗与入川望族',
                    town: '清河堂 · 余庆祠 · 华阳科举世家',
                    summary:
                      '全景考证鄂东清河堂（旧黄冈关山寨今武汉新洲凤凰）、湖南资兴衡山浏阳、明代成都华阳五世科举望族（礼部尚书温仁和）、南宋广安进士温次开、清初湖广填四川诸支与重庆黔江辛亥义士温朝钟事迹。',
                    introduction:
                      '内含清代《新都县志》《民国新修合川县志》书影、1914 渠县汉阙原照、合川钓鱼城及 5 棵巴蜀湖广实证世系树交互浏览。',
                    hallName: '太原堂 · 清河堂',
                    shrineName: '关山寨温家大湾 · 新都余庆祠 · 犍为十一卷谱',
                    founder: '温国献 · 温子成 · 温仁和 · 温次开 · 温朝钟',
                    branchName: '鄂湘赣粤播迁川渝巴蜀支脉',
                    migrationFrom: '江西余干 / 粤东五华梅县 / 湖广 → 鄂东湘楚 → 成都重庆巴蜀诸邑',
                    timelineHighlight: '明永乐清河堂入鄂 · 明成化弘治华阳三进士 · 清初湖广粤客填川',
                    coverImageUrl: '/images/real/p15s-sc-qianwei-wenmiao.jpg',
                    findingsCount: 27,
                    tags: ['巴蜀湖广', '湖广填四川', '清河堂', '华阳五世望族'],
                  }
                : shareScope === 'current' && isOnHmtSpecial
                  ? {
                      name: '跨海越洋 · 港澳台温氏古祠与海外华侨脉络特展',
                      province: '港 · 澳 · 台 · 南洋',
                      city: '香港新界 · 澳门 · 屏东六堆 · 高雄美浓 · 新竹峨眉 · 槟城雅加达',
                      district: '跨海播迁与南洋侨脉',
                      town: '樟树滩 · 榕树凹 · 万峦温半庄 · 鹿野新元昌',
                      summary:
                        '系统汇集香港大埔樟树滩、粉岭狮头岭、沙头角榕树凹与马料水新村古祠实拍，澳门同善堂温连与三盏灯记忆，台湾六堆万峦「温半庄」、新竹峨眉道开公「温五德」、台南温溶原碑、台东鹿野新元昌茶厂及梅县闽南下南洋侨脉。',
                      introduction:
                        '内含 17+ 幅港澳台高清实拍与清代原碑、5 棵港澳台及南洋连通世系树交互浏览。',
                      hallName: '太原堂',
                      shrineName: '香港樟树滩温氏宗祠 · 屏东六堆万峦 · 鹿野新元昌',
                      founder: '温道开 · 温五德 · 温赞宝 · 温汉杨 · 温嘉琦 · 温生才',
                      branchName: '粤闽温氏播迁港澳台与海外南洋支脉',
                      migrationFrom: '粤东梅州惠州 / 福建泉漳 → 香港新界 · 澳门 · 台湾全岛 · 南洋',
                      timelineHighlight: '1698 屏东万峦温半庄 · 1816 台南温溶立碑 · 1966 鹿野新元昌茶厂',
                      coverImageUrl: '/images/real/p15n-tw-futougang-wenrong-stele.jpg',
                      findingsCount: 23,
                      tags: ['港澳台古祠', '新竹温五德', '六堆温半庄', '下南洋侨脉'],
                    }
                  : shareScope === 'current' && isOnGallery
            ? {
                name: '全国温氏宗祠与原件实拍总画廊',
                province: '全国 34 省',
                city: '含港澳台实拍档案',
                district: '纯真实实拍与谱牒原件',
                town: '170+ 幅高清典藏',
                summary:
                  '汇集全国 34 省级行政区（含港澳台）170+ 幅真实温氏宗祠门楼、古村航拍全景、《太原温氏万一郎公族谱》原页书影、历代古籍县志与文保史迹实拍，绝不混入 AI 示意图。',
                introduction:
                  '支持按宗祠祖屋、谱牒原件、古村实拍、文保史迹与全国 34 省快速筛选，每幅展品均可高清放大并一键跳转对应村落详细档案。',
                hallName: '太原堂 · 三公堂',
                shrineName: '全国 34 省宗祠实拍与谱牒原件',
                founder: '全库真实非 AI 影像总览',
                migrationFrom: '覆盖粤、港、闽、台、川、渝、赣、桂、晋、豫、浙、沪等 34 省区',
                coverImageUrl: '/images/real/qingyuan/jingtouliao-citang.jpg',
                findingsCount: 173,
                tags: ['宗祠实拍', '族谱原页', '34省全覆盖', '高清灯箱'],
              }
            : null;

    renderSharePoster({
      url: targetUrl,
      style: posterStyle,
      villageCount: villages.length || siteStats?.villages || 2679,
      provinceCount,
      nodeCount: lineageData.graphNodes.length || siteStats?.graphNodes || 440,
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
    isOnTangSpecial,
    isOnHakkaSpecial,
    isOnBashuSpecial,
    isOnHmtSpecial,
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
        : shareScope === 'current' && isOnWanyilangSpecial
          ? '-万一郎公特展'
          : shareScope === 'current' && isOnTangSpecial
            ? '-盛唐一门三公特展'
            : shareScope === 'current' && isOnHakkaSpecial
              ? '-赣闽粤客家祖地特展'
              : shareScope === 'current' && isOnBashuSpecial
                ? '-巴蜀湖广迁徙特展'
                : shareScope === 'current' && isOnHmtSpecial
                  ? '-港澳台海外侨脉特展'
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
                    : shareScope === 'current' && isOnTangSpecial
                      ? '盛唐一门三公特展 · 专属分享海报'
                      : shareScope === 'current' && isOnHakkaSpecial
                        ? '赣闽粤客家祖地特展 · 专属分享海报'
                        : shareScope === 'current' && isOnBashuSpecial
                          ? '巴蜀湖广迁徙特展 · 专属分享海报'
                          : shareScope === 'current' && isOnHmtSpecial
                            ? '港澳台海外侨脉特展 · 专属分享海报'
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
                    : isOnWanyilangSpecial ||
                        isOnTangSpecial ||
                        isOnHakkaSpecial ||
                        isOnBashuSpecial ||
                        isOnHmtSpecial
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
