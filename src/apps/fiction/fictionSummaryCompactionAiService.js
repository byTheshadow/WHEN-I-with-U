// src/apps/fiction/fictionSummaryCompactionAiService.js
//
// 阶段总览的单次 AI 请求。只接收已经保存的 50 段总结，不读取原始剧情，
// 也不改变普通总结的生成流程。

import { callFictionApi } from './fictionAiService';

const SUMMARY_COMPACTION_MAX_TOKENS = 900;

const removeEmoji = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

export const generateSummaryCompactionDraft = async (candidate, { signal } = {}) => {
  if (!candidate?.batches?.length) throw new Error('没有可压缩的 50 段总结。');

  const source = candidate.batches
    .map((batch) => `【第 ${batch.from}-${batch.to} 段总结】\n${batch.text}`)
    .join('\n\n');
  const systemPrompt = [
    '你是一名互动小说的阶段总览编辑。',
    '请把下面三份前情总结压缩成一份更短的阶段总览，供之后继续写故事时参考。',
    '保留关键事件、人物关系变化、重要情绪转折、未解决的伏笔和当前阶段目标。',
    '不要逐段复述，不要添加原文没有的事实，不要使用分点标题，控制在 250-400 字。',
    '严禁使用任何 emoji 或颜文字。',
    `## 覆盖范围：第 ${candidate.from}-${candidate.to} 段`,
    source,
  ].join('\n\n');

  const result = await callFictionApi({
    systemPrompt,
    userMessage: '请输出这三份总结合并后的阶段总览。',
    maxTokens: SUMMARY_COMPACTION_MAX_TOKENS,
    signal,
  });
  const text = removeEmoji(result.content);

  if (!text) throw new Error('AI 没有返回可用的阶段总览。');

  return text;
};

