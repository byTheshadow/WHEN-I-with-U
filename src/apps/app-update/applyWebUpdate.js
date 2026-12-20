import { getSignatureFromHtml, VERSION_CHECK_PARAM } from './appVersionCheck.js';

const waitForWorker = (worker, targets, timeoutMs = 15000) => new Promise((resolve, reject) => {
  let timer;
  const finish = (error) => {
    clearTimeout(timer);
    worker.removeEventListener('statechange', check);
    if (error) reject(error);
    else resolve();
  };
  const check = () => {
    if (targets.includes(worker.state)) finish();
    else if (worker.state === 'redundant') finish(new Error('Worker became redundant'));
  };
  worker.addEventListener('statechange', check);
  timer = setTimeout(() => finish(new Error('Worker activation timed out')), timeoutMs);
  check();
});

export const applyWebUpdate = async (registration) => {
  let worker = registration?.waiting || registration?.installing;
  if (worker?.state === 'installing') {
    await waitForWorker(worker, ['installed', 'activating', 'activated']);
  }
  worker = registration?.waiting || worker;
  if (worker?.state === 'installed') {
    const activated = waitForWorker(worker, ['activated']);
    worker.postMessage({ type: 'SKIP_WAITING' });
    await activated;
  } else if (worker?.state === 'activating') {
    await waitForWorker(worker, ['activated']);
  }

  const base = new URL(import.meta.env?.BASE_URL || '/', window.location.origin);
  const entry = new URL('index.html', base);
  const checkUrl = new URL(entry);
  checkUrl.searchParams.set(VERSION_CHECK_PARAM, String(Date.now()));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(checkUrl, { cache: 'no-store', signal: controller.signal });
    if (!response.ok || !getSignatureFromHtml(await response.clone().text())) {
      throw new Error('Latest application entry is unavailable');
    }
  } finally {
    clearTimeout(timer);
  }

  const controlled = Boolean(navigator.serviceWorker?.controller);
  if (controlled) {
    if (!('caches' in window)) throw new Error('Application cache is unavailable');
    let saved = false;
    for (const name of (await caches.keys()).filter((key) => key.startsWith('when-i-with-u-'))) {
      const cache = await caches.open(name);
      // Cache names can be shared by deployments on the same origin.
      // Only update caches containing this deployment's canonical entry.
      if (await cache.match(entry.href)) {
        await cache.put(entry.href, response.clone());
        saved = true;
      }
    }
    if (!saved) throw new Error('Application cache is unavailable');
    window.location.reload();
  } else {
    const next = new URL(window.location.href);
    next.searchParams.set('__app_reload', String(Date.now()));
    window.location.replace(next.href);
  }
};
