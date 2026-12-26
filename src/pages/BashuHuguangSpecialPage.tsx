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
  ShieldCheck,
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
import peopleDb from '../../data/people/people.json';

const familyData = peopleDb as Family;

const BASHU_HUGUANG_PROVINCES = ['四川省', '重庆市', '湖南省', '湖北省'] as const;
type RegionProvince = (typeof BASHU_HUGUANG_PROVINCES)[number];
type ProvinceFilter = 'all' | RegionProvince;

interface BashuArtifact {
  url: string;
  title: string;
  category: 'document' | 'heritage';
  tag: string;
  province: RegionProvince;
  caption: string;
  source: string;
  villageId: string;
}

const BASHU_GALLERY: BashuArtifact[] = [
  {
    url: '/images/real/p15s-sc-xindu-xianzhi.jpg',
    title: '清代《新都县志》卷一刻本古籍原件书影',
    category: 'document',
    tag: '古籍方志 · 四川新都',
    province: '四川省',
    caption:
      '清代张奉书、张怀洵纂修《新都县志》刻本原件书影，与民国十二年十卷石印本《温氏馀庆祠族谱》互证康熙间江西长宁温文英入川新都、举人温玉声科举世家脉络。',
    source: 'Wikimedia Commons（（清）张奉书、张怀洵，Public domain）',
    villageId: 'sc-p4-cd-xd-gh',
  },
  {
    url: '/images/real/p15s-cq-hechuan-xianzhi.jpg',
    title: '民国十年（1921）《民国新修合川县志》原件题名页书影',
    category: 'document',
    tag: '古籍方志 · 重庆合川',
    province: '重庆市',
    caption:
      '张森楷总纂《民国新修合川县志》原件书影。卷九《士族上》实录合川草街温家村始迁祖温加祥自湖南郴州桂阳入川插业大足、旋迁合州摊子磡之清晰迁徙链。',
    source: 'Wikimedia Commons（郑贤书修、张森楷纂，Public domain）',
    villageId: 'cq-hc-cj-wjc',
  },
  {
    url: '/images/real/p15s-sc-quxian-hanque.jpg',
    title: '1914 年谢阁兰摄 · 四川达州渠县土溪镇汉阙及石刻原版实拍',
    category: 'heritage',
    tag: '百年原版 · 四川渠县',
    province: '四川省',
    caption:
      '全国重点文物保护单位渠县汉阙 1914 年法国汉学家谢阁兰（Victor Segalen）历史玻璃底片原版实拍，与原三面村温氏祠堂（今并入天井村）同属土溪镇千年古邑。',
    source: 'Wikimedia Commons（Victor Segalen, Public domain）',
    villageId: 'sc-dz-qx-tj',
  },
  {
    url: '/images/real/p15s-cq-hechuan-diaoyucheng.jpg',
    title: '重庆合川钓鱼城遗址 ·「钓鱼城不破」历史摩崖石刻实拍',
    category: 'heritage',
    tag: '国保石刻 · 重庆合川',
    province: '重庆市',
    caption:
      '全国重点文物保护单位钓鱼城摩崖石刻。民国《新修合川县志》双卷实录清康熙二十三年（1684）署合州事通判温恂重修合州学宫大成殿与两庑之治绩。',
    source: 'Wikimedia Commons（Siyuwj, CC BY-SA 4.0）',
    villageId: 'cq-p4-hc-njs-wx',
  },
  {
    url: '/images/real/p15s-sc-qianwei-wenmiao.jpg',
    title: '四川乐山犍为县 · 犍为文庙明清古建筑群实拍',
    category: 'heritage',
    tag: '国保古建 · 四川犍为',
    province: '四川省',
    caption:
      '全国重点文物保护单位犍为文庙。2024 年 10 月犍为温氏后人温文华向县方志办无偿捐赠 11 卷 388 页《温氏族谱》，与清咸丰九年资中《温氏族谱》互证粤东五华贵和公支迁犍源流。',
    source: 'Wikimedia Commons（Nyx Ning, CC BY-SA 3.0）',
    villageId: 'sc-p3-ls-qw-wszp',
  },
  {
    url: '/images/real/p15s-sc-fushun-wenmiao.jpg',
    title: '四川自贡富顺县 · 富顺文庙泮池龙桥与棂星门实拍',
    category: 'heritage',
    tag: '国保古建 · 四川富顺',
    province: '四川省',
    caption:
      '全国重点文物保护单位富顺文庙，沱江下游「才子之乡」千年县学地标。《富顺县志》选举志确载明天启元年（1621）辛酉科举人温调元及清代温氏节孝坊。',
    source: 'Wikimedia Commons（Zhangzhugang, CC BY-SA 3.0）',
    villageId: 'sc-p4-zg-fs-fs',
  },
  {
    url: '/images/real/p15s-hn-qiyang-wuxibeilin.jpg',
    title: '湖南永州祁阳浯溪碑林 · 唐大历二年元结《浯溪铭》摩崖石刻',
    category: 'heritage',
    tag: '国保碑林 · 湖南祁阳',
    province: '湖南省',
    caption:
      '全国重点文物保护单位浯溪碑林唐代元结撰《浯溪铭》摩崖石刻原迹，与湘南祁阳白水镇温村（因温家山得名）同属千年湘水文化重镇。',
    source: 'Wikimedia Commons（松照庵, CC BY-SA 4.0）',
    villageId: 'hn-p3-yz-qy-baishui-wencun',
  },
  {
    url: '/images/real/p15s-hb-danjiangkou-zixiaogong.jpg',
    title: '湖北十堰丹江口 · 武当山明代紫霄宫古建筑群实拍',
    category: 'heritage',
    tag: '世界遗产 · 湖北武当',
    province: '湖北省',
    caption:
      '世界文化遗产武当山明代紫霄宫古建筑群，展现鄂西北汉水上游丹江口蒿坪镇温家坪与武当山五龙景区温家洞所在古均州文保风貌。',
    source: 'Wikimedia Commons（liuzr99, CC BY-SA 2.0）',
    villageId: 'hb-p3-sy-danjiangkou-haoping-wenjiaping',
  },
  {
    url: '/images/real/p15s-hb-huanggang-qingyunta.jpg',
    title: '湖北黄冈黄州区 · 安国寺古建与明代青云塔实拍',
    category: 'heritage',
    tag: '省保古塔 · 湖北黄冈',
    province: '湖北省',
    caption:
      '湖北省文物保护单位黄州安国寺与明代青云塔，见证古黄州府黄冈县历史风貌——明永乐初江西余干温国献始迁黄冈石屋山，开启鄂东清河堂温氏六百年大宗。',
    source: 'Wikimedia Commons（そらみみ, CC BY-SA 4.0）',
    villageId: 'hb-p4-hg-hz-shiwushan-xiyanjiatian',
  },
  {
    url: '/images/real/p15s-cq-jiangjin-zhongshan.jpg',
    title: '重庆江津区 · 中山古镇明清滨河吊脚楼古建群实拍',
    category: 'heritage',
    tag: '历史名镇 · 重庆江津',
    province: '重庆市',
    caption:
      '中国历史文化名镇江津中山古镇。《光绪江津县志》详载乡贤温和、进士温德宣及康熙十三年重庆府通判温恂于江津倾赀助饷之巴渝仕宦文脉。',
    source: 'Wikimedia Commons（Chen Hualin, CC BY-SA 3.0）',
    villageId: 'cq-p4-jj-jj-wh',
  },
  {
    url: '/images/real/p15s-cq-fengjie-baidicheng.jpg',
    title: '重庆奉节县 · 白帝城白帝庙传统彩绘牌楼实拍',
    category: 'heritage',
    tag: '三峡入川 · 重庆奉节',
    province: '重庆市',
    caption:
      '全国重点文物保护单位白帝城。渝东温氏文史明载湖北麻城温氏清初溯长江三峡入川，首迁奉节永安落脚，康熙间再迁云阳盘石及人和温家祠堂。',
    source: 'Wikimedia Commons（Liuxingy, CC BY-SA 4.0）',
    villageId: 'cq-p3-fj-ya-ws',
  },
  {
    url: '/images/real/p15s-hn-hengshan-nanyuedamiao.jpg',
    title: '湖南衡阳衡山 · 南岳大庙明清古建筑殿宇实拍',
    category: 'heritage',
    tag: '湖湘古刹 · 湖南衡山',
    province: '湖南省',
    caption:
      '全国重点文物保护单位衡山南岳大庙。清乾隆、同治、宣统三版《衡山温氏族谱》（太原堂）确载北宋温可久十二世孙温嗣良明洪武间自江西泰和迁衡山前山湘东。',
    source: 'Wikimedia Commons（Huangdan2060, CC0）',
    villageId: 'hn-hy-hs-qianshan-xiangdong',
  },
];

