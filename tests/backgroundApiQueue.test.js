import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackgroundApiQueue } from '../src/services/backgroundTasks/backgroundApiQueue.js';
import { firstVisitCheck, nextVisitCheck, VISIT_INTERVAL_MS } from '../src/apps/messages/visits/visitPolicy.js';

test('abort before execution reports skipped', async () => {
  const enqueue = createBackgroundApiQueue();
  const controller = new AbortController();
  const pending = enqueue(() => assert.fail('aborted task ran'), { signal: controller.signal });
  controller.abort();
  assert.equal((await pending).status, 'skipped');
});

test('stagger intervals are bounded and based on current time', () => {
  const now = 123456789;
  assert.equal(firstVisitCheck(now, () => 0), now);
  assert.equal(nextVisitCheck(now, () => 0.5), now + 1.5 * VISIT_INTERVAL_MS);
  assert.ok(firstVisitCheck(now, () => 0.99) < now + VISIT_INTERVAL_MS);
});

test('running task retains its slot until cancellation settles', async () => {
  const enqueue = createBackgroundApiQueue();
  const controller = new AbortController();
  let finish;
  const first = enqueue(signal => new Promise(resolve => {
    signal.addEventListener('abort', () => { finish = resolve; });
  }), { signal: controller.signal });
  await Promise.resolve();
  let started = false;
  const second = enqueue(() => { started = true; });
  controller.abort();
  await Promise.resolve();
  assert.equal(started, false);
  finish();
  await first;
  await second;
  assert.equal(started, true);
});

test('serial execution, capacity, cancellation and exception release', async () => {
  const enqueue = createBackgroundApiQueue({ maxWaiting: 1 });
  let release;
  const first = enqueue(() => new Promise(resolve => { release = resolve; }));
  await Promise.resolve();
  const controller = new AbortController();
  const second = enqueue(() => assert.fail('cancelled task ran'), { signal: controller.signal });
  assert.equal((await enqueue(() => 3)).status, 'skipped');
  controller.abort();
  assert.equal((await second).status, 'skipped');
  release(1);
  assert.equal((await first).value, 1);
  assert.equal((await enqueue(() => { throw Error('test'); })).status, 'failed');
  assert.equal((await enqueue(() => 4)).value, 4);
});

test('waiting expires without starting', async () => {
  const enqueue = createBackgroundApiQueue();
  let release;
  const first = enqueue(() => new Promise(resolve => { release = resolve; }));
  const expired = await enqueue(() => assert.fail('expired task ran'), { waitMs: 10 });
  assert.equal(expired.status, 'skipped');
  release();
  await first;
});
