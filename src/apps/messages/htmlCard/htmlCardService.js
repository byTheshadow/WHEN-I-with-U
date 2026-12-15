import db from '../../../db';
import { generateHtmlCard } from './htmlCardAiService';
import { HTML_CARD_MESSAGE_TYPE, HTML_CARD_STATUS, HTML_CARD_LIMITS } from './htmlCardConstants';

const activeHtmlCardChats = new Set();
const queuedHtmlCards = new Map();

const notifyChat = (chatId) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
};

const patchMessage = async (messageId, patch) => {
  const current = await db.messages.get(messageId);
  if (!current) return null;
  const next = { ...current, ...patch, metadata: { ...(current.metadata || {}), ...(patch.metadata || {}) } };
  await db.messages.update(messageId, { content: next.content, metadata: next.metadata });
  return next;
};

const addHtmlCardMessage = async ({ chatId, character, request, source, status, content }) => (
  db.messages.add({
    chatId,
    characterId: character.id,
    sender: 'character',
    type: HTML_CARD_MESSAGE_TYPE,
    content,
    metadata: { status, request, source, startedAt: Date.now() },
    isRead: false,
    timestamp: new Date().toISOString(),
  })
);

const commitHtmlCard = async ({ messageId, chatId, character, request, card }) => (
  db.transaction('rw', db.messages, db.chatHtmlCards, async () => {
    const current = await db.messages.get(messageId);
    if (!current || current.type !== HTML_CARD_MESSAGE_TYPE) return null;

    const cardId = await db.chatHtmlCards.add({
      chatId,
      messageId,
      characterId: character.id,
      title: card.title,
      description: card.description,
      html: card.html,
      request,
      createdAt: Date.now(),
    });

    await db.messages.update(messageId, {
      content: `做了一张网页卡片「${card.title}」`,
      metadata: {
        ...(current.metadata || {}),
        status: HTML_CARD_STATUS.READY,
        cardId,
        title: card.title,
        description: card.description,
        errorText: '',
      },
    });

    return cardId;
  })
);

function advanceHtmlCardQueue(chatId) {
  const queue = queuedHtmlCards.get(chatId);
  const next = queue?.shift();
  if (queue && queue.length === 0) queuedHtmlCards.delete(chatId);
  if (next) startQueuedHtmlCard(next);
}

const startQueuedHtmlCard = (job) => {
  activeHtmlCardChats.add(job.chatId);
  void patchMessage(job.messageId, {
    content: '正在制作一张网页卡片',
    metadata: { status: HTML_CARD_STATUS.MAKING, startedAt: Date.now() },
  })
    .then((patched) => {
      if (!patched) {
        activeHtmlCardChats.delete(job.chatId);
        advanceHtmlCardQueue(job.chatId);
        notifyChat(job.chatId);
        return;
      }
      return runMaking(job);
    })
    .catch(() => {
      activeHtmlCardChats.delete(job.chatId);
      advanceHtmlCardQueue(job.chatId);
      notifyChat(job.chatId);
    });
};

const runMaking = async ({ messageId, chatId, character, request }) => {
  try {
    const card = await generateHtmlCard({ character, chatId, request });
    await commitHtmlCard({ messageId, chatId, character, request, card });
  } catch (error) {
    await patchMessage(messageId, {
      content: '这次网页卡片没有制作成功',
      metadata: { status: HTML_CARD_STATUS.FAILED, errorText: String(error?.message || '生成失败').slice(0, 180) },
    }).catch(() => {});
  } finally {
    activeHtmlCardChats.delete(chatId);
    advanceHtmlCardQueue(chatId);
    notifyChat(chatId);
  }
};