interface ChapterItem {
  step: string;
  era: string;
  title: string;
  ancestors: string;
  summary: string;
  highlightNote?: {
    label: string;
    content: string;
  };
  villageIds: string[];
}

const BASHU_CHAPTERS: ChapterItem[] = [
  {
    step: '第一幕',
    era: '明永乐初（约 1403 年）至今 · 鄂东',
    title: '鄂东清河堂：余干迁黄冈石屋山、关山寨三大房与麻城沙河',
    ancestors:
      '一世温国献 · 三世温天才 · 四世温心若（上分）、温心衡（中分）、温心泰（下分）',
    summary:
      '黄冈清河堂谱目记载，明永乐初温国献由江西余干迁往旧黄冈县。后人迁至关山寨。1991年目录以温国献为一世，列温天才三子为四世。十一世温嘉乐迁麻邑沙河，尚未确认对应今天的龙池桥街道沙河村。',
    highlightNote: {
      label: '关山寨的两种湾名',
      content:
        '1991年谱目写温家凹，2013年谱目写温家大湾。今天新洲区凤凰镇关圣寨村有温家凹湾，仍需对读旧宅图与地籍才能确认两处是否同址。',
    },
    villageIds: [
      'hb-p4-hg-hz-shiwushan-xiyanjiatian',
      'hb-hg-tf-guanshanzhai-wenjiadawan',
      'hb-hg-mc-longchiqiao-shahe',
      'hb-p3-jz-jiangling-wenjiapu',
    ],
  },
  {
    step: '第二幕',
    era: '明洪武至清顺治 · 湖广湘楚',
    title: '湖广湘楚大宗：衡山、湘乡巴江、资兴东冲、浏阳与祁阳浯溪文脉',
    ancestors:
      '明洪武衡山温嗣良 · 清顺治湘乡巴江温惟禄 · 明隆庆资兴东冲温臣逊 → 温甫鼐 · 梅县迁浏阳温景玉 → 温振彩',
    summary:
      '明清两代，江西泰和、赣南石城、闽西上杭与粤东梅县温氏多路入湘：明洪武间江西泰和十二世温嗣良迁衡山前山湘东；明隆庆间石城温清二十二世温臣逊迁郴州资兴南门东冲，其子温甫鼐衍六都朱坪；清顺治二年（1645）福建上杭温惟禄迁湘乡栗山巴江，形成独特的「上湘巴江温杨氏」合宗祖祠；金龟山房谱述称温景玉之子温振彩由梅县迁入浏阳张坊，仍待核原谱。南岭北麓的郴州桂阳成为清代迁渝合川之铁证祖源地，永州祁阳白水温村（温家山）亦与唐元结《浯溪铭》碑林共沐湘楚文风。',
    villageIds: [
      'hn-hy-hs-qianshan-xiangdong',
      'hn-p4-xt-xx-lishan-bajiang',
      'hn-cz-zy-ziyong-wenshi',
      'hn-cs-ly-zhangfang-jinguishan',
      'hn-p3-cz-gy-guiyang-wenshi',
      'hn-p3-yz-qy-baishui-wencun',
    ],
  },
  {
    step: '第三幕',
    era: '南宋嘉泰至明末 · 巴蜀望族',
    title: '巴蜀宋明望族：广安进士、华阳五世尚书家门与富顺举人',
    ancestors:
      '南宋广安进士温次开 · 明成都华阳五世：温子成 → 温良 → 温彦中 → 温琮（布政使）/ 温玺（参议）→ 礼部尚书温仁和 · 富顺举人温调元',
    summary:
      '早于「湖广填四川」数百年，巴蜀本土即有科第显赫的温氏衣冠望族：南宋嘉泰二年（1202）《广安州新志》确载广安进士温次开；明初四川遂宁知州温子成落籍成都华阳，开创五世蝉联的科举世家——曾孙温琮（天顺八年进士、福建左布政使，巡按云南威震权宦号「温太岁」）、温玺（成化十七年进士、河南右参议）与玄孙温仁和（弘治十五年进士、礼部尚书兼翰林院学士、谥文恪）见载《明史》与夏言墓志铭；沱江下游富顺县则有明天启元年（1621）举人温调元，与古眉州东坡宋明文脉并耀巴蜀。',
    villageIds: [
      'sc-p4-ga-gaq-nh',
      'sc-p3-cd-hy-ws',
      'sc-p4-zg-fs-fs',
      'sc-p4-ms-dp-th',
    ],
  },
  {
    step: '第四幕',
    era: '清康熙至清末 · 湖广填四川与粤客入川',
    title: '湖广填四川与粤客入川：川西余庆祠、犍为族谱与渝东川南诸大支',
    ancestors:
      '江西长宁迁新都温文英 · 五华贵和公支资中温德基 · 湖南桂阳迁合川温加祥 · 康熙名宦温恂 · 梁平温友湓 → 温于濬',
    summary:
      '清初「湖广填四川」大迁徙重塑巴蜀宗族版图：江西长宁温文英康熙间迁成都新都与青白江弥牟建余庆祠，十卷《温氏馀庆祠族谱》与《新都县志》举人温玉声互为佐证；粤东五华贵和公后裔大举入川，清咸丰九年资中温德基主修族谱，与 2024 年乐山犍为方志办获赠 11 卷 388 页《温氏族谱》、成都洛带客家重镇及泸州「豫记温永盛」古窖共绘粤客入川图景；重庆一带则汇聚湖南桂阳温加祥迁合川草街、康熙通判温恂重修合州学宫与助饷江津、湖北麻城温氏经奉节永安入云阳人和建「太原世泽」祠堂，以及达州渠县土溪、重庆梁平贞寿之门坊诸支。',
    villageIds: [
      'sc-p4-cd-xd-gh',
      'sc-cd-hx',
      'sc-p3-ls-qw-wszp',
      'sc-nj-zz-gtb',
      'cq-hc-cj-wjc',
      'cq-p4-hc-njs-wx',
      'cq-p4-jj-jj-wh',
      'cq-yy-rh-wjc',
      'cq-p3-fj-ya-ws',
      'sc-dz-qx-tj',
      'cq-p3-lp-ls-wyl',
      'sc-p4-cd-lq-ld',
    ],
  },
  {
    step: '第五幕',
    era: '晚清辛亥至当代 · 家国风骨',
    title: '近代家国风骨：黔江辛亥义士温朝钟与川渝湘鄂多元宗族记忆',
    ancestors: '辛亥先驱重庆黔江温朝钟（1878—1911） · 抗战记忆与当代川渝湘鄂温氏聚落',
    summary:
      '近代民族危亡之际，巴蜀湖广温氏屡现忠烈风骨：川鄂交界武陵山区土家族志士温朝钟（号果斋）1909 年于重庆黔江小南海朝阳寺岛创建反清武装「铁血英雄会」，1911 年初起义殉难，小南海大路社区「温朝钟墓」现为重庆市不可移动革命文物；抗战烽火中，湖南芷江北街温家大院毁于日军轰炸，湖北恩施南门温家沟铭刻战时鄂西记忆；而成都郫都西园原红光社温家院子、泸州营沟头「豫记温永盛」国保老窖池及重庆南纪门十八梯「金陵温氏」回族世家，共同展现巴蜀湖广温氏多元共生、薪火不绝的当代风貌。',
    villageIds: [
      'cq-qj-xnh-wcz',
      'hn-hh-zj-zhijiang-wenjiadayuan',
      'hb-p3-es-enshi-xiaoduchuan-nanmen-wenjiagou',
      'sc-p3-cd-pd-wjyz',
      'sc-lz-jy-ygt',
      'cq-p3-yz-njm-jlws',
    ],
  },
];

