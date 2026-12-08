// src/apps/fiction/FictionStateMemoryOverview.jsx
// 当前剧情路径的结构化状态记，与每 50 段剧情总结分开保存。
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, GitBranch, ListChecks, RefreshCw, Sparkles, Square } from 'lucide-react';
import { updateSave } from './fictionService';
import {
  DEFAULT_STATE_SNAPSHOT_INTERVAL,
  STATE_MEMORY_CATEGORIES,
  STATE_SNAPSHOT_INTERVALS,
  getStateSnapshotStatus,
  normalizeStateMemory,
  saveStateSnapshot,
} from './fictionStateMemoryService';
import { generateStateMemoryDraft } from './fictionStateMemoryAiService';
import { buildStateBackfillPlan, runStateBackfill } from './fictionStateMemoryBackfillService';
import './fictionStateMemory.css';

const CATEGORY_META = {
  timeline: { label: '关键事项与时间线', short: '时间线' },
  relationships: { label: '人物关系变化', short: '关系' },
  emotions: { label: '人物情感变化', short: '情感' },
  items: { label: '重要物品与线索', short: '线索' },
  growth: { label: '人物性格成长', short: '成长' },
  questions: { label: '未解决问题', short: '悬问' },
  foreshadowing: { label: '重要伏笔', short: '伏笔' },
  agreements: { label: '已完成与未完成约定', short: '约定' },
};
const EMPTY_STATE = normalizeStateMemory({});
const entryTitle = (entry) => entry.title || entry.item || entry.relation || entry.emotion || entry.text || '未命名记录';
const entryDetail = (entry) => entry.details || entry.change || entry.reason || entry.text || '';
const buildPathItems = (pathKey, maxVisible = 8) => {
  const ids = String(pathKey || '').split('.').filter(Boolean);
  if (ids.length <= maxVisible) return ids.map((nodeId, index) => ({ nodeId, position: index + 1 }));

  const tailCount = maxVisible - 1;
  return [
    { nodeId: ids[0], position: 1 },
    { kind: 'fold', hiddenCount: ids.length - maxVisible },
    ...ids.slice(-tailCount).map((nodeId, index) => ({
      nodeId,
      position: ids.length - tailCount + index + 1,
    })),
  ];
};

const MetricRing = ({ label, value, total, tone = '' }) => {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="fic-state-metric">
      <div className={'fic-state-ring ' + tone} style={{ '--fic-state-ring-value': percent + '%' }}><span>{value}</span></div>
      <div><strong>{label}</strong><span>{value} / {total}</span></div>
    </div>
  );
};

