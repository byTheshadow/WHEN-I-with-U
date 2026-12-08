// src/apps/fiction/fictionStateMemoryBackfillService.js
// 将当前存档、当前路径上尚未建立状态快照的剧情，按存档周期串行补齐。

import {
  getStateSnapshotStatus,
  saveStateSnapshot,
} from './fictionStateMemoryService';
import { generateStateMemoryDraft } from './fictionStateMemoryAiService';

const isAbortError = (error) => (
  error?.name === 'AbortError'
  || error?.code === 'ABORTED'
  || error?.message === 'The operation was aborted.'
);

export const buildStateBackfillPlan = (status) => {
  const interval = Math.max(1, Number(status?.interval) || 20);
  const currentSegment = Math.max(0, Number(status?.currentSegment) || 0);
  const lastSnapshotSegment = Math.max(0, Number(status?.lastSnapshotSegment) || 0);
  const firstSegment = lastSnapshotSegment + 1;
  const windows = [];

  for (let from = firstSegment; from <= currentSegment; from += interval) {
    windows.push({
      fromSegment: from,
      toSegment: Math.min(currentSegment, from + interval - 1),
    });
  }

  return {
    interval,
    currentSegment,
    lastSnapshotSegment,
    windows,
    total: windows.length,
  };
};

export const getStateBackfillStatus = async (saveId) => {
  const status = await getStateSnapshotStatus(saveId);
  return { ...status, plan: buildStateBackfillPlan(status) };
};

const reportProgress = (onProgress, progress) => {
  if (typeof onProgress === 'function') onProgress(progress);
};

/**
 * 串行补齐当前路径状态快照。
 * 每一批都遵循“生成 -> 立即保存 -> 汇报进度”；取消或失败不会回滚已保存批次。
 */
export const runStateBackfill = async (saveId, { signal, onProgress } = {}) => {
  const initialStatus = await getStateSnapshotStatus(saveId);
  const initialPlan = buildStateBackfillPlan(initialStatus);
  const initialPathKey = initialStatus.pathKey;
  let completed = 0;

  reportProgress(onProgress, {
    phase: 'ready',
    completed,
    total: initialPlan.total,
    current: null,
    status: initialStatus,
  });

  for (const window of initialPlan.windows) {
    if (signal?.aborted) {
      return { cancelled: true, completed, total: initialPlan.total };
    }

    // 每批重新读取当前路径断点，避免重复点击或页面重开时重复调用 AI。
    const beforeWindow = await getStateSnapshotStatus(saveId);
    if (beforeWindow.pathKey !== initialPathKey) {
      throw new Error('当前剧情分支已变化，已停止本轮旧剧情整理。');
    }
    const latestToSegment = Number(beforeWindow.lastSnapshotSegment) || 0;
    if (latestToSegment >= window.toSegment) {
      completed += 1;
      reportProgress(onProgress, {
        phase: 'skipped',
        completed,
        total: initialPlan.total,
        current: window,
        status: beforeWindow,
      });
      continue;
    }

    reportProgress(onProgress, {
      phase: 'generating',
      completed,
      total: initialPlan.total,
      current: window,
      status: beforeWindow,
    });

    try {
      const state = await generateStateMemoryDraft(saveId, {
        from: window.fromSegment,
        to: window.toSegment,
        signal,
      });

      if (signal?.aborted) {
        return { cancelled: true, completed, total: initialPlan.total };
      }

      const beforeSave = await getStateSnapshotStatus(saveId);
      if (beforeSave.pathKey !== initialPathKey) {
        throw new Error('当前剧情分支已变化，已停止本轮旧剧情整理。');
      }

      // saveStateSnapshot 只新增记录，不更新或删除既有记录。
      const snapshot = await saveStateSnapshot(saveId, state, {
        fromSegment: window.fromSegment,
        toSegment: window.toSegment,
        interval: initialPlan.interval,
      });
      completed += 1;
      const afterWindow = await getStateSnapshotStatus(saveId);
      reportProgress(onProgress, {
        phase: 'saved',
        completed,
        total: initialPlan.total,
        current: window,
        snapshot,
        status: afterWindow,
      });
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) {
        return { cancelled: true, completed, total: initialPlan.total };
      }
      error.backfill = {
        completed,
        total: initialPlan.total,
        current: window,
      };
      reportProgress(onProgress, {
        phase: 'error',
        completed,
        total: initialPlan.total,
        current: window,
        error,
      });
      throw error;
    }
  }

  const finalStatus = await getStateSnapshotStatus(saveId);
  reportProgress(onProgress, {
    phase: 'complete',
    completed: initialPlan.total,
    total: initialPlan.total,
    current: null,
    status: finalStatus,
  });
  return {
    cancelled: false,
    completed: initialPlan.total,
    total: initialPlan.total,
    status: finalStatus,
  };
};

export default {
  buildStateBackfillPlan,
  getStateBackfillStatus,
  runStateBackfill,
};