type BashuTreeKey = 'huayang' | 'huanggang' | 'zixing' | 'liuyang' | 'liangping';

const BASHU_TREE_TABS: Array<{
  key: BashuTreeKey;
  focusId: string;
  label: string;
  shortDesc: string;
  memberIds: string[];
}> = [
  {
    key: 'huayang',
    focusId: 'wen-zicheng-hy',
    label: '成都华阳明代五世科举望族（6人）',
    shortDesc: '温子成 → 温良 → 温彦中 → 温琮 / 温玺 → 礼部尚书温仁和',
    memberIds: [
      'wen-zicheng-hy',
      'wen-liang-hy',
      'wen-yanzhong-hy',
      'wen-cong-hy',
      'wen-xi-hy',
      'wen-renhe-hy',
    ],
  },
  {
    key: 'huanggang',
    focusId: 'wen-tiancai-hg',
    label: '黄冈清河堂三大房（4人）',
    shortDesc: '三世温天才 → 长房温心若 / 次房温心衡 / 三房温心泰',
    memberIds: ['wen-tiancai-hg', 'wen-xinruo-hg', 'wen-xinheng-hg', 'wen-xintai-hg'],
  },
  {
    key: 'zixing',
    focusId: 'wen-chenxun-zx',
    label: '湖南资兴东冲父子链（2人）',
    shortDesc: '明隆庆石城迁资兴二十二世温臣逊 → 温甫鼐',
    memberIds: ['wen-chenxun-zx', 'wen-funai-zx'],
  },
  {
    key: 'liuyang',
    focusId: 'wen-jingyu-ly',
    label: '广东梅县→湖南浏阳父子链（2人）',
    shortDesc: '金龟山房谱述 · 温景玉与温振彩（待核）',
    memberIds: ['wen-jingyu-ly', 'wen-zhencai-ly'],
  },
  {
    key: 'liangping',
    focusId: 'wen-youpen-lp',
    label: '重庆梁平贞寿坊父子链（2人）',
    shortDesc: '清代梁山（梁平）温友湓 → 嘉庆廪生温于濬',
    memberIds: ['wen-youpen-lp', 'wen-yujun-lp'],
  },
];

