import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Compass,
  GitBranch,
  Landmark,
  MapPin,
  MessageSquarePlus,
  ScrollText,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { FamilyTreeGraph } from '../components/FamilyTreeGraph';
import { ImageLightbox, type LightboxItem } from '../components/ImageLightbox';
import { PrintButton, PrintChronicleSheetHeader } from '../components/PrintChronicleBar';
import { SpecialExhibitionNav } from '../components/SpecialExhibitionNav';
import { VerificationBadge } from '../components/StatusBadges';
import type { Family } from '../kinship.js';
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

interface HakkaArtifact {
  url: string;
  title: string;
  category: 'genealogy' | 'shrine';
  tag: string;
  caption: string;
  source: string;
  villageId?: string;
}

const HAKKA_GALLERY: HakkaArtifact[] = [
  {
    url: '/images/real/genealogy/jiulang-shixi-p56-57.jpg',
    title: '《太原温氏族谱 · 迁徙发展篇》石城温坊迁上杭九郎公世系原页',
    category: 'genealogy',
    tag: '族谱原页 · P56-57',
    caption:
      '详载十三世温均全（少九郎公）由江西石城县下五里温坊檀树下徙居福建上杭县中都古基坑开基，下传二十六世千八郎公与博罗、宁都、白玉窠、武平、海丰、永定河头诸大支。',
    source: '清远井头寮村秉習公后人提供原书影',
    villageId: 'gd-qy-qc-lt-jtl',
  },
  {
    url: '/images/real/fj-p4-ly-ct-shexiajiao.jpg',
    title: '福建长汀汀州古城墙实拍 · 千年客家首府温氏宗祠片区',
    category: 'shrine',
    tag: '客家首府 · 福建长汀',
    caption:
      '古汀州府辖宁化石壁、长汀、上杭、连城、永定等客家温氏南迁核心腹地，社下角巷存温氏宗祠遗址线索。',
    source: 'Wikimedia Commons（rheins, CC BY 3.0）',
    villageId: 'fj-p4-ly-ct-shexiajiao',
  },
  {
    url: '/images/real/gd-sg-nx-zj.jpg',
    title: '广东南雄珠玑古巷门楼实拍 · 广府与粤北温氏南迁记忆地标',
    category: 'shrine',
    tag: '入粤门户 · 韶关南雄',
    caption:
      '梅关古道南麓珠玑古巷，历代南迁岭南的温氏与岭南诸姓在此中转播迁珠三角、粤西与港澳海外。',
    source: 'Wikimedia Commons（Zhangzhugang, CC BY-SA 4.0）',
    villageId: 'gd-sg-nx-zj',
  },
  {
    url: '/images/real/gd-sz-ft-sw.jpg',
    title: '广东深圳福田沙尾村 · 温氏宗祠实拍（不可移动文物）',
    category: 'shrine',
    tag: '特区古祠 · 深圳福田',
    caption:
      '深圳福田沙尾温氏宗祠保存清代岭南砖木宗祠风貌，系福田区登记不可移动文物，与深港客广温氏血脉相连。',
    source: 'Wikimedia Commons（BMSBridge, CC BY-SA 4.0）',
    villageId: 'gd-sz-ft-sw',
  },
  {
    url: '/images/real/hk-tp-zst.jpg',
    title: '香港新界大埔樟树滩村 · 温氏宗祠实拍（香港三级历史建筑）',
    category: 'shrine',
    tag: '香江古祠 · 香港大埔',
    caption:
      '香港古物咨询委员会评定三级历史建筑（编号 1068），见证粤东与客家温氏明清播迁新界、开基香江的百年足迹。',
    source: 'Wikimedia Commons（Chong Fat, CC BY-SA 3.0）',
    villageId: 'hk-tp-zst',
  },
  {
    url: '/images/real/hk-p3-nt-stl.jpg',
    title: '香港北区粉岭狮头岭村 · 温氏宗祠实拍',
    category: 'shrine',
    tag: '客家祖祠 · 香港粉岭',
    caption:
      '门额题「温氏宗祠」，柱联「积功积德、善作善成」，展现新界客家温氏聚族而居、崇文重德的家风传统。',
    source: 'Wikimedia Commons（Underwaterbuffalo, CC BY-SA 4.0）',
    villageId: 'hk-p3-nt-stl',
  },
  {
    url: '/images/real/tw-p4-kh-mn-caiwen.jpg',
    title: '台湾高雄美浓弥浓东门楼 · 粤东梅县渡台客属温氏聚落',
    category: 'shrine',
    tag: '渡台客脉 · 台湾高雄',
    caption:
      '清乾隆年间粤东梅县松口、石坑与镇平（蕉岭）温氏渡海入台，在屏东六堆与高雄美浓落地生根，至今保留客家祠堂与字辈传承。',
    source: 'Wikimedia Commons（黃庭富, CC BY-SA 4.0）',
    villageId: 'tw-p4-kh-mn-caiwen',
  },
  {
    url: '/images/real/gd-sz-dp-sc.jpg',
    title: '广东深圳大鹏所城（全国重点文保）· 正街 42 号温氏民宅',
    category: 'shrine',
    tag: '海防古城 · 深圳大鹏',
    caption:
      '明清海防重镇大鹏所城内留存晚清温氏民宅遗存，与惠州、海陆丰及港澳温氏形成环大亚湾海防聚落带。',
    source: 'Wikimedia Commons（Dinkun Chen, CC BY-SA 4.0）',
    villageId: 'gd-sz-dp-sc',
  },
];

