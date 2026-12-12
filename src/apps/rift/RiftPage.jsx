import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  RIFT_TABS,
} from './riftData';
import './rift.css';
import './riftOverrides.css';
import { appendRiftReply, clearRiftData, getRiftAlias, getRiftSquareThreads, purgeExpiredRiftData, setRiftAlias } from './riftService';
import { extractRiftSignals, getRiftAccessConfigured, getRiftAutoGenerateEnabled, getRiftChatRoster, getRiftEligibleChats, setRiftAccessConfigured, setRiftAutoGenerateEnabled, setRiftChatEnabled } from './riftSignalService';
import { generateRiftSquareContent, getRiftHotSearches } from './riftContentService';
import { generateRiftBet, revealRiftBet, saveRiftBetChoice } from './riftBetService';
import { generateRiftConfession, submitRiftConfessionGuess } from './riftConfessionService';
import RiftModal from './RiftModal';

const Pill = ({ children, tone = 'default' }) => (
  <span className={`rift-pill rift-pill-${tone}`}>{children}</span>
);

const getSignalStatusLabel = (status) => ({
  loading: '正在整理今日信号',
  disabled: '自动生成已关闭',
  insufficient_chats: '暂时没有足够的裂缝信号',
  insufficient_messages: '暂时没有足够的裂缝信号',
  insufficient_signals: '暂时没有足够的裂缝信号',
  no_api_config: '等待模型配置',
  invalid_response: '今日信号格式无效，请重试',
  model_error: '模型暂时不可用，请稍后重试',
  cached: '今日信号已整理',
  ok: '今日信号已更新',
  error: '今日信号读取失败，请重试',
}[status] || '正在接收今日信号');

const RiftHeader = ({ onBack, onOpenSettings, settingsDisabled = false }) => (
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
      <button className="rift-icon-button" type="button" onClick={onOpenSettings} aria-label="裂缝设置" title="裂缝设置" disabled={settingsDisabled}>
        <Settings2 size={18} />
      </button>
    </div>
  </header>
);

const HotSearches = ({ onSelect, items = [] }) => (
  <section className="rift-hotline" aria-label="每日热搜">
    <div className="rift-section-label"><Flame size={15} />每日热搜</div>
    <div className="rift-hot-list">
      {items.length ? items.map((item) => (
        <button key={`${item.dayKey || 'today'}-${item.rank}`} type="button" className="rift-hot-item" onClick={() => onSelect(item.topic)}>
          <span className="rift-hot-rank">{item.rank}</span>
          <span className="rift-hot-title">{item.title}</span>
          <ChevronRight size={14} />
        </button>
      )) : <div className="rift-hot-empty">等待 AI 整理今日热搜</div>}
    </div>
  </section>
);

const RiftEmptyState = ({ title, detail, actionLabel, onAction, busy = false }) => (
  <div className="rift-empty-panel">
    <LockKeyhole size={18} />
    <strong>{title}</strong>
    <span>{detail}</span>
    {onAction && <button className="rift-primary-button" type="button" onClick={onAction} disabled={busy}>{busy ? '正在重新生成' : actionLabel}</button>}
  </div>
);

