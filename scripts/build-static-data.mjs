import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectArchive } from '../src/kinship.js';
import { auditNavigation } from '../src/navigation.js';
import { coverage, topics, evidenceStatus } from '../src/coverage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const VILLAGES_DIR = path.join(DATA_DIR, 'villages');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const SHARDS_DIR = path.join(OUT_DIR, 'shards');

function walkJsonFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsonFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.json')) out.push(full);
  }
  return out.sort();
}

function shortHash(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function encodeCov(cov) {
  if (cov.score === null) return null;
  let cMask = 0;
  let pMask = 0;
  for (let i = 0; i < topics.length; i++) {
    if (cov.complete.includes(topics[i])) cMask |= 1 << i;
    else if (cov.pending.includes(topics[i])) pMask |= 1 << i;
  }
  return [cov.score, cMask, pMask];
}

function buildIndexEntry(v, shardRel) {
  const cov = encodeCov(coverage(v));
  const lightImages = [];
  const seenImg = new Set();
  for (let i = 0; i < (v.images || []).length; i++) {
    const img = v.images[i];
    if (!img || !img.url) continue;
    const isReal =
      ['public_photo', 'historical_doc'].includes(img.kind) &&
      !img.url.startsWith('/images/ai/');
    if (i === 0 || isReal) {
      if (!seenImg.has(img.url)) {
        seenImg.add(img.url);
        if (isReal) {
          lightImages.push({
            url: img.url,
            kind: img.kind,
            caption: img.caption || '',
            source: img.source || '',
            ...(img.sourceUrl ? { sourceUrl: img.sourceUrl } : {}),
          });
        } else {
          lightImages.push({
            url: img.url,
            kind: img.kind,
            caption: '',
            source: '',
            ...(img.regionalFallback ? { regionalFallback: true } : {}),
          });
        }
      }
    }
  }

  const entry = {
    id: v.id,
    name: v.name,
    regionPath: v.regionPath,
    district: v.district,
    town: v.town,
    coordinates: v.coordinates
      ? {
          lng: Number(v.coordinates.lng.toFixed(5)),
          lat: Number(v.coordinates.lat.toFixed(5)),
          precision: v.coordinates.precision,
          navigation: v.coordinates.navigation,
        }
      : undefined,
    settlementType: v.settlementType,
    dialectGroup: v.dialectGroup,
    verificationStatus: v.verificationStatus,
    summary: v.summary,
    ancestralHall: {
      hallName: v.ancestralHall?.hallName || '',
      ...(v.ancestralHall?.shrineName ? { shrineName: v.ancestralHall.shrineName } : {}),
    },
    lineage: {
      poemStartGeneration: v.lineage?.poemStartGeneration,
      generationPoemNote: v.lineage?.generationPoemNote,
      branchId: v.lineage?.branchId || '',
      branchName: v.lineage?.branchName || '',
      founder: v.lineage?.founder || '',
      ...(v.lineage?.generationPoem?.length ? { generationPoem: v.lineage.generationPoem } : {}),
    },
    images: lightImages,
    tags: v.tags || [],
    updatedAt: v.updatedAt,
    _cov: cov,
    _fc: v.findings?.length || 0,
    _sc: v.newsAndSources?.length || 0,
    _shard: shardRel,
  };

  if (v.aliases?.length) entry.aliases = v.aliases;
  if (v.city && v.city !== v.regionPath?.[1]) entry.city = v.city;
  if (v.clusterGroup) entry.clusterGroup = v.clusterGroup;
  if (v.auditGroup) entry.auditGroup = v.auditGroup;
  if (v.migrations?.from?.length || v.migrations?.to?.length) {
    entry.migrations = {
      from: (v.migrations?.from || []).map((m) => ({
        place: m.place,
        ownerPlace: m.ownerPlace,
        ancestor: m.ancestor,
        dynastyOrPeriod: m.dynastyOrPeriod,
        findingItem: m.findingItem,
        derived: m.derived,
        ...(m.villageId ? { villageId: m.villageId } : {}),
        detail: '',
      })),
      to: (v.migrations?.to || []).map((m) => ({
        place: m.place,
        ownerPlace: m.ownerPlace,
        ancestor: m.ancestor,
        dynastyOrPeriod: m.dynastyOrPeriod,
        findingItem: m.findingItem,
        derived: m.derived,
        ...(m.villageId ? { villageId: m.villageId } : {}),
        detail: '',
      })),
    };
  }
  return entry;
}

const files = walkJsonFiles(VILLAGES_DIR);
const rawVillages = [];
const shardById = new Map();

for (const file of files) {
  const rel = path.relative(VILLAGES_DIR, file).split(path.sep).join('/');
  const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!Array.isArray(parsed)) continue;
  for (const v of parsed) {
    if (!v || !v.id) continue;
    rawVillages.push(v);
    shardById.set(v.id, rel);
  }
}

