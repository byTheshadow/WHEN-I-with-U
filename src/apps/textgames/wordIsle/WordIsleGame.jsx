import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Download, Lock, RotateCcw, Send, Unlock } from 'lucide-react';
import { THEMES } from './wordBank.js';
import { acceptPreview, addCustom, change, checkChallenge, createIsle, moveTile, reroll, setRowCount, toggleLock, usedIds } from './isleEngine.js';
import { listScopes, loadWorkspace, saveWorkspace, sendPoem } from './isleStore.js';
import { requestCharacterLine } from './isleAi.js';
import { exportPng, exportText } from './isleExport.js';
import IsleMotif from './IsleMotif';
import ShoreAtmosphere, { SkyControls } from './ShoreAtmosphere';
import './wordIsle.css';

export default function WordIsleGame({ onExitToHall }) {
  const [sky, setSky] = useState('moon');
  const [scope, setScope] = useState(undefined), [scopes, setScopes] = useState([]), [error, setError] = useState('');
  useEffect(() => { let live = true; listScopes().then(v => live && setScopes(v)).catch(() => live && setError('聊天窗列表读取失败，本地创作仍可使用。')); return () => { live = false; }; }, []);
  if (scope === undefined) return <section className="wi wi-cover" data-wi-sky={sky}>
    <ShoreAtmosphere/>
    <div className="wi-cover-content">
    <button onClick={onExitToHall}><ArrowLeft size={18}/> 返回大厅</button>
    <SkyControls value={sky} onChange={setSky}/>
    <div className="wi-cover-intro">
    <p className="wi-kicker">WORD ISLE / POETRY DESK</p><h1>词屿</h1>
    <p>沿着海岸，拾起词石，留下一首诗。</p>
    </div>
    <button className="wi-primary" onClick={() => setScope(null)}>开始本地创作</button>
    <h2><BookOpen size={19}/> 选择共作聊天窗</h2>
    {error && <p role="alert">{error}</p>}
    {!scopes.length && <p>暂无可用聊天窗。你可以先独自写诗。</p>}
    <div className="wi-scopes">{scopes.map(c => <button key={c.id} onClick={() => setScope(c)}>{c.name} · {c.title}</button>)}</div>
    </div>
  </section>;
  return <Desk key={scope?.id ?? 'local'} scope={scope} sky={sky} setSky={setSky} onBack={() => setScope(undefined)}/>;
}
function Desk({ scope, onBack, sky, setSky }) {
  const chatId = scope?.id ?? null, characterId = scope?.characterId ?? null;
  const [state, setState] = useState(null), [works, setWorks] = useState([]), [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [preview, setPreview] = useState(null);
  const [selectedTile, setSelectedTile] = useState(''), [titleDraft, setTitleDraft] = useState('');
  const titleRef = useRef(''), stateRef = useRef(null), titleTimer = useRef(null);
  const [row, setRow] = useState(0), [custom, setCustom] = useState(''), [theme, setTheme] = useState('daily');
  const [decorate, setDecorate] = useState(true), [showWorks, setShowWorks] = useState(false);
  const [challengeKind, setChallengeKind] = useState('required'), [challengeWords, setChallengeWords] = useState('');
  const lock = useRef(false), request = useRef(null), serial = useRef(0), history = useRef([]), live = useRef(true);
  useEffect(() => {
    live.current = true;
    loadWorkspace(chatId, characterId).then(r => {
      if (!live.current) return;
      setState(r?.state || null); setWorks(r?.works || []); titleRef.current = r?.state?.title || ''; setTitleDraft(titleRef.current); setTheme(r?.state?.theme || 'daily');
      setRow(r?.state?.mode === 'co' ? Math.min(r.state.turn, 3) : 0); setLoaded(true);
    }).catch(() => { if (live.current) { setError('草稿读取失败，请返回重试。'); setLoaded(true); } });
    return () => { live.current = false; serial.current++; request.current?.abort(); clearTimeout(titleTimer.current); };
  }, [chatId, characterId]);
  stateRef.current = state;
  async function flushTitle() {
    clearTimeout(titleTimer.current);
    while (live.current && lock.current) await new Promise(resolve => setTimeout(resolve, 30));
    const current = stateRef.current;
    if (!live.current) return false;
    if (!current || current.status !== 'draft' || current.title === titleRef.current) return true;
    return persist(change(current, { title: titleRef.current }), undefined, false);
  }
  function queueTitle(value) {
    titleRef.current = value; setTitleDraft(value); clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(flushTitle, 300);
  }
  async function leaveDesk() {
    cancelRequest();
    if (await flushTitle()) onBack();
  }
  function cancelRequest() { serial.current++; request.current?.abort(); request.current = null; setBusy(false); }
  async function persist(next, nextWorks, remember = true) {
    if (lock.current) return false;
    lock.current = true; setError('');
    try {
      const updated = next.status === 'draft' ? { ...next, title: titleRef.current } : next;
      const previous = stateRef.current;
      const r = await saveWorkspace(chatId, characterId, previous, updated, nextWorks);
      if (!live.current) return false;
      if (remember && previous) history.current.push(previous);
      stateRef.current = r.state; setState(r.state); setWorks(r.works); return true;
    } catch (e) { if (live.current) setError(e.message); return false; }
    finally { lock.current = false; }
  }
  async function act(fn) {
    if (!state || busy || preview || state.status === 'finished' || lock.current) return;
    try { const next = fn(state); if (next !== state) await persist(next); } catch (e) { setError(e.message); }
  }
  async function start() {
    if (lock.current) return;
    if (state && state.status !== 'finished' && !window.confirm('开启新草稿会替换当前草稿，继续吗？')) return;
    cancelRequest(); setPreview(null); history.current = []; setRow(0); clearTimeout(titleTimer.current); titleRef.current = ''; setTitleDraft('');
    await persist(createIsle(theme), undefined, false);
  }
  async function undo() {
    const old = history.current.at(-1);
    if (!old || !state || busy || preview) return;
    const next = { ...old, revision: state.revision + 1, updatedAt: Date.now() };
    if (await persist(next, undefined, false)) { history.current.pop(); setRow(0); }
  }
  async function invite() {
    if (!state || !scope || lock.current || request.current || ![1, 3].includes(state.turn) || state.rows[state.turn].tileIds.length) return;
    const token = ++serial.current, controller = new AbortController();
    request.current = controller; setBusy(true); setError('');
    clearTimeout(titleTimer.current);
    try {
      // Save a pending title before capturing the request revision.
      if (stateRef.current.title !== titleRef.current) {
        if (!await persist(change(stateRef.current, { title: titleRef.current }), undefined, false)) return;
      }
      if (controller.signal.aborted || serial.current !== token || !live.current) return;
      const snapshot = stateRef.current, revision = snapshot.revision;
      const ids = await requestCharacterLine(snapshot, chatId, characterId, controller.signal);
      if (live.current && serial.current === token && !controller.signal.aborted && stateRef.current?.revision === revision) {
        setPreview({ ids, revision, row: snapshot.turn });
      }
    } catch (e) { if (live.current && serial.current === token && !controller.signal.aborted) setError(e.message || '请求失败。'); }
    finally { if (serial.current === token) { request.current = null; setBusy(false); } }
  }
  async function accept() {
    if (!preview || !state || preview.revision !== state.revision || lock.current) return;
    try {
      if (await persist(acceptPreview(state, preview.ids, preview.row))) {
        setPreview(null); setRow(Math.min(preview.row + 1, 3));
      }
    } catch (e) { setError(e.message); }
  }
  async function finish() {
    if (lock.current) return;
    if (state.rows.filter(r => r.tileIds.length).length < 4) { setError('请至少写满四行。'); return; }
    if (state.mode === 'co' && state.turn !== 4) { setError('请先完成四行共作。'); return; }
    clearTimeout(titleTimer.current);
    const next = change(state, { status: 'finished', title: titleRef.current });
    await persist(next, [next, ...works.filter(w => w.id !== next.id)]);
  }
  async function send() {
    if (!window.confirm('将这首诗回传到所选聊天窗？')) return;
    if (lock.current) return;
    lock.current = true;
    try { await sendPoem(chatId, characterId, state); const r = await loadWorkspace(chatId, characterId); stateRef.current = r.state; setState(r.state); }
    catch (e) { setError(e.message); } finally { lock.current = false; }
  }
  const used = state ? usedIds(state) : new Set(), byId = new Map(state?.tiles.map(t => [t.id, t.text]) || []);
  const co = state?.mode === 'co', editing = state?.status === 'draft' && !busy && !preview;
  const allowedRow = i => !co || (i === state.turn && i % 2 === 0);
  function insert(id, target = row, index = Infinity) {
    if (!editing || !allowedRow(target) || (co && used.has(id))) return;
    act(s => moveTile(s, id, target, index));
  }
  function drop(e, target, index) {
    e.preventDefault(); const id = e.dataTransfer.getData('text/plain');
    if (target === null) { if (!co && editing && byId.has(id)) act(s => moveTile(s, id, null)); }
    else if (byId.has(id)) insert(id, target, index);
  }
  function confirmUser() {
    if (!state.rows[state.turn]?.tileIds.length) { setError('请先填写这一行。'); return; }
    act(s => change(s, { turn: s.turn + 1 })); setRow(Math.min(state.turn + 1, 3));
  }
  const checks = state && checkChallenge(state);
  return <section className="wi wi-desk" data-wi-sky={sky}>
    <ShoreAtmosphere/>
    <header className="wi-header"><button onClick={leaveDesk} aria-label="返回词屿封面"><ArrowLeft size={19}/></button>
      <div><p className="wi-kicker">WORD ISLE / POETRY DESK</p><h1>词屿</h1></div>
      <SkyControls value={sky} onChange={setSky}/>
      <button onClick={() => setShowWorks(v => !v)}><BookOpen size={17}/> 收藏</button></header>
    <main>
      {error && <p role="alert" className="wi-error">{error}</p>}
      {showWorks && <section className="wi-archive"><h2>诗笺收藏</h2>{works.length ? works.map(w =>
        <button key={w.id} disabled={busy} onClick={async () => {
          if (lock.current) return;
          if (state?.status === 'draft' && !window.confirm('打开收藏会替换当前草稿，继续吗？')) return;
          history.current = []; setPreview(null); clearTimeout(titleTimer.current); titleRef.current = w.title || ''; setTitleDraft(titleRef.current);
          if (await persist({ ...w, sent: state?.id === w.id ? state.sent : w.sent, revision: (state?.revision ?? 0) + 1 }, undefined, false)) setShowWorks(false);
        }}>{w.title || '无题'}</button>) : <p>完成作品后会收进这里。</p>}</section>}
      {!loaded ? <p role="status">正在读取诗笺……</p> : <>
      <section className="wi-toolbar"><h2>词库主题</h2><div className="wi-actions">
        {Object.entries(THEMES).map(([id, t]) => <button key={id} aria-pressed={theme === id} onClick={() => setTheme(id)}>{t.name}</button>)}
        <button onClick={start} disabled={busy}>{state ? '新建草稿' : '铺开诗笺'}</button></div></section>
      {state && <div className="wi-workspace" style={{ '--wi-theme-ink': THEMES[state.theme]?.color }}>
        <section className="wi-paper">
          <div className="wi-paper-head"><span>诗笺 · {THEMES[state.theme]?.name}</span><span className="wi-seal">词屿</span></div>
          <label className="wi-title">诗题 <input value={titleDraft} maxLength={40} disabled={!editing} placeholder="无题" onChange={e => queueTitle(e.target.value)}/></label>
          <div className="wi-rows">{state.rows.map((r, i) => <div className={'wi-row' + (row === i ? ' selected' : '')} key={i} onDragOver={e => e.preventDefault()} onDrop={e => drop(e, i, Infinity)}>
            <button className="wi-row-number" aria-label={'选择第 ' + (i + 1) + ' 行'} disabled={!editing || !allowedRow(i)} onClick={() => setRow(i)}>{String(i + 1).padStart(2, '0')}</button>
            <div className="wi-row-tiles">{r.tileIds.map((id, j) => <button key={id} className="wi-tile" draggable={editing && !co} onDragStart={e => e.dataTransfer.setData('text/plain', id)}
              onDragOver={e => e.preventDefault()} onDrop={e => { e.stopPropagation(); drop(e, i, j); }}
              disabled={!editing || (co && i !== state.turn)} title="点击移回词盘" onClick={() => act(s => moveTile(s, id, null))}>
              {byId.get(id)}<IsleMotif text={byId.get(id) || ''}/></button>)}
              {!r.tileIds.length && <span className="wi-placeholder">轻触词片填入此行</span>}</div>
            <small>{r.author === 'character' ? 'TA' : ''}</small>
          </div>)}</div>
          {!co && editing && <div className="wi-actions wi-order">
            <select aria-label="选择要排序的词片" value={selectedTile} onChange={e => setSelectedTile(e.target.value)}>
              <option value="">选择词片排序</option>
              {state.rows.flatMap((r, i) => r.tileIds.map((id, j) => <option key={id} value={id}>{i + 1}行 {j + 1} · {byId.get(id)}</option>))}
            </select>
            {[-1, 1].map(delta => <button key={delta} disabled={!selectedTile || !used.has(selectedTile)} onClick={() => act(s => {
              const i = s.rows.findIndex(r => r.tileIds.includes(selectedTile));
              const j = s.rows[i]?.tileIds.indexOf(selectedTile);
              if (i < 0 || j + delta < 0 || j + delta >= s.rows[i].tileIds.length) return s;
              return moveTile(s, selectedTile, i, j + delta);
            })}>{delta < 0 ? '向前' : '向后'}</button>)}
          </div>}
          <div className="wi-actions"><button disabled={!history.current.length || !editing} onClick={undo}><RotateCcw size={16}/> 撤销</button>
            {!co && <><button disabled={!editing || state.rows.length >= 6} onClick={() => act(s => setRowCount(s, s.rows.length + 1))}>增加一行</button>
              <button disabled={!editing || state.rows.length <= 4} onClick={() => act(s => setRowCount(s, s.rows.length - 1))}>减少一行</button></>}
          </div>
        </section>
        {co && state.status === 'draft' && <section className="wi-co"><h2>共作 · 第 {Math.min(state.turn + 1, 4)} 行</h2>
          {[0, 2].includes(state.turn) && <button onClick={confirmUser} disabled={!editing}>确认我的这一行</button>}
          {[1, 3].includes(state.turn) && !preview && <button disabled={busy} onClick={invite}>{busy ? 'TA 正在选词……' : '邀请 TA 写下一行'}</button>}
          {busy && <button onClick={cancelRequest}>取消请求</button>}
          {preview && <div className="wi-preview"><p>独立预览</p><p>{preview.ids.map(id => byId.get(id)).join('')}</p>
            <button onClick={accept}>确认这一行</button>
            <button onClick={invite}>重新邀请</button><button onClick={() => setPreview(null)}>取消预览</button></div>}
          <button disabled={busy || !!preview} onClick={() => act(s => change(s, { mode: 'free' }))}>转为自由创作</button>
          <p>每次邀请都会请求接口，可能产生费用。</p>
        </section>}
        {state.status === 'draft' && <section className="wi-pool" onDragOver={e => e.preventDefault()} onDrop={e => drop(e, null)}>
          <div className="wi-pool-head"><h2>潮边词石</h2><button disabled={!editing} onClick={() => act(reroll)}>重拾未锁词石</button></div>
          <p>点击插入选中的行，拖动可排序。锁定词片可保留到下次重抽。</p>
          <div className="wi-tiles">{state.tiles.filter(t => !used.has(t.id)).map(t => <div className="wi-chip" key={t.id}>
            <button className="wi-tile" disabled={!editing} draggable={editing} onDragStart={e => e.dataTransfer.setData('text/plain', t.id)} onClick={() => insert(t.id)}>{t.text}<IsleMotif text={t.text}/></button>
            <button className="wi-lock" aria-pressed={t.locked} aria-label={(t.locked ? '解锁' : '锁定') + t.text} disabled={!editing} onClick={() => act(s => toggleLock(s, t.id))}>{t.locked ? <Lock size={15}/> : <Unlock size={15}/>}</button>
          </div>)}</div>
          <form onSubmit={e => { e.preventDefault(); if (custom.trim()) { act(s => addCustom(s, custom)); setCustom(''); } }}>
            <input value={custom} maxLength={10} onChange={e => setCustom(e.target.value)} placeholder="自定义短词" aria-label="自定义短词"/><button disabled={!editing}>添入词盘</button></form>
        </section>}
        {!co && state.status === 'draft' && <section className="wi-challenge"><h2>文手挑战</h2>
          <select value={challengeKind} onChange={e => setChallengeKind(e.target.value)} aria-label="挑战类型"><option value="required">必用词</option><option value="forbidden">禁用词</option></select>
          <input value={challengeWords} onChange={e => setChallengeWords(e.target.value)} placeholder="三个词，用空格分隔" aria-label="三个挑战词"/>
          <button disabled={!editing} onClick={() => { const words = challengeWords.trim().split(/\s+/); if (words.length !== 3 || new Set(words).size !== 3) { setError('请输入三个不同的词。'); return; } act(s => change(s, { challenge: { kind: challengeKind, words } })); }}>设置挑战</button>
          {checks && <><p>{checks.map(c => c.word + (c.pass ? ' 已满足' : ' 未满足')).join(' · ')}</p><button onClick={() => act(s => change(s, { challenge: null }))}>移除挑战</button></>}
        </section>}
        <section className="wi-actions wi-finish">
          {state.status === 'draft' ? <>
            {!co && scope && <button disabled={!editing} onClick={() => {
              if (state.rows.some(r => r.tileIds.length)) { setError('共作请从空白草稿开始。'); return; }
              setRow(0); act(s => change(s, { mode: 'co', turn: 0, rows: Array.from({ length: 4 }, () => ({ tileIds: [], author: 'user' })) }));
            }}>开启共作</button>}
            <button className="wi-primary" disabled={!editing} onClick={finish}>完成并收藏</button>
          </> : <>
            <label><input type="checkbox" checked={decorate} onChange={e => setDecorate(e.target.checked)}/> 诗笺微插画</label>
            <button onClick={() => exportText(state)}><Download size={17}/> 文本</button>
            <button onClick={() => exportPng(state, decorate).catch(e => setError(e.message))}><Download size={17}/> PNG</button>
            {scope && <button disabled={state.sent} onClick={send}><Send size={17}/> {state.sent ? '已回传' : '回传聊天'}</button>}
          </>}
        </section>
      </div>}
      </>}
    </main>
  </section>;
}
