import React from 'react';
import { ArrowLeft, ChevronRight, MessageSquareText, RotateCcw } from 'lucide-react';

const modeNames = { rp: '角色扮演', work: '工作模式', real: '现实模式' };

function formatUpdatedAt(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

export default function RadioChatPicker({ character, chats, error, sessions, onSelect, onBack, onRetry }) {
  return <section className="radio-chat-picker">
    <div className="radio-picker-heading">
      <div className="radio-picker-icon"><MessageSquareText size={20} /></div>
      <div><h3>选择本局聊天窗</h3><p>搭档 · {character.name}</p></div>
    </div>
    <p className="radio-picker-explainer">这个角色有多个聊天窗。请选择本局绑定的窗口，游戏结束后，结果会写回该窗口。</p>
    {chats === null ? <p className="radio-picker-empty" role="status">正在读取聊天窗……</p> :
      error ? <div className="radio-picker-empty" role="alert"><p>{error}</p>
        <button className="radio-retry" onClick={onRetry}><RotateCcw size={15} />重新读取</button></div> :
      !chats.length ? <div className="radio-picker-empty"><p>这个角色还没有聊天窗。请先在消息中建立聊天，再回来开局。</p>
        <button className="radio-retry" onClick={onRetry}><RotateCcw size={15} />重新读取</button></div> :
      <div className="radio-chat-list">{chats.map(chat => {
        const updated = formatUpdatedAt(chat.updatedAt);
        const session = sessions.get(chat.id);
        return <button type="button" className={'radio-chat-option' + (session ? ' is-bound' : '')} key={chat.id} onClick={() => onSelect(chat)}>
          <span className="radio-chat-option-text">
            <strong className="radio-chat-title">{chat.title || character.name + '的聊天窗'}</strong>
            <span className="radio-chat-meta"><small>{modeNames[chat.mode] || chat.mode || '聊天'}</small><small>窗口 #{chat.id}</small></span>
            {updated && <small>最近更新 {updated}</small>}
            {session && <span className="radio-chat-badge">{['won', 'ended'].includes(session.phase) ? '已绑定 · 查看上局' : '已绑定 · 继续对局'}</span>}
          </span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>;
      })}</div>}
    <button type="button" className="radio-picker-back" onClick={onBack}><ArrowLeft size={15} />返回选择搭档</button>
  </section>;
}
