// src/apps/fiction/fictionSummaryCompactionService.js
//
// 互动文游阶段总览的数据层：只管理独立的压缩总结记录，不覆盖节点上的
// 50 段普通总结。每条记录同时保存覆盖范围、完整路径节点序列和来源总结文本，
// 只有当前分支仍然完全匹配时才允许使用。

import db from '../../db';
import { getPathToNode, getSave } from './fictionService';
import { collectSummaryBatches } from './fictionPromptAssembler';

export const SUMMARY_COMPACTION_BATCH_COUNT = 3;

const clean = (value) => String(value || '').trim();

const sameArray = (left, right) => (
  Array.isArray(left)
  && Array.isArray(right)
  && left.length === right.length
  && left.every((value, index) => String(value) === String(right[index]))
);

const pathIds = (pathNodes) => (
  Array.isArray(pathNodes) ? pathNodes.map((node) => node.id) : []
);

const candidateKey = (candidate) => (
  `${candidate.from}-${candidate.to}-${candidate.pathNodeIds.join(',')}`
);

const isCompactionCurrent = (compaction, pathNodes, batches) => {
  const sourcePath = Array.isArray(compaction?.pathNodeIds) ? compaction.pathNodeIds : [];
  const currentPath = pathNodes.slice((Number(compaction.from) || 1) - 1, Number(compaction.to) || 0);
  const sourceBatchIds = Array.isArray(compaction?.sourceBatchNodeIds)
    ? compaction.sourceBatchNodeIds
    : [];
  const sourceBatchTexts = Array.isArray(compaction?.sourceBatchTexts)
    ? compaction.sourceBatchTexts
    : [];
  const sourceBatches = sourceBatchIds.map((id) => batches.find((batch) => String(batch.nodeId) === String(id)));

  return Boolean(compaction?.text)
    && Number(compaction.level) === 1
    && sourceBatchIds.length === SUMMARY_COMPACTION_BATCH_COUNT
    && sourceBatchTexts.length === SUMMARY_COMPACTION_BATCH_COUNT
    && sameArray(sourcePath, pathIds(currentPath))
    && sourceBatches.length === sourceBatchIds.length
    && sourceBatches.every((batch, index) => (
      batch && clean(batch.text) === clean(sourceBatchTexts[index])
    ));
};

const findCandidates = (batches, activeCompactions, pathNodes) => {
  const coveredBatchIds = new Set(
    activeCompactions
      .flatMap((item) => item.sourceBatchNodeIds || [])
      .map((id) => String(id)),
  );
  const available = batches.filter((batch) => !coveredBatchIds.has(String(batch.nodeId)));
  const candidates = [];

  for (let index = 0; index <= available.length - SUMMARY_COMPACTION_BATCH_COUNT; index += 1) {
    const group = available.slice(index, index + SUMMARY_COMPACTION_BATCH_COUNT);
    const contiguous = group.every((batch, groupIndex) => (
      groupIndex === 0 || batch.from === group[groupIndex - 1].to + 1
    ));

    if (!contiguous) continue;

    const from = group[0].from;
    const to = group[group.length - 1].to;
    const pathSlice = pathNodes.slice(from - 1, to);

    if (pathSlice.length !== to - from + 1) continue;

    const candidate = {
      key: candidateKey({ from, to, pathNodeIds: pathIds(pathSlice) }),
      from,
      to,
      batches: group,
      sourceBatchNodeIds: group.map((batch) => batch.nodeId),
      sourceBatchTexts: group.map((batch) => batch.text),
      pathNodeIds: pathIds(pathSlice),
    };

    candidates.push(candidate);
    index += SUMMARY_COMPACTION_BATCH_COUNT - 1;
  }

  return candidates;
};

export const listSummaryCompactions = (saveId) => (
  db.fictionSummaryCompactions.where('saveId').equals(saveId).toArray()
);

export const listActiveSummaryCompactions = async (saveId, pathNodes) => {
  if (!saveId || !Array.isArray(pathNodes) || pathNodes.length === 0) return [];

  const batches = collectSummaryBatches(pathNodes);
  const rows = await listSummaryCompactions(saveId);

  return rows
    .filter((row) => isCompactionCurrent(row, pathNodes, batches))
    .sort((a, b) => (a.from - b.from) || (a.to - b.to));
};

export const getSummaryCompactionStatus = async (saveId) => {
  const save = await getSave(saveId);

  if (!save?.currentNodeId) {
    return { pathNodes: [], batches: [], compactions: [], candidates: [] };
  }

  const pathNodes = await getPathToNode(save.currentNodeId);
  const batches = collectSummaryBatches(pathNodes);
  const rows = await listSummaryCompactions(saveId);
  const compactions = rows
    .filter((row) => isCompactionCurrent(row, pathNodes, batches))
    .sort((a, b) => (a.from - b.from) || (a.to - b.to));

  return {
    pathNodes,
    batches,
    compactions,
    candidates: findCandidates(batches, compactions, pathNodes),
  };
};

const validateCandidate = (candidate, pathNodes, batches) => {
  if (!candidate?.pathNodeIds?.length) throw new Error('阶段总览范围已经失效，请重新打开总结页。');

  const currentPath = pathNodes.slice(candidate.from - 1, candidate.to);

  if (!sameArray(candidate.pathNodeIds, pathIds(currentPath))) {
    throw new Error('剧情分支已经变化，请重新生成阶段总览。');
  }

  const currentBatches = candidate.sourceBatchNodeIds
    .map((id) => batches.find((batch) => String(batch.nodeId) === String(id)));

  if (currentBatches.some((batch, index) => (
    !batch || clean(batch.text) !== clean(candidate.sourceBatchTexts[index])
  ))) {
    throw new Error('原始总结已经变化，请重新生成阶段总览。');
  }
};

export const saveSummaryCompaction = async (saveId, candidate, text) => {
  const cleanText = clean(text);

  if (!cleanText) throw new Error('阶段总览不能为空。');

  const save = await getSave(saveId);
  if (!save?.currentNodeId || save.isDraft) throw new Error('这份存档现在不能保存阶段总览。');

  const pathNodes = await getPathToNode(save.currentNodeId);
  const batches = collectSummaryBatches(pathNodes);
  validateCandidate(candidate, pathNodes, batches);

  const existing = await db.fictionSummaryCompactions
    .where('saveId')
    .equals(saveId)
    .filter((row) => (
      row.from === candidate.from
      && row.to === candidate.to
      && sameArray(row.pathNodeIds, candidate.pathNodeIds)
    ))
    .first();
  const timestamp = Date.now();
  const record = {
    saveId,
    level: 1,
    from: candidate.from,
    to: candidate.to,
    pathNodeIds: [...candidate.pathNodeIds],
    sourceBatchNodeIds: [...candidate.sourceBatchNodeIds],
    sourceBatchTexts: [...candidate.sourceBatchTexts],
    text: cleanText,
    updatedAt: timestamp,
  };

  if (existing) {
    await db.fictionSummaryCompactions.update(existing.id, record);
    return { ...existing, ...record };
  }

  const id = await db.fictionSummaryCompactions.add({ ...record, createdAt: timestamp });
  return { id, ...record, createdAt: timestamp };
};

