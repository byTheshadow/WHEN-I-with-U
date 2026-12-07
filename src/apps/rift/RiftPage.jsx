import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Flame,
  LockKeyhole,
  MessageCircle,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Users,
} from 'lucide-react';

import {
  RIFT_BETS,
  RIFT_CONFESSIONS,
  RIFT_HOT_SEARCHES,
  RIFT_TABS,
  RIFT_THREADS,
} from './riftData';
import './rift.css';
import './riftOverrides.css';
import { appendRiftReply, clearRiftData, getRiftSquareThreads, purgeExpiredRiftData } from './riftService';
import { extractRiftSignals, getRiftAutoGenerateEnabled, getRiftChatRoster, getRiftEligibleChats, setRiftAutoGenerateEnabled, setRiftChatEnabled } from './riftSignalService';
import { generateRiftSquareContent, getRiftHotSearches } from './riftContentService';
import { generateRiftBet, revealRiftBet, saveRiftBetChoice } from './riftBetService';
import { generateRiftConfession, submitRiftConfessionGuess } from './riftConfessionService';

const Pill = ({ children, tone = 'default' }) => (
  <span className={`rift-pill rift-pill-${tone}`}>{children}</span>
);

const createVisualFallbackThreads = () => RIFT_THREADS.map((thread) => ({
  ...thread,
  isPersisted: false,
  source: '视觉预览 · 未绑定真实聊天框',
  signal: '静态视觉兜底 · 未写入来源',
}));

const getSignalStatusLabel = (status) => ({
  loading: '正在整理今日信号',
  disabled: '自动生成已关闭',
  insufficient_chats: '暂时没有足够的裂缝信号',
  insufficient_messages: '暂时没有足够的裂缝信号',
  no_api_config: '等待模型配置',
  invalid_response: '今日信号格式无效，请重试',
  model_error: '模型暂时不可用，请稍后重试',
  cached: '今日信号已整理',
  ok: '今日信号已更新',
  error: '今日信号读取失败，请重试',
}[status] || '正在接收今日信号');

const RiftHeader = ({ onBack, onOpenSettings }) => (
  <header className="rift-header">
    <button className="rift-icon-button" type="button" onClick={onBack} aria-label="返回 Hub" title="返回 Hub">
      <ArrowLeft size={18} />
    </button>
    <div className="rift-header-title">
      <div className="rift-signal-mark" aria-hidden="true"><Radio size={17} /></div>
      <div>
        <div className="rift-kicker">WORLD RIFT / LOCAL SIGNAL</div>
        <h1>世界裂缝</h1>
      </div>
    </div>
    <div className="rift-header-actions">
      <span className="rift-live-status"><span />今日信号在线</span>
      <button className="rift-icon-button" type="button" onClick={onOpenSettings} aria-label="裂缝设置" title="裂缝设置">
        <Settings2 size={18} />
      </button>
    </div>
  </header>
);

const HotSearches = ({ onSelect, items = RIFT_HOT_SEARCHES }) => (
  <section className="rift-hotline" aria-label="每日热搜">
    <div className="rift-section-label"><Flame size={15} />每日热搜</div>
    <div className="rift-hot-list">
      {items.map((item) => (
        <button key={item.id} type="button" className="rift-hot-item" onClick={() => onSelect(item.topic)}>
          <span className="rift-hot-rank">{item.rank}</span>
          <span className="rift-hot-title">{item.title}</span>
          <ChevronRight size={14} />
        </button>
      ))}
    </div>
  </section>
);

const AccessList = ({ participants, onOpenSettings }) => (
  <aside className="rift-side-panel">
    <div className="rift-side-heading">
      <div>
        <div className="rift-section-label"><Users size={15} />准入名单</div>
        <p>谁能听见这道裂缝</p>
      </div>
      <button className="rift-small-icon" type="button" onClick={onOpenSettings} aria-label="编辑准入名单" title="编辑准入名单"><Settings2 size={15} /></button>
    </div>
    <div className="rift-participant-list">
      {participants.length ? participants.map((person) => (
        <div className={`rift-participant ${person.enabled ? '' : 'is-disabled'}`} key={person.id}>
          <span className="rift-presence" />
          <div className="rift-participant-copy">
            <strong>{person.characterName}</strong>
            <span>{person.roomLabel}</span>
          </div>
          <span className="rift-participant-relation">{person.enabled ? '已接入' : '已关闭'}</span>
        </div>
      )) : <div className="rift-empty-state">还没有可接入的聊天框</div>}
    </div>
    <div className="rift-side-footnote"><LockKeyhole size={13} />仅提炼模糊信号，不搬运原话</div>
  </aside>
);

