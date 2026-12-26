import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  Compass,
  GitBranch,
  Globe2,
  Landmark,
  MapPin,
  MessageSquarePlus,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useScrollSpy } from '../hooks/useScrollSpy';
import { FamilyTreeGraph } from '../components/FamilyTreeGraph';
import { ImageLightbox, type LightboxItem } from '../components/ImageLightbox';
import { PrintButton, PrintChronicleSheetHeader } from '../components/PrintChronicleBar';
import { SpecialExhibitionNav } from '../components/SpecialExhibitionNav';
import { VerificationBadge } from '../components/StatusBadges';
import { getCardThumbUrl } from '../utils/thumbUrl';
import type { Family } from '../kinship.js';
import type { Village } from '../types/wen';
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

type GalleryCategory = 'all' | 'hk' | 'tw' | 'mo';
type VillageFilterTab = 'all' | 'hk' | 'tw' | 'mo' | 'qiaoxiang';
type HmtTreeKey = 'daokai' | 'jiaqi' | 'hanyang' | 'zanbao' | 'jinwang';

interface HmtArtifact {
  url: string;
  title: string;
  category: Exclude<GalleryCategory, 'all'>;
  tag: string;
  caption: string;
  source: string;
  villageId: string;
}

const HMT_GALLERY: HmtArtifact[] = [
  {
    url: '/images/real/hk-tp-zst.jpg',
    title: '香港大埔樟树滩村 · 温氏宗祠（香港三级历史建筑）',
    category: 'hk',
    tag: '香江古祠 · 三级历史建筑',
    caption:
      '位于香港新界大埔樟树滩村，获香港古物咨询委员会评定为三级历史建筑（编号第 1068 号）。樟树滩温氏尊温汉杨为开基祖，分长房俊辉、次房俊松两支繁衍数百年。',
    source: 'Wikimedia Commons（Chong Fat，CC BY-SA 3.0）',
    villageId: 'hk-tp-zst',
  },
  {
    url: '/images/real/hk-p3-nt-stl.jpg',
    title: '香港北区粉岭狮头岭村 · 温氏宗祠实拍',
    category: 'hk',
    tag: '新界客祠 · 粉岭狮头岭',
    caption:
      '门额题「温氏宗祠」，门联署「积功积德、善作善成」，展现新界北区客家温氏聚族而居、重德兴学与宗祠祭祀的百年乡土传统。',
    source: 'Wikimedia Commons（Underwaterbuffalo，CC BY-SA 4.0）',
    villageId: 'hk-p3-nt-stl',
  },
  {
    url: '/images/real/p15n-hk-maliushui-paifang.jpg',
    title: '香港北区粉岭马料水新村牌坊（原沙田温氏整村迁建）',
    category: 'hk',
    tag: '整村迁建 · 1962 年重置',
    caption:
      '1962 年因兴建香港中文大学校园，原沙田马料水村客家温氏整村迁建重置于粉岭龙跃头毗邻高地，立「马料水新村」牌坊以铭乡土宗脉。',
    source: 'Wikimedia Commons（姒姓賢寧，CC0）',
    villageId: 'hk-p3-nt-mlsst',
  },
  {
    url: '/images/real/hk-nt-htsk.jpg',
    title: '香港沙头角担水坑群雅学校（上担水坑泮林书室）',
    category: 'hk',
    tag: '三级历史建筑 · 沙头角',
    caption:
      '香港三级历史建筑（编号第 873 号），原为上担水坑温氏泮林书室。清康熙复界后，广东归善镇隆洞温嘉琦的三个儿子迁至担水坑，复分支榕树凹与西贡。',
    source: 'Wikimedia Commons（Chong Fat，CC BY-SA 3.0）',
    villageId: 'hk-nt-htsk',
  },
  {
    url: '/images/real/hk-sk-hc.jpg',
    title: '香港新界西贡区蚝涌村传统聚落实拍',
    category: 'hk',
    tag: '西贡古村 · 康熙迁徙链',
    caption:
      '西贡蚝涌一带为新界东重要历史聚落带，据沙头角温氏族谱载，温嘉琦三子温惠昌由担水坑移居西贡拓展，串联沙头角与西贡两大新界温氏片区。',
    source: 'Wikimedia Commons（LN9267，CC BY-SA 4.0）',
    villageId: 'hk-sk-hc',
  },
  {
    url: '/images/real/p15n-tw-futougang-wenrong-stele.jpg',
    title: '台南南门碑林 · 清嘉庆台湾县知县温溶原碑实拍',
    category: 'tw',
    tag: '清代原碑 · 嘉庆二十一年',
    caption:
      '现存台南南门碑林之清嘉庆二十一年（1816）台湾县知县温溶所立《严禁佛头港货物分界独挑碑记》原石，以金石原件实证温氏循吏护民平商的府城治绩。',
    source: 'Wikimedia Commons（Pbdragonwang，CC BY-SA 3.0）',
    villageId: 'tw-p4-tn-zx-futougang',
  },
  {
    url: '/images/real/p15n-tw-luye-xinyuanchang-shears.jpg',
    title: '台东鹿野永安村新元昌温家茶厂传世茶叶剪文物',
    category: 'tw',
    tag: '后山茶乡 · 1966 年创办',
    caption:
      '1966 年原籍新竹关西的客籍茶师温增坤东迁台东鹿野永安村，创办台东第一家制茶厂「新元昌制茶工厂」，获誉「台东茶业之父」，此茶叶剪为茶庄传世实物见证。',
    source: 'Wikimedia Commons（丘崈，CC0）',
    villageId: 'tw-p3-tt-ly-ya',
  },
  {
    url: '/images/real/tw-p4-kh-mn-caiwen.jpg',
    title: '台湾高雄美浓弥浓东门楼（清乾隆二十年客家古迹）',
    category: 'tw',
    tag: '右堆客庄 · 高雄美浓',
    caption:
      '清乾隆年间，广东梅县松口、石坑与镇平（蕉岭）温氏渡台入垦六堆右堆美浓，镇平温彩文、松源温佑俊与梅县温赞宝之子温大展相继于此落地生根。',
    source: 'Wikimedia Commons（黃庭富，CC BY-SA 4.0）',
    villageId: 'tw-p4-kh-mn-caiwen',
  },
  {
    url: '/images/real/p15n-tw-gaoshu-daluguan-lion.jpg',
    title: '台湾屏东高树广兴村（大路关）县定民俗文物石狮公',
    category: 'tw',
    tag: '屏东六堆 · 新大路关',
    caption:
      '屏东高树广兴村（新大路关）为六堆右堆重要客庄，村内建有「太原堂温家祖堂」，毗邻高树盐树村与长荣村温家伙房，守望南台湾客属宗脉。',
    source: 'Wikimedia Commons（Outlookxp，CC BY-SA 4.0）',
    villageId: 'tw-p3-pt-gs-gx',
  },
  {
    url: '/images/real/p15n-tw-liudui-zhongyici.jpg',
    title: '台湾屏东六堆忠义祠实拍（六堆温氏首垦地标）',
    category: 'tw',
    tag: '六堆义民 · 1698 年首垦',
    caption:
      '清康熙三十七年（1698）粤东客属温氏随六堆先民自屏东万丹滥滥庄起步拓垦，北入万峦二沟水形成享誉南台的「温半庄」，忠义祠长祀六堆开拓先贤。',
    source: 'Wikimedia Commons（Outlookxp，CC BY-SA 4.0）',
    villageId: 'tw-p4-pt-wd-lanlan',
  },
  {
    url: '/images/real/p15n-tw-xinpu-yiminmiao.jpg',
    title: '台湾新竹新埔褒忠亭义民庙实拍',
    category: 'tw',
    tag: '桃竹苗客庄 · 义民信仰',
    caption:
      '新竹新埔褒忠亭义民庙为桃竹苗客属温氏共同信仰中心；新埔南平里展参公派下、云南里奕标公派下及峨眉竹东温道开公后裔均深耕于此。',
    source: 'Wikimedia Commons（Outlookxp，CC BY-SA 4.0）',
    villageId: 'tw-hsq-np',
  },
  {
    url: '/images/real/p15n-tw-toufen-yongzhengong.jpg',
    title: '台湾苗栗头份田寮里合港田寮永贞宫实拍',
    category: 'tw',
    tag: '苗栗开垦 · 温殿玉尝',
    caption:
      '清乾隆十六年林、吴、温殿玉、黄、罗五姓合垦苗栗头份田寮庄，永贞宫为古田寮庄信仰核心，田寮里与民族里至今传续温殿玉公宗祠与兆旺公派下香火。',
    source: 'Wikimedia Commons（Outlookxp，CC BY-SA 4.0）',
    villageId: 'tw-ml-tl',
  },
  {
    url: '/images/real/mo-sl-tst.jpg',
    title: '澳门风顺堂区庇山耶街 · 百年慈善机构同善堂实拍',
    category: 'mo',
    tag: '濠江公益 · 温连总理',
    caption:
      '1924 年澳门同善堂新址落成后，华商绅商温连获公举为同善堂总理，并历任 1924、1927、1929、1930 年澳门中华总商会值理，印证香山—澳门温氏商贸公益渊源。',
    source: 'Wikimedia Commons（LN9267，CC BY-SA 4.0）',
    villageId: 'mo-sl-tst',
  },
  {
    url: '/images/real/p15n-mo-sanzhandeng.jpg',
    title: '澳门花王堂区新桥三盏灯（嘉路米耶圆形地）实拍',
    category: 'mo',
    tag: '澳门街区 · 新桥三盏灯',
    caption:
      '澳门半岛花王堂区新桥三盏灯为百年华人庶民商圈与东南亚归侨聚居地，数十年「温记」老字号与街坊温氏民生记忆植根于此。',
    source: 'Wikimedia Commons（Yumeto，CC BY-SA 4.0）',
    villageId: 'mo-p3-sa-wjt',
  },
];

