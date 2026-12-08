// src/apps/fiction/fictionStateMemoryService.js
//
// 互动文游“状态记”数据层：负责结构、周期、路径绑定和 IndexedDB 读写。
// AI 请求和提示词由独立的 AiService 处理；每 50 段 summaryText 仍属于 fictionNodes。

import db from '../../db';
import { getPathToNode, getSave } from './fictionService';

export const STATE_SNAPSHOT_INTERVALS = Object.freeze([10, 20]);
export const DEFAULT_STATE_SNAPSHOT_INTERVAL = 20;
export const STATE_MEMORY_VERSION = 1;

export const STATE_MEMORY_CATEGORIES = Object.freeze([
  'timeline',
  'relationships',
  'emotions',
  'items',
  'growth',
  'questions',
  'foreshadowing',
  'agreements',
]);

const MAX_ENTRIES_PER_CATEGORY = 80;
const MAX_TEXT_LENGTH = 2000;
const now = () => Date.now();
const clampText = (value) => String(value ?? '').trim().slice(0, MAX_TEXT_LENGTH);

const normalizeEntry = (entry) => {
  if (typeof entry === 'string' || typeof entry === 'number') return { text: clampText(entry) };
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return { text: '' };

  const allowedKeys = [
    'id', 'title', 'text', 'details', 'status', 'segment', 'startSegment', 'endSegment',
    'characterId', 'characterIds', 'item', 'location', 'relation', 'emotion', 'change', 'reason',
  ];

  return allowedKeys.reduce((result, key) => {
    if (entry[key] == null) return result;
    if (Array.isArray(entry[key])) {
      result[key] = entry[key].map((value) => clampText(value)).slice(0, 12);
    } else if (typeof entry[key] === 'object') {
      result[key] = clampText(JSON.stringify(entry[key]));
    } else {
      result[key] = typeof entry[key] === 'string' ? clampText(entry[key]) : entry[key];
    }
    return result;
  }, {});
};

export const buildEmptyStateMemory = () => (
  STATE_MEMORY_CATEGORIES.reduce((result, category) => {
    result[category] = [];
    return result;
  }, {})
);

export const normalizeStateMemory = (value = {}) => {
  const source = value && typeof value === 'object' ? value : {};
  return STATE_MEMORY_CATEGORIES.reduce((result, category) => {
    const entries = Array.isArray(source[category]) ? source[category] : [];
    result[category] = entries
      .map(normalizeEntry)
      .filter((entry) => Object.values(entry).some((item) => String(item ?? '').trim()))
      .slice(0, MAX_ENTRIES_PER_CATEGORY);
    return result;
  }, buildEmptyStateMemory());
};

export const normalizeStateSnapshotInterval = (value) => {
  const numeric = Number(value);
  return STATE_SNAPSHOT_INTERVALS.includes(numeric)
    ? numeric
    : DEFAULT_STATE_SNAPSHOT_INTERVAL;
};

export const getStateSnapshotInterval = (save) => (
  normalizeStateSnapshotInterval(save?.stateSnapshotInterval)
);

// 节点 id 串就是当前分支指纹；路径有任何差异，就不会复用快照。
export const buildStatePathKey = (pathNodes = []) => (
  pathNodes.map((node) => node?.id).filter((id) => id != null).join('.')
);

const getCurrentPathContext = async (saveId) => {
  const save = await getSave(saveId);
  if (!save) throw new Error('存档不存在');

  const pathNodes = save.currentNodeId ? await getPathToNode(save.currentNodeId) : [];
  return {
    save,
    pathNodes,
    pathKey: buildStatePathKey(pathNodes),
    currentNodeId: save.currentNodeId || null,
    currentSegment: pathNodes.length,
    interval: getStateSnapshotInterval(save),
  };
};

export const listStateSnapshots = (saveId) => (
  db.fictionStateSnapshots.where('saveId').equals(saveId).sortBy('createdAt')
);

export const getCurrentPathStateSnapshots = async (saveId) => {
  const { pathKey } = await getCurrentPathContext(saveId);
  const snapshots = await listStateSnapshots(saveId);
  return snapshots.filter((snapshot) => snapshot.pathKey === pathKey);
};

