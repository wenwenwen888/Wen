import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitBranch,
  Landmark,
  MapPin,
  MessageSquarePlus,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { FamilyTreeGraph } from '../components/FamilyTreeGraph';
import { VerificationBadge } from '../components/StatusBadges';
import type { Family } from '../kinship.js';
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

const GENERATION_POEM = Array.from(
  '大所道秉观能以正立定乃汝则必福景玉树宝文可泰锡晋仁敬子惠奕世永庆'
);

const HIGHLIGHT_CHARS = new Set(['大', '所', '道', '秉', '观', '以']);

interface GalleryArtifact {
  url: string;
  title: string;
  category: 'genealogy' | 'photo';
  tag: string;
  caption: string;
  source: string;
  villageId?: string;
}

const EXHIBITION_GALLERY: GalleryArtifact[] = [
  {
    url: '/images/real/genealogy/wanyilang-qiyuan-p32.jpg',
    title: '《起源篇》第 32 页 · 万一郎成化六年迁翁源墨岭',
    category: 'genealogy',
    tag: '族谱原页 · P32',
    caption:
      '详载总 121 世念六郎至 125 世万一郎（上杭九郎十五世）于明成化六年（1470）由福建上杭瓦子巷棉村迁广东翁源墨岭开基，并记成化十七年（1481）百一郎迁新丰遥田富头、百二郎迁增城、百三郎留居墨岭。',
    source: '《太原温氏万一郎（永良）公族谱 · 起源篇》',
    villageId: 'gd-p4-sg-wy-wc-ml',
  },
  {
    url: '/images/real/genealogy/jiulang-shixi-p56-57.jpg',
    title: '《迁徙发展篇》第 56—57 页 · 九郎公均全至千八郎世系',
    category: 'genealogy',
    tag: '族谱原页 · P56-57',
    caption:
      '录十三世（上杭一世祖）温均全（少九郎公）自江西石城下五里温坊迁福建上杭中都古基坑，下传至二十六世千八郎公生五子（万一郎、万二郎、万三郎、万四郎、万五郎）。',
    source: '《太原温氏族谱 · 迁徙发展篇》',
    villageId: 'gd-p4-sg-wy-wc-ml',
  },
  {
    url: '/images/real/genealogy/wanyilang-shixi-p58-59.jpg',
    title: '《续世篇》第 58—59 页 · 温显公开基定公围与温政公十子九传宗',
    category: 'genealogy',
    tag: '族谱原页 · P58-59',
    caption:
      '逐代实录百一郎公→温润十四郎公→温显公（定公围）、温崇公（温屋角）→温政公与百岁祖妣邱氏老孺人「五胎双胞生十子、九子传宗」（宗周至宗茂分迁粤北、清远、增城等地）。',
    source: '《太原温氏万一郎（永良）公族谱 · 续世篇》',
    villageId: 'gd-sg-xf-yt-dgw',
  },
  {
    url: '/images/real/genealogy/qianbalang-shixi-chart-p64.jpg',
    title: '《千八郎公世系表（闽粤桂）》第 64-1 页总表',
    category: 'genealogy',
    tag: '族谱总表 · P64-1',
    caption:
      '以竖式图表清晰勾勒二十六世千八郎公至三十二世宗字辈，并下接温瑚及「大」「所」字辈，为粤北与清远各支对谱核心依据。',
    source: '《太原温氏万一郎（永良）公族谱 · 世系表》',
    villageId: 'gd-qy-qc-lt-jtl',
  },
  {
    url: '/images/real/qingyuan/xinfeng-dinggongwei-gate.jpg',
    title: '韶关新丰遥田维新村 · 定公围门楼与温政公重建碑',
    category: 'photo',
    tag: '祖源实拍 · 新丰',
    caption:
      '三十世温显公开基、三十一世温政公十子九传宗祖地，亦为清远龙塘定安井头寮秉習公支系 1996 年 12 月赴新丰寻根认祖之祖居围屋。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-sg-xf-yt-dgw',
  },
  {
    url: '/images/real/qingyuan/xinfeng-liangongci.jpg',
    title: '韶关新丰遥田 · 温氏琏公祠实拍',
    category: 'photo',
    tag: '宗祠实拍 · 新丰',
    caption: '遥田定公围片区保存完好的温氏传统岭南宗祠风貌，青砖镬耳与雕梁格局古朴庄重。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-sg-xf-yt-dgw',
  },
  {
    url: '/images/real/qingyuan/jingtouliao-citang.jpg',
    title: '清城龙塘定安井头寮村 · 秉習温公祠实拍',
    category: 'photo',
    tag: '宗祠实拍 · 清城',
    caption:
      '奉祀万一郎第十一世孙、定安开基祖秉習公。1995—1996 年合族重修，见证定安三大房四百年薪火相传。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-qy-qc-lt-jtl',
  },
  {
    url: '/images/real/qingyuan/jingtouliao-panorama.jpg',
    title: '清城龙塘定安井头寮村 · 航拍全景',
    category: 'photo',
    tag: '村落全景 · 清城',
    caption:
      '古称鱼仔埇、鸡母石（鸡乸石），背靠丘陵、前临田塘，聚居秉習公长房观恭、三房观昌等后裔。',
    source: '清远井头寮宗亲航拍实录',
    villageId: 'gd-qy-qc-lt-jtl',
  },
  {
    url: '/images/real/qingyuan/huajiexiang-citang.jpg',
    title: '清城龙塘定安花街巷村 · 观敬温公祠实拍',
    category: 'photo',
    tag: '宗祠实拍 · 清城',
    caption:
      '奉祀秉習公次子观敬公，门联「观德如山重，敬恩似海深」，房下衍六孙，与井头寮、合胜唇齿相依。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-qy-qc-lt-hjx',
  },
  {
    url: '/images/real/qingyuan/huajiexiang-panorama.jpg',
    title: '清城龙塘定安花街巷村 · 航拍全景',
    category: 'photo',
    tag: '村落全景 · 清城',
    caption: '依山面塘的清远传统客家广府交融聚落布局，与井头寮村同属定安温氏核心片区。',
    source: '清远井头寮宗亲航拍实录',
    villageId: 'gd-qy-qc-lt-hjx',
  },
  {
    url: '/images/real/qingyuan/hesheng-citang.jpg',
    title: '清城龙塘陂坑合胜村 · 以霖温公祠实拍',
    category: 'photo',
    tag: '文保宗祠 · 清城',
    caption:
      '始建于清末，奉祀秉習公曾孙以霖公，2011 年公布为清城区不可移动文物，建筑工艺精美。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-qy-qc-lt-hs',
  },
  {
    url: '/images/real/qingyuan/hesheng-old-row.jpg',
    title: '清城龙塘合胜村 · 青砖传统排屋古建群',
    category: 'photo',
    tag: '古村建筑 · 清城',
    caption: '整齐成排的青砖黛瓦旧民居与巷道，留存清末民初粤北乡村聚落风貌。',
    source: '清远井头寮宗亲实地拍摄',
    villageId: 'gd-qy-qc-lt-hs',
  },
  {
    url: '/images/real/qingyuan/hesheng-panorama.jpg',
    title: '清城龙塘合胜村 · 航拍全景',
    category: 'photo',
    tag: '村落全景 · 清城',
    caption: '合胜村整体航拍风貌，清晰可见以霖温公祠及周边村落肌理。',
    source: '清远井头寮宗亲航拍实录',
    villageId: 'gd-qy-qc-lt-hs',
  },
];

