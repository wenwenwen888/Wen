import * as echarts from 'echarts';
import guangdongGeo from '../../data/regions/guangdong.geo.json';
import qingyuanGeo from '../../data/regions/qingyuan.geo.json';

export const PROVINCE_GEO_CODE: Record<string, string> = {
  北京市: '110000',
  天津市: '120000',
  河北省: '130000',
  山西省: '140000',
  内蒙古自治区: '150000',
  辽宁省: '210000',
  吉林省: '220000',
  黑龙江省: '230000',
  上海市: '310000',
  江苏省: '320000',
  浙江省: '330000',
  安徽省: '340000',
  福建省: '350000',
  江西省: '360000',
  山东省: '370000',
  河南省: '410000',
  湖北省: '420000',
  湖南省: '430000',
  广东省: '440000',
  广西壮族自治区: '450000',
  海南省: '460000',
  重庆市: '500000',
  四川省: '510000',
  贵州省: '520000',
  云南省: '530000',
  西藏自治区: '540000',
  陕西省: '610000',
  甘肃省: '620000',
  青海省: '630000',
  宁夏回族自治区: '640000',
  新疆维吾尔自治区: '650000',
  台湾省: '710000',
  香港特别行政区: '810000',
  澳门特别行政区: '820000',
};

/** 省级 GeoJSON 内直接按区/县/堂区划分的省级行政区 */
export const DISTRICT_LEVEL_PROVINCES = new Set<string>([
  '北京市',
  '天津市',
  '上海市',
  '重庆市',
  '香港特别行政区',
  '澳门特别行政区',
  '海南省',
]);

export function shortProvinceName(name: string): string {
  return name
    .replace(/特别行政区$/, '')
    .replace(/维吾尔自治区$/, '')
    .replace(/壮族自治区$/, '')
    .replace(/回族自治区$/, '')
    .replace(/自治区$/, '')
    .replace(/[省市]$/, '');
}

const featureNamesCache = new Map<string, string[]>();
const inflightLoads = new Map<string, Promise<string[]>>();

let prebuiltRegistered = false;

function ensurePrebuiltRegistered() {
  if (prebuiltRegistered) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  echarts.registerMap('guangdong', guangdongGeo as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  echarts.registerMap('qingyuan', qingyuanGeo as any);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const gdNames = ((guangdongGeo as any).features || [])
    .map((f: { properties?: { name?: string } }) => f.properties?.name)
    .filter(Boolean) as string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qyNames = ((qingyuanGeo as any).features || [])
    .map((f: { properties?: { name?: string } }) => f.properties?.name)
    .filter(Boolean) as string[];

  featureNamesCache.set('guangdong', gdNames);
  featureNamesCache.set('prov-440000', gdNames);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  echarts.registerMap('prov-440000', guangdongGeo as any);
  featureNamesCache.set('qingyuan', qyNames);
  prebuiltRegistered = true;
}

export function getMapKeyForScope(
  scope: 'china' | 'province' | 'guangdong' | 'qingyuan',
  provinceName?: string
): { mapKey: string; geoUrl: string | null; code: string | null } {
  if (scope === 'qingyuan') return { mapKey: 'qingyuan', geoUrl: null, code: null };
  if (scope === 'guangdong') return { mapKey: 'guangdong', geoUrl: null, code: '440000' };
  if (scope === 'china') return { mapKey: 'china-national', geoUrl: '/geo/100000.json', code: '100000' };
  const code = provinceName ? PROVINCE_GEO_CODE[provinceName] : undefined;
  if (!code) return { mapKey: 'china-national', geoUrl: '/geo/100000.json', code: '100000' };
  if (code === '440000') return { mapKey: 'guangdong', geoUrl: null, code: '440000' };
  return { mapKey: `prov-${code}`, geoUrl: `/geo/${code}.json`, code };
}

export async function ensureMapLoaded(
  scope: 'china' | 'province' | 'guangdong' | 'qingyuan',
  provinceName?: string
): Promise<{ mapKey: string; featureNames: string[] }> {
  ensurePrebuiltRegistered();
  const { mapKey, geoUrl, code } = getMapKeyForScope(scope, provinceName);

  const cached = featureNamesCache.get(mapKey);
  if (cached && echarts.getMap(mapKey)) {
    return { mapKey, featureNames: cached };
  }

  if (!geoUrl) {
    return { mapKey, featureNames: featureNamesCache.get(mapKey) || [] };
  }

  let promise = inflightLoads.get(mapKey);
  if (!promise) {
    promise = fetch(geoUrl)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading ${geoUrl}`);
        return res.json();
      })
      .then((rawGeo) => {
        let geoToRegister = rawGeo;
        // 海南省本岛视图过滤南海远海三沙礁盘，避免本岛被压缩成极小一角（全国图保留完整南海）
        if (code === '460000' && Array.isArray(rawGeo?.features)) {
          geoToRegister = {
            ...rawGeo,
            features: rawGeo.features.filter(
              (f: { properties?: { name?: string } }) => f.properties?.name !== '三沙市'
            ),
          };
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        echarts.registerMap(mapKey, geoToRegister as any);
        const names = (geoToRegister.features || [])
          .map((f: { properties?: { name?: string } }) => f.properties?.name)
          .filter(Boolean) as string[];
        featureNamesCache.set(mapKey, names);
        return names;
      })
      .finally(() => {
        inflightLoads.delete(mapKey);
      });
    inflightLoads.set(mapKey, promise);
  }

  const featureNames = await promise;
  return { mapKey, featureNames };
}
