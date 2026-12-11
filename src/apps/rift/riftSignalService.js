import db from '../../db';
import { getRiftDayKey, removeRiftEmoji } from './riftService';
import { buildRiftIdentityContext, buildRiftIdentitySnapshot, RIFT_IDENTITY_BOUNDARY } from './riftPromptUtils';

export const RIFT_RECENT_MESSAGE_LIMIT = 30;
export const RIFT_DEFAULT_CHAT_LIMIT = null;

let inFlightSignalRequest = null;

const RIFT_SIGNAL_SYSTEM_PROMPT = `你是“世界裂缝”的情报整理器。你会看到多个独立聊天框中最近的对话。
请为每个聊天框提炼轻量、模糊、适合匿名论坛使用的信号。

${RIFT_IDENTITY_BOUNDARY}

硬性规则：
1. 必须保留输入中的 chatId，不能合并或改写 chatId。
2. 不要复述任何完整私聊原句，不要输出引号引用，不要输出地址、联系方式或可直接定位的隐私细节。
3. 可以概括 user 在该聊天框中的身份关系，例如“恋人”“朋友”“搭档”“长期读者”，不需要假设所有聊天框中的关系相同。
4. 只输出 JSON 数组，不要 Markdown，不要解释。每项字段必须是：
   {"chatId":"...","relationshipToUser":"...","mood":"...","interactionPattern":"...","topics":["..."],"tension":"...","confidence":"low|medium|high"}
5. topics 最多 4 项，每项不超过 18 个汉字；所有文字简洁、模糊、不可还原原话。
6. 严禁使用任何 emoji 或颜文字。`;

const getApiConfig = async () => {
  const setting = await db.settings.get('apiConfig');
  return setting?.value || {};
};

export const getRiftAutoGenerateEnabled = async () => {
  const setting = await db.riftSettings.get('autoGenerate');
  return setting?.enabled !== false;
};

export const getRiftAccessConfigured = async () => {
  const setting = await db.riftSettings.get('accessConfigured');
  return setting?.enabled === true;
};

export const setRiftAccessConfigured = async (configured) => {
  await db.riftSettings.put({ id: 'accessConfigured', enabled: Boolean(configured), updatedAt: Date.now() });
};

const normalizeMessageText = (message) => {
  const content = message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => typeof part === 'string' ? part : part?.text || '')
      .join(' ')
      .trim();
  }
  return '';
};

const removeEmoji = removeRiftEmoji;

const getTimestampValue = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const isEligibleMessage = (message) => {
  const mode = String(message?.mode || '').toLowerCase();
  const type = String(message?.type || '').toLowerCase();
  const sender = String(message?.sender || '').toLowerCase();
  if (['offline', 'bubble', 'call', 'system'].includes(mode)) return false;
  if (['call', 'system', 'error'].includes(type)) return false;
  if (sender === 'system') return false;
  return type === 'text' && Boolean(normalizeMessageText(message));
};

const loadRecentMessages = async (chatId) => {
  // 历史消息同时存在数字和 ISO 字符串时间戳，分别限量再合并，避免类型排序漏掉较新的消息。
  const ranges = [
    [0, Number.MAX_SAFE_INTEGER],
    ['', '\uffff'],
    [new Date(0), new Date(8640000000000000)],
  ];
  const groups = await Promise.all(ranges.map(([lower, upper]) => db.messages
    .where('[chatId+timestamp]')
    .between([chatId, lower], [chatId, upper])
    .reverse()
    .filter(isEligibleMessage)
    .limit(RIFT_RECENT_MESSAGE_LIMIT)
    .toArray()));
  const rows = groups.flat();

  return rows
    .sort((a, b) => getTimestampValue(b.timestamp) - getTimestampValue(a.timestamp))
    .slice(0, RIFT_RECENT_MESSAGE_LIMIT)
    .reverse()
    .map((message) => ({
      sender: message.sender === 'user' ? 'user' : 'character',
      content: normalizeMessageText(message),
      timestamp: message.timestamp,
    }))
    .filter((message) => message.content);
};

