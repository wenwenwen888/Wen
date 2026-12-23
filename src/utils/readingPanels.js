// Keep share links, saved progress and backup validation on the same set of views.
export const readingPanels = /** @type {const} */ ([
  ['records','村档对读','村档'],
  ['routes','跨村迁徙','迁徙'],
  ['story','迁徙故事','故事'],
  ['timeline','迁徙时间轴','时间轴'],
  ['origins','共同祖源地图','祖源图'],
  ['ancestors','共同祖先线索','世系树'],
])

/** @param {unknown} key */
export function readingPanel(key) {
  return readingPanels.find(([id])=>id===key)
}
