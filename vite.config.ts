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
  const district = regionPath[2] || '';
  if (QINGYUAN_DISTRICT_FILE_MAP[district]) {
    return path.join(VILLAGES_ROOT, QINGYUAN_DISTRICT_FILE_MAP[district]);
  }
  const safeSlug = (s: string, fallback: string) =>
    (s || fallback).replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_') || fallback;
  const prov = safeSlug(regionPath[0], 'custom');
  const city = safeSlug(regionPath[1], 'city');
  const dist = safeSlug(regionPath[2], 'district');
  return path.join(VILLAGES_ROOT, prov, city, `${dist}.json`);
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

        try {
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

            const targetFile = resolveTargetVillageFile(regionPath);
            if (!targetFile.startsWith(VILLAGES_ROOT)) {
              return sendJson(res, 403, { ok: false, error: '非法文件路径' });
            }

            // 如果旧数据存在于其它区县文件，先清理避免重复 ID
            for (const file of walkJsonFiles(VILLAGES_ROOT)) {
              if (file === targetFile) continue;
              const arr = JSON.parse(fs.readFileSync(file, 'utf-8'));
              if (Array.isArray(arr)) {
                const filtered = arr.filter((item: Record<string, unknown>) => item.id !== id);
                if (filtered.length !== arr.length) {
                  fs.writeFileSync(file, JSON.stringify(filtered, null, 2) + '\n', 'utf-8');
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

            fs.writeFileSync(targetFile, JSON.stringify(list, null, 2) + '\n', 'utf-8');
            return sendJson(res, 200, {
              ok: true,
              file: path.relative(DATA_ROOT, targetFile),
              village: updatedItem,
            });
          }

          // 3. 删除村落
          if (req.method === 'DELETE' && url.startsWith('/api/local-data/village/')) {
            const id = decodeURIComponent(url.replace('/api/local-data/village/', '').split('?')[0]);
            let deletedFrom: string | null = null;
            for (const file of walkJsonFiles(VILLAGES_ROOT)) {
              const arr = JSON.parse(fs.readFileSync(file, 'utf-8'));
              if (Array.isArray(arr)) {
                const filtered = arr.filter((item: Record<string, unknown>) => item.id !== id);
                if (filtered.length !== arr.length) {
                  fs.writeFileSync(file, JSON.stringify(filtered, null, 2) + '\n', 'utf-8');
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
    host: true,
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ['echarts'],
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
});
