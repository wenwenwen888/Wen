import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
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

interface TangArtifact {
  url: string;
  title: string;
  category: 'stele' | 'site';
  tag: string;
  caption: string;
  source: string;
  villageId?: string;
}

const TANG_GALLERY: TangArtifact[] = [
  {
    url: '/images/real/sn-p3-xy-lq-yanyu-wenyanbo.jpg',
    title: '唐欧阳询书《虞恭公温彦博碑》传世拓本原件',
    category: 'stele',
    tag: '金石拓本 · 贞观十一年',
    caption:
      '立于陕西礼泉唐昭陵温彦博陪葬墓前，由初唐大书法家欧阳询八十一岁高龄书丹、岑文本撰文，详记太原温氏望族世系与温彦博辅佐太宗之勋业（天津博物馆藏公有领域拓本）。',
    source: 'Wikimedia Commons（公有领域）',
    villageId: 'sn-p3-xy-lq-yanyu-wenyanbo',
  },
  {
    url: '/images/real/js-p3-nj-gl-wenqiaomudi.jpg',
    title: '南京幕府山郭家山 M9 墓出土 · 东晋始安忠武公温峤墓志',
    category: 'stele',
    tag: '出土原石 · 东晋咸和四年',
    caption:
      '2001 年南京郭家山温峤家族墓地考古实证出土，与《晋书·温峤传》互证太原祁县温氏衣冠南渡四世世系（温峤→温放之→温式之、温嵩之）。',
    source: 'Wikimedia Commons（公有领域）',
    villageId: 'js-p3-nj-gl-wenqiaomudi',
  },
  {
    url: '/images/real/ha-jz-wx-shangyuan.jpg',
    title: '河南焦作温县招贤乡上苑村 · 古温国故城遗址实拍',
    category: 'site',
    tag: '得姓祖源 · 河南温县',
    caption:
      '西周司寇苏忿生封温国、春秋晋卿郤至食采温邑所在地（第五批河南省文物保护单位），为中华温姓三千年地理发源地。',
    source: 'Wikimedia Commons（Windmemories, CC BY-SA 4.0）',
    villageId: 'ha-jz-wx-shangyuan',
  },
  {
    url: '/images/real/sx-p4-jz-tg-mingxing.jpg',
    title: '山西晋中太谷古城鼓楼 · 太原郡望温氏旧里地标',
    category: 'site',
    tag: '太原郡望 · 山西晋中',
    caption:
      '太原郡祁县与太谷一带为两汉至隋唐温氏核心望族聚居地，奠定海内外温氏共尊「太原堂」之历史渊源。',
    source: 'Wikimedia Commons（Zhangzhugang, CC BY-SA 3.0）',
    villageId: 'sx-p4-jz-tg-mingxing',
  },
  {
    url: '/images/real/ha-xc-yz-wentang.jpg',
    title: '河南禹州神垕古镇温堂村 · 豫中古民居街区实拍',
    category: 'site',
    tag: '中原遗存 · 河南禹州',
    caption:
      '第五批河南省文物保护单位「神垕古民居」包含温堂村温家大院，展现中原河洛一带温氏明清商贸与聚落遗韵。',
    source: 'Wikimedia Commons（Windmemories, CC BY-SA 4.0）',
    villageId: 'ha-xc-yz-wentang',
  },
  {
    url: '/images/real/he-p3-hd-sx-shangwencun.jpg',
    title: '河北涉县索堡镇上温村 · 全国重点文保玉泉寺大殿',
    category: 'site',
    tag: '国保名村 · 太行古邑',
    caption:
      '太行山晋冀交界处著名温姓古村，村内金元木构玉泉寺大殿为第七批全国重点文物保护单位，亦为 1943 年晋冀鲁豫边区温村会议旧址。',
    source: 'Wikimedia Commons（Windmemories, CC BY-SA 4.0）',
    villageId: 'he-p3-hd-sx-shangwencun',
  },
  {
    url: '/images/real/sd-dz-byc.jpg',
    title: '山东德州北营社区 · 国保苏禄国东王墓（明代守陵温氏）',
    category: 'site',
    tag: '民族融合 · 山东德州',
    caption:
      '明永乐十五年（1417）苏禄国东王访华病逝德州，其子温哈喇留居北营村世守王陵，演化为中华温氏多元民族融合的佳话。',
    source: 'Wikimedia Commons（Suginami, CC BY-SA 4.0）',
    villageId: 'sd-dz-byc',
  },
];

