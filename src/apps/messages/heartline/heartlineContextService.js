import Dexie from 'dexie';
import db from '../../../db';
import { HEARTLINE_UNSET_LABEL } from './heartlineConstants';
import { isHeartlineUnset } from './heartlineEngine';
import { getHeartlineState, listHeartlineHistory } from './heartlineService';
import { buildHeartlineCardInstruction } from './heartlineCardPrompt';

const HEARTLINE_CARD_REQUEST_PATTERN = /(心跳|心率|听听|听一下|按住|小卡片|心动状态卡|分享.*心跳)/i;

const getRecentCardSignals = async (chatId) => {
  if (chatId == null) return { userAsked: false, recentCardExists: false };
  const rows = await db.messages
    .where('[chatId+timestamp]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .limit(12)
    .toArray();
  const latestConversationMessage = rows.find((row) => row.sender === 'user' || row.sender === 'character');
  return {
    userAsked: latestConversationMessage?.sender === 'user'
      && typeof latestConversationMessage.content === 'string'
      && HEARTLINE_CARD_REQUEST_PATTERN.test(latestConversationMessage.content),
    recentCardExists: rows.some((row) => row.type === 'heartline_card'),
  };
};

const hasSignificantFluctuation = (state, history) => {
  const latest = history[0];
  const latestMatchesState = latest
    && latest.mood === state.mood
    && Number(latest.currentRate || 0) === Number(state.currentRate || 0);
  const previous = latestMatchesState ? history[1] : latest;

  return Boolean(previous && Date.now() - Number(state.updatedAt || 0) < 2 * 60 * 1000 && (
    previous.mood !== state.mood
    || Math.abs(Number(previous.currentRate || 0) - Number(state.currentRate || 0)) >= 12
  ));
};

export const buildHeartlineContextBlock = async (chatId, characterId, character) => {
  try {
    const state = await getHeartlineState(chatId, characterId, character);
    const [history, cardSignals] = await Promise.all([
      listHeartlineHistory(chatId, characterId),
      getRecentCardSignals(chatId),
    ]);
    const cardInstruction = cardSignals.userAsked
      || (!cardSignals.recentCardExists && hasSignificantFluctuation(state, history))
      ? `\n\n${buildHeartlineCardInstruction()}`
      : '';

    if (isHeartlineUnset(state)) {
      return [
        '当前角色还没有保存过 Heartline 心绪。',
        `页面应显示「${HEARTLINE_UNSET_LABEL}」，不要默认成心动。`,
        '只有你这次真的想更新心绪时，才返回 HEARTLINE 状态块。mood 要贴合当下，可用平静、紧张、心动等，不要一律写心动。',
        '不要把它当作真实健康数据，也不要主动向用户解释可修改格式。',
        cardInstruction,
      ].join('\n');
    }

    return [
      '当前角色的 Heartline 状态仅用于角色表达和氛围演出：',
      `情绪：${state.moodTag || HEARTLINE_UNSET_LABEL}`,
      `心绪短句：${state.moodLine || HEARTLINE_UNSET_LABEL}`,
      `当前显示频率：${state.currentRate}`,
      '不要把它当作真实健康数据，也不要主动向用户解释可修改格式。更新心绪时不要一律写成心动。',
      cardInstruction,
    ].join('\n');
  } catch {
    return '';
  }
};

