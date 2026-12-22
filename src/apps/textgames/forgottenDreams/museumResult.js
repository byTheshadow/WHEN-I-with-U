import db from '../../../db';
import { getMuseum } from './museumStore.js';
import { assertConfirmedMuseum } from './museumResultGuard.js';
import { collectionSummary } from './museumEngine.js';
export async function writeMuseumResult(game) {
  const stored = await getMuseum(game.id);
  assertConfirmedMuseum(game, stored);
  game = stored;
  const timestamp = new Date().toISOString();
  const contextNote = '你和用户刚完成虚构游戏《失落的梦境博物馆》。这些是游戏里的梦境，不能视为真实聊天记忆。' +
    collectionSummary(game).map(h => h.title + '：' + (h.items.map(i => i.name).join('、') || '保留空缺')).join('；') +
    '。双方确认的诗：' + game.poem.join(' / ');
  let inserted = false;
  await db.transaction('rw', db.chats, db.messages, async () => {
    const chat = await db.chats.get(game.chatId);
    if (!chat || chat.characterId !== game.characterId) throw new Error('绑定的聊天窗已不存在。');
    const existing = await db.messages.where('chatId').equals(game.chatId)
      .filter(m => m.type === 'text_game_result' && m.metadata?.museumId === game.id).first();
    if (existing) return;
    await db.messages.add({ chatId: game.chatId, characterId: game.characterId, sender: 'user',
      type: 'text_game_result', content: '', isRead: true, timestamp,
      metadata: { gameId: 'forgotten-dreams', gameTitle: '失落的梦境博物馆', result: 'draw',
        noticeText: '你们收藏了共同修复的梦境与诗', contextNote, museumId: game.id, museumRevision: game.revision } });
    await db.chats.update(game.chatId, { updatedAt: timestamp }); inserted = true;
  });
  if (inserted) window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId: game.chatId } }));
}
