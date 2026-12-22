// A canceled or superseded request can never publish its result.
export function createTownDraftManager({ timeoutMs = 45000, onChange = () => {} } = {}) {
  let active = null;
  let sequence = 0;
  let state = { record: null, busy: false, error: '' };
  let notify = onChange;
  const publish = patch => { state = { ...state, ...patch }; notify(state); };

  function cancel() {
    if (!active) return;
    const old = active;
    active = null;
    sequence++;
    clearTimeout(old.timer);
    old.controller.abort();
    publish({ busy: false, error: '' });
  }

  async function generate(produce) {
    if (active) return false;
    const token = ++sequence;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error('请求超时，请重试。')), timeoutMs);
    active = { token, controller, timer };
    publish({ busy: true, error: '' });
    let abortListener;
    const aborted = new Promise((_, reject) => {
      abortListener = () => reject(controller.signal.reason || new Error('已取消。'));
      controller.signal.addEventListener('abort', abortListener, { once: true });
    });
    try {
      const record = await Promise.race([Promise.resolve().then(() => produce(controller.signal)), aborted]);
      if (active?.token !== token || controller.signal.aborted) return false;
      publish({ record, error: '' });
      return true;
    } catch (error) {
      if (active?.token === token) publish({ error: error?.message || '生成失败，请重试。' });
      return false;
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener('abort', abortListener);
      if (active?.token === token) { active = null; publish({ busy: false }); }
    }
  }

  return {
    getState: () => state,
    hydrate: record => { if (!active && !state.record) publish({ record }); },
    generate, cancel, clear: () => { if (!active) publish({ record: null, error: '' }); },
    dispose: () => { notify = () => {}; cancel(); },
  };
}
