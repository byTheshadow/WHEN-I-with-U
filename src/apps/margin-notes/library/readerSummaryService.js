// 退出阅读时，将本次统计和可选回顾送到书籍绑定的聊天室。

import db from '../../../db';

const removeEmoji = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

const positiveInteger = (value) => Math.max(0, Math.round(Number(value) || 0));

export const buildReadingSummaryContent = (metadata) => {
  const title = metadata.bookTitle || '未命名书籍';
  const chapter = metadata.chapterTitle ? `，读到「${metadata.chapterTitle}」` : '';
  const recapText = metadata.recap ? `回顾：${metadata.recap}` : '';
  return `我这次读了《${title}》${chapter}，阅读 ${metadata.minutes} 分钟、${metadata.chaptersRead} 节，新增 ${metadata.newAnnotations} 条批注和 ${metadata.newComments} 条留言，当前进度 ${metadata.percent}%。${recapText}`;
};

/** 更新当前书在绑定聊天室里的旧卡片，或另发一张。 */
export const sendReadingSummary = async ({ book, stats, recap, mode = 'update' }) => {
  if (!book?.id || !book.chatId) throw new Error('这本书没有绑定可用的聊天室。');

  const timestamp = new Date().toISOString();
  const messageId = await db.transaction('rw', db.readerBooks, db.chats, db.messages, async () => {
    const [currentBook, chat] = await Promise.all([
      db.readerBooks.get(book.id),
      db.chats.get(book.chatId),
    ]);
    if (!currentBook || currentBook.chatId !== book.chatId || !chat) {
      throw new Error('书籍或绑定的聊天室已变化，请重新打开阅读页。');
    }

    const metadata = {
      bookId: currentBook.id,
      bookTitle: removeEmoji(currentBook.title) || '未命名书籍',
      chapterTitle: removeEmoji(stats.chapterTitle),
      minutes: positiveInteger(stats.minutes),
      chaptersRead: positiveInteger(stats.chaptersRead),
      newAnnotations: positiveInteger(stats.newAnnotations),
      newComments: positiveInteger(stats.newComments),
      percent: Math.min(100, positiveInteger(stats.percent)),
      recap: removeEmoji(recap).slice(0, 160),
      updatedAt: timestamp,
    };
    const content = buildReadingSummaryContent(metadata);
    const existing = mode === 'update' && currentBook.summaryMessageId
      ? await db.messages.get(currentBook.summaryMessageId)
      : null;

    let id;
    if (existing?.type === 'reading_summary'
      && existing.chatId === chat.id
      && existing.metadata?.bookId === currentBook.id) {
      id = existing.id;
      await db.messages.update(id, { content, metadata, timestamp });
    } else {
      id = await db.messages.add({
        chatId: chat.id,
        characterId: chat.characterId,
        sender: 'user',
        type: 'reading_summary',
        content,
        metadata,
        isRead: true,
        timestamp,
      });
    }

    await db.readerBooks.update(currentBook.id, { summaryMessageId: id });
    await db.chats.update(chat.id, { updatedAt: timestamp });
    return id;
  });

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('new-local-message-inserted', {
      detail: { chatId: book.chatId, sender: 'user' },
    }));
  }
  return messageId;
};
