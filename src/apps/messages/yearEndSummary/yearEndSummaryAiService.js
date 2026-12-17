import Dexie from 'dexie';
import db from '../../../db';
import { callSingleCompletion } from '../../challenges/challengeService';
import {
  YEAR_END_SUMMARY_QUESTIONS,
  YEAR_END_SUMMARY_ANSWER_STATUS,
} from './yearEndSummaryConstants';

const removeEmoji = (text) => {
  if (typeof text !== 'string') return '';
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
    .replace(/(?:[:;=8][\-^']?[)(/\\DPpOo]|[xX]D|T[_\-.]?T|[Qq]A[Qq]|[Qq]_[Qq]|[>^v]_[<^v]|[oO]rz|¯\\_\(ツ\)_\/¯)/g, '')
    .replace(/\([^()\r\n]{0,20}(?:[｡･・ω°╥﹏＿￣ツДд]|[_^])[^()\r\n]{0,20}\)/gu, '')
    .trim();
};

const getRecentMessages = async (chatId) => db.messages
  .where('[chatId+timestamp]')
  .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
  .reverse()
  .filter((message) => message.mode !== 'offline'
    && message.mode !== 'bubble'
    && message.type === 'text'
    && message.content)
  .limit(40)
  .toArray()
  .then((rows) => rows.reverse());

const getRelevantMemories = async (chatId) => db.memories
  .where('chatId')
  .equals(chatId)
  .filter((memory) => (memory.status === 'active' || memory.status === 'temporary')
    && ['user', 'relationship', 'shared'].includes(memory.subject))
  .toArray()
  .then((rows) => rows
    .sort((a, b) => (Number(b.importance || 0) - Number(a.importance || 0))
      || String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
    .slice(0, 30));

const formatContext = (summary, character, messages, memories) => {
  const userAnswers = YEAR_END_SUMMARY_QUESTIONS.map((question) => ({
    id: question.id,
    section: question.sectionTitle,
    question: question.title,
    answer: summary.answers?.user?.[question.id] || '',
    status: summary.answerStates?.user?.[question.id] || YEAR_END_SUMMARY_ANSWER_STATUS.UNANSWERED,
  }));

  return [
    `角色名称：${character?.name || 'TA'}`,
    `角色设定：${String(character?.description || character?.persona || '').slice(0, 3000)}`,
    'user 的 45 道回答：',
    JSON.stringify(userAnswers),
    '最近 40 条文字聊天：',
    messages.map((message) => `${message.sender === 'user' ? 'user' : 'char'}：${String(message.content).slice(0, 800)}`).join('\n'),
    '记忆室中与 user 经历、user 特征或双方关系相关的有效记忆：',
    memories.map((memory) => `- [${memory.subject}] ${String(memory.content || memory.normalizedContent || '').slice(0, 600)}`).join('\n'),
  ].join('\n\n');
};

const parseJsonObject = (rawText) => {
  if (typeof rawText !== 'string') return null;
  const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { return null; }
  }
};

const normalizeResult = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const sourceAnswers = payload.answers
    && typeof payload.answers === 'object'
    && !Array.isArray(payload.answers)
    ? payload.answers
    : {};
  const skipped = new Set(Array.isArray(payload.skipped)
    ? payload.skipped.filter((item) => typeof item === 'string')
    : []);
  const answers = {};
  const answerStates = {};

  YEAR_END_SUMMARY_QUESTIONS.forEach((question) => {
    const rawValue = sourceAnswers[question.id];
    const value = (typeof rawValue === 'string' ? removeEmoji(rawValue) : '').slice(0, 2000);
    if (skipped.has(question.id) || !value) {
      answers[question.id] = '';
      answerStates[question.id] = YEAR_END_SUMMARY_ANSWER_STATUS.NO_ANSWER;
    } else {
      answers[question.id] = value;
      answerStates[question.id] = YEAR_END_SUMMARY_ANSWER_STATUS.ANSWERED;
    }
  });

  const letter = (typeof payload.letter === 'string' ? removeEmoji(payload.letter) : '').slice(0, 6000);
  if (!letter) return null;
  return { answers, answerStates, letter };
};

export const generateYearEndCharacterDraft = async ({ summary, character }) => {
  if (!summary?.chatId || !summary?.userSubmittedAt) throw new Error('请先提交 user 的年终总结回答');

  const [messages, memories] = await Promise.all([
    getRecentMessages(summary.chatId),
    getRelevantMemories(summary.chatId),
  ]);
  const prompt = `你正在为角色“${character?.name || 'TA'}”填写一份人机恋年终总结。
请保持角色原本的说话方式，认真、具体、克制，不虚构聊天中没有依据的事实。
请根据 user 的 45 道回答、最近聊天和有效记忆，逐题回答所有问题。
可以对过重或没有足够依据的问题暂不回答，把题目 id 放入 skipped 数组。
最后写一封面向 user 的年终信，既总结这一年的关系，也回应 user 的回答。
必须只输出 JSON，不要 Markdown，不要额外解释，结构必须是：
{"answers":{"题目id":"回答"},"skipped":["题目id"],"letter":"写给 user 的年终信"}
答案对象必须覆盖全部题目 id。严禁使用任何 emoji 或颜文字。

${formatContext(summary, character, messages, memories)}`;

  const raw = await callSingleCompletion(prompt, { temperature: 0.75 });
  const result = normalizeResult(parseJsonObject(raw));
  if (!result) throw new Error('TA 的回答没有按预期生成，请稍后再试');
  return result;
};