const TANG_CHAPTERS = [
  {
    step: '第一幕',
    era: '先秦 · 西周至春秋',
    title: '河内古温邑得姓 · 晋卿食采立宗',
    ancestors: '苏忿生封温国 · 晋卿郤至食采温邑（今河南焦作温县上苑村）',
    summary:
      '西周初年苏忿生封于温国，春秋时期晋大夫郤至食采于温邑，子孙以邑为氏，开启温姓三千年源流。今河南温县招贤乡上苑村、安乐寨与武陟西温村一带仍存古温城城垣遗迹。',
    villageIds: ['ha-jz-wx-shangyuan', 'ha-p4-jz-wx-anlezhai', 'ha-p4-jz-wz-xiwencun'],
  },
  {
    step: '第二幕',
    era: '两汉至东晋 · 约公元前 2 世纪—329 年',
    title: '太原祁县望族崛起与温峤衣冠南渡',
    ancestors: '东汉护羌校尉温序 → 东晋始安忠武公温峤（字太真）→ 温放之、温式之、温嵩之',
    summary:
      '秦汉以降，温氏由河内北迁太原祁县（今山西晋中祁县会善村、温曲村一带）发展为天下第一郡望「太原堂」。西晋末永嘉之乱，太原温峤随晋室南渡建康、平定苏峻之乱，2001 年南京幕府山郭家山温峤家族墓地考古出土墓志原石，实证四世清晰世系。',
    villageIds: ['sx-jz-qx-huishan', 'sx-p4-jz-qx-wenqu', 'js-p3-nj-gl-wenqiaomudi', 'qh-p3-hd-pa-ay'],
  },
  {
    step: '第三幕',
    era: '隋末盛唐 · 618—637 年',
    title: '太原温氏「一门三公」辅唐定鼎',
    ancestors: '隋泗州司马温君攸 → 长子温大雅（黎国公）、次子温彦博（虞恭公）、三子温大有（清河郡公）',
    summary:
      '隋末唐初，太原祁县温君攸三子同佐唐高祖李渊晋阳起兵，并居台阁重臣：长兄温大雅撰《大唐创业起居注》、封黎国公；次兄温彦博任尚书右仆射（宰相）、谥恭、陪葬唐太宗昭陵，欧阳询书《温彦博碑》传世千古；三弟温大有掌中书侍郎、封清河郡公。海内外温氏「三公堂」由此垂范千秋。',
    villageIds: ['sn-p3-xy-lq-yanyu-wenyanbo', 'sx-jz-qx-huishan', 'sn-p3-xa-ca-wenguobao'],
  },
  {
    step: '第四幕',
    era: '中晚唐 · 780—870 年',
    title: '济源左山《温佶神道碑》与《温邈墓志铭》十世金石世系',
    ancestors: '北魏温裕 → 温君悠 → 温大雅 → 温无隐 → 温晋冲 → 温仁礼 → 温景倩 → 温佶 → 温邈/温造/温逊 → 温璋；温彦博裔孙温庭筠',
    summary:
      '河南济源坡头镇左山村屹立唐大和七年（833）牛僧孺撰《温佶神道碑》（书丹传统题柳公权，近年拓片考证亦有裴潾之说），与 1997 年济源出土《温邈墓志铭》（藏河南博物院）双重铁证温佶归属温大雅房下，直接纠正了《新唐书·宰相世系表》的千年错简；其下温造、温璋两代刚直名臣与温彦博裔孙「花间词鼻祖」温庭筠兄弟并耀晚唐。',
    villageIds: ['ha-p3-jy-pt-zuoshan', 'ha-p3-ay-nh-wenxinggu', 'he-p3-hd-sx-shangwencun'],
  },
];

const TANG_CLUSTERS: Array<{ title: string; subtitle: string; ids: string[] }> = [
  {
    title: '河内祖源与济源金石 · 河南省',
    subtitle: '古温国故城、柳公权《温佶神道碑》济源左山家族墓地及豫北温邢固古祠',
    ids: [
      'ha-jz-wx-shangyuan',
      'ha-p4-jz-wx-anlezhai',
      'ha-p4-jz-wx-gucheng',
      'ha-p4-jz-wz-xiwencun',
      'ha-p3-jy-pt-zuoshan',
      'ha-p3-ay-nh-wenxinggu',
      'ha-xc-yz-wentang',
    ],
  },
  {
    title: '太原郡望与关中昭陵 · 山西 / 陕西',
    subtitle: '太原祁县太原堂祖地、唐昭陵温彦博墓与长安温国堡',
    ids: [
      'sx-jz-qx-huishan',
      'sx-p4-jz-qx-wenqu',
      'sx-p4-jz-qx-qicheng',
      'sx-p4-jz-tg-mingxing',
      'sn-p3-xy-lq-yanyu-wenyanbo',
      'sn-p3-xa-ca-wenguobao',
    ],
  },
  {
    title: '衣冠南渡与北方多元交融 · 江苏 / 河北 / 山东 / 青海',
    subtitle: '南京郭家山东晋温峤墓地、河北上温村国保及山东德州守陵温氏',
    ids: [
      'js-p3-nj-gl-wenqiaomudi',
      'he-p3-hd-sx-shangwencun',
      'sd-dz-byc',
      'qh-p3-hd-pa-ay',
    ],
  },
];

