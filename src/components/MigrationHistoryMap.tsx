import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as echarts from 'echarts';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  History,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Minimize2,
  Move,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ensureMapLoaded, shortProvinceName } from '../utils/geoMaps';
import type { ExportMode } from '../utils/exportDiagramPng';

const GraphExportModal = lazy(() =>
  import('./GraphExportModal').then((m) => ({ default: m.GraphExportModal }))
);

export interface MigrationHistoryMapProps {
  /** 自定义地图高度（像素），默认桌面 520px、移动端自适应 */
  height?: number;
  /** 初始聚焦朝代阶段索引（0–5），默认 0（先秦） */
  initialStage?: number;
  /** 外部容器附加样式 */
  className?: string;
}

type ViewScopeMode = 'cumulative' | 'current';
type PlaybackSpeed = 1 | 1.5;

interface MigrationNode {
  id: string;
  name: string;
  shortLabel: string;
  coords: [number, number];
  role: 'hub' | 'transit';
  stageIndex: number;
  eraTag: string;
  ancestor?: string;
  note: string;
  labelPosition?: 'top' | 'bottom' | 'left' | 'right';
  linkTo?: string;
  linkLabel?: string;
}

interface MigrationRoute {
  id: string;
  fromId: string;
  toId: string;
  stageIndex: number;
  label: string;
  yearTag: string;
  detail: string;
  curveness?: number;
  major?: boolean;
}

interface StageLinkCapsule {
  label: string;
  to: string;
  kind: 'special' | 'village';
}

interface MigrationStage {
  index: number;
  era: string;
  shortEra: string;
  years: string;
  title: string;
  subtitle: string;
  ancestors: string[];
  summary: string;
  provinces: string[];
  links: StageLinkCapsule[];
}

