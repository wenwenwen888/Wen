import QRCode from 'qrcode';
import type { ThemeMode } from '../types/wen';

export type ExportMode = 'framed' | 'clean';

export interface ExportTreeNode {
  id: string;
  name: string;
  shortMeta: string;
  x: number;
  y: number;
  rowIndex: number;
  isFocus: boolean;
  isInLineage: boolean;
  isCurrentVillage: boolean;
  genLabel: string;
}

export interface ExportTreeEdge {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  kind: 'fatherSon' | 'greatGrandson' | 'brothers';
  isActive: boolean;
}

export interface ExportBrotherBridge {
  leftX: number;
  leftY: number;
  rightX: number;
  rightY: number;
}

export interface FamilyTreeExportSpec {
  width: number;
  height: number;
  nodeW: number;
  nodeH: number;
  rowStepY: number;
  padY: number;
  rowLabels: string[];
  nodes: ExportTreeNode[];
  edges: ExportTreeEdge[];
  brotherBridges: ExportBrotherBridge[];
}

export interface DiagramPosterOptions {
  title: string;
  subtitle?: string;
  shareUrl: string;
  theme: ThemeMode;
  mode: ExportMode;
  badgeText?: string;
}

const SERIF =
  '"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", "SimSun", Georgia, serif';
const SANS =
  '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';

interface DiagramPalette {
  canvasBg: string;
  surfaceBg: string;
  surfaceMuted: string;
  border: string;
  accent: string;
  accentSoft: string;
  gold: string;
  ink: string;
  inkMuted: string;
  headerTop: string;
  headerBottom: string;
  qrDark: string;
}

function getPalette(theme: ThemeMode): DiagramPalette {
  if (theme === 'museum') {
    return {
      canvasBg: '#F3F1EC',
      surfaceBg: '#FFFFFF',
      surfaceMuted: '#EAE6DE',
      border: '#D5CEC0',
      accent: '#1D5456',
      accentSoft: '#E3EFEF',
      gold: '#B69049',
      ink: '#1A2326',
      inkMuted: '#5A6468',
      headerTop: '#163D40',
      headerBottom: '#0E282A',
      qrDark: '#16292B',
    };
  }
  return {
    canvasBg: '#F7F2E7',
    surfaceBg: '#FFFDF7',
    surfaceMuted: '#EFE6D4',
    border: '#DFD3BC',
    accent: '#9A3328',
    accentSoft: '#F7E6E3',
    gold: '#C49A52',
    ink: '#231D17',
    inkMuted: '#665A4C',
    headerTop: '#6E1D15',
    headerBottom: '#4A120D',
    qrDark: '#2A1814',
  };
}

function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
  );
}

/**
 * 计算在设备安全画布预算内可达到的最高清晰渲染倍率：
 * - 桌面端预算 45MP（最大单边 8192px），目标 2.4× Retina 矢量直绘；
 * - 移动端/iOS Safari 严守 14.5MP（最大单边 4096px），目标 2.0×，确保不爆内存且清晰锐利。
 */
function computeOptimalScale(logicalW: number, logicalH: number, targetScale = 2.4): number {
  const mobile = isMobileDevice();
  const maxPixels = mobile ? 14_500_000 : 45_000_000;
  const maxEdge = mobile ? 4096 : 8192;
  const target = mobile ? Math.min(targetScale, 2.0) : targetScale;
  const areaCap = Math.sqrt(maxPixels / Math.max(1, logicalW * logicalH));
  const edgeCap = maxEdge / Math.max(logicalW, logicalH, 1);
  return Math.max(1, Math.min(target, areaCap, edgeCap));
}

function roundedRect(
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
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateLine(ctx: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxW) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  maxLines: number
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of Array.from(text)) {
    const test = cur + ch;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines - 1) break;
    } else {
      cur = test;
    }
  }
  if (cur) {
    const remainingStart = lines.join('').length;
    const tail = text.slice(remainingStart);
    lines.push(truncateLine(ctx, tail, maxW));
  }
  return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * 将世系树直接以矢量指令绘制到目标 Canvas 上下文（零中间位图二次缩放，文字恒定锐利）
 */