export const TangSangongSpecialPage: React.FC = () => {
  const { villages, openContribution } = useApp();
  const [treeFocusId, setTreeFocusId] = useState<string>('wen-junyou');
  const [galleryTab, setGalleryTab] = useState<'all' | 'stele' | 'site'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const activeSection = useScrollSpy([
    'tang-history',
    'tang-tree',
    'tang-gallery',
    'tang-villages',
  ]);

  useDocumentMeta({
    title: '盛唐一门三公 · 太原郡望与济源左山金石特展',
    description:
      '以正史与金石碑刻为据，全景呈现先秦古温邑得姓、山西太原祁县郡望、东晋温峤郭家山墓志四世、盛唐温大雅/温彦博/温大有「一门三公」与河南济源左山《温佶神道碑》八世连续金石世系。',
    canonicalPath: '/special/tang-sangong',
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
        ? TANG_GALLERY
        : TANG_GALLERY.filter((item) => item.category === galleryTab),
    [galleryTab]
  );

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      filteredGallery.map((item) => ({
        url: item.url,
        title: item.title,
        caption: item.caption,
        badgeText: item.tag,
        badgeTone: item.category === 'stele' ? 'emerald' : 'accent',
        source: item.source,
        villages: item.villageId
          ? [{ id: item.villageId, label: villageNameById.get(item.villageId) || '对应村档' }]
          : undefined,
      })),
    [filteredGallery, villageNameById]
  );

  const linkedVillageCount = useMemo(() => {
    const ids = TANG_CLUSTERS.flatMap((c) => c.ids);
    return ids.filter((id) => villageById.has(id)).length || ids.length;
  }, [villageById]);

  const activeTangTab = useMemo<'sangong' | 'wenqiao' | 'tingyun'>(() => {
    if (['wen-gong', 'wen-dan', 'wen-qiao', 'wen-fangzhi', 'wen-shizhi'].includes(treeFocusId)) {
      return 'wenqiao';
    }
    if (['wen-tingyun', 'wen-tinghao', 'wen-xian-tang'].includes(treeFocusId)) {
      return 'tingyun';
    }
    return 'sangong';
  }, [treeFocusId]);

  return (
    <div className="pb-14">
      {/* 特展英雄区（Han 云纹/青瓷展厅 + 檀木装裱金石展品） */}
      <section className="wen-hero-atmosphere border-b border-borderc">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <PrintChronicleSheetHeader
            title="盛唐一门三公 · 太原郡望与济源左山金石特展"
            region="河南温县 · 山西太原祁县 · 陕西礼泉昭陵 · 河南济源左山 · 南京"
            subtitle="正史与欧阳询碑、温峤墓志、温邈墓志铭双重实证 · 十世 22 人金石链"
            eyebrow="中华温氏村落志 · 标杆特展典藏印本"
          />
          <SpecialExhibitionNav
            current="tang-sangong"
            badgeText="标杆数字特展 · 正史与金石碑刻双证"
          />

          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-2xs font-medium text-accent shadow-sm">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>太原郡望 · 三公堂源流 · 欧阳询碑与济源墓志双证</span>
              </div>

              <h1 className="mt-3.5 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl">
                盛唐一门三公 · 太原郡望与济源左山金石特展
                <span
                  className="han-stamp han-stamp-square han-stamp-sm ml-2.5 hidden align-middle sm:inline-grid"
                  aria-hidden="true"
                >
                  三公
                </span>
              </h1>
              <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-10 bg-accent" />
                <span className="h-[1px] w-20 bg-borderc" />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                从黄河之滨<strong>河南温县古温邑</strong>得姓、<strong>山西太原祁县</strong>望族兴起（温序、温恢），到南京郭家山出土的<strong>东晋温峤墓志五世</strong>，再到初唐温大雅、温彦博、温大有兄弟<strong>「一门三公」</strong>与河南济源左山<strong>《温佶神道碑》《温邈墓志铭》</strong>十世连续金石世系——以出土实物与正史碑刻立体呈现中华温氏千年郡望根脉。
              </p>

              <div className="wen-stele-bar mt-5 grid grid-cols-2 divide-x divide-y divide-borderc/80 overflow-hidden rounded-lg sm:grid-cols-4 sm:divide-y-0">
                {[
                  { numeral: '壹', num: '3,000', unit: '年', label: '温邑得姓源流' },
                  { numeral: '贰', num: '10', unit: '世', label: '盛唐金石连续链' },
                  { numeral: '叁', num: String(linkedVillageCount), unit: '处', label: '核心史迹与村档' },
                  { numeral: '肆', num: String(TANG_GALLERY.length), unit: '幅', label: '碑刻原件与实拍' },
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
                  href="#tang-tree"
                  className="wen-seal-cta inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition sm:text-sm"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span>浏览盛唐金石世系树</span>
                </a>
                <a
                  href="#tang-gallery"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
                >
                  <Camera className="h-4 w-4 shrink-0 text-accent" />
                  <span>高清品读碑刻拓本与古迹</span>
                </a>
                <PrintButton label="打印 / 导出 PDF" />
              </div>
            </div>

            {/* 双拼金石文物封面（Han 檀木鎏金装裱画框） */}
            <div className="min-w-0 lg:col-span-6">
              <div className="wen-museum-frame grid grid-cols-2 gap-2.5 overflow-hidden rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(0);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/sn-p3-xy-lq-yanyu-wenyanbo.jpg"
                    alt="唐欧阳询书虞恭公温彦博碑拓本"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">初唐名碑 · 欧阳询书</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">《虞恭公温彦博碑》</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(1);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/js-p3-nj-gl-wenqiaomudi.jpg"
                    alt="东晋始安忠武公温峤墓志原石"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">南京出土 · 东晋原石</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">始安忠武公温峤墓志</div>
                  </div>
                </button>
              </div>
              <p className="mt-2 px-1 text-center text-2xs text-ink-muted">
                点击碑刻可进入 320% 高清放大灯箱细读碑文 · 右上角「分享」可生成本特展专属海报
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
              { id: 'tang-history', href: '#tang-history', label: '01 郡望四幕史卷' },
              { id: 'tang-tree', href: '#tang-tree', label: '02 盛唐与东晋世系树' },
              { id: 'tang-gallery', href: '#tang-gallery', label: '03 金石拓本与古迹画廊' },
              { id: 'tang-villages', href: '#tang-villages', label: `04 ${linkedVillageCount}处关联史迹村档` },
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
                region: '河南温县 / 济源 / 山西太原祁县 / 陕西礼泉',
              })
            }
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white md:inline-flex"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
            <span>补充碑刻 / 史料</span>
          </button>
        </div>
      </div>

      {/* 第一展厅：郡望源流四幕 */}
      <section
        id="tang-history"
        className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">第一展厅 · 郡望源流</p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              从河内古温邑到太原望族与盛唐「一门三公」
            </h2>
          </div>
          <span className="text-xs text-ink-muted">
            依据《晋书》《旧唐书》《新唐书》及出土墓志神道碑双证整理
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {TANG_CHAPTERS.map((chap, idx) => (
            <article
              key={chap.step}
              className="exhibit-card relative overflow-hidden rounded-2xl p-4 sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-5">
                <div className="flex shrink-0 items-center gap-2 sm:w-48 sm:flex-col sm:items-start sm:gap-1">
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

      {/* 第二展厅：交互式金石世系树 */}
      <section
        id="tang-tree"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                第二展厅 · 正史与金石世系树
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                盛唐一门三公（十世 22 人）、东晋温峤五世与晚唐温庭筠世系树
              </h2>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => setTreeFocusId('wen-junyou')}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTangTab === 'sangong'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                盛唐一门三公 · 十世金石链（22人）
              </button>
              <button
                type="button"
                onClick={() => setTreeFocusId('wen-qiao')}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTangTab === 'wenqiao'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                东晋温峤 · 郭家山五世墓志
              </button>
              <button
                type="button"
                onClick={() => setTreeFocusId('wen-tingyun')}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  activeTangTab === 'tingyun'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                晚唐温庭筠一门（3人）
              </button>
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
                    <span>对应史迹村档：{focusedVillage.name}</span>
                    <ArrowRight className="h-3 w-3 shrink-0" />
                  </Link>
                )}
              </div>
              <p className="mt-1.5 break-words text-sm leading-relaxed text-ink">
                {focusedPerson.note}
              </p>
              <div className="mt-2 flex items-center gap-1.5 text-2xs text-ink-muted">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>
                  出处：{focusedPerson.source} · {focusedPerson.status}
                </span>
              </div>
            </div>
          )}

          {/* 金石考辨学术注记 */}
          <div className="mt-5 rounded-xl border border-accent/25 bg-accent-soft/50 p-4 text-xs leading-relaxed text-ink">
            <div className="font-serif text-sm font-bold text-accent">
              策展考辨注记 · 以出土墓志纠补正史错简
            </div>
            <p className="mt-1.5 text-ink-muted">
              1. <strong>纠正《新唐书·宰相世系表》错简</strong>：1997 年河南济源出土、现藏河南博物院的唐《温邈墓志铭》与济源左山《温佶神道碑》双重铁证，温佶乃长房<strong>温大雅</strong>五世孙（温大雅→温无隐→温晋冲→温仁礼→温景倩→温佶），直接修正了《新唐书》将其误列温彦博房下的千年记载歧异。
              <br />
              2. <strong>《温佶神道碑》书丹两说并存</strong>：该碑由唐相牛僧孺撰文，传统金石录多题楷书大家柳公权书丹，近年学界据拓片题款考证亦有裴潾书丹之说，本特展秉持实证原则两说并陈、供方家参核。
            </p>
          </div>

          {/* 堂号文化展签 */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              {
                name: '太原堂',
                origin: '秦汉至隋唐 · 山西太原祁县',
                desc: '温氏最高总郡望。自温序、温恢、温峤至盛唐温氏三公，世居太原祁县，海内外温氏宗祠十之八九共奉「太原堂」。',
              },
              {
                name: '三公堂',
                origin: '盛唐贞观 · 温大雅/温彦博/温大有',
                desc: '太原温君攸三子同朝辅唐并封国公郡公，盛唐宰相兄弟佳话，南方闽粤赣桂川多支宗祠均以「三公堂」为荣。',
              },
              {
                name: '忠武 / 六龙堂',
                origin: '东晋建康 · 始安忠武公温峤',
                desc: '东晋温峤平定苏峻之乱、匡扶晋室，谥「忠武」；其曾祖温恢、父温儋及兄弟俱为名士，江左望族风骨流传后世。',
              },
            ].map((hall) => (
              <div
                key={hall.name}
                className="rounded-xl border border-borderc bg-canvas/75 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-serif text-base font-bold text-accent">{hall.name}</span>
                  <span className="text-2xs text-ink-muted">{hall.origin}</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">{hall.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 第三展厅：金石拓本与古迹实拍画廊 */}
      <section
        id="tang-gallery"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第三展厅 · 金石与古迹实拍
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              传世名碑拓本与中原晋陕古迹实拍（{TANG_GALLERY.length} 幅）
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-borderc bg-surface p-1 text-xs">
            {[
              { id: 'all', label: `全部展品（${TANG_GALLERY.length}）` },
              { id: 'stele', label: '金石碑刻原件（2）' },
              { id: 'site', label: '古温邑与史迹实拍（5）' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGalleryTab(t.id as 'all' | 'stele' | 'site');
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

      {/* 第四展厅：关联村落与史迹专档 */}
      <section
        id="tang-villages"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第四展厅 · 豫晋陕苏核心地标名录
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              太原郡望与盛唐一门三公 {linkedVillageCount} 处核心史迹与村档
            </h2>
          </div>
          <Link
            to="/villages?province=%E6%B2%B3%E5%8D%97%E7%9C%81"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>浏览河南/山西全部温姓村落 →</span>
          </Link>
        </div>

        <div className="mt-5 space-y-6">
          {TANG_CLUSTERS.map((cluster) => {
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
                    {items.length} 处档案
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

        {/* 底部联动下一特展 */}
        <div className="mt-8 rounded-2xl border border-accent/25 bg-accent-soft/45 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>继续追寻唐宋南迁足迹</span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                下一展厅：《赣闽粤客家祖地 · 石城温坊、宁都四房与粤东大宗》
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                自太原郡望南渡中原后，唐末五代温同保公落籍江西石城温坊，后衍宁都四房、福建上杭九郎公与梅州五华兴宁揭西百万客家宗亲。
              </p>
            </div>
            <Link
              to="/special/hakka-shicheng"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
            >
              <ScrollText className="h-4 w-4 shrink-0" />
              <span>前往客家祖地特展 →</span>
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
