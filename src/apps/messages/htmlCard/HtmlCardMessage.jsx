import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Code2, RotateCcw } from 'lucide-react';
import { triggerGlobalToast } from '../../../components/NotificationToast';
import { HTML_CARD_STATUS } from './htmlCardConstants';
import { reconcileInterruptedHtmlCard, retryHtmlCardMaking } from './htmlCardService';
import './html-card.css';

const HtmlCardPlayer = lazy(() => import('./HtmlCardPlayer'));
const HTML_CARD_PLAYER_OPEN_EVENT = 'html-card-player-open';

const HtmlCardMessage = ({ message, character }) => {
  const [open, setOpen] = useState(false);
  const metadata = message?.metadata || {};
  const status = metadata.status || HTML_CARD_STATUS.MAKING;
  const characterName = character?.name || '对方';

  useEffect(() => {
    if (![HTML_CARD_STATUS.MAKING, HTML_CARD_STATUS.QUEUED].includes(status) || !message?.id) return;
    reconcileInterruptedHtmlCard(message)
      .then((changed) => {
        if (changed && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId: message.chatId } }));
        }
      })
      .catch((error) => console.warn('[HtmlCard] 检查制作状态失败：', error));
  }, [message, status]);

  // 聊天列表里可以有很多卡片，但整个应用同时只保留一个网页 iframe。
  // 打开另一张时，先前的播放器会卸载，避免多个脚本页面同时占用内存。
  useEffect(() => {
    const closeWhenAnotherOpens = (event) => {
      if (event.detail?.messageId !== message?.id) setOpen(false);
    };
    window.addEventListener(HTML_CARD_PLAYER_OPEN_EVENT, closeWhenAnotherOpens);
    return () => window.removeEventListener(HTML_CARD_PLAYER_OPEN_EVENT, closeWhenAnotherOpens);
  }, [message?.id]);

  const openPlayer = () => {
    window.dispatchEvent(new CustomEvent(HTML_CARD_PLAYER_OPEN_EVENT, { detail: { messageId: message.id } }));
    setOpen(true);
  };

  const handleRetry = async () => {
    try {
      const result = await retryHtmlCardMaking({ messageId: message.id });
      if (!result.started && result.reason === 'busy') {
        triggerGlobalToast({ title: '还在制作中', content: '上一张网页卡片还没有完成，请稍等一下。' });
      }
    } catch (error) {
      console.warn('[HtmlCard] 重试失败：', error);
      triggerGlobalToast({ title: '重试失败', content: '网页卡片没有重新开始，请稍后再试。' });
    }
  };

  if (status === HTML_CARD_STATUS.DELETED) {
    return <div className="html-card-message html-card-message--muted">这张网页卡片已经删除了。</div>;
  }

  if (status === HTML_CARD_STATUS.FAILED) {
    return (
      <div className="html-card-message">
        <div className="html-card-message__eyebrow"><Code2 size={14} /> HTML CARD · 失败</div>
        <strong>这次没有制作成功</strong>
        <p>{metadata.errorText || '网页代码没有通过检查。'}</p>
        <button type="button" className="html-card-message__button" onClick={handleRetry}>
          <RotateCcw size={13} /> 重试
        </button>
      </div>
    );
  }

  if (status !== HTML_CARD_STATUS.READY) {
    return <div className="html-card-message"><div className="html-card-message__eyebrow"><Code2 size={14} /> HTML CARD</div><strong>{status === HTML_CARD_STATUS.QUEUED ? '已排队，上一张完成后开始' : `${characterName}正在做一张网页卡片`}</strong><div className="html-card-message__progress" /></div>;
  }

  return (
    <>
      <button type="button" className="html-card-message html-card-message--ready" onClick={openPlayer}>
        <div className="html-card-message__eyebrow"><Code2 size={14} /> HTML CARD · 点击查看</div>
        <strong>{metadata.title || '网页卡片'}</strong>
        <p>{metadata.description || '一张由角色制作的小网页卡片。'}</p>
        <span className="html-card-message__author">{characterName} 制作 · 在隔离环境中打开</span>
      </button>
      {open && (
        <Suspense fallback={null}>
          <HtmlCardPlayer message={message} characterName={characterName} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
};

export default HtmlCardMessage;