const HMT_CHAPTERS: Array<{
  step: string;
  era: string;
  title: string;
  ancestors: string;
  summary: string;
  villageIds: string[];
}> = [
  {
    step: '第一幕',
    era: '明清至 1962 年 · 香港新界与港岛',
    title: '香江新界古祠群落：樟树滩、沙头角、狮头岭与马料水迁村史话',
    ancestors:
      '大埔樟树滩开基祖温汉杨（长房俊辉、次房俊松） · 沙头角担水坑—榕树凹—西贡温嘉琦三子（信昌、敏昌、惠昌）与温子焕 · 顺德翰林温肃',
    summary:
      '明清两代，粤东与广府客属温氏相继播迁香港新界各乡：大埔樟树滩村建有香港古物咨询委员会评定三级历史建筑（编号第 1068 号）温氏宗祠；清康熙复界后，广东归善镇隆洞温嘉琦三子由沙头角担水坑落脚，敏昌一房后迁榕树凹，惠昌一房迁西贡；粉岭狮头岭温氏宗祠「积功积德、善作善成」古风犹存；1962 年原沙田马料水村客家温氏为配合中文大学建校整村迁建粉岭马料水新村，立牌坊以继香火。',
    villageIds: [
      'hk-tp-zst',
      'hk-nt-htsk',
      'hk-nt-ysa',
      'hk-sk-hc',
      'hk-p3-nt-stl',
      'hk-p3-nt-mlsst',
      'hk-p3-hk-cw-hhsl',
    ],
  },
  {
    step: '第二幕',
    era: '清末至当代 · 澳门半岛',
    title: '濠江澳门百年街区：风顺堂同善堂总理温连与新桥三盏灯记忆',
    ancestors: '民国澳门同善堂总理兼中华总商会值理温连 · 旅澳公益实业家温能汉',
    summary:
      '香山与澳门唇齿相依，近代旅澳温氏在慈善公益与市井商贸间留下清晰档案印记：风顺堂区（圣老楞佐堂区）庇山耶街百年慈善殿堂同善堂于 1924 年新址落成之际，公举华商绅商温连出任总理，其后多届连任澳门中华总商会值理；花王堂区新桥三盏灯一带则沉淀了数十年「温记」庶民老字号的街巷记忆。澳门中山神湾同乡会有返乡活动记录，磨刀温氏宗亲联谊详情仍待核实。',
    villageIds: ['mo-sl-tst', 'mo-p3-sa-wjt', 'mo-am-mdw', 'mo-p3-nf-mrdn'],
  },
  {
    step: '第三幕',
    era: '清康熙三十七年（1698）至嘉庆 · 屏东 / 高雄 / 台南',
    title: '渡台开垦与屏东六堆「温半庄」：六堆拓荒、美浓客脉与温溶知县原碑',
    ancestors:
      '清康熙万峦开基先祖温日建 · 嘉庆台湾县知县温溶 · 梅县渡台先祖温赞宝 → 温大展',
    summary:
      '清康熙三十七年（1698），粤东温氏随六堆客家先民自屏东万丹滥滥庄开基起步，北拓万峦二沟水聚族而居，因族大人众获誉「温半庄」，温日建公派下三代复南迁佳冬万建村；乾隆至清末，梅县松口、镇平温氏接踵渡海，温赞宝父子由屏东高树盐树村转迁高雄美浓九芎林经营蓝染，高树广兴村（新大路关）亦立太原堂温家祖堂。嘉庆二十一年（1816），台湾县知县温溶在台南府城立《严禁佛头港货物分界独挑碑记》平息码头争端、护民通商，原石至今屹立南门碑林。',
    villageIds: [
      'tw-p4-pt-wd-lanlan',
      'tw-p3-pt-wl-wl',
      'tw-p3-pt-jd-wj',
      'tw-pt-ys',
      'tw-kh-jql',
      'tw-p4-kh-mn-caiwen',
      'tw-p3-pt-gs-gx',
      'tw-p4-tn-zx-futougang',
    ],
  },
  {
    step: '第四幕',
    era: '清乾隆至 1966 年 · 桃竹苗、台北与花东纵谷',
    title: '桃竹苗客庄与花东后山茶乡：峨眉「温五德」、杨梅文春公与鹿野新元昌',
    ancestors:
      '新竹峨眉道开公（温道开）→「温五德」五兄弟 · 桃园杨梅温文春 · 苗栗头份温殿玉 · 台北大源商号温送珍 · 台东鹿野茶王温增坤',
    summary:
      '北台湾与东台湾绵延着清代至今的客属拓垦链：道光十一年（1831）广东陆丰十九世祖温道开登淡水红毛港渡台，二十世「温五德」五兄弟合垦新竹峨眉赤柯山两百甲，湖光村矗立道开公纪念宗祠；桃园杨梅三湖里传陆丰温文春公派下，苗栗头份田寮里有温殿玉五姓合垦史迹，苗栗南庄出身的温送珍则在台北创立大源商号、获颁客家终身贡献奖。清光绪间客家温泰坤于台东成功成广澳建广恒发商号，1966 年新竹关西茶师温增坤复东迁台东鹿野永安村创办新元昌制茶工厂，奠基台东福鹿茶乡。',
    villageIds: [
      'tw-hsq-ckp',
      'tw-p4-hsq-em-wude',
      'tw-p3-ty-ym-sh',
      'tw-ml-tl',
      'tw-p3-ml-nz-yl',
      'tw-p3-tp-zz-twh',
      'tw-p3-hsq-gx-gzg',
      'tw-p3-tt-ly-ya',
      'tw-tt-cga',
    ],
  },
  {
    step: '第五幕',
    era: '1800 年至当代 · 粤东梅县、厦门海沧 → 印尼 / 马来西亚',
    title: '下南洋与海内外赤子情怀：雅加达垦商、马来亚辛亥烈士与槟城侨领',
    ancestors:
      '梅县松口车田温晋旺 → 温学润（印尼雅加达） · 梅县丙村温生才（马来亚霹雳） · 马来西亚槟城侨领温子开（厦门海沧温厝）',
    summary:
      '清中叶以来，粤东梅江与闽南鹭岛温氏乘红头船过番下南洋：1800 年后，梅县松口车田十四世祖温晋旺在乡兴建「兰芳书室」，复率子温学润经汕头出海赴印度尼西亚雅加达拓业，后裔续迁泰国与南洋诸埠；梅县丙村温生才早年赴新加坡、吉隆坡与马来亚霹雳矿场胶园谋生，1907 年在霹雳加入同盟会，1911 年归国献身辛亥革命，名垂广州「红花岗四烈士」；当代马来西亚槟城华社侨领、《光华日报》董事经理温子开（拿督）与印尼、马来西亚、澳门海外侨亲合资重建福建厦门海沧温厝「肇修堂」，万里归根。',
    villageIds: ['gd-mz-mx-sk-ct', 'gd-mz-mx-rh', 'gd-mz-mx-sk-dt', 'fj-xm-wc'],
  },
];