const ThreadCard = ({ thread, onReply }) => (
  <article className={`rift-thread-card rift-thread-${thread.tone}`}>
    <div className="rift-thread-meta">
      <div className="rift-author-stamp"><span className="rift-author-dot" />{thread.handle}</div>
      <span>{thread.time}</span>
    </div>
    <div className="rift-thread-source"><Eye size={13} />{thread.source}<span>{thread.signal}</span></div>
    <h3>{thread.title}</h3>
    <p className="rift-thread-body">{thread.body}</p>
    <div className="rift-replies">
      {thread.replies.map((reply, index) => (
        <div className="rift-reply" key={`${thread.id}-reply-${index}`}>
          <strong>{reply.handle}</strong><span>{reply.text}</span>
        </div>
      ))}
    </div>
    <div className="rift-thread-actions">
      <button type="button" className="rift-text-button" onClick={() => onReply(thread)} disabled={!thread.isPersisted}><MessageCircle size={15} />{thread.isPersisted ? '继续接楼' : '预览不可接楼'}</button>
      <span className="rift-thread-count">{thread.replies.length} 条回应</span>
    </div>
  </article>
);

const SquareTab = ({ onHotSearchesChange, participants, onOpenSettings }) => {
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [threads, setThreads] = useState(createVisualFallbackThreads);
  const [signalStatus, setSignalStatus] = useState('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      await purgeExpiredRiftData();
      const signalResult = await extractRiftSignals();
      const contentResult = signalResult.status === 'disabled'
        ? { status: 'disabled', hotSearches: [] }
        : await generateRiftSquareContent();
      const hotSearches = contentResult.hotSearches?.length ? contentResult.hotSearches : await getRiftHotSearches();
      const storedThreads = await getRiftSquareThreads();
      if (active) {
        setSignalStatus(contentResult.status === 'cached' ? signalResult.status : contentResult.status);
        setThreads(storedThreads.length ? storedThreads : createVisualFallbackThreads());
        onHotSearchesChange?.(hotSearches.length ? hotSearches : RIFT_HOT_SEARCHES);
      }
    };
    load().catch((error) => {
      console.warn('[rift] unable to load local signals:', error);
      if (active) setSignalStatus('error');
    });
    return () => { active = false; };
  }, []);

  const refreshSignals = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setSignalStatus('loading');
    try {
      const signalResult = await extractRiftSignals({ force: true });
      const contentResult = await generateRiftSquareContent({ force: true });
      const hotSearches = contentResult.hotSearches?.length ? contentResult.hotSearches : await getRiftHotSearches();
      const storedThreads = await getRiftSquareThreads();
      setSignalStatus(contentResult.status === 'cached' ? signalResult.status : contentResult.status);
      setThreads(storedThreads.length ? storedThreads : createVisualFallbackThreads());
      onHotSearchesChange?.(hotSearches.length ? hotSearches : RIFT_HOT_SEARCHES);
    } catch (error) {
      console.warn('[rift] unable to refresh local signals:', error);
      setSignalStatus('error');
    } finally {
      setIsRefreshing(false);
    }
  };

  const submitReply = async () => {
    const text = replyText.trim();
    if (!text || !replyingTo) return;
    const reply = await appendRiftReply({ postId: replyingTo.id, handle: '夜航马甲', text });
    if (!reply) return;
    setThreads((items) => items.map((thread) => thread.id === replyingTo.id
      ? { ...thread, replies: [...thread.replies, { handle: reply.handle, text: reply.text }] }
      : thread));
    setReplyText('');
    setReplyingTo(null);
  };

  return (
    <div className="rift-square-layout">
      <div className="rift-feed">
        <div className="rift-feed-toolbar">
          <div><span className="rift-live-dot" />{getSignalStatusLabel(signalStatus)} <span className="rift-muted">· {threads.length} 条公开帖子</span></div>
          <button className="rift-refresh-button" type="button" onClick={refreshSignals} disabled={isRefreshing}><RefreshCw size={14} />追加信号</button>
        </div>
        {threads.map((thread) => <ThreadCard key={thread.id} thread={thread} onReply={setReplyingTo} />)}
      </div>
      <AccessList participants={participants} onOpenSettings={onOpenSettings} />
      {replyingTo && (
        <div className="rift-reply-dock">
          <div className="rift-reply-dock-copy"><span>正在回复</span><strong>{replyingTo.handle}</strong></div>
          <input value={replyText} onChange={(event) => setReplyText(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && submitReply()} placeholder="披上马甲，说点什么" autoFocus />
          <button className="rift-send-button" type="button" onClick={submitReply} aria-label="发送回复" title="发送回复"><Send size={16} /></button>
        </div>
      )}
    </div>
  );
};