const MIGRATION_NODES: MigrationNode[] = [
  // 阶段 0：先秦
  {
    id: 'wenxian',
    name: '河南焦作温县（古温邑）',
    shortLabel: '古温邑·温县',
    coords: [113.08, 34.94],
    role: 'hub',
    stageIndex: 0,
    eraTag: '先秦 · 前1046—前221',
    ancestor: '苏忿生 · 晋大夫却至（温季）',
    note: '西周初封己姓温国，春秋晋大夫却至食采温邑称「温季」，子孙以邑为姓，乃中华温氏三千年得姓源头。',
    labelPosition: 'right',
    linkTo: '/villages/ha-jz-wx-shangyuan',
    linkLabel: '河南温县·古温国故城遗址',
  },
  // 阶段 1：汉魏
  {
    id: 'taiyuan',
    name: '山西太原祁县（太原堂祖地）',
    shortLabel: '太原祁县',
    coords: [112.33, 37.36],
    role: 'hub',
    stageIndex: 1,
    eraTag: '汉魏 · 前202—316',
    ancestor: '温序 · 温恢 · 温氏六龙',
    note: '两汉至曹魏温氏北迁太原郡祁县，世为晋阳望族，确立通行天下的「太原郡」「太原堂」总郡望。',
    labelPosition: 'top',
    linkTo: '/villages/sx-jz-qx-huishan',
    linkLabel: '山西祁县会善村·太原堂祖地',
  },
  // 阶段 2：晋唐
  {
    id: 'nanjing',
    name: '江苏南京（东晋建康）',
    shortLabel: '建康·南京',
    coords: [118.79, 32.06],
    role: 'hub',
    stageIndex: 2,
    eraTag: '东晋 · 317—329',
    ancestor: '温峤（谥忠武）',
    note: '东晋温峤随衣冠南渡建康，平定王敦、苏峻之乱，开启江南温氏世泽，幕府山留有温峤家族墓地。',
    labelPosition: 'right',
    linkTo: '/villages/js-p3-nj-gl-wenqiaomudi',
    linkLabel: '南京幕府山·东晋温峤家族墓地',
  },
  {
    id: 'changan',
    name: '陕西礼泉 / 长安（唐昭陵）',
    shortLabel: '长安·礼泉昭陵',
    coords: [108.54, 34.55],
    role: 'hub',
    stageIndex: 2,
    eraTag: '盛唐 · 618—637',
    ancestor: '温大雅 · 温彦博 · 温大有',
    note: '唐初太原温氏一门三公辅佐贞观之治，尚书右仆射温彦博陪葬唐昭陵，成就「三公堂」千古佳话。',
    labelPosition: 'left',
    linkTo: '/villages/sn-p3-xy-lq-yanyu-wenyanbo',
    linkLabel: '礼泉唐昭陵·温彦博墓遗存',
  },
  {
    id: 'jiyuan',
    name: '河南济源左山',
    shortLabel: '济源左山',
    coords: [112.5, 35.06],
    role: 'transit',
    stageIndex: 2,
    eraTag: '中晚唐 · 750—907',
    ancestor: '温佶 · 温造 · 温璋',
    note: '太原温氏南出太行卜居济源左山，十世金石蝉联，唐温佶神道碑及家族墓地实证唐代北方望族脉络。',
    labelPosition: 'left',
    linkTo: '/villages/ha-p3-jy-pt-zuoshan',
    linkLabel: '济源左山·唐温佶神道碑',
  },
  // 阶段 3：唐末宋元
  {
    id: 'shicheng',
    name: '江西赣州石城温坊',
    shortLabel: '石城温坊',
    coords: [116.34, 26.32],
    role: 'hub',
    stageIndex: 3,
    eraTag: '唐末五代 · 880—960',
    ancestor: '温同保（铜宝公）',
    note: '唐末五代战乱之际，温同保公南迁江西石城温坊，成为赣闽粤客家温氏最重要的中转大本营之一。',
    labelPosition: 'top',
    linkTo: '/villages/jx-gz-sc-wf',
    linkLabel: '江西石城温坊村',
  },
  {
    id: 'ningdu',
    name: '江西宁都长乐四房',
    shortLabel: '宁都长乐',
    coords: [116.01, 26.47],
    role: 'transit',
    stageIndex: 3,
    eraTag: '五代至宋',
    ancestor: '宁都长乐四房诸公',
    note: '自石城毗邻衍播宁都长乐，分衍四房支系，宋元以降在赣南形成星罗棋布的宗族聚落。',
    labelPosition: 'left',
    linkTo: '/villages/jx-gz-nd-106012',
    linkLabel: '宁都石上镇温坊村',
  },
  {
    id: 'ninghua',
    name: '福建宁化石壁',
    shortLabel: '宁化石壁',
    coords: [116.66, 26.26],
    role: 'hub',
    stageIndex: 3,
    eraTag: '唐末宋代',
    ancestor: '温铜宝 · 客家祖地温氏',
    note: '翻越武夷山麓落籍客家祖地宁化石壁，由此向闽西、闽南与岭南持续放射播迁。',
    labelPosition: 'right',
    linkTo: '/villages/fj-p3-sm-nh-shibi',
    linkLabel: '福建宁化石壁村',
  },
  {
    id: 'shanghang',
    name: '福建上杭古基坑',
    shortLabel: '上杭古基坑',
    coords: [116.42, 25.05],
    role: 'hub',
    stageIndex: 3,
    eraTag: '宋元之际',
    ancestor: '九郎公温均全',
    note: '宋代九郎公温均全一脉开基闽西上杭古基坑，后世子孙成为入粤梅州、韶关、清远温氏核心源流。',
    labelPosition: 'bottom',
    linkTo: '/villages/fj-p3-ly-sh-wazijie',
    linkLabel: '福建上杭温家祠',
  },
  {
    id: 'anxi',
    name: '福建泉州安溪',
    shortLabel: '福建安溪',
    coords: [118.18, 25.05],
    role: 'transit',
    stageIndex: 3,
    eraTag: '宋元时期',
    ancestor: '闽南安溪温氏先祖',
    note: '宋元间由闽西、闽北播迁泉州安溪，扎根景坑、贞洋等古村，融入闽南宗族文化圈。',
    labelPosition: 'right',
    linkTo: '/villages/fj-quanzhou-ax-jk',
    linkLabel: '福建安溪景坑村',
  },
  // 阶段 4：明代
  {
    id: 'wengyuan',
    name: '广东翁源翁城墨岭',
    shortLabel: '翁源墨岭',
    coords: [114.13, 24.35],
    role: 'hub',
    stageIndex: 4,
    eraTag: '明成化六年 · 1470',
    ancestor: '万一郎公',
    note: '明成化六年（1470），万一郎公自福建上杭古基坑西迁广东翁源墨岭，奠定粤北入韶支脉首站。',
    labelPosition: 'top',
    linkTo: '/villages/gd-p4-sg-wy-wc-ml',
    linkLabel: '翁源翁城墨岭村',
  },
  {
    id: 'xinfeng',
    name: '广东新丰遥田定公围',
    shortLabel: '新丰定公围',
    coords: [114.2, 24.06],
    role: 'hub',
    stageIndex: 4,
    eraTag: '明成化十七年 · 1481',
    ancestor: '百一郎公',
    note: '明成化十七年（1481），百一郎公由翁源墨岭迁建长宁（今新丰）遥田定公围，成为粤中北重要祖祠。',
    labelPosition: 'bottom',
    linkTo: '/villages/gd-sg-xf-yt-dgw',
    linkLabel: '新丰遥田定公围',
  },
  {
    id: 'meizhou',
    name: '广东梅州（五华 / 兴宁 / 大埔）',
    shortLabel: '梅州五华·兴宁',
    coords: [116.12, 24.29],
    role: 'hub',
    stageIndex: 4,
    eraTag: '明代 · 1368—1644',
    ancestor: '嘉应州诸脉先祖',
    note: '闽赣温氏大批入粤东嘉应州（五华、兴宁、大埔、梅县），筑围龙屋、修宗祠，成为全国温姓人口核心腹地。',
    labelPosition: 'right',
    linkTo: '/villages/gd-mz-wh-zs-sy',
    linkLabel: '五华三源荣槐楼',
  },
  {
    id: 'jiexi',
    name: '广东揭西 / 普宁',
    shortLabel: '揭西·普宁',
    coords: [115.84, 23.43],
    role: 'transit',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '潮揭普温氏先祖',
    note: '由闽粤交界与嘉应州向潮汕平原、揭西普宁延伸，形成潮客交融的温姓大村群落。',
    labelPosition: 'right',
  },
  {
    id: 'heshan',
    name: '广东江门鹤山',
    shortLabel: '广东鹤山',
    coords: [112.96, 22.76],
    role: 'transit',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '大霖公 · 世昌公等',
    note: '自粤东、南雄珠玑巷及闽赣脉络迁入五邑鹤山霄南、青文，融入广府与西江宗族格局。',
    labelPosition: 'bottom',
    linkTo: '/villages/gd-jm-hs-xn',
    linkLabel: '鹤山霄南大霖温公祠',
  },
  {
    id: 'luoyuan',
    name: '福建闽东 / 罗源',
    shortLabel: '闽东罗源',
    coords: [119.55, 26.49],
    role: 'transit',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '大珠公支脉',
    note: '闽东罗源松山小获等地温氏由此沿东南沿海北上，成为浙南温氏重要迁出祖籍地。',
    labelPosition: 'right',
    linkTo: '/villages/fj-p3-fz-ly-xiaohuo',
    linkLabel: '福建罗源小获村',
  },
  {
    id: 'ruian',
    name: '浙江瑞安碗窑',
    shortLabel: '浙南瑞安碗窑',
    coords: [120.65, 27.78],
    role: 'hub',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '闽东迁浙瑞安温氏',
    note: '明代自闽东罗源北迁浙南瑞安曹村碗窑、平阳坑等地，保留完整古窑村落与宗谱文献。',
    labelPosition: 'right',
    linkTo: '/villages/zj-wz-ra-wanyao',
    linkLabel: '浙江瑞安碗窑村',
  },
  {
    id: 'hunan',
    name: '湖南资兴 / 衡山 / 湘乡',
    shortLabel: '湘南资兴·衡山',
    coords: [112.6, 27.25],
    role: 'transit',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '江西填湖广温氏诸支',
    note: '明初「江西填湖广」浪潮中，赣南、赣中温氏西入湖南资兴、衡山、湘乡等地开枝散叶。',
    labelPosition: 'left',
    linkTo: '/villages/hn-p3-cz-zx-xingning-baijiadong',
    linkLabel: '湖南资兴温氏村落',
  },
  {
    id: 'macheng',
    name: '湖北黄冈麻城',
    shortLabel: '黄冈麻城',
    coords: [114.99, 30.89],
    role: 'hub',
    stageIndex: 4,
    eraTag: '明代',
    ancestor: '麻城孝感乡温氏',
    note: '江西温氏北上鄂东黄冈麻城，成为明末清初进一步西进巴蜀的华中移民大枢纽。',
    labelPosition: 'top',
    linkTo: '/villages/hb-p4-hg-mc-yanhe-wenjiawan',
    linkLabel: '湖北麻城温家湾',
  },
  // 阶段 5：清代至近现代
  {
    id: 'qingyuan',
    name: '广东清远龙塘定安（井头寮 / 合胜）',
    shortLabel: '清远井头寮·合胜',
    coords: [113.06, 23.6],
    role: 'hub',
    stageIndex: 5,
    eraTag: '清代 · 1644—1911',
    ancestor: '定公围派下清远开基先祖',
    note: '清代由新丰遥田定公围分迁清远龙塘定安井头寮、合胜等村，至今宗祠香火鼎盛、字辈相承。',
    labelPosition: 'left',
    linkTo: '/villages/gd-qy-qc-lt-jtl',
    linkLabel: '清远龙塘井头寮村',
  },
  {
    id: 'fogang',
    name: '广东佛冈水头仓边',
    shortLabel: '佛冈仓边',
    coords: [113.53, 23.88],
    role: 'transit',
    stageIndex: 5,
    eraTag: '明末清初',
    ancestor: '温瑀公等',
    note: '自新丰古长宁毗邻西迁佛冈水头仓边，保存完整清代宗谱世系与粤北客家村落格局。',
    labelPosition: 'top',
    linkTo: '/villages/gd-qy-fg-st-cb',
    linkLabel: '佛冈水头仓边村',
  },
  {
    id: 'chengdu',
    name: '四川成都新都 / 乐山犍为',
    shortLabel: '成都新都·犍为',
    coords: [104.16, 30.82],
    role: 'hub',
    stageIndex: 5,
    eraTag: '清代 · 湖广填四川',
    ancestor: '入川太原堂诸支',
    note: '清初「湖广填四川」移民潮中，鄂湘粤赣温氏溯江入蜀，在成都新都、乐山犍为等地科第蝉联。',
    labelPosition: 'left',
    linkTo: '/villages/sc-p4-cd-xd-gh',
    linkLabel: '成都新都温氏世家',
  },
  {
    id: 'chongqing',
    name: '重庆合川 / 黔江',
    shortLabel: '重庆合川·黔江',
    coords: [106.27, 29.97],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清代 · 湖广填四川',
    ancestor: '温加祥 · 温朝钟脉络',
    note: '沿长江与乌江走廊落籍巴渝合川、黔江、垫江等地，形成西南山地与川东温姓重镇。',
    labelPosition: 'bottom',
    linkTo: '/villages/cq-hc-cj-wjc',
    linkLabel: '重庆合川温家村',
  },
  {
    id: 'pingdong',
    name: '台湾屏东 / 高雄美浓',
    shortLabel: '屏东·美浓',
    coords: [120.55, 22.89],
    role: 'hub',
    stageIndex: 5,
    eraTag: '清康熙至乾隆',
    ancestor: '六堆客家温氏先民',
    note: '粤东梅州、嘉应州温氏渡海赴台垦拓六堆（屏东万峦温半庄、高雄美浓九芎林），祠堂仍悬「太原堂」。',
    labelPosition: 'right',
    linkTo: '/villages/tw-p3-pt-wl-wl',
    linkLabel: '台湾屏东万峦温半庄',
  },
  {
    id: 'xinzhu',
    name: '台湾新竹 / 桃园',
    shortLabel: '新竹·桃园',
    coords: [121.02, 24.75],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清乾隆至道光',
    ancestor: '温玉英 · 温瑞临诸派',
    note: '粤东与闽西温氏渡海北台，在新竹仑仔庄太原第、桃园杨梅等地聚族而居，脉络清晰可考。',
    labelPosition: 'right',
    linkTo: '/villages/tw-hsz-tyd',
    linkLabel: '台湾新竹太原第',
  },
  {
    id: 'hongkong',
    name: '香港大埔樟树滩 / 西贡',
    shortLabel: '香港樟树滩',
    coords: [114.19, 22.43],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清代至近现代',
    ancestor: '新界大埔樟树滩温氏',
    note: '粤东与珠三角温氏迁居香港大埔樟树滩、西贡及港九市区，并设立香港温氏宗亲总会联通海内外。',
    labelPosition: 'bottom',
    linkTo: '/villages/hk-tp-zst',
    linkLabel: '香港大埔樟树滩村',
  },
  {
    id: 'guangxi',
    name: '广西玉林 / 北海',
    shortLabel: '广西玉林·北海',
    coords: [109.12, 21.48],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清代',
    ancestor: '粤西入桂温氏诸支',
    note: '由粤东、粤西与闽赣经陆路及北部湾沿岸迁居广西玉林、北海合浦，成为华南西南重要温姓板块。',
    labelPosition: 'left',
    linkTo: '/villages/gx-p3-bh-hp-shicheng-wenwuling',
    linkLabel: '广西北海石城温屋岭',
  },
  {
    id: 'liaoning',
    name: '辽宁沈阳 / 辽东（闯关东）',
    shortLabel: '辽东·沈阳',
    coords: [123.43, 41.8],
    role: 'hub',
    stageIndex: 5,
    eraTag: '清中后期至民国',
    ancestor: '晋鲁冀闯关东温氏',
    note: '清代至民国间，山西、山东、直隶温氏出山海关闯关东，先在辽东、沈阳一带立屯垦殖。',
    labelPosition: 'right',
  },
  {
    id: 'heilongjiang',
    name: '吉林 / 黑龙江哈尔滨（闯关东）',
    shortLabel: '吉黑·哈尔滨',
    coords: [126.64, 45.75],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清末至近现代',
    ancestor: '东北松嫩平原温家屯先民',
    note: '闯关东大潮续向松花江流域推进，在吉林、黑龙江哈尔滨与肇州等地留下众多「温家屯」「温家窝棚」。',
    labelPosition: 'right',
    linkTo: '/villages/hl-hrb-wjw',
    linkLabel: '黑龙江哈尔滨温家窝棚',
  },
  {
    id: 'gansu',
    name: '陕西关中 / 甘肃河西',
    shortLabel: '关中·甘肃河西',
    coords: [103.83, 36.06],
    role: 'transit',
    stageIndex: 5,
    eraTag: '清代至近现代',
    ancestor: '晋陕甘西迁温氏',
    note: '华北太原与关中温氏沿丝路走廊向西播迁至甘肃靖远、会宁、临洮与河西走廊一带。',
    labelPosition: 'left',
    linkTo: '/villages/gs-p3-by-jy-pb',
    linkLabel: '甘肃靖远平堡村',
  },
];

