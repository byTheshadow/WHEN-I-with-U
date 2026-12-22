import db from '../../../db';
import { applyAction, createTown, PLACES } from './townEngine.js';
import { validateTownDraft } from './townDraftProtocol.js';

const prefix = 'hundredDays:';
const indexKey = (chatId, characterId) => prefix + 'index:' + characterId + ':' + chatId;
const saveKey = id => prefix + 'save:' + id;
const draftKey = (id, turn, kind) => prefix + 'draft:' + id + ':' + turn + ':' + kind;
const leaseKey = (id, turn, kind) => prefix + 'lease:' + id + ':' + turn + ':' + kind;
const read = async key => (await db.settings.get(key))?.value;
const assertIdle = async (id, turn, kind) => {
  const lease = await read(leaseKey(id, turn, kind));
  if (lease && lease.expires > Date.now()) throw new Error('正在生成草稿，请稍后重试。');
};
const checkSignal = signal => { if (signal?.aborted) throw signal.reason || new Error('已取消。'); };

export async function listTowns(chatId, characterId) {
  const ids = await read(indexKey(chatId, characterId)) || [];
  const rows = await Promise.all(ids.map(id => read(saveKey(id))));
  return rows.filter(w => w && w.chatId === chatId && w.characterId === characterId);
}

export async function startTown({ name, characterId, chatId, terrain }) {
  const id = crypto.randomUUID();
  const world = createTown({ id, name, characterId, chatId, terrain });
  await db.transaction('rw', db.settings, db.chats, async () => {
    const chat = await db.chats.get(chatId);
    if (!chat || chat.characterId !== characterId) throw new Error('聊天窗已不存在。');
    const key = indexKey(chatId, characterId);
    const ids = await read(key) || [];
    await db.settings.put({ key: saveKey(id), value: world });
    await db.settings.put({ key, value: [id, ...ids] });
  });
  return world;
}

function checkDraftWorld(world, turn, kind) {
  if (!world || world.turn !== turn ||
      (kind === 'action' ? world.phase !== 'playing' : kind !== 'epilogue' || world.phase !== 'finished') ||
      (kind === 'epilogue' && (world.summarySent || world.epilogueFinalized))) {
    throw new Error('小镇状态已变化，请重新打开档案。');
  }
}

export async function getTownDraft(id, turn, kind) {
  return read(draftKey(id, turn, kind));
}

// A short lease prevents two tabs from spending requests on the same draft.
export async function withTownDraftLease(id, turn, kind, signal, task) {
  const key = leaseKey(id, turn, kind);
  const owner = crypto.randomUUID();
  const candidateKey = draftKey(id, turn, kind);
  let previous;
  await db.transaction('rw', db.settings, async () => {
    checkSignal(signal);
    checkDraftWorld(await read(saveKey(id)), turn, kind);
    previous = await read(candidateKey);
    const lease = await read(key);
    if (lease && lease.expires > Date.now()) throw new Error('另一处正在生成，请稍后重试。');
    checkSignal(signal);
    await db.settings.put({ key, value: { owner, expires: Date.now() + 60000 } });
  });
  const release = () => db.transaction('rw', db.settings, async () => {
    if (signal?.aborted && (await read(candidateKey))?.requestId === owner) {
      if (previous) await db.settings.put({ key: candidateKey, value: previous });
      else await db.settings.delete(candidateKey);
    }
    if ((await read(key))?.owner === owner) await db.settings.delete(key);
  });
  // Schedule release immediately on cancellation, before a new request can acquire the lease.
  const onAbort = () => { release().catch(() => {}); };
  signal?.addEventListener('abort', onAbort, { once: true });
  try { checkSignal(signal); return await task(owner); }
  finally {
    signal?.removeEventListener('abort', onAbort);
    await release();
  }
}

export async function saveTownDraft(id, turn, kind, value, signal, requestId) {
  return db.transaction('rw', db.settings, async () => {
    checkSignal(signal);
    const world = await read(saveKey(id));
    checkDraftWorld(world, turn, kind);
    const lease = await read(leaseKey(id, turn, kind));
    if (!requestId || lease?.owner !== requestId || lease.expires <= Date.now()) throw new Error('生成请求已失效。');
    const record = { version: crypto.randomUUID(), requestId, value: validateTownDraft(world, kind, value) };
    checkSignal(signal);
    await db.settings.put({ key: draftKey(id, turn, kind), value: record });
    return record;
  });
}

export async function discardTownDraft(id, turn, kind, version) {
  return db.transaction('rw', db.settings, async () => {
    await assertIdle(id, turn, kind);
    const key = draftKey(id, turn, kind);
    const record = await read(key);
    if (!record || record.version !== version) throw new Error('草稿已变化，请重新打开档案。');
    await db.settings.delete(key);
  });
}

export async function commitTown(id, expectedTurn, action) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    if (!world || world.turn !== expectedTurn || world.phase !== 'playing') throw new Error('回合已变化，请重新打开存档。');
    if (action.actor !== 'user') throw new Error('Char 行动需要确认草稿。');
    const next = applyAction(world, { ...action, turn: expectedTurn });
    await db.settings.put({ key: saveKey(id), value: next });
    return next;
  });
}