const FictionStateMemoryOverview = ({ save, onClose }) => {
  const [status, setStatus] = useState(null);
  const [state, setState] = useState(EMPTY_STATE);
  const [interval, setIntervalValue] = useState(DEFAULT_STATE_SNAPSHOT_INTERVAL);
  const [activeCategory, setActiveCategory] = useState('all');
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [backfillConfirm, setBackfillConfirm] = useState(false);
  const [backfillProgress, setBackfillProgress] = useState(null);
  const mountedRef = useRef(true);
  const abortRef = useRef(null);
  const backfillAbortRef = useRef(null);

  const reload = async () => {
    try {
      const next = await getStateSnapshotStatus(save.id);
      if (!mountedRef.current) return;
      setStatus(next);
      setIntervalValue(next.interval);
      setState(normalizeStateMemory(next.latest && next.latest.state));
    } catch (loadError) {
      console.warn('[Fiction] 读取状态记失败：', loadError);
      if (mountedRef.current) setError('读取状态记失败，请关闭后再试一次。');
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    void reload();
    return () => {
      mountedRef.current = false;
      if (abortRef.current) abortRef.current.abort();
      if (backfillAbortRef.current) backfillAbortRef.current.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save.id]);

  const setSnapshotInterval = async (value) => {
    const nextInterval = Number(value);
    if (!STATE_SNAPSHOT_INTERVALS.includes(nextInterval) || nextInterval === interval) return;
    setIntervalValue(nextInterval);
    try {
      await updateSave(save.id, { stateSnapshotInterval: nextInterval });
      await reload();
    } catch (saveError) {
      setError(saveError?.message || '保存状态记周期失败。');
    }
  };

  const createDraft = async () => {
    if (!status?.pending || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy('draft');
    setError('');
    try {
      const result = await generateStateMemoryDraft(save.id, {
        from: status.pending.from,
        to: status.pending.to,
        signal: controller.signal,
      });
      if (mountedRef.current) setDraft(normalizeStateMemory(result?.state || result));
    } catch (draftError) {
      if (draftError?.name !== 'AbortError' && draftError?.code !== 'ABORTED') {
        setError(draftError?.message || '生成状态记草稿失败。');
      }
    } finally {
      abortRef.current = null;
      if (mountedRef.current) setBusy('');
    }
  };

  const saveDraft = async () => {
    if (!draft || !status?.pending || busy) return;
    setBusy('save');
    setError('');
    try {
      await saveStateSnapshot(save.id, draft, {
        fromSegment: status.pending.from,
        toSegment: status.pending.to,
        interval,
      });
      setDraft(null);
      await reload();
    } catch (saveError) {
      setError(saveError?.message || '保存状态快照失败。');
    } finally {
      if (mountedRef.current) setBusy('');
    }
  };

  const backfillPlan = useMemo(() => buildStateBackfillPlan(status || {}), [status]);

  const startBackfill = async () => {
    if (!backfillPlan.total || busy) return;
    const controller = new AbortController();
    backfillAbortRef.current = controller;
    setBackfillConfirm(false);
    setBackfillProgress({ phase: 'ready', completed: 0, total: backfillPlan.total, current: null });
    setBusy('backfill');
    setError('');
    try {
      const result = await runStateBackfill(save.id, {
        signal: controller.signal,
        onProgress: (progress) => {
          if (mountedRef.current) setBackfillProgress(progress);
        },
      });
      if (mountedRef.current && result?.cancelled) {
        setBackfillProgress((current) => ({ ...(current || {}), phase: 'cancelled' }));
      }
    } catch (backfillError) {
      if (mountedRef.current) {
        setBackfillProgress((current) => ({
          ...(current || {}),
          phase: 'error',
          error: backfillError,
        }));
        setError(backfillError?.message || '批量补齐历史状态失败，已保留已完成批次。');
      }
    } finally {
      backfillAbortRef.current = null;
      if (mountedRef.current) {
        setBusy('');
        await reload();
      }
    }
  };

  const cancelBackfill = () => {
    if (backfillAbortRef.current) backfillAbortRef.current.abort();
  };

  const updateDraftEntry = (category, index, field, value) => {
    setDraft((current) => {
      const next = normalizeStateMemory(current);
      next[category][index] = { ...next[category][index], [field]: value };
      return next;
    });
  };

  const displayState = draft || state;
  const pathItems = useMemo(() => buildPathItems(status?.pathKey), [status?.pathKey]);
  const counts = useMemo(() => ({
    questions: displayState.questions.filter((item) => item.status !== 'done' && item.status !== '已解决').length,
    foreshadowing: displayState.foreshadowing.filter((item) => item.status !== 'done' && item.status !== '已回收').length,
    agreementsDone: displayState.agreements.filter((item) => item.status === 'done' || item.status === '已完成').length,
    items: displayState.items.length,
  }), [displayState]);

  const renderCategory = (category) => {
    const entries = displayState[category] || [];
    if (activeCategory !== 'all' && activeCategory !== category) return null;
    const meta = CATEGORY_META[category];
    return (
      <section className="fic-state-section" key={category}>
        <div className="fic-state-section-head"><span>{meta.short}</span><h2>{meta.label}</h2><b>{entries.length}</b></div>
        {entries.length === 0 ? <p className="fic-state-empty">当前路径还没有记录。</p> : (
          <div className="fic-state-entries">
            {entries.map((entry, index) => (
              <article className="fic-state-entry" key={category + '-' + (entry.id || index)}>
                <div className="fic-state-entry-marker" />
                <div className="fic-state-entry-main">
                  {draft ? <input value={entryTitle(entry)} onChange={(event) => updateDraftEntry(category, index, 'title', event.target.value)} aria-label={meta.label + '标题'} /> : <h3>{entryTitle(entry)}</h3>}
                  {draft ? <textarea value={entryDetail(entry)} onChange={(event) => updateDraftEntry(category, index, 'details', event.target.value)} rows={2} aria-label={meta.label + '内容'} /> : <p>{entryDetail(entry)}</p>}
                  <div className="fic-state-entry-meta">
                    {entry.segment || entry.startSegment ? <span>第 {entry.segment || entry.startSegment} 段</span> : null}
                    {entry.status ? <span>{entry.status}</span> : null}
                    {entry.location ? <span>{entry.location}</span> : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="fic-s-layer fic-state-layer">
      <button type="button" className="fic-btn-reset fic-round-btn fic-back" aria-label="关闭状态记" onClick={onClose}><ArrowLeft size={18} strokeWidth={1.6} aria-hidden="true" /></button>
      <div className="fic-s-head"><div className="fic-s-eyebrow">Story State</div><div className="fic-s-title">状态记</div><div className="fic-s-sub">{save.title}</div></div>
      <div className="fic-state-scroll">
        <div className="fic-state-intro">
          <div><div className="fic-state-kicker">当前路径 · {status?.currentSegment || 0} 段</div><h1>把会继续影响故事的变化留在这里。</h1><p>状态记和每 50 段剧情总结分开保存，只读取当前路径，方便后续剧情准确接住人物、线索和约定。</p></div>
          <div className="fic-state-control"><label htmlFor="fic-state-interval">快照周期</label><select id="fic-state-interval" value={interval} onChange={(event) => void setSnapshotInterval(event.target.value)} disabled={Boolean(busy)}><option value="20">每 20 段</option><option value="10">每 10 段</option></select><span>{status?.isDue ? '第 ' + status.pending.from + '-' + status.pending.to + ' 段待整理' : '下次整理：第 ' + (status?.nextBoundary || '—') + ' 段'}</span></div>
        </div>
        <div className="fic-state-metrics">
          <MetricRing label="开放问题" value={counts.questions} total={displayState.questions.length} tone="is-wine" />
          <MetricRing label="活跃伏笔" value={counts.foreshadowing} total={displayState.foreshadowing.length} tone="is-red" />
          <MetricRing label="已完成约定" value={counts.agreementsDone} total={displayState.agreements.length} tone="is-olive" />
          <MetricRing label="关键线索" value={counts.items} total={Math.max(counts.items, 1)} />
        </div>
        <div className="fic-state-tabs">{['all', ...STATE_MEMORY_CATEGORIES].map((category) => <button key={category} type="button" className={'fic-btn-reset ' + (activeCategory === category ? 'is-active' : '')} onClick={() => setActiveCategory(category)}>{category === 'all' ? '全部' : CATEGORY_META[category].short}</button>)}</div>
        {error && <p className="fic-state-error" role="alert">{error}</p>}
        {backfillPlan.total > 0 && busy !== 'backfill' && !backfillConfirm && <section className="fic-state-backfill"><div><strong>批量补齐历史状态</strong><span>从第 {backfillPlan.lastSnapshotSegment + 1} 段补齐到当前第 {backfillPlan.currentSegment} 段，共 {backfillPlan.total} 批；已有快照不会被覆盖。</span></div><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" disabled={Boolean(busy)} onClick={() => setBackfillConfirm(true)}><ListChecks size={15} strokeWidth={1.8} aria-hidden="true" />补齐到当前</button></section>}
        {backfillConfirm && <section className="fic-state-backfill fic-state-backfill-confirm"><div><strong>确认补齐历史状态？</strong><span>将按每 {backfillPlan.interval} 段串行补齐 {backfillPlan.total} 批。中途停止或失败时，已完成批次会保留，可稍后继续。</span></div><div className="fic-state-backfill-actions"><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" onClick={() => void startBackfill()}>开始补齐</button><button type="button" className="fic-btn-reset fic-sheet-btn" onClick={() => setBackfillConfirm(false)}>暂不补齐</button></div></section>}
        {busy === 'backfill' && <section className="fic-state-backfill fic-state-backfill-progress"><div><strong>正在补齐历史状态</strong><span>{backfillProgress?.current ? '当前第 ' + backfillProgress.current.fromSegment + '-' + backfillProgress.current.toSegment + ' 段' : '准备中'} · 已完成 {backfillProgress?.completed || 0} / {backfillProgress?.total || backfillPlan.total} 批</span></div><div className="fic-state-backfill-actions"><button type="button" className="fic-btn-reset fic-sheet-btn" onClick={cancelBackfill}><Square size={14} strokeWidth={1.8} aria-hidden="true" />停止补齐</button></div></section>}
        {backfillProgress?.phase === 'cancelled' && busy !== 'backfill' && backfillPlan.total > 0 && <section className="fic-state-backfill fic-state-backfill-paused"><div><strong>补齐已暂停</strong><span>已完成 {backfillProgress.completed || 0} / {backfillProgress.total || backfillPlan.total} 批，可以从断点继续。</span></div><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" onClick={() => setBackfillConfirm(true)}>继续补齐</button></section>}
        {backfillProgress?.phase === 'error' && busy !== 'backfill' && backfillPlan.total > 0 && <section className="fic-state-backfill fic-state-backfill-error"><div><strong>补齐中断</strong><span>已完成 {backfillProgress.completed || 0} / {backfillProgress.total || backfillPlan.total} 批，已保留成功写入的快照。</span></div><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" onClick={() => setBackfillConfirm(true)}>继续补齐</button></section>}
        {status?.isDue && !draft && <section className="fic-state-pending"><div><strong>生成当前批次草稿</strong><span>针对当前待整理区间生成可编辑草稿，确认后才会写入当前路径。</span></div><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" disabled={busy === 'draft'} onClick={() => void createDraft()}><Sparkles size={15} strokeWidth={1.8} aria-hidden="true" />{busy === 'draft' ? '正在生成…' : '生成当前批次草稿'}</button></section>}
        {draft && <section className="fic-state-draft"><div><strong>状态快照草稿</strong><span>第 {status.pending.from}-{status.pending.to} 段 · 保存前可编辑</span></div><div className="fic-state-draft-actions"><button type="button" className="fic-btn-reset fic-sheet-btn fic-s-solid" disabled={busy === 'save'} onClick={() => void saveDraft()}><Check size={15} strokeWidth={1.8} aria-hidden="true" />{busy === 'save' ? '保存中…' : '写入快照'}</button><button type="button" className="fic-btn-reset fic-sheet-btn" onClick={() => setDraft(null)}><RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />放弃草稿</button></div></section>}
        <div className="fic-state-visual"><div className="fic-state-visual-head"><GitBranch size={15} strokeWidth={1.7} aria-hidden="true" /><span>当前路径节点</span><small>{status?.pathKey ? status.pathKey.split('.').slice(-4).join(' · ') : '尚无节点'}</small></div><div className="fic-state-pathline">{pathItems.map((item, index) => <React.Fragment key={item.kind === 'fold' ? 'fold' : item.nodeId + '-' + item.position}>{item.kind === 'fold' ? <span className="fic-state-path-fold" title={'已折叠 ' + item.hiddenCount + ' 段'}>…还有 {item.hiddenCount} 段</span> : <i className={index === pathItems.length - 1 ? 'is-current' : ''} title={item.nodeId}>{item.position}</i>}{index < pathItems.length - 1 && <b />}</React.Fragment>)}</div></div>
        {STATE_MEMORY_CATEGORIES.map(renderCategory)}
        {status?.snapshots?.length > 0 && <section className="fic-state-history"><div className="fic-state-section-head"><span>历史</span><h2>状态快照记录</h2><b>{status.snapshots.length}</b></div><div className="fic-state-history-list">{status.snapshots.slice().reverse().map((snapshot) => <div key={snapshot.id} className="fic-state-history-item"><strong>第 {snapshot.fromSegment}-{snapshot.toSegment} 段</strong><span>每 {snapshot.interval} 段 · 当前路径</span></div>)}</div></section>}
      </div>
    </div>
  );
};

export default FictionStateMemoryOverview;
