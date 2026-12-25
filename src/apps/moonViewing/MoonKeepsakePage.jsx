import React, { useEffect, useRef, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { requestMoonReply } from './moonKeepsakeAiService';
import { saveKeepsake, deleteKeepsake, exportKeepsake } from './moonKeepsakeService';

const moods = ['静谧','思念','温柔','释然','微醺','期待','平静','独白'];
const makeId = () => globalThis.crypto?.randomUUID?.() || Date.now()+'-'+Math.random().toString(36).slice(2);

export default function MoonKeepsakePage({ chatId, character, moon, records, refresh, onDirty, initialId, onMore, hasMore, storyId }) {
  const [mood,setMood] = useState('静谧');
  const [text,setText] = useState('');
  const [candidate,setCandidate] = useState('');
  const [attachStory,setAttachStory] = useState(false);
  const [attachedId,setAttachedId] = useState(null);
  const [busy,setBusy] = useState(false);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [selected,setSelected] = useState(initialId || null);
  const [deleting,setDeleting] = useState(null);
  const controller = useRef(null);
  const saveLock = useRef(false);
  const deleteLock = useRef(false);
  const detailRef = useRef(null);
  const draftId = useRef(makeId());
  const live = useRef(true);
  useEffect(()=>{live.current=true;return ()=>{live.current=false;controller.current?.abort();onDirty(false);};},[onDirty]);
  useEffect(()=>{onDirty(Boolean(text.trim() || candidate));},[text,candidate,onDirty]);
  useEffect(()=>{
    if(selected && detailRef.current) {
      detailRef.current.focus({preventScroll:true});
      detailRef.current.scrollIntoView({block:'start'});
    }
  },[selected,records]);
  const cancel = () => { controller.current?.abort(); controller.current=null; setBusy(false); };
  const edit = setter => value => { cancel(); setCandidate(''); setter(value); setError(''); };
  const invite = async () => {
    if (controller.current || !text.trim()) return;
    const current=new AbortController();controller.current=current;setBusy(true);setError('');
    const timer=setTimeout(()=>current.abort(),45000);
    try {
      let story='';
      if(attachStory) {
        const {MOON_STORIES,dailyStoryIndex}=await import('./moonStories');
        const chosen=MOON_STORIES.find(s=>s.id===storyId) || MOON_STORIES[dailyStoryIndex(new Date())];
        story=chosen.text;
        if(!current.signal.aborted) setAttachedId(chosen.id);
      }
      const result=await requestMoonReply({character,moon,mood,userText:text,story,signal:current.signal});
      if (live.current && controller.current===current && !current.signal.aborted) setCandidate(result);
    } catch (e) {
      if (live.current && controller.current===current) setError(current.signal.aborted?'请求已停止，可以手动重试。':e.message || '生成失败');
    } finally {
      clearTimeout(timer);
      if (live.current && controller.current===current) {controller.current=null;setBusy(false);}
    }
  };
  const save = async includeReply => {
    if (saveLock.current || !text.trim() || (includeReply && !candidate)) return;
    saveLock.current=true;setSaving(true);setError('');
    try {
      const row=await saveKeepsake({id:draftId.current,chatId,characterId:character?.id,mood,userText:text,characterText:includeReply?candidate:'',storyId:attachStory?attachedId:null});
      if (!live.current) return;
      setText('');setCandidate('');setAttachStory(false);setAttachedId(null);setSelected(row.id);draftId.current=makeId();onDirty(false);
      try {await refresh();} catch {if(live.current) setError('已保存，请重新打开页面刷新列表。');}
    } catch (e) {if(live.current) setError(e.message || '保存失败');}
    finally {saveLock.current=false;if(live.current)setSaving(false);}
  };
  const remove = async id => {
    if(deleteLock.current) return;
    deleteLock.current=true;
    try {
      await deleteKeepsake(id,chatId,character?.id);setDeleting(null);setSelected(null);
      try {await refresh();} catch {setError('已删除，请重新打开页面刷新列表。');}
    } catch(e){setError(e.message || '删除失败');}
    finally {deleteLock.current=false;}
  };
  const record=records.find(r=>r.id===selected);
  return <section className="mv-reading">
    {record && <article className="mv-panel mv-keepsake" ref={detailRef} tabIndex={-1}>
      <p className="mv-eyebrow">{record.localDate} · {record.moon.name}</p>
      <h2>{record.mood} · 月夜纪念笺</h2>
      <p>我的寄语</p><blockquote>{record.userText}</blockquote>
      {record.characterText && <><p>{character?.name || 'TA'} 的寄语</p><blockquote>{record.characterText}</blockquote></>}
      <div className="mv-row">
        <button onClick={()=>exportKeepsake(record)}><Download size={16}/> 导出</button>
        <button disabled={saving} onClick={()=>setDeleting(record.id)}> <Trash2 size={16}/> 删除</button>
        <button onClick={()=>setSelected(null)}>收起</button>
      </div>
      {deleting===record.id && <div className="mv-confirm">确定删除这张纪念笺？ <button onClick={()=>remove(record.id)}>确认删除</button> <button onClick={()=>setDeleting(null)}>取消</button></div>}
    </article>}
    <article className="mv-panel mv-editor">
      <p className="mv-eyebrow">今日 · {moon.name}</p><h2>写一张纪念笺</h2>
      <div className="mv-chips" aria-label="选择心情">{moods.map(m=><button key={m} disabled={saving} className={m===mood?'active':''} aria-pressed={m===mood} onClick={()=>edit(setMood)(m)}>{m}</button>)}</div>
      <label className="mv-label">我的寄语<textarea value={text} disabled={saving} maxLength={1000} onChange={e=>edit(setText)(e.target.value)} placeholder="写下此刻想留下的话……"/></label>
      <label className="mv-attach"><input type="checkbox" disabled={saving} checked={attachStory} onChange={e=>edit(setAttachStory)(e.target.checked)}/> 邀请时附上故事摘要</label>
      <div className="mv-row">
        {busy ? <button onClick={cancel}>取消生成</button> : <button className="mv-primary" disabled={!text.trim() || saving} onClick={invite}>邀 TA 共赏</button>}
        <button disabled={!text.trim() || saving || busy} onClick={()=>save(false)}>仅保存我的寄语</button>
      </div>
      {busy && <p role="status" className="mv-muted">TA 正在准备寄语……</p>}
      {candidate && <div className="mv-candidate">
        <p className="mv-eyebrow">TA 的寄语预览</p><p>{candidate}</p>
        <div className="mv-row"><button disabled={busy || saving} onClick={invite}>重新生成</button>
        <button disabled={saving || busy} onClick={()=>setCandidate('')}>舍弃</button>
        <button className="mv-primary" disabled={saving || busy} onClick={()=>save(true)}>确认保存双方寄语</button></div>
      </div>}
      {error && <p role="alert" className="mv-error">{error}</p>}
    </article>
    <h2 className="mv-section-title">已保存的纪念笺</h2>
    {records.length ? records.map(r=><button className="mv-record" key={r.id} onClick={()=>setSelected(r.id)}>{r.localDate} · {r.mood} · {r.userText.slice(0,24)}</button>) : <p className="mv-muted">还没有保存纪念笺。</p>}
    {hasMore && <button onClick={onMore}>加载更早的纪念笺</button>}
  </section>;
}