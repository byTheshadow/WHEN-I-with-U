// Page-local queue. Running work retains its slot until it actually settles.
export const createBackgroundApiQueue = ({ maxWaiting = 8, maxWaitMs = 60000 } = {}) => {
  const waiting = [];
  let running = false;
  const pump = () => {
    if (running) return;
    const entry = waiting.shift();
    if (!entry) return;
    clearTimeout(entry.timer);
    entry.signal?.removeEventListener('abort', entry.cancel);
    if (entry.signal?.aborted || Date.now() >= entry.deadline) {
      entry.resolve({ status: 'skipped' });
      pump();
      return;
    }
    running = true;
    Promise.resolve().then(async () => entry.signal?.aborted
      ? { status: 'skipped' }
      : { status: 'completed', value: await entry.run(entry.signal) }).then(
      result => entry.resolve(result),
      () => entry.resolve({ status: 'failed' }),
    ).finally(() => { running = false; pump(); });
  };
  return (run, { signal, waitMs = maxWaitMs } = {}) => new Promise(resolve => {
    if (signal?.aborted || (running && waiting.length >= maxWaiting) || waitMs <= 0) {
      resolve({ status: 'skipped' });
      return;
    }
    const entry = { run, resolve, signal, deadline: Date.now() + Math.min(waitMs, maxWaitMs) };
    entry.cancel = () => {
      const index = waiting.indexOf(entry);
      if (index < 0) return;
      waiting.splice(index, 1);
      clearTimeout(entry.timer);
      signal?.removeEventListener('abort', entry.cancel);
      resolve({ status: 'skipped' });
    };
    waiting.push(entry);
    entry.timer = setTimeout(entry.cancel, Math.min(waitMs, maxWaitMs));
    signal?.addEventListener('abort', entry.cancel, { once: true });
    pump();
  });
};

export const enqueueBackgroundApi = createBackgroundApiQueue();