const HMT_TREE_TABS: Array<{
  key: HmtTreeKey;
  focusId: string;
  label: string;
  memberIds: string[];
}> = [
  {
    key: 'daokai',
    focusId: 'wen-daokai-tw',
    label: '新竹峨眉道开公→温五德（6人）',
    memberIds: [
      'wen-daokai-tw',
      'wen-deqing-tw',
      'wen-dejie-tw',
      'wen-dezhong-tw',
      'wen-dezhen-tw',
      'wen-derun-tw',
    ],
  },
  {
    key: 'jiaqi',
    focusId: 'wen-jiaqi-hk',
    label: '香港沙头角—榕树凹—西贡（5人）',
    memberIds: [
      'wen-jiaqi-hk',
      'wen-xinchang-hk',
      'wen-minchang-hk',
      'wen-huichang-hk',
      'wen-zihuan-hk',
    ],
  },
  {
    key: 'hanyang',
    focusId: 'wen-hanyang-hk',
    label: '香港大埔樟树滩双房（3人）',
    memberIds: ['wen-hanyang-hk', 'wen-junhui-hk', 'wen-junsong-hk'],
  },
  {
    key: 'zanbao',
    focusId: 'wen-zanbao',
    label: '梅县→屏东/美浓温赞宝父子（2人）',
    memberIds: ['wen-zanbao', 'wen-dazhan'],
  },
  {
    key: 'jinwang',
    focusId: 'wen-jinwang-sk',
    label: '松口车田→雅加达温晋旺父子（2人）',
    memberIds: ['wen-jinwang-sk', 'wen-xuerun-sk'],
  },
];