const RiftAccessGate = ({ participants, onToggle, onEnter, onClose, isEntering, status, loading = false }) => {
  const enabledCount = participants.filter((person) => person.enabled).length;
  const canEnter = enabledCount >= 3 && !isEntering && !loading;
  const accessHint = loading
    ? { tone: 'loading', title: '正在检查可用聊天框', detail: '读取完成后会告诉你还需要多少个聊天框。' }
    : enabledCount < 3
      ? {
        tone: 'blocked',
        title: '暂时不能进入世界裂缝',
        detail: participants.length < 3
          ? `目前只有 ${participants.length} 个可用聊天框，至少需要 3 个。请先创建更多聊天框。`
          : `目前已选择 ${enabledCount} 个聊天框，还需要选择 ${3 - enabledCount} 个。`,
      }
      : { tone: 'ready', title: '已满足进入条件', detail: '至少 3 个准入聊天框会被提炼为裂缝信号。' };
  return (
    <RiftModal titleId="rift-access-gate-title" title="先选择谁能进入这道裂缝" eyebrow="ACCESS CONTROL / BEFORE ENTRY" onClose={onClose} wide footer={!loading && <><span>{enabledCount} / {participants.length} 个聊天框已选择</span><button className="rift-primary-button" type="button" disabled={!canEnter} onClick={onEnter}>{isEntering ? '正在打开裂缝' : '进入世界裂缝'}</button></>}>
      <div className={`rift-access-hint is-${accessHint.tone}`} role="status">
        <span className="rift-access-hint-icon" aria-hidden="true">{accessHint.tone === 'ready' ? '✓' : '!'}</span>
        <div><strong>{accessHint.title}</strong><p>{accessHint.detail}</p></div>
      </div>
      <p className="rift-gate-intro">只有你准入的聊天框会被提炼。你可以随时调整名单，世界裂缝不会读取未准入聊天框。</p>
      <div className="rift-gate-roster">
        {loading ? <RiftEmptyState title="正在读取准入名单" detail="请稍候。" /> : participants.length ? participants.map((person) => (
          <label className={`rift-gate-chat ${person.enabled ? 'is-selected' : ''}`} key={person.chatId}>
            <input type="checkbox" checked={person.enabled} onChange={(event) => onToggle(person.chatId, event.target.checked)} />
            <span><strong>{person.characterName}</strong><small>{person.roomLabel}</small></span>
            <span className="rift-gate-check">{person.enabled ? '准入' : '不进入'}</span>
          </label>
        )) : <RiftEmptyState title="没有可用聊天框" detail="请先创建至少 3 个聊天框，再进入世界裂缝。" />}
      </div>
      {status && <p className="rift-settings-status">{status}</p>}
    </RiftModal>
  );
};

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

