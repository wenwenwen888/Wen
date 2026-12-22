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
 * 将完整交互式世系树渲染为高清 Canvas（不受可视窗口裁切，自动控制最大画幅以兼容移动端相册）
 */
export function renderFamilyTreeToCanvas(
  spec: FamilyTreeExportSpec,
  theme: ThemeMode
): HTMLCanvasElement {
  const p = getPalette(theme);
  // 控制单边像素在 3200px 以内，避免超长 20 世树在移动端 Safari 超过 16MP 限制
  const maxEdge = Math.max(spec.width, spec.height, 1);
  const dpr = Math.max(1.25, Math.min(2, 3000 / maxEdge));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(spec.width * dpr);
  canvas.height = Math.round(spec.height * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);

  // 背景与点阵纹理
  ctx.fillStyle = p.canvasBg;
  ctx.fillRect(0, 0, spec.width, spec.height);
  ctx.fillStyle = p.border;
  ctx.globalAlpha = 0.55;
  for (let gx = 10; gx < spec.width; gx += 22) {
    for (let gy = 10; gy < spec.height; gy += 22) {
      ctx.fillRect(gx, gy, 1.3, 1.3);
    }
  }
  ctx.globalAlpha = 1;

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
    ctx.font = `600 10px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 39, rowY);
  }

  // 同辈兄弟顶桥
  for (const b of spec.brotherBridges) {
    const topY = b.leftY - spec.nodeH / 2 - 14;
    ctx.save();
    ctx.strokeStyle = p.accent;
    ctx.globalAlpha = 0.6;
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
      const r = Math.min(10, Math.abs(x2 - x1) / 2, Math.abs(midY - y1) / 2, Math.abs(y2 - midY) / 2);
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
    ctx.font = `600 9px ${SANS}`;
    const tagW = Math.min(46, Math.max(28, ctx.measureText(tag).width + 8));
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
    ctx.font = `700 13px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const nameMaxW = spec.nodeW - tagW - 22;
    ctx.fillText(truncateLine(ctx, node.name, nameMaxW), left + 10, top + 9);

    // 简短头衔 / 落籍地（最多 2 行）
    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 10px ${SANS}`;
    const metaLines = wrapLines(ctx, node.shortMeta, spec.nodeW - 20, 2);
    metaLines.forEach((line, i) => {
      ctx.fillText(line, left + 10, top + 33 + i * 14);
    });
  }

  return canvas;
}

/**
 * 将任意高清图表（Canvas 或 dataURL PNG）合成为带典雅抬头 + 二维码的典藏 PNG 海报，或纯净原图 PNG
 */
export async function composeDiagramPng(
  source: HTMLCanvasElement | string,
  options: DiagramPosterOptions
): Promise<string> {
  const p = getPalette(options.theme);
  const srcImg: HTMLCanvasElement | HTMLImageElement =
    typeof source === 'string' ? await loadImage(source) : source;

  const rawW = srcImg.width || 1200;
  const rawH = srcImg.height || 800;

  // 控制导出画布合理尺寸（宽度至少 1080px 保证文字清晰，最长边不超过 3200px 避免移动端内存溢出）
  const maxBodyW = 2400;
  const maxBodyH = 2500;
  let bodyW = rawW;
  let bodyH = rawH;
  if (bodyW < 1040) {
    const scale = 1040 / bodyW;
    bodyW = Math.round(bodyW * scale);
    bodyH = Math.round(bodyH * scale);
  }
  if (bodyW > maxBodyW || bodyH > maxBodyH) {
    const scale = Math.min(maxBodyW / bodyW, maxBodyH / bodyH);
    bodyW = Math.round(bodyW * scale);
    bodyH = Math.round(bodyH * scale);
  }

  if (options.mode === 'clean') {
    const pad = 28;
    const topBar = 58;
    const bottomBar = 34;
    const outW = bodyW + pad * 2;
    const outH = bodyH + pad * 2 + topBar + bottomBar;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = p.surfaceBg;
    ctx.fillRect(0, 0, outW, outH);

    // 简洁顶部标题
    ctx.fillStyle = p.ink;
    ctx.font = `700 24px ${SERIF}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncateLine(ctx, options.title, outW - pad * 2), pad, pad + 24);

    // 主图
    roundedRect(ctx, pad, pad + topBar, bodyW, bodyH, 12);
    ctx.save();
    ctx.clip();
    ctx.drawImage(srcImg, pad, pad + topBar, bodyW, bodyH);
    ctx.restore();
    ctx.strokeStyle = p.border;
    ctx.lineWidth = 1.5;
    roundedRect(ctx, pad, pad + topBar, bodyW, bodyH, 12);
    ctx.stroke();

    // 底部低调水印
    ctx.fillStyle = p.inkMuted;
    ctx.font = `400 14px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      '中华温氏村落志 · www.wenxing.wiki（清远井头寮村秉習公后人收集整理）',
      outW - pad,
      outH - pad / 2 - 8
    );

    return out.toDataURL('image/png');
  }

  // 典藏分享版（含朱砂抬头 + 主图 + 底部扫码二维码与署名）
  const pad = 36;
  const headerH = 148;
  const footerH = 186;
  const outW = bodyW + pad * 2;
  const outH = headerH + bodyH + footerH + pad * 2;

  const out = document.createElement('canvas');
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext('2d')!;

  // 宣纸外底
  ctx.fillStyle = p.canvasBg;
  ctx.fillRect(0, 0, outW, outH);

  // 外双边框
  ctx.strokeStyle = p.gold;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  roundedRect(ctx, 14, 14, outW - 28, outH - 28, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 顶部典藏抬头带
  const grad = ctx.createLinearGradient(0, 0, outW, headerH);
  grad.addColorStop(0, p.headerTop);
  grad.addColorStop(1, p.headerBottom);
  ctx.save();
  roundedRect(ctx, 22, 22, outW - 44, headerH - 12, 14);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // 朱砂「温」方印
  const sealX = 50;
  const sealY = 48;
  const sealSize = 72;
  roundedRect(ctx, sealX, sealY, sealSize, sealSize, 12);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.strokeStyle = p.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 42px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', sealX + sealSize / 2, sealY + sealSize / 2 + 2);

  // 抬头文字
  const textX = sealX + sealSize + 24;
  const textMaxW = outW - textX - 48;
  ctx.fillStyle = p.gold;
  ctx.font = `600 16px ${SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `中华温氏村落志 · ${options.badgeText || '典藏图谱导出'}`,
    textX,
    46
  );

  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 32px ${SERIF}`;
  ctx.fillText(truncateLine(ctx, options.title, textMaxW), textX, 74);

  if (options.subtitle) {
    ctx.fillStyle = 'rgba(255, 249, 238, 0.82)';
    ctx.font = `400 16px ${SANS}`;
    ctx.fillText(truncateLine(ctx, options.subtitle, textMaxW), textX, 118);
  }

  // 中央主图展框
  const bodyY = headerH + pad * 0.65;
  ctx.save();
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 14);
  ctx.fillStyle = p.surfaceBg;
  ctx.fill();
  ctx.clip();
  ctx.drawImage(srcImg, pad, bodyY, bodyW, bodyH);
  ctx.restore();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.5;
  roundedRect(ctx, pad, bodyY, bodyW, bodyH, 14);
  ctx.stroke();

  // 底部二维码与落款区
  const footerY = bodyY + bodyH + 22;
  roundedRect(ctx, pad, footerY, bodyW, footerH - 22, 14);
  ctx.fillStyle = p.surfaceBg;
  ctx.fill();
  ctx.strokeStyle = p.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 生成高容错二维码
  const qrSize = 128;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, options.shareUrl || 'https://www.wenxing.wiki/', {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: { dark: p.qrDark, light: '#FFFFFF' },
  });

  const qrX = pad + 22;
  const qrY = footerY + (footerH - 22 - qrSize) / 2;
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  // 二维码中心小朱砂「温」字徽标
  const badgeS = 28;
  const bx = qrX + (qrSize - badgeS) / 2;
  const by = qrY + (qrSize - badgeS) / 2;
  roundedRect(ctx, bx - 2, by - 2, badgeS + 4, badgeS + 4, 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  roundedRect(ctx, bx, by, badgeS, badgeS, 5);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.fillStyle = '#FFF9EE';
  ctx.font = `700 17px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('温', bx + badgeS / 2, by + badgeS / 2 + 1);

  // 右侧扫码引导与署名
  const infoX = qrX + qrSize + 24;
  const infoMaxW = pad + bodyW - infoX - 24;

  ctx.fillStyle = p.accent;
  ctx.font = `700 22px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('长按识别二维码 · 在线交互浏览原图与村档', infoX, qrY + 8);

  ctx.fillStyle = p.ink;
  ctx.font = `400 16px ${SANS}`;
  ctx.fillText(
    truncateLine(ctx, '本网站资料由清远井头寮村秉習公后人收集整理，欢迎海内外温氏宗亲寻根核谱', infoMaxW),
    infoX,
    qrY + 46
  );

  ctx.fillStyle = p.inkMuted;
  ctx.font = `400 15px ${SANS}`;
  const cleanDisplayUrl = (options.shareUrl || 'https://www.wenxing.wiki/')
    .replace(/^https?:\/\//, '')
    .slice(0, 72);
  ctx.fillText(`访问地址：${cleanDisplayUrl}`, infoX, qrY + 80);

  ctx.fillStyle = p.gold;
  ctx.font = `600 14px ${SANS}`;
  ctx.fillText('中华温氏村落志 · 全国 34 省 2,664 村 · 101 位实证先祖世系', infoX, qrY + 108);

  return out.toDataURL('image/png');
}
