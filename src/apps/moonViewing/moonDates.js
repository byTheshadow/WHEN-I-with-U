export const localDateKey = (date = new Date()) =>
  [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');

export function localDay(year, month, day = 1, hour = 12) {
  const date = new Date(0);
  date.setFullYear(year, month, day);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export function monthCells(year, month) {
  const first = localDay(year, month);
  const count = localDay(year, month + 1, 0).getDate();
  return [
    ...Array(first.getDay()).fill(null),
    ...Array.from({ length: count }, (_, i) => localDay(year, month, i + 1)),
  ];
}

export function timeZoneInfo(date = new Date()) {
  let timeZone = 'local';
  try { timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local'; } catch {}
  return { timeZone, utcOffsetMinutes: -date.getTimezoneOffset() };
}

export function chineseDate(date) {
  try {
    const formatter = new Intl.DateTimeFormat('zh-CN-u-ca-chinese', {
      month: 'long', day: 'numeric',
    });
    if (formatter.resolvedOptions().calendar !== 'chinese') return null;
    const parts = formatter.formatToParts(date);
    const month = parts.find(p => p.type === 'month')?.value;
    const day = Number(parts.find(p => p.type === 'day')?.value);
    const labels = ['初一','初二','初三','初四','初五','初六','初七','初八','初九','初十','十一','十二','十三','十四','十五','十六','十七','十八','十九','二十','廿一','廿二','廿三','廿四','廿五','廿六','廿七','廿八','廿九','三十'];
    return month && labels[day - 1] ? month + labels[day - 1] : null;
  } catch { return null; }
}