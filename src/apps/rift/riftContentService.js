import db from '../../db';
import { getRiftDayKey, removeRiftEmoji } from './riftService';
import { getRiftAutoGenerateEnabled, getRiftEligibleChats } from './riftSignalService';

const CONTENT_SYSTEM_PROMPT = `你是“世界裂缝”的论坛编辑。输入是多个聊天框已经脱敏后的轻量情报，不是原始聊天记录。
只输出 JSON 对象，不要 Markdown：
{"hotSearches":[{"rank":"01","title":"不超过24个汉字","topic":"板块名"}],"posts":[{"chatId":"输入中的chatId","handle":"含蓄的论坛花名","title":"帖子标题","body":"不超过120字的帖子正文","tone":"warm|cool|sharp"}]}
规则：hotSearches 必须 3 条；topic 必须是“裂缝广场”“竞猜赌局”“盲盒树洞”之一；posts 必须覆盖每个输入 chatId 恰好一次；不要复述私聊原句；不要编造可定位隐私；不要使用 Emoji。`;

let inFlightContentRequest = null;

const getApiConfig = async () => {
  const setting = await db.settings.get('apiConfig');
  return setting?.value || {};
};

const callContentModel = async (apiConfig, prompt) => {
  const baseUrl = String(apiConfig.baseUrl || '').replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` },
      body: JSON.stringify({
        model: apiConfig.model || 'gpt-3.5-turbo',
        temperature: 0.9,
        messages: [{ role: 'system', content: CONTENT_SYSTEM_PROMPT }, { role: 'user', content: prompt }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.choices?.[0]?.message?.content || data?.choices?.[0]?.text || null;
  } finally {
    clearTimeout(timeoutId);
  }
};

const parseContent = (raw, chatIds) => {
  const text = String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  let parsed;
  try { parsed = JSON.parse(text); } catch { return null; }
  if (!parsed || !Array.isArray(parsed.posts) || !Array.isArray(parsed.hotSearches)) return null;
  const expected = new Set(chatIds.map(String));
  const posts = parsed.posts.filter((post) => post && expected.has(String(post.chatId)));
  const ids = new Set(posts.map((post) => String(post.chatId)));
  if (posts.length !== expected.size || ids.size !== expected.size) return null;
  const hotSearches = parsed.hotSearches.slice(0, 3).map((item, index) => ({
    rank: String(item.rank || String(index + 1).padStart(2, '0')),
    title: removeRiftEmoji(item.title).slice(0, 80),
    topic: ['裂缝广场', '竞猜赌局', '盲盒树洞'].includes(String(item.topic)) ? String(item.topic) : '裂缝广场',
  })).filter((item) => item.title);
  const cleanPosts = posts.map((post) => ({
    ...post,
    chatId: String(post.chatId),
    handle: removeRiftEmoji(post.handle).slice(0, 80),
    title: removeRiftEmoji(post.title).slice(0, 120),
    body: removeRiftEmoji(post.body).slice(0, 360),
  }));
  return hotSearches.length === 3 ? { posts: cleanPosts, hotSearches } : null;
};

const generateInternal = async ({ now = new Date(), force = false } = {}) => {
  if (!force && !(await getRiftAutoGenerateEnabled())) return { status: 'disabled', posts: [], hotSearches: [] };
  const dayKey = getRiftDayKey(now);
  const signals = await db.riftSignals.where('[dayKey+kind]').equals([dayKey, 'summary']).toArray();
  if (signals.length < 3) return { status: 'insufficient_signals', posts: [], hotSearches: [] };
  const existingPosts = await db.riftPosts.where('[dayKey+kind]').equals([dayKey, 'square']).toArray();
  const existingHot = await db.riftPosts.where('[dayKey+kind]').equals([dayKey, 'hot']).toArray();
  if (!force && existingPosts.length >= signals.length && existingHot.length >= 3) {
    return { status: 'cached', posts: existingPosts, hotSearches: existingHot };
  }
  const chats = await getRiftEligibleChats(null);
  const chatMap = new Map(chats.map((chat) => [String(chat.id), chat]));
  const usable = signals.filter((signal) => chatMap.has(String(signal.chatId)));
  if (usable.length < 3) return { status: 'insufficient_chats', posts: [], hotSearches: [] };
  const apiConfig = await getApiConfig();
  if (!apiConfig.baseUrl || !apiConfig.apiKey) return { status: 'no_api_config', posts: [], hotSearches: [] };
  const prompt = JSON.stringify(usable.map((signal) => ({
    chatId: String(signal.chatId),
    roomLabel: chatMap.get(String(signal.chatId))?.roomLabel,
    relationshipToUser: signal.relationshipToUser,
    mood: signal.mood,
    interactionPattern: signal.interactionPattern,
    topics: signal.topics,
    tension: signal.tension,
    confidence: signal.confidence,
  })), null, 2);
  let parsed;
  try { parsed = parseContent(await callContentModel(apiConfig, prompt), usable.map((signal) => signal.chatId)); } catch { return { status: 'model_error', posts: [], hotSearches: [] }; }
  if (!parsed) return { status: 'invalid_response', posts: [], hotSearches: [] };
  const createdAt = now.getTime();
  const posts = parsed.posts.map((post) => ({
    dayKey,
    kind: 'square',
    chatId: String(post.chatId),
    handle: String(post.handle || '未命名信号'),
    source: chatMap.get(String(post.chatId))?.roomLabel || '未知聊天框',
    signal: `来源：聊天框 ${post.chatId} · 轻量情报`,
    title: String(post.title || '').slice(0, 120),
    body: String(post.body || '').slice(0, 360),
    tone: ['warm', 'cool', 'sharp'].includes(post.tone) ? post.tone : 'warm',
    createdAt,
  }));
  const hotSearches = parsed.hotSearches.map((item) => ({ dayKey, kind: 'hot', chatId: null, rank: item.rank, title: item.title, topic: item.topic, createdAt }));
  await db.transaction('rw', db.riftPosts, async () => db.riftPosts.bulkAdd([...posts, ...hotSearches]));
  return { status: 'ok', posts, hotSearches };
};

export const generateRiftSquareContent = (options = {}) => {
  if (inFlightContentRequest) return inFlightContentRequest;
  inFlightContentRequest = generateInternal(options).finally(() => { inFlightContentRequest = null; });
  return inFlightContentRequest;
};

export const getRiftHotSearches = async (now = new Date()) => {
  const rows = await db.riftPosts.where('[dayKey+kind]').equals([getRiftDayKey(now), 'hot']).toArray();
  return rows.sort((a, b) => String(a.rank).localeCompare(String(b.rank)));
};