const MIGRATION_CHAPTERS = [
  {
    step: '第一站',
    era: '南宋 · 约 1175 年前后',
    title: '江西石城温坊 → 福建上杭中都古基坑',
    ancestors: '十三世 / 上杭一世祖 温均全（少九郎公） → 二十六世 温千八郎公',
    summary:
      '据《太原温氏族谱 · 迁徙发展篇》载，温均全公由江西石城县下五里温坊檀树下徙居福建上杭县中都古基坑开基（葬安乡圳头坪），传十四世至二十六世温千八郎公（千四郎），妣李氏二娘生五子：万一郎、万二郎、万三郎、万四郎、万五郎。',
    villageIds: ['gd-p4-sg-wy-wc-ml'],
  },
  {
    step: '第二站',
    era: '明成化六年 · 公元 1470 年',
    title: '福建上杭瓦子巷棉村 → 广东翁源墨岭村（同迁新丰回龙来石）',
    ancestors: '二十七世 温万一郎公（永良） · 四弟 温万四郎公（永隆）',
    summary:
      '万一郎公携妣吕氏一娘自上杭入粤开基韶州府翁源县墨岭村，合葬墨岭田面「八贤拜相」（1923、1986 年重修）；四弟万四郎公同迁粤北，定居新丰县回龙镇来石村（古称雷石村）杉树下立业。万一郎公育百一郎、百二郎（迁增城）、百三郎（留守墨岭）等子。',
    villageIds: ['gd-p4-sg-wy-wc-ml', 'gd-sg-xf-hl-ls'],
  },
  {
    step: '第三站',
    era: '明成化十七年 · 公元 1481 年起',
    title: '翁源墨岭 → 新丰遥田富头老祠 → 定公围与温屋角',
    ancestors: '二十八世 百一郎公 → 二十九世 温润十四郎公 → 三十世 温显公 / 温崇公',
    summary:
      '明成化十七年，长子百一郎公（念一郎）夫妻迁新丰遥田长安片区富头村竖造富头老祠；其子温润十四郎公（葬英德纹罗水）生四子，长房温显公开基遥田维新村定公围，二房温崇公（松二郎）居遥田温屋角。',
    villageIds: ['gd-sg-xf-yt-ft', 'gd-sg-xf-yt-dgw', 'gd-sg-xf-yt-wwj'],
  },
  {
    step: '第四站',
    era: '明代中后期',
    title: '三十一世温政公 · 百岁祖妣邱氏「五胎十子九传宗」播迁岭南',
    ancestors: '温政公九子：宗周、宗奎（逵）、宗旭、宗岳、宗煦、宗赳、宗昂、宗璇、宗茂',
    summary:
      '温显公长子温富居维新、次子温华居太平、三子温端迁英德青塘獭湖，四子温政公早逝后，祖妣邱氏老孺人享百余岁高龄抚育五胎双胞十子九传宗：宗周、宗奎守定公围（分支清远三坑/源潭），宗旭居新丰马头潭石，宗岳迁佛冈石角长岭围，宗煦迁增城虎头铺，宗赳迁英德鱼湾汶潭，宗昂迁佛冈水头仓边（分支从化玉溪、曲江樟市曹屋），宗茂迁罗定、海丰。',
    villageIds: [
      'gd-sg-xf-yt-dgw',
      'gd-sg-xf-mt-ts',
      'gd-qy-fg-st-cb',
      'gd-qy-fg-sj-clw',
      'gd-qy-yd-hss-wt',
      'gd-qy-yd-qt-th',
      'gd-gz-zc-htp',
      'gd-gz-ch-lk-yx',
      'gd-sg-qj-zs-cw',
    ],
  },
  {
    step: '第五站',
    era: '明末清初 → 1996 寻根认祖',
    title: '定公围平行南迁 → 清远龙塘定安（秉習公三大房与合胜、花街巷）',
    ancestors: '万一郎第十一世孙 秉習公 → 长子观恭、次子观敬、三子观昌 → 曾孙以霖公',
    summary:
      '据温记荣撰《鸡母石村秉习公支系村史》及《井头寮村文稿》，秉習公原籍古长宁（今新丰遥田定公围），系与佛冈水头仓边温宗昂支系同源的平行分支（非经仓边中转），明末清初南迁清远龙塘定安鱼仔埇（鸡母石/井头寮）开基，育观恭、观敬（花街巷观敬温公祠）、观昌三大房（衍十七孙），后分衍合胜村以霖温公祠及周边坳仔、石角横坑、尖山脚等秉字辈村落。1995—1996 年重修秉習祖祠，并于 1996 年 12 月赴新丰定公围寻根接谱。',
    villageIds: [
      'gd-qy-qc-lt-jtl',
      'gd-qy-qc-lt-hjx',
      'gd-qy-qc-lt-hs',
      'gd-qy-qc-lt-az',
      'gd-qy-qc-sj-hk',
      'gd-qy-qc-sj-jsj',
    ],
  },
];