const STANDALONE_ANCESTOR_IDS: string[] = [
  'wen-cikai-ga',
  'wen-chaozhong-qj',
  'wen-xun-cq',
  'wen-wenying-xd',
  'wen-siliang-hs',
  'wen-weilu-xx',
  'wen-diaoyuan-fs',
  'wen-guoxian-hg',
  'wen-jiaxiang',
  'wen-deji-zz',
  'wen-jiale-mc',
  'wen-keru',
  'wen-shanggao-dz',
];

const CURATED_VILLAGES_BY_PROVINCE: Record<RegionProvince, string[]> = {
  四川省: [
    'sc-p3-cd-hy-ws',
    'sc-p4-cd-xd-gh',
    'sc-cd-hx',
    'sc-p3-ls-qw-wszp',
    'sc-p4-zg-fs-fs',
    'sc-p4-ga-gaq-nh',
    'sc-dz-qx-tj',
    'sc-nj-zz-gtb',
    'sc-p4-ms-dp-th',
    'sc-p4-cd-lq-ld',
    'sc-lz-jy-ygt',
    'sc-p3-cd-pd-wjyz',
  ],
  重庆市: [
    'cq-hc-cj-wjc',
    'cq-p4-hc-njs-wx',
    'cq-p4-hc-hyc-tzk',
    'cq-p4-jj-jj-wh',
    'cq-yy-rh-wjc',
    'cq-p3-fj-ya-ws',
    'cq-p3-lp-ls-wyl',
    'cq-qj-xnh-wcz',
    'cq-p3-yz-njm-jlws',
  ],
  湖南省: [
    'hn-hy-hs-qianshan-xiangdong',
    'hn-p4-xt-xx-lishan-bajiang',
    'hn-cz-zy-ziyong-wenshi',
    'hn-cs-ly-zhangfang-jinguishan',
    'hn-p3-cz-gy-guiyang-wenshi',
    'hn-p3-yz-qy-baishui-wencun',
    'hn-hh-zj-zhijiang-wenjiadayuan',
    'hn-p4-cz-rc-yanshou-wenping',
  ],
  湖北省: [
    'hb-p4-hg-hz-shiwushan-xiyanjiatian',
    'hb-hg-tf-guanshanzhai-wenjiadawan',
    'hb-hg-mc-longchiqiao-shahe',
    'hb-p3-sy-danjiangkou-haoping-wenjiaping',
    'hb-p3-jz-jiangling-wenjiapu',
    'hb-p3-es-enshi-xiaoduchuan-nanmen-wenjiagou',
    'hb-p4-wh-hp-yedian-wenjiagang',
  ],
};