const STANDALONE_NOTABLE_CONFIG: Array<{
  id: string;
  regionTag: string;
  eraTag: string;
}> = [
  { id: 'wen-rijian-tw', regionTag: '台湾屏东 · 万峦/佳冬', eraTag: '清代渡台先祖' },
  { id: 'wen-wenchun-tw', regionTag: '台湾桃园 · 杨梅三湖', eraTag: '清代陆丰渡台' },
  { id: 'wen-songzhen-tw', regionTag: '台湾苗栗 → 台北', eraTag: '大源商号 · 客家贡献奖' },
  { id: 'wen-zengkun-tw', regionTag: '台湾新竹 → 台东鹿野', eraTag: '1966 新元昌 · 茶业之父' },
  { id: 'wen-lian-mo', regionTag: '澳门半岛 · 风顺堂区', eraTag: '1924 同善堂总理' },
  { id: 'wen-shengcai-mx', regionTag: '梅县丙村 ↔ 马来亚霹雳', eraTag: '辛亥红花岗四烈士' },
  { id: 'wen-zikai-hc', regionTag: '马来西亚槟城 ↔ 厦门海沧', eraTag: '侨领 · 捐修肇修堂' },
];

const HMT_OVERSEAS_PERSON_IDS: string[] = [
  ...HMT_TREE_TABS.flatMap((t) => t.memberIds),
  ...STANDALONE_NOTABLE_CONFIG.map((n) => n.id),
];

const CURATED_VILLAGES: Array<{
  id: string;
  group: Exclude<VillageFilterTab, 'all'>;
  groupLabel: string;
}> = [
  // 香港（6处）
  { id: 'hk-tp-zst', group: 'hk', groupLabel: '香港新界' },
  { id: 'hk-p3-nt-stl', group: 'hk', groupLabel: '香港新界' },
  { id: 'hk-p3-nt-mlsst', group: 'hk', groupLabel: '香港新界' },
  { id: 'hk-nt-htsk', group: 'hk', groupLabel: '香港新界' },
  { id: 'hk-sk-hc', group: 'hk', groupLabel: '香港新界' },
  { id: 'hk-p3-hk-cw-hhsl', group: 'hk', groupLabel: '香港港岛' },
  // 台湾（9处）
  { id: 'tw-p4-tn-zx-futougang', group: 'tw', groupLabel: '台湾台南' },
  { id: 'tw-p3-tt-ly-ya', group: 'tw', groupLabel: '台湾台东' },
  { id: 'tw-tt-cga', group: 'tw', groupLabel: '台湾台东' },
  { id: 'tw-p4-kh-mn-caiwen', group: 'tw', groupLabel: '台湾高雄' },
  { id: 'tw-p3-pt-gs-gx', group: 'tw', groupLabel: '台湾屏东' },
  { id: 'tw-p4-pt-wd-lanlan', group: 'tw', groupLabel: '台湾屏东' },
  { id: 'tw-p3-pt-wl-wl', group: 'tw', groupLabel: '台湾屏东' },
  { id: 'tw-hsq-ckp', group: 'tw', groupLabel: '台湾新竹' },
  { id: 'tw-ml-tl', group: 'tw', groupLabel: '台湾苗栗' },
  // 澳门（3处）
  { id: 'mo-sl-tst', group: 'mo', groupLabel: '澳门风顺堂' },
  { id: 'mo-p3-sa-wjt', group: 'mo', groupLabel: '澳门花王堂' },
  { id: 'mo-am-mdw', group: 'mo', groupLabel: '澳门半岛' },
  // 粤闽侨乡（5处）
  { id: 'gd-mz-mx-sk-ct', group: 'qiaoxiang', groupLabel: '粤东侨乡' },
  { id: 'gd-mz-mx-rh', group: 'qiaoxiang', groupLabel: '粤东侨乡' },
  { id: 'gd-mz-mx-sk-dt', group: 'qiaoxiang', groupLabel: '粤东侨乡' },
  { id: 'fj-xm-wc', group: 'qiaoxiang', groupLabel: '闽南侨乡' },
  { id: 'gd-sz-ft-sw', group: 'qiaoxiang', groupLabel: '深港同脉' },
];

