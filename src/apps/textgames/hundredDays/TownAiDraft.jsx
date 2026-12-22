import React, { useEffect, useRef, useState } from 'react';
import { createTownDraftManager } from './townDraftManager.js';
import { requestEpilogue, requestTownAction } from './townAi.js';
import { discardTownDraft, getTownDraft, saveTownDraft, withTownDraftLease } from './townStorage.js';
import { availableActions } from './townEngine.js';

export default function TownAiDraft({ world, character, kind, onConfirm, onPendingChange }) {
  const manager = useRef(null);
  const confirmLock = useRef(false);
  const [state, setState] = useState({ record: null, busy: false, error: '' });
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [localError, setLocalError] = useState('');
  const { id, turn } = world;

  useEffect(() => {
    let mounted = true;
    const instance = createTownDraftManager({ onChange: setState });
    manager.current = instance;
    getTownDraft(id, turn, kind).then(record => {
      if (mounted) instance.hydrate(record || null);
    }).catch(() => {
      if (mounted) setLocalError('草稿读取失败，请重新打开档案。');
    }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; instance.dispose(); manager.current = null; };
  }, [id, turn, kind]);

  useEffect(() => {
    onPendingChange?.(Boolean(state.busy || state.record || confirming || loading));
  }, [state.busy, state.record, confirming, loading, onPendingChange]);
  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);

  function generate() {
    setLocalError('');
    manager.current?.generate(signal => withTownDraftLease(id, turn, kind, signal, async requestId => {
      const value = kind === 'action'
        ? await requestTownAction(world, character, signal)
        : await requestEpilogue(world, character, signal);
      if (signal.aborted) throw signal.reason;
      return saveTownDraft(id, turn, kind, value, signal, requestId);
    }));
  }

  async function confirm() {
    if (confirmLock.current || !state.record || state.busy) return;
    confirmLock.current = true; setConfirming(true); setLocalError('');
    try {
      await onConfirm(state.record);
      if (kind === 'epilogue') manager.current?.clear();
    } catch (error) { setLocalError(error.message || '确认失败，请重试。'); }
    finally { confirmLock.current = false; setConfirming(false); }
  }

  async function discard() {
    if (confirmLock.current || !state.record || state.busy) return;
    confirmLock.current = true; setConfirming(true); setLocalError('');
    try {
      await discardTownDraft(id, turn, kind, state.record.version);
      manager.current?.clear();
    } catch (error) { setLocalError(error.message || '丢弃失败，请重试。'); }
    finally { confirmLock.current = false; setConfirming(false); }
  }

  const value = state.record?.value;
  const action = kind === 'action' && value && availableActions(world).find(a => a.id === value.actionId);
  return <section className="town-ai-draft" aria-label={kind === 'action' ? 'Char 行动草稿' : 'Char 后记草稿'}>
    {loading && <p role="status">正在读取草稿……</p>}
    {value && <div className="town-draft-preview">
      <small>待确认草稿</small>
      {kind === 'action' ? <><strong>{action?.label || '行动已变化'}</strong><p>{value.line}</p></> : <p>{value.epilogue}</p>}
    </div>}
    {(state.error || localError) && <p className="town-error" role="alert">{localError || state.error}</p>}
    <div className="town-options">
      {state.busy
        ? <><span role="status">Char 正在生成……</span><button onClick={()=>manager.current?.cancel()}>取消生成</button></>
        : <button disabled={loading || confirming} onClick={generate}>{value || (kind === 'epilogue' && world.epilogue) ? '重新生成' : kind === 'action' ? '请 Char 提出行动' : '请 Char 写后记'}</button>}
      {value && !state.busy && <>
        <button className="town-primary" disabled={confirming} onClick={confirm}>{kind === 'action' ? '确认行动' : '确认后记'}</button>
        <button disabled={confirming} onClick={discard}>丢弃草稿</button>
      </>}
    </div>
  </section>;
}
