import { hallEvidence } from './hallEvidence.js';
import { flattenPoemChars, poemCautions } from './poemEvidence.js';
import QRCode from 'qrcode';

export type PosterStyle = 'cinnabar' | 'museum';

export interface VillagePosterPayload {
  name: string;
  province: string;
  city: string;
  district: string;
  town: string;
  summary: string;
  introduction: string;
  hallName?: string;
  shrineName?: string;
  founder?: string;
  branchName?: string;
  generationPoem?: string[];
  generationPoemNote?: string;
  dialectGroup?: string;
  settlementType?: string;
  migrationFrom?: string;
  timelineHighlight?: string;
  coverImageUrl?: string;
  coverLabel?: string;
  evidenceLabel?: string;
  findingsCount?: number;
  tags?: string[];
}

export interface SharePosterOptions {
  url: string;
  style: PosterStyle;
  villageCount: number;
  provinceCount: number;
  nodeCount: number;
  peopleCount: number;
  village?: VillagePosterPayload | null;
}

const SERIF =
  '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "SimSun", Georgia, serif';
const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';

interface Palette {
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  headerBgTop: string;
  headerBgBottom: string;
  primary: string;
  primarySoft: string;
  gold: string;
  goldSoft: string;
  ink: string;
  inkMuted: string;
  cardBg: string;
  cardBorder: string;
  watermark: string;
  badgeBg: string;
  badgeText: string;
  qrDark: string;
  footerBg: string;
}

