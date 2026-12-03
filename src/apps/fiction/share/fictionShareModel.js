// 互动文游分享范围与文本清洗。只处理数据，不依赖 React 或数据库。

export const FICTION_SHARE_SCOPE = Object.freeze({ ROUND: 'round', SESSION: 'session' });
export const SHARE_SUMMARY_MAX = 500;

export const removeEmoji = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

export const cleanShareSummary = (text) => removeEmoji(text).slice(0, SHARE_SUMMARY_MAX).trim();

export const selectShareNodes = ({ path, startPath, scope, roundNodeId }) => {
  const current = Array.isArray(path) ? path : [];
  if (scope === FICTION_SHARE_SCOPE.ROUND) {
    const tail = current.at(-1);
    return tail && tail.id === roundNodeId ? [tail] : [];
  }

  const start = Array.isArray(startPath) ? startPath : [];
  let common = 0;
  while (common < current.length && common < start.length && current[common].id === start[common].id) {
    common += 1;
  }
  return current.slice(common);
};

export const pathSignature = (nodes) => (nodes || []).map((node) => node.id).join(',');

// 相同节点范围即视为同一份分享，避免本轮和本次游玩只有一段时重复发卡。
export const buildShareKey = (_scope, nodes) => pathSignature(nodes);

export const buildChatContent = ({ title, from, to, summary }) => {
  const range = from === to ? `第 ${from} 段` : `第 ${from}-${to} 段`;
  return `我在互动文游中玩了虚构故事《${removeEmoji(title)}》，分享${range}的剧情：${cleanShareSummary(summary)}。这是故事里的内容，不是现实经历。`;
};
