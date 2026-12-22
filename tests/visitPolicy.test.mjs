import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRollVisit, isQuietTime, localDay, VISIT_INTERVAL_MS, VISIT_COOLDOWN_MS,
  VISIT_LIMIT, VISIT_RETENTION_MS,
} from '../src/apps/messages/visits/visitPolicy.js';

test('local dates change at midnight', () => {
  assert.equal(localDay(new Date(2026, 11, 22, 23, 59).getTime()), '2026-12-22');
  assert.equal(localDay(new Date(2026, 11, 23, 0, 0).getTime()), '2026-12-23');
});

test('quiet hours include start and exclude end across midnight', () => {
  const config = { enabled: true, start: '23:00', end: '08:00' };
  const at = (hour, minute = 0) => new Date(2026, 11, 22, hour, minute).getTime();
  assert.equal(isQuietTime(config, at(23)), true);
  assert.equal(isQuietTime(config, at(7, 59)), true);
  assert.equal(isQuietTime(config, at(8)), false);
  assert.equal(isQuietTime({ ...config, enabled: false }, at(23)), false);
  assert.equal(isQuietTime({ ...config, end: '23:00' }, at(12)), true);
});

test('same-day and invalid quiet hours', () => {
  const at = hour => new Date(2026, 11, 22, hour).getTime();
  assert.equal(isQuietTime({ enabled: true, start: '13:00', end: '14:00' }, at(13)), true);
  assert.equal(isQuietTime({ enabled: true, start: '13:00', end: '14:00' }, at(14)), false);
  assert.equal(isQuietTime({ enabled: true, start: 'invalid', end: '08:00' }, at(23)), true);
});

test('attempt and visit cooldowns both apply', () => {
  const now = Date.now();
  assert.equal(canRollVisit({}, now), true);
  assert.equal(canRollVisit({ lastAttemptAt: now - VISIT_INTERVAL_MS + 1 }, now), false);
  assert.equal(canRollVisit({ lastAttemptAt: now - VISIT_INTERVAL_MS }, now), true);
  assert.equal(canRollVisit({ lastVisitAt: now - VISIT_COOLDOWN_MS + 1 }, now), false);
  assert.equal(canRollVisit({ lastVisitAt: now - VISIT_COOLDOWN_MS }, now), true);
  assert.equal(VISIT_LIMIT, 30);
  assert.equal(VISIT_RETENTION_MS, 7 * 24 * 60 * 60 * 1000);
});
