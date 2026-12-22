export const VISIT_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
export const VISIT_LIMIT = 30;
export const VISIT_INTERVAL_MS = 60 * 60 * 1000;
export const VISIT_COOLDOWN_MS = 4 * 60 * 60 * 1000;
export const VISIT_CHANCE = 0.15;

// Independent intervals spread checks across chats and survive page reloads.
export const nextVisitCheck = (now, random = Math.random) =>
  now + VISIT_INTERVAL_MS + Math.floor(random() * VISIT_INTERVAL_MS);
export const firstVisitCheck = (now, random = Math.random) =>
  now + Math.floor(random() * VISIT_INTERVAL_MS);

export const localDay = (time = Date.now()) => {
  const date = new Date(time);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};

export const isQuietTime = (config, time = Date.now()) => {
  if (config?.enabled !== true) return false;
  const minutes = (value, fallback) => {
    const match = /^(\d{2}):(\d{2})$/.exec(String(value || fallback));
    if (!match || +match[1] > 23 || +match[2] > 59) return minutes(fallback, '00:00');
    return +match[1] * 60 + +match[2];
  };
  const start = minutes(config.start, '23:00');
  const end = minutes(config.end, '08:00');
  const date = new Date(time);
  const current = date.getHours() * 60 + date.getMinutes();
  return start === end || (start > end ? current >= start || current < end : current >= start && current < end);
};

export const canRollVisit = (state, now) =>
  now - (state?.lastAttemptAt || 0) >= VISIT_INTERVAL_MS
  && now - (state?.lastVisitAt || 0) >= VISIT_COOLDOWN_MS;
