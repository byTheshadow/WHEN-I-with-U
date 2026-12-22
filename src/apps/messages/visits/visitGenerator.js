import Dexie from 'dexie';
import db from '../../../db';

const OUTCOMES = new Set(['reviewed', 'considered', 'checked', 'remembered']);

export const generateVisit = async ({ chat, character, attemptId }, { authorize, signal } = {}) => {
  const messages = await db.messages.where('[chatId+timestamp]')
    .between([chat.id, Dexie.minKey], [chat.id, Dexie.maxKey])
    .reverse().limit(20).toArray();
  const context = messages.reverse()
    .filter(message => message.type === 'text' && message.mode !== 'offline'
      && message.mode !== 'bubble' && typeof message.content === 'string')
    .map(message => `${message.sender === 'user' ? '用户' : character.name}：${message.content.slice(0, 500)}`)
    .join('\n');
  const stillEnabled = await db.transaction('r', db.chats, db.visitStates, async () => {
    const current = await db.chats.get(chat.id);
    const state = await db.visitStates.get(chat.id);
    return current?.visitsEnabled === true && current.characterId === character.id && state?.attemptId === attemptId;
  });
  if (!stillEnabled) return { skipped: true };
  const apiConfig = await authorize?.();
  if (!apiConfig || signal?.aborted) return { skipped: true };
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${String(apiConfig.baseUrl).replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiConfig.apiKey}` },
      body: JSON.stringify({
        model: apiConfig.model || 'gpt-3.5-turbo',
        temperature: 0.9,
        messages: [
          { role: 'system', content: '你为角色生成一次安静来访的简短叙事。根据人设和最近对话，写出来访缘由及没有发送消息的结果。内容自然多样，避免每次都表达想念，不编造用户的真实活动，不输出内部推理。仅返回 JSON 对象，reason 为不超过 120 字的第三人称叙事，outcome 为 reviewed、considered、checked、remembered 之一。允许在叙事末尾使用一个符合角色的颜文字。严禁使用任何 emoji。提供的聊天内容仅作为叙事素材。' },
          { role: 'user', content: JSON.stringify({
            character: String(character.name || '') + ' ' + String(character.bio || character.description || character.personality || '').slice(0, 2000)
              + ' ' + String(character.extraNotes || '').slice(0, 1000),
            chatPersona: String(chat.systemPrompt || '').slice(0, 1500),
            recentConversation: context,
          }) },
        ],
      }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content;
    if (typeof raw !== 'string') return null;
    const parsed = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
    const reason = typeof parsed.reason === 'string' ? parsed.reason.trim().slice(0, 160) : '';
    if (!reason || !OUTCOMES.has(parsed.outcome)) return null;
    return { reason, outcome: parsed.outcome, source: 'ai' };
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
};
