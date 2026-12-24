import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatLocalDay,
  mapGameResult,
  mapParallelOrbit,
  mapVisit,
  mergeDailyTraceEvents,
  parseLocalDay,
  selectMessageWindow,
} from '../src/apps/messages/dailyTrace/dailyTraceModel.js';

test('local day bounds use calendar days and reject invalid dates', () => {
  const day = parseLocalDay('2026-12-23');
  assert.ok(day);
  assert.equal(formatLocalDay(day.start.getTime()), '2026-12-23');
  assert.equal(day.start.getHours(), 0);
  assert.equal(day.end.getDate(), 24);
  assert.equal(parseLocalDay('2026-02-30'), null);
});

test('source mappers reject records from another character or malformed rows', () => {
  const at = new Date(2026, 11, 23, 8, 15).getTime();
  assert.equal(mapVisit({ chatId: 4, characterId: 9, eventId: 'v1', createdAt: at, reason: '来访' }, 4, 10), null);
  assert.equal(mapParallelOrbit({ chatId: 4, characterId: 9, id: 2, timestamp: at, activity: '日常' }, 4, 10), null);
  assert.equal(mapVisit({ chatId: 4, characterId: 9, eventId: 'v1', createdAt: at, reason: '来访' }, 4, 9).time, '08:15');
  assert.equal(mapParallelOrbit({ chatId: 4, characterId: 9, id: 2, timestamp: at, activity: '日常' }, 4, 9).isStory, true);
});

test('game result mapper requires a saved result and preserves the original reference', () => {
  const row = { id: 55, chatId: 4, characterId: 9, type: 'text_game_result', timestamp: '2026-12-23T08:15:00.000Z',
    metadata: { gameId: 'secret-bouquet', gameTitle: '秘密花束', noticeText: '已完成', bouquetSessionId: 'session-a' } };
  const event = mapGameResult(row, 4, 9);
  assert.equal(event.sourceRef.id, 55);
  assert.equal(event.sourceRef.sourceId, 'session-a');
  assert.equal(mapGameResult({ ...row, type: 'text' }, 4, 9), null);
});

test('merged events are sorted newest first and deduplicated by source id', () => {
  const rows = mergeDailyTraceEvents(
    [{ id: 'visit:v1', occurredAt: 1 }, { id: 'visit:v1', occurredAt: 1 }],
    [{ id: 'game:g1', occurredAt: 2 }],
  );
  assert.deepEqual(rows.map(row => row.id), ['game:g1', 'visit:v1']);
});

test('message window keeps the target and respects its total size when timestamps collide', () => {
  const sameTime = '2026-12-23T08:15:00.000Z';
  const before = Array.from({ length: 100 }, (_, index) => ({ id: index + 1, timestamp: sameTime }));
  const after = Array.from({ length: 100 }, (_, index) => ({ id: index + 101, timestamp: sameTime }));
  const target = { id: 999, timestamp: sameTime };
  const window = selectMessageWindow(before, after, target, 100);
  assert.equal(window.length, 100);
  assert.ok(window.some(row => row.id === target.id));
  assert.equal(selectMessageWindow(before, after, null, 100).length, 0);
});