const PALETTES: Record<PosterStyle, Palette> = {
  cinnabar: {
    bgTop: '#F9F3E6',
    bgMid: '#F3E8D2',
    bgBottom: '#EAE0C8',
    headerBgTop: '#6E1D15',
    headerBgBottom: '#4A120D',
    primary: '#9A2E24',
    primarySoft: 'rgba(154, 46, 36, 0.08)',
    gold: '#C49A52',
    goldSoft: 'rgba(196, 154, 82, 0.25)',
    ink: '#241B15',
    inkMuted: '#5C4D40',
    cardBg: 'rgba(255, 252, 245, 0.92)',
    cardBorder: 'rgba(184, 145, 86, 0.45)',
    watermark: 'rgba(154, 46, 36, 0.048)',
    badgeBg: 'rgba(154, 46, 36, 0.09)',
    badgeText: '#85251C',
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
    primarySoft: 'rgba(29, 84, 86, 0.08)',
    gold: '#B69049',
    goldSoft: 'rgba(182, 144, 73, 0.28)',
    ink: '#1A2426',
    inkMuted: '#4E5B5E',
    cardBg: 'rgba(255, 255, 253, 0.93)',
    cardBorder: 'rgba(182, 144, 73, 0.42)',
    watermark: 'rgba(29, 84, 86, 0.048)',
    badgeBg: 'rgba(29, 84, 86, 0.09)',
    badgeText: '#164648',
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

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

const NO_LINE_START_PUNCT = new Set([
  '，', '。', '、', '；', '：', '！', '？', '）', '》', '」', '』', '”', '’', '·', '…', '.', ',', ';', ':', '!', '?', ')',
]);

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;
    let current = '';
    for (const ch of Array.from(trimmed)) {
      const test = current + ch;
      const exceeds = ctx.measureText(test).width > maxWidth && current.length > 0;
      if (exceeds && !NO_LINE_START_PUNCT.has(ch)) {
        lines.push(current);
        current = ch;
        if (maxLines && lines.length >= maxLines) {
          break;
        }
      } else if (exceeds && NO_LINE_START_PUNCT.has(ch)) {
        lines.push(current + ch);
        current = '';
        if (maxLines && lines.length >= maxLines) {
          break;
        }
      } else {
        current = test;
      }
    }
    if (current && (!maxLines || lines.length < maxLines)) {
      lines.push(current);
    }
    if (maxLines && lines.length >= maxLines) {
      break;
    }
  }
  if (maxLines && lines.length === maxLines) {
    const joined = lines.join('');
    const cleaned = text.replace(/\s+/g, '');
    const joinedCleaned = joined.replace(/\s+/g, '');
    if (joinedCleaned.length < cleaned.length) {
      const last = lines[maxLines - 1];
      lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
    }
  }
  return lines;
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
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.fillStyle = 'rgba(130, 102, 62, 0.035)';
  for (let i = 0; i < 1800; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rw = 1 + rand() * 3.5;
    const rh = 1 + rand() * 1.5;
    ctx.fillRect(px, py, rw, rh);
  }
  const glow = ctx.createRadialGradient(w / 2, 230, 20, w / 2, 230, 360);
  glow.addColorStop(0, 'rgba(218, 178, 106, 0.16)');
  glow.addColorStop(1, 'rgba(218, 178, 106, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, 620);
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

function isMeaningful(val?: string | null): boolean {
  if (!val) return false;
  const t = val.trim();
  if (!t) return false;
  return !['待考', '待查', '待补', '不详', '暂无', '未知'].includes(t);
}

export async function renderSharePoster(options: SharePosterOptions): Promise<string> {
  const village = options.village || null;
  const isVillageMode = Boolean(village);
  const W = 1080;
  const H = isVillageMode ? 1680 : 1615;
  const p = PALETTES[options.style];

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('浏览器不支持 Canvas 绘图');

  // 1. Xuan-paper gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, p.bgTop);
  bgGrad.addColorStop(0.55, p.bgMid);
  bgGrad.addColorStop(1, p.bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);
  drawSubtlePaperGrain(ctx, W, H);

  // 2. Giant faint "温" calligraphy watermark in backdrop
  ctx.save();
  ctx.fillStyle = p.watermark;
  ctx.font = `700 660px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', W * 0.72, 1020);
  ctx.restore();

  // 3. Top museum banner header block
  const headerH = 445;
  ctx.save();
  const hGrad = ctx.createLinearGradient(0, 0, 0, headerH);
  hGrad.addColorStop(0, p.headerBgTop);
  hGrad.addColorStop(1, p.headerBgBottom);
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, W, headerH);

  ctx.strokeStyle = 'rgba(218, 178, 106, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, 200, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, 200, 340, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = p.gold;
  ctx.fillRect(0, headerH - 5, W, 5);
  ctx.restore();

  // Outer museum double frame over entire poster
  drawCornerOrnaments(ctx, 28, 28, W - 56, H - 56, p.gold);

  // Eyebrow badge inside header
  ctx.save();
  const eyebrowText = isVillageMode && village
    ? `中华温氏村落志 · ${[village.province, village.city].filter(Boolean).join(' · ') || '温姓聚落档案'}`
    : '中华姓氏数字文化志 · 全球温氏寻根';
  ctx.font = `500 24px ${SANS}`;
  const ebW = Math.min(W - 140, ctx.measureText(eyebrowText).width + 54);
  drawRoundedRect(ctx, (W - ebW) / 2, 62, ebW, 46, 23);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(218, 178, 106, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#EBD3A2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, eyebrowText, ebW - 36), W / 2, 85);
  ctx.restore();

  // Load real Wen seal image & optional village cover image in parallel
  const [sealImg, villageCoverImg] = await Promise.all([
    loadImage('/images/wen-seal.png').catch(() => null),
    isVillageMode && village?.coverImageUrl
      ? loadImage(village.coverImageUrl).catch(() => null)
      : Promise.resolve(null),
  ]);

  // Centerpiece "温" seal medallion flanked by heritage titles
  const sealSize = 148;
  const sealX = (W - sealSize) / 2;
  const sealY = 132;

  ctx.save();
  const leftFlank =
    isVillageMode && village
      ? isMeaningful(village.hallName)
        ? `温氏聚落 · ${village.hallName}`
        : '一脉温氏 · 寻根问祖'
      : '河内受封 · 太原郡望';
  const rightFlank =
    isVillageMode && village
      ? [village.district, village.town].filter(Boolean).slice(0, 2).join(' · ') || '全国温姓村落志'
      : '三公世家 · 枝繁神州';

  ctx.fillStyle = 'rgba(235, 211, 162, 0.88)';
  ctx.font = `600 25px ${SERIF}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(truncateText(ctx, leftFlank, sealX - 110), sealX - 36, sealY + sealSize / 2);
  ctx.textAlign = 'left';
  ctx.fillText(
    truncateText(ctx, rightFlank, W - (sealX + sealSize + 110)),
    sealX + sealSize + 36,
    sealY + sealSize / 2
  );

  ctx.strokeStyle = 'rgba(218, 178, 106, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(116, sealY + sealSize / 2 + 28);
  ctx.lineTo(sealX - 36, sealY + sealSize / 2 + 28);
  ctx.moveTo(sealX + sealSize + 36, sealY + sealSize / 2 + 28);
  ctx.lineTo(W - 116, sealY + sealSize / 2 + 28);
  ctx.stroke();

  // Seal shadow + gold halo ring
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, sealX - 5, sealY - 5, sealSize + 10, sealSize + 10, 28);
  ctx.fillStyle = '#E6C98C';
  ctx.fill();
  ctx.shadowColor = 'transparent';

  if (sealImg) {
    ctx.save();
    drawRoundedRect(ctx, sealX, sealY, sealSize, sealSize, 24);
    ctx.clip();
    ctx.drawImage(sealImg, sealX, sealY, sealSize, sealSize);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, sealX, sealY, sealSize, sealSize, 24);
    ctx.fillStyle = '#9A2E24';
    ctx.fill();
    ctx.fillStyle = '#FFF8EC';
    ctx.font = `700 84px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('温', W / 2, sealY + sealSize / 2 + 4);
  }
  ctx.restore();

  // Main hero title & subtitle
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FFF9EE';
  if (isVillageMode && village) {
    const heroName = village.name;
    const titleSize = heroName.length > 10 ? 48 : heroName.length > 7 ? 54 : 62;
    ctx.font = `700 ${titleSize}px ${SERIF}`;
    ctx.fillText(truncateText(ctx, heroName, W - 130), W / 2, 358);

    const locFull = [village.province, village.city, village.district, village.town]
      .filter(Boolean)
      .join(' · ');
    const subLine = `${locFull}  |  温氏文化数字档案`;
    ctx.fillStyle = '#E5CB96';
    ctx.font = `500 24px ${SANS}`;
    ctx.fillText(truncateText(ctx, subLine, W - 120), W / 2, 408);
  } else {
    ctx.font = `700 62px ${SERIF}`;
    ctx.fillText('一脉温氏 · 寻根中华', W / 2, 358);

    ctx.fillStyle = '#E5CB96';
    ctx.font = `500 26px ${SANS}`;
    ctx.fillText('中华温氏村落志  |  看得懂、查得着的温姓文化数字展厅', W / 2, 408);
  }
  ctx.restore();

  // 4. Main Content Card (either Village Introduction OR Wen Surname Overview)
  const cardX = 64;
  const cardW = W - 128;
  const curY = 484;
  const introCardH = isVillageMode ? 730 : 665;

  ctx.save();
  ctx.shadowColor = 'rgba(30, 22, 14, 0.08)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, curY, cardW, introCardH, 24);
  ctx.fillStyle = p.cardBg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  if (isVillageMode && village) {
    // === VILLAGE-SPECIFIC CONTENT CARD ===
    drawRoundedRect(ctx, cardX + 36, curY + 34, 8, 34, 4);
    ctx.fillStyle = p.primary;
    ctx.fill();

    ctx.fillStyle = p.ink;
    ctx.font = `700 34px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(village.evidenceLabel || '专题简介', cardX + 58, curY + 51);

    const rightMeta = [
      isMeaningful(village.settlementType) ? village.settlementType : '',
      isMeaningful(village.dialectGroup) ? village.dialectGroup : '',
    ]
      .filter(Boolean)
      .join('  ·  ');
    ctx.fillStyle = p.gold;
    ctx.font = `600 21px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(truncateText(ctx, rightMeta, 380), cardX + cardW - 36, curY + 51);

    ctx.strokeStyle = p.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cardX + 36, curY + 88);
    ctx.lineTo(cardX + cardW - 36, curY + 88);
    ctx.stroke();

    // Top section inside card: optional village cover photo on left + introduction text on right, OR full-width intro
    const rawIntro = (village.introduction || '').trim();
    const rawSummary = (village.summary || '').trim();
    const villageBodyText =
      rawIntro.length >= 24
        ? rawIntro
        : rawSummary.length > 0
          ? rawSummary
          : `${village.name}位于${[village.province, village.city, village.district, village.town].filter(Boolean).join('')}，收录于《中华温氏村落志》全国温姓聚落档案库。`;

    let afterIntroY = curY + 114;
    if (villageCoverImg) {
      const thumbW = 300;
      const thumbH = 212;
      const thumbX = cardX + 38;
      const thumbY = curY + 112;

      // Subtle frame around village photo
      drawRoundedRect(ctx, thumbX - 3, thumbY - 3, thumbW + 6, thumbH + 6, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = p.cardBorder;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      drawImageCover(ctx, villageCoverImg, thumbX, thumbY, thumbW, thumbH, 13);

      if (village.coverLabel) {
        ctx.save();
        ctx.font = `600 18px ${SANS}`;
        const labelWidth = ctx.measureText(village.coverLabel).width + 20;
        drawRoundedRect(ctx, thumbX + 8, thumbY + thumbH - 40, labelWidth, 32, 6);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(village.coverLabel, thumbX + 18, thumbY + thumbH - 24);
        ctx.restore();
      }

      // Village intro text flowing cleanly beside the thumbnail
      const textX = thumbX + thumbW + 28;
      const textW = cardX + cardW - 38 - textX;
      ctx.fillStyle = p.ink;
      ctx.font = `400 25px ${SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const vLines = wrapText(ctx, villageBodyText, textW, 5);
      let ty = thumbY + 4;
      for (const line of vLines) {
        ctx.fillText(line, textX, ty);
        ty += 42;
      }
      afterIntroY = thumbY + thumbH + 26;
    } else {
      ctx.fillStyle = p.ink;
      ctx.font = `400 27px ${SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const vLines = wrapText(ctx, villageBodyText, cardW - 76, 5);
      let ty = curY + 114;
      for (const line of vLines) {
        ctx.fillText(line, cardX + 38, ty);
        ty += 45;
      }
      afterIntroY = Math.max(ty + 18, curY + 340);
    }

    // 4 Village Cultural Cards (2x2 grid)
    const locShort =
      [village.province, village.city, village.district, village.town]
        .filter(Boolean)
        .join(' · ') || '全国温姓村落档案';
    const { shrineName: shrinePart, hallName: hallPart } = hallEvidence(village);
    const shrineText =
      shrinePart && hallPart && !shrinePart.includes(hallPart)
        ? `${shrinePart} / ${hallPart}`
        : shrinePart || hallPart;
    const founderText = isMeaningful(village.founder)
      ? village.founder!
      : isMeaningful(village.branchName)
        ? village.branchName!
        : '入谱世系持续考证中';

    const chars = flattenPoemChars(village.generationPoem);
    const poemStr = chars.slice(0, 12).join(' ') + (chars.length > 12 ? '…' : '');
    const caution = poemCautions(village.generationPoemNote) || '供核对';

    const fourthCard = poemStr
      ? { title: `字辈节选 · ${caution}`, sub: poemStr }
      : isMeaningful(village.migrationFrom)
        ? { title: '迁徙线索', sub: village.migrationFrom! }
        : isMeaningful(village.timelineHighlight)
          ? { title: '历史沿革', sub: village.timelineHighlight! }
          : {
              title: '所属支脉',
              sub: isMeaningful(village.branchName) ? village.branchName! : '支脉待核',
            };

    const villagePills = [
      { title: '行政归属', sub: locShort },
      { title: '宗祠堂号', sub: shrineText || '宗祠及堂号待核' },
      { title: '开基与支脉', sub: founderText },
      fourthCard,
    ];

    const pillGap = 18;
    const pillW = (cardW - 76 - pillGap) / 2;
    const pillH = 82;

    villagePills.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = cardX + 38 + col * (pillW + pillGap);
      const py = afterIntroY + row * (pillH + 16);

      drawRoundedRect(ctx, px, py, pillW, pillH, 14);
      ctx.fillStyle = p.badgeBg;
      ctx.fill();
      ctx.strokeStyle = p.goldSoft;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      drawRoundedRect(ctx, px + 14, py + 16, 6, pillH - 32, 3);
      ctx.fillStyle = p.primary;
      ctx.fill();

      ctx.fillStyle = p.badgeText;
      ctx.font = `700 23px ${SERIF}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(truncateText(ctx, item.title, pillW - 46), px + 32, py + 15);

      ctx.fillStyle = p.inkMuted;
      ctx.font = `400 20px ${SANS}`;
      ctx.fillText(truncateText(ctx, item.sub, pillW - 46), px + 32, py + 48);
    });

    // Bottom highlight ribbon inside village card (migration / timeline / archival strength)
    const ribbonY = afterIntroY + pillH * 2 + 40;
    const ribbonH = 98;
    drawRoundedRect(ctx, cardX + 38, ribbonY, cardW - 76, ribbonH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = p.cardBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const highlightTitle =
      isMeaningful(village.migrationFrom) && poemStr
        ? `迁徙线索：${village.migrationFrom}${village.findingsCount ? `  ·  收录材料 ${village.findingsCount} 项` : ''}`
        : isMeaningful(village.timelineHighlight)
          ? `历史印记：${village.timelineHighlight}`
          : `中华温氏村落志 · 已收录全国 ${options.provinceCount} 省 ${options.villageCount.toLocaleString('zh-CN')} 条档案`;

    ctx.fillStyle = p.primary;
    ctx.font = `700 22px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(
      truncateText(ctx, highlightTitle, cardW - 118),
      cardX + 58,
      ribbonY + 18
    );

    const subNote =
      '“ 凡我温氏宗亲，无论身在何方，扫码即可查阅本村源流、字辈线索与全国迁徙图谱 ”';
    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 20px ${SERIF}`;
    ctx.fillText(truncateText(ctx, subNote, cardW - 118), cardX + 58, ribbonY + 56);
  } else {
    // === UNIVERSAL WEN SURNAME CONTENT CARD ===
    drawRoundedRect(ctx, cardX + 36, curY + 34, 8, 34, 4);
    ctx.fillStyle = p.primary;
    ctx.fill();

    ctx.fillStyle = p.ink;
    ctx.font = `700 34px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('温姓源流 · 三千年文脉', cardX + 58, curY + 51);

    ctx.fillStyle = p.gold;
    ctx.font = `600 21px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText('郡望：太原  ·  堂号：三公 / 六龙', cardX + cardW - 36, curY + 51);

    ctx.strokeStyle = p.goldSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cardX + 36, curY + 88);
    ctx.lineTo(cardX + cardW - 36, curY + 88);
    ctx.stroke();

    const introText =
      '温氏源起三千年前周初河内温邑（今河南温县），汉晋定望山西太原祁县。东晋忠武公温峤砥柱江南，盛唐温大雅、温彦博、温大有兄弟“一门三公”名垂青史，晚唐词祖温庭筠独领风骚。唐宋以来经赣南闽西、南雄珠玑巷播迁岭南及港澳台、海内外，薪火相传，枝繁神州。';
    ctx.fillStyle = p.ink;
    ctx.font = `400 28px ${SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const introLines = wrapText(ctx, introText, cardW - 76, 6);
    let textY = curY + 114;
    for (const line of introLines) {
      ctx.fillText(line, cardX + 38, textY);
      textY += 46;
    }

    const pills = [
      { title: '古温受封', sub: '周初苏忿生封地 · 河南温县' },
      { title: '太原郡望', sub: '汉晋祁县望族 · 六龙堂源' },
      { title: '盛唐三公', sub: '一门三公拜相 · 三公堂号' },
      { title: '花间词祖', sub: '晚唐诗人词宗 · 温庭筠' },
    ];
    const pillGap = 18;
    const pillW = (cardW - 76 - pillGap) / 2;
    const pillH = 78;
    const pillsStartY = textY + 12;

    pills.forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const px = cardX + 38 + col * (pillW + pillGap);
      const py = pillsStartY + row * (pillH + 14);

      drawRoundedRect(ctx, px, py, pillW, pillH, 14);
      ctx.fillStyle = p.badgeBg;
      ctx.fill();
      ctx.strokeStyle = p.goldSoft;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      drawRoundedRect(ctx, px + 14, py + 15, 6, pillH - 30, 3);
      ctx.fillStyle = p.primary;
      ctx.fill();

      ctx.fillStyle = p.badgeText;
      ctx.font = `700 24px ${SERIF}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(item.title, px + 32, py + 14);

      ctx.fillStyle = p.inkMuted;
      ctx.font = `400 20px ${SANS}`;
      ctx.fillText(item.sub, px + 32, py + 46);
    });

    const statsY = pillsStartY + pillH * 2 + 30;
    const statGap = 16;
    const statW = (cardW - 76 - statGap * 2) / 3;
    const statH = 104;
    const stats = [
      { value: `${options.provinceCount}`, unit: '省级行政区', sub: '覆盖含港澳台' },
      { value: options.villageCount.toLocaleString('zh-CN'), unit: '温姓村落', sub: '全国实录档案' },
      { value: `${options.peopleCount}位 / ${options.nodeCount}`, unit: '名贤与迁徙节点', sub: '世系字辈可查' },
    ];

    stats.forEach((st, idx) => {
      const sx = cardX + 38 + idx * (statW + statGap);
      drawRoundedRect(ctx, sx, statsY, statW, statH, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = p.cardBorder;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = p.primary;
      ctx.font = `700 ${idx === 2 ? 28 : 34}px ${SERIF}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(st.value, sx + statW / 2, statsY + 14);

      ctx.fillStyle = p.ink;
      ctx.font = `600 19px ${SANS}`;
      ctx.fillText(st.unit, sx + statW / 2, statsY + 55);

      ctx.fillStyle = p.inkMuted;
      ctx.font = `400 16px ${SANS}`;
      ctx.fillText(st.sub, sx + statW / 2, statsY + 79);
    });

    const ribbonY = statsY + statH + 22;
    ctx.fillStyle = p.inkMuted;
    ctx.font = `500 23px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '“ 树高千尺不忘根，水流万里总思源 · 欢迎各位温氏宗亲扫码寻根 ”',
      W / 2,
      ribbonY + 24
    );
  }
  ctx.restore();

  // 5. Bottom QR Code & Scan-to-Share Card
  const qrCardY = curY + introCardH + 30;
  const qrCardH = H - qrCardY - 62;

  ctx.save();
  ctx.shadowColor = 'rgba(30, 22, 14, 0.1)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, cardX, qrCardY, cardW, qrCardH, 24);
  ctx.fillStyle = p.footerBg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = p.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  const qrBoxSize = Math.min(276, qrCardH - 64);
  const qrX = cardX + 38;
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

  drawRoundedRect(ctx, qrX - 8, qrY - 8, qrBoxSize + 16, qrBoxSize + 16, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = p.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.drawImage(qrCanvas, qrX, qrY, qrBoxSize, qrBoxSize);

  const miniSize = Math.round(qrBoxSize * 0.21);
  const miniX = qrX + (qrBoxSize - miniSize) / 2;
  const miniY = qrY + (qrBoxSize - miniSize) / 2;
  drawRoundedRect(ctx, miniX - 4, miniY - 4, miniSize + 8, miniSize + 8, 12);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  if (sealImg) {
    ctx.save();
    drawRoundedRect(ctx, miniX, miniY, miniSize, miniSize, 9);
    ctx.clip();
    ctx.drawImage(sealImg, miniX, miniY, miniSize, miniSize);
    ctx.restore();
  } else {
    drawRoundedRect(ctx, miniX, miniY, miniSize, miniSize, 9);
    ctx.fillStyle = p.primary;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(miniSize * 0.62)}px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('温', miniX + miniSize / 2, miniY + miniSize / 2 + 1);
  }

  const infoX = qrX + qrBoxSize + 44;
  const infoMaxW = cardX + cardW - infoX - 34;

  const pillText = isVillageMode ? '微信 / 扫码直达本村档案' : '微信 / 扫码直达';
  const pillBtnW = isVillageMode ? 276 : 210;
  drawRoundedRect(ctx, infoX, qrY + 4, pillBtnW, 38, 19);
  ctx.fillStyle = p.primary;
  ctx.fill();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `600 20px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, infoX + pillBtnW / 2, qrY + 23);

  ctx.fillStyle = p.ink;
  ctx.font = `700 34px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('长按识别二维码', infoX, qrY + 56);

  ctx.fillStyle = p.primary;
  ctx.font = `700 27px ${SERIF}`;
  const ctaSub =
    isVillageMode && village
      ? truncateText(ctx, `查看「${village.name}」完整志略`, infoMaxW)
      : '开启中华温氏寻根之旅';
  ctx.fillText(ctaSub, infoX, qrY + 102);

  const bullets = isVillageMode
    ? [
        '• 查阅本村详细历史沿革、宗祠与风貌图',
        '• 查看先祖迁徙脉络、世系房支与字辈',
        `• 检索全国 ${options.villageCount.toLocaleString()} 条村落档案`,
      ]
    : [
        '• 查全国温姓村落、宗祠与高清图志',
        '• 看跨省迁徙脉络与历史名贤世系',
        '• 按字辈查找全国村落线索',
      ];
  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 22px ${SANS}`;
  let bY = qrY + 150;
  for (const b of bullets) {
    const [bLine] = wrapText(ctx, b, infoMaxW, 1);
    ctx.fillText(bLine, infoX, bY);
    bY += 35;
  }

  const urlText = formatDisplayUrl(options.url);
  ctx.fillStyle = p.gold;
  ctx.font = `500 18px ${SANS}`;
  ctx.fillText(urlText, infoX, qrY + qrBoxSize - 20);

  ctx.restore();

  return canvas.toDataURL('image/png', 0.96);
}
