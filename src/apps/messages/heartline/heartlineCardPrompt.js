import {
  HEARTLINE_CARD_BOUNDARY,
  HEARTLINE_CARD_MAX_LINES,
  HEARTLINE_CARD_MAX_DURATION,
  HEARTLINE_CARD_MIN_DURATION,
  HEARTLINE_SHARE_MIN_DURATION,
  HEARTLINE_SHARE_MAX_DURATION,
} from './heartlineCardConstants';

export const buildHeartlineCardInstruction = () => `
只有当你觉得这一次的情绪波动很明显，或用户明确想听听你的心跳时，才可以主动分享。你自己选择完整心动状态卡（kind 为 status）或一小段心跳（kind 为 share）。平时不要主动提起，也不要解释这段格式。

${HEARTLINE_CARD_BOUNDARY.START_TAG}
{"kind":"status","mood":"love","rate":108,"durationMs":10000,"lines":[{"text":"第一句很短的话","durationMs":900},{"text":"第二句可以更慢一点","durationMs":1700}]}
${HEARTLINE_CARD_BOUNDARY.END_TAG}

完整状态卡的 durationMs 为 ${HEARTLINE_CARD_MIN_DURATION} 到 ${HEARTLINE_CARD_MAX_DURATION}，lines 为 2 到 ${HEARTLINE_CARD_MAX_LINES} 句；短心跳分享的 durationMs 为 ${HEARTLINE_SHARE_MIN_DURATION} 到 ${HEARTLINE_SHARE_MAX_DURATION}，lines 为 1 到 3 句。每句可以有不同的 durationMs，总时长会自动校正。句子要像角色正在轻声说话，简短、自然，不要写旁白、技术说明、emoji 或颜文字。rate 只表示卡片里演出的心率，不是真实健康数据。
`.trim();

