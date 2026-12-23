/** @param {string[] | null} [poem] */
export function flattenPoemChars(poem) {
  if (!Array.isArray(poem)) return [];
  // 保留缺字占位符 □，避免其后的世次整体前移。
  return Array.from(poem.join('').replace(/[\s，。、,.;；·\-—/]/gu, ''));
}

/** @param {number | null} [start] @param {number} [index] */
export function generationAt(start, index = 0) {
  return typeof start === 'number' && Number.isSafeInteger(start) && start > 0 &&
    Number.isSafeInteger(index) && index >= 0 && Number.isSafeInteger(start + index)
    ? start + index : null;
}

/** 海报只容纳一行，先标出原注中可能被截断的限定语。 @param {string} [note] */
export function posterNote(note) {
  const text = note?.trim().replace(/\s+/gu, ' ');
  if (!text) return '字辈出处待补，派行字序仅作参考，请以本支谱牒为准。';
  const caution = poemCautions(text);
  return (caution ? '【' + caution + '】' : '资料说明：') + text;
}

/** @param {string} [note] */
export function poemCautions(note) {
  const tags = [...new Set(note?.match(/试拟|拟定|待核|待考|待查|转录|口述|示例|推测|暂拟|参考|摘录|存疑|未核|待补|未证实/gu))];
  return tags.join('、');
}
