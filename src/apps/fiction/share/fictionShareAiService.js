// 分享摘要的单次 AI 请求。复用文游自己的请求封装，不依赖聊天 aiService。

import { callFictionApi } from '../fictionAiService';
import { describeActionForHistory } from '../fictionPromptAssembler';
import { cleanShareSummary, removeEmoji } from './fictionShareModel';

const INPUT_CHUNK_CHARS = 10000;
const NODE_TEXT_CHARS = 3600;

const clipNodeText = (text) => {
  const value = removeEmoji(text);
  if (value.length <= NODE_TEXT_CHARS) return value;
  return `${value.slice(0, 2100)}\n（中间内容略）\n${value.slice(-1500)}`;
};

const makeChunks = (nodes) => {
  const chunks = [];
  let current = '';
  for (const node of nodes) {
    const action = describeActionForHistory(node.userAction);
    const line = `第 ${node.position} 段${action ? `，${action}` : ''}\n${clipNodeText(node.text)}`;
    if (current && current.length + line.length > INPUT_CHUNK_CHARS) {
      chunks.push(current);
      current = '';
    }
    current += `${line}\n\n`;
  }
  if (current) chunks.push(current);
  return chunks;
};

export const generateFictionShareDraft = async (preview, { signal } = {}) => {
  if (!preview?.nodes?.length) throw new Error('没有可整理的剧情。');
  const chunks = makeChunks(preview.nodes.map((node, index) => ({ ...node, position: preview.from + index })));
  let recap = '';

  for (let index = 0; index < chunks.length; index += 1) {
    const systemPrompt = [
      '你是互动故事的记录编辑。请把用户在虚构故事中的游玩经过整理成一段给聊天角色看的摘要。',
      '只写确实出现在所给剧情和玩家行动里的事件、人物关系、选择与悬念。不要把故事事件说成用户现实中的经历，也不要假装收件角色参加了这场游玩。',
      '按事件顺序写成自然的一段，约 120-260 字。不要标题、Markdown、指令标签或对用户说教。',
      recap ? `此前内容的摘要：${recap}` : '',
      `故事名称：《${removeEmoji(preview.title)}》。本批剧情：\n${chunks[index]}`,
      '严禁使用任何 emoji 或颜文字。',
    ].filter(Boolean).join('\n\n');
    const result = await callFictionApi({
      systemPrompt,
      userMessage: '请整理本次游玩的故事摘要。严禁使用任何 emoji 或颜文字。',
      maxTokens: 900,
      signal,
    });
    recap = cleanShareSummary(result.content);
    if (!recap) throw new Error('AI 没有返回可用摘要，请手动填写。');
  }
  return recap;
};
