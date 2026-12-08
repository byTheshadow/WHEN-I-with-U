// src/apps/fiction/fictionStateMemoryAiService.js
//
// 状态记的结构化草稿生成。只读取当前路径的剧情窗口和当前路径最新快照，
// 不写数据库；保存和人工修改由后续状态记页面负责。

import { callFictionApi } from './fictionAiService';
import {
  describeActionForHistory,
  getContextStoryText,
} from './fictionPromptAssembler';
import {
  getLatestStateSnapshot,
  getStateSnapshotStatus,
  normalizeStateMemory,
} from './fictionStateMemoryService';
import { getPathToNode, getSave } from './fictionService';

const STATE_MEMORY_MAX_TOKENS = 1800;

const removeEmoji = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

const stripCodeFence = (text = '') => String(text || '')
  .replace(/^\x60\x60\x60(?:json)?\s*/i, '')
  .replace(/\s*\x60\x60\x60$/i, '')
  .trim();

const parseJsonObject = (content) => {
  const clean = stripCodeFence(removeEmoji(content));

  try {
    return JSON.parse(clean);
  } catch {
    const start = clean.indexOf('{');
    const end = clean.lastIndexOf('}');

    if (start < 0 || end <= start) {
      throw new Error('状态记 AI 返回的不是有效 JSON。');
    }

    try {
      return JSON.parse(clean.slice(start, end + 1));
    } catch {
      throw new Error('状态记 AI 返回的 JSON 无法解析。');
    }
  }
};

const buildWindowText = (nodes, from) => nodes
  .map((node, index) => {
    const segment = from + index;
    const action = describeActionForHistory(node.userAction);
    const story = removeEmoji(getContextStoryText(node));
    return [
      '【第 ' + segment + ' 段】',
      action ? '行动：' + removeEmoji(action) : '',
      story,
    ].filter(Boolean).join('\n');
  })
  .join('\n\n');

export const buildStateMemoryRequest = ({ nodes, from, to, existingState }) => {
  const categories = [
    'timeline',
    'relationships',
    'emotions',
    'items',
    'growth',
    'questions',
    'foreshadowing',
    'agreements',
  ];
  const schema = JSON.stringify(categories.reduce((result, category) => {
    result[category] = [];
    return result;
  }, {}));

  const systemPrompt = [
    '你是互动文游的结构化状态记录助手。',
    '请根据当前剧情窗口，更新已有的状态记。只记录原文明确出现或可以直接推断的事实，不要补写剧情，不要预测未来。',
    '必须保留已有状态中仍然有效的内容；只有在当前窗口明确改变、解决或否定时才更新对应记录。',
    '输出必须是一个 JSON 对象，不能有 Markdown、代码围栏、解释文字或额外字段。',
    'JSON 必须包含以下八个数组字段：timeline、relationships、emotions、items、growth、questions、foreshadowing、agreements。',
    '每个数组元素使用简短对象，优先包含 title/text/status/segment/characterId/characterIds/reason 等字段；没有内容时返回空数组。',
    '人物关系和情感变化必须写清具体人物；约定必须区分已完成、未完成和失效；伏笔必须区分已回收和未回收。',
    '不要删除已有状态，只因为本窗口没有再次提及；不要把思维链写入任何字段。',
    '严禁使用任何 emoji 或颜文字。',
    'JSON 结构示例：' + schema,
    '## 已有状态（必须保留仍有效的内容）\n' + JSON.stringify(normalizeStateMemory(existingState)),
    '## 本次剧情窗口：第 ' + from + '-' + to + ' 段\n' + buildWindowText(nodes, from),
  ].join('\n\n');

  return {
    systemPrompt,
    userMessage: '请只输出更新后的状态记 JSON 对象。',
  };
};

export const generateStateMemoryDraft = async (
  saveId,
  { from, to, signal } = {},
) => {
  const save = await getSave(saveId);

  if (!save) throw new Error('存档不存在。');
  if (!save.currentNodeId) throw new Error('这份存档还没有任何剧情。');

  const pathNodes = await getPathToNode(save.currentNodeId);
  const status = await getStateSnapshotStatus(saveId);
  const latest = await getLatestStateSnapshot(saveId);
  const defaultFrom = status.pending?.from
    || Math.max(1, pathNodes.length - status.interval + 1);
  const safeFrom = Math.max(1, Number(from) || defaultFrom);
  const safeTo = Math.min(pathNodes.length, Number(to) || pathNodes.length);
  const slice = pathNodes.slice(safeFrom - 1, safeTo);

  if (slice.length === 0 || safeFrom > safeTo) {
    throw new Error(
      '找不到第 ' + safeFrom + '-' + safeTo + ' 段，当前路径只有 ' + pathNodes.length + ' 段。',
    );
  }

  const request = buildStateMemoryRequest({
    nodes: slice,
    from: safeFrom,
    to: safeTo,
    existingState: latest?.state,
  });
  const result = await callFictionApi({
    ...request,
    maxTokens: STATE_MEMORY_MAX_TOKENS,
    signal,
  });
  const parsed = parseJsonObject(result.content);
  const existingState = normalizeStateMemory(latest?.state);
  const merged = { ...existingState };
  Object.keys(parsed || {}).forEach((category) => {
    if (Array.isArray(parsed[category])) merged[category] = parsed[category];
  });

  console.info('[Fiction]', '状态记草稿 第' + safeFrom + '-' + safeTo + '段', {
    systemChars: request.systemPrompt.length,
    finishReason: result.finishReason,
    usage: result.usage,
  });

  return normalizeStateMemory(merged);
};

export default {
  buildStateMemoryRequest,
  generateStateMemoryDraft,
};
