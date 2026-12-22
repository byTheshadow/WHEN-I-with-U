import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Download, RotateCcw, Sparkles } from 'lucide-react';
import { listCharactersForPicker } from '../textGameSharedService';
import { listRadioChats } from '../moonlightRadio/moonlightRadioResult';
import { HALLS, createMuseum, currentHall, charRole, availableItems, openCabinets, display, place, continueHall, collectionSummary } from './museumEngine.js';
import { listMuseums, updateMuseum } from './museumStore.js';
import { generateMuseumCandidate } from './museumAi';
import MuseumSpecimen from './MuseumSpecimen';
import { exportMuseumCard } from './museumExport.js';
import './museum.css';

export default function ForgottenDreamsGame({ onExitToHall }) {
  const [characters, setCharacters] = useState([]);
  const [character, setCharacter] = useState(null);
  const [chats, setChats] = useState([]);
  const [chat, setChat] = useState(null);
  const [role, setRole] = useState('traveler');
  const [games, setGames] = useState([]);
  const [game, setGame] = useState(null);
  const [selection, setSelection] = useState([]);
  const [itemId, setItemId] = useState('');
  const [cabinetId, setCabinetId] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const generation = useRef(0);
  const selectionVersion = useRef(0);
  const controller = useRef(null);
  const lock = useRef(false);
  const current = useRef(null);
  const alive = useRef(true);
  const show = next => { current.current = next; if (alive.current) setGame(next); };
  const refresh = async () => { const rows = await listMuseums(); if (alive.current) setGames(rows.sort((a,b) => b.updatedAt-a.updatedAt)); };
  useEffect(() => {
    alive.current = true;
    listCharactersForPicker().then(setCharacters).catch(() => setError('角色读取失败。'));
    refresh().catch(() => setError('收藏记录读取失败。'));
    return () => {
      alive.current = false;
      selectionVersion.current++;
      generation.current++;
      controller.current?.abort();
    };
  }, []);
  const chooseCharacter = async c => {
    if (!c) return;
    const version = ++selectionVersion.current;
    setCharacter(c); setChat(null); setChats([]); setError('');
    try {
      const rows = (await listRadioChats(c.id)).filter(row => row.characterId === c.id);
      if (!alive.current || version !== selectionVersion.current) return;
      setChats(rows); if (rows.length === 1) setChat(rows[0]);
    }
    catch { if (alive.current && version === selectionVersion.current) setError('聊天窗读取失败，请重新选择角色。'); }
  };
  const save = async transform => {
    if (lock.current || !current.current) return;
    lock.current = true; setWorking(true); setError('');
    try { const g = current.current; show(await updateMuseum(g.id, g.revision, transform)); }
    catch (e) { setError(e.message); }
    finally { lock.current = false; if (alive.current) setWorking(false); }
  };
  const start = async () => {
    if (!character || !chat || chat.characterId !== character.id || lock.current) return;
    lock.current = true; setWorking(true); setError('');
    try {
      const fresh = { ...createMuseum(role), characterId: character.id, chatId: chat.id, characterName: character.name, chatTitle: chat.title };
      show(await updateMuseum(fresh.id, -1, () => fresh));
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setWorking(false); }
  };
  const reload = async () => {
    try { const rows = await listMuseums(); const next = rows.find(g => g.id === current.current?.id);
      if (next) show(next); setError(''); await refresh(); } catch (e) { setError(e.message); }
  };
  const generate = async (free = false) => {
    if (lock.current || !current.current) return;
    lock.current = true; setWorking(true); setError('');
    const requestVersion = ++generation.current;
    controller.current = new AbortController();
    let reserved;
    try {
      const g = current.current;
      const kind = g.phase;
      const token = globalThis.crypto?.randomUUID?.() || String(Math.random());
      reserved = await updateMuseum(g.id, g.revision, old => {
        if (old.pending && old.pending.expiresAt > Date.now()) throw new Error('另一个窗口正在生成，请稍后重试。');
        return { ...old, pending: { token, expiresAt: Date.now() + 60000 } };
      });
      show(reserved);
      const c = { id: reserved.characterId, name: reserved.characterName };
      const candidate = await generateMuseumCandidate(reserved.chatId, reserved, c, kind, free, controller.current.signal);
      if (requestVersion !== generation.current) return;
      const next = await updateMuseum(g.id, reserved.revision, old => {
        if (old.pending?.token !== token) throw new Error('生成已取消。');
        return { ...old, pending: null, draft: { kind, candidate } };
      });
      show(next);
    } catch (e) {
      if (requestVersion !== generation.current) return;
      if (reserved) {
        try { show(await updateMuseum(reserved.id, reserved.revision, old => ({ ...old, pending: null }))); } catch {}
      }
      setError(e.message || '生成失败，原草稿已保留。');
    } finally { if (requestVersion === generation.current) { lock.current = false; if (alive.current) setWorking(false); } }
  };
  const cancel = async () => {
    // 取消后旧请求的版本检查会拒绝迟到结果。
    const g = current.current;
    if (!g?.pending) return;
    try {
      show(await updateMuseum(g.id, g.revision, old => ({ ...old, pending: null })));
      generation.current++; controller.current?.abort(); lock.current = false; setWorking(false);
    }
    catch (e) { setError(e.message); }
  };
  const confirm = () => save(old => {
    if (!old.draft || old.pending || old.draft.kind !== old.phase) throw new Error('草稿已失效，请刷新。');
    const { candidate } = old.draft;
    if (old.phase === 'poem') return { ...old, poem: candidate.lines, freePoem: candidate.free, confirmed: true, phase: 'collection', draft: null };
    return old.phase === 'display' ? display(old, candidate.items) : place(old, candidate);
  });
  const back = async () => { show(null); setSelection([]); setItemId(''); setCabinetId(''); await refresh(); };
  const h = game && currentHall(game);
  const userTurn = game && ((game.phase === 'display' && game.userRole === 'curator') || (game.phase === 'place' && game.userRole === 'traveler'));
  const aiTurn = game && (game.phase === 'poem' || (['display','place'].includes(game.phase) && !userTurn));
  const itemName = id => h?.items.find(i => i.id === id)?.name || id;
  const openOld = row => { show(row); setError(''); };
  return <main className="museum-page">
    <button className="museum-back" onClick={game ? back : onExitToHall}><ArrowLeft size={16}/> {game ? '返回收藏列表' : '返回大厅'}</button>
    <header className="museum-heading"><small>THE MUSEUM OF FORGOTTEN DREAMS</small><h1>失落的梦境博物馆</h1><p>修复遗失的记忆，收藏共同的诗。</p></header>
    {error && <div className="museum-notice" role="alert">{error} <button onClick={reload}>刷新状态</button></div>}
    {!game ? <>
      <section className="museum-section"><h2>开启梦境</h2><label>选择搭档<select value={character?.id || ''} onChange={e => chooseCharacter(characters.find(c => String(c.id) === e.target.value))}>
        <option value="" disabled>请选择角色</option>{characters.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      {character && <label>绑定聊天窗<select value={chat?.id || ''} onChange={e => setChat(chats.find(c => String(c.id) === e.target.value))}>
        <option value="" disabled>请选择窗口</option>{chats.map(c => <option key={c.id} value={c.id}>{c.title || '聊天窗'} · #{c.id}</option>)}
      </select></label>}
      <label>你的身份<select value={role} onChange={e => setRole(e.target.value)}><option value="traveler">梦旅人</option><option value="curator">梦境馆员</option></select></label>
      <p>{role === 'traveler' ? '你看到展柜条件，从搭档展示的展品中选择。' : '你掌握展品，每轮展示两件供搭档选择。'}</p>
      <button className="museum-primary" disabled={!chat || working} onClick={start}>进入博物馆</button></section>
      <section className="museum-section"><h2><BookOpen size={18}/> 本地收藏</h2>
        {games.length ? games.map(g => <button className="museum-list-row" key={g.id} onClick={() => openOld(g)}>{g.characterName} · {g.phase === 'collection' ? '收藏册' : '未完成'} · {new Date(g.updatedAt).toLocaleDateString()}</button>) : <p>还没有收藏记录。</p>}
      </section>
    </> : game.phase === 'collection' ? <section className="museum-section">
      <h2>我们的梦境收藏册</h2><div className="museum-poem">{game.poem?.map((l,i) => <div key={i}>{l}</div>)}</div>
      {collectionSummary(game).map(hall => <p key={hall.title}>{hall.title} · {hall.items.map(i => i.name).join('、') || '留有空缺'}</p>)}
      <button onClick={() => exportMuseumCard(game)}><Download size={16}/> 导出诗卡</button>
      <button onClick={() => exportMuseumCard(game, true)}><Download size={16}/> 导出收藏册</button>
      <p>收藏册已保存在本地。</p>
      <button onClick={async () => {
        try { const { writeMuseumResult } = await import('./museumResult'); await writeMuseumResult(game);
          await save(old => ({ ...old, written: true })); } catch (e) { setError(e.message); }
      }} disabled={game.written || working}>{game.written ? '已回传聊天' : '确认回传聊天窗'}</button>
      <button onClick={back}>返回收藏列表</button>
    </section> : <>
      <div className="museum-progress">{HALLS.map((hall,i) => <span key={i} className={i === game.hallIndex ? 'current' : ''}>{i+1} · {hall.title}</span>)}</div>
      <section className="museum-section"><small>{HALLS[game.hallIndex].theme} · 第 {h.rounds + 1} 轮 · {game.userRole === 'traveler' ? '梦旅人' : '馆员'}</small>
      <h2>{HALLS[game.hallIndex].title}</h2>
      {game.feedback && <p>{game.feedback}</p>}
      <div className="museum-cabinets">{h.cabinets.map(c => {
        const item = h.items.find(i => i.id === h.placed[c.id]);
        return <div className="museum-cabinet" key={c.id}><MuseumSpecimen item={item}/>
          <small>{item ? item.name : game.userRole === 'traveler' ? c.attribute : '空缺展柜'}</small>
        </div>;
      })}</div>
      {['display','place'].includes(game.phase) && <>
        <h3>{game.phase === 'display' ? '馆员展品' : '本轮展示'}</h3>
        <div className="museum-items">{(game.phase === 'display' ? (game.userRole === 'curator' ? availableItems(h) : []) : h.items.filter(i => h.shown.includes(i.id))).map(i =>
          <button className={selection.includes(i.id) || itemId === i.id ? 'chosen' : ''} key={i.id} disabled={!userTurn}
            aria-pressed={selection.includes(i.id) || itemId === i.id}
            onClick={() => game.phase === 'display' ? setSelection(s => s.includes(i.id) ? s.filter(x => x !== i.id) : [...s.slice(-1), i.id]) : setItemId(i.id)}>
            <MuseumSpecimen item={i}/><strong>{i.name}</strong>
            {(selection.includes(i.id) || itemId === i.id) && <small>✓ 已选择</small>}
            {game.userRole === 'curator' && <small>{i.attribute}</small>}
          </button>)}</div>
      </>}
      {userTurn && game.phase === 'display' && <button disabled={selection.length !== 2 || working} onClick={() => { save(old => display(old, selection)); setSelection([]); }}>展示两件</button>}
      {userTurn && game.phase === 'place' && <>
        <label>放入展柜<select value={cabinetId} onChange={e => setCabinetId(e.target.value)}><option value="">选择空缺展柜</option>
          {openCabinets(h).map(c => <option key={c.id} value={c.id}>{c.attribute}</option>)}</select></label>
        <button disabled={!itemId || !cabinetId || working} onClick={() => { save(old => place(old, { itemId, cabinetId })); setItemId(''); setCabinetId(''); }}>尝试放入</button>
        <button onClick={() => save(old => place(old, { skip: true }))}>跳过</button>
      </>}
      {['hallDone','repair'].includes(game.phase) && <>
        {h.hint && <p>提示 · {h.hint}</p>}
        {game.phase === 'repair' && <><button disabled={h.hintUsed} onClick={() => save(old => continueHall(old, 'hint'))}>查看一次提示</button>
          {!h.extended && <button onClick={() => save(old => continueHall(old, 'continue'))}>继续修补</button>}</>}
        <button onClick={() => save(old => continueHall(old, 'leave'))}>进入下一阶段</button>
      </>}
      {aiTurn && <div className="museum-draft">
        <h3><Sparkles size={16}/> {game.phase === 'poem' ? '结局诗歌' : '搭档行动候选'}</h3>
        {game.draft && <><p>{game.draft.candidate.line}</p>
          {game.draft.candidate.items?.map(id => <span key={id}>{itemName(id)}　</span>)}
          {game.draft.candidate.itemId && <p>{itemName(game.draft.candidate.itemId)} → {game.draft.candidate.cabinetId}</p>}
          {game.draft.candidate.skip && <p>跳过本轮</p>}
          {game.draft.candidate.lines?.map((l,i) => <div key={i}>{l}</div>)}</>}
        <button disabled={working} onClick={() => generate()}><RotateCcw size={15}/> {game.draft ? '重新生成' : '生成候选'}</button>
        {game.phase === 'poem' && <button disabled={working} onClick={() => generate(true)}>生成普通四行诗</button>}
        {game.pending && <button onClick={cancel}>取消生成 / 解锁</button>}
        {game.draft && <button disabled={working} onClick={confirm}>确认提交</button>}
      </div>}
      </section>
      <button onClick={reload}>刷新对局状态</button>
    </>}
  </main>;
}