const HAKKA_CHAPTERS = [
  {
    step: '第一站',
    era: '唐末五代 · 约 880—921 年',
    title: '江西石城温坊开基 · 温同保公奠定赣闽粤客家总源',
    ancestors: '温同保公（847—921）→ 温勋、温元高等赣南石城温坊早期先祖',
    summary:
      '唐末黄巢战乱后，太原温氏南迁赣南石城下五里温坊（今江西赣州石城县琴江镇温坊村）开基立业，成为赣闽粤三省客家温氏公认的最早聚居大本营之一；部分支脉东越武夷山经福建宁化石壁、方田散居闽西汀州。',
    villageIds: ['jx-gz-sc-wf', 'jx-gz-sc-gt', 'fj-p3-sm-nh-shibi', 'fj-p3-sm-nh-fangtian'],
  },
  {
    step: '第二站',
    era: '宋元之际',
    title: '江西宁都温氏四房繁衍 · 169+ 村居播迁赣南湘川',
    ancestors: '宁都四房同辈支祖：温如璋、温如圭、温如璧、温如珊',
    summary:
      '江西宁都温氏为赣南大宗，谱载梅江、竹笮、田头、洛口、黄陂等 25 乡镇星罗棋布二百余处村居；本库已完成宁都全县 220+ 村居实测镇域定位与四房谱局考证，并实证明清宁都温氏西迁四川、云南昭通与湘赣边区的迁徙链。',
    villageIds: ['jx-ganzhou-nd-df', 'jx-ganzhou-nd-xk', 'jx-ganzhou-nd-hf'],
  },
  {
    step: '第三站',
    era: '南宋 · 约 1175 年前后',
    title: '福建上杭中都古基坑 · 九郎公温均全二十世总脉发祥',
    ancestors: '十三世 温均全（少九郎公）→ 温林五郎 → 二十六世 温千八郎公 → 万一至万五郎',
    summary:
      '温均全公自江西石城温坊迁福建上杭中都古基坑、永定溪南里一带开基，下传二十世枝繁叶茂：长支播迁广东博罗、江西宁都、上杭白玉窠、武平、海丰、永定河头，至明成化六年（1470）千八郎公子万一郎、万四郎西迁韶关翁源墨岭与新丰，演为粤北清远大支。',
    villageIds: ['fj-p3-ly-sh-wazijie', 'fj-p3-ly-yd-enquan', 'fj-p3-ly-yd-hetou', 'fj-p4-ly-sh-baiyuke'],
  },
  {
    step: '第四站',
    era: '元末明初至清代',
    title: '粤东梅州—五华—兴宁—揭西—普宁百万客家大宗与渡台香江',
    ancestors: '五华温贵和公 → 温大一郎（讳葱）；梅县兴宁温良善公 → 温子梁/温子俊；揭西马辂温良政公；普宁新峰温福安公',
    summary:
      '元末明初起，闽西上杭、永定与赣南温氏大举入迁粤东嘉应州与潮揭山丘：梅县丙村群丰「仁厚温公祠（大夫第）」、五华转水「荣槐楼」成为省级文保客家围龙屋典范；兴宁四大派、揭西灰寨马辂（永亨寨）、普宁高埔新峰（敦睦堂）与海陆丰大安新酉开枝散叶，清代更由梅县、陆丰渡海迁居香港新界、台湾屏东六堆、高雄美浓及南洋各国。',
    villageIds: ['gd-p4-mz-mx-sk-mtg', 'gd-p4-mz-xn-xt-xbcj', 'gd-p4-mz-wh-lc-sx', 'gd-jy-jx-ml', 'gd-jy-pn-gp', 'hk-tp-zst', 'tw-p4-kh-mn-caiwen'],
  },
];

