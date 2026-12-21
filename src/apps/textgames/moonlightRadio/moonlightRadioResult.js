import db from '../../../db';

export async function listRadioChats(characterId) {
  const rows = await db.chats.where('characterId').equals(characterId).toArray();
  return rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

// 同一局使用同一个标识，并绑定开局选择的聊天窗。
export async function writeRadioResult(characterId, game) {
  if (!['won', 'ended'].includes(game.phase)) throw new Error('对局尚未结束。');
  const chatId = game.chatId;
  if (!chatId) throw new Error('尚未绑定聊天窗。');
  const timestamp = new Date().toISOString();
  const noticeText = game.phase === 'won' ? '你们一起点亮了四张词卡' :
    '你们一起点亮了 ' + game.lit.length + ' / 4 张词卡';
  const contextNote = '你和用户刚玩完合作猜词游戏《月光电台》，轮流发暗号和猜词。' +
    '共进行了 ' + game.round + ' 回合，点亮 ' + game.lit.length + ' / 4 张。' +
    (game.phase === 'won' ? '你们成功通关。' : '六回合结束时仍有目标未点亮。') +
    '公开暗号依次为：' + game.history.map(item => item.clue + '（' + item.count + '张）').join('、') + '。';
  let inserted = false;
  await db.transaction('rw', db.messages, db.chats, async () => {
    const chat = await db.chats.get(chatId);
    if (!chat || chat.characterId !== characterId) throw new Error('原聊天窗已不存在。');
    const existing = await db.messages.where('chatId').equals(chatId)
      .filter(row => row.type === 'text_game_result' && row.metadata?.radioSessionId === game.sessionId).first();
    if (existing) return;
    await db.messages.add({
      chatId, characterId, sender: 'user', type: 'text_game_result', content: '',
      metadata: { gameId: 'moonlight-radio', gameTitle: '月光电台', result: game.phase === 'won' ? 'win' : 'draw',
        contextNote, noticeText, radioSessionId: game.sessionId },
      isRead: true, timestamp,
    });
    await db.chats.update(chatId, { updatedAt: timestamp });
    inserted = true;
  });
  if (inserted && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
  }
}