// src/apps/messages/abebe/abebeService.js
//
// 角色的玩偶阿贝贝 —— 数据库读写、聊天自然成长羁绊度计算、独处小票日志管理与 7 天过期清理。
// 遵循项目规范：纯数据与业务状态层，不引入 aiService.js，零 Emoji。

import Dexie from 'dexie';
import db from '../../../db';
import {
  BOND_LEVEL_THRESHOLDS,
  FABRICS,
  PHOTO_SET,
  buildFallbackAbebeProfile,
  formatBornDate,
  normalizeAbebeMode,
  removeEmoji,
  resolveWeatherIcon,
} from './abebeConstants';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_LOGS_PER_CHAT = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 读取指定聊天框的阿贝贝玩偶档案（不存在则返回 null）
 */
export const getAbebeDollByChat = async (chatId) => {
  if (!chatId) return null;
  return (await db.abebeDolls.where('chatId').equals(chatId).first()) || null;
};

/**
 * 基于当前聊天框的历史聊天消息数与相伴天数，计算自然成长的羁绊等级（Lv.1 ~ Lv.5）
 * 返回：
 *   - naturalLevel: 自然成长计算出的等级 (1~5)
 *   - effectiveLevel: 实际生效的等级（若开启了 debugLevel 调试覆写则优先用 debugLevel）
 *   - progressPercent: 当前等级通往下一级的百分比 (0~100)
 *   - messageCount: 聊天消息总数
 *   - companionDays: 相伴天数
 *   - nextHintText: 距离下一级还差多少句聊天的温和提示文案
 */
export const calculateAbebeBondStatus = async (chatId, doll = null) => {
  const safeDefault = {
    naturalLevel: 1,
    effectiveLevel: doll?.debugLevel || doll?.unlockedLevel || 1,
    progressPercent: 0,
    messageCount: 0,
    companionDays: 1,
    nextHintText: '日常多和 TA 聊聊，线轴会一圈一圈慢慢绕满',
  };

  if (!chatId) return safeDefault;

  try {
    const [messageCount, firstMessage] = await Promise.all([
      db.messages.where('chatId').equals(chatId).count(),
      db.messages
        .where('[chatId+timestamp]')
        .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
        .first(),
    ]);

    const earliestTimeCandidates = [];
    if (doll?.createdAt) {
      const t = new Date(doll.createdAt).getTime();
      if (Number.isFinite(t)) earliestTimeCandidates.push(t);
    }
    if (firstMessage?.timestamp) {
      const t = new Date(firstMessage.timestamp).getTime();
      if (Number.isFinite(t)) earliestTimeCandidates.push(t);
    }

    const earliestMs = earliestTimeCandidates.length > 0
      ? Math.min(...earliestTimeCandidates)
      : Date.now();
    const companionDays = Math.max(1, Math.floor((Date.now() - earliestMs) / DAY_MS) + 1);

    // 综合羁绊积分：每条消息 +1 分，每相伴一天 +12 分
    const score = messageCount + (companionDays - 1) * 12;

    let naturalLevel = 1;
    for (const item of BOND_LEVEL_THRESHOLDS) {
      if (score >= item.minScore) {
        naturalLevel = item.level;
      }
    }

    let progressPercent = 100;
    let remainingScore = 0;

    if (naturalLevel < 5) {
      const currentMin = BOND_LEVEL_THRESHOLDS.find((t) => t.level === naturalLevel)?.minScore || 0;
      const nextMin = BOND_LEVEL_THRESHOLDS.find((t) => t.level === naturalLevel + 1)?.minScore || 280;
      const span = Math.max(1, nextMin - currentMin);
      progressPercent = Math.min(99, Math.max(0, Math.round(((score - currentMin) / span) * 100)));
      remainingScore = Math.max(1, nextMin - score);
    }

    const debugLevel = Number(doll?.debugLevel);
    const hasDebugOverride = Number.isInteger(debugLevel) && debugLevel >= 1 && debugLevel <= 5;
    const effectiveLevel = hasDebugOverride ? debugLevel : naturalLevel;

    // 若自然成长等级超过了数据库里记录的 unlockedLevel，顺便持久化更新一下
    if (doll?.id && naturalLevel !== doll.unlockedLevel) {
      await db.abebeDolls.update(doll.id, { unlockedLevel: naturalLevel });
    }

    let nextHintText = '';
    if (hasDebugOverride) {
      nextHintText = `当前处于调试预览 Lv.${effectiveLevel}（自然羁绊为 Lv.${naturalLevel}，共聊了 ${messageCount} 句 · 相伴 ${companionDays} 天）`;
    } else if (naturalLevel >= 5) {
      nextHintText = `线轴已经绕满了（已相伴 ${companionDays} 天 · 共聊了 ${messageCount} 句）`;
    } else {
      nextHintText = `已相伴 ${companionDays} 天 · 聊过 ${messageCount} 句，再聊约 ${remainingScore} 句线轴就能再绕一圈`;
    }

    return {
      naturalLevel,
      effectiveLevel,
      progressPercent: effectiveLevel >= 5 && hasDebugOverride ? 100 : progressPercent,
      messageCount,
      companionDays,
      nextHintText,
    };
  } catch (error) {
    console.warn('[abebeService] 计算羁绊等级失败：', error);
    return safeDefault;
  }
};