export const getRiftEligibleChats = async (limit = RIFT_DEFAULT_CHAT_LIMIT, { includeDisabled = false } = {}) => {
  const chats = await db.chats.orderBy('updatedAt').reverse().toArray();
  const participants = await db.riftParticipants.toArray();
  const participantMap = new Map(participants.map((item) => [String(item.chatId), item]));
  const enabledChats = includeDisabled
    ? chats
    : chats.filter((chat) => participantMap.get(String(chat.id))?.enabled !== false);
  const selectedChats = Number.isFinite(limit) ? enabledChats.slice(0, limit) : enabledChats;
  const characterIds = [...new Set(selectedChats.map((chat) => chat.characterId).filter(Boolean))];
  const characters = await Promise.all(characterIds.map((characterId) => db.characters.get(characterId)));
  const characterMap = new Map(characters.filter(Boolean).map((character) => [String(character.id), character]));

  return selectedChats.map((chat) => ({
    ...chat,
    chatId: String(chat.id),
    roomLabel: chat.title || chat.name || `聊天框 ${chat.id}`,
    characterName: characterMap.get(String(chat.characterId))?.name || chat.characterName || chat.name || '',
  }));
};

export const getRiftChatRoster = async () => {
  const chats = await db.chats.orderBy('updatedAt').reverse().toArray();
  const participants = await db.riftParticipants.toArray();
  const participantMap = new Map(participants.map((item) => [String(item.chatId), item]));
  const characterIds = [...new Set(chats.map((chat) => chat.characterId).filter(Boolean))];
  const characters = await Promise.all(characterIds.map((characterId) => db.characters.get(characterId)));
  const characterMap = new Map(characters.filter(Boolean).map((character) => [String(character.id), character]));

  return chats.map((chat) => {
    const chatId = String(chat.id);
    const roomLabel = chat.title || chat.name || `聊天框 ${chat.id}`;
    const characterName = characterMap.get(String(chat.characterId))?.name || chat.characterName || chat.name || '未命名角色';
    return {
      ...chat,
      id: chatId,
      chatId,
      roomLabel,
      characterName,
      displayName: `${characterName} · ${roomLabel}`,
      enabled: participantMap.get(chatId)?.enabled !== false,
    };
  });
};

export const setRiftChatEnabled = async (chatId, enabled) => {
  const normalizedChatId = String(chatId);
  const existing = await db.riftParticipants.where('chatId').equals(normalizedChatId).first();
  await db.riftParticipants.put({
    ...existing,
    chatId: normalizedChatId,
    enabled: Boolean(enabled),
    updatedAt: Date.now(),
  });
};

const formatChatBundle = async (chat) => ({
  chatId: String(chat.id),
  roomLabel: chat.roomLabel,
  identity: buildRiftIdentitySnapshot(chat),
  userPersona: chat.userPersona || chat.userName || 'user 在此聊天框中的身份未命名',
  messages: await loadRecentMessages(chat.id),
});

const buildUserPrompt = (bundles) => `请整理以下聊天框的近期信号。每个聊天框必须单独输出一项，chatId 必须完全照抄输入值。
${RIFT_IDENTITY_BOUNDARY}

${bundles.map((bundle) => [
  `BEGIN_CHAT_BLOCK ${bundle.chatId}`,
  `IDENTITY_JSON: ${buildRiftIdentityContext(bundle.identity)}`,
  `USER_CONTEXT: ${bundle.userPersona}`,
  `RECENT_MESSAGES_JSON: ${JSON.stringify(bundle.messages.map((message) => ({
    sender: message.sender,
    content: message.content.slice(0, 800),
  })))}`,
  `END_CHAT_BLOCK ${bundle.chatId}`,
].join('\n')).join('\n\n---\n\n')}`;