function drawFamilyTreeDirect(
  ctx: CanvasRenderingContext2D,
  spec: FamilyTreeExportSpec,
  theme: ThemeMode,
  offsetX: number,
  offsetY: number,
  fillW = spec.width,
  fillH = spec.height
) {
  const p = getPalette(theme);
  ctx.save();
  ctx.translate(offsetX, offsetY);

  // 背景与点阵纹理（铺满整个展框宽/高）
  ctx.fillStyle = p.canvasBg;
  ctx.fillRect(0, 0, fillW, fillH);
  ctx.fillStyle = p.border;
  ctx.globalAlpha = 0.55;
  for (let gx = 10; gx < fillW; gx += 22) {
    for (let gy = 10; gy < fillH; gy += 22) {
      ctx.fillRect(gx, gy, 1.3, 1.3);
    }
  }
  ctx.globalAlpha = 1;

  // 若树本身窄于外框，自动水平居中
  const innerShiftX = Math.max(0, (fillW - spec.width) / 2);
  ctx.translate(innerShiftX, 0);

  // 世代标尺行与左侧标签
  for (let idx = 0; idx < spec.rowLabels.length; idx++) {
    const label = spec.rowLabels[idx];
    const rowY = spec.padY + idx * spec.rowStepY + spec.nodeH / 2;

    ctx.save();
    ctx.strokeStyle = p.border;
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(76, rowY);
    ctx.lineTo(spec.width - 20, rowY);
    ctx.stroke();
    ctx.restore();

    roundedRect(ctx, 8, rowY - 12, 62, 24, 6);
    ctx.fillStyle = p.surfaceBg;
    ctx.fill();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = p.inkMuted;
    ctx.font = `600 10.5px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 39, rowY);
  }

  // 同辈兄弟顶桥
  for (const b of spec.brotherBridges) {
    const topY = b.leftY - spec.nodeH / 2 - 14;
    ctx.save();
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(b.leftX, b.leftY - spec.nodeH / 2);
    ctx.lineTo(b.leftX, topY);
    ctx.lineTo(b.rightX, topY);
    ctx.lineTo(b.rightX, b.rightY - spec.nodeH / 2);
    ctx.stroke();
    ctx.restore();
  }

  // 父子 / 曾孙正交圆角连线（先画非高亮，再画高亮血脉）
  const orderedEdges = [...spec.edges].sort((a, b) => Number(a.isActive) - Number(b.isActive));
  for (const e of orderedEdges) {
    const x1 = e.fromX;
    const y1 = e.fromY + spec.nodeH / 2;
    const x2 = e.toX;
    const y2 = e.toY - spec.nodeH / 2;
    const midY = y1 + (spec.rowStepY - spec.nodeH) * 0.48;

    ctx.save();
    ctx.strokeStyle = e.isActive ? p.accent : p.border;
    ctx.lineWidth = e.isActive ? 2.4 : 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (e.kind === 'greatGrandson') ctx.setLineDash([5, 4]);

    ctx.beginPath();
    if (Math.abs(x1 - x2) < 1) {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    } else {
      const r = Math.min(
        10,
        Math.abs(x2 - x1) / 2,
        Math.abs(midY - y1) / 2,
        Math.abs(y2 - midY) / 2
      );
      const dir = x2 > x1 ? 1 : -1;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1, midY - r);
      ctx.quadraticCurveTo(x1, midY, x1 + dir * r, midY);
      ctx.lineTo(x2 - dir * r, midY);
      ctx.quadraticCurveTo(x2, midY, x2, midY + r);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.restore();

    if (e.kind === 'greatGrandson') {
      const py = (y1 + y2) / 2;
      ctx.save();
      roundedRect(ctx, x2 - 54, py - 10, 108, 20, 10);
      ctx.fillStyle = p.surfaceBg;
      ctx.fill();
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = p.accent;
      ctx.font = `600 10px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('曾孙·隔两代待核', x2, py);
      ctx.restore();
    }
  }

  // 绘制每位先祖节点卡片
  for (const node of spec.nodes) {
    const left = node.x - spec.nodeW / 2;
    const top = node.y - spec.nodeH / 2;

    ctx.save();
    if (node.isFocus) {
      ctx.shadowColor = 'rgba(154, 51, 40, 0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
    } else {
      ctx.shadowColor = 'rgba(35, 29, 23, 0.06)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;
    }

    roundedRect(ctx, left, top, spec.nodeW, spec.nodeH, 12);
    ctx.fillStyle = node.isFocus ? p.accentSoft : p.surfaceBg;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = node.isFocus ? p.accent : node.isInLineage ? p.accent : p.border;
    ctx.globalAlpha = !node.isFocus && node.isInLineage ? 0.65 : 1;
    ctx.lineWidth = node.isFocus ? 2 : 1.1;
    ctx.stroke();
    ctx.restore();

    // 右上角标签（本村 或 世代）
    const tag = node.isCurrentVillage ? '本村' : node.genLabel;
    ctx.font = `600 9.5px ${SANS}`;
    const tagW = Math.min(48, Math.max(28, ctx.measureText(tag).width + 8));
    const tagX = left + spec.nodeW - tagW - 8;
    const tagY = top + 9;
    roundedRect(ctx, tagX, tagY, tagW, 15, 4);
    ctx.fillStyle = node.isCurrentVillage ? p.accent : p.canvasBg;
    ctx.fill();
    if (!node.isCurrentVillage) {
      ctx.strokeStyle = p.border;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.fillStyle = node.isCurrentVillage ? '#FFFFFF' : p.inkMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, tagX + tagW / 2, tagY + 7.5);

    // 先祖姓名
    ctx.fillStyle = node.isFocus ? p.accent : p.ink;
    ctx.font = `700 13.5px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const nameMaxW = spec.nodeW - tagW - 22;
    ctx.fillText(truncateLine(ctx, node.name, nameMaxW), left + 10, top + 9);

    // 简短头衔 / 落籍地（最多 2 行）
    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 10.5px ${SANS}`;
    const metaLines = wrapLines(ctx, node.shortMeta, spec.nodeW - 20, 2);
    metaLines.forEach((line, i) => {
      ctx.fillText(line, left + 10, top + 33 + i * 14);
    });
  }

  ctx.restore();
}