const baseLineage = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'lineages', 'qingyuan-lineages.json'), 'utf-8')
);
const { villages: projectedVillages, graph: projectedLineage } = projectArchive(
  rawVillages,
  baseLineage
);

console.log('导航核查', auditNavigation(projectedVillages));
for (const v of projectedVillages) {
  v.verificationStatus = evidenceStatus(coverage(v));
}

projectedVillages.sort(
  (a, b) =>
    (a.district || '').localeCompare(b.district || '', 'zh-CN') ||
    (a.name || '').localeCompare(b.name || '', 'zh-CN')
);

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(SHARDS_DIR, { recursive: true });

// Write per-county full village shards
const byShard = new Map();
for (const v of projectedVillages) {
  const rel = shardById.get(v.id);
  if (!byShard.has(rel)) byShard.set(rel, []);
  byShard.get(rel).push({
    ...v,
    _cov: encodeCov(coverage(v)),
    _fc: v.findings?.length || 0,
    _sc: v.newsAndSources?.length || 0,
    _shard: rel,
    _detailLoaded: true,
  });
}

let shardTotalBytes = 0;
for (const [rel, list] of byShard.entries()) {
  const outPath = path.join(SHARDS_DIR, rel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const payload = JSON.stringify(list);
  fs.writeFileSync(outPath, payload, 'utf-8');
  shardTotalBytes += Buffer.byteLength(payload, 'utf-8');
}

const indexRows = projectedVillages.map((v) => buildIndexEntry(v, shardById.get(v.id)));
const indexStr = JSON.stringify(indexRows);
const indexHash = shortHash(indexStr);
const indexFile = `villages-index.${indexHash}.json`;
fs.writeFileSync(path.join(OUT_DIR, indexFile), indexStr, 'utf-8');

const lineageStr = JSON.stringify(projectedLineage);
const lineageHash = shortHash(lineageStr);
const lineageFile = `lineage.${lineageHash}.json`;
fs.writeFileSync(path.join(OUT_DIR, lineageFile), lineageStr, 'utf-8');

const regionsRaw = JSON.parse(
  fs.readFileSync(path.join(DATA_DIR, 'regions', 'regions-index.json'), 'utf-8')
);
const regionsStr = JSON.stringify(regionsRaw);
const regionsHash = shortHash(regionsStr);
const regionsFile = `regions.${regionsHash}.json`;
fs.writeFileSync(path.join(OUT_DIR, regionsFile), regionsStr, 'utf-8');

const provinces = new Set(projectedVillages.map((v) => v.regionPath?.[0]).filter(Boolean));
const cities = new Set(
  projectedVillages
    .map((v) => (v.regionPath?.[1] ? `${v.regionPath[0]}/${v.regionPath[1]}` : ''))
    .filter(Boolean)
);
const totalFindings = projectedVillages.reduce((s, v) => s + (v.findings?.length || 0), 0);

const manifest = {
  version: indexHash,
  indexUrl: `/data/${indexFile}`,
  lineageUrl: `/data/${lineageFile}`,
  regionsUrl: `/data/${regionsFile}`,
  shardsBase: '/data/shards',
  stats: {
    villages: projectedVillages.length,
    provinces: provinces.size,
    cities: cities.size,
    branches: projectedLineage.branches.length,
    graphNodes: projectedLineage.graphNodes.length,
    graphEdges: projectedLineage.graphEdges.length,
    findings: totalFindings,
  },
};
fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest), 'utf-8');

const mb = (b) => `${(b / 1024 / 1024).toFixed(2)} MB`;
const kb = (b) => `${(b / 1024).toFixed(1)} KB`;
console.log(
  `静态数据分片已生成：索引 ${indexFile}（${mb(Buffer.byteLength(indexStr))}），迁徙 ${lineageFile}（${kb(Buffer.byteLength(lineageStr))}），区划 ${regionsFile}（${kb(Buffer.byteLength(regionsStr))}），详情分片 ${byShard.size} 份（均 ${kb(shardTotalBytes / byShard.size)}）`
);