const MIGRATION_ROUTES: MigrationRoute[] = [
  // 阶段 1：汉魏
  {
    id: 'r-wx-ty',
    fromId: 'wenxian',
    toId: 'taiyuan',
    stageIndex: 1,
    label: '河南温县 → 山西太原祁县',
    yearTag: '两汉至曹魏',
    detail: '北越太行入三晋腹地，确立太原郡祁县总郡望与「太原堂」祖源坐标。',
    curveness: 0.22,
    major: true,
  },
  // 阶段 2：晋唐
  {
    id: 'r-ty-nj',
    fromId: 'taiyuan',
    toId: 'nanjing',
    stageIndex: 2,
    label: '太原祁县 → 东晋建康（南京）',
    yearTag: '317—329',
    detail: '东晋温峤衣冠南渡辅佐中兴，江南始开忠武世泽。',
    curveness: 0.22,
    major: true,
  },
  {
    id: 'r-ty-ca',
    fromId: 'taiyuan',
    toId: 'changan',
    stageIndex: 2,
    label: '太原祁县 → 长安 / 礼泉昭陵',
    yearTag: '618—637',
    detail: '盛唐温大雅、温彦博、温大有一门三公入朝为相，昭陵留碑。',
    curveness: -0.2,
    major: true,
  },
  {
    id: 'r-ty-jy',
    fromId: 'taiyuan',
    toId: 'jiyuan',
    stageIndex: 2,
    label: '太原祁县 → 河南济源左山',
    yearTag: '中晚唐',
    detail: '太原温氏南迁济源左山，形成十世金石蝉联世家。',
    curveness: 0.25,
    major: false,
  },
  // 阶段 3：唐末宋元
  {
    id: 'r-ty-sc',
    fromId: 'taiyuan',
    toId: 'shicheng',
    stageIndex: 3,
    label: '太原 / 中原 → 江西石城温坊',
    yearTag: '唐末五代 · 880起',
    detail: '温同保公避乱南下入赣，落籍石城温坊，开启南方客家温氏主干。',
    curveness: 0.18,
    major: true,
  },
  {
    id: 'r-sc-nd',
    fromId: 'shicheng',
    toId: 'ningdu',
    stageIndex: 3,
    label: '石城温坊 → 宁都长乐四房',
    yearTag: '五代至宋',
    detail: '毗邻西拓宁都长乐，分衍四房支脉，根深赣南。',
    curveness: 0.28,
    major: false,
  },
  {
    id: 'r-sc-nh',
    fromId: 'shicheng',
    toId: 'ninghua',
    stageIndex: 3,
    label: '石城温坊 → 福建宁化石壁',
    yearTag: '唐末宋代',
    detail: '东越武夷山麓入福建宁化石壁，奠基客家温氏播迁枢纽。',
    curveness: -0.25,
    major: true,
  },
  {
    id: 'r-nh-sh',
    fromId: 'ninghua',
    toId: 'shanghang',
    stageIndex: 3,
    label: '宁化石壁 → 上杭古基坑',
    yearTag: '宋代',
    detail: '九郎公温均全一脉南迁上杭古基坑，承前启后辐射岭南。',
    curveness: 0.2,
    major: true,
  },
  {
    id: 'r-nh-ax',
    fromId: 'ninghua',
    toId: 'anxi',
    stageIndex: 3,
    label: '宁化石壁 → 福建安溪',
    yearTag: '宋元时期',
    detail: '由闽西东进泉州安溪，落地闽南山水聚落。',
    curveness: 0.22,
    major: false,
  },
  // 阶段 4：明代
  {
    id: 'r-sh-wy',
    fromId: 'shanghang',
    toId: 'wengyuan',
    stageIndex: 4,
    label: '上杭古基坑 → 翁源墨岭',
    yearTag: '明成化六年 · 1470',
    detail: '万一郎公自闽西入粤，首驻广东翁源翁城墨岭。',
    curveness: 0.2,
    major: true,
  },
  {
    id: 'r-wy-xf',
    fromId: 'wengyuan',
    toId: 'xinfeng',
    stageIndex: 4,
    label: '翁源墨岭 → 新丰遥田定公围',
    yearTag: '明成化十七年 · 1481',
    detail: '百一郎公择址新丰遥田建定公围，成为粤中北分支总祠。',
    curveness: 0.28,
    major: true,
  },
  {
    id: 'r-sh-mz',
    fromId: 'shanghang',
    toId: 'meizhou',
    stageIndex: 4,
    label: '上杭 / 闽赣 → 梅州五华·兴宁·大埔',
    yearTag: '明代',
    detail: '南下韩江与梅江流域，遍布五华、兴宁、大埔、梅县。',
    curveness: 0.24,
    major: true,
  },
  {
    id: 'r-mz-jx',
    fromId: 'meizhou',
    toId: 'jiexi',
    stageIndex: 4,
    label: '梅州 → 揭西 / 普宁',
    yearTag: '明代',
    detail: '由梅州南延榕江流域，落籍揭西、普宁一带。',
    curveness: 0.24,
    major: false,
  },
  {
    id: 'r-mz-hs',
    fromId: 'meizhou',
    toId: 'heshan',
    stageIndex: 4,
    label: '闽赣 / 粤东 → 广东鹤山',
    yearTag: '明代',
    detail: '西迁珠三角西翼五邑鹤山霄南、青文等地。',
    curveness: -0.18,
    major: false,
  },
  {
    id: 'r-ly-ra',
    fromId: 'luoyuan',
    toId: 'ruian',
    stageIndex: 4,
    label: '闽东罗源 → 浙南瑞安碗窑',
    yearTag: '明代',
    detail: '沿东南海岸北上浙南温州瑞安碗窑、平阳坑。',
    curveness: 0.22,
    major: true,
  },
  {
    id: 'r-sc-hn',
    fromId: 'shicheng',
    toId: 'hunan',
    stageIndex: 4,
    label: '江西 → 湖南资兴·衡山·湘乡',
    yearTag: '明初 · 江西填湖广',
    detail: '西越罗霄山入湘南、湘中，开基资兴、衡山与湘乡。',
    curveness: 0.2,
    major: true,
  },
  {
    id: 'r-sc-mc',
    fromId: 'shicheng',
    toId: 'macheng',
    stageIndex: 4,
    label: '江西 → 湖北黄冈麻城',
    yearTag: '明代',
    detail: '北上大别山南麓黄冈麻城，为后世入川积蓄宗支力量。',
    curveness: -0.2,
    major: true,
  },
  // 阶段 5：清代至近现代
  {
    id: 'r-xf-qy',
    fromId: 'xinfeng',
    toId: 'qingyuan',
    stageIndex: 5,
    label: '新丰定公围 → 清远龙塘定安（井头寮 / 合胜）',
    yearTag: '清代',
    detail: '百一郎公后裔西进清远龙塘定安，开基井头寮、合胜诸村。',
    curveness: 0.24,
    major: true,
  },
  {
    id: 'r-xf-fg',
    fromId: 'xinfeng',
    toId: 'fogang',
    stageIndex: 5,
    label: '新丰定公围 → 佛冈水头仓边',
    yearTag: '明末清初',
    detail: '西入潖江谷地落籍佛冈水头仓边，宗祠字辈绵延至今。',
    curveness: -0.26,
    major: false,
  },
  {
    id: 'r-mc-cd',
    fromId: 'macheng',
    toId: 'chengdu',
    stageIndex: 5,
    label: '湖广麻城 → 成都新都 / 犍为',
    yearTag: '清康熙至乾隆',
    detail: '湖广填四川大迁徙，温氏溯江入川扎根成都平原与岷江沿岸。',
    curveness: 0.2,
    major: true,
  },
  {
    id: 'r-hn-cq',
    fromId: 'hunan',
    toId: 'chongqing',
    stageIndex: 5,
    label: '湖南 → 重庆合川 / 黔江',
    yearTag: '清代 · 湖广填四川',
    detail: '自湘楚西入武陵山与嘉陵江流域，落籍重庆黔江、合川。',
    curveness: -0.2,
    major: true,
  },
  {
    id: 'r-mz-pd',
    fromId: 'meizhou',
    toId: 'pingdong',
    stageIndex: 5,
    label: '粤东梅州 → 台湾屏东美浓',
    yearTag: '清康乾年间',
    detail: '渡黑水沟垦拓高屏六堆，建万峦温半庄与美浓公厅。',
    curveness: 0.22,
    major: true,
  },
  {
    id: 'r-mz-xz',
    fromId: 'meizhou',
    toId: 'xinzhu',
    stageIndex: 5,
    label: '粤东 / 闽西 → 台湾新竹桃园',
    yearTag: '清乾隆至道光',
    detail: '渡海北台开基新竹太原第与桃园杨梅、龙潭等地。',
    curveness: -0.16,
    major: false,
  },
  {
    id: 'r-mz-hk',
    fromId: 'meizhou',
    toId: 'hongkong',
    stageIndex: 5,
    label: '粤东 → 香港大埔樟树滩 / 西贡',
    yearTag: '清代至近现代',
    detail: '南迁香港新界大埔樟树滩、西贡，形成百年宗族村落。',
    curveness: 0.24,
    major: false,
  },
  {
    id: 'r-jx-gx',
    fromId: 'jiexi',
    toId: 'guangxi',
    stageIndex: 5,
    label: '粤东 → 广西玉林 / 北海',
    yearTag: '清代',
    detail: '西拓桂东南玉林与北部湾北海合浦一带。',
    curveness: -0.18,
    major: false,
  },
  {
    id: 'r-ty-ln',
    fromId: 'taiyuan',
    toId: 'liaoning',
    stageIndex: 5,
    label: '华北太原 / 晋鲁冀 → 辽宁（闯关东）',
    yearTag: '清中后期至民国',
    detail: '华北温氏出山海关闯关东，先入辽东沈阳开垦定居。',
    curveness: 0.2,
    major: true,
  },
  {
    id: 'r-ln-hlj',
    fromId: 'liaoning',
    toId: 'heilongjiang',
    stageIndex: 5,
    label: '辽宁 → 吉林 / 黑龙江（闯关东）',
    yearTag: '清末至近现代',
    detail: '续北上松嫩平原，在吉林与黑龙江哈尔滨、肇州立屯建村。',
    curveness: 0.22,
    major: true,
  },
  {
    id: 'r-ty-gs',
    fromId: 'taiyuan',
    toId: 'gansu',
    stageIndex: 5,
    label: '太原 / 关中 → 甘肃河西',
    yearTag: '清代至近现代',
    detail: '沿渭河与黄河上游西进陕西关中及甘肃靖远、河西走廊。',
    curveness: -0.22,
    major: true,
  },
];