const HAKKA_CLUSTERS: Array<{ title: string; subtitle: string; ids: string[] }> = [
  {
    title: '赣南闽西祖地 · 江西石城 / 宁都 & 福建宁化 / 上杭 / 永定',
    subtitle: '温同保石城温坊、宁都大富/璜坊、宁化石壁方田、上杭瓦子街与永定恩全/河头',
    ids: [
      'jx-gz-sc-wf',
      'jx-gz-sc-gt',
      'jx-ganzhou-nd-df',
      'jx-ganzhou-nd-hf',
      'fj-p3-sm-nh-shibi',
      'fj-p3-ly-sh-wazijie',
      'fj-p3-ly-yd-enquan',
      'fj-p3-ly-yd-hetou',
      'fj-p4-ly-sh-baiyuke',
    ],
  },
  {
    title: '粤东客家大宗 · 梅州 / 河源 / 揭阳',
    subtitle: '梅县松口马头岗、兴宁古城宗祠、五华石溪、紫金双螺、揭西马辂永亨寨与普宁新峰敦睦堂',
    ids: [
      'gd-p4-mz-mx-sk-mtg',
      'gd-p4-mz-xn-xt-xbcj',
      'gd-p4-mz-wh-lc-sx',
      'gd-p4-hy-zj-jh-sl',
      'gd-p4-hy-dy-yh-bm',
      'gd-jy-jx-ml',
      'gd-jy-jx-wyzt',
      'gd-jy-pn-gp',
      'gd-p4-jy-pn-cp-cp',
    ],
  },
  {
    title: '深港澳台播迁 · 深圳 / 香港 / 台湾',
    subtitle: '粤东与闽西客家温氏播迁香江新界、特区古祠与台湾屏东美浓六堆聚落',
    ids: [
      'gd-sz-ft-sw',
      'gd-sz-dp-sc',
      'hk-tp-zst',
      'hk-p3-nt-stl',
      'tw-p4-kh-mn-caiwen',
    ],
  },
];

type HakkaTreeKey = 'jiulang' | 'ningdu' | 'wuhua' | 'xingning' | 'puning';

const HAKKA_TREE_TABS: Array<{ key: HakkaTreeKey; focusId: string; label: string }> = [
  { key: 'jiulang', focusId: 'wen-junquan', label: '上杭九郎公二十世（42人）' },
  { key: 'ningdu', focusId: 'wen-shuo-nd', label: '宁都温誗与四房（5人）' },
  { key: 'wuhua', focusId: 'wen-guihe', label: '五华古长乐五世链（7人）' },
  { key: 'xingning', focusId: 'wen-liangshan', label: '梅县石坑—兴宁派（3人）' },
  { key: 'puning', focusId: 'wen-fuan-pn', label: '普宁新峰敦睦堂（5人）' },
];