const BetsTab = ({ participants, onOpenSettings }) => {
  const [bet, setBet] = useState(null);
  const [choice, setChoice] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [status, setStatus] = useState('loading');
  const [isRevealing, setIsRevealing] = useState(false);
  useEffect(() => {
    let active = true;
    generateRiftBet().then((result) => {
      if (!active) return;
      setStatus(result.status);
      if (result.bet) { setBet(result.bet); setChoice(result.bet.userChoice || ''); setRevealed(Boolean(result.bet.revealed)); }
    }).catch(() => active && setStatus('model_error'));
    return () => { active = false; };
  }, []);
  const displayBet = bet || RIFT_BETS[0];
  const isFallback = !bet;
  const choose = async (option) => {
    if (isFallback || revealed) return;
    try {
      if (bet?.id) await saveRiftBetChoice(bet.id, option);
      setChoice(option);
    } catch {
      setStatus('choice_error');
    }
  };
  const reveal = async () => {
    if (!choice || !bet?.id || isRevealing || revealed) return;
    setIsRevealing(true);
    try {
      const result = await revealRiftBet(bet);
      if (result) { setBet(result); setRevealed(true); }
      else setStatus('model_error');
    } catch {
      setStatus('model_error');
    } finally {
      setIsRevealing(false);
    }
  };
  return (
    <div className="rift-content-with-side">
      <section className="rift-bet-card">
        <div className="rift-card-topline"><Pill tone="amber">{revealed ? '已揭晓' : status === 'loading' ? '正在开盘' : status === 'choice_error' ? '选择未保存' : isFallback ? '暂无真实赌局' : '等待揭晓'}</Pill><span>{displayBet.openingLine || '依据最近聊天记录推断'}</span></div>
        <h2>{displayBet.question}</h2>
        <div className="rift-option-grid">
          {displayBet.options.map((option) => <button key={option} type="button" disabled={isFallback || revealed} className={`rift-option ${choice === option ? 'is-selected' : ''}`} onClick={() => choose(option)}>{option}<span>{isFallback ? '等待真实开盘' : option === choice ? '你的选择' : '等待下注'}</span></button>)}
        </div>
        <div className="rift-bet-footer"><span>你的选择：{choice || '尚未下注'}</span><button className="rift-primary-button" type="button" disabled={!choice || !bet?.id || revealed || isRevealing} onClick={reveal}>{revealed ? '已揭晓' : isRevealing ? '正在判断' : '手动揭晓'}</button></div>
        {revealed && <div className="rift-reveal-note"><Sparkles size={15} />结果：{bet.winningOption}。{bet.revealReason}</div>}
      </section>
      <AccessList participants={participants} onOpenSettings={onOpenSettings} />
    </div>
  );
};

