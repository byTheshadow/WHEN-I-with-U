import Dexie from 'dexie';
import db from '../../db';
import { callSingleCompletion } from '../challenges/challengeService';

const removeEmoji = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

const cleanLine = (text, maxLength = 90) => removeEmoji(text)
  .replace(/^```[\s\S]*?```$/g, '')
  .replace(/^\s*[-*#>]+\s*/, '')
  .replace(/^['"“”「」]+|['"“”「」]+$/g, '')
  .split(/\r?\n/)[0]
  .trim()
  .slice(0, maxLength);

const getRecentChristmasContext = async (chatId, character) => {
  if (chatId == null) return '';
  const recentMessages = await db.messages
    .where('[chatId+timestamp]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .filter((message) => message.mode !== 'offline' && message.mode !== 'bubble' && message.type === 'text' && message.content)
    .limit(20)
    .toArray()
    .then((rows) => rows.reverse());

  return recentMessages
    .map((message) => `${message.sender === 'user' ? '用户' : character?.name || '角色'}：${removeEmoji(message.content).slice(0, 500)}`)
    .join('\n');
};

const getPersonaContext = (chat, character) => ({
  characterPersona: [character?.bio, character?.description, character?.extraNotes].filter(Boolean).map(removeEmoji).join('\n').slice(0, 1200) || '未提供',
  userPersona: removeEmoji(chat?.userPersona || character?.userPersona || '未提供').slice(0, 1200),
});

const callChristmasAi = async (prompt, temperature = 0.88) => {
  try {
    const raw = await callSingleCompletion(prompt, { temperature });
    const line = raw ? cleanLine(raw) : '';
    return line.length >= 2 ? line : null;
  } catch {
    return null;
  }
};

const buildPrompt = async ({ chatId, chat, character, step, action, detail, task }) => {
  const [recentContext, personas] = await Promise.all([
    getRecentChristmasContext(chatId, character),
    Promise.resolve(getPersonaContext(chat, character)),
  ]);
  return `
你正在扮演角色，和用户一起完成一间纸艺姜饼屋。
角色名：${removeEmoji(character?.name || '角色')}
角色人设：${personas.characterPersona}
用户人设：${personas.userPersona}
最近 20 条聊天上下文：
${recentContext || '暂无可用上下文'}

当前制作步骤：${removeEmoji(step || '圣诞制作')}
刚刚发生的动作：${removeEmoji(action || '继续制作')}
动作细节：${removeEmoji(detail || '用户完成了一步')}

任务：${task}
只输出符合任务要求的中文正文，不要解释规则，不要使用引号。
严禁使用任何 emoji 或颜文字。
`;
};

export const generateChristmasCompanionLine = async ({ chatId, chat, character, step, action, detail }) => {
  try {
    const prompt = await buildPrompt({
      chatId,
      chat,
      character,
      step,
      action,
      detail,
      task: '生成一句自然、具体、像这个角色说出口的陪伴话，不超过 45 个汉字。不要编造没有提供的材料、装饰或事件。',
    });
    return callChristmasAi(prompt, 0.88);
  } catch {
    return null;
  }
};

export const generateChristmasMemorySummary = async ({ chatId, chat, character, eventYear, decorationNames, cocoaName, placedPartsCount, placedIngredientsCount }) => {
  try {
    const prompt = await buildPrompt({
      chatId,
      chat,
      character,
      step: '圣诞纪念',
      action: '完成姜饼屋并保存记忆',
      detail: `年份：${eventYear}；装饰：${decorationNames || '没有额外装饰'}；热可可：${cocoaName || '热可可'}；纸艺构件：${placedPartsCount || 0} 个；原料：${placedIngredientsCount || 0} 种`,
      task: '生成一段 60 至 150 个汉字的共同回忆，只能使用已提供事实，不增加新的地点、人物或事件。',
    });
    return callChristmasAi(prompt, 0.72);
  } catch {
    return null;
  }
};