function getFirstRealPhotoUrl(v: Village): string | null {
  for (const img of v.images || []) {
    if (img.url && img.url.startsWith('/images/real/')) {
      return img.url;
    }
  }
  return null;
}

export const HmtOverseasSpecialPage: React.FC = () => {
  const { villages, openContribution } = useApp();
  const [treeFocusId, setTreeFocusId] = useState<string>('wen-daokai-tw');
  const [galleryTab, setGalleryTab] = useState<GalleryCategory>('all');
  const [villageTab, setVillageTab] = useState<VillageFilterTab>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const activeSection = useScrollSpy([
    'hmt-hero',
    'hmt-chapters',
    'hmt-gallery',
    'hmt-family',
    'hmt-villages',
  ]);

  useDocumentMeta({
    title: '跨海越洋 · 港澳台温氏古祠与海外华侨脉络特展',
    description:
      '全景呈现香港新界大埔樟树滩与粉岭狮头岭古祠、澳门同善堂温连与三盏灯百年街区、台湾屏东六堆「温半庄」、台南清嘉庆温溶知县原碑、台东鹿野新元昌茶庄与梅县海沧下南洋侨脉。',
    canonicalPath: '/special/hmt-overseas',
  });

  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);
  const villageNameById = useMemo(
    () => new Map(villages.map((v) => [v.id, v.name])),
    [villages]
  );

  // 动态计算港澳台实时收录数、真实实拍数与实证先祖数
  const hmtStats = useMemo(() => {
    let hkCount = 0;
    let moCount = 0;
    let twCount = 0;
    const hkPhotos = new Set<string>();
    const moPhotos = new Set<string>();
    const twPhotos = new Set<string>();

    for (const v of villages) {
      const prov = v.regionPath?.[0] || '';
      const isHk = prov.includes('香港') || v.id.startsWith('hk-');
      const isMo = prov.includes('澳门') || v.id.startsWith('mo-');
      const isTw = prov.includes('台湾') || v.id.startsWith('tw-');
      if (!isHk && !isMo && !isTw) continue;

      if (isHk) hkCount += 1;
      else if (isMo) moCount += 1;
      else if (isTw) twCount += 1;

      for (const img of v.images || []) {
        if (img.url && img.url.startsWith('/images/real/')) {
          if (isHk) hkPhotos.add(img.url);
          else if (isMo) moPhotos.add(img.url);
          else if (isTw) twPhotos.add(img.url);
        }
      }
    }

    const totalVillages = hkCount + moCount + twCount;
    const totalRealPhotos = hkPhotos.size + moPhotos.size + twPhotos.size;
    const personIdSet = new Set(familyData.people.map((p) => p.id));
    const verifiedAncestors = HMT_OVERSEAS_PERSON_IDS.filter((id) => personIdSet.has(id)).length;

    return {
      hkCount: hkCount || 29,
      moCount: moCount || 4,
      twCount: twCount || 107,
      totalVillages: totalVillages || 140,
      hkPhotoCount: hkPhotos.size || 17,
      moPhotoCount: moPhotos.size || 2,
      twPhotoCount: twPhotos.size || 13,
      totalRealPhotos: totalRealPhotos || 32,
      verifiedAncestors,
    };
  }, [villages]);

  const peopleById = useMemo(
    () => new Map(familyData.people.map((p) => [p.id, p])),
    []
  );

  const focusedPerson = useMemo(
    () => peopleById.get(treeFocusId) || peopleById.get('wen-daokai-tw') || familyData.people[0],
    [peopleById, treeFocusId]
  );
  const focusedVillage = focusedPerson ? villageById.get(focusedPerson.villageId) : undefined;

  const activeTreeTab = useMemo<HmtTreeKey>(() => {
    const matched = HMT_TREE_TABS.find((t) => t.memberIds.includes(treeFocusId));
    return matched ? matched.key : 'daokai';
  }, [treeFocusId]);

  const standaloneNotables = useMemo(
    () =>
      STANDALONE_NOTABLE_CONFIG.map((cfg) => ({
        ...cfg,
        person: peopleById.get(cfg.id),
      })).filter((item): item is typeof item & { person: NonNullable<typeof item.person> } =>
        Boolean(item.person)
      ),
    [peopleById]
  );

  const filteredGallery = useMemo(
    () =>
      galleryTab === 'all'
        ? HMT_GALLERY
        : HMT_GALLERY.filter((item) => item.category === galleryTab),
    [galleryTab]
  );

  const galleryCounts = useMemo(
    () => ({
      all: HMT_GALLERY.length,
      hk: HMT_GALLERY.filter((g) => g.category === 'hk').length,
      tw: HMT_GALLERY.filter((g) => g.category === 'tw').length,
      mo: HMT_GALLERY.filter((g) => g.category === 'mo').length,
    }),
    []
  );

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      filteredGallery.map((item) => ({
        url: item.url,
        title: item.title,
        caption: item.caption,
        badgeText: item.tag,
        badgeTone: item.category === 'tw' ? 'emerald' : 'accent',
        source: item.source,
        villages: [
          {
            id: item.villageId,
            label: villageNameById.get(item.villageId) || '对应村档',
          },
        ],
      })),
    [filteredGallery, villageNameById]
  );

  const resolvedCuratedVillages = useMemo(
    () =>
      CURATED_VILLAGES.map((entry) => ({
        ...entry,
        village: villageById.get(entry.id),
      })).filter((item): item is typeof item & { village: Village } => Boolean(item.village)),
    [villageById]
  );

  const filteredVillages = useMemo(
    () =>
      villageTab === 'all'
        ? resolvedCuratedVillages
        : resolvedCuratedVillages.filter((item) => item.group === villageTab),
    [resolvedCuratedVillages, villageTab]
  );

  const villageTabCounts = useMemo(
    () => ({
      all: resolvedCuratedVillages.length,
      hk: resolvedCuratedVillages.filter((v) => v.group === 'hk').length,
      tw: resolvedCuratedVillages.filter((v) => v.group === 'tw').length,
      mo: resolvedCuratedVillages.filter((v) => v.group === 'mo').length,
      qiaoxiang: resolvedCuratedVillages.filter((v) => v.group === 'qiaoxiang').length,
    }),
    [resolvedCuratedVillages]
  );

  const openHeroPhoto = (url: string) => {
    setGalleryTab('all');
    const idx = HMT_GALLERY.findIndex((g) => g.url === url);
    if (idx >= 0) setLightboxIdx(idx);
  };

  return (
    <div className="pb-14">
      {/* 01 Hero 展厅导言（Han 云纹/青瓷展厅 + 檀木装裱双拼展品） */}
      <section
        id="hmt-hero"
        className="anchor-section wen-hero-atmosphere border-b border-borderc"
      >
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <PrintChronicleSheetHeader
            title="跨海越洋 · 港澳台温氏古祠与海外华侨脉络特展"
            region="香港新界 · 澳门半岛 · 台湾屏东六堆 / 桃竹苗 / 台南 / 台东 · 粤闽侨乡与南洋"
            subtitle="香江三级历史建筑古祠 · 台南清嘉庆温溶原碑 · 台东鹿野新元昌茶厂 · 五大跨海实证世系树"
            eyebrow="中华温氏村落志 · 数字特展典藏印本"
          />
          <SpecialExhibitionNav current="hmt-overseas" badgeText="数字特展 · 第五展" />

          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-2xs font-medium text-accent shadow-sm">
                <Globe2 className="h-3.5 w-3.5 shrink-0" />
                <span>香江古祠 · 濠江百年街区 · 渡台开垦 · 下南洋赤子</span>
              </div>

              <h1 className="mt-3.5 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl">
                跨海越洋 · 港澳台温氏古祠与海外华侨脉络特展
                <span
                  className="han-stamp han-stamp-square han-stamp-sm ml-2.5 hidden align-middle sm:inline-grid"
                  aria-hidden="true"
                >
                  侨脉
                </span>
              </h1>
              <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-10 bg-accent" />
                <span className="h-[1px] w-20 bg-borderc" />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                自明清以降，粤东与闽南太原堂温氏扬帆跨海：在香港新界留下<strong>樟树滩</strong>与<strong>狮头岭</strong>百年古祠、在澳门半岛写下<strong>同善堂总理温连</strong>与<strong>新桥三盏灯</strong>商贸公益记忆、在台湾岛内开辟<strong>屏东六堆「温半庄」</strong>、<strong>新竹峨眉「温五德」</strong>与<strong>台东鹿野新元昌茶乡</strong>，更远渡<strong>雅加达、马来亚霹雳与槟城</strong>，绵延四海同宗的血脉与家国情怀。
              </p>

              {/* 港澳台实时统计碑帖栏 */}
              <div className="wen-stele-bar mt-5 grid grid-cols-2 divide-x divide-y divide-borderc/80 overflow-hidden rounded-lg sm:grid-cols-4 sm:divide-y-0">
                {[
                  {
                    numeral: '壹',
                    num: String(hmtStats.hkCount),
                    unit: '处',
                    label: '香港古祠村落',
                    sub: `${hmtStats.hkPhotoCount} 幅实拍`,
                  },
                  {
                    numeral: '贰',
                    num: String(hmtStats.twCount),
                    unit: '处',
                    label: '台湾客庄聚落',
                    sub: `${hmtStats.twPhotoCount} 幅实拍`,
                  },
                  {
                    numeral: '叁',
                    num: String(hmtStats.moCount),
                    unit: '处',
                    label: '澳门百年史迹',
                    sub: `${hmtStats.moPhotoCount} 幅实拍`,
                  },
                  {
                    numeral: '肆',
                    num: String(hmtStats.verifiedAncestors),
                    unit: '位',
                    label: '跨海实证先祖',
                    sub: `共 ${hmtStats.totalRealPhotos} 幅实拍`,
                  },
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
                    <div className="mt-1 text-2xs text-ink-muted">{stat.sub}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href="#hmt-family"
                  className="wen-seal-cta inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition sm:text-sm"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span>浏览五大跨海世系树</span>
                </a>
                <a
                  href="#hmt-gallery"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
                >
                  <Camera className="h-4 w-4 shrink-0 text-accent" />
                  <span>高清品读 {HMT_GALLERY.length} 幅实拍原件</span>
                </a>
                <PrintButton label="打印 / 导出 PDF" />
              </div>
            </div>

            {/* 双拼港澳台文物古祠封面（Han 檀木鎏金装裱画框） */}
            <div className="min-w-0 lg:col-span-6">
              <div className="wen-museum-frame grid grid-cols-2 gap-2.5 overflow-hidden rounded-xl">
                <button
                  type="button"
                  onClick={() => openHeroPhoto('/images/real/hk-tp-zst.jpg')}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src={getCardThumbUrl('/images/real/hk-tp-zst.jpg')}
                    alt="香港大埔樟树滩村温氏宗祠实拍"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">香港三级历史建筑 · 编号 1068</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">
                      大埔樟树滩温氏宗祠
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => openHeroPhoto('/images/real/p15n-tw-futougang-wenrong-stele.jpg')}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src={getCardThumbUrl('/images/real/p15n-tw-futougang-wenrong-stele.jpg')}
                    alt="台南清嘉庆台湾县知县温溶立严禁佛头港货物分界独挑碑记原碑"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">台南南门碑林 · 嘉庆二十一年</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">
                      台湾县知县温溶原碑
                    </div>
                  </div>
                </button>
              </div>
              <p className="mt-2 px-1 text-center text-2xs text-ink-muted">
                港澳台共收录 {hmtStats.totalVillages} 处村落古祠与 {hmtStats.totalRealPhotos} 幅高清实拍 · 点击展图进入灯箱细览原图
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 吸顶子导航条 */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
            {[
              { id: 'hmt-hero', href: '#hmt-hero', label: '01 展厅导言' },
              { id: 'hmt-chapters', href: '#hmt-chapters', label: '02 五大跨海史话' },
              {
                id: 'hmt-gallery',
                href: '#hmt-gallery',
                label: `03 实拍画廊（${HMT_GALLERY.length}幅）`,
              },
              { id: 'hmt-family', href: '#hmt-family', label: '04 世系树与侨贤录' },
              {
                id: 'hmt-villages',
                href: '#hmt-villages',
                label: `05 代表村落（${resolvedCuratedVillages.length}处）`,
              },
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
                region: '香港 / 澳门 / 台湾 / 海外华侨宗亲',
              })
            }
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white md:inline-flex"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
            <span>补充港澳台 / 侨乡史料</span>
          </button>
        </div>
      </div>

      {/* 02 五大跨海播迁史话章节 */}
      <section
        id="hmt-chapters"
        className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第一展厅 · 五大跨海播迁史话
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              从香江古祠、濠江街区到宝岛拓垦与下南洋赤子路
            </h2>
          </div>
          <span className="text-xs text-ink-muted">
            严格依据香港古迹档案、澳门同善堂史料、台湾客委会文献与粤闽方志编纂
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {HMT_CHAPTERS.map((chap, idx) => (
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
                      .filter((v): v is Village => Boolean(v))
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

      {/* 03 港澳台宗祠与文物原件实拍画廊 */}
      <section
        id="hmt-gallery"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第二展厅 · 港澳台宗祠与文物原件实拍画廊
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              香江古祠、台湾碑刻客庄与澳门街区精选实拍（{HMT_GALLERY.length} 幅）
            </h2>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-surface p-1 text-xs">
            {(
              [
                { id: 'all', label: `全部（${galleryCounts.all}）` },
                { id: 'hk', label: `香港新界古祠（${galleryCounts.hk}）` },
                { id: 'tw', label: `台湾碑刻客庄（${galleryCounts.tw}）` },
                { id: 'mo', label: `澳门历史街区（${galleryCounts.mo}）` },
              ] as Array<{ id: GalleryCategory; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGalleryTab(t.id);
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
                  src={getCardThumbUrl(item.url)}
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
                  <Link
                    to={`/villages/${item.villageId}`}
                    className="shrink-0 font-semibold text-accent hover:underline"
                  >
                    对应村档 →
                  </Link>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {/* 04 交互式实证先祖世系树 + 港澳台侨贤录 */}
      <section
        id="hmt-family"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                第三展厅 · 实证世系树与港澳台侨贤录
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                五大跨海确凿连通世系树（共 18 位实证父子兄弟节点）
              </h2>
            </div>

            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-borderc bg-canvas p-1 text-xs">
              {HMT_TREE_TABS.map((t) => (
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
              <div className="mt-2 flex items-center gap-1.5 text-2xs text-ink-muted">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>
                  出处：{focusedPerson.source} · {focusedPerson.status}
                </span>
              </div>
            </div>
          )}

          {/* 独立实证港澳台与海外先贤录 */}
          <div className="mt-6 border-t border-borderc pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 shrink-0 text-accent" />
                <h3 className="font-serif text-base font-bold text-ink sm:text-lg">
                  港澳台与南洋海外实证先贤录（{standaloneNotables.length} 位）
                </h3>
              </div>
              <span className="text-2xs text-ink-muted">
                以下先贤均为本库已核原文独立人物，绝不强行跨代拉线拼接
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {standaloneNotables.map(({ person, regionTag, eraTag }) => {
                const v = villageById.get(person.villageId);
                return (
                  <article
                    key={person.id}
                    className="flex flex-col justify-between rounded-xl border border-borderc bg-canvas/75 p-4 transition hover:border-accent/60"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-semibold text-accent">
                          {regionTag}
                        </span>
                        <span className="text-2xs text-ink-muted">{eraTag}</span>
                      </div>
                      <h4 className="mt-2 font-serif text-base font-bold text-ink">
                        {person.name}
                      </h4>
                      {person.role && (
                        <p className="mt-0.5 text-xs font-medium text-accent">{person.role}</p>
                      )}
                      <p className="mt-2 line-clamp-4 break-words text-xs leading-relaxed text-ink-muted">
                        {person.note}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/60 pt-2 text-2xs">
                      <span className="truncate text-ink-muted">{person.source}</span>
                      {v && (
                        <Link
                          to={`/villages/${v.id}`}
                          className="shrink-0 font-semibold text-accent hover:underline"
                        >
                          查看村档 →
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 05 港澳台与粤闽侨乡代表村落名录 */}
      <section
        id="hmt-villages"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第四展厅 · 港澳台与粤闽侨乡代表村落名录
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              精选 {resolvedCuratedVillages.length} 处高覆盖代表村落与古祠档案
            </h2>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-surface p-1 text-xs">
            {(
              [
                { id: 'all', label: `全部（${villageTabCounts.all}）` },
                { id: 'hk', label: `香港（${villageTabCounts.hk}）` },
                { id: 'tw', label: `台湾（${villageTabCounts.tw}）` },
                { id: 'mo', label: `澳门（${villageTabCounts.mo}）` },
                { id: 'qiaoxiang', label: `粤闽侨乡（${villageTabCounts.qiaoxiang}）` },
              ] as Array<{ id: VillageFilterTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setVillageTab(t.id)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  villageTab === t.id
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
          {filteredVillages.map(({ village: v, groupLabel }) => {
            const realCover = getFirstRealPhotoUrl(v);
            return (
              <Link
                key={v.id}
                to={`/villages/${v.id}`}
                className="exhibit-card group flex min-w-0 flex-col overflow-hidden rounded-2xl transition hover:border-accent hover:shadow-sm"
              >
                {realCover && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-muted">
                    <img
                      src={getCardThumbUrl(realCover)}
                      alt={v.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-black/65 px-2 py-0.5 text-2xs font-semibold text-white backdrop-blur-sm">
                      {groupLabel} · 实拍
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div className="min-w-0">
                    {!realCover && (
                      <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-2xs font-semibold text-accent">
                        <Landmark className="h-3 w-3 shrink-0" />
                        <span>{groupLabel}</span>
                      </div>
                    )}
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

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/60 pt-2 text-2xs">
                    <span className="truncate text-ink-muted">
                      {v.ancestralHall?.shrineName || v.lineage?.founder || '查看完整考证'}
                    </span>
                    <span className="shrink-0 font-semibold text-accent">进入档案 →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* 全国名录直达筛选条 */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borderc bg-surface p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-ink">
            <Compass className="h-4 w-4 shrink-0 text-accent" />
            <span>
              进入全国村落总名录查看全部 {hmtStats.totalVillages} 处港澳台温氏聚落：
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { label: `香港全部（${hmtStats.hkCount}）`, prov: '香港特别行政区' },
              { label: `台湾全部（${hmtStats.twCount}）`, prov: '台湾省' },
              { label: `澳门全部（${hmtStats.moCount}）`, prov: '澳门特别行政区' },
            ].map((link) => (
              <Link
                key={link.prov}
                to={`/villages?province=${encodeURIComponent(link.prov)}`}
                className="inline-flex items-center gap-1 rounded-full border border-borderc bg-canvas px-3 py-1 font-semibold text-ink transition hover:border-accent hover:text-accent"
              >
                <span>{link.label}</span>
                <ArrowRight className="h-3 w-3 shrink-0" />
              </Link>
            ))}
          </div>
        </div>

        {/* 宗亲补料与姊妹特展联动 */}
        <div className="mt-6 rounded-2xl border border-accent/25 bg-accent-soft/45 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>四海温氏共建 · 欢迎港澳台与海外华侨宗亲补充史料</span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                您的家族来自香港新界、澳门、台湾或东南亚欧美侨社？
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                欢迎提交宗祠牌匾实拍、老族谱世系页、渡台或下南洋口述记录，经核实出处后将永久入档并标注提供者署名。亦可回溯赣闽粤客家祖地特展寻根溯源。
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  openContribution({
                    mode: 'photo_genealogy',
                    region: '香港 / 澳门 / 台湾 / 海外华侨',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>提交港澳台 / 侨亲线索</span>
              </button>
              <Link
                to="/special/hakka-shicheng"
                className="inline-flex items-center gap-1.5 rounded-xl border border-borderc bg-canvas px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent sm:text-sm"
              >
                <span>回溯赣闽粤客家祖地 →</span>
              </Link>
            </div>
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