export const HakkaShichengSpecialPage: React.FC = () => {
  const { villages, openContribution } = useApp();
  const [treeFocusId, setTreeFocusId] = useState<string>('wen-junquan');
  const [galleryTab, setGalleryTab] = useState<'all' | 'genealogy' | 'shrine'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const activeSection = useScrollSpy([
    'hakka-migration',
    'hakka-tree',
    'hakka-gallery',
    'hakka-villages',
  ]);

  useDocumentMeta({
    title: '赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗数字特展',
    description:
      '系统梳理唐末五代江西石城温坊温同保公、宁都四房、南宋福建上杭九郎公二十世总脉，及粤东梅州兴宁、五华、揭西马辂、普宁新峰与深港澳台客家温氏世系树与实拍画廊。',
    canonicalPath: '/special/hakka-shicheng',
  });

  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);
  const villageNameById = useMemo(
    () => new Map(villages.map((v) => [v.id, v.name])),
    [villages]
  );

  const focusedPerson = useMemo(
    () => familyData.people.find((p) => p.id === treeFocusId) || familyData.people[0],
    [treeFocusId]
  );
  const focusedVillage = focusedPerson ? villageById.get(focusedPerson.villageId) : undefined;

  const filteredGallery = useMemo(
    () =>
      galleryTab === 'all'
        ? HAKKA_GALLERY
        : HAKKA_GALLERY.filter((item) => item.category === galleryTab),
    [galleryTab]
  );

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      filteredGallery.map((item) => ({
        url: item.url,
        title: item.title,
        caption: item.caption,
        badgeText: item.tag,
        badgeTone: item.category === 'genealogy' ? 'emerald' : 'accent',
        source: item.source,
        villages: item.villageId
          ? [{ id: item.villageId, label: villageNameById.get(item.villageId) || '对应村档' }]
          : undefined,
      })),
    [filteredGallery, villageNameById]
  );

  const linkedVillageCount = useMemo(() => {
    const ids = HAKKA_CLUSTERS.flatMap((c) => c.ids);
    return ids.filter((id) => villageById.has(id)).length || ids.length;
  }, [villageById]);

  const activeTreeTab = useMemo<HakkaTreeKey>(() => {
    if (['wen-shuo-nd', 'wen-ruzhang', 'wen-rugui', 'wen-ruyu', 'wen-rujin'].includes(treeFocusId)) {
      return 'ningdu';
    }
    if (['wen-liangshan', 'wen-ziliang-xn', 'wen-zijun-xn'].includes(treeFocusId)) {
      return 'xingning';
    }
    if (
      [
        'wen-guihe',
        'wen-dayilang-wh',
        'wen-yuanchao-wh',
        'wen-yuanxing-wh',
        'wen-yuanshou-wh',
        'wen-qishiqilang-wh',
        'wen-zhicong-ym',
      ].includes(treeFocusId)
    ) {
      return 'wuhua';
    }
    if (
      [
        'wen-fuan-pn',
        'wen-jingheng-pn',
        'wen-jingcong-pn',
        'wen-jingqing-pn',
        'wen-jingliang-pn',
      ].includes(treeFocusId)
    ) {
      return 'puning';
    }
    return 'jiulang';
  }, [treeFocusId]);

  return (
    <div className="pb-14">
      {/* 特展英雄区（Han 云纹/青瓷展厅 + 檀木装裱双拼展品） */}
      <section className="wen-hero-atmosphere border-b border-borderc">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <PrintChronicleSheetHeader
            title="赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗特展"
            region="江西石城 / 宁都 · 福建上杭 / 永定 · 广东梅州 / 揭阳 / 深圳 · 香港 / 台湾"
            subtitle="唐末宋元南迁大动脉 · 五大客家实证世系树与跨省宗祠名录"
            eyebrow="中华温氏村落志 · 标杆特展典藏印本"
          />
          <SpecialExhibitionNav
            current="hakka-shicheng"
            badgeText="标杆数字特展 · 赣闽粤客家千年宗脉"
          />

          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-2xs font-medium text-accent shadow-sm">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>唐末入赣 · 宋迁闽西 · 明清开枝粤东与港澳台</span>
              </div>

              <h1 className="mt-3.5 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl">
                赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗特展
                <span
                  className="han-stamp han-stamp-square han-stamp-sm ml-2.5 hidden align-middle sm:inline-grid"
                  aria-hidden="true"
                >
                  客家
                </span>
              </h1>
              <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-10 bg-accent" />
                <span className="h-[1px] w-20 bg-borderc" />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                全景呈现中国南方温氏最庞大的客家迁徙大动脉：从唐末五代<strong>江西石城温坊</strong>温同保公、<strong>宁都四房</strong>二百余村居，经<strong>福建宁化石壁、上杭古基坑九郎公</strong>二十世总脉，繁衍为<strong>梅州兴宁、五华、揭西马辂、普宁新峰</strong>及<strong>深港澳台</strong>百万客家温氏聚落。
              </p>

              <div className="wen-stele-bar mt-5 grid grid-cols-2 divide-x divide-y divide-borderc/80 overflow-hidden rounded-lg sm:grid-cols-4 sm:divide-y-0">
                {[
                  { numeral: '壹', num: '1,100', unit: '年', label: '石城开基传承' },
                  { numeral: '贰', num: '20', unit: '世', label: '上杭九郎连续树' },
                  { numeral: '叁', num: String(linkedVillageCount), unit: '座', label: '核心标杆村档' },
                  { numeral: '肆', num: String(HAKKA_GALLERY.length), unit: '幅', label: '实拍古祠与谱影' },
                ].map((stat) => (
                  <div key={stat.label} className="p-3">
                    <div className="flex items-center justify-between gap-1 text-2xs text-ink-muted">
                      <span className="truncate">{stat.label}</span>
                      <span className="shrink-0 font-serif text-accent/80">{stat.numeral}</span>
                    </div>
                    <div className="mt-1.5 font-serif text-xl font-bold leading-none text-accent sm:text-2xl">
                      {stat.num}
                      <span className="ml-0.5 text-xs font-normal text-ink-muted">
                        {stat.unit}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href="#hakka-tree"
                  className="wen-seal-cta inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition sm:text-sm"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span>浏览客家五大支世系树</span>
                </a>
                <Link
                  to="/lineage#ningdu"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
                >
                  <ScrollText className="h-4 w-4 shrink-0 text-accent" />
                  <span>查看宁都四房与字辈反查</span>
                </Link>
                <PrintButton label="打印 / 导出 PDF" />
              </div>
            </div>

            {/* 双拼客家宗祠与古迹封面（Han 檀木鎏金装裱画框） */}
            <div className="min-w-0 lg:col-span-6">
              <div className="wen-museum-frame grid grid-cols-2 gap-2.5 overflow-hidden rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(1);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/fj-p4-ly-ct-shexiajiao.jpg"
                    alt="福建长汀汀州古城墙"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">客家首府 · 福建汀州</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">长汀古城与闽西祖地</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(4);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/hk-tp-zst.jpg"
                    alt="香港大埔樟树滩村温氏宗祠"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">香江三级历史建筑</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">大埔樟树滩温氏宗祠</div>
                  </div>
                </button>
              </div>
              <p className="mt-2 px-1 text-center text-2xs text-ink-muted">
                点击图片高清放大查阅 · 右上角「分享」可一键生成客家祖地特展二维码海报
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 吸顶导览条 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
            {[
              { id: 'hakka-migration', href: '#hakka-migration', label: '01 客家南迁四站' },
              { id: 'hakka-tree', href: '#hakka-tree', label: '02 客家五大支世系树' },
              { id: 'hakka-gallery', href: '#hakka-gallery', label: '03 古祠与谱影画廊' },
              { id: 'hakka-villages', href: '#hakka-villages', label: `04 ${linkedVillageCount}村核心名录` },
            ].map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'location' : undefined}
                  className={`shrink-0 rounded-full border px-3 py-1 font-medium transition ${
                    active
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-borderc bg-canvas text-ink hover:border-accent hover:text-accent'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() =>
              openContribution({
                mode: 'photo_genealogy',
                region: '江西石城/宁都 · 福建上杭 · 广东梅州/揭阳/河源',
              })
            }
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white md:inline-flex"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
            <span>补充客家宗祠 / 族谱</span>
          </button>
        </div>
      </div>

      {/* 第一展厅：赣闽粤客家四站 */}
      <section
        id="hakka-migration"
        className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">第一展厅 · 客家迁徙大动脉</p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              石城温坊 → 宁都四房 → 上杭九郎公 → 粤东与港澳台四站源流
            </h2>
          </div>
          <span className="text-xs text-ink-muted">
            严守各房原谱与方志记载，跨代断层绝不强行拼接
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {HAKKA_CHAPTERS.map((chap, idx) => (
            <article
              key={chap.step}
              className="exhibit-card relative overflow-hidden rounded-2xl p-4 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
                <div className="flex shrink-0 items-center gap-2 sm:w-44 sm:flex-col sm:items-start sm:gap-1">
                  <span className="inline-flex items-center justify-center rounded-lg bg-accent px-2.5 py-1 font-serif text-xs font-bold text-white">
                    {chap.step} · 0{idx + 1}
                  </span>
                  <span className="text-xs font-medium text-accent-secondary">{chap.era}</span>
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-serif text-base font-bold text-ink sm:text-lg">
                    {chap.title}
                  </h3>
                  <p className="mt-1 text-xs font-medium text-accent">{chap.ancestors}</p>
                  <p className="mt-2 break-words text-sm leading-relaxed text-ink-muted">
                    {chap.summary}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {chap.villageIds
                      .map((id) => villageById.get(id))
                      .filter((v): v is NonNullable<typeof v> => Boolean(v))
                      .map((v) => (
                        <Link
                          key={v.id}
                          to={`/villages/${v.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-borderc bg-canvas px-2.5 py-1 text-2xs font-medium text-ink transition hover:border-accent hover:text-accent"
                        >
                          <MapPin className="h-3 w-3 shrink-0 text-accent" />
                          <span>{v.name}</span>
                        </Link>
                      ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 第二展厅：客家四大支交互世系树 */}
      <section
        id="hakka-tree"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                第二展厅 · 客家大宗交互世系树
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                上杭九郎公二十世总脉、宁都四房与粤东五华/兴宁/普宁世系树
              </h2>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-canvas p-1 text-xs">
              {HAKKA_TREE_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTreeFocusId(t.focusId)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    activeTreeTab === t.key
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4">
            <FamilyTreeGraph
              family={familyData}
              focusId={treeFocusId}
              onSelect={(id) => setTreeFocusId(id)}
              villageNameById={villageNameById}
            />
          </div>

          {focusedPerson && (
            <div className="mt-4 rounded-xl border border-borderc bg-canvas/85 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-serif text-lg font-bold text-ink">
                    {focusedPerson.name}
                  </span>
                  {focusedPerson.role && (
                    <span className="text-xs font-medium text-accent">{focusedPerson.role}</span>
                  )}
                </div>
                {focusedVillage && (
                  <Link
                    to={`/villages/${focusedVillage.id}`}
                    className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent hover:underline"
                  >
                    <span>对应村档：{focusedVillage.name}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </Link>
                )}
              </div>
              <p className="mt-1.5 break-words text-sm leading-relaxed text-ink">
                {focusedPerson.note}
              </p>
              <div className="mt-2 text-2xs text-ink-muted">
                出处：{focusedPerson.source} · {focusedPerson.status}
              </div>
            </div>
          )}

          {/* 客家高频跨省字辈速查 */}
          <div className="mt-5 rounded-xl border border-borderc bg-canvas/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <ScrollText className="h-4 w-4 shrink-0 text-accent" />
                <span className="font-serif">赣闽粤客家温氏高频代表派行（点击一键全国同宗比对）</span>
              </div>
              <Link
                to="/lineage#lineage-poem"
                className="text-xs font-semibold text-accent hover:underline"
              >
                进入全部 400+ 村字辈库 →
              </Link>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: '粤北/清远万一郎派', poem: '大所道秉观能以正立定' },
                { label: '揭西灰寨马辂派', poem: '立行诚为本敦仁德乃昌' },
                { label: '普宁高埔新峰派', poem: '福德永昌隆忠厚传家远' },
                { label: '客属通传高配字辈', poem: '德若斯云世泽绵长' },
              ].map((p) => (
                <Link
                  key={p.label}
                  to={`/lineage?poem=${encodeURIComponent(p.poem.slice(0, 6))}#lineage-poem`}
                  className="rounded-lg border border-borderc bg-surface p-3 transition hover:border-accent"
                >
                  <div className="text-2xs font-semibold text-accent">{p.label}</div>
                  <div className="mt-1 font-serif text-sm font-bold tracking-widest text-ink">
                    {p.poem}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 第三展厅：古祠与谱影实拍画廊 */}
      <section
        id="hakka-gallery"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第三展厅 · 实拍古祠与谱影
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              闽粤港澳台客家温氏古祠、古城与原谱实拍（{HAKKA_GALLERY.length} 幅）
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-borderc bg-surface p-1 text-xs">
            {[
              { id: 'all', label: `全部展品（${HAKKA_GALLERY.length}）` },
              { id: 'shrine', label: '古祠与古城实拍（7）' },
              { id: 'genealogy', label: '九郎公原谱书影（1）' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGalleryTab(t.id as 'all' | 'genealogy' | 'shrine');
                  setLightboxIdx(null);
                }}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  galleryTab === t.id
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredGallery.map((item, idx) => (
            <figure
              key={item.url}
              className="exhibit-card group flex flex-col overflow-hidden rounded-2xl"
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="relative overflow-hidden bg-surface-muted text-left"
              >
                <img
                  src={item.url}
                  alt={item.title}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-black/65 px-2 py-0.5 text-2xs font-semibold text-white backdrop-blur-sm">
                  {item.tag}
                </span>
              </button>
              <figcaption className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <h3 className="font-serif text-sm font-bold text-ink">{item.title}</h3>
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-ink-muted">
                    {item.caption}
                  </p>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/70 pt-2 text-2xs">
                  <span className="truncate text-ink-muted">{item.source}</span>
                  {item.villageId && (
                    <Link
                      to={`/villages/${item.villageId}`}
                      className="shrink-0 font-semibold text-accent hover:underline"
                    >
                      对应村档 →
                    </Link>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 第四展厅：核心村落名录 */}
      <section
        id="hakka-villages"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第四展厅 · 赣闽粤客家标杆村档
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              石城、宁都、上杭、粤东与深港澳台 {linkedVillageCount} 座核心村档
            </h2>
          </div>
          <Link
            to="/villages?province=%E6%B1%9F%E8%A5%BF%E7%9C%81"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>查看江西/福建/广东全部客家村落 →</span>
          </Link>
        </div>

        <div className="mt-5 space-y-6">
          {HAKKA_CLUSTERS.map((cluster) => {
            const items = cluster.ids
              .map((id) => villageById.get(id))
              .filter((v): v is NonNullable<typeof v> => Boolean(v));
            return (
              <div key={cluster.title} className="exhibit-card rounded-2xl p-4 sm:p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-borderc pb-3">
                  <div>
                    <h3 className="font-serif text-base font-bold text-ink sm:text-lg">
                      {cluster.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-ink-muted">{cluster.subtitle}</p>
                  </div>
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                    {items.length} 座村落
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((v) => (
                    <Link
                      key={v.id}
                      to={`/villages/${v.id}`}
                      className="group flex min-w-0 flex-col justify-between rounded-xl border border-borderc bg-canvas/70 p-3.5 transition hover:border-accent hover:bg-surface hover:shadow-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate font-serif text-sm font-bold text-ink group-hover:text-accent sm:text-base">
                              {v.name}
                            </div>
                            <div className="mt-0.5 truncate text-2xs text-ink-muted">
                              {v.regionPath.slice(0, 3).join(' · ')}
                            </div>
                          </div>
                          <VerificationBadge status={v.verificationStatus} />
                        </div>
                        <p className="mt-2 line-clamp-2 break-words text-xs leading-relaxed text-ink-muted">
                          {v.summary}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-borderc/60 pt-2 text-2xs">
                        <span className="truncate text-ink-muted">
                          {v.ancestralHall?.shrineName || v.lineage?.founder || '查看完整考证'}
                        </span>
                        <span className="shrink-0 font-semibold text-accent">进入档案 →</span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* 联动万一郎公特展 */}
        <div className="mt-8 rounded-2xl border border-accent/25 bg-accent-soft/45 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>继续探索上杭九郎公西迁粤北分支</span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                姊妹特展：《万一郎公 · 粤北至清远支脉数字特展》
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                细读明成化六年（1470）上杭十五世万一郎公迁广东翁源墨岭、新丰遥田定公围与清远定安秉習公三大房的 4 页原书影与 9 张航拍实拍。
              </p>
            </div>
            <Link
              to="/special/wanyilang"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
            >
              <Camera className="h-4 w-4 shrink-0" />
              <span>进入万一郎公特展 →</span>
            </Link>
          </div>
        </div>
      </section>

      <ImageLightbox
        items={lightboxItems}
        index={lightboxIdx}
        onChangeIndex={setLightboxIdx}
        onClose={() => setLightboxIdx(null)}
      />
    </div>
  );
};
