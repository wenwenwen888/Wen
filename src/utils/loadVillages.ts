import type { LineageDataset, RegionIndex, Village } from '../types/wen';

export interface StaticDataManifest {
  version: string;
  indexUrl: string;
  lineageUrl: string;
  regionsUrl: string;
  shardsBase: string;
  stats: {
    villages: number;
    provinces: number;
    cities: number;
    branches: number;
    graphNodes: number;
    graphEdges: number;
    findings: number;
  };
}

let cachedManifest: StaticDataManifest | null = null;
let manifestPromise: Promise<StaticDataManifest> | null = null;

let cachedIndex: Village[] | null = null;
let indexPromise: Promise<Village[]> | null = null;

let cachedLineage: LineageDataset | null = null;
let lineagePromise: Promise<LineageDataset> | null = null;

let cachedRegions: RegionIndex | null = null;
let regionsPromise: Promise<RegionIndex> | null = null;

const shardCache = new Map<string, Promise<Village[]>>();
const detailByIdCache = new Map<string, Village>();

async function fetchJsonWithRetry<T>(
  url: string,
  options?: RequestInit,
  retries = 3
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const resp = await fetch(url, options);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} (${url})`);
      }
      return (await resp.json()) as T;
    } catch (err) {
      lastErr = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

function hydrateIndexVillage(raw: Partial<Village>): Village {
  const regionPath = Array.isArray(raw.regionPath) ? raw.regionPath : [];
  return {
    id: raw.id || '',
    name: raw.name || '',
    aliases: raw.aliases,
    regionPath,
    city: raw.city || regionPath[1] || '',
    district: raw.district || regionPath[2] || '',
    town: raw.town || regionPath[3] || '',
    coordinates: raw.coordinates || { lng: 0, lat: 0, precision: 'county' },
    clusterGroup: raw.clusterGroup || '',
    dialectGroup: raw.dialectGroup || '待考',
    settlementType: raw.settlementType || '待考',
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    summary: raw.summary || '',
    introduction: raw.introduction || '',
    ancestralHall: {
      hallName: raw.ancestralHall?.hallName || '',
      shrineName: raw.ancestralHall?.shrineName,
      locationNote: raw.ancestralHall?.locationNote,
      description: raw.ancestralHall?.description,
    },
    lineage: {
      founder: raw.lineage?.founder || '',
      branchId: raw.lineage?.branchId || '',
      branchName: raw.lineage?.branchName || '',
      generationNumber: raw.lineage?.generationNumber,
      generationBase: raw.lineage?.generationBase,
      poemStartGeneration: raw.lineage?.poemStartGeneration,
      generationPoem: raw.lineage?.generationPoem,
      generationPoemNote: raw.lineage?.generationPoemNote,
    },
    migrations: {
      from: raw.migrations?.from || [],
      to: raw.migrations?.to || [],
    },
    timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
    images: Array.isArray(raw.images) ? raw.images : [],
    newsAndSources: Array.isArray(raw.newsAndSources) ? raw.newsAndSources : [],
    auditGroup: raw.auditGroup,
    findings: Array.isArray(raw.findings) ? raw.findings : [],
    verificationStatus: raw.verificationStatus || 'clue',
    updatedAt: raw.updatedAt || '',
    _cov: raw._cov,
    _fc: raw._fc,
    _sc: raw._sc,
    _shard: raw._shard,
    _detailLoaded: raw._detailLoaded ?? false,
  };
}

export async function loadDataManifest(): Promise<StaticDataManifest> {
  if (cachedManifest) return cachedManifest;
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetchJsonWithRetry<StaticDataManifest>('/data/manifest.json', {
    cache: 'no-cache',
  })
    .then((m) => {
      cachedManifest = m;
      return m;
    })
    .catch((err) => {
      manifestPromise = null;
      throw err;
    });
  return manifestPromise;
}

export async function loadStaticVillages(): Promise<Village[]> {
  if (cachedIndex) return cachedIndex;
  if (indexPromise) return indexPromise;

  indexPromise = (async () => {
    const manifest = await loadDataManifest();
    const rows = await fetchJsonWithRetry<Partial<Village>[]>(manifest.indexUrl);
    const hydrated = Array.isArray(rows) ? rows.map(hydrateIndexVillage) : [];
    cachedIndex = hydrated;
    return hydrated;
  })().catch((err) => {
    indexPromise = null;
    throw err;
  });

  return indexPromise;
}

export async function loadStaticLineage(): Promise<LineageDataset> {
  if (cachedLineage) return cachedLineage;
  if (lineagePromise) return lineagePromise;
  lineagePromise = (async () => {
    const manifest = await loadDataManifest();
    const data = await fetchJsonWithRetry<LineageDataset>(manifest.lineageUrl);
    cachedLineage = data;
    return data;
  })().catch((err) => {
    lineagePromise = null;
    throw err;
  });
  return lineagePromise;
}

export async function loadStaticRegions(): Promise<RegionIndex> {
  if (cachedRegions) return cachedRegions;
  if (regionsPromise) return regionsPromise;
  regionsPromise = (async () => {
    const manifest = await loadDataManifest();
    const data = await fetchJsonWithRetry<RegionIndex>(manifest.regionsUrl);
    cachedRegions = data;
    return data;
  })().catch((err) => {
    regionsPromise = null;
    throw err;
  });
  return regionsPromise;
}

export function getCachedVillageDetail(id: string): Village | undefined {
  return detailByIdCache.get(id);
}

export async function loadVillageShardDetail(
  id: string,
  shardPath?: string
): Promise<Village | null> {
  const existing = detailByIdCache.get(id);
  if (existing) return existing;

  let shard = shardPath;
  if (!shard) {
    const list = await loadStaticVillages();
    shard = list.find((v) => v.id === id)?._shard;
  }
  if (!shard) return null;

  const manifest = await loadDataManifest();
  const url = `${manifest.shardsBase}/${shard}?v=${manifest.version}`;
  let p = shardCache.get(shard);
  if (!p) {
    p = fetchJsonWithRetry<Partial<Village>[]>(url)
      .then((rows) => {
        const fullList = (Array.isArray(rows) ? rows : []).map((r) => ({
          ...hydrateIndexVillage(r),
          _detailLoaded: true,
        }));
        for (const item of fullList) {
          detailByIdCache.set(item.id, item);
        }
        return fullList;
      })
      .catch((err) => {
        shardCache.delete(shard!);
        throw err;
      });
    shardCache.set(shard, p);
  }

  await p;
  return detailByIdCache.get(id) || null;
}

export function clearStaticDataCaches(): void {
  cachedManifest = null;
  manifestPromise = null;
  cachedIndex = null;
  indexPromise = null;
  cachedLineage = null;
  lineagePromise = null;
  cachedRegions = null;
  regionsPromise = null;
  shardCache.clear();
  detailByIdCache.clear();
}
