import db from '../../db/index.js';
import { localDateKey, timeZoneInfo } from './moonDates.js';
import { moonAt } from './moonAstronomy.js';

function scope(chatId, characterId) {
  if (chatId == null || characterId == null) throw new Error('聊天或角色信息不可用');
  return [chatId, characterId];
}

export async function listKeepsakesPage(chatId, characterId, cursor = null, size = 50) {
  const key = scope(chatId, characterId);
  const rows=await db.moonViewingKeepsakes.where('[chatId+characterId+createdAt]')
    .between([...key, -Infinity], [...key, cursor?.time ?? Infinity], true, true)
    .reverse().offset(cursor?.consumed || 0).limit(size).toArray();
  if(rows.length < size) return {rows, next:null};
  const time=rows.at(-1).createdAt;
  const count=rows.filter(row=>row.createdAt===time).length;
  return {rows, next:{time,consumed:count+(cursor?.time===time?cursor.consumed:0)}};
}

export async function listMonthKeepsakes(chatId, characterId, monthKey) {
  const key = scope(chatId, characterId);
  return db.moonViewingKeepsakes.where('[chatId+characterId+localDate]')
    .between([...key, monthKey + '-01'], [...key, monthKey + '-31'], true, true).toArray();
}

export async function getKeepsake(id, chatId, characterId) {
  scope(chatId, characterId);
  const row = await db.moonViewingKeepsakes.get(id);
  return row && row.chatId === chatId && row.characterId === characterId ? row : null;
}

async function assertActiveChat(chatId, characterId) {
  const chat=await db.chats.get(chatId);
  if(!chat || chat.characterId !== characterId) throw new Error('聊天或角色已变化，请重新打开赏月页');
}

export async function saveKeepsake({ id, chatId, characterId, mood, userText, characterText = '', sceneId = 'night-window', storyId = null }) {
  scope(chatId, characterId);
  if (!id || !String(userText || '').trim()) throw new Error('请先写下寄语');
  const now = new Date();
  const row = {
    id, chatId, characterId, createdAt: now.getTime(), localDate: localDateKey(now),
    ...timeZoneInfo(now), moon: moonAt(now), sceneId, mood,
    userText: String(userText).trim().slice(0,1000),
    characterText: String(characterText).trim().slice(0,500), storyId, schemaVersion: 1,
  };
  // add rejects a duplicate id, including a repeated save after a retry.
  await db.transaction('rw', db.chats, db.moonViewingKeepsakes, async () => {
    await assertActiveChat(chatId, characterId);
    await db.moonViewingKeepsakes.add(row);
  });
  return row;
}

export async function deleteKeepsake(id, chatId, characterId) {
  scope(chatId, characterId);
  await db.transaction('rw', db.moonViewingKeepsakes, async () => {
    const row = await db.moonViewingKeepsakes.get(id);
    if (!row || row.chatId !== chatId || row.characterId !== characterId) throw new Error('记录不存在');
    await db.moonViewingKeepsakes.delete(id);
  });
}

export async function getMoonPreferences(chatId, characterId) {
  return await db.moonViewingPreferences.get(scope(chatId, characterId)) || { chatId, characterId, favorites: [] };
}

export async function toggleStoryFavorite(chatId, characterId, storyId) {
  const key = scope(chatId, characterId);
  return db.transaction('rw', db.chats, db.moonViewingPreferences, async () => {
    await assertActiveChat(chatId, characterId);
    const current = await db.moonViewingPreferences.get(key) || { chatId, characterId, favorites: [] };
    const favorites = new Set(current.favorites || []);
    if (favorites.has(storyId)) favorites.delete(storyId); else favorites.add(storyId);
    const updated = { ...current, favorites: [...favorites] };
    await db.moonViewingPreferences.put(updated);
    return updated.favorites;
  });
}

export function exportKeepsake(row) {
  const text = ['共赏一轮月', row.localDate + ' · ' + row.timeZone,
    row.moon.name + ' · 照亮 ' + Math.round(row.moon.illumination * 100) + '%',
    '心情：' + row.mood, '我的寄语：' + row.userText,
    row.characterText ? 'TA 的寄语：' + row.characterText : ''].filter(Boolean).join('\n\n');
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = '月夜纪念笺-' + row.localDate + '.txt'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}