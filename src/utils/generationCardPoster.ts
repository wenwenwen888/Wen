import QRCode from 'qrcode';

export type GenerationCardStyle = 'cinnabar' | 'museum';

export interface GenerationRankRow {
  /** 相对本人的代差：-4 高祖 .. 0 本人 .. +4 玄孙 */
  offset: number;
  /** 称谓主标签：高祖 / 曾祖 / 祖父 / 父亲 / 本人 / 儿子 / 孙子 / 曾孙 / 玄孙 */
  label: string;
  /** 辈分说明：上四代 / 本代 / 下四代 等 */
  tierLabel: string;
  /** 对应字辈汉字；超出派行首尾时为 null */
  char: string | null;
  /** 在字辈数组中的 0-based 下标；超出范围时为 null */
  index: number | null;
  /** 仅当原谱明确提供 poemStartGeneration 时计算确切世次，绝不虚构 */
  generationNumber: number | null;
  /** 超出字辈首尾标记 */
  outOfBounds: 'before' | 'after' | null;
}

export interface KinshipGapResult {
  /** 正数表示对方长于本人，负数表示对方晚于本人，0 表示平辈 */
  diff: number;
  /** 辈分差绝对值 */
  absDiff: number;
  /** 关系类型 */
  relation: 'elder' | 'peer' | 'younger';
  /** 一句话结论，例如「对方比您长 2 辈」 */
  headline: string;
  /** 传统礼仪称谓参考 */
  etiquetteTitle: string;
  /** 称谓补充说明 */
  etiquetteNote: string;
}

export interface GenerationCardPosterOptions {
  style: GenerationCardStyle;
  url: string;
  sourceType: 'village' | 'branch';
  sourceTitle: string;
  regionLabel?: string;
  hallName?: string;
  founder?: string;
  poemChars: string[];
  selectedIndex: number;
  poemStartGeneration?: number | null;
  poemNote?: string;
  userName?: string;
}

const SERIF =
  '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "SimSun", Georgia, serif';
const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';

const MEANINGLESS_VALUES = new Set(['待考', '待查', '待补', '不详', '暂无', '未知', '支系待考']);

export function isMeaningfulText(val?: string | null): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  return !MEANINGLESS_VALUES.has(trimmed);
}

/**
 * 将字辈数组统一展平为单字序列（兼容单字数组与整句诗行数组，剔除空白与标点，保留缺字占位符「□」）。
 */
export function flattenPoemChars(poem?: string[] | null): string[] {
  if (!Array.isArray(poem) || poem.length === 0) return [];
  const chars: string[] = [];
  for (const item of poem) {
    for (const ch of Array.from(String(item ?? ''))) {
      if (!/[\s，。、,.;；·\-—/]/u.test(ch)) {
        chars.push(ch);
      }
    }
  }
  return chars;
}

const NINE_GEN_SPEC: ReadonlyArray<{ offset: number; label: string; tierLabel: string }> = [
  { offset: -4, label: '高祖', tierLabel: '上四代' },
  { offset: -3, label: '曾祖', tierLabel: '上三代' },
  { offset: -2, label: '祖父', tierLabel: '上二代' },
  { offset: -1, label: '父亲', tierLabel: '上一代' },
  { offset: 0, label: '本人', tierLabel: '本代' },
  { offset: 1, label: '儿子', tierLabel: '下一代' },
  { offset: 2, label: '孙子', tierLabel: '下二代' },
  { offset: 3, label: '曾孙', tierLabel: '下三代' },
  { offset: 4, label: '玄孙', tierLabel: '下四代' },
];

/**
 * 计算九族上下五代（高祖 → 曾祖 → 祖父 → 父亲 → 本人 → 儿子 → 孙子 → 曾孙 → 玄孙）辈分表。
 * 若 poemStartGeneration 不存在或非正整数，绝不虚构世次。
 */
