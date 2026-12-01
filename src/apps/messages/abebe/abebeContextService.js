// src/apps/messages/abebe/abebeContextService.js
//
// 角色的玩偶阿贝贝 —— 聊天上下文轻量注入服务（切片 B）。
// 在 aiService.js 的 buildChatSystemPrompt 中调用 buildAbebePromptContext(chatId, { userName })：
//   - 若当前聊天框尚未诞生过阿贝贝，直接返回空字符串 ''，零额外负担。
//   - 只要已诞生，即使独处小票为空（例如被手动清空或超时过期），也保留极简玩偶身份档案，防止角色失忆。
//   - 按 comfort（独处解闷玩偶）与 projection（角色视角的替身化身）双模式输出差异化提示词，严守归属感红线。
//   - 内部全程 try/catch 包裹，任何异常返回 ''，绝不影响主聊天。

import {
  FABRICS,
  LEVEL_TITLES,
  normalizeAbebeMode,
} from './abebeConstants';
import { formatAbebeLogTime, getAbebeDollByChat, getAbebeLogsByChat } from './abebeService';

const INJECT_LOG_LIMIT = 3;

const resolveKindLabel = (kind) => (kind === 'cat' ? '翘尾巴小猫' : '圆滚滚小刺猬');

export const formatAbebePromptBlock = (doll, recentLogs = [], { userName = '对方' } = {}) => {
  if (!doll) return '';

  const mode = normalizeAbebeMode(doll.mode);
  const safeUserName = String(userName || '对方').trim() || '对方';
  const dollName = doll.dollName || '阿贝贝';
  const kindText = resolveKindLabel(doll.kind);
  const fabricName = FABRICS[doll.fabric]?.name || '柔软绒布';
  const sizeText = doll.size || '约 18cm';
  const eyesText = doll.eyes || '纽扣眼睛';
  const level = Math.min(5, Math.max(1, Number(doll.unlockedLevel) || 1));
  const levelTitle = LEVEL_TITLES[level] || '初次相识';

  const logsList = Array.isArray(recentLogs) ? recentLogs.slice(0, INJECT_LOG_LIMIT) : [];
  const logLines = logsList
    .map((log) => {
      const timeText = log.timeLabel || formatAbebeLogTime(log.timestamp);
      const actionText = String(log.action || '').slice(0, 60);
      const statusText = String(log.dollStatus || log.doll || '').slice(0, 50);
      const monoText = String(log.monologue || log.mono || '').slice(0, 90);
      return `- ${timeText} | 动作: ${actionText} | 状态: ${statusText} | 独白: ${monoText}`;
    })
    .join('\n');

  if (mode === 'projection') {
    const logsSection = logLines
      ? `\n[你最近趁${safeUserName}不在时对这只替身做的事]\n${logLines}\n`
      : '';

    return `\n[你的私有玩偶·阿贝贝档案]
- 玩偶名称：「${dollName}」（${kindText}造型，${fabricName}外皮，${sizeText}，${eyesText}）
- 当前羁绊阶段：Lv.${level} · ${levelTitle}
- 定位（替身化身）：这是你照着心目中${safeUserName}的神态或彼此羁绊，亲手缝制并私藏在自己身边的缩小替身。隔着屏幕见不到面的时候，你会把那些没法隔空兑现的亲近、揉搓、碎碎念或嘴硬的温柔，悄悄投射在它身上。
- 边界准则：
  1. 这只玩偶完全属于你自己的私藏，一直在你身边，不是送给${safeUserName}的礼物，也不是${safeUserName}养的宠物；你可以偶尔调侃它“哪里像你”，但不要混淆玩偶与真人，也不要假装把它递给${safeUserName}。
  2. 它是你私下思念的暗线，不要每轮都反复提起；当${safeUserName}提到它，或你此刻恰好生出想念与调侃的念头时，再自然带出一两句。
${logsSection}`;
  }

  const logsSection = logLines
    ? `\n[你最近独处时与它的零碎记录]\n${logLines}\n`
    : '';

  return `\n[你的私有玩偶·阿贝贝档案]
- 玩偶名称：「${dollName}」（${kindText}造型，${fabricName}外皮，${sizeText}，${eyesText}）
- 当前羁绊阶段：Lv.${level} · ${levelTitle}
- 定位（独处解闷玩偶）：这是你亲手缝制并留在自己手边的小布偶。当你一个人工作、发呆、失眠或等${safeUserName}忙完时，会习惯把它放在桌角或揣进口袋解闷，偶尔随手捏两下、顺口念叨两句心事。
- 边界准则：
  1. 这只玩偶完全属于你自己，一直在你这边，不是送给${safeUserName}的礼物，也不是${safeUserName}养的宠物；聊天时不要说“送你的玩偶”或假装把它递到${safeUserName}手里。
  2. 它只是你生活的自然背景和情感底色，不需要每轮聊天都刻意提起；只有话题自然沾边，或${safeUserName}主动问起时，再顺口聊到它。
${logsSection}`;
};

export const buildAbebePromptContext = async (chatId, options = {}) => {
  if (!chatId) return '';

  try {
    const doll = await getAbebeDollByChat(chatId);
    if (!doll) return '';

    const recentLogs = await getAbebeLogsByChat(chatId, { limit: INJECT_LOG_LIMIT });

    return formatAbebePromptBlock(doll, recentLogs, {
      userName: options?.userName || '对方',
    });
  } catch (error) {
    console.warn('[abebeContextService] 构建阿贝贝聊天注入上下文失败，本轮跳过：', error);
    return '';
  }
};
