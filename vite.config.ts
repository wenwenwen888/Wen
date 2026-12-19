import { validateFamily, projectArchive } from './src/kinship.js';
import { storePhoto } from './scripts/photo.js';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DATA_ROOT = path.resolve(__dirname, 'data');
const VILLAGES_ROOT = path.join(DATA_ROOT, 'villages');

const QINGYUAN_DISTRICT_FILE_MAP: Record<string, string> = {
  清城区: 'guangdong/qingyuan/qingcheng.json',
  清新区: 'guangdong/qingyuan/qingxin.json',
  英德市: 'guangdong/qingyuan/yingde.json',
  佛冈县: 'guangdong/qingyuan/fogang.json',
  阳山县: 'guangdong/qingyuan/yangshan.json',
  连州市: 'guangdong/qingyuan/lianzhou.json',
  连山壮族瑶族自治县: 'guangdong/qingyuan/lianshan.json',
  连南瑶族自治县: 'guangdong/qingyuan/liannan.json',
};

const GUANGDONG_CITY_SLUG_MAP: Record<string, string> = {
  清远市: 'qingyuan',
  韶关市: 'shaoguan',
  梅州市: 'meizhou',
  揭阳市: 'jieyang',
  汕尾市: 'shanwei',
  河源市: 'heyuan',
  惠州市: 'huizhou',
  东莞市: 'dongguan',
  广州市: 'guangzhou',
  深圳市: 'shenzhen',
  佛山市: 'foshan',
  云浮市: 'yunfu',
  湛江市: 'zhanjiang',
  肇庆市: 'zhaoqing',
  江门市: 'jiangmen',
  珠海市: 'zhuhai',
  中山市: 'zhongshan',
  茂名市: 'maoming',
  阳江市: 'yangjiang',
  汕头市: 'shantou',
  潮州市: 'chaozhou',
};

function walkJsonFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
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

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf-8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function resolveTargetVillageFile(regionPath: string[]): string {
  const city = regionPath[1] || '';
  const district = regionPath[2] || '';
  if (city === '清远市' && QINGYUAN_DISTRICT_FILE_MAP[district]) {
    return path.join(VILLAGES_ROOT, QINGYUAN_DISTRICT_FILE_MAP[district]);
  }
  const citySlug = GUANGDONG_CITY_SLUG_MAP[city];
  if (regionPath[0] === '广东省' && citySlug) {
    return path.join(VILLAGES_ROOT, 'guangdong', citySlug, `${citySlug}.json`);
  }
  const safeSlug = (s: string, fallback: string) =>
    (s || fallback).replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_') || fallback;
  const prov = safeSlug(regionPath[0], 'custom');
  const safeCity = safeSlug(city, 'city');
  const dist = safeSlug(district, 'district');
  return path.join(VILLAGES_ROOT, prov, safeCity, `${dist}.json`);
}

function saveList(file: string, rows: unknown) {
  const temp = file + '.tmp';
  fs.writeFileSync(temp, JSON.stringify(rows, null, 2) + '\n', 'utf-8');
  fs.renameSync(temp, file);
}