const MIGRATION_STAGES: MigrationStage[] = [
  {
    index: 0,
    era: '先秦',
    shortEra: '先秦',
    years: '前1046—前221',
    title: '河内古温邑得姓',
    subtitle: '西周受封温国 · 春秋晋卿温季以邑为姓',
    ancestors: ['苏忿生（己姓温国）', '晋大夫却至（姬姓温季）'],
    summary:
      '西周初年周武王封司寇苏忿生于温（今河南焦作温县），建立古温国；春秋时期晋国公族大夫却至受封食采温邑，号称「温季」。两脉最终融汇为一，子孙以封邑为姓，奠定中华温氏三千年河内肇基源头。',
    provinces: ['河南省'],
    links: [
      { label: '河南温县 · 古温国故城遗址', to: '/villages/ha-jz-wx-shangyuan', kind: 'village' },
      { label: '温县招贤乡 · 安乐寨古村', to: '/villages/ha-p4-jz-wx-anlezhai', kind: 'village' },
    ],
  },
  {
    index: 1,
    era: '汉魏',
    shortEra: '汉魏',
    years: '前202—316',
    title: '北迁山西太原祁县 · 确立太原堂总郡望',
    subtitle: '越太行立望族 · 晋阳「温氏六龙」声振天下',
    ancestors: ['温序', '温恢', '温羡（温氏六龙）'],
    summary:
      '秦汉至曹魏，温氏由河内温县北越太行迁居太原郡祁县，世代仕宦蝉联、诗书传家。西晋时温羡兄弟六人皆负清望，史称「温氏六龙」。自此无论温氏播迁四海何方，祠堂宗谱皆尊「太原郡」「太原堂」为共同文化郡望。',
    provinces: ['河南省', '山西省'],
    links: [
      { label: '山西祁县会善村 · 太原堂祖地', to: '/villages/sx-jz-qx-huishan', kind: 'village' },
      { label: '山西祁县古县镇 · 温曲村', to: '/villages/sx-p4-jz-qx-wenqu', kind: 'village' },
    ],
  },
  {
    index: 2,
    era: '晋唐',
    shortEra: '晋唐',
    years: '317—907',
    title: '衣冠南渡建康 · 盛唐一门三公耀长安',
    subtitle: '忠武公南镇江南 · 昭陵三公与济源左山十世金石',
    ancestors: ['温峤（东晋忠武公）', '温大雅 · 温彦博 · 温大有', '温佶（济源左山）', '温庭筠'],
    summary:
      '东晋初年太原温峤随衣冠南渡建康（南京），平定王敦、苏峻之乱，开启江南温氏世泽；盛唐贞观之际，温大雅、温彦博、温大有一门三兄弟皆位列公卿并陪葬昭陵；中晚唐支脉复南迁河南济源左山，十世金石蝉联不绝。',
    provinces: ['山西省', '江苏省', '陕西省', '河南省'],
    links: [
      { label: '数字特展 · 盛唐一门三公', to: '/special/tang-sangong', kind: 'special' },
      { label: '南京幕府山 · 东晋温峤家族墓地', to: '/villages/js-p3-nj-gl-wenqiaomudi', kind: 'village' },
      { label: '礼泉唐昭陵 · 温彦博墓遗存', to: '/villages/sn-p3-xy-lq-yanyu-wenyanbo', kind: 'village' },
      { label: '济源左山 · 唐温佶神道碑', to: '/villages/ha-p3-jy-pt-zuoshan', kind: 'village' },
    ],
  },
  {
    index: 3,
    era: '唐末宋元',
    shortEra: '唐末宋元',
    years: '880—1368',
    title: '南迁石城温坊宁都 · 宋元播迁闽西闽南',
    subtitle: '赣闽边区客家祖地成型 · 九郎公开基上杭古基坑',
    ancestors: ['温同保（铜宝公）', '宁都长乐四房', '九郎公温均全'],
    summary:
      '唐末五代中原板荡，温同保公南迁江西石城温坊，毗邻衍播宁都长乐四房；宋代翻越武夷山麓播迁福建宁化石壁，九郎公温均全一脉扎根上杭古基坑，另有支脉东进泉州安溪，奠定南方客家与闽南温氏核心大本营。',
    provinces: ['江西省', '福建省'],
    links: [
      { label: '数字特展 · 石城宁化石壁播迁', to: '/special/hakka-shicheng', kind: 'special' },
      { label: '江西石城 · 温坊村', to: '/villages/jx-gz-sc-wf', kind: 'village' },
      { label: '江西宁都 · 石上温坊村', to: '/villages/jx-gz-nd-106012', kind: 'village' },
      { label: '福建宁化 · 石壁村', to: '/villages/fj-p3-sm-nh-shibi', kind: 'village' },
      { label: '福建上杭 · 临江温家祠', to: '/villages/fj-p3-ly-sh-wazijie', kind: 'village' },
      { label: '福建安溪 · 金谷景坑村', to: '/villages/fj-quanzhou-ax-jk', kind: 'village' },
    ],
  },
  {
    index: 4,
    era: '明代',
    shortEra: '明代',
    years: '1368—1644',
    title: '入粤墨岭定公围 · 开枝梅揭鹤与湘鄂浙南',
    subtitle: '1470 万一郎入翁源 · 1481 百一郎立定公围 · 多路大扩散',
    ancestors: ['万一郎公（1470）', '百一郎公（1481）', '嘉应州与五邑先祖', '江西填湖广诸支'],
    summary:
      '明成化六年（1470）万一郎公由上杭迁广东翁源墨岭，成化十七年（1481）百一郎公再迁新丰遥田定公围；同期闽赣温氏广布梅州五华、兴宁、大埔、揭西普宁与广东鹤山，闽东罗源北迁浙南瑞安碗窑，江西西入湖南资兴衡山与湖北黄冈麻城。',
    provinces: ['广东省', '浙江省', '湖南省', '湖北省', '福建省', '江西省'],
    links: [
      { label: '数字特展 · 万一郎公入粤播迁', to: '/special/wanyilang', kind: 'special' },
      { label: '翁源翁城 · 墨岭村', to: '/villages/gd-p4-sg-wy-wc-ml', kind: 'village' },
      { label: '新丰遥田 · 定公围', to: '/villages/gd-sg-xf-yt-dgw', kind: 'village' },
      { label: '五华三源 · 荣槐楼', to: '/villages/gd-mz-wh-zs-sy', kind: 'village' },
      { label: '鹤山霄南 · 大霖温公祠', to: '/villages/gd-jm-hs-xn', kind: 'village' },
      { label: '浙南瑞安 · 碗窑村', to: '/villages/zj-wz-ra-wanyao', kind: 'village' },
      { label: '湖南资兴 · 温氏聚落', to: '/villages/hn-p3-cz-zx-xingning-baijiadong', kind: 'village' },
      { label: '湖北麻城 · 温家湾', to: '/villages/hb-p4-hg-mc-yanhe-wenjiawan', kind: 'village' },
    ],
  },
  {
    index: 5,
    era: '清代至近现代',
    shortEra: '清至现当代',
    years: '1644—今',
    title: '播迁清远川渝台港桂 · 闯关东与大西北',
    subtitle: '湖广填四川 · 渡海赴台港 · 晋鲁冀闯关东 · 遍布神州三十四省',
    ancestors: ['清远井头寮 / 合胜 / 仓边开基祖', '入川入台先民', '闯关东与西迁宗支'],
    summary:
      '清代以来温氏迎来全域大播迁：新丰定公围分迁清远龙塘定安井头寮、合胜及佛冈仓边；湖广麻城与湘南支脉随「湖广填四川」落籍成都新都、犍为与重庆合川黔江；粤东闽西渡海台湾屏东美浓、新竹桃园并迁香港大埔樟树滩与广西玉林北海；华北温氏则北上闯关东辽宁吉黑、西进关中甘肃河西。',
    provinces: [
      '广东省',
      '四川省',
      '重庆市',
      '台湾省',
      '香港特别行政区',
      '广西壮族自治区',
      '辽宁省',
      '吉林省',
      '黑龙江省',
      '陕西省',
      '甘肃省',
    ],
    links: [
      { label: '清远龙塘 · 井头寮村', to: '/villages/gd-qy-qc-lt-jtl', kind: 'village' },
      { label: '清远龙塘 · 合胜村', to: '/villages/gd-qy-qc-lt-hs', kind: 'village' },
      { label: '佛冈水头 · 仓边村', to: '/villages/gd-qy-fg-st-cb', kind: 'village' },
      { label: '成都新都 · 温氏世家', to: '/villages/sc-p4-cd-xd-gh', kind: 'village' },
      { label: '重庆合川 · 温家村', to: '/villages/cq-hc-cj-wjc', kind: 'village' },
      { label: '台湾屏东 · 万峦温半庄', to: '/villages/tw-p3-pt-wl-wl', kind: 'village' },
      { label: '台湾新竹 · 太原第古厝', to: '/villages/tw-hsz-tyd', kind: 'village' },
      { label: '香港大埔 · 樟树滩村', to: '/villages/hk-tp-zst', kind: 'village' },
      { label: '黑龙江哈尔滨 · 温家窝棚', to: '/villages/hl-hrb-wjw', kind: 'village' },
      { label: '甘肃靖远 · 平堡村', to: '/villages/gs-p3-by-jy-pb', kind: 'village' },
    ],
  },
];