/**
 * 创建或覆盖保存阿贝贝玩偶档案。
 * 注意：模式 mode 一旦首次诞生写入后，后续重 roll 文案时永久保持锁定不可修改（除非用户主动触发"重播诞生仪式"完全重置）。
 */
export const saveAbebeDollProfile = async ({
  chatId,
  characterId,
  characterName = 'TA',
  userName = '你',
  fabric = 'coral',
  generatedProfile = null,
  keepExistingMode = true,
}) => {
  if (!chatId) return null;

  const existing = await getAbebeDollByChat(chatId);
  const safeFabric = FABRICS[fabric] ? fabric : existing?.fabric || 'coral';
  const fallback = buildFallbackAbebeProfile({
    characterName,
    userName,
    fabric: safeFabric,
  });

  const source = generatedProfile || fallback;

  // 模式锁定原则：若已存在档案且 keepExistingMode 为 true，则强制沿用初次诞生锁定的 mode
  const lockedMode = existing?.mode && keepExistingMode
    ? normalizeAbebeMode(existing.mode)
    : normalizeAbebeMode(source.mode || fallback.mode);

  const nowIso = new Date().toISOString();
  const bornDate = existing?.bornDate || formatBornDate(new Date());

  const record = {
    chatId,
    characterId: characterId ?? existing?.characterId ?? null,
    mode: lockedMode,
    dollName: removeEmoji(source.dollName || fallback.dollName) || fallback.dollName,
    kind: source.kind === 'cat' ? 'cat' : 'hedgehog',
    fabric: safeFabric,
    size: removeEmoji(source.size || fallback.size) || '约 18cm',
    eyes: removeEmoji(source.eyes || fallback.eyes) || '黑纽扣 x2',
    tag: source.tag || fallback.tag,
    backNote: removeEmoji(source.backNote || fallback.backNote) || fallback.backNote,
    archive: source.archive || fallback.archive,
    // 兼容启动包定义的简明字段
    appearance: JSON.stringify((source.archive || fallback.archive).material || {}),
    personality: JSON.stringify((source.archive || fallback.archive).traits || {}),
    secretNotes: (source.archive || fallback.archive).secret?.text || '',
    photoUrl: existing?.photoUrl || '',
    photo: existing?.photo || { type: 'svg', ...PHOTO_SET[0] },
    photoIdx: existing?.photoIdx ?? 0,
    unlockedLevel: existing?.unlockedLevel || 1,
    debugLevel: existing?.debugLevel ?? null,
    isFallback: Boolean(source.isFallback),
    bornDate,
    lastLogGeneratedAt: existing?.lastLogGeneratedAt || null,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };

  if (existing?.id) {
    await db.abebeDolls.update(existing.id, record);
    return { ...existing, ...record, id: existing.id };
  }

  const id = await db.abebeDolls.add(record);
  return { ...record, id };
};

/**
 * 更新阿贝贝档案的局部字段（如切换手绘快照场景、上传本地照片、设置调试等级）
 */
export const updateAbebeDollFields = async (chatId, patchFields = {}) => {
  if (!chatId) return null;
  const existing = await getAbebeDollByChat(chatId);
  if (!existing) return null;

  // 严禁通过普通 patch 修改已锁定的 mode
  const { mode: _ignoredMode, ...safePatch } = patchFields;
  const next = {
    ...safePatch,
    updatedAt: new Date().toISOString(),
  };

  await db.abebeDolls.update(existing.id, next);
  return { ...existing, ...next };
};

/**
 * 重置/删除当前聊天框的阿贝贝档案与旧小票（用于用户主动点击"重播诞生仪式"完全重新开始）
 */
export const resetAbebeDollForRebirth = async (chatId) => {
  if (!chatId) return;
  const existing = await getAbebeDollByChat(chatId);
  if (existing?.id) {
    await db.abebeDolls.delete(existing.id);
  }
  await db.abebeLogs.where('chatId').equals(chatId).delete();
};

