// 加入整段迁徙时保留已有选择。超过三村时不截断任何一端。
/** @param {string[]} selected @param {string} origin @param {string} destination */
export function withRoute(selected,origin,destination) {
  if (!origin || !destination || origin===destination) return null
  const ids = [...new Set([...selected,origin,destination])]
  return ids.length<=3 ? ids : null
}

export const sampleRoute = ['gd-sg-xf-yt-dgw','gd-qy-qc-lt-hs']
export const sampleAncestors = ['gd-qy-qc-lt-hs','gd-qy-qc-lt-hjx']
