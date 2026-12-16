import Dexie from 'dexie';
import db from '../../../db';
import {
  TRUE_WORDS_EVENT,
  TRUE_WORDS_HISTORY_LIMIT,
  TRUE_WORDS_MAX_VIEWS,
  TRUE_WORDS_TTL_MS,
} from './trueWordsConstants';

const dispatchUpdate = (chatId) => {
  if (typeof window === 'undefined' || chatId == null) return;
  window.dispatchEvent(new CustomEvent(TRUE_WORDS_EVENT, { detail: { chatId } }));
};

const messageTime = (row) => {
  const value = new Date(row?.timestamp || 0).getTime();
  return Number.isFinite(value) ? value : 0;
};

const isExpired = (row) => {
  if (!row) return true;
  if (row.status === 'dismissed') return true;
  return Date.now() - Number(row.createdAt || 0) > TRUE_WORDS_TTL_MS;
};

const pruneHistory = async (chatId) => {
  const staleBefore = Date.now() - TRUE_WORDS_TTL_MS * 4;
  await db.trueWordsNotices
    .where('[chatId+createdAt]')
    .between([chatId, Dexie.minKey], [chatId, staleBefore])
    .delete();

  const rows = await db.trueWordsNotices
    .where('[chatId+createdAt]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .toArray();

  const extraIds = rows.slice(TRUE_WORDS_HISTORY_LIMIT).map((row) => row.id).filter(Boolean);
  if (extraIds.length) await db.trueWordsNotices.bulkDelete(extraIds);
};

export const getActiveTrueWords = async (chatId) => {
  if (chatId == null) return null;
  const latest = await db.trueWordsNotices
    .where('[chatId+createdAt]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .first();

  if (isExpired(latest)) return null;
  return latest;
};

export const captureTrueWords = async ({ chatId, characterId, payload, sourceTimestamp = 0 }) => {
  const text = String(payload?.text || '').trim();
  if (chatId == null || !text) return null;

  const active = await getActiveTrueWords(chatId);
  if (active) return active;

  const latest = await db.trueWordsNotices
    .where('[chatId+createdAt]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .first();
  if (
    latest
    && latest.text === text
    && Number(latest.sourceTimestamp || 0) === Number(sourceTimestamp || 0)
    && sourceTimestamp
  ) {
    return isExpired(latest) ? null : latest;
  }

  const now = Date.now();
  const id = await db.trueWordsNotices.add({
    chatId,
    characterId: characterId ?? null,
    text,
    status: 'pending',
    viewCount: 0,
    sourceTimestamp: Number(sourceTimestamp || 0),
    createdAt: now,
    openedAt: 0,
    dismissedAt: 0,
  });
  await pruneHistory(chatId);
  dispatchUpdate(chatId);
  return db.trueWordsNotices.get(id);
};

export const captureTrueWordsFromParsed = async (chatId, characterId, parsedMessages = []) => {
  const payload = parsedMessages.find((row) => row?.metadata?.trueWords)?.metadata?.trueWords;
  return captureTrueWords({ chatId, characterId, payload, sourceTimestamp: Date.now() });
};

export const markTrueWordsOpened = async (id) => {
  if (id == null) return null;
  const row = await db.trueWordsNotices.get(id);
  if (!row || isExpired(row)) return null;
  if (Number(row.viewCount || 0) >= TRUE_WORDS_MAX_VIEWS) {
    await dismissTrueWords(id);
    return null;
  }

  const viewCount = Number(row.viewCount || 0) + 1;
  await db.trueWordsNotices.update(id, {
    openedAt: Date.now(),
    viewCount,
    status: 'opened',
  });
  dispatchUpdate(row.chatId);
  return { ...row, viewCount, status: 'opened' };
};

export const dismissTrueWords = async (id) => {
  if (id == null) return;
  const row = await db.trueWordsNotices.get(id);
  if (!row) return;
  await db.trueWordsNotices.update(id, {
    status: 'dismissed',
    dismissedAt: Date.now(),
  });
  dispatchUpdate(row.chatId);
};

export const syncTrueWordsFromRecentMessages = async (chatId, characterId) => {
  if (chatId == null) return null;
  const active = await getActiveTrueWords(chatId);
  if (active) return active;

  const rows = await db.messages
    .where('[chatId+timestamp]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .limit(8)
    .toArray();
  const source = rows.find((row) => (
    row.sender === 'character'
    && row.metadata?.trueWords?.text
    && Date.now() - messageTime(row) <= TRUE_WORDS_TTL_MS
  ));
  if (!source) return null;

  return captureTrueWords({
    chatId,
    characterId,
    payload: source.metadata.trueWords,
    sourceTimestamp: messageTime(source),
  });
};
