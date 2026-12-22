import { useCallback, useEffect, useRef, useState } from 'react';

// Drafts never advance the game. Cancellation also rejects late responses.
export function useGameAiDraft() {
  const [candidate, setCandidate] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef({ version: 0, controller: null });
  const cancel = useCallback(() => {
    request.current.version++;
    request.current.controller?.abort();
    request.current.controller = null;
    setBusy(false);
  }, []);
  const clear = useCallback(() => {
    cancel();
    setCandidate(null);
    setError('');
  }, [cancel]);
  const generate = useCallback(async task => {
    if (request.current.controller) return;
    const controller = new AbortController();
    const version = ++request.current.version;
    request.current.controller = controller;
    setBusy(true);
    setError('');
    try {
      const value = await task(controller.signal);
      if (version === request.current.version) setCandidate(value);
    } catch (e) {
      if (version === request.current.version) setError(e.message || '生成失败，请重试。');
    } finally {
      if (version === request.current.version) {
        request.current.controller = null;
        setBusy(false);
      }
    }
  }, []);
  useEffect(() => () => {
    request.current.version++;
    request.current.controller?.abort();
    request.current.controller = null;
  }, []);
  return { candidate, busy, error, generate, cancel, clear };
}
