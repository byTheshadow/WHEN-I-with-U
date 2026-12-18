import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Download, X } from 'lucide-react';
import { listChristmasChats } from '../christmas/christmasService';
import { useCharacterTreeSeason } from './characterTreeSeason';
import { extractCharacterTreeWords, getCharacterTree, saveCharacterTree, getCharacterTreeQuote, generateCharacterHang, updateCharacterTreeHang } from './characterTreeService';
import CharacterTreeExport from './CharacterTreeExport';
import './character-tree.css';

function makeRows(data) {
  const common = new Set(data.shared);
  const words = [...new Set([...data.userWords, ...data.charWords])].map(word => ({
    word, side: common.has(word) ? 'shared' : data.userWords.includes(word) ? 'user' : 'char'
  }));
  const rows = Array.from({ length: 7 }, () => []);
  const widths = Array(7).fill(0);
  words.sort((a,b) => Number(b.side === 'shared') - Number(a.side === 'shared') || a.word.length - b.word.length);
  words.forEach(item => {
    const width = [...item.word].length + 1;
    const order = item.side === 'shared' ? [3,2,4,1,5,6] : [1,2,3,4,5,6];
    const row = order.find(r => widths[r] + width <= 3 + r * 2.4) ?? 6;
    rows[row].push(item); widths[row] += width;
  });
  return rows.map((row, r) => {
    const shared = row.filter(x => x.side === 'shared');
    const rest = row.filter(x => x.side !== 'shared');
    rest.splice(Math.floor(rest.length / 2), 0, ...shared);
    rest.push({word: ['✦','⋆','✧'][r % 3], side:'light'});
    return rest.map((item, i) => ({...item, key: r + '-' + i}));
  });
}

