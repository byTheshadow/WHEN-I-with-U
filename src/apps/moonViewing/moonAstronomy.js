import { Body, MoonPhase, Illumination, SearchMoonPhase, SearchMoonQuarter } from 'astronomy-engine';

export const PHASES = [
  { name: '新月', description: '月亮接近太阳方向，朝向地球的一面几乎不被照亮。' },
  { name: '娥眉月', description: '亮面逐渐增多，月面呈细弯形。' },
  { name: '上弦月', description: '月相角约为九十度，明暗分界接近直线。' },
  { name: '盈凸月', description: '月面超过一半被照亮，亮面继续增加。' },
  { name: '满月', description: '朝向地球的月面几乎全部被照亮。' },
  { name: '亏凸月', description: '满月之后，亮面逐渐缩小。' },
  { name: '下弦月', description: '月相角约为二百七十度，亮面约占一半。' },
  { name: '残月', description: '接近下一次新月，亮面呈渐细的弯月形。' },
];

export function phaseIndex(angle) {
  return Math.floor(((angle % 360 + 360) % 360 + 22.5) / 45) % 8;
}

// The eight visual ranges span several days. Quarter events occur at an instant.
export function phaseDisplayName(index) {
  return [0,2,4,6].includes(index) ? '近'+PHASES[index].name : PHASES[index].name;
}

export function moonAt(date) {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) throw new Error('日期不可用');
  const angle = MoonPhase(date);
  const light = Illumination(Body.Moon, date);
  const previous = SearchMoonPhase(0, date, -35);
  const next = SearchMoonQuarter(date);
  if (!previous || !next || !Number.isFinite(light.geo_dist)) throw new Error('月相数据暂不可用');
  const index = phaseIndex(angle);
  return {
    angle, index, name: phaseDisplayName(index),
    waxing: angle > 0 && angle < 180,
    illumination: light.phase_fraction,
    distanceKm: light.geo_dist * 149597870.7,
    ageDays: (date.getTime() - previous.date.getTime()) / 86400000,
    nextName: PHASES[(next.quarter * 2) % 8].name,
    nextTime: next.time.date.getTime(),
    timestamp: date.getTime(),
  };
}