const VILLAGE_CLUSTERS: Array<{ title: string; subtitle: string; ids: string[] }> = [
  {
    title: '粤北祖源核心 · 韶关翁源 / 新丰 / 曲江',
    subtitle: '万一郎公 1470 年入粤发祥地、百一郎富头老祠、温显与温政定公围及九子粤北支系',
    ids: [
      'gd-p4-sg-wy-wc-ml',
      'gd-sg-xf-yt-ft',
      'gd-sg-xf-hl-ls',
      'gd-sg-xf-yt-dgw',
      'gd-sg-xf-yt-wwj',
      'gd-sg-xf-mt-ts',
      'gd-sg-qj-zs-cw',
    ],
  },
  {
    title: '清远繁盛诸支 · 清城定安 / 石角 / 佛冈 / 英德 / 清新',
    subtitle: '清远龙塘定安秉習公三大房平行支系，以及温宗昂、宗岳、宗赳、宗奎与温端公清远分支',
    ids: [
      'gd-qy-qc-lt-jtl',
      'gd-qy-qc-lt-hs',
      'gd-qy-qc-lt-hjx',
      'gd-qy-qc-lt-az',
      'gd-qy-qc-sj-hk',
      'gd-qy-qc-sj-jsj',
      'gd-qy-fg-st-cb',
      'gd-qy-fg-sj-clw',
      'gd-qy-yd-hss-wt',
      'gd-qy-yd-qt-th',
      'gd-qy-qx-sk-st',
    ],
  },
  {
    title: '广府南播分支 · 广州增城 / 从化 / 花都',
    subtitle: '百二郎公、温宗煦公增城支系，温宗昂公从化支系及花都炭步温屋同源线索',
    ids: [
      'gd-gz-zc-htp',
      'gd-gz-zc-pt-dp',
      'gd-gz-ch-lk-yx',
      'gd-gz-hd-tb-mzw',
    ],
  },
];

