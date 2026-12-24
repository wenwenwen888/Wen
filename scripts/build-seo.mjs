import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data', 'villages');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const SITE_ORIGIN = 'https://www.wenxing.wiki';

function walkJsonFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkJsonFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.json')) {
      results.push(full);
    }
  }
  return results.sort();
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeDate(raw, fallback) {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.trim())) {
    return raw.trim().slice(0, 10);
  }
  return fallback;
}

const today = new Date().toISOString().slice(0, 10);
const files = walkJsonFiles(DATA_DIR);
const villages = [];
const provinces = new Set();

for (const file of files) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!Array.isArray(parsed)) continue;
  for (const v of parsed) {
    if (!v || !v.id) continue;
    villages.push(v);
    if (Array.isArray(v.regionPath) && v.regionPath[0]) {
      provinces.add(v.regionPath[0]);
    }
  }
}

villages.sort((a, b) => String(a.id).localeCompare(String(b.id)));
const sortedProvinces = [...provinces].sort((a, b) => a.localeCompare(b, 'zh-CN'));

const urls = [
  { loc: `${SITE_ORIGIN}/`, lastmod: today, changefreq: 'weekly', priority: '1.0' },
  { loc: `${SITE_ORIGIN}/origins`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
  { loc: `${SITE_ORIGIN}/villages`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/roots`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/lineage`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/gallery`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/special/wanyilang`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/special/tang-sangong`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/special/hakka-shicheng`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/special/bashu-huguang`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
  { loc: `${SITE_ORIGIN}/special/hmt-overseas`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
];

for (const prov of sortedProvinces) {
  urls.push({
    loc: `${SITE_ORIGIN}/villages?province=${encodeURIComponent(prov)}`,
    lastmod: today,
    changefreq: 'weekly',
    priority: '0.8',
  });
}

for (const v of villages) {
  urls.push({
    loc: `${SITE_ORIGIN}/villages/${encodeURIComponent(v.id)}`,
    lastmod: normalizeDate(v.updatedAt, today),
    changefreq: 'monthly',
    priority: '0.7',
  });
}

const xmlLines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(
    (u) =>
      `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
  ),
  '</urlset>',
  '',
];

const sitemapXml = xmlLines.join('\n');
const robotsTxt = [
  'User-agent: *',
  'Allow: /',
  'Disallow: /editor',
  '',
  `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
  '',
].join('\n');

fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf-8');
fs.writeFileSync(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf-8');

if (fs.existsSync(DIST_DIR)) {
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf-8');
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf-8');
}

console.log(
  `SEO 资产已生成：sitemap.xml（${urls.length} 条 URL，覆盖 ${sortedProvinces.length} 省级行政区 / ${villages.length} 座村落）与 robots.txt`
);
