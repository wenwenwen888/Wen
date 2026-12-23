import { normalizeText } from '../search.js';
import { flattenPoemChars } from './poemEvidence.js';

export const MAX_POEM_QUERY = 100;

/** @param {string} query */
export function validatePoemQuery(query) {
  const normalized = normalizeText(query);
  if (!normalized) return '';
  if (Array.from(normalized).length > MAX_POEM_QUERY) return '一次最多查 100 个字，请分段核对。';
  if (/[^\p{Script=Han}]/u.test(normalized)) return '请只输入连续的辈分字。遇到缺字，请分开查询前后两段。';
  return '';
}

// One row of the longest common substring table. Columns run backwards to keep
// the previous row's diagonal. All indices count Unicode characters, not bytes.
/** @param {string[]} chars @param {string[]} needle */
function longestRuns(chars, needle) {
  const row = new Uint16Array(needle.length + 1);
  const starts = new Set();
  let length = 0;
  for (let i = 0; i < chars.length; i++) {
    for (let j = needle.length; j > 0; j--) {
      row[j] = chars[i] === needle[j - 1] ? row[j - 1] + 1 : 0;
      if (!row[j] || row[j] < length) continue;
      if (row[j] > length) {
        length = row[j];
        starts.clear();
      }
      starts.add(i + 1 - length);
    }
  }
  return { length, positions: [...starts] };
}

/**
 * Compare only consecutive characters. A single-character hit is allowed only
 * for single-character queries. Preserve the original verse for display.
 * @param {import('../types/wen').Village[]} villages
 * @param {string} query
 */
export function lookupPoems(villages, query) {
  const needle = Array.from(normalizeText(query));
  if (!needle.length || validatePoemQuery(query)) return [];
  const hits = [];
  for (const village of villages) {
    const chars = flattenPoemChars(village.lineage.generationPoem);
    if (!chars.length) continue;
    const { length, positions } = longestRuns(Array.from(normalizeText(chars.join(''))), needle);
    const exact = length === needle.length;
    if (exact || length >= 2) hits.push({ village, chars, length, positions, exact });
  }
  return hits.sort((a,b) => b.length - a.length);
}