export const WanyilangSpecialPage: React.FC = () => {
  const { villages, openContribution } = useApp();
  const [treeFocusId, setTreeFocusId] = useState<string>('wen-wanyilang');
  const [galleryTab, setGalleryTab] = useState<'all' | 'genealogy' | 'photo'>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useDocumentMeta({
    title: '万一郎公 · 粤北至清远支脉数字特展',
    description:
      '全景展示明成化六年（1470）温万一郎公由福建上杭迁广东翁源墨岭、新丰遥田定公围，分衍清远龙塘定安秉習公三大房及佛冈、英德、增城、从化 22 座同源村落的族谱原书影、交互世系树与宗祠实拍。',
    canonicalPath: '/special/wanyilang',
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
        ? EXHIBITION_GALLERY
        : EXHIBITION_GALLERY.filter((item) => item.category === galleryTab),
    [galleryTab]
  );

  const totalLinkedVillages = useMemo(() => {
    const ids = VILLAGE_CLUSTERS.flatMap((c) => c.ids);
    return ids.filter((id) => villageById.has(id)).length || ids.length;
  }, [villageById]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + filteredGallery.length) % filteredGallery.length
        );
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filteredGallery.length));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, filteredGallery.length]);

  return (
    <div className="pb-14">
      {/* 特展英雄区 */}
      <section
        className="border-b border-borderc bg-surface"
        style={{
          backgroundImage:
            'radial-gradient(circle at 86% 14%, color-mix(in srgb, var(--accent) 9%, transparent), transparent 46%)',
        }}
      >
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1 font-medium text-ink-muted transition hover:text-accent"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>返回中华温氏村落志首页</span>
            </Link>
            <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              标杆支脉数字特展 · 一手谱影与实拍策展
            </span>
          </div>

          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-canvas px-3 py-1 text-[11px] font-medium text-accent">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>明成化六年（1470）入粤 · 五百五十六年源流实录</span>
              </div>

              <h1 className="mt-3.5 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl">
                万一郎公 · 粤北至清远支脉数字特展
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                汇集《太原温氏万一郎（永良）公族谱》原页书影、温记荣宗亲一手村史文稿与粤北清远祠堂实拍，完整呈现自<strong>福建上杭</strong>入粤<strong>翁源墨岭</strong>、<strong>新丰遥田定公围</strong>，再平行南播<strong>清远定安秉習公三大房</strong>及<strong>佛冈、英德、增城、从化、曲江</strong>的真实血脉图卷。
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { num: '1470', unit: '年', label: '万一郎入粤墨岭' },
                  { num: String(totalLinkedVillages), unit: '座', label: '同源村落专档' },
                  { num: '47', unit: '位', label: '二十世实证先祖' },
                  { num: String(EXHIBITION_GALLERY.length), unit: '幅', label: '原页书影与实拍' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-borderc bg-canvas/85 p-3"
                  >
                    <div className="font-serif text-xl font-bold leading-none text-accent sm:text-2xl">
                      {stat.num}
                      <span className="ml-0.5 text-xs font-normal text-ink-muted">
                        {stat.unit}
                      </span>
                    </div>
                    <div className="mt-1.5 text-[11px] text-ink-muted">{stat.label}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href="#hall-tree"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span>浏览七世交互族谱树</span>
                </a>
                <a
                  href="#hall-gallery"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-canvas px-4 py-2.5 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
                >
                  <Camera className="h-4 w-4 shrink-0 text-accent" />
                  <span>查看 4 页谱影与 9 张实拍</span>
                </a>
              </div>
            </div>

            {/* 双拼实拍展陈封面 */}
            <div className="min-w-0 lg:col-span-6">
              <div className="exhibit-card grid grid-cols-2 gap-2 overflow-hidden rounded-2xl p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(4);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/qingyuan/xinfeng-dinggongwei-gate.jpg"
                    alt="新丰遥田定公围门楼"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-2.5 text-white">
                    <div className="text-[10px] opacity-85">祖源地 · 韶关新丰</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">遥田定公围门楼</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(6);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src="/images/real/qingyuan/jingtouliao-citang.jpg"
                    alt="清远井头寮秉習温公祠"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-2.5 text-white">
                    <div className="text-[10px] opacity-85">南播支脉 · 清远清城</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">定安秉習温公祠</div>
                  </div>
                </button>
              </div>
              <p className="mt-2 px-1 text-center text-[11px] text-ink-muted">
                点击图片可高清放大查阅 · 点击右上角「分享」可一键生成本特展专属二维码海报
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 吸顶特展导览条 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
            {[
              { href: '#hall-migration', label: '01 迁徙长卷' },
              { href: '#hall-tree', label: '02 世系树与字辈' },
              { href: '#hall-gallery', label: '03 谱影与实拍画廊' },
              { href: '#hall-villages', label: `04 ${totalLinkedVillages}村同源名录` },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-full border border-borderc bg-canvas px-3 py-1 font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {item.label}
              </a>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              openContribution({
                mode: 'photo_genealogy',
                region: '广东韶关 / 清远 / 广州（万一郎公支脉）',
              })
            }
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white md:inline-flex"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
            <span>补充同支资料/实拍</span>
          </button>
        </div>
      </div>

      {/* 第一展厅：五百五十年迁徙长卷 */}
      <section
        id="hall-migration"
        className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">第一展厅 · 迁徙长卷</p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              从上杭古基坑到粤北定公围与清远定安的五段足迹
            </h2>
          </div>
          <span className="text-xs text-ink-muted">
            严守谱牒原载与口述实录 · 平行分支绝不强行串接
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {MIGRATION_CHAPTERS.map((chap, idx) => (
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
                          className="inline-flex items-center gap-1 rounded-full border border-borderc bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-accent hover:text-accent"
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

      {/* 第二展厅：交互式世系树 + 36 字辈对照 */}
      <section
        id="hall-tree"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                第二展厅 · 实证世系与字辈
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                上杭九郎公二十世总脉 & 清远定安秉習公三大房交互族谱树
              </h2>
            </div>

            <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => setTreeFocusId('wen-junquan')}
                className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  treeFocusId === 'wen-junquan'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                上杭一世·九郎公（13世）
              </button>
              <button
                type="button"
                onClick={() => setTreeFocusId('wen-wanyilang')}
                className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  treeFocusId !== 'wen-junquan' &&
                  !['bingxi', 'guangong', 'guanjing', 'guanchang', 'yilin'].includes(treeFocusId)
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                万一郎入粤主干（27世）
              </button>
              <button
                type="button"
                onClick={() => setTreeFocusId('bingxi')}
                className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  ['bingxi', 'guangong', 'guanjing', 'guanchang', 'yilin'].includes(treeFocusId)
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                定安秉習公三大房（5人）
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

          {/* 当前选中先祖简要解读 */}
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
              <div className="mt-2 text-[11px] text-ink-muted">
                出处：{focusedPerson.source} · {focusedPerson.status}
              </div>
            </div>
          )}

          {/* 36 字辈方格展示 */}
          <div className="mt-6 rounded-xl border border-borderc bg-canvas/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScrollText className="h-4 w-4 shrink-0 text-accent" />
                <h3 className="font-serif text-base font-bold text-ink">
                  粤北新丰与清远定安共传三十二字派行（标红为关键承接辈分）
                </h3>
              </div>
              <Link
                to={`/lineage?poem=${encodeURIComponent('大所道秉观能')}#lineage-poem`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <span>全国跨省字辈同源比对</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </Link>
            </div>
            <div className="mt-3 grid grid-cols-8 gap-1.5 sm:grid-cols-12 md:grid-cols-[repeat(16,minmax(0,1fr))]">
              {GENERATION_POEM.map((ch, i) => {
                const isKey = HIGHLIGHT_CHARS.has(ch);
                return (
                  <div
                    key={`${ch}-${i}`}
                    className={`flex flex-col items-center justify-center rounded-lg border py-1.5 ${
                      isKey
                        ? 'border-accent bg-accent text-white shadow-sm'
                        : 'border-borderc bg-surface text-ink'
                    }`}
                  >
                    <span className="font-serif text-sm font-bold sm:text-base">{ch}</span>
                    <span
                      className={`text-[9px] ${isKey ? 'text-white/85' : 'text-ink-muted'}`}
                    >
                      {i + 1}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
              注：据《千八郎公世系表》与《井头寮村文稿》互证，万一郎第 8 世起「大」、9 世「所」、10 世「道」、11 世「秉」（清远定安始祖秉習公）、12 世「观」（观恭、观敬、观昌三大房），下传「能、以、正、立、定…」，至今逾十二代。
            </p>
          </div>
        </div>
      </section>

      {/* 第三展厅：族谱原页书影与宗祠实拍画廊 */}
      <section
        id="hall-gallery"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第三展厅 · 原件与实拍画廊
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              族谱原页书影（4 页）与宗祠村落全景实拍（9 张）
            </h2>
          </div>

          <div className="inline-flex rounded-xl border border-borderc bg-surface p-1 text-xs">
            {[
              { id: 'all', label: `全部展品（${EXHIBITION_GALLERY.length}）` },
              { id: 'genealogy', label: '族谱原页（4）' },
              { id: 'photo', label: '祠堂与航拍（9）' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGalleryTab(t.id as 'all' | 'genealogy' | 'photo');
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
                <span className="absolute left-2.5 top-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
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
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/70 pt-2 text-[11px]">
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

      {/* 第四展厅：22 座同源村落专档名录 */}
      <section
        id="hall-villages"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第四展厅 · 同源村落全录
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              万一郎公粤北—清远—广府 {totalLinkedVillages} 座同源村落专档
            </h2>
          </div>
          <Link
            to="/villages?province=%E5%B9%BF%E4%B8%9C%E7%9C%81"
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>查看广东省全部温姓村落 →</span>
          </Link>
        </div>

        <div className="mt-5 space-y-6">
          {VILLAGE_CLUSTERS.map((cluster) => {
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

                {items.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">正在加载村落档案…</p>
                ) : (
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
                              <div className="mt-0.5 truncate text-[11px] text-ink-muted">
                                {v.regionPath.slice(1, 3).join(' · ')}
                                {v.town ? ` · ${v.town}` : ''}
                              </div>
                            </div>
                            <VerificationBadge status={v.verificationStatus} />
                          </div>
                          <p className="mt-2 line-clamp-2 break-words text-xs leading-relaxed text-ink-muted">
                            {v.summary}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-borderc/60 pt-2 text-[11px]">
                          <span className="truncate text-ink-muted">
                            {v.ancestralHall?.shrineName || v.lineage?.founder || '查看完整考证'}
                          </span>
                          <span className="shrink-0 font-semibold text-accent">进入档案 →</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 底部征集呼吁卡 */}
        <div className="mt-8 rounded-2xl border border-accent/25 bg-accent-soft/45 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>致海内外万一郎公及清远定安秉習公各房宗亲</span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                共续家族记忆 · 欢迎补充同源村落与老谱书影
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                若您来自罗定、海丰、佛冈、英德、从化、增城、翁源、新丰或清远周边同源村落，手头藏有宗祠实拍、碑刻拓片或支谱世系，欢迎随时提交补录，共同完善这部活态家族数字志。
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                openContribution({
                  mode: 'photo_genealogy',
                  region: '万一郎公 / 秉習公同源支脉',
                })
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
            >
              <MessageSquarePlus className="h-4 w-4 shrink-0" />
              <span>提交本支村落 / 族谱线索</span>
            </button>
          </div>
        </div>
      </section>

      {/* 原件与实拍高清灯箱 */}
      {lightboxIdx !== null && filteredGallery[lightboxIdx] && (() => {
        const cur = filteredGallery[lightboxIdx];
        const total = filteredGallery.length;
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5"
            onClick={() => setLightboxIdx(null)}
          >
            <div
              className="relative w-full max-w-4xl overflow-hidden rounded-xl bg-surface p-3 sm:p-4"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="关闭大图"
                className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85"
              >
                <X className="h-5 w-5 shrink-0" />
              </button>

              <div className="relative flex items-center justify-center">
                {total > 1 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + total) % total)}
                    aria-label="上一张"
                    className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
                  >
                    <ChevronLeft className="h-5 w-5 shrink-0" />
                  </button>
                )}
                <img
                  src={cur.url}
                  alt={cur.title}
                  className="max-h-[72vh] w-full rounded-lg bg-black/10 object-contain"
                />
                {total > 1 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % total)}
                    aria-label="下一张"
                    className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/85"
                  >
                    <ChevronRight className="h-5 w-5 shrink-0" />
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-1 px-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                      {lightboxIdx + 1} / {total}
                    </span>
                    <span className="rounded bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                      {cur.tag}
                    </span>
                    <span className="font-serif text-sm font-bold text-ink">{cur.title}</span>
                  </div>
                  <span className="text-ink-muted">{cur.source}</span>
                </div>
                <p className="leading-relaxed text-ink-muted">{cur.caption}</p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
