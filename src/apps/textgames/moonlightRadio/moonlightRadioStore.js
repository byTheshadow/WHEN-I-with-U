import { radioSessionKey as key, assertRadioVersion } from './moonlightRadioGuards.js';
import db from '../../../db';
import { createRadioGame } from './moonlightRadioEngine.js';


export async function openRadioSession(chat, character) {
  return db.transaction('rw', db.settings, db.chats, async () => {
    const actual = await db.chats.get(chat.id);
    if (!actual || actual.characterId !== character.id) throw new Error('聊天归属已变化。');
    const k = key(chat.id, character.id);
    const row = await db.settings.get(k);
    if (row?.value) return row.value;
    const game = { ...createRadioGame(), chatId: chat.id, characterId: character.id, chatTitle: chat.title || character.name + '的聊天窗', revision: 0 };
    await db.settings.put({ key: k, value: game });
    return game;
  });
}
export async function saveRadioSession(previous, next) {
  return db.transaction('rw', db.settings, async () => {
    const k = key(previous.chatId, previous.characterId);
    const row = await db.settings.get(k);
    assertRadioVersion(row?.value, previous);
    const game = { ...next, revision: previous.revision + 1 };
    await db.settings.put({ key: k, value: game });
    return game;
  });
}
export { key as radioSessionKey };
