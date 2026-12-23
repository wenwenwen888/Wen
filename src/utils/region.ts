import { navigationLabel } from '../navigation.js';
import type { Village } from '../types/wen';

export const GUANGDONG_21_CITIES = [
  '清远市',
  '韶关市',
  '梅州市',
  '揭阳市',
  '汕尾市',
  '河源市',
  '惠州市',
  '东莞市',
  '广州市',
  '深圳市',
  '佛山市',
  '云浮市',
  '湛江市',
  '肇庆市',
  '江门市',
  '珠海市',
  '中山市',
  '茂名市',
  '阳江市',
  '汕头市',
  '潮州市',
] as const;

export const GUANGDONG_CITY_SLUG_MAP: Record<string, string> = {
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

export function getVillageCity(v: Pick<Village, 'city' | 'regionPath'>): string {
  return v.city || v.regionPath?.[1] || '清远市';
}

export function shortCityName(city: string): string {
  return city.replace(/市$/, '');
}

export function buildAmapMarkerUrl({ coordinates, name }: Village): string {
  const { lng, lat } = coordinates;
  name = navigationLabel(coordinates) + ' · ' + name;
  return `https://uri.amap.com/marker?position=${lng.toFixed(6)},${lat.toFixed(6)}&name=${encodeURIComponent(
    name
  )}&src=wen-village-chronicle&coordinate=gaode&callnative=1`;
}

export function buildAmapNavigationUrl(village?: Village | null): string | undefined {
  if (village?.coordinates.precision !== 'exact' || village.coordinates.navigation !== 'entrance') return;
  const { coordinates: { lng, lat }, name } = village;
  return `https://uri.amap.com/navigation?to=${lng.toFixed(6)},${lat.toFixed(6)},${encodeURIComponent(
    name
  )}&mode=car&policy=1&src=wen-village-chronicle&coordinate=gaode&callnative=1`;
}
