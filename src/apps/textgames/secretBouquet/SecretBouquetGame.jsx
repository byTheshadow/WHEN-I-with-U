import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, Download, RotateCcw, Send } from 'lucide-react';
import { listCharactersForPicker } from '../textGameSharedService';
import { listBouquetChats, writeBouquetResult, fallbackLetter } from './bouquetStore.js';
import { CHAPTERS, CHAPTER_EN, FLOWER_BY_ID, TAGS, THEMES } from './bouquetData.js';
import { totals } from './bouquetEngine.js';
import { useBouquetGame } from './useBouquetGame.js';
import { Bouquet, FlowerCard } from './BouquetArt';
import BouquetDictionary from './BouquetDictionary';
import { exportBouquet } from './bouquetExport.js';
import './secretBouquet.css';

function Picker({ onSelect, onExit }) {
  const [characters, setCharacters] = useState(null), [character, setCharacter] = useState(null);
  const [chats, setChats] = useState(null), [error, setError] = useState('');
  const version = useRef(0);
  useEffect(() => {
    let active = true;
    listCharactersForPicker().then(rows => { if (active) setCharacters(rows); })
      .catch(() => { if (active) { setCharacters([]); setError('角色读取失败。'); } });
    return () => { active = false; version.current++; };
  }, []);
  async function pick(item) {
    const token = ++version.current;
    setCharacter(item); setChats(null); setError('');
    try { const rows = await listBouquetChats(item.id); if (token === version.current) setChats(rows); }
    catch { if (token === version.current) { setChats([]); setError('聊天窗读取失败。'); } }
  }
  return <section className="sb-picker">
    <button onClick={character ? () => { version.current++; setCharacter(null); setError(''); } : onExit}><ArrowLeft size={16}/> 返回</button>
    <div className="sb-kicker">Secret Bouquet</div><h1>秘密花束</h1>
    <p>在维多利亚花店交换十二轮花牌，猜读彼此的秘密主题。</p>
    {character ? <><h2>选择 {character.name} 的聊天窗</h2>
      {chats === null ? <p>正在读取……</p> : chats.length ? chats.map(chat =>
        <button className="sb-picker-option" key={chat.id} onClick={() => onSelect(character, chat)}>
          {chat.title || character.name + '的聊天窗'} <small>#{chat.id}</small>
        </button>) : <p>{error || '这个角色还没有聊天窗。请先在消息中建立聊天。'} <button onClick={() => pick(character)}>重试</button></p>}
    </> : <><h2>选择搭档</h2>{error && <p role="alert">{error}</p>}
      {characters === null ? <p>正在读取……</p> : characters.length ? characters.map(item =>
        <button className="sb-picker-option" key={item.id} onClick={() => pick(item)}>{item.name}</button>) : <p>还没有可用角色。</p>}
    </>}
  </section>;
}
function ChapterResults({ chapter, name }) {
  return <section className="sb-chapter-result">
    <h2>Chapter {chapter.chapter + 1} · {CHAPTERS[chapter.chapter]}</h2>
    <div className="sb-result-pair">{['char','user'].map(who => <div key={who}>
      <Bouquet ids={chapter.flowers[who]}/>
      <h3>{who === 'user' ? '我的花束' : name + ' 的花束'}</h3>
      <p>{THEMES[chapter.themes[who]].name} · {chapter.scores[who]} 分</p><small>{THEMES[chapter.themes[who]].tags.map(t => TAGS[t]).join(' ＋ ')}</small>
      <small>{chapter.flowers[who].map(id => FLOWER_BY_ID[id].name).join('、')}</small>
    </div>)}</div>
  </section>;
}
function Play({ character, chat, onExit }) {
  const api = useBouquetGame(chat.id, character.id);
  const { game, unlocked, loading, busy, error, needsChar } = api;
  const [dictionary, setDictionary] = useState(false);
  const [notice, setNotice] = useState(''), [actionBusy, setActionBusy] = useState(false);
  const actionLock = useRef(false);
  const letterAttempt = useRef('');
  useEffect(() => { setNotice(''); }, [game?.sessionId]);
  useEffect(() => {
    if (game?.phase !== 'finished' || game.letter || game.summarySent || busy) return;
    if (letterAttempt.current === game.sessionId) return;
    letterAttempt.current = game.sessionId;
    api.generateLetter();
  }, [game, busy]);
  const letter = game?.letter || '';
  async function auxiliary(fn) {
    if (actionLock.current) return;
    actionLock.current = true; setActionBusy(true); setNotice('');
    try { await fn(); } catch (e) { setNotice(e.message || '操作失败，请重试。'); }
    finally { actionLock.current = false; setActionBusy(false); }
  }
  const c = game?.current;
  const score = game && totals(game);
  const last = c?.history.at(-1);
  const userOffer = game?.phase === 'playing' && c.phase === 'offer' && c.giver === 'user';
  const userChoose = game?.phase === 'playing' && c.phase === 'choose' && c.giver === 'char';
  return <>
    <header className="sb-header">
      <button className="sb-back" onClick={onExit} aria-label="返回大厅"><ArrowLeft size={19}/></button>
      <div><div className="sb-kicker">Secret Bouquet</div><h1>秘密花束</h1></div>
      <button className="sb-book" onClick={() => setDictionary(true)} aria-label="打开花语辞典"><BookOpen size={20}/></button>
    </header>
    <main className="sb-main">
      {loading ? <p role="status">正在读取花束……</p> : !game ? <section className="sb-intro">
        <h2>与 {character.name} 开始一局</h2><p>每章抽取秘密主题。轮流展示一朵花，另一朵留待揭晓。符合标签的花每朵一分，两种标签都收集到再加一分。</p>
        <p>三章共十二轮。每章每人获得四朵花。</p>
        <button disabled={busy} onClick={api.start}>开始游戏</button>
      </section> : game.phase === 'playing' ? <>
        <div className="sb-chapter-bar">
          <span><i>Chapter {['I','II','III'][c.chapter]}</i> · {CHAPTERS[c.chapter]}</span>
          <span>第 {c.round + 1} / 4 轮</span>
        </div>
        <details className="sb-secret"><summary>秘密主题</summary>
          <p>{THEMES[c.themes.user].name} · {THEMES[c.themes.user].tags.map(t => TAGS[t]).join(' ＋ ')}</p>
          <small>对方主题将在本章结束时揭晓。</small>
        </details>
        <section className="sb-bunch-row"><div><h2>{character.name} 的花束</h2><small>已收集 {c.flowers.char.length} / 4</small></div>
          <Bouquet ids={c.flowers.char} small/></section>
        <section className="sb-exchange" aria-label="花牌交换">
          {last && <div className="sb-flight" key={c.chapter + ':' + last.round} aria-hidden="true">
            <img className={'sb-flight-' + last.receiver} src={FLOWER_BY_ID[last.selected].image} alt=""/>
            <img className={'sb-flight-' + last.giver} src={FLOWER_BY_ID[last.retained].image} alt=""/>
          </div>}
          {userOffer ? <>
            <p className="sb-instruction">选择一张明牌，另一张将暗置</p>
            <div className="sb-cards">{c.pending.pair.map(id => <button key={id} className="sb-card-button" disabled={busy} onClick={() => api.offer(id)}><FlowerCard id={id}/><span>展示此花</span></button>)}</div>
          </> : userChoose ? <>
            <p className="sb-instruction">选一朵花加入你的花束</p>
            <div className="sb-cards"><FlowerCard id={c.pending.face} label="明牌"/><FlowerCard back label="暗牌"/></div>
            <div className="sb-actions"><button disabled={busy} onClick={() => api.choose('face')}>选择明牌</button>
              <button disabled={busy} onClick={() => api.choose('hidden')}>选择暗牌</button></div>
          </> : <div className="sb-char-draft">
            <p className="sb-instruction">搭档行动草稿</p>
            {api.aiDraft.busy && <p role="status">正在生成花牌选择……</p>}
            {api.aiDraft.error && <p className="sb-error" role="alert">{api.aiDraft.error}</p>}
            {api.aiDraft.candidate && <div className="sb-draft-preview">
              {c.phase === 'offer'
                ? '展示明牌 · ' + FLOWER_BY_ID[api.aiDraft.candidate.face]?.name
                : '选择 · ' + (api.aiDraft.candidate.choice === 'face' ? '明牌' : '暗牌')}
              {api.aiDraft.candidate.line && <p>{api.aiDraft.candidate.line}</p>}
            </div>}
            <div className="sb-draft-actions">
              {api.aiDraft.busy
                ? <button onClick={api.aiDraft.cancel}>取消生成</button>
                : <button disabled={busy} onClick={api.charStep}><RotateCcw size={16}/>
                  {api.aiDraft.candidate ? '重新生成' : '重 roll 当前步骤'}</button>}
              {api.aiDraft.candidate && !api.aiDraft.busy && <>
                <button disabled={busy} onClick={api.confirmChar}>确认行动</button>
                <button disabled={busy} onClick={api.aiDraft.clear}>丢弃候选</button>
              </>}
            </div>
          </div>}
        </section>
        <section className="sb-bunch-row sb-own"><div><h2>我的花束</h2><small>已收集 {c.flowers.user.length} / 4</small></div>
          <Bouquet ids={c.flowers.user} small/></section>
        {last && <aside className="sb-log"><strong>游戏记录</strong><p>第 {last.round + 1} 轮 · {FLOWER_BY_ID[last.face].name} / {FLOWER_BY_ID[last.hidden].name} 已揭晓。{last.receiver === 'user' ? '你' : character.name} 拿走了{FLOWER_BY_ID[last.selected].name}。</p></aside>}
        {game.lastLine && <p className="sb-voice">{character.name} · “{game.lastLine}”</p>}
      </> : game.phase === 'reveal' ? <>
        <p className="sb-instruction">本章秘密已揭晓</p><ChapterResults chapter={game.chapters.at(-1)} name={character.name}/>
        <button className="sb-primary" disabled={busy} onClick={api.advance}>{game.chapters.length === 3 ? '查看全局花束' : '进入下一章'}</button>
      </> : <>
        <section className="sb-final"><p className="sb-kicker">The Bouquet</p><h2>{score.user === score.char ? '本局平局' : score.user > score.char ? '你赢得本局' : character.name + ' 赢得本局'}</h2>
          <p>你 {score.user} 分 · {character.name} {score.char} 分</p>
        </section>
        {game.chapters.map(chapter => <ChapterResults key={chapter.chapter} chapter={chapter} name={character.name}/>)}
        <section className="sb-letter"><h2>花语笺</h2><p>{letter || fallbackLetter(game)}</p>
          <button disabled={busy || actionBusy || game.summarySent} onClick={api.generateLetter}>{error && !letter ? '重 roll 花语笺' : letter ? '重新写笺' : '请搭档写一张花语笺'}</button>
        </section>
        <div className="sb-actions sb-final-actions">
          <button disabled={busy || actionBusy} onClick={() => auxiliary(() => exportBouquet(game))}><Download size={16}/> 导出花束</button>
          <button disabled={busy || actionBusy || !letter || game.summarySent} onClick={() => auxiliary(async () => { await writeBouquetResult(chat.id, character.id, game); await api.reload(); setNotice('已保存到聊天。'); })}><Send size={16}/> 保存到聊天</button>
          <button disabled={busy || actionBusy} onClick={api.start}><RotateCcw size={16}/> 再开一局</button>
        </div>
      </>}
      {error && <div className="sb-error" role="alert">{error} <button onClick={api.reload}>重新读取存档</button></div>}
      {notice && <p role="status">{notice}</p>}
      <p className="sb-footnote">分数仅评价本局配花策略。</p>
    </main>
    {dictionary && <BouquetDictionary unlocked={unlocked} onClose={() => setDictionary(false)}/>}
  </>;
}
export default function SecretBouquetGame({ onExitToHall }) {
  const [selection, setSelection] = useState(null);
  return <div className="sb-app">{selection
    ? <Play key={selection.chat.id + ':' + selection.character.id} {...selection} onExit={() => setSelection(null)}/>
    : <Picker onExit={onExitToHall} onSelect={(character, chat) => setSelection({ character, chat })}/>}</div>;
}