export const BashuHuguangSpecialPage: React.FC = () => {
  const { villages, openContribution } = useApp();
  const [treeFocusId, setTreeFocusId] = useState<string>('wen-zicheng-hy');
  const [galleryTab, setGalleryTab] = useState<'all' | 'document' | 'heritage'>('all');
  const [provinceFilter, setProvinceFilter] = useState<ProvinceFilter>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const activeSection = useScrollSpy([
    'bh-intro',
    'bh-chapters',
    'bh-gallery',
    'bh-family',
    'bh-villages',
  ]);

  useDocumentMeta({
    title: '巴蜀湖广 · 湖广填四川与两湖温氏大迁徙特展',
    description:
      '全景呈现鄂东清河堂、湖广湘楚大宗、巴蜀宋明华阳五世科举望族、清初湖广填四川与粤客入川及辛亥义士温朝钟等川渝湘鄂四省温氏迁徙史话、古籍方志原件、实证世系树与代表村落名录。',
    canonicalPath: '/special/bashu-huguang',
  });

  const villageById = useMemo(() => new Map(villages.map((v) => [v.id, v])), [villages]);
  const villageNameById = useMemo(
    () => new Map(villages.map((v) => [v.id, v.name])),
    [villages]
  );

  // 动态计算川渝湘鄂四省实时统计
  const regionStats = useMemo(() => {
    const provinceSet = new Set<string>(BASHU_HUGUANG_PROVINCES);
    const regionVillages = villages.filter((v) => provinceSet.has(v.regionPath[0] || ''));
    const regionVillageIdSet = new Set(regionVillages.map((v) => v.id));

    const perProvince: Record<RegionProvince, number> = {
      四川省: 0,
      重庆市: 0,
      湖南省: 0,
      湖北省: 0,
    };

    let realPhotoCount = 0;
    let poemVillageCount = 0;

    for (const v of regionVillages) {
      const prov = v.regionPath[0] as RegionProvince;
      if (prov in perProvince) {
        perProvince[prov] += 1;
      }
      const realImgs = (v.images || []).filter((img) => img.url?.startsWith('/images/real/'));
      realPhotoCount += realImgs.length;
      if (Array.isArray(v.lineage?.generationPoem) && v.lineage.generationPoem.length > 0) {
        poemVillageCount += 1;
      }
    }

    const regionPeopleCount = familyData.people.filter((p) =>
      regionVillageIdSet.has(p.villageId)
    ).length;

    return {
      totalVillages: regionVillages.length,
      realPhotoCount,
      regionPeopleCount,
      poemVillageCount,
      perProvince,
    };
  }, [villages]);

  const focusedPerson = useMemo(
    () => familyData.people.find((p) => p.id === treeFocusId) || familyData.people[0],
    [treeFocusId]
  );
  const focusedVillage = focusedPerson ? villageById.get(focusedPerson.villageId) : undefined;

  const activeTreeTab = useMemo<BashuTreeKey>(() => {
    const hit = BASHU_TREE_TABS.find((t) => t.memberIds.includes(treeFocusId));
    return hit ? hit.key : 'huayang';
  }, [treeFocusId]);

  const standaloneAncestors = useMemo(() => {
    const map = new Map(familyData.people.map((p) => [p.id, p]));
    return STANDALONE_ANCESTOR_IDS.map((id) => map.get(id)).filter(
      (p): p is NonNullable<typeof p> => Boolean(p)
    );
  }, []);

  const filteredGallery = useMemo(
    () =>
      galleryTab === 'all'
        ? BASHU_GALLERY
        : BASHU_GALLERY.filter((item) => item.category === galleryTab),
    [galleryTab]
  );

  const documentCount = useMemo(
    () => BASHU_GALLERY.filter((item) => item.category === 'document').length,
    []
  );
  const heritageCount = useMemo(
    () => BASHU_GALLERY.filter((item) => item.category === 'heritage').length,
    []
  );

  const lightboxItems = useMemo<LightboxItem[]>(
    () =>
      filteredGallery.map((item) => ({
        url: item.url,
        title: item.title,
        caption: item.caption,
        badgeText: item.tag,
        badgeTone: item.category === 'document' ? 'emerald' : 'accent',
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

  const curatedVillages = useMemo(() => {
    const ids =
      provinceFilter === 'all'
        ? BASHU_HUGUANG_PROVINCES.flatMap((p) => CURATED_VILLAGES_BY_PROVINCE[p])
        : CURATED_VILLAGES_BY_PROVINCE[provinceFilter];
    return ids
      .map((id) => villageById.get(id))
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
  }, [provinceFilter, villageById]);

  const totalCuratedCount = useMemo(
    () =>
      BASHU_HUGUANG_PROVINCES.reduce(
        (acc, p) =>
          acc + CURATED_VILLAGES_BY_PROVINCE[p].filter((id) => villageById.has(id)).length,
        0
      ),
    [villageById]
  );

  return (
    <div className="pb-14">
      {/* 特展英雄区 · 展厅导言（Han 云纹/青瓷展厅 + 檀木装裱双拼展品） */}
      <section
        id="bh-intro"
        className="anchor-section wen-hero-atmosphere border-b border-borderc"
      >
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10">
          <PrintChronicleSheetHeader
            title="巴蜀湖广 · 湖广填四川与两湖温氏大迁徙特展"
            region="湖北省 · 湖南省 · 四川省 · 重庆市（鄂东清河堂 / 湖广湘楚 / 巴蜀望族 / 填川大脉）"
            subtitle="古籍方志原件、国保文保实拍、五棵实证世系树与川渝湘鄂四省代表村档"
            eyebrow="中华温氏村落志 · 数字特展第四展典藏印本"
          />
          <SpecialExhibitionNav current="bashu-huguang" badgeText="数字特展 · 第四展" />

          <div className="grid items-center gap-7 lg:grid-cols-12 lg:gap-9">
            <div className="min-w-0 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-surface/90 px-3 py-1 text-2xs font-medium text-accent shadow-sm">
                <Landmark className="h-3.5 w-3.5 shrink-0" />
                <span>川 · 渝 · 湘 · 鄂四省联动 · 古籍方志与世系双证</span>
              </div>

              <h1 className="mt-3.5 font-serif text-2xl font-bold leading-snug tracking-wide text-ink sm:text-4xl">
                巴蜀湖广 · 湖广填四川与两湖温氏大迁徙特展
                <span
                  className="han-stamp han-stamp-square han-stamp-sm ml-2.5 hidden align-middle sm:inline-grid"
                  aria-hidden="true"
                >
                  川湖
                </span>
              </h1>
              <div className="mt-2.5 flex items-center gap-2" aria-hidden="true">
                <span className="h-[2px] w-10 bg-accent" />
                <span className="h-[1px] w-20 bg-borderc" />
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                西起岷江沱江、东接大别山与洞庭湖，全景勾勒长江中上游温氏六百年大迁徙：从明永乐初<strong>鄂东清河堂</strong>（旧黄冈石屋山、今武汉新洲关圣寨与麻城沙河）、<strong>湖广湘楚大宗</strong>（衡山、湘乡巴江、资兴东冲、浏阳与桂阳），到南宋广安与明代<strong>成都华阳五世尚书家门</strong>，再到清初<strong>湖广填四川与粤客入川</strong>及辛亥先驱<strong>黔江温朝钟</strong>家国风骨。
              </p>

              {/* 四省动态实时统计碑帖栏 */}
              <div className="wen-stele-bar mt-5 grid grid-cols-2 divide-x divide-y divide-borderc/80 overflow-hidden rounded-lg sm:grid-cols-4 sm:divide-y-0">
                {[
                  {
                    numeral: '壹',
                    num: String(regionStats.totalVillages || 314),
                    unit: '座',
                    label: '川渝湘鄂收录村落',
                  },
                  {
                    numeral: '贰',
                    num: String(regionStats.realPhotoCount || BASHU_GALLERY.length),
                    unit: '幅',
                    label: '四省实拍与方志影',
                  },
                  {
                    numeral: '叁',
                    num: String(regionStats.regionPeopleCount || 29),
                    unit: '位',
                    label: '入库实证先祖人物',
                  },
                  {
                    numeral: '肆',
                    num: String(regionStats.poemVillageCount || 150),
                    unit: '村',
                    label: '字辈派行覆盖档案',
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
                  </div>
                ))}
              </div>

              {/* 四省实时村落分布小胶囊 */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-2xs">
                <span className="text-ink-muted">四省在库实绩：</span>
                {BASHU_HUGUANG_PROVINCES.map((prov) => (
                  <Link
                    key={prov}
                    to={`/villages?province=${encodeURIComponent(prov)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-borderc bg-surface/90 px-2.5 py-0.5 font-medium text-ink transition hover:border-accent hover:text-accent"
                  >
                    <span>{prov.replace(/[省市]/g, '')}</span>
                    <span className="font-serif font-bold text-accent">
                      {regionStats.perProvince[prov]}
                    </span>
                    <span className="text-ink-muted">村</span>
                  </Link>
                ))}
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <a
                  href="#bh-family"
                  className="wen-seal-cta inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold text-white transition sm:text-sm"
                >
                  <GitBranch className="h-4 w-4 shrink-0" />
                  <span>交互浏览五大实证世系树</span>
                </a>
                <a
                  href="#bh-gallery"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-accent sm:text-sm"
                >
                  <Camera className="h-4 w-4 shrink-0 text-accent" />
                  <span>品读方志原件与文保实拍</span>
                </a>
                <PrintButton label="打印 / 导出 PDF" />
              </div>
            </div>

            {/* 右侧双拼展厅封面（Han 檀木鎏金装裱画框） */}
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
                    src={getCardThumbUrl('/images/real/p15s-sc-xindu-xianzhi.jpg')}
                    alt="清代新都县志卷一刻本古籍原件书影"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">古籍刻本 · 四川新都</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">
                      清代《新都县志》原件
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTab('all');
                    setLightboxIdx(3);
                  }}
                  className="group relative overflow-hidden rounded-xl bg-surface-muted text-left"
                >
                  <img
                    src={getCardThumbUrl('/images/real/p15s-cq-hechuan-diaoyucheng.jpg')}
                    alt="重庆合川钓鱼城摩崖石刻实拍"
                    className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-2.5 text-white">
                    <div className="text-2xs opacity-85">国保石刻 · 古合州地标</div>
                    <div className="font-serif text-xs font-bold sm:text-sm">
                      合川钓鱼城与温恂治绩
                    </div>
                  </div>
                </button>
              </div>
              <p className="mt-2 px-1 text-center text-2xs text-ink-muted">
                网格卡片采用轻量 WebP 缩略图极速加载 · 点击任意展品呼出高清原图放大灯箱
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 吸顶子导航 + useScrollSpy */}
      <div className="sticky-subbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto text-xs">
            {[
              { id: 'bh-intro', href: '#bh-intro', label: '00 展厅导言' },
              { id: 'bh-chapters', href: '#bh-chapters', label: '01 五大迁徙史话' },
              { id: 'bh-gallery', href: '#bh-gallery', label: `02 方志与实拍画廊（${BASHU_GALLERY.length}）` },
              { id: 'bh-family', href: '#bh-family', label: '03 实证世系树与先贤录' },
              { id: 'bh-villages', href: '#bh-villages', label: `04 四省核心村档（${totalCuratedCount || 36}）` },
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
                region: '四川 / 重庆 / 湖南 / 湖北',
              })
            }
            className="hidden shrink-0 items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white md:inline-flex"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
            <span>川渝湘鄂宗亲补料</span>
          </button>
        </div>
      </div>

      {/* 第一展厅：五大迁徙史话章节 */}
      <section
        id="bh-chapters"
        className="anchor-section mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第一展厅 · 五大迁徙史话
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              从鄂东清河堂、湖广湘楚到巴蜀望族与湖广填四川
            </h2>
          </div>
          <span className="text-xs text-ink-muted">
            依据《明史》、各地县志原件、民国族谱与地名档案交叉核证
          </span>
        </div>

        <div className="mt-5 space-y-4">
          {BASHU_CHAPTERS.map((chap, idx) => (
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

                  {chap.highlightNote && (
                    <div className="mt-3 rounded-xl border border-accent/25 bg-accent-soft/50 p-3 text-xs leading-relaxed text-ink">
                      <span className="inline-flex items-center gap-1 font-serif font-bold text-accent">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>{chap.highlightNote.label}：</span>
                      </span>
                      <span className="text-ink-muted">{chap.highlightNote.content}</span>
                    </div>
                  )}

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
                          <span className="max-w-[220px] truncate">{v.name}</span>
                        </Link>
                      ))}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 第二展厅：巴蜀湖广实拍与方志原件画廊 */}
      <section
        id="bh-gallery"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第二展厅 · 实拍与方志原件画廊
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              巴蜀湖广古籍刻本、百年原版与国保古迹精选（{BASHU_GALLERY.length} 幅）
            </h2>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-surface p-1 text-xs">
            {[
              { id: 'all', label: `全部展品（${BASHU_GALLERY.length}）` },
              { id: 'document', label: `古籍方志原件（${documentCount}）` },
              { id: 'heritage', label: `文保古迹实拍（${heritageCount}）` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setGalleryTab(t.id as 'all' | 'document' | 'heritage');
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
                <span className="absolute right-2.5 top-2.5 rounded-md bg-black/55 px-2 py-0.5 text-2xs text-white/90 backdrop-blur-sm">
                  {item.category === 'document' ? '方志原件' : '文保实拍'}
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

      {/* 第三展厅：交互式实证先祖世系树 + 独立实证先贤录 */}
      <section
        id="bh-family"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="exhibit-card overflow-hidden rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-wider text-accent">
                第三展厅 · 交互式实证先祖世系树
              </p>
              <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
                巴蜀湖广五大连通世系树（一键切换 · 节点点击查看出处）
              </h2>
            </div>

            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-borderc bg-canvas p-1 text-xs">
              {BASHU_TREE_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTreeFocusId(tab.focusId)}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    activeTreeTab === tab.key
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* 当前树概览条 */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderc/80 bg-canvas/70 px-3 py-2 text-xs">
            <span className="font-medium text-ink">
              当前谱链：
              <span className="font-serif font-bold text-accent">
                {BASHU_TREE_TABS.find((t) => t.key === activeTreeTab)?.shortDesc}
              </span>
            </span>
            <span className="text-2xs text-ink-muted">
              点击图谱任意节点可联动查阅下方先祖史料与对应村档
            </span>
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

          {/* 治史底线声明 + 独立实证先贤录 */}
          <div className="mt-6 border-t border-borderc pt-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                  <Users className="h-4 w-4 shrink-0" />
                  <span>独立实证先贤录（{standaloneAncestors.length} 位）</span>
                </div>
                <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                  正史方志与原谱确载之巴蜀湖广先贤
                </h3>
              </div>
              <Link
                to="/lineage#lineage-poem"
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
              >
                <ScrollText className="h-3.5 w-3.5 shrink-0" />
                <span>进入全国字辈派行库比对 →</span>
              </Link>
            </div>

            <div className="mt-3 rounded-xl border border-accent/25 bg-accent-soft/50 p-3.5 text-xs leading-relaxed text-ink">
              <div className="flex items-center gap-1.5 font-serif text-sm font-bold text-accent">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>治史底线 · 不伪造中间世系桥梁</span>
              </div>
              <p className="mt-1 text-ink-muted">
                以下先贤皆有宋明正史、官修县志、革命文物档案或原修族谱确凿记载；凡原谱二世或中间代距尚待核对者（如黄冈清河堂一世温国献与三世温天才之间、合川始祖温加祥与太学生温可儒之间，以及直隶籍重庆通判温恂与桂阳入川支脉之间），本特展严守实证原则以独立人物卡并列呈展，绝不强行编造世系连线。
              </p>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {standaloneAncestors.map((person) => {
                const v = villageById.get(person.villageId);
                return (
                  <div
                    key={person.id}
                    className="flex min-w-0 flex-col justify-between rounded-xl border border-borderc bg-canvas/80 p-3.5 transition hover:border-accent/60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-serif text-base font-bold text-ink">
                          {person.name}
                        </div>
                        <span className="shrink-0 rounded-full border border-accent/30 bg-accent-soft px-2 py-0.5 text-2xs font-semibold text-accent">
                          {person.status || '已核实证'}
                        </span>
                      </div>
                      {person.role && (
                        <div className="mt-1 text-xs font-medium text-accent">{person.role}</div>
                      )}
                      <p className="mt-2 line-clamp-4 break-words text-xs leading-relaxed text-ink-muted">
                        {person.note}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/60 pt-2 text-2xs">
                      <span className="truncate text-ink-muted" title={person.source}>
                        出处：{person.source}
                      </span>
                      {v && (
                        <Link
                          to={`/villages/${v.id}`}
                          className="shrink-0 font-semibold text-accent hover:underline"
                        >
                          村档 →
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 巴蜀湖广代表字辈速查 */}
          <div className="mt-6 rounded-xl border border-borderc bg-canvas/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-sm font-bold text-ink">
                <ScrollText className="h-4 w-4 shrink-0 text-accent" />
                <span className="font-serif">
                  川渝鄂派行选段（点击查找相同字序）
                </span>
              </div>
              <Link
                to="/lineage#lineage-poem"
                className="text-xs font-semibold text-accent hover:underline"
              >
                打开全国字辈检索引擎 →
              </Link>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {[
                { label: '鄂东黄冈/新洲清河堂', poem: '国正天心顺清廷泉而良' },
                { label: '四川新都/青白江余庆祠', poem: '宗克尚玉温思庭和惟春' },
                { label: '重庆黔江—湖北咸丰派', poem: '大明然应尚良宇秀朝庭' },
              ].map((p) => (
                <Link
                  key={p.label}
                  to={`/lineage?poem=${encodeURIComponent(p.poem.slice(0, 5))}#lineage-poem`}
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

      {/* 第四展厅：川渝湘鄂四省代表村落索引 */}
      <section
        id="bh-villages"
        className="anchor-section mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wider text-accent">
              第四展厅 · 川渝湘鄂代表村落索引
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-ink sm:text-2xl">
              巴蜀湖广四省高覆盖核心村落名录（精选 {totalCuratedCount || 36} 处 · 在库{' '}
              {regionStats.totalVillages || 314} 处）
            </h2>
          </div>

          <div className="inline-flex flex-wrap rounded-xl border border-borderc bg-surface p-1 text-xs">
            <button
              type="button"
              onClick={() => setProvinceFilter('all')}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                provinceFilter === 'all'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              全部四省（{totalCuratedCount || 36}）
            </button>
            {BASHU_HUGUANG_PROVINCES.map((prov) => {
              const count = CURATED_VILLAGES_BY_PROVINCE[prov].filter((id) =>
                villageById.has(id)
              ).length;
              return (
                <button
                  key={prov}
                  type="button"
                  onClick={() => setProvinceFilter(prov)}
                  className={`rounded-lg px-3 py-1.5 font-medium transition ${
                    provinceFilter === prov
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {prov}（{count || CURATED_VILLAGES_BY_PROVINCE[prov].length}）
                </button>
              );
            })}
          </div>
        </div>

        {/* 精选村落卡片网格（带实拍封面） */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {curatedVillages.map((v) => {
            const realCover = (v.images || []).find((img) =>
              img.url?.startsWith('/images/real/')
            );
            return (
              <Link
                key={v.id}
                to={`/villages/${v.id}`}
                className="exhibit-card group flex min-w-0 flex-col overflow-hidden rounded-2xl transition hover:border-accent"
              >
                {realCover ? (
                  <div className="relative overflow-hidden bg-surface-muted">
                    <img
                      src={getCardThumbUrl(realCover.url)}
                      alt={v.name}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-black/65 px-2 py-0.5 text-2xs font-semibold text-white backdrop-blur-sm">
                      {v.regionPath.slice(0, 2).join(' · ')}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-b border-borderc/70 bg-canvas/85 px-3.5 py-2 text-2xs text-ink-muted">
                    <span className="inline-flex items-center gap-1 font-medium text-accent">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span>{v.regionPath.slice(0, 3).join(' · ')}</span>
                    </span>
                    <span className="text-2xs">文献实证村档</span>
                  </div>
                )}

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="line-clamp-1 font-serif text-sm font-bold text-ink group-hover:text-accent sm:text-base">
                          {v.name}
                        </div>
                        <div className="mt-0.5 truncate text-2xs text-ink-muted">
                          {v.regionPath.slice(0, 3).join(' · ')}
                        </div>
                      </div>
                      <VerificationBadge status={v.verificationStatus} />
                    </div>
                    <p className="mt-2 line-clamp-3 break-words text-xs leading-relaxed text-ink-muted">
                      {v.summary}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-borderc/60 pt-2 text-2xs">
                    <span className="truncate text-ink-muted">
                      {v.ancestralHall?.shrineName ||
                        v.ancestralHall?.hallName ||
                        v.lineage?.founder ||
                        '查看完整考证'}
                    </span>
                    <span className="shrink-0 font-semibold text-accent">进入档案 →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* 跳转全国名录按省全量筛选入口 */}
        <div className="mt-6 rounded-2xl border border-borderc bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink sm:text-sm">
              <Compass className="h-4 w-4 shrink-0 text-accent" />
              <span className="font-serif">
                查阅川渝湘鄂四省全部 {regionStats.totalVillages || 314} 处温姓村落全量名录：
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {BASHU_HUGUANG_PROVINCES.map((prov) => (
                <Link
                  key={prov}
                  to={`/villages?province=${encodeURIComponent(prov)}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-borderc bg-canvas px-3 py-1.5 font-medium text-ink transition hover:border-accent hover:text-accent"
                >
                  <span>{prov}</span>
                  <span className="text-accent">({regionStats.perProvince[prov]})</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* 宗亲补料 CTA + 姊妹特展联动 */}
        <div className="mt-6 rounded-2xl border border-accent/25 bg-accent-soft/45 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-accent">
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>川渝湘鄂宗亲共建 · 续接断代世系与宗祠实拍</span>
              </div>
              <h3 className="mt-1 font-serif text-lg font-bold text-ink">
                欢迎补充鄂东清河堂、两湖老谱与湖广填四川支脉原件
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted sm:text-sm">
                若您家中藏有黄冈清河堂二世名讳原页、衡山/湘乡/资兴/浏阳家谱、四川犍为/资中/新都/合川/云阳宗祠实拍或字辈歌谣，欢迎提交线索，经核验后将直接补入本特展与全国温姓村落库。
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  openContribution({
                    mode: 'photo_genealogy',
                    region: '四川 / 重庆 / 湖南 / 湖北',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 sm:text-sm"
              >
                <MessageSquarePlus className="h-4 w-4 shrink-0" />
                <span>提交川渝湘鄂宗祠 / 族谱</span>
              </button>
              <Link
                to="/special/hakka-shicheng"
                className="inline-flex items-center gap-1.5 rounded-xl border border-borderc bg-canvas px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-accent hover:text-accent sm:text-sm"
              >
                <span>溯源赣闽粤客家祖地 →</span>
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
