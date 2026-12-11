import db from '../../db';
import { getRiftDayKey, removeRiftEmoji } from './riftService';
import { extractRiftSignals, getRiftEligibleChats } from './riftSignalService';
import { buildRiftSignalContext, getLatestRiftSignalsByChat, RIFT_IDENTITY_BOUNDARY } from './riftPromptUtils';

const BET_SYSTEM_PROMPT = `你是“世界裂缝”的竞猜主持人。输入是多个聊天框的轻量情报。
${RIFT_IDENTITY_BOUNDARY}
只输出 JSON：{"question":"可在后续聊天记录中验证的问题","options":["选项1","选项2","选项3"],"openingLine":"不超过80字的开盘文案"}
问题围绕 user 的作息、饮食、回复倾向或近期习惯；问题只能描述 user 的行为，不能声称某个角色拥有另一个角色的记忆、性格或关系；必须有且只有 3 个互斥选项；不要复述原话；不要使用 Emoji。`;

const REVEAL_SYSTEM_PROMPT = `你是“世界裂缝”的赌局裁判。根据赌局问题、选项和最新轻量情报，判断哪个选项最符合后续真实情况。
${RIFT_IDENTITY_BOUNDARY}
只输出 JSON：{"winningOption":"必须完全复制某一个选项","reason":"不超过100字的判断理由","reactions":["不超过50字的赢家反应","不超过50字的输家反应"]}
只根据同一 chatId 的最新 signal 判断，不要把一个聊天框的关系或语气归因给另一个聊天框；reason 只解释 user 行为与选项的匹配，不要代替任何角色发言或编造角色反应；不要声称看到了原始私聊，不要编造原句，不要使用 Emoji。`;

let inFlightBetRequest = null;
let inFlightRevealRequest = null;

const stripEmoji = removeRiftEmoji;

const getApiConfig = async () => {
  const setting = await db.settings.get('apiConfig');
  return setting?.value || {};
};

const callModel = async (apiConfig, system, prompt) => {
  const baseUrl = String(apiConfig.baseUrl || '').replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` },
        body: JSON.stringify({ model: apiConfig.model || 'gpt-3.5-turbo', temperature: 0.65, messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || null;
  } finally { clearTimeout(timeoutId); }
};

const parseJson = (raw) => {
  const text = String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(text); } catch { return null; }
};

const getCurrentSignals = async (now) => db.riftSignals.where('[dayKey+kind]').equals([getRiftDayKey(now), 'summary']).toArray();

const generateInternal = async ({ now = new Date(), force = false } = {}) => {
  const dayKey = getRiftDayKey(now);
  const existing = await db.riftBets.where('dayKey').equals(dayKey).toArray();
  if (!force && existing.length) return { status: 'cached', bet: existing.sort((a, b) => b.createdAt - a.createdAt)[0] };
  const signalResult = await extractRiftSignals({ now, force });
  if (!['ok', 'cached'].includes(signalResult.status)) return { status: signalResult.status, bet: null };
  const eligibleChats = await getRiftEligibleChats(null);
  const eligibleChatIds = new Set(eligibleChats.map((chat) => String(chat.id)));
  const signals = getLatestRiftSignalsByChat(signalResult.signals?.length ? signalResult.signals : await getCurrentSignals(now))
    .filter((signal) => eligibleChatIds.has(String(signal.chatId)));
  if (signals.length < 3) return { status: 'insufficient_signals', bet: null };
  const apiConfig = await getApiConfig();
  if (!apiConfig.baseUrl || !apiConfig.apiKey) return { status: 'no_api_config', bet: null };
  const chats = await getRiftEligibleChats(null, { includeDisabled: true });
  const chatMap = new Map(chats.map((chat) => [String(chat.id), chat]));
  const prompt = JSON.stringify([
    { instruction: '只用每个对象自己的 identity 和 signal，不要跨对象合并。', items: signals.map((signal) => buildRiftSignalContext(signal, chatMap.get(String(signal.chatId)))) },
  ], null, 2);
  const raw = await callModel(apiConfig, BET_SYSTEM_PROMPT, prompt);
  const parsed = parseJson(raw);
  const options = Array.isArray(parsed?.options) ? parsed.options.map(stripEmoji).filter(Boolean) : [];
  if (!parsed || !stripEmoji(parsed.question) || options.length !== 3 || new Set(options).size !== 3) return { status: 'invalid_response', bet: null };
  const bet = { dayKey, kind: 'daily', chatIds: signals.map((signal) => String(signal.chatId)), question: stripEmoji(parsed.question).slice(0, 160), options: options.map((option) => option.slice(0, 60)), openingLine: stripEmoji(parsed.openingLine).slice(0, 120), userChoice: null, revealed: false, createdAt: now.getTime() };
  await db.transaction('rw', db.riftBets, async () => {
    if (force && existing.length) await db.riftBets.bulkDelete(existing.map((item) => item.id));
    bet.id = await db.riftBets.add(bet);
  });
  return { status: 'ok', bet };
};

export const generateRiftBet = (options = {}) => {
  if (inFlightBetRequest) return inFlightBetRequest;
  inFlightBetRequest = generateInternal(options).finally(() => { inFlightBetRequest = null; });
  return inFlightBetRequest;
};

export const saveRiftBetChoice = async (betId, choice) => {
  if (!betId || !choice) return;
  await db.riftBets.update(betId, { userChoice: String(choice), chosenAt: Date.now() });
};

export const revealRiftBet = async (bet, now = new Date()) => {
  if (inFlightRevealRequest) return inFlightRevealRequest;
  inFlightRevealRequest = revealRiftBetInternal(bet, now).finally(() => { inFlightRevealRequest = null; });
  return inFlightRevealRequest;
};

const revealRiftBetInternal = async (bet, now = new Date()) => {
  if (!bet?.id || bet.revealed) return bet;
  const signalResult = await extractRiftSignals({ now, force: true, chatIds: bet.chatIds, includeDisabled: true });
  if (!['ok', 'cached'].includes(signalResult.status)) return null;
  const apiConfig = await getApiConfig();
  if (!apiConfig.baseUrl || !apiConfig.apiKey) return null;
  const chats = await getRiftEligibleChats(null, { includeDisabled: true });
  const chatMap = new Map(chats.map((chat) => [String(chat.id), chat]));
  const prompt = JSON.stringify({
    question: bet.question,
    options: bet.options,
    signals: signalResult.signals.map((signal) => buildRiftSignalContext(signal, chatMap.get(String(signal.chatId)))),
  }, null, 2);
  const raw = await callModel(apiConfig, REVEAL_SYSTEM_PROMPT, prompt);
  const parsed = parseJson(raw);
  if (!parsed || !bet.options.includes(String(parsed.winningOption))) return null;
  const update = { revealed: true, winningOption: stripEmoji(parsed.winningOption), revealReason: stripEmoji(parsed.reason).slice(0, 180), reactions: Array.isArray(parsed.reactions) ? parsed.reactions.slice(0, 2).map(stripEmoji) : [], revealedAt: now.getTime() };
  await db.riftBets.update(bet.id, update);
  return { ...bet, ...update };
};
