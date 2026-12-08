// src/apps/fiction/fictionStateMemorySelector.js
//
// 状态记只在生成前按需取片段。这里的结果是一次性的提示词投影，
// 不会写回 fictionStateSnapshots，也不能替代完整状态资料库。

import { normalizeStateMemory } from './fictionStateMemoryService';
import { describeActionForHistory, getContextStoryText } from './fictionPromptAssembler';

export const STATE_MEMORY_SELECTION_LIMITS = Object.freeze({
  maxEntries: 10,
  maxChars: 2200,
  perCategory: 3,
  recentNodeCount: 8,
  pathEntityNodeCount: 24,
});

const OPEN_STATUS_PATTERN = /未完成|未解决|未回收|进行中|持续|待处理|未知|未确认|悬而未决|保留|持有/;
const CLOSED_STATUS_PATTERN = /已完成|已解决|已回收|已失效|失效|结束|丢失/;
const STATE_BLOCK_OVERHEAD_CHARS = 180;

const asText = (value) => String(value ?? '').trim();

const entryText = (entry) => [
  entry?.title,
  entry?.text,
  entry?.details,
  entry?.status,
  entry?.change,
  entry?.reason,
  entry?.item,
  entry?.location,
  entry?.relation,
  entry?.emotion,
  Array.isArray(entry?.characterIds) ? entry.characterIds.join(' ') : entry?.characterIds,
  entry?.characterId,
].map(asText).filter(Boolean).join(' ');

const tokenize = (text) => {
  const matches = asText(text).match(/[\u4e00-\u9fff]{2,}|[A-Za-z0-9_-]{2,}/g) || [];
  return [...new Set(matches.map((token) => token.toLowerCase()))];
};

const buildNodeContextText = (nodes) => nodes.map((node) => [
  describeActionForHistory(node?.userAction),
  getContextStoryText(node),
].filter(Boolean).join('\n')).join('\n');

const buildContext = ({ action, pathNodes, config }) => {
  const nodes = Array.isArray(pathNodes) ? pathNodes : [];
  const recentNodes = nodes.slice(-STATE_MEMORY_SELECTION_LIMITS.recentNodeCount);
  const pathEntityNodes = nodes.slice(-config.pathEntityNodeCount);
  const currentAction = describeActionForHistory(action) || action?.text || '';
  const recentPlot = buildNodeContextText(recentNodes);
  const currentPathEntities = buildNodeContextText(pathEntityNodes);

  return {
    actionTokens: tokenize(currentAction),
    recentTokens: tokenize(recentPlot),
    pathTokens: tokenize(currentPathEntities),
    currentSegment: nodes.length,
  };
};

const countHits = (tokens, text) => tokens.filter((token) => text.includes(token)).length;

const scoreEntry = ({ category, entry, context, currentSegment }) => {
  const text = entryText(entry).toLowerCase();
  const actionHits = countHits(context.actionTokens, text);
  const recentHits = countHits(context.recentTokens, text);
  const pathHits = countHits(context.pathTokens, text);
  const hits = [...new Set([
    ...context.actionTokens.filter((token) => text.includes(token)),
    ...context.recentTokens.filter((token) => text.includes(token)),
    ...context.pathTokens.filter((token) => text.includes(token)),
  ])];
  let score = actionHits * 30 + recentHits * 12 + pathHits * 3;

  if (OPEN_STATUS_PATTERN.test(text)) score += 7;
  if (category === 'relationships' || category === 'items') score += 2;
  if (category === 'questions' || category === 'foreshadowing' || category === 'agreements') score += 4;
  if (CLOSED_STATUS_PATTERN.test(text)) score -= 3;

  const segment = Number(entry?.segment || entry?.endSegment || entry?.startSegment);
  if (Number.isFinite(segment) && segment > 0 && currentSegment > 0) {
    score += Math.max(0, 5 - Math.floor(Math.abs(currentSegment - segment) / 5));
  }

  return { score, hits, isOpen: OPEN_STATUS_PATTERN.test(text) };
};

const renderEntry = (category, entry) => {
  const label = entry.title || entry.item || entry.location || entry.relation || category;
  const body = entry.text || entry.details || entry.change || entry.reason || '';
  const fields = [
    entry.status ? `状态：${entry.status}` : '',
    entry.segment ? `段落：${entry.segment}` : '',
    Array.isArray(entry.characterIds) && entry.characterIds.length
      ? `人物：${entry.characterIds.join('、')}`
      : '',
  ].filter(Boolean).join('；');

  return `- [${category}] ${label}${body ? `：${body}` : ''}${fields ? `（${fields}）` : ''}`;
};

export const selectRelevantStateMemory = ({
  state,
  action,
  pathNodes = [],
  limits = {},
} = {}) => {
  const config = { ...STATE_MEMORY_SELECTION_LIMITS, ...limits };
  const normalized = normalizeStateMemory(state);
  const context = buildContext({ action, pathNodes, config });
  const candidates = [];

  Object.entries(normalized).forEach(([category, entries]) => {
    entries.forEach((entry, index) => {
      const ranked = scoreEntry({
        category,
        entry,
        context,
        currentSegment: context.currentSegment,
      });
      candidates.push({ category, entry, index, ...ranked });
    });
  });

  candidates.sort((left, right) => (
    right.score - left.score
    || Number(Boolean(OPEN_STATUS_PATTERN.test(entryText(right.entry)))) - Number(Boolean(OPEN_STATUS_PATTERN.test(entryText(left.entry))))
    || right.index - left.index
  ));

  const categoryCounts = {};
  const selected = [];
  let chars = 0;
  const contentBudget = Math.max(0, config.maxChars - STATE_BLOCK_OVERHEAD_CHARS);

  const trySelect = (candidate) => {
    if (selected.length >= config.maxEntries) return;
    if ((categoryCounts[candidate.category] || 0) >= config.perCategory) return;
    if (selected.some((item) => item.category === candidate.category && String(item.entry.id) === String(candidate.entry.id))) return;

    const line = renderEntry(candidate.category, candidate.entry);
    const nextChars = chars + line.length + 1;
    if (nextChars > contentBudget) return;

    selected.push({ ...candidate, line });
    chars = nextChars;
    categoryCounts[candidate.category] = (categoryCounts[candidate.category] || 0) + 1;
  };

  // 未完成、未解决和未回收的状态先占用名额，避免仅靠加分时被大量
  // 临时命中条目挤掉；剩余名额再按综合相关性补齐。
  candidates.filter((candidate) => candidate.isOpen).forEach(trySelect);
  candidates.filter((candidate) => !candidate.isOpen).forEach(trySelect);

  return {
    state: selected.reduce((result, item) => {
      result[item.category].push(item.entry);
      return result;
    }, Object.keys(normalized).reduce((result, category) => {
      result[category] = [];
      return result;
    }, {})),
    entries: selected,
    count: selected.length,
    chars: selected.length > 0 ? chars + STATE_BLOCK_OVERHEAD_CHARS : 0,
  };
};

export default {
  STATE_MEMORY_SELECTION_LIMITS,
  selectRelevantStateMemory,
};
