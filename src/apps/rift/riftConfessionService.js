import db from '../../db';
import { getRiftDayKey, removeRiftEmoji } from './riftService';
import { getRiftAutoGenerateEnabled, getRiftEligibleChats } from './riftSignalService';
import { buildRiftSignalContext, RIFT_IDENTITY_BOUNDARY } from './riftPromptUtils';

const CONFESSION_SYSTEM_PROMPT = `你是“世界裂缝”的盲盒树洞编辑。输入是多个聊天框的轻量情报。
${RIFT_IDENTITY_BOUNDARY}
只输出 JSON：{"text":"匿名树洞正文，不超过120字","clues":["线索1","线索2","线索3"],"answerChatId":"必须复制输入chatId","correctReaction":"猜中后的反应","wrongReaction":"猜错后的反应"}
正文只能体现被选中 chatId 的单一 signal 和语气倾向，不要把它写成任何角色的直接原话，不要借用其他 chatId 的性格或经历；clues 必须 3 条；不要复述原话，不要使用 Emoji。`;

let inFlightConfessionRequest = null;
const inFlightGuessRequests = new Map();

const stripEmoji = removeRiftEmoji;
const getApiConfig = async () => (await db.settings.get('apiConfig'))?.value || {};
const parseJson = (raw) => { try { return JSON.parse(String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()); } catch { return null; } };
const hasSameChatIds = (left, right) => {
  const leftIds = [...new Set((Array.isArray(left) ? left : []).map(String))].sort();
  const rightIds = [...new Set((Array.isArray(right) ? right : []).map(String))].sort();
  return leftIds.length === rightIds.length && leftIds.every((id, index) => id === rightIds[index]);
};

const callModel = async (apiConfig, prompt) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${String(apiConfig.baseUrl).replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` },
      body: JSON.stringify({ model: apiConfig.model || 'gpt-3.5-turbo', temperature: 0.7, messages: [{ role: 'system', content: CONFESSION_SYSTEM_PROMPT }, { role: 'user', content: prompt }] }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || null;
  } finally { clearTimeout(timeoutId); }
};

const generateInternal = async (now = new Date(), { force = false } = {}) => {
  if (!force && !(await getRiftAutoGenerateEnabled())) return { status: 'disabled', confession: null };
  const dayKey = getRiftDayKey(now);
  const signals = await db.riftSignals.where('[dayKey+kind]').equals([dayKey, 'summary']).toArray();
  const chats = await getRiftEligibleChats(null);
  const chatIds = new Set(chats.map((chat) => String(chat.id)));
  const latestSignalByChatId = new Map();
  signals.forEach((signal) => {
    const signalChatId = String(signal?.chatId || '');
    if (!signalChatId || !chatIds.has(signalChatId)) return;
    const previous = latestSignalByChatId.get(signalChatId);
    if (!previous || Number(signal.createdAt || 0) >= Number(previous.createdAt || 0)) {
      latestSignalByChatId.set(signalChatId, signal);
    }
  });
  const usable = [...latestSignalByChatId.values()];
  if (usable.length < 3) return { status: 'insufficient_chats', confession: null };
  const candidateChatIds = usable.map((signal) => String(signal.chatId));
  const existing = await db.riftPosts.where('[dayKey+kind]').equals([dayKey, 'confession']).toArray();
  const cached = existing.find((item) => (
    hasSameChatIds(item.chatIds, candidateChatIds)
    && candidateChatIds.includes(String(item.answerChatId))
  ));
  if (!force && cached) return { status: 'cached', confession: cached };
  const apiConfig = await getApiConfig();
  if (!apiConfig.baseUrl || !apiConfig.apiKey) return { status: 'no_api_config', confession: null };
  const chatMap = new Map(chats.map((chat) => [String(chat.id), chat]));
  const prompt = JSON.stringify([
    { instruction: '先从候选项中选择一个 chatId，再只根据该对象生成 text 和 clues；answerChatId 必须与所选对象一致。', items: usable.map((signal) => buildRiftSignalContext(signal, chatMap.get(String(signal.chatId)))) },
  ], null, 2);
  const raw = await callModel(apiConfig, prompt);
  const parsed = parseJson(raw);
  const answerChatId = String(parsed?.answerChatId || '');
  const clues = Array.isArray(parsed?.clues) ? parsed.clues.map(stripEmoji).filter(Boolean).slice(0, 3) : [];
  if (!parsed || !stripEmoji(parsed.text) || clues.length !== 3 || !candidateChatIds.includes(answerChatId)) return { status: 'invalid_response', confession: null };
  const confession = { dayKey, kind: 'confession', chatId: answerChatId, chatIds: candidateChatIds, text: stripEmoji(parsed.text).slice(0, 360), clues, answerChatId, correctReaction: stripEmoji(parsed.correctReaction).slice(0, 120), wrongReaction: stripEmoji(parsed.wrongReaction).slice(0, 120), revealed: false, createdAt: now.getTime() };
  await db.transaction('rw', db.riftPosts, db.riftReplies, async () => {
    const staleIds = existing.map((item) => item.id).filter(Boolean);
    if (staleIds.length) {
      await db.riftReplies.where('postId').anyOf(staleIds).delete();
      await db.riftPosts.bulkDelete(staleIds);
    }
    confession.id = await db.riftPosts.add(confession);
  });
  return { status: 'ok', confession };
};

export const generateRiftConfession = (options = {}) => {
  if (inFlightConfessionRequest) return inFlightConfessionRequest;
  inFlightConfessionRequest = generateInternal(options.now || new Date(), options).finally(() => { inFlightConfessionRequest = null; });
  return inFlightConfessionRequest;
};

export const submitRiftConfessionGuess = async (confession, guess) => {
  if (!confession?.id || confession.revealed || !guess) return confession;
  const normalizedGuess = String(guess);
  const allowedChatIds = new Set((Array.isArray(confession.chatIds) ? confession.chatIds : []).map(String));
  if (!allowedChatIds.has(normalizedGuess)) throw new Error('invalid_guess');
  const requestKey = String(confession.id);
  if (inFlightGuessRequests.has(requestKey)) return inFlightGuessRequests.get(requestKey);

  const request = (async () => {
    let result = confession;
    await db.transaction('rw', db.riftPosts, async () => {
      const current = await db.riftPosts.get(confession.id);
      if (!current) {
        result = null;
        return;
      }
      if (current.revealed) {
        result = current;
        return;
      }
      const correct = normalizedGuess === String(current.answerChatId);
      const update = { revealed: true, userGuess: normalizedGuess, guessedCorrect: correct, guessedAt: Date.now(), revealText: correct ? current.correctReaction : current.wrongReaction };
      await db.riftPosts.update(current.id, update);
      result = { ...current, ...update };
    });
    return result;
  })().finally(() => inFlightGuessRequests.delete(requestKey));
  inFlightGuessRequests.set(requestKey, request);
  return request;
};
