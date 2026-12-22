import type { Village } from '../types/wen';
import type { Family, Person } from '../kinship.js';
import { findSharedPoemRuns, matchesPerson, normalizeText, poemIndex } from '../search.js';

export interface RootQuery {
  region?: string;
  poem?: string;
  keyword?: string;
}

export interface RootVillageMatch {
  village: Village;
  score: number;
  reasons: string[];
  matchedPoemText?: string;
  matchedPoemIndex?: number;
}

export interface RootPersonMatch {
  person: Person;
  villageName?: string;
  reason: string;
}

export interface RootMatchResult {
  totalMatches: number;
  villages: RootVillageMatch[];
  people: RootPersonMatch[];
  topOrigins: Array<{ place: string; count: number }>;
  matchedProvinces: string[];
}

function splitTerms(raw: string): string[] {
  return raw
    .trim()
    .split(/[\s,，、/·\-—]+/u)
    .map((s) => normalizeText(s))
    .filter((s) => s.length > 0);
}

export function matchRoots(
  villages: Village[],
  family: Family,
  query: RootQuery,
  limit = 12
): RootMatchResult {
  const regionTerms = splitTerms(query.region || '');
  const poemNorm = normalizeText(query.poem || '');
  const keywordTerms = splitTerms(query.keyword || '');

  const hasRegion = regionTerms.length > 0;
  const hasPoem = poemNorm.length > 0;
  const hasKeyword = keywordTerms.length > 0;

  if (!hasRegion && !hasPoem && !hasKeyword) {
    return { totalMatches: 0, villages: [], people: [], topOrigins: [], matchedProvinces: [] };
  }

  const villageById = new Map(villages.map((v) => [v.id, v]));
  const scored: RootVillageMatch[] = [];

  for (const v of villages) {
    let score = 0;
    const reasons: string[] = [];
    let matchedPoemText: string | undefined;
    let matchedPoemIndex: number | undefined;

    // 1. 字辈派行比对（最高权重：连续多字重合 > 单字精确命中）
    const poemArr = Array.isArray(v.lineage?.generationPoem) ? v.lineage.generationPoem : [];
    if (hasPoem && poemArr.length > 0) {
      if (poemNorm.length >= 2) {
        const runs = findSharedPoemRuns(Array.from(poemNorm), poemArr, 2);
        if (runs.length > 0) {
          const best = runs[0];
          score += 55 + best.length * 18;
          matchedPoemText = best.text;
          matchedPoemIndex = best.indexInB;
          reasons.push(`字辈连续重合「${best.text}」（${best.length}字）`);
        } else {
          const poemJoined = normalizeText(poemArr.join(''));
          const charHits = Array.from(new Set(Array.from(poemNorm))).filter((ch) =>
            poemJoined.includes(ch)
          );
          if (charHits.length >= 2) {
            score += Math.min(34, charHits.length * 11);
            matchedPoemText = charHits[0];
            matchedPoemIndex = poemJoined.indexOf(charHits[0]);
            reasons.push(`字辈含同字「${charHits.slice(0, 4).join('·')}」`);
          }
        }
      } else {
        const idx = poemIndex(poemArr, poemNorm);
        if (idx >= 0) {
          score += 34;
          matchedPoemText = poemNorm;
          matchedPoemIndex = idx;
          reasons.push(`字辈含「${poemArr[idx] || poemNorm}」字（第${idx + 1}辈）`);
        }
      }
    }

    // 2. 地望匹配（省 / 市 / 县 / 镇 / 村名）
    if (hasRegion) {
      const provNorm = normalizeText(v.regionPath?.[0] || '');
      const cityNorm = normalizeText(v.regionPath?.[1] || '');
      const distNorm = normalizeText(v.district || v.regionPath?.[2] || '');
      const townNorm = normalizeText(v.town || '');
      const nameNorm = normalizeText(v.name || '');

      let regionHitScore = 0;
      const hitLabels: string[] = [];
      for (const term of regionTerms) {
        if (nameNorm.includes(term) || townNorm.includes(term)) {
          regionHitScore += 38;
          hitLabels.push(v.town || v.name);
        } else if (distNorm.includes(term) || cityNorm.includes(term)) {
          regionHitScore += 28;
          hitLabels.push(v.district || v.regionPath?.[1] || '');
        } else if (provNorm.includes(term)) {
          regionHitScore += 14;
          hitLabels.push(v.regionPath?.[0] || '');
        }
      }
      if (regionHitScore > 0) {
        score += regionHitScore;
        const uniq = Array.from(new Set(hitLabels.filter(Boolean))).slice(0, 2);
        reasons.push(`地望命中：${uniq.join(' · ')}`);
      }
    }

    // 3. 堂号 / 祠堂 / 开基始祖 / 迁徙源流关键词匹配
    if (hasKeyword) {
      const founderNorm = normalizeText(v.lineage?.founder || '');
      const shrineNorm = normalizeText(v.ancestralHall?.shrineName || '');
      const hallNorm = normalizeText(v.ancestralHall?.hallName || '');
      const summaryNorm = normalizeText(v.summary || '');
      const migNorm = normalizeText(
        [
          ...(v.migrations?.from || []).map((m) => `${m.place} ${m.detail || ''}`),
          ...(v.migrations?.to || []).map((m) => `${m.place} ${m.detail || ''}`),
        ].join(' ')
      );
      const nameNorm = normalizeText(v.name || '');

      let kwScore = 0;
      const kwReasons: string[] = [];
      for (const kw of keywordTerms) {
        if (founderNorm.includes(kw) || shrineNorm.includes(kw)) {
          kwScore += 44;
          kwReasons.push(`先祖/祠堂含「${kw}」`);
        } else if (hallNorm.includes(kw) || nameNorm.includes(kw)) {
          kwScore += 30;
          kwReasons.push(`堂号/村名含「${kw}」`);
        } else if (migNorm.includes(kw) || summaryNorm.includes(kw)) {
          kwScore += 20;
          kwReasons.push(`史料源流提及「${kw}」`);
        }
      }
      if (kwScore > 0) {
        score += kwScore;
        reasons.push(...Array.from(new Set(kwReasons)).slice(0, 2));
      }
    }

    // 若用户输入了多个维度，且有维度命中，给予多维共振加权
    const dimensionsHit =
      (hasPoem && matchedPoemText ? 1 : 0) +
      (hasRegion && reasons.some((r) => r.startsWith('地望命中')) ? 1 : 0) +
      (hasKeyword && reasons.some((r) => !r.startsWith('地望命中') && !r.startsWith('字辈')) ? 1 : 0);

    if (score > 0) {
      if (dimensionsHit >= 2) score += dimensionsHit * 18;

      // 轻微档案质量排序加权（同分时优先展示已核实、有字辈、有实拍的标杆档案）
      if (v.verificationStatus === 'verified') score += 4;
      if (poemArr.length > 0) score += 2;
      if (v.images?.some((img) => ['public_photo', 'historical_doc'].includes(img.kind) && !img.url.startsWith('/images/ai/'))) {
        score += 2;
      }

      scored.push({
        village: v,
        score,
        reasons: reasons.slice(0, 3),
        matchedPoemText,
        matchedPoemIndex,
      });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (b.village._fc ?? b.village.findings?.length ?? 0) -
        (a.village._fc ?? a.village.findings?.length ?? 0)
  );

  // 4. 同步检索实证人物库（便于一键跳转交互世系树）
  const matchedPeople: RootPersonMatch[] = [];
  const allSearchTerms = Array.from(new Set([...keywordTerms, ...regionTerms]));
  if (allSearchTerms.length > 0) {
    for (const p of family.people) {
      const pVillage = villageById.get(p.villageId);
      const roleNote = normalizeText(`${p.role || ''} ${p.note || ''}`);
      const pRegion = normalizeText(
        `${pVillage?.regionPath?.join('') || ''} ${pVillage?.district || ''} ${pVillage?.town || ''} ${pVillage?.name || ''}`
      );

      let reason = '';
      for (const kw of keywordTerms) {
        if (matchesPerson(p, kw)) {
          reason = `直系先祖名讳命中「${kw}」`;
          break;
        }
        if (roleNote.includes(kw)) {
          reason = `先祖生平提及「${kw}」`;
          break;
        }
      }
      if (!reason && regionTerms.length > 0 && keywordTerms.length === 0) {
        for (const rt of regionTerms) {
          if (pRegion.includes(rt) || roleNote.includes(rt)) {
            reason = `关联地望「${rt}」`;
            break;
          }
        }
      }
      if (reason) {
        matchedPeople.push({
          person: p,
          villageName: pVillage?.name,
          reason,
        });
      }
    }
  }

  // 5. 汇总高频上游祖源地与涉及省份（仅统计前 30 条高相关村落的明载迁出地）
  const originCounter = new Map<string, number>();
  const provSet = new Set<string>();
  for (const item of scored.slice(0, 30)) {
    if (item.village.regionPath?.[0]) provSet.add(item.village.regionPath[0]);
    for (const m of item.village.migrations?.from || []) {
      const place = (m.place || '').trim();
      if (place && !/待核|不详|未知/.test(place)) {
        originCounter.set(place, (originCounter.get(place) || 0) + 1);
      }
    }
  }

  const topOrigins = [...originCounter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([place, count]) => ({ place, count }));

  return {
    totalMatches: scored.length,
    villages: scored.slice(0, limit),
    people: matchedPeople.slice(0, 6),
    topOrigins,
    matchedProvinces: [...provSet].slice(0, 8),
  };
}
