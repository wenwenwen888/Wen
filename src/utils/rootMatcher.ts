import type { Village } from '../types/wen';
import type { Family, Person } from '../kinship.js';
import { rankRoots } from './smartRoots.js';
import { matchesPerson, normalizeText } from '../search.js';

export interface RootQuery {
  region?: string;
  poem?: string;
  keyword?: string;
}

export interface RootVillageMatch {
  village: Village;
  score: number;
  derived: boolean;
  summaryHit: boolean;
  count: number;
  topics: string[];
  missing: string[];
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
  const scored = rankRoots(villages, family.people, query);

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
          reason = `人物姓名或别名匹配「${kw}」`;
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
