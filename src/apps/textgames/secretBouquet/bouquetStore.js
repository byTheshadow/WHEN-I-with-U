import { assertBouquetWritable } from './bouquetConfirmation.js';
import db from '../../../db';
import { createGame, revealedIds } from './bouquetEngine.js';
import { FLOWER_BY_ID, THEMES } from './bouquetData.js';

const key = (chatId, characterId) => [chatId, characterId];
const lookup = (table, chatId, characterId) => table.where('[chatId+characterId]').equals(key(chatId, characterId)).first();
export const listBouquetChats = characterId => db.chats.where('characterId').equals(characterId).toArray()
  .then(rows => rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))));
export const loadBouquet = async (chatId, characterId) => {
  const [row, dictionary] = await Promise.all([
    lookup(db.bouquetGames, chatId, characterId), lookup(db.bouquetCollections, chatId, characterId),
  ]);
  return { game: row?.game || null, unlocked: dictionary?.flowers || [] };
};
export async function startBouquet(chatId, characterId, previousId = null) {
  const game = { ...createGame(), sessionId: (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)) };
  return db.transaction('rw', db.bouquetGames, db.bouquetCollections, async () => {
    const existing = await lookup(db.bouquetGames, chatId, characterId);
    if (existing && existing.game.sessionId !== previousId) return existing.game;
    if (existing && existing.game.phase !== 'finished') throw new Error('请先完成当前对局。');
    await db.bouquetGames.put({ ...existing, chatId, characterId, game, updatedAt: Date.now() });
    return game;
  });
}
export async function saveBouquet(chatId, characterId, previous, next) {
  if (next === previous || next.revision !== previous.revision + 1) throw new Error('无效的游戏步骤。');
  return db.transaction('rw', db.bouquetGames, db.bouquetCollections, async () => {
    const row = await lookup(db.bouquetGames, chatId, characterId);
    if (!row || row.game.sessionId !== previous.sessionId || row.game.revision !== previous.revision) {
      throw new Error('对局已在其他页面更新，请重新进入。');
    }
    if (row.game.summarySent) throw new Error('摘要已回传，无法修改花笺。');
    const game = { ...next, sessionId: previous.sessionId };
    await db.bouquetGames.put({ ...row, game, updatedAt: Date.now() });
    const collection = await lookup(db.bouquetCollections, chatId, characterId);
    const flowers = [...new Set([...(collection?.flowers || []), ...revealedIds(game)])];
    await db.bouquetCollections.put({ ...collection, chatId, characterId, flowers });
    return { game, unlocked: flowers };
  });
}
export async function writeBouquetResult(chatId, characterId, expected) {
  let inserted = false;
  await db.transaction('rw', db.bouquetGames, db.messages, db.chats, async () => {
    const row = await lookup(db.bouquetGames, chatId, characterId);
    const game = row?.game;
    if (!game || game.sessionId !== expected.sessionId) throw new Error('对局已更新，请重新进入。');
    const chat = await db.chats.get(chatId);
    if (!chat || chat.characterId !== characterId) throw new Error('原聊天窗已不存在。');
    const existing = await db.messages.where('chatId').equals(chatId)
      .filter(m => m.type === 'text_game_result' && m.metadata?.bouquetSessionId === game.sessionId).first();
    if (existing) {
      if (!game.summarySent) await db.bouquetGames.put({ ...row, game: { ...game, summarySent: true, revision: game.revision + 1 } });
      return;
    }
    assertBouquetWritable(game, expected);
    const user = game.chapters.reduce((n, c) => n + c.scores.user, 0);
    const char = game.chapters.reduce((n, c) => n + c.scores.char, 0);
    const result = user === char ? 'draw' : user > char ? 'win' : 'loss';
    const noticeText = '秘密花束 · ' + user + ' 比 ' + char + ' · ' + (result === 'draw' ? '平局' : result === 'win' ? '你获胜' : '搭档获胜');
    const contextNote = game.chapters.map(c => '第' + (c.chapter + 1) + '章，你的花束为' +
      c.flowers.user.map(id => FLOWER_BY_ID[id].name).join('、') + '，搭档的花束为' +
      c.flowers.char.map(id => FLOWER_BY_ID[id].name).join('、') + '。').join('') + noticeText + '。' + game.letter;
    const timestamp = new Date().toISOString();
    await db.messages.add({ chatId, characterId, sender: 'user', type: 'text_game_result', content: '',
      metadata: { gameId: 'secret-bouquet', gameTitle: '秘密花束', result, noticeText, contextNote, bouquetSessionId: game.sessionId },
      isRead: true, timestamp });
    await db.chats.update(chatId, { updatedAt: timestamp });
    await db.bouquetGames.put({ ...row, game: { ...game, summarySent: true, revision: game.revision + 1 }, updatedAt: Date.now() });
    inserted = true;
  });
  if (inserted && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
}
export function fallbackLetter(game) {
  const last = game.chapters[2];
  const names = last.flowers.char.map(id => FLOWER_BY_ID[id].name).join('、');
  return '最后一束里有' + names + '。我把它们留在一起，想写下「' + THEMES[last.themes.char].name + '」。三章的花都已经扎好，愿这张花笺替我记住今天的交换。';
}