export const startHtmlCardMaking = async ({ chatId, character, request = '', source = 'user' }) => {
  if (!chatId || !character?.id) return { started: false, reason: 'invalid' };
  const cleanRequest = String(request || '').trim().slice(0, HTML_CARD_LIMITS.requestChars);
  if (activeHtmlCardChats.has(chatId)) {
    if (source !== 'user') return { started: false, reason: 'busy' };
    const queue = queuedHtmlCards.get(chatId) || [];
    if (queue.length >= HTML_CARD_LIMITS.maxQueueSize) {
      const messageId = await addHtmlCardMessage({
        chatId, character, request: cleanRequest, source,
        status: HTML_CARD_STATUS.FAILED,
        content: '网页卡片排队已满',
      });
      await db.messages.update(messageId, {
        metadata: {
          status: HTML_CARD_STATUS.FAILED,
          request: cleanRequest,
          source,
          errorText: '当前已有多张网页卡片在制作，请稍后再试。',
        },
      });
      notifyChat(chatId);
      return { started: false, reason: 'queue_full', messageId };
    }
    const messageId = await addHtmlCardMessage({
      chatId, character, request: cleanRequest, source,
      status: HTML_CARD_STATUS.QUEUED,
      content: '已收到请求，上一张网页卡片完成后继续制作',
    });
    queue.push({ messageId, chatId, character, request: cleanRequest });
    queuedHtmlCards.set(chatId, queue);
    notifyChat(chatId);
    return { started: true, queued: true, messageId };
  }

  activeHtmlCardChats.add(chatId);
  const stamp = new Date().toISOString();
  let messageId;
  try {
    messageId = await addHtmlCardMessage({
      chatId, character, request: cleanRequest, source,
      status: HTML_CARD_STATUS.MAKING,
      content: '正在制作一张网页卡片',
    });
  } catch (error) {
    activeHtmlCardChats.delete(chatId);
    throw error;
  }

  try {
    await db.chats.update(chatId, {
      updatedAt: stamp,
      ...(source === 'user' ? {} : { htmlCardLastAutoAt: Date.now() }),
    });
  } catch (error) {
    activeHtmlCardChats.delete(chatId);
    await db.messages.delete(messageId).catch(() => {});
    notifyChat(chatId);
    throw error;
  }
  notifyChat(chatId);
  void runMaking({ messageId, chatId, character, request: cleanRequest });
  return { started: true, messageId };
};

export const retryHtmlCardMaking = async ({ messageId }) => {
  const message = await db.messages.get(messageId);
  if (!message || message.type !== HTML_CARD_MESSAGE_TYPE) return { started: false, reason: 'invalid' };
  const character = await db.characters.get(message.characterId);
  if (!character) return { started: false, reason: 'invalid' };
  if (activeHtmlCardChats.has(message.chatId)) return { started: false, reason: 'busy' };

  activeHtmlCardChats.add(message.chatId);

  try {
    await patchMessage(messageId, {
      content: '正在制作一张网页卡片',
      metadata: { status: HTML_CARD_STATUS.MAKING, errorText: '', startedAt: Date.now() },
    });
  } catch (error) {
    activeHtmlCardChats.delete(message.chatId);
    throw error;
  }
  notifyChat(message.chatId);
  void runMaking({ messageId, chatId: message.chatId, character, request: message.metadata?.request || '' });
  return { started: true, messageId };
};

export const reconcileInterruptedHtmlCard = async (message) => {
  if (!message || message.type !== HTML_CARD_MESSAGE_TYPE) return false;
  if (![HTML_CARD_STATUS.MAKING, HTML_CARD_STATUS.QUEUED].includes(message.metadata?.status)) return false;
  if (activeHtmlCardChats.has(message.chatId)) return false;

  await patchMessage(message.id, {
    content: '这次网页卡片没有制作成功',
    metadata: {
      status: HTML_CARD_STATUS.FAILED,
      errorText: message.metadata?.status === HTML_CARD_STATUS.QUEUED
        ? '排队任务被中断了（可能是关掉了页面）'
        : '制作被中断了（可能是关掉了页面）',
    },
  });
  return true;
};

export const getHtmlCard = async (cardId) => (
  cardId === undefined || cardId === null ? null : ((await db.chatHtmlCards.get(cardId)) || null)
);

export const deleteHtmlCard = async (message) => {
  if (!message || message.type !== HTML_CARD_MESSAGE_TYPE) return;
  await db.transaction('rw', db.messages, db.chatHtmlCards, async () => {
    await db.messages.delete(message.id);
    if (message.metadata?.cardId !== undefined) {
      await db.chatHtmlCards.delete(message.metadata.cardId);
    }
    await db.chatHtmlCards
      .where('chatId')
      .equals(message.chatId)
      .filter((card) => card.messageId === message.id)
      .delete();
  });
  notifyChat(message.chatId);
};