/**
 * 格式化小票上展示的友好时间文本
 */
export const formatAbebeLogTime = (isoOrMs) => {
  if (!isoOrMs) return '刚刚';
  const date = new Date(isoOrMs);
  if (Number.isNaN(date.getTime())) return String(isoOrMs);

  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const yesterday = new Date(now.getTime() - DAY_MS);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  const hm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (isToday) return `今天 ${hm}`;
  if (isYesterday) return `昨天 ${hm}`;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${hm}`;
};

/**
 * 自动清理超过 7 天的独处日志，且单角色（单 chatId）最多保留最新 50 条
 */
export const cleanupExpiredAbebeLogs = async (chatId) => {
  if (!chatId) return;

  try {
    const cutoffMs = Date.now() - SEVEN_DAYS_MS;

    const allLogs = await db.abebeLogs
      .where('[chatId+timestamp]')
      .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
      .reverse()
      .toArray();

    const idsToDelete = [];
    allLogs.forEach((log, index) => {
      const logTimeMs = log.timestamp ? new Date(log.timestamp).getTime() : NaN;
      const isTooOld = Number.isFinite(logTimeMs) && logTimeMs < cutoffMs;
      const isOverLimit = index >= MAX_LOGS_PER_CHAT;
      if (isTooOld || isOverLimit) {
        idsToDelete.push(log.id);
      }
    });

    if (idsToDelete.length > 0) {
      await db.abebeLogs.bulkDelete(idsToDelete);
    }
  } catch (error) {
    console.warn('[abebeService] 清理过期独处日志失败：', error);
  }
};

/**
 * 读取当前聊天框的全部独处日志（按时间倒序，最新一条在最前），读取前自动执行一次 7 天清理
 */
export const getAbebeLogsByChat = async (chatId, { limit = MAX_LOGS_PER_CHAT } = {}) => {
  if (!chatId) return [];

  await cleanupExpiredAbebeLogs(chatId);

  const rows = await db.abebeLogs
    .where('[chatId+timestamp]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .limit(limit)
    .toArray();

  return rows.map((row) => ({
    ...row,
    timeLabel: formatAbebeLogTime(row.timestamp),
    weather: row.weather || '晴',
    wIcon: row.wIcon || resolveWeatherIcon(row.weather || '晴'),
    action: row.action || '',
    dollStatus: row.dollStatus || row.doll || '',
    monologue: row.monologue || row.mono || '',
  }));
};

/**
 * 新增一条独处互动小票日志，并更新玩偶档案的 lastLogGeneratedAt 时间戳
 */
export const addAbebeLog = async ({
  chatId,
  characterId,
  weather = '晴',
  action = '',
  dollStatus = '',
  monologue = '',
  unread = true,
  fresh = true,
}) => {
  if (!chatId) return null;

  const cleanWeather = removeEmoji(weather) || '晴';
  const cleanAction = removeEmoji(action);
  const cleanDollStatus = removeEmoji(dollStatus);
  const cleanMonologue = removeEmoji(monologue);

  if (!cleanAction && !cleanMonologue) return null;

  const nowIso = new Date().toISOString();
  const record = {
    chatId,
    characterId: characterId ?? null,
    timestamp: nowIso,
    weather: cleanWeather,
    wIcon: resolveWeatherIcon(cleanWeather),
    action: cleanAction,
    dollStatus: cleanDollStatus,
    monologue: cleanMonologue,
    unread: Boolean(unread),
    fresh: Boolean(fresh),
  };

  const id = await db.abebeLogs.add(record);

  const existingDoll = await getAbebeDollByChat(chatId);
  if (existingDoll?.id) {
    await db.abebeDolls.update(existingDoll.id, {
      lastLogGeneratedAt: nowIso,
      updatedAt: nowIso,
    });
  }

  await cleanupExpiredAbebeLogs(chatId);

  return {
    ...record,
    id,
    timeLabel: formatAbebeLogTime(nowIso),
  };
};

/**
 * 将当前聊天框的所有独处小票标记为已读
 */
export const markAllAbebeLogsAsRead = async (chatId) => {
  if (!chatId) return;
  try {
    await db.abebeLogs
      .where('chatId')
      .equals(chatId)
      .filter((log) => log.unread === true || log.fresh === true)
      .modify({ unread: false, fresh: false });
  } catch (error) {
    console.warn('[abebeService] 标记独处日志已读失败：', error);
  }
};

/**
 * 手动撕掉（清空）当前聊天框的全部独处小票日志
 */
export const clearAllAbebeLogs = async (chatId) => {
  if (!chatId) return;
  await db.abebeLogs.where('chatId').equals(chatId).delete();
};