export default function CharacterTreePage({onBackHub}) {
  const available = useCharacterTreeSeason();
  const [rooms, setRooms] = useState([]);
  const [roomId, setRoomId] = useState('');
  const [tree, setTree] = useState(null);
  const [word, setWord] = useState(null);
  const [quote, setQuote] = useState(null);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const quoteRequest = useRef(0);
  const room = rooms.find(x => String(x.chat.id) === roomId);
  const palette = room ? ['cranberry', 'pine', 'midnight'][Math.abs(Number(room.chat.id) || 0) % 3] : 'cranberry';
  const identity = room ? {chatId: room.chat.id, characterId: room.character.id, eventYear: new Date().getFullYear()} : null;

  useEffect(() => {
    if (!available) return;
    let live = true;
    listChristmasChats().then(items => {
      if (live) { setRooms(items); setRoomId(items.length ? String(items[0].chat.id) : ''); }
    }).catch(() => live && setError('聊天室读取失败，请重新打开页面。'));
    return () => { live = false; };
  }, [available]);

  useEffect(() => {
    const token = ++request.current;
    ++quoteRequest.current;
    setTree(null); setWord(null); setQuote(null); setEditing(false); setExporting(false);
    setAsking(false); setError(''); setBusy(false);
    if (!identity || !available) return;
    setBusy(true);
    const load = async () => {
      let data = await getCharacterTree(identity);
      if (!data) {
        const extracted = await extractCharacterTreeWords({...identity, limit: 6});
        data = await saveCharacterTree(identity, {...extracted, rows: makeRows(extracted), userHang:'', charHang:''});
      }
      if (token === request.current) setTree(data);
    };
    load().catch(() => token === request.current && setError('树暂时无法打开，请切换聊天室后重试。'))
      .finally(() => token === request.current && setBusy(false));
    return () => { ++request.current; ++quoteRequest.current; };
  }, [roomId, available]); 

  async function showWord(item) {
    const token = ++quoteRequest.current;
    setWord(item.word); setQuote(undefined);
    const sources = [...(tree.sources?.user || []), ...(tree.sources?.char || [])].filter(x => x.word === item.word);
    const ids = [...new Set(sources.flatMap(source => (source.messageIds || []).slice(0, 2)))];
    try {
      const quotes = await Promise.all(ids.map(id => getCharacterTreeQuote(id, identity)));
      if (token === quoteRequest.current) setQuote(quotes.filter(q => q && q.text.toLowerCase().includes(item.word.toLowerCase())));
    } catch { if (token === quoteRequest.current) setQuote([]); }
  }
  async function persist(patch, token = request.current) {
    const next = await updateCharacterTreeHang(identity, patch);
    if (token === request.current) setTree(current => current ? {...current, ...patch} : next);
  }
  async function saveUser() {
    if (!draft.trim()) return;
    const token = request.current;
    try { await persist({userHang: draft.trim()}, token); if (token === request.current) setEditing(false); }
    catch { setError('挂词保存失败，请重试。'); }
  }
  async function ask() {
    if (asking) return;
    const token = request.current;
    setAsking(true); setError('');
    try {
      const value = await generateCharacterHang({...identity, userHang: tree.userHang, treeWords: [...tree.userWords, ...tree.charWords]});
      if (token === request.current) await persist({charHang:value}, token);
    } catch { if (token === request.current) setError('TA 暂时没有挂好，可以再试一次。'); }
    finally { if (token === request.current) setAsking(false); }
  }
  if (!available) return <main className="character-tree-app"><p>字符圣诞树活动已结束。</p><button onClick={onBackHub}>返回主页</button></main>;
  return <main className="character-tree-app">
    <header className="character-tree-topbar"><button onClick={onBackHub} aria-label="返回主页"><ArrowLeft size={17}/></button><span>字符圣诞树</span><span>十二月</span></header>
    <section className="character-tree-intro"><p className="character-tree-kicker">WINTER KEEPSAKE</p><h1>把我们说过的话，挂成一棵树。</h1>
      <p>选择一个聊天室，留住最近十四天的常用词。</p>
      {rooms.length > 0 && <select aria-label="选择聊天室" value={roomId} onChange={e => setRoomId(e.target.value)}>{rooms.map(({chat,character}) => <option key={chat.id} value={chat.id}>{character.name} · {chat.title || '聊天窗口'} · {chat.id}</option>)}</select>}
    </section>
    {!rooms.length && !error && <p className="character-tree-card__foot">暂无可选择的聊天室。</p>}
    {busy && <p className="character-tree-card__foot">正在打开圣诞树……</p>}
    {error && <p role="alert">{error}</p>}
    {tree && <>
      <section className="character-tree-card tree-keepsake" data-palette={palette}>
        <div className="tree-keepsake__edition"><span>CHRISTMAS COLLECTION</span><span>{identity.eventYear}</span></div>
        <div className="character-tree__top">✦ Merry Christmas ✦</div>
        <div className="tree-keepsake__rule" aria-hidden="true"><span>·</span></div>
        <div className={'character-tree' + (word ? ' has-focus' : '')}>{tree.rows.map((row,i) => <div key={i} className={'tree-row' + (row.some(x => x.word === word) ? ' is-active' : '')} style={{animationDelay: (6-i)*0.12+'s'}}>
          {row.map(item => item.side === 'light' ? <span key={item.key} className="tree-light">{item.word}</span> : <button key={item.key} className={'tree-word tree-word--'+item.side} onClick={() => showWord(item)}>{item.word}</button>)}
        </div>)}<div className="character-tree__trunk"/></div>
        {(tree.userHang || tree.charHang) && <div className="tree-hang-slots">
          {tree.userHang && <span className="hang-slot">{tree.userHang}</span>}
          {tree.charHang && <span className="hang-slot hang-slot--char">{tree.charHang}</span>}
        </div>}
        <p className="tree-keepsake__caption">从我们的聊天里长出来的</p>
      </section>
      {word && <section className="tree-quote"><button aria-label="关闭原句" onClick={() => { ++quoteRequest.current; setWord(null); }}><X size={16}/></button><strong>{word}</strong>
        {quote === undefined ? <p>读取中……</p> : !quote.length ? <p>这段聊天已不可用</p> : quote.map(q => <p key={q.id}><span className="tree-quote__who">{q.side === 'user' ? '你' : room.character.name}</span><br/>{q.text.slice(0, 120)}</p>)}
      </section>}
      <section className="character-tree-card tree-hang-card" data-palette={palette}>
        <div className="tree-hang-card__heading">
          <div>
            <p className="tree-hang-card__eyebrow">A PLACE TO KEEP</p>
            <h2>树上留了两个空位</h2>
          </div>
          <span className="tree-hang-card__mark" aria-hidden="true">✦</span>
        </div>
        <p className="tree-hang-card__intro">各挂一个词，把这棵只属于我们的树补完整。</p>
        <div className="tree-hang-grid">
          <div className="tree-hang-slot tree-hang-slot--user">
            <div className="tree-hang-slot__meta"><span>你的空位</span><span aria-hidden="true">01</span></div>
            {editing ? <div className="tree-hang-form">
              <label htmlFor="character-tree-user-hang">想留住的词</label>
              <input id="character-tree-user-hang" value={draft} maxLength={18} onChange={e => setDraft(e.target.value)} placeholder="没说过几次，但我想留住" />
              <div className="tree-hang-form__actions"><button className="tree-hang-action tree-hang-action--primary" onClick={saveUser}>挂上</button><button className="tree-hang-action" onClick={() => setEditing(false)}>取消</button></div>
            </div> : <button className="tree-hang-slot__trigger" onClick={() => {setDraft(tree.userHang || ''); setEditing(true);}}><span>{tree.userHang || '留一个你的词'}</span><span className="tree-hang-slot__arrow" aria-hidden="true">↗</span></button>}
          </div>
          <div className="tree-hang-slot tree-hang-slot--char">
            <div className="tree-hang-slot__meta"><span>TA 的空位</span><span aria-hidden="true">02</span></div>
            <button className="tree-hang-slot__trigger" disabled={asking || !!tree.charHang} onClick={ask}><span>{asking ? 'TA 在想……' : tree.charHang || '请 TA 挂一个'}</span><span className="tree-hang-slot__arrow" aria-hidden="true">{tree.charHang ? '✦' : '↗'}</span></button>
          </div>
        </div>
      </section>
      <section className="character-tree-tools"><span>点词查看原句</span><button className="tree-primary" onClick={() => setExporting(true)}><Download size={15}/>预览贺卡</button></section>
      {exporting && <CharacterTreeExport rows={tree.rows} userHang={tree.userHang} charHang={tree.charHang} palette={palette} onClose={() => setExporting(false)}/>}
    </>}
  </main>;
}
