import test from 'node:test';
import assert from 'node:assert/strict';
import { applyWebUpdate } from '../src/apps/app-update/applyWebUpdate.js';

const html = '<script type="module" src="/assets/index-new.js"></script>';

test('waits for activation and cache writes before reloading', async () => {
  const events = [];
  const worker = new EventTarget();
  worker.state = 'installed';
  worker.postMessage = () => {
    events.push('activate');
    worker.state = 'activated';
    worker.dispatchEvent(new Event('statechange'));
  };
  globalThis.window = { location: { origin: 'https://example.com', href: 'https://example.com/', reload: () => events.push('reload') } };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { serviceWorker: { controller: {} } } });
  globalThis.fetch = async () => { events.push('fetch'); return new Response(html); };
  globalThis.caches = {
    keys: async () => ['when-i-with-u-v21'],
    open: async () => ({ match: async () => true, put: async () => { await Promise.resolve(); events.push('saved'); } }),
  };
  window.caches = globalThis.caches;
  await applyWebUpdate({ waiting: worker });
  assert.deepEqual(events, ['activate', 'fetch', 'saved', 'reload']);
});

test('invalid entry does not reload', async () => {
  let reloaded = false;
  globalThis.window = { location: { origin: 'https://example.com', href: 'https://example.com/', reload: () => { reloaded = true; } } };
  globalThis.fetch = async () => new Response('<html>Unavailable</html>');
  await assert.rejects(applyWebUpdate(null), /entry is unavailable/);
  assert.equal(reloaded, false);
});

test('cache failure leaves the current page open', async () => {
  let reloaded = false;
  globalThis.window = { location: { origin: 'https://example.com', href: 'https://example.com/', reload: () => { reloaded = true; } } };
  globalThis.fetch = async () => new Response(html);
  globalThis.caches = { keys: async () => ['when-i-with-u-v21'], open: async () => ({ match: async () => true, put: async () => { throw Error('quota'); } }) };
  window.caches = globalThis.caches;
  await assert.rejects(applyWebUpdate(null), /quota/);
  assert.equal(reloaded, false);
});

test('activates installing worker even before waiting is exposed', async () => {
  const events = [];
  const worker = new EventTarget();
  worker.state = 'installing';
  worker.postMessage = () => {
    events.push('activate');
    worker.state = 'activated';
    worker.dispatchEvent(new Event('statechange'));
  };
  globalThis.window = { location: { origin: 'https://example.com', href: 'https://example.com/', reload: () => events.push('reload') } };
  globalThis.fetch = async () => new Response(html);
  globalThis.caches = { keys: async () => ['when-i-with-u-v21'], open: async () => ({
    match: async () => true, put: async () => events.push('save'),
  }) };
  window.caches = globalThis.caches;
  const update = applyWebUpdate({ installing: worker });
  worker.state = 'installed';
  worker.dispatchEvent(new Event('statechange'));
  await update;
  assert.deepEqual(events, ['activate', 'save', 'reload']);
});

test('uncontrolled navigation bypasses stale HTTP cache', async () => {
  let destination;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  globalThis.window = { location: { origin: 'https://example.com', href: 'https://example.com/', replace: (url) => { destination = url; } } };
  globalThis.fetch = async () => new Response(html);
  await applyWebUpdate(null);
  assert.ok(new URL(destination).searchParams.has('__app_reload'));
});