const parseSignalResponse = (content, expectedChatIds) => {
  const withoutFence = String(content || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed;
  try {
    parsed = JSON.parse(withoutFence);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const expectedIds = expectedChatIds.map(String);
  const allowedIds = new Set(expectedIds);
  const seenIds = new Set();
  const normalized = [];
  for (const item of parsed) {
    const chatId = String(item?.chatId || '');
    if (!item || !allowedIds.has(chatId) || seenIds.has(chatId)) return null;
    if (['relationshipToUser', 'mood', 'interactionPattern', 'tension'].some((field) => typeof item[field] !== 'string')
      || !Array.isArray(item.topics) || item.topics.some((topic) => typeof topic !== 'string')) return null;
    seenIds.add(chatId);
    normalized.push({
      ...item,
      chatId,
      relationshipToUser: removeEmoji(item.relationshipToUser).slice(0, 80),
      mood: removeEmoji(item.mood).slice(0, 80),
      interactionPattern: removeEmoji(item.interactionPattern).slice(0, 120),
      tension: removeEmoji(item.tension).slice(0, 120),
      confidence: String(item.confidence || '').toLowerCase(),
      topics: Array.isArray(item.topics) ? item.topics.slice(0, 4).map((topic) => removeEmoji(topic).slice(0, 18)).filter(Boolean) : [],
    });
  }
  if (normalized.length !== expectedIds.length || seenIds.size !== expectedIds.length) return null;
  return expectedIds.map((chatId) => normalized.find((item) => item.chatId === chatId));
};

const callRiftSignalModel = async (apiConfig, userPrompt) => {
  const baseUrl = String(apiConfig.baseUrl || '').replace(/\/+$/, '');
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: apiConfig.model || 'gpt-3.5-turbo',
        temperature: 0.75,
        messages: [
          { role: 'system', content: RIFT_SIGNAL_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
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

const extractRiftSignalsInternal = async ({
  now = new Date(),
  limit = RIFT_DEFAULT_CHAT_LIMIT,
  force = false,
  chatIds = null,
  includeDisabled = false,
} = {}) => {
  if (!force && !(await getRiftAutoGenerateEnabled())) return { status: 'disabled', signals: [] };

  const dayKey = getRiftDayKey(now);
  const requestedChatIds = Array.isArray(chatIds) ? new Set(chatIds.map(String)) : null;
  const chats = (await getRiftEligibleChats(limit, { includeDisabled })).filter((chat) => !requestedChatIds || requestedChatIds.has(String(chat.id)));
  if (chats.length < 3) return { status: 'insufficient_chats', signals: [], chatCount: chats.length };

  const existingSignals = await db.riftSignals
    .where('[dayKey+kind]')
    .equals([dayKey, 'summary'])
    .toArray();
  const expectedChatIds = chats.map((chat) => String(chat.id));
  const existingByChatId = new Map(existingSignals.map((signal) => [String(signal.chatId), signal]));
  if (!force && expectedChatIds.every((chatId) => existingByChatId.has(chatId))) {
    return {
      status: 'cached',
      signals: expectedChatIds.map((chatId) => existingByChatId.get(chatId)),
      chatCount: expectedChatIds.length,
    };
  }

  const bundles = (await Promise.all(chats.map(formatChatBundle))).filter((bundle) => bundle.messages.length > 0);
  if (bundles.length < 3) return { status: 'insufficient_messages', signals: [], chatCount: bundles.length };

  const apiConfig = await getApiConfig();
  if (!apiConfig.baseUrl || !apiConfig.apiKey) return { status: 'no_api_config', signals: [], chatCount: bundles.length };

  let raw;
  try {
    raw = await callRiftSignalModel(apiConfig, buildUserPrompt(bundles));
  } catch (error) {
    console.warn('[rift] signal model request failed:', error);
    return { status: 'model_error', signals: [], chatCount: bundles.length };
  }
  const signals = parseSignalResponse(raw, bundles.map((bundle) => bundle.chatId));
  if (!signals) return { status: 'invalid_response', signals: [], chatCount: bundles.length };

  const createdAt = now.getTime();
  const records = signals.map((signal) => ({
    dayKey,
    kind: 'summary',
    chatId: signal.chatId,
    relationshipToUser: removeEmoji(signal.relationshipToUser),
    mood: removeEmoji(signal.mood),
    interactionPattern: removeEmoji(signal.interactionPattern),
    topics: signal.topics,
    tension: removeEmoji(signal.tension),
    confidence: ['low', 'medium', 'high'].includes(signal.confidence) ? signal.confidence : 'medium',
    identity: bundles.find((bundle) => bundle.chatId === signal.chatId)?.identity || null,
    sourceMessageCount: bundles.find((bundle) => bundle.chatId === signal.chatId)?.messages.length || 0,
    createdAt,
  }));
  await db.transaction('rw', db.riftSignals, async () => {
    if (force) {
      await db.riftSignals
        .where('[dayKey+kind]')
        .equals([dayKey, 'summary'])
        .filter((signal) => records.some((record) => String(record.chatId) === String(signal.chatId)))
        .delete();
    }
    await db.riftSignals.bulkAdd(records);
  });
  return { status: 'ok', signals: records, chatCount: bundles.length };
};

export const extractRiftSignals = (options = {}) => {
  if (inFlightSignalRequest) return inFlightSignalRequest;
  inFlightSignalRequest = extractRiftSignalsInternal(options)
    .finally(() => {
      inFlightSignalRequest = null;
    });
  return inFlightSignalRequest;
};

export const setRiftAutoGenerateEnabled = async (enabled) => {
  await db.riftSettings.put({ id: 'autoGenerate', enabled: Boolean(enabled), updatedAt: Date.now() });
};