/**
 * 绘制典藏分享版或纯净原图版的统一外框（直接工作在逻辑坐标系下，再由调用方整体按 dpr 矢量直出）
 */
async function drawFramedChrome(
  ctx: CanvasRenderingContext2D,
  logicalW: number,
  logicalH: number,
  bodyX: number,
  bodyY: number,
  bodyW: number,
  bodyH: number,
  headerH: number,
  footerH: number,
  pad: number,
  dpr: number,
  options: DiagramPosterOptions
) {
  const p = getPalette(options.theme);
  const chromeScale = Math.max(1, Math.min(1.45, bodyW / 1280));

  // 宣纸外底
  ctx.fillStyle = p.canvasBg;
  ctx.fillRect(0, 0, logicalW, logicalH);

  // 外双边框
  ctx.strokeStyle = p.gold;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.8 * chromeScale;
  roundedRect(ctx, 12 * chromeScale, 12 * chromeScale, logicalW - 24 * chromeScale, logicalH - 24 * chromeScale, 16 * chromeScale);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 顶部典藏抬头带
  const hdrMargin = 20 * chromeScale;
  const grad = ctx.createLinearGradient(0, 0, logicalW, headerH);
  grad.addColorStop(0, p.headerTop);
  grad.addColorStop(1, p.headerBottom);
  ctx.save();
  roundedRect(ctx, hdrMargin, hdrMargin, logicalW - hdrMargin * 2, headerH - 12 * chromeScale, 13 * chromeScale);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // 朱砂「温」方印
  const sealSize = 66 * chromeScale;
  const sealX = hdrMargin + 24 * chromeScale;
  const sealY = hdrMargin + (headerH - 12 * chromeScale - sealSize) / 2;
  roundedRect(ctx, sealX, sealY, sealSize, sealSize, 11 * chromeScale);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.strokeStyle = p.gold;
  ctx.lineWidth = 1.8 * chromeScale;
  ctx.stroke();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 ${Math.round(38 * chromeScale)}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', sealX + sealSize / 2, sealY + sealSize / 2 + 1.5 * chromeScale);

  // 抬头文字
  const textX = sealX + sealSize + 20 * chromeScale;
  const textMaxW = logicalW - textX - hdrMargin - 24 * chromeScale;
  ctx.fillStyle = p.gold;
  ctx.font = `600 ${Math.round(14 * chromeScale)}px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `中华温氏村落志 · ${options.badgeText || '典藏图谱导出'}`,
    textX,
    sealY + 2 * chromeScale
  );

  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 ${Math.round(28 * chromeScale)}px ${SERIF}`;
  ctx.fillText(truncateLine(ctx, options.title, textMaxW), textX, sealY + 24 * chromeScale);

  if (options.subtitle) {
    ctx.fillStyle = 'rgba(255, 249, 238, 0.84)';
    ctx.font = `400 ${Math.round(14 * chromeScale)}px ${SANS}`;
    ctx.fillText(truncateLine(ctx, options.subtitle, textMaxW), textX, sealY + 60 * chromeScale);
  }

  // 底部二维码与落款区
  const footerGap = 20 * chromeScale;
  const footerY = bodyY + bodyH + footerGap;
  const footerBoxH = footerH - footerGap;
  roundedRect(ctx, bodyX, footerY, bodyW, footerBoxH, 12 * chromeScale);
  ctx.fillStyle = p.surfaceBg;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.2 * chromeScale;
  ctx.stroke();

  // 生成超清二维码（按最终物理像素渲染，避免模糊）
  const qrSize = 114 * chromeScale;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, options.shareUrl || 'https://www.wenxing.wiki/', {
    width: Math.max(256, Math.round(qrSize * dpr)),
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: p.qrDark, light: '#FFFFFF' },
  });

  const qrX = bodyX + 20 * chromeScale;
  const qrY = footerY + (footerBoxH - qrSize) / 2;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // 二维码中心小朱砂「温」字徽标
  const badgeS = 25 * chromeScale;
  const bx = qrX + (qrSize - badgeS) / 2;
  const by = qrY + (qrSize - badgeS) / 2;
  roundedRect(ctx, bx - 2 * chromeScale, by - 2 * chromeScale, badgeS + 4 * chromeScale, badgeS + 4 * chromeScale, 5 * chromeScale);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  roundedRect(ctx, bx, by, badgeS, badgeS, 4.5 * chromeScale);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 ${Math.round(15 * chromeScale)}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', bx + badgeS / 2, by + badgeS / 2 + 1 * chromeScale);

  // 右侧扫码引导与署名
  const infoX = qrX + qrSize + 20 * chromeScale;
  const infoMaxW = bodyX + bodyW - infoX - 20 * chromeScale;

  ctx.fillStyle = p.accent;
  ctx.font = `700 ${Math.round(20 * chromeScale)}px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('长按识别二维码 · 在线交互浏览原图与村档', infoX, qrY + 6 * chromeScale);

  ctx.fillStyle = p.ink;
  ctx.font = `400 ${Math.round(14.5 * chromeScale)}px ${SANS}`;
  ctx.fillText(
    truncateLine(ctx, '本网站资料由清远井头寮村秉習公后人收集整理，欢迎海内外温氏宗亲寻根核谱', infoMaxW),
    infoX,
    qrY + 39 * chromeScale
  );

  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 ${Math.round(13.5 * chromeScale)}px ${SANS}`;
  const cleanDisplayUrl = (options.shareUrl || 'https://www.wenxing.wiki/')
    .replace(/^https?:\/\//, '')
    .slice(0, 72);
  ctx.fillText(`访问地址：${cleanDisplayUrl}`, infoX, qrY + 68 * chromeScale);

  ctx.fillStyle = p.gold;
  ctx.font = `600 ${Math.round(13 * chromeScale)}px ${SANS}`;
  ctx.fillText('中华温氏村落志 · 全国 34 省 2,664 村 · 101 位实证先祖世系', infoX, qrY + 94 * chromeScale);

  void pad;
}

