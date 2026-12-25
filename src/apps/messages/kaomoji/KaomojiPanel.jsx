import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, X, Lock, Unlock, ChevronLeft, ChevronRight, Shuffle, Plus, Star, Copy, Pencil, Trash2 } from 'lucide-react';
import { compose, examples, moods, slots, slotKeys, rollParts, readLibrary, writeLibrary } from './kaomojiModel';
import './kaomoji.css';

const groups = [
  ['眼睛', ['leftEye', 'rightEye']], ['嘴巴', ['mouth']],
  ['脸型', ['leftFace', 'rightFace']], ['小手', ['leftHand', 'rightHand']],
  ['耳朵', ['leftEar', 'rightEar']], ['腮红', ['blush']], ['装饰', ['decoration']],
];
const slotInfo = key => slots.find(s => s[0] === key);
const moodMarks = { 开心: '◡', 委屈: '︵', 撒娇: '♡', 发呆: '◌' };
const entryMood = entry => entry?.mood || (Object.hasOwn(moods, entry?.name) ? entry.name : '');

export default function KaomojiPanel({ onInsert, onBack, onClose }) {
  const dialog = useRef(null);
  const [library, setLibrary] = useState(() => readLibrary(window.localStorage));
  const [view, setView] = useState('all');
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [confirmExit, setConfirmExit] = useState(null);
  const [locks, setLocks] = useState({});
  const [mood, setMood] = useState('开心');
  const [group, setGroup] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [slot, setSlot] = useState('leftEye');
  const [confirm, setConfirm] = useState(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    const viewport = window.visualViewport;
    const resize = () => {
      el.style.setProperty('--ka-vh', (viewport?.height || window.innerHeight) + 'px');
      el.style.setProperty('--ka-top', (viewport?.offsetTop || 0) + 'px');
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      el.close();
    };
  }, []);
  const commit = next => {
    if (!writeLibrary(window.localStorage, next)) { setNotice('本地保存失败，请检查存储空间。'); return false; }
    setLibrary(next); setNotice(''); return true;
  };
  const create = entry => {
    setDraft(entry ? { ...entry, parts: { ...entry.parts }, order: [...entry.order] } : {
      name: '', parts: { ...examples[0].parts }, order: [...slotKeys],
    });
    setMood(entryMood(entry) || '开心');
    setDirty(false); setLocks({}); setGroup(0); setSlot('leftEye'); setNotice(''); setConfirm(null);
  };
  const update = patch => { setDraft(d => ({ ...d, ...patch })); setDirty(true); setNotice(''); };
  const part = value => update({ parts: { ...draft.parts, [slot]: value } });
  const save = () => {
    if (!draft.name.trim() || !compose(draft.parts, draft.order)) { setNotice('请填写名称和字符。'); return; }
    const entry = { ...draft, mood, name: draft.name.trim(), id: draft.id || (globalThis.crypto?.randomUUID?.() || 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2)), favorite: draft.favorite || false, own: true };
    const entries = draft.id ? library.entries.map(e => e.id === draft.id ? entry : e) : [...library.entries, entry];
    if (commit({ ...library, entries })) { setDraft(null); setDirty(false); setView('all'); }
  };
  const leave = action => {
    if (draft && dirty) { setConfirmExit(action); return; }
    finish(action);
  };
  const finish = action => {
    setConfirmExit(null); setDraft(null); setDirty(false); setNotice('');
    if (action === 'back') onBack();
    if (action === 'close') onClose();
  };
  const select = entry => {
    if (onInsert(compose(entry.parts, entry.order)) === false) return;
    commit({ ...library, recent: [entry.id, ...library.recent.filter(id => id !== entry.id)].slice(0, 30) });
  };
  const favorite = entry => commit({ ...library, entries: library.entries.map(e => e.id === entry.id ? { ...e, favorite: !e.favorite } : e) });
  const remove = entry => {
    if (confirm !== entry.id) { setConfirm(entry.id); return; }
    if (commit({ entries: library.entries.filter(e => e.id !== entry.id), recent: library.recent.filter(id => id !== entry.id) })) setConfirm(null);
  };
  const move = delta => {
    const order = [...draft.order], index = order.indexOf(slot), target = index + delta;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    update({ order });
  };
  const selectSlot = key => {
    setExpanded(false);
    const index = groups.findIndex(([, keys]) => keys.includes(key));
    if (index !== -1) { setGroup(index); setSlot(key); }
  };
  const roll = () => update({ parts: rollParts(draft.parts, locks, mood) });
  const rollOne = () => {
    const choices = slotInfo(slot)[2].filter(c => c !== draft.parts[slot]);
    if (choices.length) part(choices[Math.floor(Math.random() * choices.length)]);
  };
  const copy = async entry => {
    try { await navigator.clipboard.writeText(compose(entry.parts, entry.order)); setNotice('已复制'); }
    catch { setNotice('无法访问剪贴板。'); }
  };
  const entries = view === 'favorites' ? library.entries.filter(e => e.favorite)
    : view === 'recent' ? library.recent.map(id => library.entries.find(e => e.id === id)).filter(Boolean) : library.entries;
  return <dialog ref={dialog} className="ka-dialog" aria-labelledby="ka-title"
    onKeyDown={e => {
      if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
        e.preventDefault(); e.stopPropagation(); leave('close');
      }
    }}
    onCancel={e => { e.preventDefault(); leave('close'); }}
    onClose={() => {
      const el = dialog.current;
      if (!el || el.open) return;
      if (draft && dirty) { el.showModal(); setConfirmExit('close'); }
      else onClose();
    }}
    onPointerDown={e => {
      if (e.target !== e.currentTarget) return;
      const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) leave('close');
    }}>
    <div className="ka-shell">
      <header className="ka-header">
        <button type="button" className="ka-icon" aria-label={draft ? '返回收藏盒' : '返回表情面板'} onClick={() => draft ? leave('list') : leave('back')}><ArrowLeft size={19}/></button>
        <div><small>字符收藏盒</small><h2 id="ka-title">{draft ? '颜文字工坊' : '颜文字'}</h2></div>
        <button type="button" className="ka-icon" aria-label="关闭颜文字" onClick={() => leave('close')}><X size={19}/></button>
      </header>
      {confirmExit ? <div className="ka-scroll ka-confirm" role="alert">
        <h3>放弃未保存的修改？</h3><p>当前作品的修改还没有保存。</p>
        <div className="ka-wrap"><button type="button" onClick={() => setConfirmExit(null)}>继续编辑</button><button type="button" onClick={() => finish(confirmExit)}>放弃修改</button></div>
      </div> : draft ? <>
        <div className="ka-scroll ka-work">
          <div className="ka-stage" data-mood={mood}>
            <span className="ka-mood-tag" data-mood={mood}>{mood}</span>
            <div className="ka-preview" key={compose(draft.parts, draft.order)} aria-live="polite">{compose(draft.parts, draft.order)}</div>
            <label className="ka-plaque"><span>作品铭牌</span><input placeholder="给作品起个名字" value={draft.name} onChange={e => update({ name: e.target.value })}/></label>
          </div>
          <div className="ka-wrap ka-moods ka-mood-petals" aria-label="情绪预设">
            {Object.keys(moods).map(m => <button type="button" key={m} data-mood={m} aria-pressed={mood === m} onClick={() => { setMood(m); setDirty(true); }}><span aria-hidden="true">{moodMarks[m]}</span>{m}</button>)}
          </div>
          <div className="ka-section-title">部件</div>
          <div className="ka-wrap ka-categories">
            {groups.map(([label, keys], index) => <button type="button" key={label} aria-pressed={group === index} onClick={() => selectSlot(keys[0])}>{label}</button>)}
          </div>
          <div className="ka-wrap">
            {groups[group][1].map(key => <button type="button" key={key} aria-pressed={slot === key} onClick={() => selectSlot(key)}>{slotInfo(key)[1]} {draft.parts[key] || '空'}</button>)}
          </div>
          <div className="ka-editor">
            <div className="ka-row"><strong>{slotInfo(slot)[1]}</strong>
              <button type="button" aria-pressed={!!locks[slot]} onClick={() => setLocks({ ...locks, [slot]: !locks[slot] })}>{locks[slot] ? <Lock size={14}/> : <Unlock size={14}/>} {locks[slot] ? '已锁定' : '锁定'}</button>
            </div>
            <div className="ka-wrap ka-chips">
              {[...new Set(['', ...slotInfo(slot)[2].slice(0, expanded ? undefined : 5), draft.parts[slot] || ''])].map(value => <button type="button" key={value} aria-pressed={(draft.parts[slot] || '') === value} onClick={() => part(value)}>{value || '留空'}</button>)}
              {slotInfo(slot)[2].length > 5 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '更多'}</button>}
            </div>
            <label>自定义字符<input value={draft.parts[slot] || ''} onChange={e => part(e.target.value)} /></label>
            <div className="ka-wrap">
              <button type="button" onClick={rollOne} disabled={!!locks[slot]}><Shuffle size={14}/> 单独重捏</button>
            </div>
          </div>
          <div className="ka-section-title">排列珠链</div>
          <div className="ka-chain" aria-label="部件排列顺序">
            {draft.order.map(key => <button type="button" className="ka-bead" key={key} aria-pressed={slot === key}
              aria-label={'选择排列部件：' + slotInfo(key)[1]} onClick={() => selectSlot(key)}>
              <span>{draft.parts[key] || '·'}</span><small>{slotInfo(key)[1]}</small>
            </button>)}
          </div>
          <div className="ka-wrap">
            <button type="button" aria-label="向前移动" disabled={draft.order.indexOf(slot) === 0} onClick={() => move(-1)}><ChevronLeft size={15}/> 前移</button>
            <button type="button" aria-label="向后移动" disabled={draft.order.indexOf(slot) === draft.order.length - 1} onClick={() => move(1)}>后移 <ChevronRight size={15}/></button>
          </div>
          {notice && <p role="status">{notice}</p>}
        </div>
        <footer className="ka-footer">
          <button type="button" onClick={roll}><Shuffle size={16}/> 随机重捏</button>
          <button type="button" onClick={() => leave('list')}>取消</button>
          <button type="button" className="ka-primary" onClick={save}>保存</button>
        </footer>
      </> : <>
        <div className="ka-tabs ka-wrap">
          {[['all','全部'],['favorites','收藏'],['recent','最近使用']].map(([id,label]) => <button type="button" key={id} aria-pressed={view === id} onClick={() => { setView(id); setConfirm(null); }}>{label}</button>)}
        </div>
        <div className="ka-scroll ka-collection">
          {!entries.length && <p>这里还没有颜文字。</p>}
          <div className="ka-grid">{entries.map(entry => <article className="ka-tile" data-mood={entryMood(entry) || undefined} key={entry.id}>
            <button type="button" className="ka-select" onClick={() => select(entry)}>
              {entryMood(entry) && <span className="ka-mood-tag" data-mood={entryMood(entry)}>{entryMood(entry)}</span>}
              <span className="ka-face-text">{compose(entry.parts, entry.order)}</span><small>{entry.name} · 插入草稿</small>
            </button>
            <div className="ka-tools">
              <button type="button" aria-label={entry.favorite ? '取消收藏' : '收藏'} title={entry.favorite ? '取消收藏' : '收藏'} aria-pressed={!!entry.favorite} onClick={() => favorite(entry)}><Star size={15}/></button>
              <button type="button" aria-label="复制" title="复制" onClick={() => copy(entry)}><Copy size={15}/></button>
              <button type="button" aria-label="编辑" title="编辑" onClick={() => create(entry.own ? entry : { ...entry, id: undefined })}><Pencil size={15}/></button>
              {entry.own && <button type="button" aria-label={confirm === entry.id ? '确认删除' : '删除'} title="删除" onClick={() => remove(entry)}>{confirm === entry.id ? '确认删除' : <Trash2 size={15}/>}</button>}
            </div>
          </article>)}</div>
          {notice && <p role="status">{notice}</p>}
        </div>
        <footer className="ka-footer"><button type="button" className="ka-primary" onClick={() => create()}><Plus size={17}/> 制作</button></footer>
      </>}
    </div>
  </dialog>;
}