export const getLatestStateSnapshot = async (saveId) => {
  const snapshots = await getCurrentPathStateSnapshots(saveId);
  return snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
};

export const getStateSnapshotStatus = async (saveId) => {
  const context = await getCurrentPathContext(saveId);
  const snapshots = await listStateSnapshots(saveId);
  const currentPathSnapshots = snapshots.filter((snapshot) => snapshot.pathKey === context.pathKey);
  const latest = currentPathSnapshots.length > 0
    ? currentPathSnapshots[currentPathSnapshots.length - 1]
    : null;
  const lastSnapshotSegment = latest?.toSegment || 0;
  const nextBoundary = lastSnapshotSegment + context.interval;

  return {
    saveId,
    currentNodeId: context.currentNodeId,
    pathKey: context.pathKey,
    currentSegment: context.currentSegment,
    interval: context.interval,
    lastSnapshotSegment,
    nextBoundary,
    isDue: context.currentSegment >= nextBoundary,
    pending: context.currentSegment >= nextBoundary
      ? { from: lastSnapshotSegment + 1, to: context.currentSegment }
      : null,
    latest,
    snapshots: currentPathSnapshots,
  };
};

export const saveStateSnapshot = async (
  saveId,
  state,
  { fromSegment, toSegment, interval } = {},
) => {
  const context = await getCurrentPathContext(saveId);

  if (!context.currentNodeId || context.pathNodes.length === 0) {
    throw new Error('当前路径没有可保存的剧情节点');
  }

  const currentPathSnapshots = await getCurrentPathStateSnapshots(saveId);
  const latest = currentPathSnapshots[currentPathSnapshots.length - 1] || null;
  const safeToSegment = Math.min(
    Math.max(1, Number(toSegment) || context.currentSegment),
    context.currentSegment,
  );
  const safeFromSegment = Math.min(
    Math.max(1, Number(fromSegment) || ((latest?.toSegment || 0) + 1)),
    safeToSegment,
  );
  const safeInterval = normalizeStateSnapshotInterval(interval ?? context.interval);
  const existingExact = currentPathSnapshots.find((snapshot) => (
    snapshot.fromSegment === safeFromSegment
    && snapshot.toSegment === safeToSegment
  ));
  if (existingExact) return existingExact;
  const sourceNodes = context.pathNodes.slice(safeFromSegment - 1, safeToSegment);

  const record = {
    saveId,
    currentNodeId: context.currentNodeId,
    pathKey: context.pathKey,
    pathNodeIds: context.pathNodes.map((node) => node.id),
    sourceNodeIds: sourceNodes.map((node) => node.id),
    fromSegment: safeFromSegment,
    toSegment: safeToSegment,
    interval: safeInterval,
    state: normalizeStateMemory(state),
    version: STATE_MEMORY_VERSION,
    createdAt: now(),
  };

  const id = await db.fictionStateSnapshots.add(record);
  return { ...record, id };
};

export const deleteStateSnapshot = (snapshotId) => (
  db.fictionStateSnapshots.delete(snapshotId)
);

export const deleteStateSnapshots = (saveId) => (
  db.fictionStateSnapshots.where('saveId').equals(saveId).delete()
);

// 后续提示词组装只应读取当前路径最新快照，其他分支不会进入上下文。
export const getCurrentStateMemory = async (saveId) => {
  const snapshot = await getLatestStateSnapshot(saveId);
  return {
    snapshot,
    state: snapshot?.state || buildEmptyStateMemory(),
  };
};

export default {
  STATE_SNAPSHOT_INTERVALS,
  DEFAULT_STATE_SNAPSHOT_INTERVAL,
  STATE_MEMORY_CATEGORIES,
  buildEmptyStateMemory,
  normalizeStateMemory,
  normalizeStateSnapshotInterval,
  getStateSnapshotInterval,
  buildStatePathKey,
  listStateSnapshots,
  getCurrentPathStateSnapshots,
  getLatestStateSnapshot,
  getStateSnapshotStatus,
  saveStateSnapshot,
  deleteStateSnapshot,
  deleteStateSnapshots,
  getCurrentStateMemory,
};
