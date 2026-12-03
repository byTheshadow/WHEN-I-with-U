// 文游分享预览：用户可改摘要、指定聊天室，也可直接离开而不发送。

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { FICTION_SHARE_SCOPE, SHARE_SUMMARY_MAX, cleanShareSummary } from './fictionShareModel';
import { generateFictionShareDraft } from './fictionShareAiService';
import { listFictionShareChats, prepareFictionShare, sendFictionShare } from './fictionShareService';
import './fictionShare.css';

const FictionShareSheet = ({
  saveId,
  scope,
  sessionStartNodeId,
  roundNodeId,
  exitAfterSend = false,
  onClose,
  onLeave,
  onSent,
}) => {
  const [preview, setPreview] = useState(undefined);
  const [chats, setChats] = useState([]);
  const [chatId, setChatId] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const abortRef = useRef(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      prepareFictionShare({ saveId, scope, sessionStartNodeId, roundNodeId }),
      listFictionShareChats(),
    ]).then(([loadedPreview, loadedChats]) => {
      if (!alive) return;
      setPreview(loadedPreview);
      setChats(loadedChats);
      const preferred = loadedChats.find((item) => item.id === loadedPreview?.preferredChatId);
      setChatId(preferred?.id ?? (loadedChats.length === 1 ? loadedChats[0].id : ''));
    }).catch((loadError) => {
      if (!alive) return;
      setPreview(null);
      setError(loadError?.message || '读取分享内容失败，请重新打开。');
    });
    return () => {
      alive = false;
      abortRef.current?.abort();
    };
  }, [saveId, scope, sessionStartNodeId, roundNodeId]);

  const handleGenerate = async () => {
    if (!preview || busyRef.current) return;
    busyRef.current = true;
    setBusy('generating');
    setError('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      setDraft(await generateFictionShareDraft(preview, { signal: controller.signal }));
    } catch (generateError) {
      if (!controller.signal.aborted) setError(generateError?.message || '生成失败，可以重试或手动填写。');
    } finally {
      busyRef.current = false;
      abortRef.current = null;
      setBusy('');
    }
  };

  const handleSend = async () => {
    if (!preview || !chatId || !cleanShareSummary(draft) || busyRef.current) return;
    busyRef.current = true;
    setBusy('sending');
    setError('');
    try {
      const result = await sendFictionShare({ preview, chatId, summary: draft });
      onSent?.(result);
    } catch (sendError) {
      setError(sendError?.message || '发送失败，请再试一次。');
    } finally {
      busyRef.current = false;
      setBusy('');
    }
  };

  const rangeLabel = preview
    ? preview.from === preview.to ? `第 ${preview.from} 段` : `第 ${preview.from}-${preview.to} 段`
    : '';

  return (
    <div className="fic-share-layer" role="dialog" aria-modal="true" aria-label="分享文游摘要">
      <header className="fic-share-header">
        <button type="button" className="fic-share-back" onClick={onClose} disabled={busy === 'sending'} aria-label="继续游玩">
          <ArrowLeft size={18} strokeWidth={1.7} />
        </button>
        <div>
          <div className="fic-share-eyebrow">Story Note</div>
          <h2>把故事讲给 TA 听</h2>
        </div>
      </header>

      <div className="fic-share-scroll">
        {preview === undefined && <p className="fic-share-hint">正在整理这段故事……</p>}
        {preview === null && !error && (
          <p className="fic-share-hint">这次还没有新的剧情。可以继续玩，或直接返回书架。</p>
        )}
        {preview && (
          <>
            <div className="fic-share-paper">
              <div className="fic-share-kicker">互动文游 · {scope === FICTION_SHARE_SCOPE.ROUND ? '本轮' : '本次游玩'}</div>
              <div className="fic-share-title">《{preview.title}》</div>
              <div className="fic-share-range">{rangeLabel} · {preview.nodes.length} 段剧情</div>
            </div>
            <p className="fic-share-hint">只会分享当前故事线上的内容。发送前可以修改；角色会知道这是你玩的虚构故事。</p>
            <div className="fic-share-field-head">
              <label htmlFor="fic-share-draft">想告诉 TA 的摘要</label>
              <button type="button" onClick={handleGenerate} disabled={Boolean(busy)}>
                {busy === 'generating' ? '正在整理……' : draft ? '重新生成' : 'AI 帮我整理'}
              </button>
            </div>
            <textarea
              id="fic-share-draft"
              className="fic-share-textarea"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={SHARE_SUMMARY_MAX}
              disabled={Boolean(busy)}
              placeholder="写下这次故事里发生了什么、你做了什么选择……"
              rows={7}
            />
            <div className="fic-share-count">{draft.length}/{SHARE_SUMMARY_MAX}</div>

            <label className="fic-share-chat-label" htmlFor="fic-share-chat">发送到</label>
            {chats.length > 0 ? (
              <select
                id="fic-share-chat"
                className="fic-share-select"
                value={chatId}
                onChange={(event) => setChatId(Number(event.target.value) || '')}
                disabled={Boolean(busy)}
              >
                <option value="">选择一个聊天室</option>
                {chats.map((chat) => (
                  <option key={chat.id} value={chat.id}>{chat.label} · {chat.characterName} · #{chat.id}</option>
                ))}
              </select>
            ) : (
              <p className="fic-share-hint">还没有可接收摘要的聊天室。建立聊天后再来分享。</p>
            )}
          </>
        )}
        {error && <p className="fic-share-error" role="alert">{error}</p>}
      </div>

      <footer className="fic-share-actions">
        {preview && (
          <button type="button" className="fic-share-send" onClick={handleSend} disabled={Boolean(busy) || !chatId || !cleanShareSummary(draft)}>
            <Send size={16} strokeWidth={1.8} /> {busy === 'sending' ? '正在发送……' : '发送摘要卡片'}
          </button>
        )}
        {exitAfterSend ? (
          <button type="button" className="fic-share-plain" onClick={onLeave} disabled={busy === 'sending'}>
            不发送，返回书架
          </button>
        ) : (
          <button type="button" className="fic-share-plain" onClick={onClose} disabled={busy === 'sending'}>
            继续游玩
          </button>
        )}
      </footer>
    </div>
  );
};

export default FictionShareSheet;
