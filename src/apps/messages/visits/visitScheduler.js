import db from '../../../db';
import { generateVisit } from './visitGenerator';
import {
  notifyVisitsChanged, pruneVisits, purgeExpiredVisits,
} from './visitService';
import { canRollVisit, isQuietTime, localDay, VISIT_CHANCE } from './visitPolicy';

let checking = false;
const MAX_GENERATIONS_PER_RUN = 2;

const allowed = (chat, character, settings, now) =>
  chat?.visitsEnabled === true && !!character && character.isAutoMessageActive !== false
  && settings.autoMessage !== false && !isQuietTime(settings.quietHours);

const readSettings = async () => {
  const [auto, quiet, api] = await db.settings.bulkGet(['autoMessage', 'quietHours', 'apiConfig']);
  return { autoMessage: auto?.value, quietHours: quiet?.value, api: api?.value };
};

// A transaction reserves each attempt across tabs before the random draw or network request.
const reserve = async (chatId, now) => db.transaction('rw', db.chats, db.characters, db.settings, db.visitStates, async () => {
  const chat = await db.chats.get(chatId);
  if (chat?.visitsEnabled !== true) return null;
  const character = await db.characters.get(chat.characterId);
  const settings = await readSettings();
  if (!allowed(chat, character, settings, now) || !settings.api?.baseUrl || !settings.api?.apiKey) return null;
  const state = await db.visitStates.get(chatId) || { chatId };
  if (!canRollVisit(state, now)) return null;
  const attemptId = crypto.randomUUID?.()
    ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
  await db.visitStates.put({ ...state, lastAttemptAt: now, attemptId });
  if (Math.random() >= VISIT_CHANCE) return null;
  return { chat, character, apiConfig: settings.api, attemptId };
});

const saveVisit = async (job, narrative) => {
  const chatId = job.chat.id;
  const saved = await db.transaction('rw', db.chats, db.characters, db.settings, db.visitStates, db.visitLogs, async () => {
    const chat = await db.chats.get(chatId);
    const character = chat && await db.characters.get(chat.characterId);
    const settings = await readSettings();
    const state = await db.visitStates.get(chatId);
    const now = Date.now();
    if (!allowed(chat, character, settings, now) || chat.characterId !== job.character.id
      || state?.attemptId !== job.attemptId) return false;
    const day = localDay(now);
    await db.visitLogs.add({
      eventId: job.attemptId, chatId, characterId: character.id,
      createdAt: now, ...narrative,
    });
    await db.visitStates.put({
      ...state, attemptId: null, lastVisitAt: now, day,
      dayCount: state.day === day ? (state.dayCount || 0) + 1 : 1,
    });
    await pruneVisits(chatId, now);
    return true;
  });
  if (saved) notifyVisitsChanged(chatId);
};

export const runVisitScheduler = async (providedChats = null) => {
  if (checking) return;
  checking = true;
  try {
    await purgeExpiredVisits();
    const chats = (providedChats || await db.chats.toArray())
      .filter(chat => chat?.visitsEnabled === true && chat.id != null);
    // Rotate candidates so the same chats do not always receive the budget first.
    for (let index = chats.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [chats[index], chats[other]] = [chats[other], chats[index]];
    }
    let generations = 0;
    for (const chat of chats) {
      if (generations >= MAX_GENERATIONS_PER_RUN) break;
      try {
        const job = await reserve(chat.id, Date.now());
        if (!job) continue;
        generations++;
        let result = null;
        try {
          result = await generateVisit(job);
        } catch {
          // A failed request is never retried.
        }
        await saveVisit(job, result || {
          reason: '对方刚才想了一下，随后离开了。',
          outcome: 'considered', source: 'local-fallback',
        });
      } catch (error) {
        console.warn('[visits] 来访处理失败', error);
      }
    }
  } finally {
    checking = false;
  }
};