export function computeNineGenerations(
  poemChars: string[],
  selectedIndex: number,
  poemStartGeneration?: number | null
): GenerationRankRow[] {
  const hasExactStart =
    typeof poemStartGeneration === 'number' &&
    Number.isFinite(poemStartGeneration) &&
    poemStartGeneration > 0;

  return NINE_GEN_SPEC.map(({ offset, label, tierLabel }) => {
    const targetIdx = selectedIndex + offset;
    if (targetIdx < 0) {
      return {
        offset,
        label,
        tierLabel,
        char: null,
        index: null,
        generationNumber: null,
        outOfBounds: 'before',
      };
    }
    if (targetIdx >= poemChars.length) {
      return {
        offset,
        label,
        tierLabel,
        char: null,
        index: null,
        generationNumber: null,
        outOfBounds: 'after',
      };
    }
    return {
      offset,
      label,
      tierLabel,
      char: poemChars[targetIdx],
      index: targetIdx,
      generationNumber: hasExactStart ? Math.round(poemStartGeneration) + targetIdx : null,
      outOfBounds: null,
    };
  });
}

/**
 * 计算两位同派行宗亲之间的辈分差与传统礼仪称谓参考。
 */
export function compareKinshipGap(
  myIndex: number,
  peerIndex: number,
  myChar?: string,
  peerChar?: string
): KinshipGapResult {
  const diff = myIndex - peerIndex;
  const absDiff = Math.abs(diff);
  const peerTag = peerChar ? `「${peerChar}」字辈` : '对方';
  const myTag = myChar ? `「${myChar}」字辈` : '您';

  if (diff === 0) {
    return {
      diff: 0,
      absDiff: 0,
      relation: 'peer',
      headline: `${peerTag}与${myTag}平辈同辈`,
      etiquetteTitle: '宗兄 / 宗弟 / 宗姐 / 宗妹',
      etiquetteNote: '同属一辈，日常依年齿长幼以兄弟姐妹相称，亦可互称「宗亲」。',
    };
  }

  if (diff > 0) {
    let etiquetteTitle = `宗族尊长 / 太叔祖辈（长 ${absDiff} 辈）`;
    let etiquetteNote = `对方在派行中早于您 ${absDiff} 代，属高辈尊长，宜以宗族老太公、尊长礼敬之。`;
    if (absDiff === 1) {
      etiquetteTitle = '宗叔 / 宗伯 / 宗姑（叔伯辈）';
      etiquetteNote = '年长于己父者尊称宗伯，年幼于己父者称宗叔，女性称宗姑。';
    } else if (absDiff === 2) {
      etiquetteTitle = '叔公 / 伯公 / 姑婆（祖父辈）';
      etiquetteNote = '与祖父同辈，男性尊称伯公或叔公（粤客亦称阿公、叔祖），女性称姑婆。';
    } else if (absDiff === 3) {
      etiquetteTitle = '曾叔祖 / 曾伯祖 / 叔太公（曾祖辈）';
      etiquetteNote = '与曾祖父同辈，传统宗族常尊称太公、叔太公或曾叔祖。';
    } else if (absDiff === 4) {
      etiquetteTitle = '高叔祖 / 高伯祖（高祖辈）';
      etiquetteNote = '与高祖父同辈，属宗族长老尊辈，宜致高辈礼敬。';
    }
    return {
      diff,
      absDiff,
      relation: 'elder',
      headline: `${peerTag}比${myTag}长 ${absDiff} 辈`,
      etiquetteTitle,
      etiquetteNote,
    };
  }

  let etiquetteTitle = `宗族后辈 / 晚辈宗亲（晚 ${absDiff} 辈）`;
  let etiquetteNote = `对方在派行中晚于您 ${absDiff} 代，属宗族后学晚辈，日常可亲切以晚辈或名讳相称。`;
  if (absDiff === 1) {
    etiquetteTitle = '宗侄 / 宗侄女（子侄辈）';
    etiquetteNote = '与子女同辈，男性称宗侄、贤侄，女性称宗侄女。';
  } else if (absDiff === 2) {
    etiquetteTitle = '宗侄孙 / 宗孙（孙辈）';
    etiquetteNote = '与孙辈同辈，日常可称侄孙、贤孙或直呼其名。';
  } else if (absDiff === 3) {
    etiquetteTitle = '曾侄孙 / 曾孙辈';
    etiquetteNote = '与曾孙同辈，属晚三代宗亲。';
  } else if (absDiff === 4) {
    etiquetteTitle = '玄侄孙 / 玄孙辈';
    etiquetteNote = '与玄孙同辈，属晚四代宗亲。';
  }
  return {
    diff,
    absDiff,
    relation: 'younger',
    headline: `${peerTag}比${myTag}晚 ${absDiff} 辈`,
    etiquetteTitle,
    etiquetteNote,
  };
}