const SquareTab = ({ onHotSearchesChange, participants, onOpenSettings, aliasName, suppressAuto }) => {
  const [replyingTo, setReplyingTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [threads, setThreads] = useState([]);
  const [signalStatus, setSignalStatus] = useState('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      await purgeExpiredRiftData();
      const signalResult = suppressAuto ? { status: 'disabled' } : await extractRiftSignals();
      const contentResult = signalResult.status === 'disabled'
        ? { status: 'disabled', hotSearches: [] }
        : await generateRiftSquareContent();
      const hotSearches = contentResult.hotSearches?.length ? contentResult.hotSearches : await getRiftHotSearches();
      const storedThreads = await getRiftSquareThreads();
      if (active) {
        setSignalStatus(contentResult.status === 'cached' ? signalResult.status : contentResult.status);
        setThreads(storedThreads);
        onHotSearchesChange?.(hotSearches);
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
       setThreads(storedThreads);
       onHotSearchesChange?.(hotSearches);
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
    const reply = await appendRiftReply({ postId: replyingTo.id, handle: aliasName, text });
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
          <button className="rift-refresh-button" type="button" onClick={refreshSignals} disabled={isRefreshing}><RefreshCw size={14} />重新生成</button>
        </div>
        {threads.length ? threads.map((thread) => <ThreadCard key={thread.id} thread={thread} onReply={setReplyingTo} />) : <RiftEmptyState title={signalStatus === 'loading' ? '正在等待 AI 生成裂缝内容' : '还没有真实裂缝内容'} detail={signalStatus === 'loading' ? '正在读取准入聊天框并整理今日信号，请稍候。' : getSignalStatusLabel(signalStatus)} actionLabel="重新生成" onAction={refreshSignals} busy={isRefreshing} />}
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

const BetsTab = ({ participants, onOpenSettings, suppressAuto }) => {
  const [bet, setBet] = useState(null);
  const [choice, setChoice] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [status, setStatus] = useState('loading');
  const [isRevealing, setIsRevealing] = useState(false);
  const requestId = useRef(0);
  const loadingRef = useRef(false);
  const loadBet = async ({ force = false } = {}) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const currentRequest = ++requestId.current;
    setStatus('loading');
    try {
      const result = await generateRiftBet({ force });
      if (currentRequest !== requestId.current) return;
      setStatus(result.status);
      setBet(result.bet || null);
      setChoice(result.bet?.userChoice || '');
      setRevealed(Boolean(result.bet?.revealed));
    } catch {
      if (currentRequest === requestId.current) setStatus('model_error');
    } finally {
      loadingRef.current = false;
    }
  };
  useEffect(() => {
    if (suppressAuto) { setStatus('disabled'); } else { loadBet(); }
    return () => { requestId.current++; };
  }, []);
  const choose = async (option) => {
    if (!bet || revealed) return;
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
        {bet ? <>
          <div className="rift-card-topline"><Pill tone="amber">{revealed ? '已揭晓' : status === 'loading' ? '正在开盘' : status === 'choice_error' ? '选择未保存' : '等待揭晓'}</Pill><span>{bet.openingLine || '依据最近聊天记录推断'}</span><button className="rift-inline-action" type="button" onClick={() => loadBet({ force: true })} disabled={status === 'loading'}><RefreshCw size={13} />重roll</button></div>
          <h2>{bet.question}</h2>
          <div className="rift-option-grid">
            {bet.options.map((option) => <button key={option} type="button" disabled={revealed} className={`rift-option ${choice === option ? 'is-selected' : ''}`} onClick={() => choose(option)}>{option}<span>{option === choice ? '你的选择' : '等待下注'}</span></button>)}
          </div>
          <div className="rift-bet-footer"><span>你的选择：{choice || '尚未下注'}</span><button className="rift-primary-button" type="button" disabled={!choice || !bet.id || revealed || isRevealing} onClick={reveal}>{revealed ? '已揭晓' : isRevealing ? '正在判断' : '手动揭晓'}</button></div>
          {revealed && <div className="rift-reveal-note"><Sparkles size={15} />结果：{bet.winningOption}。{bet.revealReason}</div>}
        </> : <RiftEmptyState title={status === 'loading' ? '正在等待 AI 开盘' : '等待真实赌局'} detail={status === 'loading' ? '正在根据准入聊天内容生成新的竞猜，请稍候。' : getSignalStatusLabel(status)} actionLabel="重新生成" onAction={() => loadBet({ force: true })} busy={status === 'loading'} />}
      </section>
      <AccessList participants={participants} onOpenSettings={onOpenSettings} />
    </div>
  );
};

const ConfessionsTab = ({ participants: roster, onOpenSettings, suppressAuto }) => {
  const [confession, setConfession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [guess, setGuess] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [status, setStatus] = useState('loading');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const requestId = useRef(0);
  const loadingRef = useRef(false);
  const loadConfession = async ({ force = false } = {}) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const currentRequest = ++requestId.current;
    setStatus('loading');
    setFeedback('');
    try {
      const signalResult = await extractRiftSignals({ force });
      const [result, chats] = await Promise.all([generateRiftConfession({ now: new Date(), force }), getRiftEligibleChats(null)]);
      if (currentRequest !== requestId.current) return;
      setStatus(result.status || signalResult.status || 'error');
      if (result.confession) {
        setConfession(result.confession);
        setGuess(result.confession.userGuess || '');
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
        setGuess('');
        setRevealed(false);
        setParticipants([]);
      }
    } catch {
      if (currentRequest === requestId.current) {
        setStatus('model_error');
        setFeedback('树洞暂时无法整理，请稍后重试。');
      }
    } finally {
      loadingRef.current = false;
    }
  };
  useEffect(() => {
    if (suppressAuto) { setStatus('disabled'); } else { loadConfession(); }
    return () => { requestId.current++; };
  }, []);
  const submitGuess = async () => {
    if (!guess || !confession || revealed || isSubmitting) return;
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
        {confession ? <>
          <div className="rift-card-topline"><Pill tone="violet">匿名树洞</Pill><span>{status === 'loading' ? '正在整理今日线索' : '只留下语气和线索'}</span><button className="rift-inline-action" type="button" onClick={() => loadConfession({ force: true })} disabled={status === 'loading'}><RefreshCw size={13} />重roll</button></div>
          <blockquote>“{confession.text}”</blockquote>
          <div className="rift-clue-list">{confession.clues.map((clue) => <span key={clue}>{clue}</span>)}</div>
          <div className="rift-guess-row"><select value={guess} onChange={(event) => setGuess(event.target.value)} disabled={revealed || isSubmitting}><option value="">猜猜是谁发的</option>{participants.map((person) => <option key={`${person.id}-${person.room}`} value={person.id}>{person.name} · {person.room}</option>)}</select><button className="rift-primary-button" type="button" disabled={!guess || revealed || isSubmitting} onClick={submitGuess}>{revealed ? '已揭晓' : isSubmitting ? '正在核对' : '确认猜测'}</button></div>
        </> : <RiftEmptyState title={status === 'loading' ? '正在等待 AI 整理树洞' : '等待真实树洞'} detail={status === 'loading' ? '正在根据准入聊天内容生成匿名树洞，请稍候。' : getSignalStatusLabel(status)} actionLabel="重新生成" onAction={() => loadConfession({ force: true })} busy={status === 'loading'} />}
        {feedback && <div className="rift-reveal-note">{feedback}</div>}
        {revealed && <div className="rift-reveal-note"><Sparkles size={15} />{confession.revealText || (confession.guessedCorrect ? '猜中了。羁绊彩蛋已记录。' : '猜错了。树洞暂时不肯承认是谁。')}</div>}
      </section>
      <AccessList participants={roster} onOpenSettings={onOpenSettings} />
    </div>
  );
};

export default function RiftPage({ onBackHub }) {
  const [activeTab, setActiveTab] = useState('square');
  const [hotSearches, setHotSearches] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [autoGenerateEnabled, setAutoGenerateEnabled] = useState(true);
  const [accessConfigured, setAccessConfigured] = useState(null);
  const [aliasName, setAliasName] = useState('夜航马甲');
  const [aliasInput, setAliasInput] = useState('夜航马甲');
  const [showSettings, setShowSettings] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState('');
  const [riftRevision, setRiftRevision] = useState(0);
  const [suppressAuto, setSuppressAuto] = useState(false);
  const [isEntering, setIsEntering] = useState(false);
  const [isSavingAlias, setIsSavingAlias] = useState(false);
  const activeNote = useMemo(() => RIFT_TABS.find((tab) => tab.id === activeTab)?.note, [activeTab]);
  useEffect(() => {
    let active = true;
    Promise.all([getRiftChatRoster(), getRiftAutoGenerateEnabled(), getRiftAccessConfigured(), getRiftAlias()]).then(([roster, enabled, configured, alias]) => {
      if (!active) return;
      setParticipants(roster);
      setAutoGenerateEnabled(enabled);
      setAccessConfigured(configured);
      setAliasName(alias);
      setAliasInput(alias);
    }).catch(() => { if (active) setSettingsStatus('设置读取失败'); });
    return () => { active = false; };
  }, []);
  const handleClearRiftData = async () => {
    if (!window.confirm('确定清空世界裂缝的全部本地内容吗？此操作不可恢复。')) return;
    try {
      await clearRiftData();
      setHotSearches([]);
      setSuppressAuto(true);
      setRiftRevision((value) => value + 1);
      setSettingsStatus('世界裂缝本地内容已清空');
    } catch {
      setSettingsStatus('清空失败，请稍后重试');
    }
  };
  const toggleParticipant = async (chatId, enabled) => {
    try {
      await setRiftChatEnabled(chatId, enabled);
      setSuppressAuto(false);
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
  const enterRift = async () => {
    if (participants.filter((person) => person.enabled).length < 3 || isEntering) return;
    setIsEntering(true);
    try {
      await setRiftAccessConfigured(true);
      setAccessConfigured(true);
      setSettingsStatus('');
    } catch {
      setSettingsStatus('准入设置保存失败，请稍后重试');
    } finally {
      setIsEntering(false);
    }
  };
  const saveAlias = async () => {
    if (isSavingAlias) return;
    setIsSavingAlias(true);
    try {
      const savedAlias = await setRiftAlias(aliasInput);
      setAliasName(savedAlias);
      setAliasInput(savedAlias);
      setRiftRevision((value) => value + 1);
      setSettingsStatus('马甲已保存');
    } catch {
      setSettingsStatus('马甲不能为空或保存失败');
    } finally {
      setIsSavingAlias(false);
    }
  };
  const renderTab = () => {
    if (activeTab === 'bets') return <BetsTab key={`bets-${riftRevision}`} participants={participants} suppressAuto={suppressAuto} onOpenSettings={() => setShowSettings(true)} />;
    if (activeTab === 'confessions') return <ConfessionsTab key={`confessions-${riftRevision}`} participants={participants} suppressAuto={suppressAuto} onOpenSettings={() => setShowSettings(true)} />;
    return <SquareTab key={`square-${riftRevision}`} participants={participants} aliasName={aliasName} suppressAuto={suppressAuto} onOpenSettings={() => setShowSettings(true)} onHotSearchesChange={setHotSearches} />;
  };
  return (
    <main className="rift-page">
      <RiftHeader onBack={onBackHub} onOpenSettings={() => setShowSettings(true)} settingsDisabled={!accessConfigured} />
      <div className="rift-shell">
        {accessConfigured === true ? <>
        <HotSearches items={hotSearches} onSelect={(topic) => setActiveTab(topic === '竞猜赌局' ? 'bets' : topic === '盲盒树洞' ? 'confessions' : 'square')} />
        <section className="rift-intro-row">
          <div><p className="rift-eyebrow">A SHARED USER / MANY ROOMS</p><h2 data-glitch="裂缝里，所有未说完的话都有回声。">裂缝里，所有未说完的话都有回声。</h2><p>{activeNote}。这里的每个身份都来自一个独立聊天框。</p></div>
          <div className="rift-intro-mark"><span>R</span><span>01</span></div>
        </section>
        <nav className="rift-tabs" aria-label="世界裂缝板块">
          {RIFT_TABS.map((tab) => <button key={tab.id} type="button" className={activeTab === tab.id ? 'is-active' : ''} onClick={() => setActiveTab(tab.id)}>{tab.label}<span /></button>)}
          <button type="button" className="rift-alias-button" onClick={() => setShowSettings(true)}><Plus size={15} />管理我的马甲</button>
        </nav>
        {renderTab()}
        </> : <RiftEmptyState title="裂缝尚未开启" detail="请先完成准入选择。" />}
      </div>
      {accessConfigured !== true && <RiftAccessGate participants={participants} onToggle={toggleParticipant} onEnter={enterRift} onClose={onBackHub} isEntering={isEntering} status={settingsStatus} loading={accessConfigured === null} />}
      {showSettings && accessConfigured && <RiftModal titleId="rift-settings-title" title="选择谁能进入裂缝" eyebrow="WORLD RIFT / SETTINGS" onClose={() => setShowSettings(false)} footer={<button className="rift-primary-button rift-settings-close" type="button" onClick={() => setShowSettings(false)}>完成</button>}>
          <label className="rift-setting-switch"><span><strong>自动生成今日信号</strong><small>关闭后不自动请求模型；手动刷新仍可追加一批新内容。</small></span><input type="checkbox" checked={autoGenerateEnabled} onChange={(event) => toggleAutoGenerate(event.target.checked)} /></label>
          <div className="rift-settings-divider" />
          <div className="rift-settings-label">我的马甲</div>
          <div className="rift-alias-editor"><input value={aliasInput} maxLength={80} onChange={(event) => setAliasInput(event.target.value)} placeholder="输入一个裂缝署名" /><button className="rift-primary-button" type="button" onClick={saveAlias} disabled={isSavingAlias}>{isSavingAlias ? '正在保存' : '保存马甲'}</button></div>
          <div className="rift-settings-divider" />
          <div className="rift-settings-label">准入聊天框</div>
          <div className="rift-settings-roster">{participants.map((person) => <label className={`rift-setting-chat ${person.enabled ? '' : 'is-disabled'}`} key={person.chatId}><input type="checkbox" checked={person.enabled} onChange={(event) => toggleParticipant(person.chatId, event.target.checked)} /><span><strong>{person.characterName}</strong><small>{person.roomLabel}</small></span></label>)}</div>
          <button className="rift-danger-button" type="button" onClick={handleClearRiftData}>清空世界裂缝本地内容</button>
          {settingsStatus && <p className="rift-settings-status">{settingsStatus}</p>}
      </RiftModal>}
    </main>
  );
}
