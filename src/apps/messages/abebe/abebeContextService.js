// src/apps/messages/abebe/abebeContextService.js
//
// 角色的玩偶阿贝贝 —— 聊天上下文轻量注入服务（切片 B）。
// 在 aiService.js 的 buildChatSystemPrompt 中调用 buildAbebePromptContext(chatId)：
//   - 若当前聊天框尚未诞生过阿贝贝，或没有任何独处日志，直接返回空字符串 ''，零额外负担。
//   - 若已诞生，提取最近 2 至 3 条独处日志，格式化为指定注入块，让角色在真实聊天时能自然流露出对阿贝贝的提及或情感连贯性。
//   - 内部全程 try/catch 包裹，任何异常返回 ''，绝不影响主聊天。

import { ABEBE_MODES } from './abebeConstants';
import { formatAbebeLogTime, getAbebeDollByChat, getAbebeLogsByChat } from './abebeService';

const INJECT_LOG_LIMIT = 3;

export const formatAbebePromptBlock = (doll, recentLogs = []) => {
  if (!doll || !Array.isArray(recentLogs) || recentLogs.length === 0) return '';

  const modeInfo = ABEBE_MODES[doll.mode] || ABEBE_MODES.comfort;
  const lines = recentLogs
    .slice(0, INJECT_LOG_LIMIT)
    .map((log) => {
      const timeText = log.timeLabel || formatAbebeLogTime(log.timestamp);
      const actionText = String(log.action || '').slice(0, 60);
      const statusText = String(log.dollStatus || log.doll || '').slice(0, 50);
      const monoText = String(log.monologue || log.mono || '').slice(0, 90);
      return `- 时间: ${timeText} | 动作: ${actionText} | 玩偶状态: ${statusText} | 独白: ${monoText}`;
    })
    .join('\n');

  return `\n[角色与阿贝贝的独处近况]
这是你趁对方不在时，对属于你自己的玩偶「${doll.dollName || '阿贝贝'}」（${modeInfo.label}）做的动作与自言自语（仅作为你当前的情感底色与潜意识，无需刻意每句都提，但可以自然流露出思念或提及玩偶的当前状态）：
${lines}\n`;
};

export const buildAbebePromptContext = async (chatId) => {
  if (!chatId) return '';

  try {
    const doll = await getAbebeDollByChat(chatId);
    if (!doll) return '';

    const recentLogs = await getAbebeLogsByChat(chatId, { limit: INJECT_LOG_LIMIT });
    if (!recentLogs || recentLogs.length === 0) return '';

    return formatAbebePromptBlock(doll, recentLogs);
  } catch (error) {
    console.warn('[abebeContextService] 构建阿贝贝聊天注入上下文失败，本轮跳过：', error);
    return '';
  }
};