interface Palette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  headerBgTop: string;
  headerBgBottom: string;
  primary: string;
  primarySoft: string;
  sealRed: string;
  sealRedDark: string;
  sealRedSoft: string;
  gold: string;
  goldSoft: string;
  ink: string;
  inkMuted: string;
  cardBg: string;
  cardBorder: string;
  cellBg: string;
  cellBorder: string;
  watermark: string;
  qrDark: string;
  footerBg: string;
}

const PALETTES: Record<GenerationCardStyle, Palette> = {
  cinnabar: {
    bgTop: '#F9F3E6',
    bgMid: '#F3E8D2',
    bgBottom: '#EAE0C8',
    headerBgTop: '#6E1D15',
    headerBgBottom: '#4A120D',
    primary: '#9A2E24',
    primarySoft: 'rgba(154, 46, 36, 0.09)',
    sealRed: '#9A2E24',
    sealRedDark: '#731E16',
    sealRedSoft: 'rgba(154, 46, 36, 0.11)',
    gold: '#C49A52',
    goldSoft: 'rgba(196, 154, 82, 0.3)',
    ink: '#241B15',
    inkMuted: '#5C4D40',
    cardBg: 'rgba(255, 252, 245, 0.93)',
    cardBorder: 'rgba(184, 145, 86, 0.45)',
    cellBg: '#FFFDF8',
    cellBorder: 'rgba(184, 145, 86, 0.42)',
    watermark: 'rgba(154, 46, 36, 0.045)',
    qrDark: '#2A1814',
    footerBg: '#FFFFFF',
  },
  museum: {
    bgTop: '#F5F3EC',
    bgMid: '#ECE8DC',
    bgBottom: '#E3DED0',
    headerBgTop: '#163D40',
    headerBgBottom: '#0E282A',
    primary: '#1D5456',
    primarySoft: 'rgba(29, 84, 86, 0.09)',
    sealRed: '#A33025',
    sealRedDark: '#7C2018',
    sealRedSoft: 'rgba(163, 48, 37, 0.09)',
    gold: '#B69049',
    goldSoft: 'rgba(182, 144, 73, 0.32)',
    ink: '#1A2426',
    inkMuted: '#4E5B5E',
    cardBg: 'rgba(255, 255, 253, 0.94)',
    cardBorder: 'rgba(182, 144, 73, 0.42)',
    cellBg: '#FFFFFF',
    cellBorder: 'rgba(29, 84, 86, 0.22)',
    watermark: 'rgba(29, 84, 86, 0.045)',
    qrDark: '#13282A',
    footerBg: '#FFFFFF',
  },
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = '';
  for (const ch of Array.from(text)) {
    if (ctx.measureText(out + ch + '…').width > maxWidth) break;
    out += ch;
  }
  return out + '…';
}

function drawCornerOrnaments(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  const len = 26;
  const inset = 10;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;

  ctx.globalAlpha = 0.55;
  ctx.strokeRect(x, y, w, h);
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2);

  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3.2;
  const corners = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSubtlePaperGrain(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  let seed = 88421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.fillStyle = 'rgba(130, 102, 62, 0.035)';
  for (let i = 0; i < 1600; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rw = 1 + rand() * 3.4;
    const rh = 1 + rand() * 1.4;
    ctx.fillRect(px, py, rw, rh);
  }
  const glow = ctx.createRadialGradient(w / 2, 200, 20, w / 2, 200, 340);
  glow.addColorStop(0, 'rgba(218, 178, 106, 0.16)');
  glow.addColorStop(1, 'rgba(218, 178, 106, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, 560);
  ctx.restore();
}

function formatDisplayUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const path = u.pathname === '/' ? '' : u.pathname;
    const short = `${u.host}${path}`;
    return short.length > 42 ? `${short.slice(0, 41)}…` : short;
  } catch {
    return rawUrl.slice(0, 42);
  }
}

