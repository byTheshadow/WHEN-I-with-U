import Dexie from 'dexie';
import db from '../../../db';
import { EMPTY_HEARTLINE_STATE, HEARTLINE_HISTORY_LIMIT } from './heartlineConstants';
import { isHeartlineUnset, normalizeHeartlineState } from './heartlineEngine';

const dispatchHeartlineUpdate = (chatId, state) => {
  if (typeof window === 'undefined') return;

  window.dispatchEvent(new CustomEvent('heartline-state-updated', {
    detail: { chatId, state },
  }));
};

const findLatestMessageState = async (chatId, characterId) => {
  const rows = await db.messages
    .where('[chatId+timestamp]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .limit(40)
    .toArray();

  return rows.find((row) => (
    row.sender === 'character'
    && row.characterId === characterId
    && row.metadata?.heartlineState
  ))?.metadata?.heartlineState || null;
};

export const syncHeartlineFromRecentMessages = async ({ chatId, characterId, character }) => {
  if (chatId == null || characterId == null) return null;

  const patch = await findLatestMessageState(chatId, characterId);
  if (!patch) return null;

  const existing = await db.heartlineStates
    .where('[chatId+characterId]')
    .equals([chatId, characterId])
    .first();
  if (existing && Number(existing.updatedAt || 0) >= Number(patch.updatedAt || 0)) {
    return normalizeHeartlineState(existing, character);
  }

  const state = normalizeHeartlineState({ ...patch, source: 'chat' }, character);
  await saveHeartlineState({ chatId, characterId, state, character });
  await appendHeartlineHistory({ chatId, characterId, state, reason: 'chat' });
  return state;
};

export const getHeartlineState = async (chatId, characterId, character) => {
  if (chatId == null || characterId == null) {
    return { ...EMPTY_HEARTLINE_STATE };
  }

  const synced = await syncHeartlineFromRecentMessages({ chatId, characterId, character });
  if (synced && !isHeartlineUnset(synced)) return synced;

  const stored = await db.heartlineStates
    .where('[chatId+characterId]')
    .equals([chatId, characterId])
    .first();
  if (!stored) {
    return { ...EMPTY_HEARTLINE_STATE };
  }

  const nextState = normalizeHeartlineState(stored, character);
  return isHeartlineUnset(nextState) ? { ...EMPTY_HEARTLINE_STATE } : nextState;
};

export const saveHeartlineState = async ({ chatId, characterId, state, character }) => {
  if (chatId == null || characterId == null) return null;

  const nextState = normalizeHeartlineState(state, character);
  if (isHeartlineUnset(nextState)) return null;

  const existing = await db.heartlineStates
    .where('[chatId+characterId]')
    .equals([chatId, characterId])
    .first();
  const row = {
    ...(existing?.id != null ? { id: existing.id } : {}),
    chatId,
    characterId,
    ...nextState,
  };

  await db.heartlineStates.put(row);
  dispatchHeartlineUpdate(chatId, nextState);
  return nextState;
};

export const appendHeartlineHistory = async ({ chatId, characterId, state, reason = 'chat' }) => {
  if (chatId == null || !state) return;

  await db.heartlineHistory.add({
    chatId,
    characterId,
    reason,
    mood: state.mood,
    moodIntensity: state.moodIntensity,
    moodTag: state.moodTag,
    moodLine: state.moodLine,
    currentRate: state.currentRate,
    createdAt: state.updatedAt || Date.now(),
  });

  const pair = [chatId, characterId];
  const count = await db.heartlineHistory
    .where('[chatId+characterId]')
    .equals(pair)
    .count();
  let remaining = Math.max(0, count - HEARTLINE_HISTORY_LIMIT);

  while (remaining > 0) {
    const batchSize = Math.min(remaining, 50);
    const staleIds = await db.heartlineHistory
      .where('[chatId+characterId+createdAt]')
      .between([chatId, characterId, Dexie.minKey], [chatId, characterId, Dexie.maxKey])
      .limit(batchSize)
      .primaryKeys();

    if (staleIds.length === 0) break;
    await db.heartlineHistory.bulkDelete(staleIds);
    remaining -= staleIds.length;
  }
};

export const listHeartlineHistory = async (chatId, characterId) => {
  if (chatId == null || characterId == null) return [];

  return db.heartlineHistory
    .where('[chatId+characterId+createdAt]')
    .between([chatId, characterId, Dexie.minKey], [chatId, characterId, Dexie.maxKey])
    .reverse()
    .limit(HEARTLINE_HISTORY_LIMIT)
    .toArray();
};