const NODE_MAP: Record<string, MigrationNode> = Object.fromEntries(
  MIGRATION_NODES.map((n) => [n.id, n])
);

const DEFAULT_CHINA_CENTER: [number, number] = [108.6, 33.8];

function isTouchLikeDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth < 768 ||
    Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  );
}

export const MigrationHistoryMap: React.FC<MigrationHistoryMapProps> = ({
  height,
  initialStage = 0,
  className = '',
}) => {
  const { theme } = useApp();
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  const clampedInitial = Math.max(0, Math.min(MIGRATION_STAGES.length - 1, initialStage));
  const [activeStage, setActiveStage] = useState<number>(clampedInitial);
  const [viewMode, setViewMode] = useState<ViewScopeMode>('cumulative');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [loopEnabled, setLoopEnabled] = useState<boolean>(false);

  const [loadedMap, setLoadedMap] = useState<{ mapKey: string; featureNames: string[] } | null>(
    null
  );
  const [loadingMap, setLoadingMap] = useState<boolean>(true);
  const [mapError, setMapError] = useState<string | null>(null);

  // 移动端默认开启「滑页优先」（roam: false），桌面端默认可缩放漫游
  const [roamEnabled, setRoamEnabled] = useState<boolean>(() => !isTouchLikeDevice());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const defaultZoom = useMemo(() => (isTouchLikeDevice() ? 1.16 : 1.24), []);
  const [zoomLevel, setZoomLevel] = useState<number>(defaultZoom);
  const [viewResetCounter, setViewResetCounter] = useState<number>(0);

  // 选中的地图标点（用于点击标点后在下方展示快速直达条，不打断播放）
  const [focusedNode, setFocusedNode] = useState<MigrationNode | null>(null);

  // 懒加载高清导出弹窗
  const [exportOpen, setExportOpen] = useState<boolean>(false);
  const [mapSnapshotUrl, setMapSnapshotUrl] = useState<string>('');

  const currentStage = MIGRATION_STAGES[activeStage];
  const stageIntervalMs = speed === 1.5 ? 2150 : 3200;

  // 复用本站离线全国底图加载器（/geo/100000.json）
  useEffect(() => {
    let cancelled = false;
    setLoadingMap(true);
    setMapError(null);
    ensureMapLoaded('china')
      .then((res) => {
        if (!cancelled) {
          setLoadedMap(res);
          setLoadingMap(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : '离线全国底图加载失败');
          setLoadingMap(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 自动播放定时推进（1× 约 3.2 秒，1.5× 约 2.15 秒）
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveStage((prev) => {
        if (prev < MIGRATION_STAGES.length - 1) {
          return prev + 1;
        }
        if (loopEnabled) {
          return 0;
        }
        setIsPlaying(false);
        return prev;
      });
    }, stageIntervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, stageIntervalMs, loopEnabled]);

  // 切换朝代时清空不相关的临时选中节点
  useEffect(() => {
    setFocusedNode((prev) => {
      if (!prev) return null;
      if (viewMode === 'current' && prev.stageIndex !== activeStage) return null;
      if (prev.stageIndex > activeStage) return null;
      return prev;
    });
  }, [activeStage, viewMode]);

  // 全屏沉浸模式控制与 Escape 退出
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const t = window.setTimeout(() => chartRef.current?.resize(), 70);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(t);
      window.setTimeout(() => chartRef.current?.resize(), 70);
    };
  }, [isFullscreen]);

  // 初始化与自适应 ECharts 实例
  useEffect(() => {
    if (!chartContainerRef.current) return;
    const instance = echarts.init(chartContainerRef.current);
    chartRef.current = instance;

    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(chartContainerRef.current);

    return () => {
      observer.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  // 计算当前可视路线与节点
  const { currentRoutes, pastRoutes, currentHubNodes, currentTransitNodes, pastNodes } =
    useMemo(() => {
      const cRoutes = MIGRATION_ROUTES.filter((r) => r.stageIndex === activeStage);
      const pRoutes =
        viewMode === 'cumulative'
          ? MIGRATION_ROUTES.filter((r) => r.stageIndex < activeStage)
          : [];

      const activeNodeIds = new Set<string>();
      for (const n of MIGRATION_NODES) {
        if (n.stageIndex === activeStage) activeNodeIds.add(n.id);
      }
      for (const r of cRoutes) {
        activeNodeIds.add(r.fromId);
        activeNodeIds.add(r.toId);
      }

      const cHubs: MigrationNode[] = [];
      const cTransits: MigrationNode[] = [];
      for (const id of activeNodeIds) {
        const node = NODE_MAP[id];
        if (!node) continue;
        // 本朝新增的核心枢纽用脉冲波纹突出；本朝出发点若属前朝则以过境节点托底
        if (node.stageIndex === activeStage && node.role === 'hub') {
          cHubs.push(node);
        } else {
          cTransits.push(node);
        }
      }

      const pNodes =
        viewMode === 'cumulative'
          ? MIGRATION_NODES.filter(
              (n) => n.stageIndex < activeStage && !activeNodeIds.has(n.id)
            )
          : [];

      return {
        currentRoutes: cRoutes,
        pastRoutes: pRoutes,
        currentHubNodes: cHubs,
        currentTransitNodes: cTransits,
        pastNodes: pNodes,
      };
    }, [activeStage, viewMode]);

  // 渲染 ECharts 演进地图配置
  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || !loadedMap) return;
    if (!echarts.getMap(loadedMap.mapKey)) return;

    const isMuseum = theme === 'museum';
    const isSmallScreen = typeof window !== 'undefined' && window.innerWidth < 640;
    const isFast = speed === 1.5;

    // 双主题色板（chronicle 朱砂金棕 & museum 黛青雅金）
    const palette = isMuseum
      ? {
          land: '#EBE7DF',
          landBorder: '#A9B6B7',
          landHover: '#DCE8E7',
          activeProvince: '#D5E5E4',
          pastProvince: '#E3EBE9',
          provinceLabel: '#556569',
          activeLine: '#1D5456',
          activeLineGlow: '#C49A45',
          activeMinorLine: '#3B7A7C',
          pastLine: 'rgba(92, 128, 130, 0.34)',
          hubColor: '#1D5456',
          hubRing: '#C49A45',
          transitColor: '#9C7938',
          pastNodeColor: 'rgba(92, 120, 122, 0.52)',
          labelBg: 'rgba(255, 255, 255, 0.9)',
          labelBorder: 'rgba(29, 84, 86, 0.28)',
          labelText: '#14292B',
          tooltipBg: 'rgba(22, 34, 37, 0.95)',
          tooltipBorder: '#3B6E70',
          tooltipAccent: '#DFC07A',
        }
      : {
          land: '#F2EBDC',
          landBorder: '#C3AF90',
          landHover: '#EAD5C2',
          activeProvince: '#ECD4C4',
          pastProvince: '#EFE3D0',
          provinceLabel: '#6B5C4A',
          activeLine: '#9A3328',
          activeLineGlow: '#D88E26',
          activeMinorLine: '#B85A34',
          pastLine: 'rgba(154, 108, 72, 0.32)',
          hubColor: '#9A3328',
          hubRing: '#D28B28',
          transitColor: '#B56B24',
          pastNodeColor: 'rgba(145, 110, 82, 0.5)',
          labelBg: 'rgba(255, 253, 247, 0.92)',
          labelBorder: 'rgba(154, 51, 40, 0.28)',
          labelText: '#2A1D15',
          tooltipBg: 'rgba(35, 27, 21, 0.95)',
          tooltipBorder: '#9A543E',
          tooltipAccent: '#EAC584',
        };

    // 淡染当前与历史涉及的省级行政区
    const activeProvSet = new Set(currentStage.provinces);
    const pastProvSet = new Set<string>();
    if (viewMode === 'cumulative') {
      for (let i = 0; i < activeStage; i++) {
        for (const p of MIGRATION_STAGES[i].provinces) {
          if (!activeProvSet.has(p)) pastProvSet.add(p);
        }
      }
    }

    const geoRegions = loadedMap.featureNames
      .filter((name) => activeProvSet.has(name) || pastProvSet.has(name))
      .map((name) => ({
        name,
        itemStyle: {
          areaColor: activeProvSet.has(name) ? palette.activeProvince : palette.pastProvince,
        },
      }));

    const series: echarts.SeriesOption[] = [];

    // 1. 前朝历史遗留轨迹（累计全脉模式淡化显示）
    if (pastRoutes.length > 0) {
      series.push({
        name: '前朝已成脉络',
        type: 'lines',
        coordinateSystem: 'geo',
        zlevel: 1,
        silent: false,
        effect: { show: false },
        lineStyle: {
          color: palette.pastLine,
          width: 1.4,
          type: 'dashed',
          curveness: 0.2,
        },
        data: pastRoutes.map((r) => ({
          name: r.label,
          coords: [NODE_MAP[r.fromId].coords, NODE_MAP[r.toId].coords],
          lineStyle: { curveness: r.curveness ?? 0.2 },
          routeInfo: r,
        })) as unknown as Record<string, unknown>[],
      });
    }

    // 2. 前朝过境历史标点（累计全脉模式淡化显示）
    if (pastNodes.length > 0) {
      series.push({
        name: '前朝历史节点',
        type: 'scatter',
        coordinateSystem: 'geo',
        zlevel: 2,
        symbolSize: isSmallScreen ? 5.5 : 6.5,
        itemStyle: {
          color: palette.pastNodeColor,
          borderColor: 'rgba(255,255,255,0.75)',
          borderWidth: 1,
        },
        label: { show: false },
        emphasis: {
          scale: 1.5,
          label: {
            show: true,
            formatter: (p: unknown) =>
              (p as { data?: { nodeInfo?: MigrationNode } }).data?.nodeInfo?.shortLabel || '',
            position: 'top',
            fontSize: 10,
            color: palette.labelText,
            backgroundColor: palette.labelBg,
            padding: [2, 5],
            borderRadius: 4,
          },
        },
        data: pastNodes.map((n) => ({
          name: n.name,
          value: [...n.coords, 1],
          nodeInfo: n,
        })) as unknown as Record<string, unknown>[],
      });
    }

    // 3. 当朝流光飞线动画（lines + arrow 拖尾）
    if (currentRoutes.length > 0) {
      series.push({
        name: `${currentStage.era}迁徙流光`,
        type: 'lines',
        coordinateSystem: 'geo',
        zlevel: 3,
        effect: {
          show: true,
          period: isFast ? 3.1 : 4.4,
          trailLength: 0.35,
          symbol: 'arrow',
          symbolSize: isSmallScreen ? 5.5 : 6.8,
          color: palette.activeLineGlow,
        },
        lineStyle: {
          color: palette.activeLine,
          width: isSmallScreen ? 1.8 : 2.2,
          opacity: 0.82,
          curveness: 0.22,
        },
        emphasis: {
          lineStyle: {
            width: 3.4,
            opacity: 1,
            color: palette.activeLineGlow,
          },
        },
        data: currentRoutes.map((r) => ({
          name: r.label,
          coords: [NODE_MAP[r.fromId].coords, NODE_MAP[r.toId].coords],
          lineStyle: {
            curveness: r.curveness ?? 0.22,
            width: r.major ? (isSmallScreen ? 2.1 : 2.6) : isSmallScreen ? 1.4 : 1.75,
            color: r.major ? palette.activeLine : palette.activeMinorLine,
            opacity: r.major ? 0.88 : 0.72,
          },
          routeInfo: r,
        })) as unknown as Record<string, unknown>[],
      });
    }

    // 4. 当朝过境/支脉标点（scatter）
    if (currentTransitNodes.length > 0) {
      series.push({
        name: '当朝过境与支脉节点',
        type: 'scatter',
        coordinateSystem: 'geo',
        zlevel: 4,
        symbolSize: isSmallScreen ? 8 : 9.5,
        itemStyle: {
          color: palette.transitColor,
          borderColor: '#FFFFFF',
          borderWidth: 1.6,
          shadowBlur: 6,
          shadowColor: 'rgba(0,0,0,0.18)',
        },
        label: {
          show: !isSmallScreen || currentTransitNodes.length <= 5,
          formatter: (p: unknown) =>
            (p as { data?: { nodeInfo?: MigrationNode } }).data?.nodeInfo?.shortLabel || '',
          fontSize: isSmallScreen ? 9.5 : 10.5,
          fontWeight: 500,
          color: palette.labelText,
          backgroundColor: palette.labelBg,
          borderColor: palette.labelBorder,
          borderWidth: 0.8,
          borderRadius: 4,
          padding: [2, 5],
          distance: 6,
        },
        labelLayout: { hideOverlap: true },
        emphasis: { scale: 1.4 },
        data: currentTransitNodes.map((n) => ({
          name: n.name,
          value: [...n.coords, 1],
          label: { position: n.labelPosition || 'top' },
          nodeInfo: n,
        })) as unknown as Record<string, unknown>[],
      });
    }

    // 5. 当朝核心枢纽脉冲标点（effectScatter）
    if (currentHubNodes.length > 0) {
      series.push({
        name: '核心迁徙枢纽',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        zlevel: 5,
        showEffectOn: 'render',
        rippleEffect: {
          brushType: 'stroke',
          scale: activeStage === 0 ? 4.4 : 3.4,
          period: isFast ? 3.0 : 4.2,
          number: 3,
        },
        symbolSize: activeStage === 0 ? (isSmallScreen ? 14 : 17) : isSmallScreen ? 10.5 : 13,
        itemStyle: {
          color: palette.hubColor,
          borderColor: '#FFFFFF',
          borderWidth: 2,
          shadowBlur: 12,
          shadowColor: palette.hubRing,
        },
        label: {
          show: true,
          formatter: (p: unknown) =>
            (p as { data?: { nodeInfo?: MigrationNode } }).data?.nodeInfo?.shortLabel || '',
          fontSize: isSmallScreen ? 10 : 11.5,
          fontWeight: 700,
          color: '#FFFFFF',
          backgroundColor: palette.hubColor,
          borderColor: 'rgba(255,255,255,0.4)',
          borderWidth: 1,
          borderRadius: 5,
          padding: [3, 7],
          distance: 8,
        },
        labelLayout: { hideOverlap: true },
        emphasis: { scale: 1.3 },
        data: currentHubNodes.map((n) => ({
          name: n.name,
          value: [...n.coords, 1],
          label: { position: n.labelPosition || 'top' },
          nodeInfo: n,
        })) as unknown as Record<string, unknown>[],
      });
    }

    const option: echarts.EChartsOption = {
      backgroundColor: 'transparent',
      animationDuration: 650,
      animationDurationUpdate: 550,
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        borderWidth: 1,
        padding: [10, 13],
        textStyle: { color: '#F9F8F4', fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            data?: { nodeInfo?: MigrationNode; routeInfo?: MigrationRoute };
            name?: string;
          };
          if (p.data?.nodeInfo) {
            const n = p.data.nodeInfo;
            return `
              <div style="max-width:255px;white-space:normal;line-height:1.55">
                <div style="font-size:10px;color:${palette.tooltipAccent};letter-spacing:0.04em">${n.eraTag}</div>
                <div style="font-weight:700;font-size:13.5px;margin:2px 0 4px">${n.name}</div>
                ${
                  n.ancestor
                    ? `<div style="font-size:11px;color:${palette.tooltipAccent};margin-bottom:4px">先祖脉络：${n.ancestor}</div>`
                    : ''
                }
                <div style="font-size:11.5px;opacity:0.9">${n.note}</div>
                ${
                  n.linkTo
                    ? `<div style="margin-top:6px;font-size:11px;color:${palette.tooltipAccent};opacity:0.95">点击标点可展开关联村档入口 →</div>`
                    : ''
                }
              </div>
            `;
          }
          if (p.data?.routeInfo) {
            const r = p.data.routeInfo;
            return `
              <div style="max-width:245px;white-space:normal;line-height:1.55">
                <div style="font-size:10px;color:${palette.tooltipAccent}">${r.yearTag}</div>
                <div style="font-weight:700;font-size:13px;margin:2px 0 4px">${r.label}</div>
                <div style="font-size:11.5px;opacity:0.9">${r.detail}</div>
              </div>
            `;
          }
          return p.name ? `<div style="font-weight:600">${p.name}</div>` : '';
        },
      },
      geo: {
        map: loadedMap.mapKey,
        roam: isFullscreen || roamEnabled,
        zoom: zoomLevel,
        center: DEFAULT_CHINA_CENTER,
        scaleLimit: { min: 0.9, max: 5.5 },
        label: {
          show: !isSmallScreen,
          fontSize: 8.5,
          color: palette.provinceLabel,
          formatter: (p: { name: string }) => shortProvinceName(p.name),
        },
        itemStyle: {
          areaColor: palette.land,
          borderColor: palette.landBorder,
          borderWidth: 0.85,
        },
        emphasis: {
          label: { show: !isSmallScreen, color: palette.labelText, fontWeight: 600 },
          itemStyle: { areaColor: palette.landHover },
        },
        regions: geoRegions,
      },
      series,
    };

    instance.setOption(option, true);

    instance.off('click');
    instance.on('click', (params: unknown) => {
      const p = params as { data?: { nodeInfo?: MigrationNode } };
      if (p.data?.nodeInfo) {
        const clicked = p.data.nodeInfo;
        setFocusedNode(clicked);
        if (clicked.stageIndex !== activeStage) {
          setIsPlaying(false);
          setActiveStage(clicked.stageIndex);
        }
      }
    });
  }, [
    loadedMap,
    activeStage,
    viewMode,
    theme,
    speed,
    roamEnabled,
    isFullscreen,
    zoomLevel,
    viewResetCounter,
    currentStage,
    currentRoutes,
    pastRoutes,
    currentHubNodes,
    currentTransitNodes,
    pastNodes,
  ]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (!prev && activeStage === MIGRATION_STAGES.length - 1) {
        setActiveStage(0);
      }
      return !prev;
    });
  }, [activeStage]);

  const handleSelectStage = useCallback((idx: number) => {
    setIsPlaying(false);
    setActiveStage(idx);
  }, []);

  const handleStep = useCallback((delta: number) => {
    setIsPlaying(false);
    setActiveStage((prev) => {
      const next = prev + delta;
      if (next < 0) return MIGRATION_STAGES.length - 1;
      if (next >= MIGRATION_STAGES.length) return 0;
      return next;
    });
  }, []);

  const handleResetView = useCallback(() => {
    setZoomLevel(defaultZoom);
    setViewResetCounter((c) => c + 1);
  }, [defaultZoom]);

  const handleOpenExport = useCallback(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const bg = theme === 'museum' ? '#f8f6f2' : '#f7f2e7';
    const snapshot = chart.getDataURL({
      type: 'png',
      pixelRatio: isTouchLikeDevice() ? 2.5 : 3,
      backgroundColor: bg,
    });
    setMapSnapshotUrl(snapshot);
    setExportOpen(true);
  }, [theme]);

  const handleRenderExportPng = useCallback(
    async (mode: ExportMode) => {
      const { composeDiagramPng } = await import('../utils/exportDiagramPng');
      return composeDiagramPng(mapSnapshotUrl, {
        title: `温氏三千年迁徙演进图 · ${currentStage.era}（${currentStage.years}）`,
        subtitle: `${currentStage.title} · ${viewMode === 'cumulative' ? '累计全脉视图' : '仅看当朝视图'}`,
        shareUrl:
          typeof window !== 'undefined'
            ? window.location.href
            : 'https://www.wenxing.wiki/lineage',
        theme,
        mode,
        badgeText: '三千年迁徙演进图',
      });
    },
    [mapSnapshotUrl, currentStage, viewMode, theme]
  );

  const resolvedMapHeight = useMemo(() => {
    if (height) return `${height}px`;
    return isTouchLikeDevice() ? '370px' : '500px';
  }, [height]);

  return (
    <section
      className={`exhibit-card overflow-hidden rounded-2xl ${className}`}
      aria-label="温氏三千年迁徙动态演进地图"
    >
      {/* 顶部策展控制栏 */}
      <div className="border-b border-borderc bg-surface-muted/55 px-4 py-3.5 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>三千年迁徙动态演进</span>
              </span>
              <span className="text-[11px] text-ink-muted">
                离线全国行政底图 · 真实史料六大朝代 · 第 {activeStage + 1} /{' '}
                {MIGRATION_STAGES.length} 阶段
              </span>
            </div>
            <h3 className="mt-1.5 font-serif text-base font-bold text-ink sm:text-lg">
              {currentStage.era}（{currentStage.years}）· {currentStage.title}
            </h3>
          </div>

          {/* 播放、节奏与全脉/当朝切换控件 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-accent px-3.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" />
                  <span>暂停演进</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {activeStage === MIGRATION_STAGES.length - 1 ? '重播三千年' : '一键演进'}
                  </span>
                </>
              )}
            </button>

            <div className="inline-flex h-9 items-center rounded-xl border border-borderc bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSpeed(1)}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  speed === 1 ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
                title="常规节奏：每阶段约 3.2 秒"
              >
                1×
              </button>
              <button
                type="button"
                onClick={() => setSpeed(1.5)}
                className={`rounded-lg px-2 py-1 font-medium transition ${
                  speed === 1.5 ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
                title="明快节奏：每阶段约 2.15 秒"
              >
                1.5×
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLoopEnabled((v) => !v)}
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition ${
                loopEnabled
                  ? 'border-accent/50 bg-accent-soft text-accent'
                  : 'border-borderc bg-surface text-ink-muted hover:text-ink'
              }`}
              title={loopEnabled ? '已开启循环播放' : '播完末代自动停留（点击开启循环）'}
              aria-pressed={loopEnabled}
            >
              <Repeat className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{loopEnabled ? '循环中' : '播完停'}</span>
            </button>

            <div
              className="inline-flex h-9 items-center rounded-xl border border-borderc bg-surface p-0.5 text-xs"
              role="group"
              aria-label="迁徙轨迹显示模式"
            >
              <button
                type="button"
                onClick={() => setViewMode('cumulative')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'cumulative'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" />
                <span>累计全脉</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('current')}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'current'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <History className="h-3 w-3 shrink-0" />
                <span>仅看当朝</span>
              </button>
            </div>
          </div>
        </div>

        {/* 六大朝代时间轴胶囊导航 */}
        <div className="mt-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="上一朝代"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface text-ink-muted transition hover:border-accent hover:text-accent"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
          </button>

          <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
            {MIGRATION_STAGES.map((stage) => {
              const isActive = stage.index === activeStage;
              const isPassed = stage.index < activeStage;
              return (
                <button
                  key={stage.index}
                  type="button"
                  onClick={() => handleSelectStage(stage.index)}
                  className={`group relative shrink-0 rounded-xl border px-3 py-1.5 text-left transition ${
                    isActive
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : isPassed && viewMode === 'cumulative'
                        ? 'border-accent/30 bg-accent-soft/75 text-ink hover:border-accent'
                        : 'border-borderc bg-surface text-ink-muted hover:border-accent/50 hover:text-ink'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : isPassed && viewMode === 'cumulative'
                            ? 'bg-accent/15 text-accent'
                            : 'bg-surface-muted text-ink-muted'
                      }`}
                    >
                      {stage.index + 1}
                    </span>
                    <span className="whitespace-nowrap">{stage.shortEra}</span>
                  </div>
                  <div
                    className={`mt-0.5 whitespace-nowrap font-mono text-[10px] ${
                      isActive ? 'text-white/85' : 'text-ink-muted'
                    }`}
                  >
                    {stage.years}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="下一朝代"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderc bg-surface text-ink-muted transition hover:border-accent hover:text-accent"
          >
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        </div>
      </div>

      {/* 地图主画布区（支持全屏沉浸演进） */}
      <div
        className={
          isFullscreen
            ? 'fixed inset-0 z-50 flex flex-col bg-surface'
            : 'relative w-full bg-canvas/55'
        }
      >
        {isFullscreen && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-borderc bg-surface-muted/95 px-4 py-2.5">
            <div className="min-w-0">
              <div className="truncate font-serif text-sm font-bold text-ink sm:text-base">
                温氏三千年迁徙演进图 · {currentStage.era}（{currentStage.years}）
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {currentStage.title} · 全屏沉浸模式已解锁单指拖动与滚轮缩放
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-accent px-3 text-xs font-semibold text-white transition hover:opacity-95"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 shrink-0" />
                    <span>暂停</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 shrink-0" />
                    <span>演进</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewMode((m) => (m === 'cumulative' ? 'current' : 'cumulative'))
                }
                className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-borderc bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-accent"
              >
                <Layers className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>{viewMode === 'cumulative' ? '累计全脉' : '仅看当朝'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-3 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white"
              >
                <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                <span>退出全屏</span>
              </button>
            </div>
          </div>
        )}

        <div className={`relative w-full ${isFullscreen ? 'min-h-0 flex-1' : ''}`}>
          {/* 左上角朝代纪年浮标与图例提示 */}
          <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[78%] sm:max-w-xs">
            <div className="rounded-xl border border-borderc/90 bg-surface/92 px-3 py-2 shadow-sm backdrop-blur-sm">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-accent">
                <span
                  className={`inline-block h-2 w-2 rounded-full bg-accent ${
                    isPlaying ? 'animate-pulse' : ''
                  }`}
                />
                <span>
                  {currentStage.era} · {currentStage.years}
                </span>
              </div>
              <div className="mt-0.5 text-xs font-bold text-ink">{currentStage.title}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-ink-muted">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-2 w-2 rounded-full bg-accent" />
                  核心枢纽
                </span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: theme === 'museum' ? '#9C7938' : '#B56B24' }}
                  />
                  支脉/过境
                </span>
                {viewMode === 'cumulative' && activeStage > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <span className="inline-block w-3 border-t border-dashed border-ink-muted/70" />
                    前朝脉络
                  </span>
                )}
              </div>
            </div>
          </div>

          {loadingMap && !loadedMap && (
            <div
              style={{ height: isFullscreen ? '100%' : resolvedMapHeight }}
              className="flex items-center justify-center text-xs text-ink-muted"
            >
              正在加载离线全国行政底图…
            </div>
          )}

          {mapError && !loadedMap && (
            <div
              style={{ height: isFullscreen ? '100%' : resolvedMapHeight }}
              className="flex items-center justify-center px-4 text-center text-xs text-red-600"
            >
              离线底图加载异常：{mapError}
            </div>
          )}

          <div
            ref={chartContainerRef}
            style={{
              height: isFullscreen ? '100%' : resolvedMapHeight,
              touchAction: isFullscreen || roamEnabled ? 'none' : 'pan-y',
            }}
            className="w-full select-none"
          />

          {/* 右下角防滑动冲突开关 + 缩放 + 导出 + 全屏工具条 */}
          <div className="absolute bottom-2.5 right-2.5 z-10 flex flex-wrap items-center gap-1 rounded-lg border border-borderc bg-surface/95 p-1 text-[11px] shadow-sm backdrop-blur-sm">
            {!isFullscreen && (
              <button
                type="button"
                onClick={() => setRoamEnabled((v) => !v)}
                className={`inline-flex h-7 items-center justify-center gap-1 rounded px-2 font-medium transition ${
                  roamEnabled
                    ? 'bg-accent text-white'
                    : 'bg-canvas text-ink hover:bg-surface-muted'
                }`}
                title={roamEnabled ? '锁定地图，恢复页面顺滑上下滚动' : '解锁拖动与缩放地图'}
              >
                {roamEnabled ? (
                  <Move className="h-3 w-3 shrink-0" />
                ) : (
                  <Lock className="h-3 w-3 shrink-0" />
                )}
                <span className="whitespace-nowrap">
                  {roamEnabled ? '拖动缩放中' : '滑页优先'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(4.2, Number((z + 0.3).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
              aria-label="放大地图"
              title="放大地图"
            >
              <ZoomIn className="h-3.5 w-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(0.95, Number((z - 0.3).toFixed(2))))}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
              aria-label="缩小地图"
              title="缩小地图"
            >
              <ZoomOut className="h-3.5 w-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-ink transition hover:bg-surface-muted"
              aria-label="复位地图视野"
              title="复位地图视野"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={handleOpenExport}
              className="inline-flex h-7 items-center justify-center gap-1 rounded border border-accent/40 bg-accent-soft px-2 font-semibold text-accent transition hover:bg-accent hover:text-white"
              aria-label="导出当前迁徙演进图为高清 PNG 并分享"
              title="导出高清 PNG 并分享"
            >
              <Download className="h-3 w-3 shrink-0" />
              <span className="whitespace-nowrap">导出</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              className="inline-flex h-7 items-center justify-center gap-1 rounded border border-borderc bg-canvas px-2 font-medium text-ink transition hover:border-accent hover:text-accent"
              aria-label={isFullscreen ? '退出全屏沉浸模式' : '全屏沉浸演进模式'}
              title={isFullscreen ? '退出全屏' : '全屏沉浸演进'}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3 w-3 shrink-0" />
              ) : (
                <Maximize2 className="h-3 w-3 shrink-0" />
              )}
              <span className="hidden whitespace-nowrap sm:inline">
                {isFullscreen ? '退出' : '全屏'}
              </span>
            </button>
          </div>
        </div>

        {/* 全屏底部紧凑时间轴条 */}
        {isFullscreen && (
          <div className="border-t border-borderc bg-surface-muted/95 px-4 py-2.5">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {MIGRATION_STAGES.map((stage) => {
                const isActive = stage.index === activeStage;
                return (
                  <button
                    key={stage.index}
                    type="button"
                    onClick={() => handleSelectStage(stage.index)}
                    className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'border-accent bg-accent text-white shadow-sm'
                        : 'border-borderc bg-surface text-ink-muted hover:border-accent hover:text-ink'
                    }`}
                  >
                    {stage.shortEra} · {stage.years}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 点击地图标点后的快捷定位卡（不打断阅读与演进） */}
      {focusedNode && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-accent/25 bg-accent-soft/75 px-4 py-2.5 text-xs sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-accent" />
            <div className="min-w-0">
              <span className="font-semibold text-ink">{focusedNode.name}</span>
              <span className="mx-1.5 text-ink-muted">·</span>
              <span className="text-ink-muted">{focusedNode.note}</span>
            </div>
          </div>
          {focusedNode.linkTo && (
            <Link
              to={focusedNode.linkTo}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-white transition hover:opacity-95"
            >
              <span>直达档案</span>
              <ArrowRight className="h-3 w-3 shrink-0" />
            </Link>
          )}
        </div>
      )}

      {/* 地图下方：当前朝代策展史料卡片 */}
      <div className="border-t border-borderc bg-surface px-4 py-4 sm:px-5 sm:py-5">
        <div className="grid gap-4 lg:grid-cols-12">
          {/* 左侧：纪年、核心先祖、史实简述 */}
          <div className="min-w-0 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="seal-mark rounded px-2 py-0.5 text-xs font-bold text-accent">
                {currentStage.era}
              </span>
              <span className="font-mono text-xs font-semibold text-ink-muted">
                {currentStage.years}
              </span>
              <span className="text-xs text-ink-muted">· {currentStage.subtitle}</span>
            </div>

            <p className="mt-2.5 text-sm leading-relaxed text-ink">{currentStage.summary}</p>

            {/* 核心先祖标签 */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted">
                <Users className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span>核心先祖：</span>
              </span>
              {currentStage.ancestors.map((ancestor) => (
                <span
                  key={ancestor}
                  className="rounded-md border border-borderc bg-canvas px-2 py-0.5 text-[11px] font-medium text-ink"
                >
                  {ancestor}
                </span>
              ))}
            </div>
          </div>

          {/* 右侧：当朝主干路线清单 */}
          <div className="min-w-0 rounded-xl border border-borderc bg-canvas/75 p-3 lg:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span>当朝主干迁徙脉络</span>
              <span className="font-mono text-[11px] text-ink-muted">
                {currentRoutes.length > 0 ? `${currentRoutes.length} 条史载路线` : '肇基原点'}
              </span>
            </div>

            {currentRoutes.length === 0 ? (
              <div className="mt-2.5 rounded-lg border border-borderc/70 bg-surface px-3 py-2.5 text-xs text-ink-muted">
                <div className="font-semibold text-ink">河南焦作温县（古温邑）</div>
                <p className="mt-1 leading-relaxed">
                  黄河中游河内之地，温氏得姓原点。点击「一键演进」或右侧「汉魏」胶囊，开启向太原与神州四方的三千年壮阔迁徙。
                </p>
              </div>
            ) : (
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto pr-1 text-xs">
                {currentRoutes.map((route) => (
                  <li
                    key={route.id}
                    className="rounded-lg border border-borderc/70 bg-surface px-2.5 py-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{route.label}</span>
                      <span className="shrink-0 font-mono text-[10px] text-accent">
                        {route.yearTag}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">{route.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* 底部可点击直达对应村档与数字特展的跳转胶囊 */}
        <div className="mt-4 border-t border-borderc/80 pt-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span>直达本朝关联数字特展与实录村档</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentStage.links.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  item.kind === 'special'
                    ? 'border-accent bg-accent text-white shadow-sm hover:opacity-95'
                    : 'border-borderc bg-canvas text-ink hover:border-accent hover:bg-accent-soft hover:text-accent'
                }`}
              >
                {item.kind === 'special' ? (
                  <Sparkles className="h-3 w-3 shrink-0" />
                ) : (
                  <MapPin className="h-3 w-3 shrink-0 text-accent" />
                )}
                <span>{item.label}</span>
                <ArrowRight className="h-3 w-3 shrink-0 opacity-75" />
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* 懒加载高清 PNG 导出与分享弹窗 */}
      {exportOpen && (
        <Suspense fallback={null}>
          <GraphExportModal
            open={exportOpen}
            onClose={() => setExportOpen(false)}
            title={`温氏三千年迁徙演进图 · ${currentStage.era}`}
            subtitle={`${currentStage.years} · ${currentStage.title}`}
            fileName={`温氏三千年迁徙演进图-${currentStage.era}`}
            renderPng={handleRenderExportPng}
          />
        </Suspense>
      )}
    </section>
  );
};

export default MigrationHistoryMap;
