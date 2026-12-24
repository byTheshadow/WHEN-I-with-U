import db from '../../../db';
import {
  DAILY_TRACE_SOURCE_LIMIT,
  DAILY_TRACE_PAGE_SIZE,
  formatLocalDay,
  mapGameResult,
  mapParallelOrbit,
  mapVisit,
  mergeDailyTraceEvents,
  parseLocalDay,
} from './dailyTraceModel';

const getDayRange = day => {
  const parsed = parseLocalDay(day);
  if (!parsed) return null;
  return {
    day,
    startMs: parsed.start.getTime(),
    endMs: parsed.end.getTime(),
    startIso: parsed.start.toISOString(),
    endIso: parsed.end.toISOString(),
  };
};

const readVisitsForDay = async (chatId, characterId, range) => {
  const rows = await db.visitLogs.where('[chatId+createdAt]')
    .between([chatId, range.startMs], [chatId, range.endMs], true, false)
    .reverse()
    .filter(row => row.characterId != null && String(row.characterId) === String(characterId))
    .limit(DAILY_TRACE_SOURCE_LIMIT + 1)
    .toArray();
  return {
    events: rows.slice(0, DAILY_TRACE_SOURCE_LIMIT).map(row => mapVisit(row, chatId, characterId)).filter(Boolean),
    truncated: rows.length > DAILY_TRACE_SOURCE_LIMIT,
  };
};

const readStoriesForDay = async (chatId, characterId, range) => {
  // Orbit timestamps are epoch milliseconds and are indexed globally. The Dexie filter keeps only this chat and
  // stops after a bounded number of matching rows without materializing the day.
  const rows = await db.parallelOrbits.where('timestamp')
    .between(range.startMs, range.endMs, true, false)
    .reverse()
    .filter(row => String(row.chatId) === String(chatId)
      && row.characterId != null && String(row.characterId) === String(characterId))
    .limit(DAILY_TRACE_SOURCE_LIMIT + 1)
    .toArray();
  return {
    events: rows.slice(0, DAILY_TRACE_SOURCE_LIMIT).map(row => mapParallelOrbit(row, chatId, characterId)).filter(Boolean),
    truncated: rows.length > DAILY_TRACE_SOURCE_LIMIT,
  };
};

const readGameResultsForDay = async (chatId, characterId, range) => {
  const rows = await db.messages.where('[chatId+timestamp]')
    .between([chatId, range.startIso], [chatId, range.endIso], true, false)
    .reverse()
    .filter(row => row.type === 'text_game_result'
      && row.characterId != null && String(row.characterId) === String(characterId))
    .limit(DAILY_TRACE_SOURCE_LIMIT + 1)
    .toArray();
  return {
    events: rows.slice(0, DAILY_TRACE_SOURCE_LIMIT).map(row => mapGameResult(row, chatId, characterId)).filter(Boolean),
    truncated: rows.length > DAILY_TRACE_SOURCE_LIMIT,
  };
};

export const readDailyTrace = async ({ chatId, characterId, day = formatLocalDay(), limit = DAILY_TRACE_PAGE_SIZE, offset = 0 } = {}) => {
  if (chatId == null || characterId == null) return { day, events: [], latest: null, hasMore: false };
  const range = getDayRange(day);
  if (!range) return { day, events: [], latest: null, hasMore: false, invalidDay: true };
  const pageSize = Math.max(1, Math.min(60, Math.trunc(Number(limit) || 30)));
  const pageOffset = Math.max(0, Math.trunc(Number(offset) || 0));
  const [visits, stories, gameResults] = await Promise.all([
    readVisitsForDay(chatId, characterId, range),
    readStoriesForDay(chatId, characterId, range),
    readGameResultsForDay(chatId, characterId, range),
  ]);
  const merged = mergeDailyTraceEvents(visits.events, stories.events, gameResults.events);
  const events = merged.slice(pageOffset, pageOffset + pageSize);
  return {
    day,
    events,
    latest: merged[0] || null,
    hasMore: merged.length > pageOffset + pageSize,
    sourceTruncated: visits.truncated || stories.truncated || gameResults.truncated,
  };
};

export const getDailyTraceToday = () => formatLocalDay();

export const readDailyTraceVisitCount = async (chatId, day) => {
  if (chatId == null || !parseLocalDay(day)) return { count: 0, exactToday: false };
  const [state, range] = await Promise.all([db.visitStates.get(chatId), getDayRange(day)]);
  if (day === formatLocalDay() && state?.day === day && Number.isFinite(state.dayCount)) {
    return { count: state.dayCount, exactToday: true };
  }
  const count = await db.visitLogs.where('[chatId+createdAt]')
    .between([chatId, range.startMs], [chatId, range.endMs], true, false)
    .count();
  return { count, exactToday: false };
};

export const readDailyTraceFeatureSettings = async ({ chat, character } = {}) => {
  const keys = ['autoMessage', 'parallelOrbitAutoScheduleEnabled', 'memoryTidyAutoExecute'];
  const rows = await db.settings.bulkGet(keys);
  const values = Object.fromEntries(rows.map((row, index) => [keys[index], row?.value]));
  return {
    visits: chat?.visitsEnabled === true ? 'allowed' : chat?.visitsEnabled === false ? 'disabled' : 'unavailable',
    activeMessage: values.autoMessage === false || character?.isAutoMessageActive === false ? 'disabled'
      : values.autoMessage === true && character?.isAutoMessageActive !== false ? 'allowed' : 'unavailable',
    parallelOrbit: values.parallelOrbitAutoScheduleEnabled === true ? 'allowed' : 'disabled',
    memoryTidy: values.memoryTidyAutoExecute === true ? 'allowed' : 'disabled',
  };
};
