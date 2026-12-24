export type ThemeMode = 'museum' | 'chronicle';
export type FontScaleMode = 'normal' | 'large';
export type SourceGrade = 'A' | 'B' | 'C';
export type VerificationStatus = 'verified' | 'partial' | 'clue';
export type ImageKind = 'public_photo' | 'historical_doc' | 'location_map' | 'ai_guofeng' | 'ai_realistic';
export type CoordinatePrecision = 'exact' | 'town' | 'county';

export interface Coordinates {
  lng: number;
  lat: number;
  precision: CoordinatePrecision;
  target?: 'entrance' | 'center' | 'shrine';
  entranceVerified?: boolean;
  crs?: 'GCJ-02' | 'WGS84' | 'BD-09';
  source?: string;
  /** Recomputed across the full archive by auditNavigation. */
  navigation?: 'shared' | 'invalid' | 'restricted' | 'entrance' | 'center' | 'shrine';
  note?: string;
}

export interface AncestralHall {
  hallName: string; // 如：太原堂
  shrineName?: string; // 如：温氏宗祠
  locationNote?: string;
  description?: string;
}

export interface LineageInfo {
  founder: string; // 开基始祖或始迁祖
  generationNumber?: number | null; // 隶属第几世（不详可为 null）
  generationBase?: string; // 世次起算基准祖（极重要，如“入粤始祖九郎公起算”）
  branchId: string; // 关联支脉 ID
  branchName: string; // 支脉简称
  poemStartGeneration?: number; // 原谱明确的首字世次
  generationPoem?: string[]; // 字辈/派行数组
  generationPoemNote?: string; // 字辈说明与当前在世辈分参考
}

export interface MigrationNodeRef {
  derived?: boolean;
  findingItem?: string;
  targetFindingItem?: string;
  ownerPlace?: string; // 片区合档时，仅用该路线对应的本地地名
  graphLabel?: string;
  place: string;
  dynastyOrPeriod?: string;
  ancestor?: string;
  detail: string;
  villageId?: string; // 如能关联库内村落，支持点击跳转
}

export interface TimelineEvent {
  period: string; // 如：清末、明崇祯年间、1985年
  title: string;
  detail: string;
}

export interface MediaAsset {
  regionalFallback?: boolean;
  promptSubject?: string;
  subject?: string;
  url: string;
  caption: string;
  kind: ImageKind;
  source: string;
  sourceUrl?: string;
}

export interface NewsAndSource {
  title: string;
  publisher: string;
  date?: string;
  summary: string;
  url?: string;
  grade: SourceGrade;
}

export interface Village {
  id: string;
  name: string;
  aliases?: string[];
  regionPath: string[]; // [省/特别行政区, 市/地区, 区/县, 镇/街道, 行政村/自然村]
  city?: string; // 地级市（默认回退 regionPath[1]）
  district: string; // 冗余存区县，便于快速地图分组
  town: string;
  coordinates: Coordinates;
  clusterGroup: string; // 群落/支脉归类（地图着色）
  dialectGroup: '广府民系' | '客家民系' | '潮汕民系' | '广府与客家交融' | '潮汕与客家交融' | '待考';
  settlementType: '待考' | '温姓聚居村' | '多姓合居含温姓' | '宗祠/片区聚落';
  tags: string[];
  summary: string;
  introduction: string;
  ancestralHall: AncestralHall;
  lineage: LineageInfo;
  migrations: {
    from: MigrationNodeRef[];
    to: MigrationNodeRef[];
  };
  timeline: TimelineEvent[];
  images: MediaAsset[];
  newsAndSources: NewsAndSource[];
  auditGroup?: string;
  findings?: { url?: string; item: string; detail: string; source: string; status: string }[];
  verificationStatus: VerificationStatus;
  updatedAt: string;
  /** 构建期预计算的轻量索引字段（仅用于加速首屏加载，不落盘至源码 JSON） */
  _cov?: [number, number, number] | null;
  _fc?: number;
  _sc?: number;
  _shard?: string;
  _detailLoaded?: boolean;
}

export interface HistoryOriginCard {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  plainExplanation: string;
  keyFact: string;
}

export interface HistoryEpoch {
  id: string;
  era: string;
  years: string;
  title: string;
  summary: string;
  highlights: string[];
  illustration?: MediaAsset;
}

export interface HistoricalFigure {
  name: string;
  era: string;
  title: string;
  brief: string;
  culturalImpact: string;
}

export interface GlossaryItem {
  term: string;
  pinyin?: string;
  shortDef: string;
  plainDetail: string;
  example?: string;
}

export interface WenHistoryData {
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    lead: string;
    coverImage: MediaAsset;
    coverImages?: {
      url: string;
      caption: string;
      region?: string;
      kind?: ImageKind;
    }[];
  };
  origins: HistoryOriginCard[];
  hallMarks: {
    name: string;
    type: '郡望' | '堂号';
    meaning: string;
    plainNote: string;
  }[];
  timeline: HistoryEpoch[];
  figures: HistoricalFigure[];
  glossary: GlossaryItem[];
}

export interface LineageBranch {
  id: string;
  name: string;
  hallName: string;
  originRoute: string;
  baseAncestor: string;
  summary: string;
  color: string;
  generationPoem: string[];
  poemSourceNote: string;
  representativeAreas: string[];
}

export interface MigrationGraphNode {
  id: string;
  name: string;
  category: '发源地' | '中转祖地' | '广东枢纽' | '清远支脉/村落' | '广东其他地市村落' | '全国迁徙记录';
  era: string;
  description: string;
  villageId?: string;
}

export interface MigrationGraphEdge {
  status?: string;
  reference?: string;
  url?: string;
  detail?: string;
  source: string;
  target: string;
  label: string;
  era: string;
}

export interface LineageDataset {
  branches: LineageBranch[];
  graphNodes: MigrationGraphNode[];
  graphEdges: MigrationGraphEdge[];
}

export interface RegionDistrictMeta {
  name: string;
  adcode?: string;
  center: [number, number];
  stageNote?: string;
}

export interface RegionIndex {
  currentStage: string;
  levelLabels: {
    mainland: string[];
    hk: string[];
    mo: string[];
    tw: string[];
  };
  provinces: {
    name: string;
    regionType: 'mainland' | 'hk' | 'mo' | 'tw';
    status: 'active' | 'planned_p2' | 'planned_p3';
    cities: {
      name: string;
      slug?: string;
      adcode?: string;
      center?: [number, number];
      stageNote?: string;
      status: 'active' | 'planned_p2' | 'planned_p3';
      districts: RegionDistrictMeta[];
    }[];
  }[];
}