/**
 * 将完整交互式世系树一步矢量直出为超清 PNG（零中间缩放损失，20 世长图依然纤毫毕现）
 */
export async function renderFamilyTreePosterPng(
  spec: FamilyTreeExportSpec,
  options: DiagramPosterOptions
): Promise<string> {
  const p = getPalette(options.theme);
  const bodyW = Math.max(spec.width, 960);
  const bodyH = spec.height;
  const chromeScale = Math.max(1, Math.min(1.45, bodyW / 1280));

  if (options.mode === 'clean') {
    const pad = Math.round(26 * chromeScale);
    const topBar = Math.round(52 * chromeScale);
    const bottomBar = Math.round(32 * chromeScale);
    const logicalW = bodyW + pad * 2;
    const logicalH = bodyH + pad * 2 + topBar + bottomBar;
    const dpr = computeOptimalScale(logicalW, logicalH, 2.4);

    const out = document.createElement('canvas');
    out.width = Math.round(logicalW * dpr);
    out.height = Math.round(logicalH * dpr);
    const ctx = out.getContext('2d')!;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = p.surfaceBg;
    ctx.fillRect(0, 0, logicalW, logicalH);

    // 简洁顶部标题
    ctx.fillStyle = p.ink;
    ctx.font = `700 ${Math.round(22 * chromeScale)}px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLine(ctx, options.title, logicalW - pad * 2), pad, pad + topBar * 0.45);

    // 矢量直绘世系树主图
    const treeY = pad + topBar;
    ctx.save();
    roundedRect(ctx, pad, treeY, bodyW, bodyH, 12);
    ctx.clip();
    drawFamilyTreeDirect(ctx, spec, options.theme, pad, treeY, bodyW, bodyH);
    ctx.restore();

    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.4;
    roundedRect(ctx, pad, treeY, bodyW, bodyH, 12);
    ctx.stroke();

    // 底部低调水印
    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 ${Math.round(13 * chromeScale)}px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '中华温氏村落志 · www.wenxing.wiki（清远井头寮村秉習公后人收集整理）',
      logicalW - pad,
      logicalH - pad * 0.5 - 6
    );

    return out.toDataURL('image/png');
  }

  // 典藏分享版：在单一高清画布上直接绘制外框 + 世系树 + 超清二维码
  const pad = Math.round(32 * chromeScale);
  const headerH = Math.round(132 * chromeScale);
  const footerH = Math.round(166 * chromeScale);
  const bodyY = headerH + Math.round(pad * 0.65);
  const logicalW = bodyW + pad * 2;
  const logicalH = bodyY + bodyH + footerH + pad;
  const dpr = computeOptimalScale(logicalW, logicalH, 2.4);

  const out = document.createElement('canvas');
  out.width = Math.round(logicalW * dpr);
  out.height = Math.round(logicalH * dpr);
  const ctx = out.getContext('2d')!;
  ctx.scale(dpr, dpr);

  await drawFramedChrome(
    ctx,
    logicalW,
    logicalH,
    pad,
    bodyY,
    bodyW,
    bodyH,
    headerH,
    footerH,
    pad,
    dpr,
    options
  );

  // 中央展框内直接矢量绘制完整世系树
  ctx.save();
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 13 * chromeScale);
  ctx.fillStyle = p.surfaceBg;
  ctx.fill();
  ctx.clip();
  drawFamilyTreeDirect(ctx, spec, options.theme, pad, bodyY, bodyW, bodyH);
  ctx.restore();

  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 13 * chromeScale);
  ctx.stroke();

  return out.toDataURL('image/png');
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * 生成数学级无限放大的纯矢量 SVG 世系树（适合大幅印刷、编修族谱或超多层世系精读）
 */
export function renderFamilyTreeSvg(
  spec: FamilyTreeExportSpec,
  options: { title: string; subtitle?: string; theme: ThemeMode }
): string {
  const p = getPalette(options.theme);
  const pad = 28;
  const topBar = 72;
  const bottomBar = 36;
  const bodyW = Math.max(spec.width, 960);
  const innerShiftX = Math.max(0, (bodyW - spec.width) / 2);
  const outW = bodyW + pad * 2;
  const outH = spec.height + pad * 2 + topBar + bottomBar;
  const ox = pad + innerShiftX;
  const oy = pad + topBar;

  const lines: string[] = [];
  lines.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${outW} ${outH}">`
  );
  lines.push(`<defs><style>`);
  lines.push(`.serif{font-family:'Songti SC','STSong','Noto Serif SC','SimSun',Georgia,serif;}`);
  lines.push(`.sans{font-family:'PingFang SC','Hiragino Sans GB','Noto Sans SC','Microsoft YaHei',sans-serif;}`);
  lines.push(`</style></defs>`);

  // 外底与标题
  lines.push(`<rect width="${outW}" height="${outH}" fill="${p.surfaceBg}" />`);
  lines.push(
    `<text x="${pad}" y="${pad + 26}" class="serif" font-size="24" font-weight="700" fill="${p.ink}">${escapeXml(options.title)}</text>`
  );
  if (options.subtitle) {
    lines.push(
      `<text x="${pad}" y="${pad + 50}" class="sans" font-size="13" fill="${p.inkMuted}">${escapeXml(options.subtitle)}</text>`
    );
  }

  // 主图底框
  lines.push(
    `<rect x="${pad}" y="${oy}" width="${bodyW}" height="${spec.height}" rx="12" fill="${p.canvasBg}" stroke="${p.border}" stroke-width="1.4" />`
  );

  // 世代标尺
  spec.rowLabels.forEach((label, idx) => {
    const rowY = oy + spec.padY + idx * spec.rowStepY + spec.nodeH / 2;
    lines.push(
      `<line x1="${ox + 76}" y1="${rowY}" x2="${ox + spec.width - 20}" y2="${rowY}" stroke="${p.border}" stroke-dasharray="4 4" stroke-opacity="0.65" />`
    );
    lines.push(
      `<rect x="${ox + 8}" y="${rowY - 12}" width="62" height="24" rx="6" fill="${p.surfaceBg}" stroke="${p.border}" />`
    );
    lines.push(
      `<text x="${ox + 39}" y="${rowY + 3.5}" text-anchor="middle" class="sans" font-size="10.5" font-weight="600" fill="${p.inkMuted}">${escapeXml(label)}</text>`
    );
  });

  // 兄弟顶桥
  for (const b of spec.brotherBridges) {
    const topY = oy + b.leftY - spec.nodeH / 2 - 14;
    lines.push(
      `<path d="M ${ox + b.leftX} ${oy + b.leftY - spec.nodeH / 2} L ${ox + b.leftX} ${topY} L ${ox + b.rightX} ${topY} L ${ox + b.rightX} ${oy + b.rightY - spec.nodeH / 2}" fill="none" stroke="${p.accent}" stroke-width="1.6" stroke-dasharray="4 3" stroke-opacity="0.65" />`
    );
  }

  // 父子连线
  const orderedEdges = [...spec.edges].sort((a, b) => Number(a.isActive) - Number(b.isActive));
  for (const e of orderedEdges) {
    const x1 = ox + e.fromX;
    const y1 = oy + e.fromY + spec.nodeH / 2;
    const x2 = ox + e.toX;
    const y2 = oy + e.toY - spec.nodeH / 2;
    const midY = y1 + (spec.rowStepY - spec.nodeH) * 0.48;
    let d: string;
    if (Math.abs(x1 - x2) < 1) {
      d = `M ${x1} ${y1} L ${x2} ${y2}`;
    } else {
      const r = Math.min(10, Math.abs(x2 - x1) / 2, Math.abs(midY - y1) / 2, Math.abs(y2 - midY) / 2);
      const dir = x2 > x1 ? 1 : -1;
      d = `M ${x1} ${y1} L ${x1} ${midY - r} Q ${x1} ${midY} ${x1 + dir * r} ${midY} L ${x2 - dir * r} ${midY} Q ${x2} ${midY} ${x2} ${midY + r} L ${x2} ${y2}`;
    }
    const dash = e.kind === 'greatGrandson' ? ' stroke-dasharray="5 4"' : '';
    lines.push(
      `<path d="${d}" fill="none" stroke="${e.isActive ? p.accent : p.border}" stroke-width="${e.isActive ? 2.4 : 1.5}" stroke-linecap="round" stroke-linejoin="round"${dash} />`
    );
    if (e.kind === 'greatGrandson') {
      const py = (y1 + y2) / 2;
      lines.push(
        `<rect x="${x2 - 54}" y="${py - 10}" width="108" height="20" rx="10" fill="${p.surfaceBg}" stroke="${p.accent}" stroke-dasharray="3 2" />`
      );
      lines.push(
        `<text x="${x2}" y="${py + 3.5}" text-anchor="middle" class="sans" font-size="10" font-weight="600" fill="${p.accent}">曾孙·隔两代待核</text>`
      );
    }
  }

  // 节点卡片
  for (const node of spec.nodes) {
    const left = ox + node.x - spec.nodeW / 2;
    const top = oy + node.y - spec.nodeH / 2;
    const tag = node.isCurrentVillage ? '本村' : node.genLabel;
    const tagW = Math.min(48, Math.max(30, tag.length * 10 + 10));
    const tagX = left + spec.nodeW - tagW - 8;
    const tagY = top + 9;
    const stroke = node.isFocus || node.isInLineage ? p.accent : p.border;
    const sw = node.isFocus ? 2 : 1.1;
    const fill = node.isFocus ? p.accentSoft : p.surfaceBg;

    lines.push(
      `<rect x="${left}" y="${top}" width="${spec.nodeW}" height="${spec.nodeH}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`
    );
    lines.push(
      `<rect x="${tagX}" y="${tagY}" width="${tagW}" height="15" rx="4" fill="${node.isCurrentVillage ? p.accent : p.canvasBg}" stroke="${node.isCurrentVillage ? 'none' : p.border}" stroke-width="0.8" />`
    );
    lines.push(
      `<text x="${tagX + tagW / 2}" y="${tagY + 11}" text-anchor="middle" class="sans" font-size="9.5" font-weight="600" fill="${node.isCurrentVillage ? '#FFFFFF' : p.inkMuted}">${escapeXml(tag)}</text>`
    );

    const shortName = node.name.length > 8 ? node.name.slice(0, 7) + '…' : node.name;
    lines.push(
      `<text x="${left + 10}" y="${top + 22}" class="serif" font-size="13.5" font-weight="700" fill="${node.isFocus ? p.accent : p.ink}">${escapeXml(shortName)}</text>`
    );

    const meta1 = node.shortMeta.slice(0, 13);
    const meta2 = node.shortMeta.length > 13 ? node.shortMeta.slice(13, 25) + (node.shortMeta.length > 25 ? '…' : '') : '';
    lines.push(
      `<text x="${left + 10}" y="${top + 44}" class="sans" font-size="10.5" fill="${p.inkMuted}">${escapeXml(meta1)}</text>`
    );
    if (meta2) {
      lines.push(
        `<text x="${left + 10}" y="${top + 58}" class="sans" font-size="10.5" fill="${p.inkMuted}">${escapeXml(meta2)}</text>`
      );
    }
  }

  // 底部落款
  lines.push(
    `<text x="${outW - pad}" y="${outH - 14}" text-anchor="end" class="sans" font-size="12" fill="${p.inkMuted}">中华温氏村落志 · www.wenxing.wiki（清远井头寮村秉習公后人收集整理 · 矢量无损版）</text>`
  );
  lines.push(`</svg>`);
  return lines.join('\n');
}