function localDataApiPlugin(): Plugin {
  return {
    name: 'wen-local-data-api',
    apply: 'serve', // 仅在本地开发环境启用，生产构建自动剥离
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        if (!url.startsWith('/api/local-data')) {
          return next();
        }

        const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress || '')
          && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host || '');
        if (!local || (req.method !== 'GET' && req.headers.origin !== 'http://' + req.headers.host)) {
          return sendJson(res, 403, { ok: false, error: '仅允许本机同源编辑' });
        }
        try {
          if (req.method === 'POST' && url === '/api/local-data/photo') {
            const parts: Buffer[] = [];
            let size = 0;
            for await (const chunk of req) {
              size += chunk.length;
              if (size > 8*1024*1024) return sendJson(res,413,{ok:false,error:'单图超过 8 MB'});
              parts.push(chunk);
            }
            const photo = storePhoto(path.join(__dirname,'public'),Buffer.concat(parts));
            return sendJson(res,200,{ok:true,url:photo});
          }
          if (req.method === 'POST' && url === '/api/local-data/family') {
            const file = path.join(DATA_ROOT,'people','people.json');
            const { previous, family } = (await readJsonBody(req)) as {
              previous: unknown; family: Parameters<typeof validateFamily>[0]
            };
            const rows = walkJsonFiles(VILLAGES_ROOT).flatMap(f => JSON.parse(fs.readFileSync(f,'utf8')));
            validateFamily(family, new Set(rows.map(v=>v.id)));
            if (JSON.stringify(previous) !== JSON.stringify(JSON.parse(fs.readFileSync(file,'utf8')))) {
              return sendJson(res,409,{ok:false,error:'档案已更新，请刷新后重试'});
            }
            saveList(file,family);
            return sendJson(res,200,{ok:true});
          }
          // 1. 获取本地所有村落 JSON 聚合
          if (req.method === 'GET' && url === '/api/local-data/villages') {
            const files = walkJsonFiles(VILLAGES_ROOT);
            const villages: Record<string, unknown>[] = [];
            for (const file of files) {
              const raw = fs.readFileSync(file, 'utf-8');
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                villages.push(...parsed);
              }
            }
            return sendJson(res, 200, {
              ok: true,
              editable: true,
              count: villages.length,
              files: files.map((f) => path.relative(DATA_ROOT, f)),
              villages,
            });
          }

          // 2. 新增或更新单条村落并回写对应区县 JSON
          if (req.method === 'POST' && url === '/api/local-data/village') {
            const body = (await readJsonBody(req)) as Record<string, unknown>;
            const id = String(body.id || '').trim();
            const name = String(body.name || '').trim();
            const regionPath = Array.isArray(body.regionPath)
              ? body.regionPath.map((s) => String(s).trim()).filter(Boolean)
              : [];

            if (!id || !name || regionPath.length < 3) {
              return sendJson(res, 400, {
                ok: false,
                error: '缺少必填字段：id、村落名称或完整行政区划路径（至少包含省/市/区县）',
              });
            }

            const coords = body.coordinates as {lng?:number;lat?:number};
            const validCity = Object.prototype.hasOwnProperty.call(GUANGDONG_CITY_SLUG_MAP, regionPath[1]);
            const validDistrict =
              regionPath[1] === '清远市'
                ? Object.prototype.hasOwnProperty.call(QINGYUAN_DISTRICT_FILE_MAP, regionPath[2])
                : Boolean(regionPath[2]);
            if (!/^[a-z0-9_-]+$/i.test(id) || id !== body.id ||
                regionPath[0] !== '广东省' || !validCity || !validDistrict ||
                regionPath[2] !== body.district || !regionPath[3] || !body.town ||
                !coords || !Number.isFinite(coords.lng) || !Number.isFinite(coords.lat) ||
                !(Number(coords.lng)>109 && Number(coords.lng)<118 && Number(coords.lat)>20 && Number(coords.lat)<26)) {
              return sendJson(res, 400, {ok:false, error:'请检查村落 ID、广东省地市区划与有效广东坐标'});
            }
            const targetFile = resolveTargetVillageFile(regionPath);
            if (!targetFile.startsWith(VILLAGES_ROOT)) {
              return sendJson(res, 403, { ok: false, error: '非法文件路径' });
            }

            const oldFiles: [string, unknown[]][] = [];
            for (const file of walkJsonFiles(VILLAGES_ROOT)) {
              if (file === targetFile) continue;
              const arr = JSON.parse(fs.readFileSync(file, 'utf-8'));
              if (Array.isArray(arr)) {
                const filtered = arr.filter((item: Record<string, unknown>) => item.id !== id);
                if (filtered.length !== arr.length) {
                  oldFiles.push([file, filtered]);
                }
              }
            }

            fs.mkdirSync(path.dirname(targetFile), { recursive: true });
            let list: Record<string, unknown>[] = [];
            if (fs.existsSync(targetFile)) {
              const existing = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
              if (Array.isArray(existing)) list = existing;
            }

            const updatedItem = {
              ...body,
              updatedAt: new Date().toISOString().slice(0, 10),
            };
            const idx = list.findIndex((item) => item.id === id);
            if (idx >= 0) {
              list[idx] = updatedItem;
            } else {
              list.push(updatedItem);
            }

            const current = walkJsonFiles(VILLAGES_ROOT).flatMap(f => JSON.parse(fs.readFileSync(f,'utf8')));
            const base = JSON.parse(fs.readFileSync(path.join(DATA_ROOT,'lineages','qingyuan-lineages.json'),'utf8'));
            projectArchive([...current.filter(v=>v.id!==id),updatedItem],base);
            saveList(targetFile, list);
            for (const [file, rows] of oldFiles) saveList(file, rows);
            return sendJson(res, 200, {
              ok: true,
              file: path.relative(DATA_ROOT, targetFile),
              village: updatedItem,
            });
          }

          // 3. 删除村落
          if (req.method === 'DELETE' && url.startsWith('/api/local-data/village/')) {
            const id = decodeURIComponent(url.replace('/api/local-data/village/', '').split('?')[0]);
            const linked = walkJsonFiles(DATA_ROOT).some(file =>
              file.includes('regions' + path.sep) ? false :
              fs.readFileSync(file, 'utf8').match(/"villageId"\s*:\s*"[^"]+"/g)?.some(ref => ref.split('"')[3] === id)
            );
            if (linked) return sendJson(res, 409, {ok:false,error:'此村仍有关联图谱或迁徙记录，请先核对并解除引用'});
            let deletedFrom: string | null = null;
            for (const file of walkJsonFiles(VILLAGES_ROOT)) {
              const arr = JSON.parse(fs.readFileSync(file, 'utf-8'));
              if (Array.isArray(arr)) {
                const filtered = arr.filter((item: Record<string, unknown>) => item.id !== id);
                if (filtered.length !== arr.length) {
                  saveList(file, filtered);
                  deletedFrom = path.relative(DATA_ROOT, file);
                }
              }
            }
            if (!deletedFrom) {
              return sendJson(res, 404, { ok: false, error: '未找到指定村落 ID' });
            }
            return sendJson(res, 200, { ok: true, deletedId: id, file: deletedFrom });
          }

          return sendJson(res, 404, { ok: false, error: '未知本地数据接口' });
        } catch (err) {
          return sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : '本地数据读写失败',
          });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localDataApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@data': path.resolve(__dirname, 'data'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    open: false,
  },
  build: {
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('echarts') || id.includes('zrender')) return 'echarts';
            if (id.includes('react-dom') || id.includes('react-router') || id.includes('/react/')) {
              return 'react-vendor';
            }
            if (id.includes('lucide-react') || id.includes('fuse.js')) return 'ui-vendor';
          }
          if (id.includes('/data/villages/guangdong/')) return 'villages-guangdong';
          if (
            id.includes('/data/villages/jiangxi/') ||
            id.includes('/data/villages/fujian/') ||
            id.includes('/data/villages/guangxi/')
          ) {
            return 'villages-hakka-core';
          }
          if (
            id.includes('/data/villages/shandong/') ||
            id.includes('/data/villages/henan/') ||
            id.includes('/data/villages/shanxi/') ||
            id.includes('/data/villages/hebei/')
          ) {
            return 'villages-north-plains';
          }
          if (
            id.includes('/data/villages/beijing/') ||
            id.includes('/data/villages/tianjin/') ||
            id.includes('/data/villages/liaoning/') ||
            id.includes('/data/villages/jilin/') ||
            id.includes('/data/villages/heilongjiang/') ||
            id.includes('/data/villages/neimenggu/')
          ) {
            return 'villages-northeast';
          }
          if (
            id.includes('/data/villages/zhejiang/') ||
            id.includes('/data/villages/jiangsu/') ||
            id.includes('/data/villages/anhui/') ||
            id.includes('/data/villages/shanghai/')
          ) {
            return 'villages-east';
          }
          if (
            id.includes('/data/villages/taiwan/') ||
            id.includes('/data/villages/hongkong/') ||
            id.includes('/data/villages/macau/') ||
            id.includes('/data/villages/hainan/')
          ) {
            return 'villages-hmt';
          }
          if (id.includes('/data/villages/')) return 'villages-central-west';
          if (id.includes('/data/lineages/') || id.includes('/data/regions/')) return 'lineage-regions';
          return undefined;
        },
      },
    },
  },
});
