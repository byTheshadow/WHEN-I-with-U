import db from '../../../db/index.js';
export const scopeKey = (chatId, characterId) => chatId == null ? 'local' : JSON.stringify([chatId, characterId]);
function reconcileSent(row) {
  if (!row) return null;
  const sent = new Set(row.sentIds || []);
  const mark = s => s && sent.has(s.id) && !s.sent ? { ...s, sent: true } : s;
  return { ...row, state: mark(row.state), works: (row.works || []).map(mark) };
}
export async function loadWorkspace(chatId, characterId) {
  return reconcileSent(await db.wordIsleWorkspaces.get(scopeKey(chatId, characterId)));
}
export async function saveWorkspace(chatId, characterId, previous, state, works) {
  const scope = scopeKey(chatId, characterId);
  return db.transaction('rw', db.wordIsleWorkspaces, async () => {
    const old = await db.wordIsleWorkspaces.get(scope);
    if ((old?.state?.id ?? null) !== (previous?.id ?? null) ||
        (old?.state?.revision ?? null) !== (previous?.revision ?? null)) throw new Error('草稿已在其他窗口更新，请重新打开。');
    const row = { ...old, scope, chatId: chatId ?? null, characterId: characterId ?? null,
      state, works: works ?? old?.works ?? [], updatedAt: Date.now() };
    const reconciled = reconcileSent(row);
    await db.wordIsleWorkspaces.put(reconciled);
    return reconciled;
  });
}
export async function sendPoem(chatId, characterId, expected) {
  if (chatId == null) throw new Error('请先选择聊天窗。');
  let inserted = false;
  await db.transaction('rw', db.wordIsleWorkspaces, db.messages, db.chats, async () => {
    const row = await db.wordIsleWorkspaces.get(scopeKey(chatId, characterId));
    const s = row?.state, chat = await db.chats.get(chatId);
    if (!s || s.id !== expected.id || !chat || chat.characterId !== characterId) throw new Error('聊天窗或作品已变化。');
    if (s.sent) return;
    if ((row.sentIds || []).includes(s.id)) {
      await db.wordIsleWorkspaces.put({ ...row, state: { ...s, sent: true, revision: s.revision + 1 } });
      return;
    }
    if (s.revision !== expected.revision || s.status !== 'finished') throw new Error('请先完成并确认作品。');
    const byId = new Map(s.tiles.map(t => [t.id, t.text]));
    const content = s.rows.map(r => r.tileIds.map(id => byId.get(id) || '').join('')).join('\n');
    const timestamp = new Date().toISOString();
    await db.messages.add({ chatId, characterId, sender: 'user', type: 'text_game_result', content: '',
      metadata: { gameId: 'word-isle', gameTitle: '词屿', noticeText: '词屿 · ' + (s.title || '无题'),
        contextNote: (s.title || '无题') + '\n' + content, wordIsleId: s.id }, isRead: true, timestamp });
    await db.chats.update(chatId, { updatedAt: timestamp });
    await db.wordIsleWorkspaces.put(reconcileSent({ ...row, sentIds: [...new Set([...(row.sentIds || []), s.id])], state: { ...s, sent: true, revision: s.revision + 1 }, updatedAt: Date.now() }));
    inserted = true;
  });
  if (inserted && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
}
export async function listScopes() {
  const [characters, chats] = await Promise.all([db.characters.toArray(), db.chats.toArray()]);
  const names = new Map(characters.map(c => [c.id, c.name]));
  return chats.filter(c => names.has(c.characterId)).map(c => ({ id: c.id, characterId: c.characterId,
    name: names.get(c.characterId), title: c.title || '聊天窗 ' + c.id }));
}