/**
 * 绘制 1080×1560 高清竖版「太原堂 · 温氏字辈传承卡」PNG（DataURL）。
 */
export async function renderGenerationCardPoster(
  options: GenerationCardPosterOptions
): Promise<string> {
  const W = 1080;
  const H = 1560;
  const p = PALETTES[options.style];

  const poemChars = flattenPoemChars(options.poemChars);
  if (poemChars.length === 0) {
    throw new Error('当前所选村落或支脉暂无字辈诗，无法绘制字辈卡');
  }

  const safeIdx = Math.max(0, Math.min(options.selectedIndex, poemChars.length - 1));
  const myChar = poemChars[safeIdx];
  const hasExactStart =
    typeof options.poemStartGeneration === 'number' &&
    Number.isFinite(options.poemStartGeneration) &&
    options.poemStartGeneration > 0;
  const myGenNumber = hasExactStart
    ? Math.round(options.poemStartGeneration!) + safeIdx
    : null;

  const cleanHall = isMeaningfulText(options.hallName)
    ? options.hallName!.trim()
    : '太原堂';
  const cleanUser = (options.userName || '').trim();
  const cleanFounder = isMeaningfulText(options.founder) ? options.founder!.trim() : '';
  const cleanRegion = (options.regionLabel || '').trim();

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 Canvas 绘图');

  // 1. 宣纸 / 博物渐变底纹
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, p.bgTop);
  bgGrad.addColorStop(0.55, p.bgMid);
  bgGrad.addColorStop(1, p.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  drawSubtlePaperGrain(ctx, W, H);

  // 2. 浅淡书法「温」字底纹水印
  ctx.save();
  ctx.fillStyle = p.watermark;
  ctx.font = `700 620px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', W * 0.74, 960);
  ctx.restore();

  // 3. 顶部匾额头图区 (0..336)
  const headerH = 336;
  ctx.save();
  const hGrad = ctx.createLinearGradient(0, 0, 0, headerH);
  hGrad.addColorStop(0, p.headerBgTop);
  hGrad.addColorStop(1, p.headerBgBottom);
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, W, headerH);

  ctx.strokeStyle = 'rgba(218, 178, 106, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, 165, 220, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, 165, 300, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = p.gold;
  ctx.fillRect(0, headerH - 5, W, 5);
  ctx.restore();

  // 外框双线回纹装饰
  drawCornerOrnaments(ctx, 28, 28, W - 56, H - 56, p.gold);

  // 顶部眉标胶囊
  ctx.save();
  const eyebrowText = `中华温氏村落志 · ${cleanHall} · 派行世系`;
  ctx.font = `500 22px ${SANS}`;
  const ebW = Math.min(W - 140, ctx.measureText(eyebrowText).width + 52);
  drawRoundedRect(ctx, (W - ebW) / 2, 52, ebW, 42, 21);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 178, 106, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#EBD3A2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, eyebrowText, ebW - 32), W / 2, 73);
  ctx.restore();

  // 加载官方朱砂「温」印章图
  const sealImg = await loadImage('/images/wen-seal.png').catch(() => null);

  // 中央「温」字朱砂印章 + 左右联语
  const sealSize = 112;
  const sealX = (W - sealSize) / 2;
  const sealY = 112;

  ctx.save();
  const leftFlank = `${cleanHall} · 郡望流芳`;
  const rightFlank = cleanUser ? `${cleanUser} · 专属藏卡` : '薪火相传 · 寻根问祖';

  ctx.fillStyle = 'rgba(235, 211, 162, 0.9)';
  ctx.font = `600 24px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, leftFlank, sealX - 108), sealX - 34, sealY + sealSize / 2);
  ctx.textAlign = 'left';
  ctx.fillText(
    truncateText(ctx, rightFlank, W - (sealX + sealSize + 108)),
    sealX + sealSize + 34,
    sealY + sealSize / 2
  );

  ctx.strokeStyle = 'rgba(218, 178, 106, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(116, sealY + sealSize / 2 + 24);
  ctx.lineTo(sealX - 34, sealY + sealSize / 2 + 24);
  ctx.moveTo(sealX + sealSize + 34, sealY + sealSize / 2 + 24);
  ctx.lineTo(W - 116, sealY + sealSize / 2 + 24);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, sealX - 4, sealY - 4, sealSize + 8, sealSize + 8, 22);
  ctx.fillStyle = '#E6C98C';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  if (sealImg) {
    ctx.save();
    drawRoundedRect(ctx, sealX, sealY, sealSize, sealSize, 19);
    ctx.clip();
    ctx.drawImage(sealImg, sealX, sealY, sealSize, sealSize);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, sealX, sealY, sealSize, sealSize, 19);
    ctx.fillStyle = '#9A2E24';
    ctx.fill();
    ctx.fillStyle = '#FFF8EC';
    ctx.font = `700 66px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('温', W / 2, sealY + sealSize / 2 + 3);
  }
  ctx.restore();

  // 主标题 & 所属村落/支脉副标题
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 50px ${SERIF}`;
  ctx.fillText(`${cleanHall} · 温氏字辈传承卡`, W / 2, 276);

  const subText = cleanRegion
    ? `${options.sourceTitle}  |  ${cleanRegion}`
    : `${options.sourceTitle}  |  ${options.sourceType === 'village' ? '温氏聚落派行' : '温氏支脉派行'}`;
  ctx.fillStyle = '#E5CB96';
  ctx.font = `500 22px ${SANS}`;
  ctx.fillText(truncateText(ctx, subText, W - 130), W / 2, 314);
  ctx.restore();

  const cardX = 64;
  const cardW = W - 128;

  // 4. 上部「我的字辈印鉴 + 上下三代快捷对照栏」卡片 (y = 362 .. 608, h = 246)
  const heroY = 362;
  const heroH = 246;
  ctx.save();
  ctx.shadowColor = 'rgba(30, 22, 14, 0.08)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardX, heroY, cardW, heroH, 22);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 左侧：本人字辈朱砂印章大框
  const stampSize = 148;
  const stampX = cardX + 36;
  const stampY = heroY + 28;

  ctx.save();
  ctx.shadowColor = 'rgba(154, 46, 36, 0.28)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, stampX, stampY, stampSize, stampSize, 20);
  const stampGrad = ctx.createLinearGradient(stampX, stampY, stampX, stampY + stampSize);
  stampGrad.addColorStop(0, p.sealRed);
  stampGrad.addColorStop(1, p.sealRedDark);
  ctx.fillStyle = stampGrad;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 印章内金线框
  drawRoundedRect(ctx, stampX + 7, stampY + 7, stampSize - 14, stampSize - 14, 14);
  ctx.strokeStyle = 'rgba(235, 211, 162, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 84px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(myChar, stampX + stampSize / 2, stampY + stampSize / 2 + 2);

  // 右上角「我」小章
  drawRoundedRect(ctx, stampX + stampSize - 34, stampY + 10, 24, 24, 6);
  ctx.fillStyle = '#E6C98C';
  ctx.fill();
  ctx.fillStyle = '#4A120D';
  ctx.font = `700 14px ${SERIF}`;
  ctx.fillText('我', stampX + stampSize - 22, stampY + 23);
  ctx.restore();

  // 印章下方世次/序位标牌
  const posText = myGenNumber
    ? `第 ${myGenNumber} 世 · 第 ${safeIdx + 1} 字`
    : `派行第 ${safeIdx + 1} / ${poemChars.length} 字`;
  ctx.fillStyle = p.sealRed;
  ctx.font = `700 18px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(posText, stampX + stampSize / 2, stampY + stampSize + 14);

  // 右侧：称呼标题 + 上下五代（祖/父/我/子/孙）横向对照栏
  const rightX = stampX + stampSize + 34;
  const rightW = cardX + cardW - rightX - 32;

  drawRoundedRect(ctx, rightX, heroY + 30, 6, 26, 3);
  ctx.fillStyle = p.primary;
  ctx.fill();

  const rightHeading = cleanUser
    ? `${cleanUser} · 上下五代辈分对照`
    : `「${myChar}」字辈 · 上下五代辈分对照`;
  ctx.fillStyle = p.ink;
  ctx.font = `700 26px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, rightHeading, rightW - 20), rightX + 18, heroY + 43);

  const founderLine = cleanFounder
    ? `始祖 / 支系：${cleanFounder}`
    : `收录派行共 ${poemChars.length} 代 · 祖父至孙辈速览`;
  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 18px ${SANS}`;
  ctx.fillText(truncateText(ctx, founderLine, rightW - 18), rightX + 18, heroY + 76);

  // 5 格横向对照条：祖父(-2) → 父亲(-1) → 本人(0) → 儿子(+1) → 孙子(+2)
  const fiveOffsets: Array<{ offset: number; label: string }> = [
    { offset: -2, label: '祖父' },
    { offset: -1, label: '父亲' },
    { offset: 0, label: '本人' },
    { offset: 1, label: '儿子' },
    { offset: 2, label: '孙子' },
  ];
  const nodeGap = 16;
  const nodeW = (rightW - nodeGap * 4) / 5;
  const nodeH = 114;
  const nodeY = heroY + 104;

  // 背后的横向贯通金线
  ctx.strokeStyle = p.goldSoft;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rightX + nodeW / 2, nodeY + nodeH / 2);
  ctx.lineTo(rightX + rightW - nodeW / 2, nodeY + nodeH / 2);
  ctx.stroke();

  fiveOffsets.forEach(({ offset, label }, idx) => {
    const nx = rightX + idx * (nodeW + nodeGap);
    const targetIdx = safeIdx + offset;
    const inBounds = targetIdx >= 0 && targetIdx < poemChars.length;
    const isSelf = offset === 0;
    const ch = inBounds ? poemChars[targetIdx] : '—';
    const footLabel = inBounds
      ? hasExactStart
        ? `第${Math.round(options.poemStartGeneration!) + targetIdx}世`
        : `第${targetIdx + 1}字`
      : targetIdx < 0
        ? '派行首外'
        : '派行尾外';

    drawRoundedRect(ctx, nx, nodeY, nodeW, nodeH, 14);
    if (isSelf) {
      ctx.fillStyle = p.sealRed;
      ctx.fill();
      ctx.strokeStyle = p.gold;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    } else {
      ctx.fillStyle = inBounds ? '#FFFFFF' : 'rgba(245, 240, 230, 0.72)';
      ctx.fill();
      ctx.strokeStyle = inBounds ? p.cardBorder : 'rgba(150, 140, 125, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isSelf ? '#F7E3BC' : p.inkMuted;
    ctx.font = `600 17px ${SANS}`;
    ctx.fillText(label, nx + nodeW / 2, nodeY + 11);

    ctx.fillStyle = isSelf ? '#FFF9EE' : inBounds ? p.ink : 'rgba(120, 110, 98, 0.55)';
    ctx.font = `700 38px ${SERIF}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, nx + nodeW / 2, nodeY + 60);

    ctx.fillStyle = isSelf ? 'rgba(255, 244, 224, 0.9)' : p.inkMuted;
    ctx.font = `400 14px ${SANS}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(footLabel, nx + nodeW / 2, nodeY + nodeH - 8);
  });
  ctx.restore();

  // 5. 中部「完整字辈诗 · 方格印谱」卡片 (y = 632 .. 1180, h = 548)
  const poemCardY = 632;
  const poemCardH = 548;
  ctx.save();
  ctx.shadowColor = 'rgba(30, 22, 14, 0.08)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardX, poemCardY, cardW, poemCardH, 22);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 卡片顶栏
  drawRoundedRect(ctx, cardX + 34, poemCardY + 30, 8, 30, 4);
  ctx.fillStyle = p.primary;
  ctx.fill();

  ctx.fillStyle = p.ink;
  ctx.font = `700 30px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('完整字辈诗 · 派行印谱', cardX + 54, poemCardY + 45);

  ctx.fillStyle = p.gold;
  ctx.font = `600 20px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    `堂号：${cleanHall}  ·  共 ${poemChars.length} 字`,
    cardX + cardW - 34,
    poemCardY + 45
  );

  ctx.strokeStyle = p.goldSoft;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cardX + 34, poemCardY + 78);
  ctx.lineTo(cardX + cardW - 34, poemCardY + 78);
  ctx.stroke();

  // 动态网格排版（自适应 4 ~ 84+ 字，永不溢出）
  const total = poemChars.length;
  let cols = 8;
  if (total <= 6) cols = total;
  else if (total <= 16) cols = 8;
  else if (total <= 32) cols = 8;
  else if (total <= 50) cols = 10;
  else if (total <= 72) cols = 12;
  else cols = 14;

  const rows = Math.ceil(total / cols);
  const padX = 36;
  const gridAreaW = cardW - padX * 2;
  const gridTop = poemCardY + 96;
  const gridAreaH = 394;

  const gapX = cols >= 12 ? 8 : cols >= 10 ? 10 : 14;
  const gapY = rows >= 6 ? 8 : rows >= 5 ? 10 : 14;

  const maxCellW = (gridAreaW - gapX * (cols - 1)) / cols;
  const maxCellH = (gridAreaH - gapY * (rows - 1)) / rows;
  const cellW = Math.min(maxCellW, 96);
  const cellH = Math.min(maxCellH, 92);

  const actualGridW = cols * cellW + (cols - 1) * gapX;
  const actualGridH = rows * cellH + (rows - 1) * gapY;
  const startX = cardX + (cardW - actualGridW) / 2;
  const startY = gridTop + (gridAreaH - actualGridH) / 2;

  const charFontSize = Math.max(22, Math.min(42, Math.round(Math.min(cellW, cellH) * 0.48)));
  const idxFontSize = Math.max(11, Math.min(15, Math.round(Math.min(cellW, cellH) * 0.17)));

  poemChars.forEach((ch, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = startX + col * (cellW + gapX);
    const cy = startY + row * (cellH + gapY);
    const isMe = idx === safeIdx;
    const isNear = !isMe && Math.abs(idx - safeIdx) <= 2;

    if (isMe) {
      ctx.save();
      ctx.shadowColor = 'rgba(154, 46, 36, 0.35)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      drawRoundedRect(ctx, cx - 2, cy - 2, cellW + 4, cellH + 4, 12);
      ctx.fillStyle = p.sealRed;
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // 朱砂双线印框
      drawRoundedRect(ctx, cx + 3, cy + 3, cellW - 6, cellH - 6, 8);
      ctx.strokeStyle = '#EBD3A2';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    } else {
      drawRoundedRect(ctx, cx, cy, cellW, cellH, 10);
      ctx.fillStyle = isNear ? p.sealRedSoft : p.cellBg;
      ctx.fill();
      ctx.strokeStyle = isNear ? 'rgba(154, 46, 36, 0.42)' : p.cellBorder;
      ctx.lineWidth = isNear ? 1.5 : 1.1;
      ctx.stroke();
    }

    // 格子顶部序次标注（若原谱有 poemStartGeneration 则标确切世次，否则只标序位）
    const topTag = hasExactStart
      ? `${Math.round(options.poemStartGeneration!) + idx}世`
      : `${idx + 1}`;
    ctx.fillStyle = isMe ? '#F7E3BC' : p.inkMuted;
    ctx.font = `${isMe ? 700 : 500} ${idxFontSize}px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(topTag, cx + cellW / 2, cy + Math.max(4, Math.round(cellH * 0.08)));

    // 格子主汉字
    ctx.fillStyle = isMe ? '#FFF9EE' : p.ink;
    ctx.font = `700 ${charFontSize}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx + cellW / 2, cy + cellH * 0.6);
  });

  // 卡片底部出处/备注条
  const noteY = poemCardY + poemCardH - 40;
  ctx.strokeStyle = p.goldSoft;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cardX + 34, noteY - 12);
  ctx.lineTo(cardX + cardW - 34, noteY - 12);
  ctx.stroke();

  const footerNote = options.poemNote?.trim()
    ? `谱注：${options.poemNote.trim()}`
    : '说明：朱砂印框标示当前「我的字辈」，浅红底纹为上下二代直系辈分，世次仅依原谱实录标注。';
  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 18px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, footerNote, cardW - 68), cardX + 34, noteY + 10);
  ctx.restore();

  // 6. 底部二维码卡片 (y = 1204 .. 1468, h = 264)
  const qrCardY = 1204;
  const qrCardH = 264;
  ctx.save();
  ctx.shadowColor = 'rgba(30, 22, 14, 0.1)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardX, qrCardY, cardW, qrCardH, 22);
  ctx.fillStyle = p.footerBg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrBoxSize = 204;
  const qrX = cardX + 36;
  const qrY = qrCardY + (qrCardH - qrBoxSize) / 2;

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, options.url, {
    width: qrBoxSize * 2,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: p.qrDark,
      light: '#FFFFFF',
    },
  });

  drawRoundedRect(ctx, qrX - 8, qrY - 8, qrBoxSize + 16, qrBoxSize + 16, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = p.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrX, qrY, qrBoxSize, qrBoxSize);

  // 二维码居中「温」字朱砂印章
  const miniSize = Math.round(qrBoxSize * 0.22);
  const miniX = qrX + (qrBoxSize - miniSize) / 2;
  const miniY = qrY + (qrBoxSize - miniSize) / 2;
  drawRoundedRect(ctx, miniX - 4, miniY - 4, miniSize + 8, miniSize + 8, 11);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (sealImg) {
    ctx.save();
    drawRoundedRect(ctx, miniX, miniY, miniSize, miniSize, 8);
    ctx.clip();
    ctx.drawImage(sealImg, miniX, miniY, miniSize, miniSize);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, miniX, miniY, miniSize, miniSize, 8);
    ctx.fillStyle = p.sealRed;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(miniSize * 0.62)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('温', miniX + miniSize / 2, miniY + miniSize / 2 + 1);
  }

  // 右侧扫码导览信息
  const infoX = qrX + qrBoxSize + 40;
  const infoMaxW = cardX + cardW - infoX - 32;

  const pillText =
    options.sourceType === 'village'
      ? '微信扫码 · 直达本村档案'
      : '微信扫码 · 查全国温氏字辈';
  const pillW = 264;
  drawRoundedRect(ctx, infoX, qrY + 2, pillW, 34, 17);
  ctx.fillStyle = p.primary;
  ctx.fill();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `600 18px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, infoX + pillW / 2, qrY + 19);

  ctx.fillStyle = p.ink;
  ctx.font = `700 32px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('长按识别二维码 · 寻根问祖', infoX, qrY + 48);

  ctx.fillStyle = p.sealRed;
  ctx.font = `700 24px ${SERIF}`;
  ctx.fillText(
    truncateText(ctx, `查阅「${options.sourceTitle}」同宗字辈`, infoMaxW),
    infoX,
    qrY + 92
  );

  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 20px ${SANS}`;
  ctx.fillText(
    truncateText(ctx, '• 点选字辈即算九族上下五代与宗亲辈分称谓', infoMaxW),
    infoX,
    qrY + 132
  );
  ctx.fillText(
    truncateText(ctx, '• 免费定制并转发专属「太原堂 · 温氏字辈卡」', infoMaxW),
    infoX,
    qrY + 162
  );

  ctx.fillStyle = p.gold;
  ctx.font = `500 17px ${SANS}`;
  ctx.fillText(formatDisplayUrl(options.url), infoX, qrY + qrBoxSize - 14);
  ctx.restore();

  // 7. 底部正式落款 (y = 1502)
  ctx.save();
  const colophon = '中华温氏村落志 · 清远井头寮村秉習公后人收集整理';
  ctx.font = `600 21px ${SERIF}`;
  const colW = ctx.measureText(colophon).width;
  const colY = 1502;

  ctx.strokeStyle = p.gold;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(86, colY);
  ctx.lineTo(W / 2 - colW / 2 - 22, colY);
  ctx.moveTo(W / 2 + colW / 2 + 22, colY);
  ctx.lineTo(W - 86, colY);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = p.inkMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(colophon, W / 2, colY);
  ctx.restore();

  return canvas.toDataURL('image/png', 0.96);
}
