export function getSixSevenYear(text, date = new Date()) {
  if (String(text).trim().toLowerCase().replace(/\s+/g, '') !== '67' &&
      String(text).trim().toLowerCase().replace(/\s+/g, '') !== 'sixseven') return null;
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 11 && day >= 30) return date.getFullYear() + 1;
  if (month === 0 && day <= 5) return date.getFullYear();
  return null;
}