export async function confirmTownAction(id, turn, version) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    checkDraftWorld(world, turn, 'action');
    await assertIdle(id, turn, 'action');
    const key = draftKey(id, turn, 'action');
    const record = await read(key);
    if (!record || record.version !== version) throw new Error('草稿已变化，请重新打开档案。');
    const value = validateTownDraft(world, 'action', record.value);
    const next = applyAction(world, { ...value, actor: 'char', turn });
    await db.settings.put({ key: saveKey(id), value: next });
    await db.settings.delete(key);
    return next;
  });
}

export async function confirmTownEpilogue(id, turn, version, expectedText) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    checkDraftWorld(world, turn, 'epilogue');
    await assertIdle(id, turn, 'epilogue');
    if (world.epilogue !== expectedText) throw new Error('后记已变化，请重新打开档案。');
    const key = draftKey(id, turn, 'epilogue');
    const record = await read(key);
    if (!record || record.version !== version) throw new Error('草稿已变化，请重新打开档案。');
    world.epilogue = validateTownDraft(world, 'epilogue', record.value).epilogue;
    await db.settings.put({ key: saveKey(id), value: world });
    await db.settings.delete(key);
    return world;
  });
}

export async function finalizeTownEpilogue(id, expectedText) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    if (!world || world.phase !== 'finished' || !world.epilogue || world.epilogue !== expectedText) {
      throw new Error('后记尚未确认或已变化，请重新打开档案。');
    }
    await assertIdle(id, world.turn, 'epilogue');
    if (await read(draftKey(id, world.turn, 'epilogue'))) throw new Error('请先确认或丢弃后记草稿。');
    const token = crypto.randomUUID();
    const active = (world.activeExports || []).filter(item => item.expires > Date.now());
    world.activeExports = [...active, { token, expires: Date.now() + 120000 }];
    world.epilogueFinalized = true;
    await db.settings.put({ key: saveKey(id), value: world });
    return { world, token };
  });
}

export async function finishTownExport(id, token, expectedText, success) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    if (!world || world.epilogue !== expectedText) throw new Error('后记已变化，请重新打开档案。');
    if (success) world.epilogueExported = true;
    world.activeExports = (world.activeExports || []).filter(item => item.token !== token && item.expires > Date.now());
    world.epilogueFinalized = Boolean(world.summarySent || world.epilogueExported || world.activeExports.length);
    await db.settings.put({ key: saveKey(id), value: world });
    return world;
  });
}

export function townSummary(world) {
  const names = world.choices.map(c => (c.actor === 'user' ? 'User' : 'Char') + '：' + c.label + (c.text || c.line ? '（' + (c.text || c.line) + '）' : ''));
  const done = Object.entries(world.locations).filter(([, v]) => v.status === 'complete').map(([id]) => PLACES.find(p => p.id === id)?.name || id);
  return '小镇「' + world.name + '」走过了100天。已完成地点：' + done.join('、') +
    '。重要事件：' + world.events.map(e => '第' + e.turn * 5 + '天 ' + e.title).join('、') +
    '。来访居民：' + world.residents.map(r => r.name).join('、') +
    '。双方行动：' + names.join('；') + '。未完工事项：' +
    (world.futurePlans || []).map(p => p.name).join('、') + '。后记：' + (world.epilogue || '尚未撰写');
}

export async function writeTownResult(id) {
  let chatId, inserted = false;
  await db.transaction('rw', db.settings, db.messages, db.chats, async () => {
    const world = await read(saveKey(id));
    if (!world || world.phase !== 'finished' || !world.epilogue) throw new Error('请先确认后记。');
    chatId = world.chatId;
    const chat = await db.chats.get(chatId);
    if (!chat || chat.characterId !== world.characterId) throw new Error('原聊天窗已不存在。');
    if (world.summarySent) return;
    await assertIdle(id, world.turn, 'epilogue');
    if (await read(draftKey(id, world.turn, 'epilogue'))) throw new Error('请先确认或丢弃后记草稿。');
    const existing = await db.messages.where('chatId').equals(chatId)
      .filter(m => m.type === 'text_game_result' && m.metadata?.townSessionId === id).first();
    if (!existing) {
      const timestamp = new Date().toISOString();
      await db.messages.add({
        chatId, characterId: world.characterId, sender: 'user', type: 'text_game_result', content: '',
        metadata: { gameId: 'hundred-days', gameTitle: '一百天的小镇', result: 'draw',
          townSessionId: id, noticeText: '共同完成了小镇「' + world.name + '」的百日记录',
          contextNote: townSummary(world) },
        isRead: true, timestamp,
      });
      await db.chats.update(chatId, { updatedAt: timestamp });
      inserted = true;
    }
    world.summarySent = true;
    world.epilogueFinalized = true;
    await db.settings.put({ key: saveKey(id), value: world });
  });
  if (inserted && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId } }));
}

export async function getTown(id) {
  return db.transaction('rw', db.settings, async () => {
    const world = await read(saveKey(id));
    if (world?.activeExports?.some(item => item.expires <= Date.now())) {
      world.activeExports = world.activeExports.filter(item => item.expires > Date.now());
      world.epilogueFinalized = Boolean(world.summarySent || world.epilogueExported || world.activeExports.length);
      await db.settings.put({ key: saveKey(id), value: world });
    }
    return world;
  });
}