const ConfessionsTab = ({ participants: roster, onOpenSettings }) => {
  const [confession, setConfession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [guess, setGuess] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [status, setStatus] = useState('loading');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    let active = true;
    const load = async () => {
      setStatus('loading');
      setFeedback('');
      const signalResult = await extractRiftSignals();
      const [result, chats] = await Promise.all([generateRiftConfession({ now: new Date() }), getRiftEligibleChats(null)]);
      if (!active) return;
      setStatus(result.status || signalResult.status || 'error');
      if (result.confession) {
        setConfession(result.confession);
        setRevealed(Boolean(result.confession.revealed));
        const candidateIds = new Set(result.confession.chatIds.map(String));
        setParticipants(chats
          .filter((chat) => candidateIds.has(String(chat.id)))
          .map((chat) => ({
            id: String(chat.id),
            name: chat.characterName || '未命名角色',
            room: chat.roomLabel || `聊天框 ${chat.id}`,
          })));
      } else {
        setConfession(null);
        setRevealed(false);
        setParticipants([]);
      }
    };
    load().catch(() => {
      if (active) {
        setStatus('model_error');
        setFeedback('树洞暂时无法整理，请稍后重试。');
      }
    });
    return () => { active = false; };
  }, []);
  const displayConfession = confession || RIFT_CONFESSIONS[0];
  const isFallback = !confession;
  const submitGuess = async () => {
    if (!guess || isFallback || revealed || isSubmitting) return;
    setIsSubmitting(true);
    setFeedback('');
    try {
      const result = await submitRiftConfessionGuess(confession, guess);
      if (!result) {
        setFeedback('树洞状态已变化，请重新打开后再试。');
        return;
      }
      setConfession(result);
      setRevealed(true);
    } catch (error) {
      setFeedback(error?.message === 'invalid_guess' ? '请选择当前树洞的有效候选身份。' : '猜测保存失败，请稍后重试。');
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <div className="rift-content-with-side">
      <section className="rift-confession-card">
        <div className="rift-confession-seal"><LockKeyhole size={18} /></div>
        <div className="rift-card-topline"><Pill tone="violet">匿名树洞</Pill><span>{status === 'loading' ? '正在整理今日线索' : isFallback ? '等待真实树洞' : '只留下语气和线索'}</span></div>
        <blockquote>“{displayConfession.text}”</blockquote>
        <div className="rift-clue-list">{displayConfession.clues.map((clue) => <span key={clue}>{clue}</span>)}</div>
        <div className="rift-guess-row"><select value={guess} onChange={(event) => setGuess(event.target.value)} disabled={isFallback || revealed || isSubmitting}><option value="">{isFallback ? '等待真实树洞' : '猜猜是谁发的'}</option>{participants.map((person) => <option key={`${person.id}-${person.room}`} value={person.id}>{person.name} · {person.room}</option>)}</select><button className="rift-primary-button" type="button" disabled={!guess || isFallback || revealed || isSubmitting} onClick={submitGuess}>{revealed ? '已揭晓' : isSubmitting ? '正在核对' : '确认猜测'}</button></div>
        {feedback && <div className="rift-reveal-note">{feedback}</div>}
        {revealed && <div className="rift-reveal-note"><Sparkles size={15} />{confession.revealText || (confession.guessedCorrect ? '猜中了。羁绊彩蛋已记录。' : '猜错了。树洞暂时不肯承认是谁。')}</div>}
      </section>
      <AccessList participants={roster} onOpenSettings={onOpenSettings} />
    </div>
  );
};

