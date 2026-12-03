// 互动文游分享：只从当前路径取内容，并把用户确认的摘要送到指定聊天窗。

import db from '../../../db';
import { getPathToNode, getSave } from '../fictionService';
import {
  FICTION_SHARE_SCOPE,
  buildChatContent,
  buildShareKey,
  cleanShareSummary,
  pathSignature,
  removeEmoji,
  selectShareNodes,
} from './fictionShareModel';

const RECEIPT_LIMIT = 30;

export const listFictionShareChats = async () => {
  const [chats, characters] = await Promise.all([db.chats.toArray(), db.characters.toArray()]);
  const names = new Map(characters.map((row) => [row.id, row.name || '未知角色']));
  return chats
    .map((chat) => ({
      id: chat.id,
      label: chat.title || `与${names.get(chat.characterId) || '未知角色'}的聊天`,
      characterName: names.get(chat.characterId) || '未知角色',
      updatedAt: chat.updatedAt || '',
    }))
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
};

export const prepareFictionShare = async ({ saveId, scope, sessionStartNodeId, roundNodeId }) => {
  const save = await getSave(saveId);
  if (!save || save.isDraft) throw new Error('这份存档现在不能分享。');

  const path = save.currentNodeId ? await getPathToNode(save.currentNodeId) : [];
  const startPath = scope === FICTION_SHARE_SCOPE.SESSION && sessionStartNodeId
    ? await getPathToNode(sessionStartNodeId)
    : [];
  const nodes = selectShareNodes({ path, startPath, scope, roundNodeId });
  if (nodes.length === 0) return null;

  const from = path.findIndex((node) => node.id === nodes[0].id) + 1;
  return {
    saveId,
    title: removeEmoji(save.title) || '未命名故事',
    scope,
    sessionStartNodeId: sessionStartNodeId ?? null,
    roundNodeId: roundNodeId ?? null,
    pathKey: pathSignature(path),
    nodeKey: buildShareKey(scope, nodes),
    nodeIds: nodes.map((node) => node.id),
    nodes,
    from,
    to: from + nodes.length - 1,
    preferredChatId: save.lastSharedChatId ?? null,
  };
};

export const sendFictionShare = async ({ preview, chatId, summary }) => {
  const clean = cleanShareSummary(summary);
  if (!preview?.nodeIds?.length || !chatId || !clean) throw new Error('请先选好聊天室并填写摘要。');

  const result = await db.transaction(
    'rw', db.fictionSaves, db.fictionNodes, db.messages, db.chats,
    async () => {
      const [save, chat] = await Promise.all([
        db.fictionSaves.get(preview.saveId),
        db.chats.get(chatId),
      ]);
      if (!save || save.isDraft) throw new Error('存档已不存在，请返回书架检查。');
      if (!chat) throw new Error('目标聊天室已不存在，请重新选择。');

      const path = save.currentNodeId ? await getPathToNode(save.currentNodeId) : [];
      if (pathSignature(path) !== preview.pathKey) {
        throw new Error('故事线已经变化，请重新打开分享预览。');
      }
      const startPath = preview.scope === FICTION_SHARE_SCOPE.SESSION && preview.sessionStartNodeId
        ? await getPathToNode(preview.sessionStartNodeId)
        : [];
      const nodes = selectShareNodes({
        path,
        startPath,
        scope: preview.scope,
        roundNodeId: preview.roundNodeId,
      });
      if (buildShareKey(preview.scope, nodes) !== preview.nodeKey
        || nodes.some((node, index) => node.text !== preview.nodes[index]?.text)) {
        throw new Error('分享内容已经变化，请重新打开分享预览。');
      }

      const receipts = Array.isArray(save.fictionShareReceipts) ? save.fictionShareReceipts : [];
      const earlier = receipts.find((item) => item.chatId === chatId && item.nodeKey === preview.nodeKey);
      if (earlier?.messageId) {
        const message = await db.messages.get(earlier.messageId);
        if (message?.type === 'fiction_play_summary' && message.chatId === chatId) {
          return { messageId: message.id, alreadySent: true };
        }
      }

      const timestamp = new Date().toISOString();
      const messageId = await db.messages.add({
        chatId: chat.id,
        characterId: chat.characterId,
        sender: 'user',
        type: 'fiction_play_summary',
        content: buildChatContent({ title: preview.title, from: preview.from, to: preview.to, summary: clean }),
        metadata: {
          saveId: preview.saveId,
          storyTitle: preview.title,
          summary: clean,
          scope: preview.scope,
          from: preview.from,
          to: preview.to,
        },
        isRead: true,
        timestamp,
      });
      await db.chats.update(chatId, { updatedAt: timestamp });
      await db.fictionSaves.update(preview.saveId, {
        lastSharedChatId: chatId,
        fictionShareReceipts: [...receipts.filter((item) => item.chatId !== chatId || item.nodeKey !== preview.nodeKey),
          { chatId, nodeKey: preview.nodeKey, messageId }].slice(-RECEIPT_LIMIT),
      });
      return { messageId, alreadySent: false };
    },
  );

  if (!result.alreadySent && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('new-local-message-inserted', {
      detail: { chatId, sender: 'user' },
    }));
  }
  return result;
};
