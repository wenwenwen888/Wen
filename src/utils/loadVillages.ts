import type { Village } from '../types/wen';

// 按需异步加载村落数据分片（与 vite.config.ts 的 7 个大区 manualChunks 对应），避免首屏阻塞 8MB JS
const villageLoaders = import.meta.glob('../../data/villages/**/*.json', {
  import: 'default',
}) as Record<string, () => Promise<Village[]>>;

let cachedVillages: Village[] | null = null;
let inflightPromise: Promise<Village[]> | null = null;

async function loadChunkWithRetry(
  loader: () => Promise<Village[]>,
  retries = 3
): Promise<Village[]> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const mod = await loader();
      return Array.isArray(mod) ? mod : [];
    } catch (err) {
      lastErr = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function loadStaticVillages(): Promise<Village[]> {
  if (cachedVillages) return cachedVillages;
  if (inflightPromise) return inflightPromise;

  inflightPromise = (async () => {
    const loaders = Object.values(villageLoaders);
    const results = await Promise.all(loaders.map((fn) => loadChunkWithRetry(fn, 3)));
    const merged = results
      .flat()
      .sort(
        (a, b) =>
          (a.district || '').localeCompare(b.district || '', 'zh-CN') ||
          (a.name || '').localeCompare(b.name || '', 'zh-CN')
      );
    cachedVillages = merged;
    return merged;
  })().catch((err) => {
    inflightPromise = null;
    throw err;
  });

  return inflightPromise;
}
