// Coordinates are rounded to five decimals in the public index. Compare at the
// same precision before splitting the archive so filtered views see all conflicts.
export function auditNavigation(villages) {
  const groups = new Map();
  for (const { coordinates: c } of villages) {
    if (!c) continue;
    delete c.navigation; // Never trust a previous build's computed eligibility.
    if (c.precision !== 'exact') continue;
    if (!Number.isFinite(c.lng) || !Number.isFinite(c.lat) || !(c.lng > 73 && c.lng < 136 && c.lat > 3 && c.lat < 54)) {
      c.navigation = 'invalid';
      continue;
    }
    const key = [c.lng.toFixed(5), c.lat.toFixed(5)].join(',');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  let shared = 0;
  let conflicts = 0;
  let entrances = 0;
  for (const points of groups.values()) {
    if (points.length > 1) {
      shared += points.length;
      conflicts++;
    }
    for (const c of points) {
      if (points.length > 1) c.navigation = 'shared';
      else if (/示意|参考|非村口|请勿|禁止|不可|不宜|勿用|不建议|不适合|不能|待核|待考|近似|估算|非精确/.test(c.note)) {
        c.navigation = 'restricted';
      } else if (c.target === 'entrance' && c.entranceVerified === true &&
          c.crs === 'GCJ-02' && typeof c.source === 'string' && c.source.trim()) {
        c.navigation = 'entrance';
        entrances++;
      } else if (c.target === 'shrine' || c.target === 'center') {
        c.navigation = c.target;
      }
    }
  }
  return { shared, conflicts, entrances };
}

/** @param {import('./types/wen').Coordinates} c */
export function navigationLabel(c) {
  if (c.precision === 'town') return '镇街参考点，非村口';
  if (c.precision !== 'exact') return '区县参考点，非村口';
  switch (c.navigation) {
    case 'shared': return '多档共用坐标，位置待核';
    case 'invalid': return '坐标异常，位置待核';
    case 'restricted': return '仅供参考，请勿用于导航';
    case 'entrance': return '已核实村口';
    case 'shrine': return '宗祠位置，非村口';
    case 'center': return '村中心，非村口';
    default: return '村级参考点，村口未核实';
  }
}
