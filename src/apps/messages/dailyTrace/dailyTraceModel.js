const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const DAILY_TRACE_PAGE_SIZE = 30;
export const DAILY_TRACE_SOURCE_LIMIT = 60;

export const parseLocalDay = value => {
  const match = DAY_PATTERN.exec(String(value || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(year, month - 1, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) return null;
  const end = new Date(year, month - 1, day + 1);
  return { start, end, day: value };
};

export const formatLocalDay = (time = Date.now()) => {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return '';
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};

export const formatLocalTime = time => {
  const date = new Date(time);
  if (!Number.isFinite(date.getTime())) return '';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const safeText = (value, maxLength) => typeof value === 'string'
  ? value.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLength)
  : '';

const timeValue = value => {
  const parsed = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const belongsToWindow = (record, chatId, characterId) =>
  String(record?.chatId) === String(chatId)
  && record?.characterId != null
  && String(record.characterId) === String(characterId);

const makeEvent = ({ id, kind, chatId, characterId, occurredAt, summary, detail, sourceRef, isStory = false }) => ({
  id: `${kind}:${id}`,
  kind,
  chatId,
  characterId,
  occurredAt,
  time: formatLocalTime(occurredAt),
  summary: safeText(summary, 140),
  detail: safeText(detail, 1000),
  sourceRef,
  isStory,
});

export const mapVisit = (row, chatId, characterId) => {
  if (!row || !belongsToWindow(row, chatId, characterId)) return null;
  const occurredAt = timeValue(row.createdAt);
  const summary = safeText(row.reason, 140);
  if (occurredAt == null || !summary || row.eventId == null) return null;
  return makeEvent({ id: row.eventId, kind: 'visit', chatId, characterId, occurredAt, summary,
    detail: row.reason, sourceRef: { table: 'visitLogs', id: row.eventId } });
};

export const mapParallelOrbit = (row, chatId, characterId) => {
  if (!row || !belongsToWindow(row, chatId, characterId)) return null;
  const occurredAt = timeValue(row.timestamp);
  const summary = safeText(row.activity, 140);
  if (occurredAt == null || !summary || row.id == null) return null;
  return makeEvent({ id: row.id, kind: 'story', chatId, characterId, occurredAt, summary,
    detail: row.activity, sourceRef: { table: 'parallelOrbits', id: row.id }, isStory: true });
};

export const mapGameResult = (row, chatId, characterId) => {
  if (!row || !belongsToWindow(row, chatId, characterId) || row.type !== 'text_game_result') return null;
  const metadata = row.metadata || {};
  const gameId = safeText(metadata.gameId, 80);
  const occurredAt = timeValue(row.timestamp);
  const title = safeText(metadata.gameTitle, 80);
  const summary = safeText(metadata.noticeText || title, 140);
  const sourceId = metadata.bouquetSessionId || metadata.townSessionId || metadata.museumId || row.id;
  if (!gameId || occurredAt == null || !summary || sourceId == null) return null;
  return makeEvent({ id: `${gameId}:${sourceId}`, kind: 'game', chatId, characterId, occurredAt,
    summary, detail: metadata.contextNote || summary,
    sourceRef: { table: 'messages', id: row.id, gameId, gameTitle: title, sourceId } });
};

export const mergeDailyTraceEvents = (...groups) => {
  const unique = new Map();
  for (const event of groups.flat()) {
    if (!event || !Number.isFinite(event.occurredAt) || !event.id) continue;
    if (!unique.has(event.id)) unique.set(event.id, event);
  }
  return [...unique.values()].sort((a, b) => b.occurredAt - a.occurredAt || a.id.localeCompare(b.id));
};

export const selectMessageWindow = (before = [], after = [], target = null, limit = 100) => {
  if (!target?.id) return [];
  const boundedLimit = Math.max(1, Math.trunc(Number(limit) || 1));
  const rowsById = new Map([...before, ...after, target].filter(Boolean).map(message => [message.id, message]));
  const ordered = [...rowsById.values()].sort((a, b) => {
    const timeDifference = Date.parse(a.timestamp) - Date.parse(b.timestamp);
    if (Number.isFinite(timeDifference) && timeDifference !== 0) return timeDifference;
    return String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
  });
  const targetIndex = ordered.findIndex(message => message.id === target.id);
  const start = Math.max(0, Math.min(targetIndex - Math.floor((boundedLimit - 1) / 2), ordered.length - boundedLimit));
  return ordered.slice(start, start + boundedLimit);
};
