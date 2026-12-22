import React, { useCallback, useEffect, useRef, useState } from 'react';
import { listCharactersForPicker } from '../textGameSharedService';
import { createRadioGame, remaining, validateClue, submitClue, guessCard, endListening } from './moonlightRadioEngine.js';
import { requestRadioAction } from './moonlightRadioAi';
import RadioSignal from './RadioSignal';
import { openRadioSession, saveRadioSession } from './moonlightRadioStore';
import RadioHelpDialog from './RadioHelpDialog';
import RadioChatPicker from './RadioChatPicker';
import { CircleHelp, AlertCircle, RotateCcw, Radio, MessageSquareText } from 'lucide-react';
import { listRadioChats, writeRadioResult } from './moonlightRadioResult';
import { useGameAiDraft } from '../useGameAiDraft';
import '../textGameShared.css';
import './moonlightRadio.css';

// 仅在当前应用运行期间保留对局。返回大厅再进入同一角色可继续。
const sessions = new Map();

export default function MoonlightRadioGame({ onExitToHall }) {
  const [characters, setCharacters] = useState(null);
  const [character, setCharacter] = useState(null);
  const [pendingCharacter, setPendingCharacter] = useState(null);
  const [chatChoices, setChatChoices] = useState(null);
  const selectionVersion = useRef(0);
  const [game, setGame] = useState(null);
  const [draft, setDraft] = useState('');
  const [count, setCount] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [writeStatus, setWriteStatus] = useState('');
  const [writeAttempt, setWriteAttempt] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const autoStep = useRef(null);
  const locked = useRef(false);
  const mounted = useRef(true);
  const aiDraft = useGameAiDraft();

  useEffect(() => {
    mounted.current = true;
    listCharactersForPicker().then(list => { if (mounted.current) setCharacters(list); })
      .catch(() => { if (mounted.current) { setCharacters([]); setError('角色列表读取失败。'); } });
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!character || !game || !['won', 'ended'].includes(game.phase)) {
      setWriteStatus('');
      return;
    }
    let cancelled = false;
    setWriteStatus('saving');
    writeRadioResult(character.id, game).then(() => {
      if (!cancelled) setWriteStatus('saved');
    }).catch(() => {
      if (!cancelled) setWriteStatus('failed');
    });
    return () => { cancelled = true; };
  }, [character, game, writeAttempt]);
  const commit = async (next, characterLine = '') => {
    if (!character || !game) return;
    try {
      const updated = await saveRadioSession(game, { ...next, characterLine });
      sessions.set(updated.chatId, updated);
      if (mounted.current) { setGame(updated); setError(''); }
      return true;
    } catch (err) { if (mounted.current) setError(err.message); return false; }
  };
  const openChat = async (item, chat) => {
    try {
      const next = await openRadioSession(chat, item);
      if (!mounted.current) return;
      sessions.set(chat.id, next);
      setCharacter(item); setPendingCharacter(null); setGame(next);
      setError(''); setDraft(''); setCount(1);
    } catch (err) { if (mounted.current) setError(err.message); }
  };
  const pick = async item => {
    const version = ++selectionVersion.current;
    setPendingCharacter(item);
    setChatChoices(null);
    setError('');
    try {
      const chats = await listRadioChats(item.id);
      if (!mounted.current || version !== selectionVersion.current) return;
      setChatChoices(chats);
      if (chats.length === 1) openChat(item, chats[0]);
    } catch {
      if (mounted.current && version === selectionVersion.current) {
        setChatChoices([]);
        setError('聊天窗读取失败，请返回后重试。');
      }
    }
  };
  const restart = () => {
    if (locked.current) return;
    commit({ ...createRadioGame(), chatId: game.chatId, chatTitle: game.chatTitle, characterId: character.id });
    setDraft('');
    setCount(1);
  };
  const sendClue = event => {
    event.preventDefault();
    if (locked.current || !game) return;
    const problem = validateClue(draft, game.words);
    if (problem) { setError(problem); return; }
    const next = submitClue(game, draft, count);
    if (next === game) return;
    commit(next);
    setDraft('');
    setCount(1);
  };
  const actAsCharacter = () => aiDraft.generate(signal =>
    requestRadioAction(game.chatId, game, character, signal));
  const confirmCharacter = async () => {
    if (locked.current || !aiDraft.candidate || !game) return;
    locked.current = true;
    setBusy(true);
    try {
      const action = aiDraft.candidate;
      const next = game.phase === 'clue' ? submitClue(game, action.clue, action.count)
        : action.end ? endListening(game) : guessCard(game, action.id);
      if (await commit(next, action.line)) aiDraft.clear();
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const finished = game && ['won', 'ended'].includes(game.phase);
  const userClue = game?.phase === 'clue' && game.host === 'user';
  const userGuess = game?.phase === 'guess' && game.host === 'char';
  const needsAi = game && !finished && !userClue && !userGuess;

  useEffect(() => {
    if (!needsAi || !character || busy || autoStep.current === game) return;
    autoStep.current = game;
    actAsCharacter();
  }, [game, character, needsAi, busy]);
  return <div className="radio-screen">
    <button className="radio-back" type="button" onClick={onExitToHall}>返回大厅</button>
    <header className="radio-head">
      <p>MOONLIGHT RADIO</p>
      <div className="radio-head-title">
        <h2>月光电台</h2>
        <button className="radio-help-button" type="button" aria-label="打开帮助手册"
          title="帮助手册" onClick={() => setHelpOpen(true)}><CircleHelp size={21} /></button>
      </div>
      <span>交换暗号，点亮四张目标词卡</span>
      <RadioSignal active={busy} />
    </header>
    {!character && pendingCharacter ? <RadioChatPicker
      character={pendingCharacter} chats={chatChoices} error={error} sessions={sessions}
      onSelect={chat => openChat(pendingCharacter, chat)}
      onRetry={() => pick(pendingCharacter)}
      onBack={() => {
        selectionVersion.current++;
        setPendingCharacter(null);
        setError('');
      }}
    /> : !character ? <>
      <h3>选择搭档</h3>
      {error && <p role="alert">{error}</p>}
      {characters === null ? <p>正在读取角色……</p> : !characters.length ? <p>还没有可用角色。</p> :
        <div className="tgh-shared-picker-grid">{characters.map(item =>
          <button key={item.id} className="tgh-shared-picker-item" onClick={() => pick(item)}>
            {item.avatar ? <img className="tgh-shared-picker-avatar" src={item.avatar} alt="" /> :
              <span className="tgh-shared-picker-avatar">{(item.name || '?').slice(0, 1)}</span>}
            <span>{item.name}</span>{[...sessions.values()].some(session => session.characterId === item.id) && <small>继续对局</small>}
          </button>)}</div>}
    </> : finished ? <section className="radio-result">
      <h3>{game.phase === 'won' ? '通关了' : '本次广播结束'}</h3>
      {game.characterLine && <p className="radio-character-line">{character.name}：“{game.characterLine}”</p>}
      <p>共 {game.round} 回合，点亮 {game.lit.length} / 4 张。</p>
      <p>目标词卡：{[...game.targets.char, ...game.targets.user].map(id => game.words[id]).join('、')}</p>
      {writeStatus === 'saving' && <p role="status">正在写回聊天窗……</p>}
      {writeStatus === 'saved' && <p role="status">已写回聊天窗</p>}
      {writeStatus === 'failed' && <p role="alert">聊天回传失败。<button onClick={() => setWriteAttempt(n => n + 1)}>重试回传</button></p>}
      <button onClick={restart} disabled={writeStatus !== 'saved'}>再开一局</button><button onClick={onExitToHall}>回大厅</button>
    </section> : <>
      <div className="radio-status"><strong>搭档 · {character.name}</strong>
        <span>词组 · {game.deckTitle || '街角夜色'}</span>
        <span>第 {game.round + 1} / 6 回合</span><span>已点亮 {game.lit.length} / 4</span>
      </div>
      <div className="radio-bound-chat">
        <MessageSquareText size={17} aria-hidden="true" />
        <div><small>已绑定聊天窗 · #{game.chatId}</small><strong>{game.chatTitle || character.name + '的聊天窗'}</strong></div>
      </div>
      <section className="radio-panel" aria-live="polite">
        <h3>{userClue ? '你在发信' : userGuess ? '你在收听' :
          game.phase === 'clue' ? '你在收听' : '你在发信'}</h3>
        <p>{userClue ? '给自己的剩余目标写一个暗号。' : userGuess ? '根据暗号选择词卡。' :
          game.phase === 'clue' ? character.name + ' 是主播，等待暗号。' : '等待搭档收听。'}</p>
        {userClue && <p className="radio-private">你的目标：{remaining(game, 'user').map(id => game.words[id]).join('、')}</p>}
        {game.phase === 'guess' && <p className="radio-clue">暗号 · {game.clue}　{game.allowance} 张</p>}
        {game.characterLine && <p className="radio-character-line">{character.name}：“{game.characterLine}”</p>}
        {game.notice && <p>{game.notice}</p>}
      </section>
      <div className="radio-board">{game.words.map((word, id) =>
        <button key={id} className={'radio-card' + (game.lit.includes(id) ? ' is-lit' : '')}
          disabled={!userGuess || game.lit.includes(id)} onClick={() => {
            if (!locked.current) commit(guessCard(game, id));
          }}>{word}{game.lit.includes(id) && <small>已点亮</small>}</button>
      )}</div>
      {userClue && <form className="radio-form" onSubmit={sendClue}>
        <label>短暗号<input value={draft} maxLength={24} onChange={e => setDraft(e.target.value)} placeholder="输入短词或短语" /></label>
        <label>提示张数<select value={count} onChange={e => setCount(Number(e.target.value))}>
          {Array.from({ length: Math.min(2, remaining(game, 'user').length) }, (_, i) =>
            <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select></label>
        <button type="submit">发送暗号</button>
      </form>}
      {userGuess && <button className="radio-action" onClick={() => commit(endListening(game))}>结束收听</button>}
      {needsAi && <div className="radio-draft">
        {aiDraft.busy && <div className="radio-connection" role="status">
          <Radio size={17} /> 正在接收搭档的信号……
        </div>}
        {aiDraft.error && <div className="radio-error" role="alert">
          <AlertCircle size={20} /><span>{aiDraft.error} 当前回合已保留。</span>
        </div>}
        {aiDraft.candidate && <div className="radio-draft-preview">
          <strong>待确认信号</strong>
          <p>{game.phase === 'clue'
            ? aiDraft.candidate.clue + ' · ' + aiDraft.candidate.count + ' 张'
            : aiDraft.candidate.end ? '结束收听' : '选择 · ' + game.words[aiDraft.candidate.id]}</p>
          <p>{aiDraft.candidate.line}</p>
        </div>}
        <div className="radio-draft-actions">
          {aiDraft.busy
            ? <button onClick={aiDraft.cancel}>取消生成</button>
            : <button className="radio-retry" disabled={busy} onClick={actAsCharacter}>
              <RotateCcw size={15} />{aiDraft.candidate ? '重新生成' : '重 roll 当前步骤'}
            </button>}
          {aiDraft.candidate && !aiDraft.busy && <>
            <button disabled={busy} onClick={confirmCharacter}>确认提交</button>
            <button disabled={busy} onClick={aiDraft.clear}>丢弃候选</button>
          </>}
        </div>
      </div>}
      {!needsAi && error && <div className="radio-error" role="alert">
        <AlertCircle size={18} /><p>{error}</p>
      </div>}
    </>}
    {helpOpen && <RadioHelpDialog onClose={closeHelp} />}
  </div>;
}
