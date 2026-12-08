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

const hashText = (value) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
};

// v1 条目经常没有 id。这个兼容 id 只用于读取、筛选和后续更新定位，
// 不会回写旧快照，也不会因为缺少 id 而把旧条目当成新条目删除重建。
export const buildCompatibleStateEntryId = (category, entry = {}) => {
  const source = entry && typeof entry === 'object' ? entry : { text: entry };
  const identity = [
    category,
    source.title,
    source.text,
    source.details,
    source.characterId,
    Array.isArray(source.characterIds) ? source.characterIds.join(',') : source.characterIds,
    source.item,
    source.location,
    source.segment,
    source.startSegment,
    source.endSegment,
  ].map((part) => String(part ?? '').trim()).join('|');

  return `legacy-${category}-${hashText(identity)}`;
};

const normalizeEntry = (category, entry) => {
  if (typeof entry === 'string' || typeof entry === 'number') {
    return { id: buildCompatibleStateEntryId(category, { text: entry }), text: clampText(entry) };
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return { id: buildCompatibleStateEntryId(category), text: '' };

  const allowedKeys = [
    'id', 'title', 'text', 'details', 'status', 'segment', 'startSegment', 'endSegment',
    'characterId', 'characterIds', 'item', 'location', 'relation', 'emotion', 'change', 'reason',
  ];

  const normalized = allowedKeys.reduce((result, key) => {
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

  if (!normalized.id) normalized.id = buildCompatibleStateEntryId(category, normalized);
  return normalized;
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
      .map((entry) => normalizeEntry(category, entry))
      .filter((entry) => Object.values(entry).some((item) => String(item ?? '').trim()))
      .slice(0, MAX_ENTRIES_PER_CATEGORY);
    return result;
  }, buildEmptyStateMemory());
};

// 合并状态时只追加或按稳定 id 更新，绝不因为本轮 AI 漏返回某个分类
// 就把旧条目从新的完整快照里删掉。
export const mergeStateMemory = (baseState, incomingState) => {
  const base = normalizeStateMemory(baseState);
  const incoming = normalizeStateMemory(incomingState);

  return STATE_MEMORY_CATEGORIES.reduce((result, category) => {
    const entries = [...base[category]];
    const indexById = new Map(entries.map((entry, index) => [String(entry.id), index]));

    incoming[category].forEach((entry) => {
      const key = String(entry.id);
      const existingIndex = indexById.get(key);

      if (existingIndex == null) {
        indexById.set(key, entries.length);
        entries.push(entry);
      } else {
        entries[existingIndex] = entry;
      }
    });

    result[category] = entries;
    return result;
  }, buildEmptyStateMemory());
};

const RESOLVED_STATUS_BY_CATEGORY = Object.freeze({
  timeline: '已完成',
  relationships: '已结束',
  emotions: '已结束',
  items: '已失效',
  growth: '已完成',
  questions: '已解决',
  foreshadowing: '已回收',
  agreements: '已完成',
});

const findEntryLocation = (state, id) => {
  const key = String(id ?? '').trim();
  if (!key) return null;

  for (const category of STATE_MEMORY_CATEGORIES) {
    const index = state[category].findIndex((entry) => String(entry.id) === key);
    if (index >= 0) return { category, index };
  }

  return null;
};

// 第三阶段：把 AI 返回的增量变更应用到完整状态。旧版完整八类数组
// 仍可作为 incomingState 传入，继续走非破坏合并，方便旧调用和旧草稿兼容。
export const applyStateMemoryChanges = (baseState, changes = {}) => {
  const base = normalizeStateMemory(baseState);
  const legacyCategories = STATE_MEMORY_CATEGORIES.some((category) => Array.isArray(changes?.[category]));

  if (legacyCategories) return mergeStateMemory(base, changes);

  const result = normalizeStateMemory(base);
  const add = Array.isArray(changes?.add) ? changes.add : [];
  const update = Array.isArray(changes?.update) ? changes.update : [];
  const resolve = Array.isArray(changes?.resolve) ? changes.resolve : [];
  const appendTimeline = Array.isArray(changes?.appendTimeline) ? changes.appendTimeline : [];

  add.forEach((item) => {
    const category = STATE_MEMORY_CATEGORIES.includes(item?.category) ? item.category : '';
    if (!category) return;

    const { category: ignoredCategory, ...entry } = item;
    result[category] = mergeStateMemory(result, { [category]: [entry] })[category];
  });

  update.forEach((item) => {
    const location = findEntryLocation(result, item?.id);
    if (!location) return;

    const changesForEntry = item?.changes && typeof item.changes === 'object'
      ? item.changes
      : {};
    result[location.category][location.index] = {
      ...result[location.category][location.index],
      ...changesForEntry,
      id: result[location.category][location.index].id,
    };
  });

  resolve.forEach((item) => {
    const location = findEntryLocation(result, item?.id);
    if (!location) return;

    const changesForEntry = item?.changes && typeof item.changes === 'object'
      ? item.changes
      : {};
    result[location.category][location.index] = {
      ...result[location.category][location.index],
      ...changesForEntry,
      status: item?.status || changesForEntry.status || RESOLVED_STATUS_BY_CATEGORY[location.category],
      id: result[location.category][location.index].id,
    };
  });

  if (appendTimeline.length > 0) {
    result.timeline = mergeStateMemory(result, { timeline: appendTimeline }).timeline;
  }

  return normalizeStateMemory(result);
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

export const getCurrentPathStateSnapshots = async (saveId, { pathNodes: providedPathNodes } = {}) => {
  const pathNodes = Array.isArray(providedPathNodes)
    ? providedPathNodes
    : (await getCurrentPathContext(saveId)).pathNodes;
  const currentPathIds = pathNodes.map((node) => String(node.id));
  const snapshots = await listStateSnapshots(saveId);

  // 快照保存时记录的是“保存当时”的完整路径。剧情继续向后新增节点后，
  // 当前 pathKey 必然变长，因此要按路径前缀读取最近祖先快照；
  // 只有完整快照路径是当前路径前缀时才算同一分支，避免跨分支复用。
  return snapshots.filter((snapshot) => {
    const snapshotPathIds = Array.isArray(snapshot?.pathNodeIds)
      ? snapshot.pathNodeIds.map((id) => String(id))
      : String(snapshot?.pathKey || '').split('.').filter(Boolean);

    return snapshotPathIds.length > 0
      && snapshotPathIds.length <= currentPathIds.length
      && snapshotPathIds.every((id, index) => id === currentPathIds[index]);
  });
};

export const getLatestStateSnapshot = async (saveId, options = {}) => {
  const snapshots = await getCurrentPathStateSnapshots(saveId, options);
  return snapshots.length > 0 ? snapshots[snapshots.length - 1] : null;
};

export const getStateSnapshotStatus = async (saveId) => {
  const context = await getCurrentPathContext(saveId);
  const currentPathSnapshots = await getCurrentPathStateSnapshots(saveId, {
    pathNodes: context.pathNodes,
  });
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
  mergeStateMemory,
  applyStateMemoryChanges,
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
