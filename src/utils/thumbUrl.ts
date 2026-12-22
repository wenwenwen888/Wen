/**
 * 将 `/images/real/.../*.jpg` 原件路径转换为轻量 640px WebP 缩略图路径（体积减少 ~75%），
 * 供首页展卡、名录列表与画廊网格极速渲染；高清灯箱（ImageLightbox）与分享海报仍加载原始高清图。
 */
export function getCardThumbUrl(url: string): string {
  if (!url) return url;
  if (url.startsWith('/images/real/')) {
    const clean = url.split('?')[0];
    const withoutExt = clean.replace(/\.(jpe?g|png|webp)$/i, '');
    return `/images/thumbs${withoutExt.slice('/images'.length)}.webp`;
  }
  return url;
}