/**
 * 将高分辨率 ECharts 图表截图（迁徙图谱 / 群落地图）无损合成为带抬头 + 二维码的超清 PNG
 */
export async function composeDiagramPng(
  source: HTMLCanvasElement | string,
  options: DiagramPosterOptions
): Promise<string> {
  const p = getPalette(options.theme);
  const srcImg: HTMLCanvasElement | HTMLImageElement =
    typeof source === 'string' ? await loadImage(source) : source;

  const rawW = srcImg.width || 1600;
  const rawH = srcImg.height || 1000;

  // 保留原生高分辨率（仅在超过设备安全像素预算时按比例收敛，不再粗暴压扁到 2400px）
  const mobile = isMobileDevice();
  const maxBodyEdge = mobile ? 3600 : 4800;
  const maxBodyPixels = mobile ? 11_000_000 : 28_000_000;
  let bodyW = rawW;
  let bodyH = rawH;

  if (bodyW < 1400) {
    const up = 1400 / bodyW;
    bodyW = Math.round(bodyW * up);
    bodyH = Math.round(bodyH * up);
  }
  const edgeRatio = maxBodyEdge / Math.max(bodyW, bodyH);
  const areaRatio = Math.sqrt(maxBodyPixels / Math.max(1, bodyW * bodyH));
  const clampScale = Math.min(1, edgeRatio, areaRatio);
  if (clampScale < 1) {
    bodyW = Math.round(bodyW * clampScale);
    bodyH = Math.round(bodyH * clampScale);
  }

  const chromeScale = Math.max(1, Math.min(2.0, bodyW / 1280));

  if (options.mode === 'clean') {
    const pad = Math.round(28 * chromeScale);
    const topBar = Math.round(54 * chromeScale);
    const bottomBar = Math.round(34 * chromeScale);
    const outW = bodyW + pad * 2;
    const outH = bodyH + pad * 2 + topBar + bottomBar;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = p.surfaceBg;
    ctx.fillRect(0, 0, outW, outH);

    ctx.fillStyle = p.ink;
    ctx.font = `700 ${Math.round(22 * chromeScale)}px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLine(ctx, options.title, outW - pad * 2), pad, pad + topBar * 0.45);

    const imgY = pad + topBar;
    roundedRect(ctx, pad, imgY, bodyW, bodyH, 12 * chromeScale);
    ctx.save();
    ctx.clip();
    ctx.drawImage(srcImg, pad, imgY, bodyW, bodyH);
    ctx.restore();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5 * chromeScale;
    roundedRect(ctx, pad, imgY, bodyW, bodyH, 12 * chromeScale);
    ctx.stroke();

    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 ${Math.round(13 * chromeScale)}px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '中华温氏村落志 · www.wenxing.wiki（清远井头寮村秉習公后人收集整理）',
      outW - pad,
      outH - pad * 0.5 - 6
    );

    return out.toDataURL('image/png');
  }

  const pad = Math.round(32 * chromeScale);
  const headerH = Math.round(132 * chromeScale);
  const footerH = Math.round(166 * chromeScale);
  const bodyY = headerH + Math.round(pad * 0.65);
  const outW = bodyW + pad * 2;
  const outH = bodyY + bodyH + footerH + pad;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  await drawFramedChrome(
    ctx,
    outW,
    outH,
    pad,
    bodyY,
    bodyW,
    bodyH,
    headerH,
    footerH,
    pad,
    1,
    options
  );

  ctx.save();
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 13 * chromeScale);
  ctx.fillStyle = p.surfaceBg;
  ctx.fill();
  ctx.clip();
  ctx.drawImage(srcImg, pad, bodyY, bodyW, bodyH);
  ctx.restore();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5 * chromeScale;
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 13 * chromeScale);
  ctx.stroke();

  return out.toDataURL('image/png');
}
