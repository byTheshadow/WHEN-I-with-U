import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, CalendarDays, Gift, Heart, Mail, NotebookPen, PencilLine, Trash2, Users } from 'lucide-react';
import db from '../../../db';
import CompanionFriendAvatarView from '../friends/CompanionFriendAvatarView';
import { ButtonDecor, CameraDecor, FlowerDecor } from './FriendDecor';
import { deleteLifeBookContent, ensureDailyLife, getLifeBookEntries, getLifeBookMode, getRemainingLifeBookAi, localDay, pruneOrphanLifeBookEntries, setLifeBookMode } from './lifeBookService';
import { enrichTodayLife } from './lifeBookAiService';
import './lifeBook.css';
import './lifeBookVisual.css';
import './lifeBookFriendVisual.css';

const dayLabel = (day) => day ? day.slice(5).replace('-', '月') + '日' : '未知日期';
const DeleteButton = ({ onClick, label = '这条内容' }) => <button type="button" className="lb-delete" onClick={onClick} aria-label={'删除：' + label}><Trash2 size={13} aria-hidden="true" />删除</button>;
const OwnAvatar = ({ companion }) => <span className="lb-own-avatar"><span>{companion.name?.slice(0, 1)}</span>{companion.avatarUrl && <img src={companion.avatarUrl} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</span>;

export default function CompanionLifeBook({ companion, onClose }) {
  const [entries, setEntries] = useState([]);
  const [school, setSchool] = useState([]);
  const [diaries, setDiaries] = useState([]);
  const [mode, setMode] = useState('light');
  const [remaining, setRemaining] = useState(1);
  const [friendId, setFriendId] = useState(null);
  const [day, setDay] = useState(localDay());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [currentCompanion, setCurrentCompanion] = useState(companion);
  const controller = useRef(null);
  const active = useRef(true);
  const scrollRef = useRef(null);
  const panelRef = useRef(null);
  const backButtonRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const previousFocus = document.activeElement;
    backButtonRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key !== 'Tab') return;
      const focusable = [...(panelRef.current?.querySelectorAll('button:not(:disabled), select:not(:disabled)') || [])];
      if (!focusable.length) return;
      if (!panelRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
        return;
      }
      if (event.shiftKey && document.activeElement === focusable[0]) {
        event.preventDefault();
        focusable[focusable.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === focusable[focusable.length - 1]) {
        event.preventDefault();
        focusable[0].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    backButtonRef.current?.focus();
  }, [friendId]);
  const refresh = useCallback(async () => {
    await ensureDailyLife(companion.id);
    const offset = page * 80;
    const [records, selectedMode, available, schoolRows, diaryRows, latest] = await Promise.all([
      getLifeBookEntries(companion.id, offset, 81), getLifeBookMode(), getRemainingLifeBookAi(),
      db.companionSchoolLife.where('companionId').equals(companion.id).reverse().offset(offset).limit(81).toArray(),
      db.companionDiaries.where('companionId').equals(companion.id).reverse().offset(offset).limit(81).toArray(),
      db.companions.get(companion.id),
    ]);
    if (!active.current) return;
    setEntries(records.slice(0, 80));
    setMode(selectedMode);
    setRemaining(available);
    setSchool(schoolRows.slice(0, 80));
    setDiaries(diaryRows.slice(0, 80));
    if (latest) setCurrentCompanion(latest);
    setHasMore(records.length > 80 || schoolRows.length > 80 || diaryRows.length > 80);
    if (page > 0) setDay(records[0]?.day || schoolRows[0]?.date || (diaryRows[0]?.timestamp && localDay(diaryRows[0].timestamp)) || localDay());
  }, [companion.id, page]);
  useEffect(() => {
    active.current = true;
    pruneOrphanLifeBookEntries().catch((cause) => { if (active.current) setError(cause.message); });
    return () => { active.current = false; controller.current?.abort(); };
  }, [companion.id]);
  useEffect(() => {
    refresh().catch((cause) => { if (active.current) setError(cause.message); });
  }, [refresh]);

  const actualSchool = school.filter((row) => row.date === day);
  const actualDiaries = diaries.filter((row) => row.timestamp && localDay(row.timestamp) === day);
  const today = entries.filter((row) => row.day === day && row.kind === 'simulation');
  const realLetters = (currentCompanion.friendInbox || []).filter((row) => row.receivedAt && localDay(row.receivedAt) === day);
  const mealLetter = currentCompanion.friendMealPendingLetter;
  const mealEntries = entries.filter((row) => row.day === day && row.kind === 'actual' && row.source === 'meal');
  const hasArchivedMeal = mealEntries.some((row) => row.mealLetterId === mealLetter?.id);
  const dates = [...new Set([
    localDay(),
    ...entries.map((row) => row.day),
    ...school.map((row) => row.date),
    ...diaries.filter((row) => row.timestamp).map((row) => localDay(row.timestamp)),
    ...(currentCompanion.friendInbox || []).filter((row) => row.receivedAt).map((row) => localDay(row.receivedAt)),
    mealLetter?.timestamp && localDay(mealLetter.timestamp),
  ])].filter(Boolean).sort().reverse();
  const friend = (currentCompanion.friends || []).find((row) => row.id === friendId);
  const friendEntries = entries.filter((row) => row.friendId === friendId && row.kind === 'actual');
  const sharedExperiences = friendEntries.filter((row) => row.source !== 'gift');
  const imaginedWithFriend = entries.filter((row) => row.friendId === friendId && row.kind === 'simulation');

  const changeMode = async (value) => {
    await setLifeBookMode(value);
    await refresh();
  };
  const enrich = async () => {
    setError(''); setBusy(true);
    controller.current = new AbortController();
    try { await enrichTodayLife(companion.id, controller.current.signal); await refresh(); }
    catch (cause) { if (active.current) { setError(cause.name === 'AbortError' ? '请求已取消，今日额度已使用。' : cause.message); await refresh(); } }
    finally { if (active.current) setBusy(false); controller.current = null; }
  };
  const remove = async (target, source = false) => {
    const message = source ? '删除后，原来的日记或学校记录也会永久删除。确定删除这条内容吗？' : '确定永久删除这条内容吗？';
    if (!window.confirm(message)) return;
    try { await deleteLifeBookContent(companion.id, target); await refresh(); }
    catch (cause) { if (active.current) setError(cause.message || '删除失败'); }
  };

  return <div className="lb-overlay" role="dialog" aria-modal="true" aria-label={friend ? '友谊手记' : '生活簿'}>
    <button className="lb-backdrop" onClick={onClose} aria-label="关闭生活簿" />
    <div className={'lb-panel' + (friend ? ' lb-panel-friend' : '')} ref={panelRef}>
      <header className="lb-header">
        <button ref={backButtonRef} onClick={() => friendId ? setFriendId(null) : onClose()} aria-label="返回">‹</button>
        <h2>{friend ? <Heart size={20} aria-hidden="true" fill="currentColor" /> : <BookOpen size={20} aria-hidden="true" />}{friend ? '友谊手记' : '生活簿'}</h2>
        {!friend && <select aria-label="生活簿模式" value={mode} onChange={(event) => changeMode(event.target.value).catch((cause) => setError(cause.message))}>
          <option value="off">关闭</option><option value="light">轻量模式</option><option value="ai">AI 丰富</option>
        </select>}
      </header>
      {error && <p className="lb-error" role="alert">{error}</p>}
      <div className="lb-scroll" ref={scrollRef}>
        {friend ? <>
          <div className="lb-pair"><FlowerDecor /><span className="lb-pair-kicker">我们的友谊</span><div className="lb-pair-avatars"><OwnAvatar companion={companion} /><Heart aria-hidden="true" className="lb-pair-heart" fill="currentColor" /><span className="lb-friend-avatar">{friend.avatarId ? <CompanionFriendAvatarView avatarId={friend.avatarId} /> : friend.name?.slice(0, 1)}</span></div><strong>{companion.name}与{friend.name}</strong><small>一起收藏的友谊手记</small></div>
          <section className="lb-section lb-memory"><CameraDecor /><h3><Users aria-hidden="true" />共同经历</h3>{sharedExperiences.length ? sharedExperiences.map((row) => <article className="lb-line" key={row.id}><small>{dayLabel(row.day)} · 真实互动</small><b>{row.title}</b><p>{row.text}</p><DeleteButton label={row.title || '共同经历'} onClick={() => remove({ type: 'entry', id: row.id })} /></article>) : <p className="lb-muted">{friendEntries.length ? '赠礼记录在下方单独展示。' : '本页没有保存的共同经历。旧版更早的互动没有历史记录。'}</p>}{friend.lastStory && !friendEntries.length && page === 0 && <article className="lb-line"><small>旧版仅保留的最新一条 · 日期未知</small><b>{friend.lastStory.label}</b><p>{friend.lastStory.text}</p><DeleteButton label={friend.lastStory.label || '旧版最新故事'} onClick={() => remove({ type: 'legacy', id: friend.id })} /></article>}</section>
          <section className="lb-section lb-gift"><ButtonDecor /><h3><Gift aria-hidden="true" />赠礼</h3>{friendEntries.filter((row) => row.source === 'gift').map((row) => <p key={row.id}>{dayLabel(row.day)} · {row.title}<DeleteButton label={row.title || '赠礼记录'} onClick={() => remove({ type: 'entry', id: row.id })} /></p>)}{!friendEntries.some((row) => row.source === 'gift') && <p className="lb-muted">暂无送礼记录</p>}</section>
          <section className="lb-section lb-promise"><h3><Mail aria-hidden="true" />约定与来信</h3>{(currentCompanion.friendInbox || []).filter((row) => row.id === friend.id).map((row) => <article className="lb-line" key={row.id}><small>真实好友来信</small><p>{row.message}</p><DeleteButton label={'来自' + (row.name || friend.name) + '的来信'} onClick={() => remove({ type: 'letter', id: row.id })} /></article>)}{imaginedWithFriend.map((row) => <article className="lb-line" key={row.id}><small>{dayLabel(row.day)} · 本地模拟，未实际发出</small><p>{row.text}</p><DeleteButton label={row.title || '模拟约定'} onClick={() => remove({ type: 'entry', id: row.id })} /></article>)}{!(currentCompanion.friendInbox || []).some((row) => row.id === friend.id) && !imaginedWithFriend.length && <p className="lb-muted">暂无已记录的来信或约定。</p>}</section>
          <div className="lb-pages"><button disabled={page === 0} onClick={() => setPage(page - 1)}>较新记录</button><span>第 {page + 1} 页</span><button disabled={!hasMore} onClick={() => setPage(page + 1)}>更早记录</button></div>
        </> : <>
          <div className="lb-date"><button onClick={() => { const i = dates.indexOf(day); setDay(dates[i + 1] || day); }} aria-label="前一日">‹</button><div className="lb-date-center"><OwnAvatar companion={companion} /><span><small>{companion.name}的小日子</small><strong>{dayLabel(day)}</strong></span></div><button onClick={() => { const i = dates.indexOf(day); setDay(dates[i - 1] || day); }} aria-label="后一日">›</button></div>
          <section className="lb-section lb-paper"><h3><NotebookPen aria-hidden="true" />今日生活小报</h3><p className="lb-muted">{actualSchool.length || actualDiaries.length ? '今天留下的真实片段' : '今天的轻量日常'}</p>
            {actualSchool.map((row) => <article className="lb-line" key={`school-${row.id}`}><small>学校记录</small><p>{row.text}</p><DeleteButton label="学校记录" onClick={() => remove({ type: 'school', id: row.id }, true)} /></article>)}
            {actualDiaries.map((row) => <article className="lb-line" key={`diary-${row.id}`}><small>小伙伴日记</small><p>{row.content}</p><DeleteButton label="小伙伴日记" onClick={() => remove({ type: 'diary', id: row.id }, true)} /></article>)}
            {!actualSchool.length && !actualDiaries.length && !today.length && <p className="lb-muted">这一天还没有记录。</p>}
          </section>
          <section className="lb-section lb-note"><h3><PencilLine aria-hidden="true" />正在做什么</h3>{today.map((row) => <article className="lb-line" key={row.id}><small>{row.source === 'ai' ? 'AI 扩写 · 模拟' : '本地模拟'}</small><b>{row.title}</b><p>{row.text}</p><DeleteButton label={row.title || '模拟日常'} onClick={() => remove({ type: 'entry', id: row.id })} /></article>)}</section>
          <section className="lb-section lb-letter"><h3><Mail aria-hidden="true" />朋友来信与邀约</h3>{realLetters.map((row) => <article className="lb-line" key={row.id}><small>真实来信 · {row.name}</small><p>{row.message}</p><DeleteButton label={'来自' + row.name + '的来信'} onClick={() => remove({ type: 'letter', id: row.id })} /></article>)}{mealEntries.map((row) => <article className="lb-line" key={row.id}><small>{dayLabel(row.day)} · 真实蹭饭</small><p>{row.text}</p><DeleteButton label={row.title} onClick={() => remove({ type: 'entry', id: row.id })} /></article>)}{mealLetter && localDay(mealLetter.timestamp) === day && !hasArchivedMeal && <article className="lb-line"><small>真实蹭饭 · 待读信</small><p>{mealLetter.friendName}来蹭饭 · {mealLetter.line}</p><DeleteButton label="蹭饭邀约" onClick={() => remove({ type: 'meal', id: mealLetter.id })} /></article>}{!realLetters.length && !mealEntries.length && (!mealLetter || localDay(mealLetter.timestamp) !== day || hasArchivedMeal) && <p className="lb-muted">今天没有已记录的来信或邀约。</p>}</section>
          {mode === 'ai' && day === localDay() && <div className="lb-ai"><button disabled={!remaining || busy} onClick={enrich}>{busy ? '正在丰富…' : remaining ? '丰富今日故事 · 今日剩余 1 次' : '今日额度已使用'}</button>{busy && <button onClick={() => controller.current?.abort()}>取消请求</button>}</div>}
          <section className="lb-section lb-friends"><h3><Heart aria-hidden="true" />友谊手记</h3>{(currentCompanion.friends || []).length ? (currentCompanion.friends || []).map((row) => <button className="lb-friend" key={row.id} onClick={() => setFriendId(row.id)}>{row.name}<span>友谊值 {row.friendship} ›</span></button>) : <p className="lb-muted">还没有朋友，日常也会继续记录。</p>}</section>
          <section className="lb-section lb-history"><h3><CalendarDays aria-hidden="true" />历史日期</h3><div className="lb-days">{dates.map((value) => <button key={value} className={day === value ? 'active' : ''} onClick={() => setDay(value)}>{dayLabel(value)}</button>)}</div></section>
          <div className="lb-pages"><button disabled={page === 0} onClick={() => setPage(page - 1)}>较新记录</button><span>第 {page + 1} 页</span><button disabled={!hasMore} onClick={() => setPage(page + 1)}>更早记录</button></div>
        </>}
      </div>
    </div>
  </div>;
}
