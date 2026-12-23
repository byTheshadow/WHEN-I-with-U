import paths from '../assets/optimizedStaticImages.json';

const optimized = new Set(paths);

// Keep stored PNG identifiers stable and select the smaller file only when displaying it.
export function optimizedStaticImageUrl(url) {
  if (typeof url !== 'string' || /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return url;
  const match = url.match(/(?:^|\/)((?:christmas-assets|abebe-assets|winter-assets)\/[^?#]+\.png)(?=[?#]|$)/i);
  if (!match || !optimized.has(match[1])) return url;
  const webp = url.replace(/\.png(?=[?#]|$)/i, '.webp');
  if (webp.startsWith('/abebe-assets/')) return (import.meta.env?.BASE_URL || '/') + webp.slice(1);
  return webp;
}