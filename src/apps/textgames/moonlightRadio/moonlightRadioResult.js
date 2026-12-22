import { assertRadioSettlement } from './moonlightRadioGuards.js';
import db from '../../../db';
import { radioSessionKey } from './moonlightRadioStore';

export async function listRadioChats(characterId) {
  const rows = await db.chats.where('characterId').equals(characterId).toArray();
  return rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

export async function writeRadioResult(characterId, game) {
  if (!['won', 'ended'].includes(game.phase) || !game.chatId || game.characterId !== characterId)
    throw new Error('对局尚未结束或聊天归属不匹配。');
  const chatId = game.chatId;
  let inserted = false;
  await db.transaction('rw', db.settings, db.messages, db.chats, async () => {
    const stored = (await db.settings.get(radioSessionKey(chatId, characterId)))?.value;
    assertRadioSettlement(stored, game);
    const chat = await db.chats.get(chatId);
    if (!chat || chat.characterId !== characterId) throw new Error('原聊天窗已不存在。');
    const existing = await db.messages.where('chatId').equals(chatId)
      .filter(row => row.type === 'text_game_result' && row.metadata?.radioSessionId === stored.sessionId).first();
    if (existing) return;
    const timestamp = new Date().toISOString();
    const noticeText = stored.phase === 'won' ? '你们一起点亮了四张词卡' :
      '你们一起点亮了 ' + stored.lit.length + ' / 4 张词卡';
    const contextNote = '你和用户刚玩完合作猜词游戏《月光电台》，轮流发暗号和猜词。' +
      '共进行了 ' + stored.round + ' 回合，点亮 ' + stored.lit.length + ' / 4 张。' +
      (stored.phase === 'won' ? '你们成功通关。' : '六回合结束时仍有目标未点亮。') +
      '公开暗号依次为：' + stored.history.map(item => item.clue + '（' + item.count + '张）').join('、') + '。';
    await db.messages.add({ chatId, characterId, sender: 'user', type: 'text_game_result', content: '',
      metadata: { gameId: 'moonlight-radio', gameTitle: '月光电台', result: stored.phase === 'won' ? 'win' : 'draw',
        contextNote, noticeText, radioSessionId: stored.sessionId }, isRead: true, timestamp });
    await db.chats.update(chatId, { updatedAt: timestamp });
    inserted = true;
  });
  if (inserted && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
  }
}
