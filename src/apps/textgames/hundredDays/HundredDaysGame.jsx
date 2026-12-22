import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Hammer, Home, Map, MessageSquare, Search, Download } from 'lucide-react';
import { listCharactersForPicker } from '../textGameSharedService';
import { listRadioChats } from '../moonlightRadio/moonlightRadioResult';
import { ACTION_NAMES, CHAPTERS, actorFor, availableActions, townView } from './townEngine';
import { commitTown, confirmTownAction, confirmTownEpilogue, finalizeTownEpilogue, finishTownExport, getTown, listTowns, startTown, writeTownResult } from './townStorage';
import TownAiDraft from './TownAiDraft';
import TownMap from './TownMap';
import letterArt from './assets/event-letter.svg';
import { TownChronicle, TownJournal } from './TownJournal';
import { exportTownImage } from './townExport';
import './town.css';

const icons = { build: Home, repair: Hammer, explore: Search, discuss: MessageSquare };
const terrains = [['lake','湖畔'],['woodland','林间湖畔'],['meadow','草甸湖畔']];

export default function HundredDaysGame({ onExitToHall }) {
  const [screen, setScreen] = useState('characters');
  const [characters, setCharacters] = useState([]);
  const [character, setCharacter] = useState(null);
  const [chats, setChats] = useState([]);
  const [chat, setChat] = useState(null);
  const [saves, setSaves] = useState([]);
  const [world, setWorld] = useState(null);
  const [name, setName] = useState('');
  const [terrain, setTerrain] = useState('lake');
  const [actionId, setActionId] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [chronicle, setChronicle] = useState(false);
  const [epiloguePending, setEpiloguePending] = useState(false);

  useEffect(() => {
    let active = true;
    listCharactersForPicker().then(rows => { if (active) setCharacters(rows); })
      .catch(() => { if (active) setError('角色列表读取失败，请重新打开大厅。'); });
    return () => { active = false; };
  }, []);

  async function run(fn) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await fn(); } catch (e) { setError(e.message || '操作失败，请重试。'); }
    finally { lock.current = false; setBusy(false); }
  }
  function showWorld(next) {
    setWorld(next); setActionId(''); setDraft(''); setChronicle(false); setScreen('game');
  }
  async function chooseCharacter(c) {
    setCharacter(c); setScreen('chats');
    await run(async () => setChats(await listRadioChats(c.id)));
  }
  async function chooseChat(c) {
    setChat(c); setScreen('saves');
    await run(async () => setSaves(await listTowns(c.id, character.id)));
  }
  function back() {
    if (busy) return;
    setError('');
    if (screen === 'characters') onExitToHall();
    else if (screen === 'chats') setScreen('characters');
    else if (screen === 'saves' || screen === 'new') setScreen('chats');
    else if (screen === 'game') {
      if (chronicle) setChronicle(false);
      else run(async () => { setSaves(await listTowns(chat.id, character.id)); setScreen('saves'); });
    }
  }
  const view = world && townView(world);
  const actions = world ? availableActions(world) : [];
  const selected = actions.find(a => a.id === actionId);
  function submitUser() {
    if (!selected) return;
    run(async () => showWorld(await commitTown(world.id, world.turn,
      { actor: 'user', actionId, text: draft })));
  }
  async function confirmDraft(record, kind) {
    if (lock.current) throw new Error('操作正在进行，请稍后重试。');
    lock.current = true; setBusy(true);
    try {
      if (kind === 'action') showWorld(await confirmTownAction(world.id, world.turn, record.version));
      else setWorld(await confirmTownEpilogue(world.id, world.turn, record.version, world.epilogue));
    } finally { lock.current = false; setBusy(false); }
  }
  const currentEvent = view?.event;
  return <main className="town-app">
    <header className="town-header"><button type="button" className="town-back" onClick={back} disabled={busy} aria-label="返回"><ArrowLeft size={19}/></button>
      <div><small>A HUNDRED DAYS IN OUR TOWN</small><strong>一百天的小镇</strong></div>
    </header>
    {error && <p className="town-error" role="alert">{error}</p>}
    {screen === 'characters' && <section className="town-panel"><h1>选择共建者</h1><p>选择一位 Char，一起留下小镇的百日故事。</p>
      {characters.map(c=><button className="town-list-button" key={c.id} disabled={busy} onClick={()=>chooseCharacter(c)}>{c.name}<span>继续</span></button>)}
      {!characters.length && <p>暂无角色，或角色列表正在读取。</p>}</section>}
    {screen === 'chats' && <section className="town-panel"><h1>选择聊天窗</h1><p>搭档 · {character?.name}。小镇存档与所选聊天窗绑定。</p>
      {chats.map(c=><button className="town-list-button" key={c.id} disabled={busy} onClick={()=>chooseChat(c)}>{c.title || character?.name + '的聊天窗'}<span>#{c.id}</span></button>)}
      {!chats.length && <p>请先为这个角色建立聊天窗。</p>}</section>}
    {screen === 'saves' && <section className="town-panel"><h1>小镇档案</h1><p>搭档 · {character?.name}</p>
      {saves.map(w=><button className="town-list-button" disabled={busy} key={w.id} onClick={()=>run(async()=>showWorld(await getTown(w.id)))}>
        {w.name}<span>{w.phase==='finished'?'查看镇志':'第 '+w.turn*5+' 天'}</span></button>)}
      <button className="town-primary" disabled={busy} onClick={()=>{setName('');setTerrain('lake');setScreen('new');}}>开一座新镇</button>
    </section>}
    {screen === 'new' && <section className="town-panel"><h1>为小镇命名</h1>
      <label>小镇名称<input maxLength={24} value={name} onChange={e=>setName(e.target.value)} placeholder="写下小镇的名字"/></label>
      <h3>初始地貌</h3><div className="town-options">{terrains.map(([id,label])=><button key={id} aria-pressed={terrain===id} onClick={()=>setTerrain(id)}>{label}</button>)}</div>
      <button className="town-primary" disabled={busy || !name.trim()} onClick={()=>run(async()=>showWorld(await startTown({name,terrain,characterId:character.id,chatId:chat.id})))}>开始百日</button>
    </section>}
    {screen === 'game' && world && (chronicle ? <section className="town-panel">
      <TownChronicle world={world}/>
      <div className="town-chronicle-map"><TownMap world={world}/></div>
      {!world.epilogueFinalized && !world.summarySent && <TownAiDraft key={world.id + ':epilogue'} world={world} character={character} kind="epilogue"
        onConfirm={record=>confirmDraft(record, 'epilogue')} onPendingChange={setEpiloguePending}/>}
      <div className="town-options"><button disabled={busy || !world.epilogue || epiloguePending} onClick={()=>run(async()=>{
        const { world: locked, token } = await finalizeTownEpilogue(world.id, world.epilogue);
        try { await exportTownImage(locked); }
        catch (error) { setWorld(await finishTownExport(world.id, token, world.epilogue, false)); throw error; }
        setWorld(await finishTownExport(world.id, token, world.epilogue, true));
      })}><Download size={16}/>导出长图</button>
      {!world.summarySent && <button disabled={busy || !world.epilogue || epiloguePending} onClick={()=>run(async()=>{await writeTownResult(world.id);setWorld(await getTown(world.id));})}>写回聊天窗</button>}
      {world.summarySent && <span>已写回聊天窗</span>}</div>

      <button className="town-secondary" onClick={()=>setChronicle(false)}>返回地图</button>
    </section> : <div className="town-game">
      <div className="town-name"><h1>{world.name}</h1><span>与 {character?.name} 共建</span></div>
      <TownMap world={world}/>
      <div className="town-day"><strong>第 {view.day} 天</strong><span>第 {Math.floor((world.turn-1)/5)+1} 章 · {CHAPTERS[Math.floor((world.turn-1)/5)]}</span></div>
      {world.phase==='playing' ? <>
        <section className={"town-event" + ([6,11,16].includes(world.turn) ? " town-chapter-turn" : "")}><small>今日事件</small><h2>{currentEvent?.title}</h2><p>{currentEvent?.text}</p>{currentEvent?.id.includes('letter') && <img className="town-event-art" src={letterArt} alt=""/>}</section>
        <section className="town-actions"><h3>{actorFor(world)==='user'?'轮到你行动':'轮到 Char 行动'}</h3>
          {actorFor(world)==='user' ? <>
            <div className="town-options">{Object.entries(ACTION_NAMES).map(([type,label])=>{
              const Icon=icons[type];return <button key={type} disabled={busy || !actions.some(a=>a.type===type)} aria-pressed={selected?.type===type}
                onClick={()=>setActionId(actions.find(a=>a.type===type)?.id||'')}><Icon size={18}/>{label}</button>;
            })}</div>
            {selected && <div className="town-compose">
              <label>行动地点或内容<select value={actionId} onChange={e=>setActionId(e.target.value)}>
                {actions.filter(a=>a.type===selected.type).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
              </select></label>
              <label>补充想法（选填）<textarea maxLength={200} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="写下简短的行动描述"/></label>
              <button className="town-primary" disabled={busy} onClick={submitUser}>确认行动</button>
            </div>}
          </> : <><p>Char 会根据角色设定和当前小镇独立提出行动，确认后才推进回合。</p>
            <TownAiDraft key={world.id + ':' + world.turn} world={world} character={character} kind="action"
              onConfirm={record=>confirmDraft(record, 'action')}/></>}
        </section>
      </> : <section className="town-event"><small>第一百天</small><h2>百日已记下</h2><p>打开镇志，回看两人的选择与留给未来的计划。</p>
        <button className="town-primary" onClick={()=>setChronicle(true)}><BookOpen size={17}/>打开我们的小镇志</button></section>}
      <TownJournal world={world}/>
      <button className="town-secondary" onClick={back} disabled={busy}><Map size={16}/>保存并返回档案</button>
    </div>)}
  </main>;
}
