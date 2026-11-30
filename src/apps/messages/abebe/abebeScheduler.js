// src/apps/messages/abebe/abebeScheduler.js
//
// 角色的玩偶阿贝贝 —— 后台独处小票自动调度器（切片 D）。
// 严格遵循启动包与项目防卡顿铁律：
//   1. 惰性检查：只处理已经点开并诞生过阿贝贝（db.abebeDolls 存在记录）的聊天框，未开通的零开销。
//   2. 独立冷却时间：每个已诞生阿贝贝的聊天框，距离上一次小票生成需满 4 至 8 小时随机冷却期。
//   3. 单轮预算上限：每轮扫描最多只为 1 个到期角色生成独处小票，串行执行，杜绝并发卡顿。
//   4. 后台静默调用时 allowFallbackOnFail: false —— 若接口没配或断网，本轮静默跳过，不往小票机里塞模板假数据。

import db from '../../../db';
import { generateAndSaveAbebeAwayLog } from './abebeAiService';
import { cleanupExpiredAbebeLogs } from './abebeService';

const TICK_INTERVAL_MS = 15 * 60 * 1000; // 每 15 分钟轻量看一眼
const INITIAL_DELAY_MS = 90 * 1000; // 启动后延迟 90 秒再首次检查，绝不拖慢 App 首屏启动
const MIN_COOLDOWN_MS = 4 * 60 * 60 * 1000; // 最短 4 小时冷却
const MAX_COOLDOWN_MS = 8 * 60 * 60 * 1000; // 最长 8 小时冷却
const MAX_GENERATIONS_PER_ROUND = 1; // 单轮最多 1 个角色生成

let schedulerTimer = null;
let initialDelayTimer = null;
let isChecking = false;

// 为每个 chatId 分配一个稳定的 4~8 小时随机冷却阈值
const cooldownMap = new Map();

const getCooldownMsForChat = (chatId) => {
  if (!cooldownMap.has(chatId)) {
    const randomMs =
      MIN_COOLDOWN_MS + Math.floor(Math.random() * (MAX_COOLDOWN_MS - MIN_COOLDOWN_MS));
    cooldownMap.set(chatId, randomMs);
  }
  return cooldownMap.get(chatId);
};

const refreshCooldownForChat = (chatId) => {
  const randomMs =
    MIN_COOLDOWN_MS + Math.floor(Math.random() * (MAX_COOLDOWN_MS - MIN_COOLDOWN_MS));
  cooldownMap.set(chatId, randomMs);
};

export const runAbebeScheduler = async () => {
  if (isChecking) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

  isChecking = true;

  try {
    const allDolls = await db.abebeDolls.toArray();
    if (!allDolls || allDolls.length === 0) return;

    const now = Date.now();
    let generatedCount = 0;

    for (const doll of allDolls) {
      if (!doll?.chatId) continue;

      // 顺手执行 7 天过期日志清理
      // eslint-disable-next-line no-await-in-loop
      await cleanupExpiredAbebeLogs(doll.chatId);

      if (generatedCount >= MAX_GENERATIONS_PER_ROUND) continue;

      const lastTimeMs = doll.lastLogGeneratedAt
        ? new Date(doll.lastLogGeneratedAt).getTime()
        : doll.createdAt
          ? new Date(doll.createdAt).getTime()
          : 0;

      const requiredCooldown = getCooldownMsForChat(doll.chatId);
      if (Number.isFinite(lastTimeMs) && now - lastTimeMs < requiredCooldown) {
        continue;
      }

      try {
        // eslint-disable-next-line no-await-in-loop
        const result = await generateAndSaveAbebeAwayLog({
          chatId: doll.chatId,
          allowFallbackOnFail: false,
        });

        refreshCooldownForChat(doll.chatId);

        if (result?.ok) {
          generatedCount += 1;
        }
      } catch (err) {
        console.warn(`[abebeScheduler] chatId=${doll.chatId} 自动打印小票跳过：`, err);
      }
    }
  } catch (error) {
    console.warn('[abebeScheduler] 后台调度检查失败：', error);
  } finally {
    isChecking = false;
  }
};

export const startAbebeScheduler = () => {
  if (schedulerTimer || initialDelayTimer) return;

  initialDelayTimer = window.setTimeout(() => {
    initialDelayTimer = null;
    void runAbebeScheduler();
  }, INITIAL_DELAY_MS);

  schedulerTimer = window.setInterval(() => {
    void runAbebeScheduler();
  }, TICK_INTERVAL_MS);
};

export const stopAbebeScheduler = () => {
  if (initialDelayTimer) {
    window.clearTimeout(initialDelayTimer);
    initialDelayTimer = null;
  }
  if (schedulerTimer) {
    window.clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
