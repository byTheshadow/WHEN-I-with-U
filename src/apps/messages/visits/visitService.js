import db from '../../../db';
import { localDay, VISIT_LIMIT, VISIT_RETENTION_MS } from './visitPolicy';
export { localDay } from './visitPolicy';

// The shared scheduler also removes expired records for unopened or disabled chats.
export const purgeExpiredVisits = async (now = Date.now()) =>
  db.visitLogs.where('createdAt').below(now - VISIT_RETENTION_MS).delete();

// Call inside a transaction containing visitLogs. Keep the newest records only.
export const pruneVisits = async (chatId, now = Date.now()) => {
  const rows = await db.visitLogs.where('chatId').equals(chatId).toArray();
  rows.sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
  const expired = rows.filter((row, index) => row.createdAt < now - VISIT_RETENTION_MS || index >= VISIT_LIMIT);
  if (expired.length) await db.visitLogs.bulkDelete(expired.map(row => row.id));
  return rows.filter(row => row.createdAt >= now - VISIT_RETENTION_MS).slice(0, VISIT_LIMIT);
};

export const readVisits = async (chatId) => {
  if (chatId == null) return { rows: [], count: 0 };
  return db.transaction('r', db.visitLogs, db.visitStates, async () => {
    const rows = await db.visitLogs.where('[chatId+createdAt]')
      .between([chatId, Date.now() - VISIT_RETENTION_MS], [chatId, Infinity])
      .reverse().limit(VISIT_LIMIT).toArray();
    const state = await db.visitStates.get(chatId);
    return { rows, count: state?.day === localDay() ? state.dayCount || 0 : 0 };
  });
};

export const cleanChatVisits = async chatId =>
  db.transaction('rw', db.visitLogs, () => pruneVisits(chatId));

export const clearVisits = async (chatId) => {
  await db.transaction('rw', db.visitLogs, db.visitStates, async () => {
    await db.visitLogs.where('chatId').equals(chatId).delete();
    await db.visitStates.delete(chatId);
  });
};

export const notifyVisitsChanged = chatId => {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('chat-visits-changed', { detail: { chatId } }));
};
