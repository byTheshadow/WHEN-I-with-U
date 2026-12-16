import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Feather } from 'lucide-react';
import { liveQuery } from 'dexie';

import {
  dismissTrueWords,
  getActiveTrueWords,
  markTrueWordsOpened,
  syncTrueWordsFromRecentMessages,
} from './trueWordsService';
import { TRUE_WORDS_EVENT, TRUE_WORDS_MAX_VIEWS } from './trueWordsConstants';
import './trueWordsStrip.css';

const TrueWordsStrip = ({ chatId, character, enabled = true }) => {
  const [notice, setNotice] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!enabled || chatId == null) {
      setNotice(null);
      setOpen(false);
      return undefined;
    }

    const subscription = liveQuery(() => getActiveTrueWords(chatId)).subscribe({
      next: (row) => {
        setNotice(row);
        if (!row) setOpen(false);
      },
      error: () => setNotice(null),
    });

    void syncTrueWordsFromRecentMessages(chatId, character?.id);

    const refresh = (event) => {
      if (event?.detail?.chatId != null && event.detail.chatId !== chatId) return;
      void syncTrueWordsFromRecentMessages(chatId, character?.id);
    };

    window.addEventListener(TRUE_WORDS_EVENT, refresh);
    window.addEventListener('new-local-message-inserted', refresh);
    return () => {
      subscription.unsubscribe();
      window.removeEventListener(TRUE_WORDS_EVENT, refresh);
      window.removeEventListener('new-local-message-inserted', refresh);
    };
  }, [chatId, character?.id, enabled]);

  if (!enabled || !notice?.text) return null;

  const remaining = Math.max(0, TRUE_WORDS_MAX_VIEWS - Number(notice.viewCount || 0));

  const handleToggle = async () => {
    if (open) {
      setOpen(false);
      if (Number(notice.viewCount || 0) >= TRUE_WORDS_MAX_VIEWS) {
        await dismissTrueWords(notice.id);
      }
      return;
    }

    const next = await markTrueWordsOpened(notice.id);
    if (!next) {
      setOpen(false);
      return;
    }
    setNotice(next);
    setOpen(true);
  };

  return (
    <div className="true-words-strip">
      <button
        type="button"
        className="true-words-toggle"
        onClick={() => void handleToggle()}
        aria-expanded={open}
      >
        <span className="true-words-toggle-icon" aria-hidden="true">
          <Feather size={13} />
        </span>
        <span className="true-words-toggle-copy">
          <span className="true-words-kicker">
            {open
              ? (remaining <= 0 ? '这是最后一次' : `还可以再看 ${remaining} 次`)
              : '有一句真心话'}
          </span>
          <span className="true-words-title">
            {open ? `${character?.name || 'TA'}没有说出口的话` : '点开才看'}
          </span>
        </span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>

      <div className={`true-words-panel${open ? ' is-open' : ''}`}>
        <p className="true-words-body">{notice.text}</p>
      </div>
    </div>
  );
};

export default TrueWordsStrip;
