import db from '../../../db';
import { generateVisit } from './visitGenerator';
import {
  notifyVisitsChanged, pruneVisits, purgeExpiredVisits,
} from './visitService';
import { canRollVisit, isQuietTime, localDay, VISIT_CHANCE, VISIT_INTERVAL_MS, nextVisitCheck, firstVisitCheck } from './visitPolicy';
import { enqueueBackgroundApi } from '../../../services/backgroundTasks/backgroundApiQueue';

let checking = false;
let lastPurgeAt = 0;
const MAX_GENERATIONS_PER_RUN = 2;

const allowed = (chat, character, settings, now) =>
  chat?.visitsEnabled === true && !!character && character.isAutoMessageActive !== false
  && settings.autoMessage !== false && !isQuietTime(settings.quietHours, now);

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
  if (!Number.isFinite(state.nextCheckAt)) {
    await db.visitStates.put({ ...state, nextCheckAt: firstVisitCheck(now) });
    return null;
  }
  if (now < state.nextCheckAt) return null;
  // Advance from the present time after a refresh or long suspension.
  const nextState = { ...state, nextCheckAt: nextVisitCheck(now) };
  await db.visitStates.put(nextState);
  if (!canRollVisit(state, now)) return null;
  const attemptId = crypto.randomUUID?.()
    ?? Array.from(crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16).padStart(8, '0')).join('');
  await db.visitStates.put({ ...nextState, lastAttemptAt: now, attemptId });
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

const isCurrentJobAllowed = async job => db.transaction('r', db.chats, db.characters, db.settings, db.visitStates, async () => {
  const chat = await db.chats.get(job.chat.id);
  const character = chat && await db.characters.get(chat.characterId);
  const settings = await readSettings();
  const state = await db.visitStates.get(job.chat.id);
  return allowed(chat, character, settings, Date.now()) && chat.characterId === job.character.id
    && state?.attemptId === job.attemptId && settings.api?.baseUrl && settings.api?.apiKey
    ? settings.api : null;
});

export const runVisitScheduler = async (providedChats = null) => {
  if (checking) return;
  checking = true;
  try {
    const now = Date.now();
    if (now - lastPurgeAt >= VISIT_INTERVAL_MS) {
      await purgeExpiredVisits(now);
      lastPurgeAt = now;
    }
    const chats = (providedChats || await db.chats.toArray())
      .filter(chat => chat?.visitsEnabled === true && chat.id != null);
    const states = await db.visitStates.bulkGet(chats.map(chat => chat.id));
    const candidates = chats.filter((chat, index) => !Number.isFinite(states[index]?.nextCheckAt)
      || states[index].nextCheckAt <= now);
    // Rotate candidates so the same chats do not always receive the budget first.
    for (let index = candidates.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [candidates[index], candidates[other]] = [candidates[other], candidates[index]];
    }
    let generations = 0;
    for (const chat of candidates) {
      if (generations >= MAX_GENERATIONS_PER_RUN) break;
      try {
        const job = await reserve(chat.id, Date.now());
        if (!job) continue;
        generations++;
        const outcome = await enqueueBackgroundApi(async signal => {
          try {
            return await generateVisit(job, { authorize: () => isCurrentJobAllowed(job), signal });
          } catch {
            // An actual generation failure may use the local fallback.
            return null;
          }
        });
        if (outcome.status !== 'completed' || outcome.value?.skipped) continue;
        // Recheck even after a failed request before writing a local fallback.
        const result = outcome.value;
        await saveVisit(job, result || {
          reason: '对方刚才想了一下，随后离开了。',
          outcome: 'considered', source: 'local-fallback',
        });
      } catch {
        console.warn('[visits] 来访处理失败');
      }
    }
  } finally {
    checking = false;
  }
};