export default function RiftPage({ onBackHub }) {
  const [activeTab, setActiveTab] = useState('square');
  const [hotSearches, setHotSearches] = useState(RIFT_HOT_SEARCHES);
  const [participants, setParticipants] = useState([]);
  const [autoGenerateEnabled, setAutoGenerateEnabled] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [riftRevision, setRiftRevision] = useState(0);
  const activeNote = useMemo(() => RIFT_TABS.find((tab) => tab.id === activeTab)?.note, [activeTab]);
  useEffect(() => {
    let active = true;
    Promise.all([getRiftChatRoster(), getRiftAutoGenerateEnabled()]).then(([roster, enabled]) => {
      if (!active) return;
      setParticipants(roster);
      setAutoGenerateEnabled(enabled);
    }).catch(() => { if (active) setSettingsStatus('设置读取失败'); });
    return () => { active = false; };
  }, []);
  const handleClearRiftData = async () => {
    if (!window.confirm('确定清空世界裂缝的全部本地内容吗？此操作不可恢复。')) return;
    try {
      await clearRiftData();
      setRiftRevision((value) => value + 1);
      setSettingsStatus('世界裂缝本地内容已清空');
    } catch {
      setSettingsStatus('清空失败，请稍后重试');
    }
  };
  const toggleParticipant = async (chatId, enabled) => {
    try {
      await setRiftChatEnabled(chatId, enabled);
      setParticipants((items) => items.map((item) => item.chatId === String(chatId) ? { ...item, enabled } : item));
      setRiftRevision((value) => value + 1);
      setSettingsStatus('准入名单已更新');
    } catch {
      setSettingsStatus('准入名单保存失败，请稍后重试');
    }
  };
  const toggleAutoGenerate = async (enabled) => {
    try {
      await setRiftAutoGenerateEnabled(enabled);
      setAutoGenerateEnabled(enabled);
      setSettingsStatus(enabled ? '自动生成已开启' : '自动生成已关闭；手动刷新仍可追加信号');
    } catch {
      setSettingsStatus('自动生成设置保存失败，请稍后重试');
    }
  };
  const renderTab = () => {
    if (activeTab === 'bets') return <BetsTab key={`bets-${riftRevision}`} participants={participants} onOpenSettings={() => setShowSettings(true)} />;
    if (activeTab === 'confessions') return <ConfessionsTab key={`confessions-${riftRevision}`} participants={participants} onOpenSettings={() => setShowSettings(true)} />;
    return <SquareTab key={`square-${riftRevision}`} participants={participants} onOpenSettings={() => setShowSettings(true)} onHotSearchesChange={setHotSearches} />;
  };
  return (
    <main className="rift-page">
      <RiftHeader onBack={onBackHub} onOpenSettings={() => setShowSettings(true)} />
      <div className="rift-shell">
        <HotSearches items={hotSearches} onSelect={(topic) => setActiveTab(topic === '竞猜赌局' ? 'bets' : topic === '盲盒树洞' ? 'confessions' : 'square')} />
        <section className="rift-intro-row">
          <div><p className="rift-eyebrow">A SHARED USER / MANY ROOMS</p><h2 data-glitch="裂缝里，所有未说完的话都有回声。">裂缝里，所有未说完的话都有回声。</h2><p>{activeNote}。这里的每个身份都来自一个独立聊天框。</p></div>
          <div className="rift-intro-mark"><span>R</span><span>01</span></div>
        </section>
        <nav className="rift-tabs" aria-label="世界裂缝板块">
          {RIFT_TABS.map((tab) => <button key={tab.id} type="button" className={activeTab === tab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.label}<span /></button>)}
          <button type="button" className="rift-alias-button"><Plus size={15} />管理我的马甲</button>
        </nav>
        {renderTab()}
      </div>
      {showSettings && <div className="rift-settings-backdrop" role="presentation" onClick={() => setShowSettings(false)}>
        <section className="rift-settings-panel" role="dialog" aria-modal="true" aria-labelledby="rift-settings-title" onClick={(event) => event.stopPropagation()}>
          <div className="rift-settings-heading"><div><span className="rift-section-label"><Settings2 size={15} />裂缝设置</span><h3 id="rift-settings-title">选择谁能进入裂缝</h3></div><button className="rift-small-icon" type="button" onClick={() => setShowSettings(false)} aria-label="关闭设置">×</button></div>
          <label className="rift-setting-switch"><span><strong>自动生成今日信号</strong><small>关闭后不自动请求模型；手动刷新仍可追加一批新内容。</small></span><input type="checkbox" checked={autoGenerateEnabled} onChange={(event) => toggleAutoGenerate(event.target.checked)} /></label>
          <div className="rift-settings-divider" />
          <div className="rift-settings-label">准入聊天框</div>
          <div className="rift-settings-roster">{participants.map((person) => <label className={`rift-setting-chat ${person.enabled ? '' : 'is-disabled'}`} key={person.chatId}><input type="checkbox" checked={person.enabled} onChange={(event) => toggleParticipant(person.chatId, event.target.checked)} /><span><strong>{person.characterName}</strong><small>{person.roomLabel}</small></span></label>)}</div>
          <button className="rift-danger-button" type="button" onClick={handleClearRiftData}>清空世界裂缝本地内容</button>
          {settingsStatus && <p className="rift-settings-status">{settingsStatus}</p>}
          <button className="rift-primary-button rift-settings-close" type="button" onClick={() => setShowSettings(false)}>完成</button>
        </section>
      </div>}
    </main>
  );
}
