import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ShieldCheck, X } from 'lucide-react';
import { buildToyDocument } from '../toys/toySandbox';
import { getHtmlCard } from './htmlCardService';
import './html-card.css';

const HtmlCardPlayer = ({ message, characterName, onClose }) => {
  const [card, setCard] = useState(null);
  const [missing, setMissing] = useState(false);
  const cardId = message?.metadata?.cardId;

  useEffect(() => {
    let cancelled = false;
    getHtmlCard(cardId).then((row) => {
      if (cancelled) return;
      setCard(row);
      setMissing(!row);
    }).catch(() => { if (!cancelled) setMissing(true); });
    return () => { cancelled = true; };
  }, [cardId]);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose?.(); };
    const onVisibilityChange = () => { if (document.hidden) onClose?.(); };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [onClose]);

  const srcDoc = useMemo(() => (card?.html ? buildToyDocument(card.html) : ''), [card]);
  const title = card?.title || message?.metadata?.title || '网页卡片';

  return createPortal(
    <div className="html-card-player__backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section className="html-card-player" role="dialog" aria-modal="true" aria-label={title}>
        <header className="html-card-player__header">
          <div><strong>{title}</strong><span>由 {characterName} 制作</span></div>
          <button type="button" aria-label="关闭" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="html-card-player__stage">
          {card && <iframe title={title} sandbox="allow-scripts" srcDoc={srcDoc} />}
          {missing && <p>这张卡片的内容找不到了，可能已经被清理。</p>}
          {!card && !missing && <p>正在打开……</p>}
        </div>
        <footer><ShieldCheck size={13} /> 在隔离环境中运行，无法读取聊天和设置</footer>
      </section>
    </div>,
    document.body,
  );
};

export default HtmlCardPlayer;
