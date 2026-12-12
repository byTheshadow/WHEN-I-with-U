import db from '../../../db';
import { callSingleCompletion, getRecentHistoryText } from '../../challenges/challengeService';
import { buildHeartlineModificationInstruction, parseHeartlineResponse } from './heartlineResponseParser';
import { appendHeartlineHistory, saveHeartlineState } from './heartlineService';

export const runHeartlineSession = async ({ chatId, character, triggerReply }) => {
  try {
    if (!chatId || !character) return { applied: false };

    const chat = await db.chats.get(chatId);
    if (!chat) return { applied: false };

    const historyText = await getRecentHistoryText(chatId, character);
    const prompt = `你正在扮演角色：${character.name || '角色'}。

角色设定：
${String(character.bio || '无').slice(0, 800)}

补充设定：
${String(character.extraNotes || '无').slice(0, 400)}

你刚才主动表示想调整自己的 Heartline 心绪。
刚才的回复：
${String(triggerReply || '').slice(0, 800)}

最近聊天：
${historyText || '（暂无）'}

${buildHeartlineModificationInstruction()}

只输出 Heartline 边界标签，不要输出解释。`;

    const rawText = await callSingleCompletion(prompt, { temperature: 0.88 });
    const { statePatch } = parseHeartlineResponse(rawText, character);
    if (!statePatch) return { applied: false };

    const state = await saveHeartlineState({
      chatId,
      characterId: character.id,
      state: statePatch,
      character,
    });
    await appendHeartlineHistory({
      chatId,
      characterId: character.id,
      state,
      reason: 'chat',
    });

    return { applied: true, state };
  } catch (error) {
    console.warn('[HeartlineSession] 角色主动调整心绪失败，已跳过：', error);
    return { applied: false };
  }
};

