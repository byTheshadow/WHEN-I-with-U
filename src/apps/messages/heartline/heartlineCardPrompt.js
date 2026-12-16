import {
  HEARTLINE_CARD_BOUNDARY,
  HEARTLINE_CARD_MAX_LINES,
  HEARTLINE_CARD_MAX_DURATION,
  HEARTLINE_CARD_MIN_DURATION,
  HEARTLINE_SHARE_MIN_DURATION,
  HEARTLINE_SHARE_MAX_DURATION,
} from './heartlineCardConstants';
import { HEARTLINE_MOOD_PROMPT_HINT } from './heartlineConstants';

export const buildHeartlineCardInstruction = () => `
只有当你觉得这一次的情绪波动很明显，或用户明确想听听你的心跳时，才可以主动分享。你自己选择完整心跳状态卡（kind 为 status）或一小段心跳（kind 为 share）。平时不要主动提起，也不要解释这段格式。mood 必须贴合当前心绪，不要一律写成 love / 心动。

${HEARTLINE_CARD_BOUNDARY.START_TAG}
{"kind":"status","mood":"calm","rate":68,"durationMs":8000,"lines":[{"text":"现在很稳。","durationMs":1400},{"text":"没有什么要藏的。","durationMs":1800}]}
${HEARTLINE_CARD_BOUNDARY.END_TAG}

另外两种示例：
{"kind":"share","mood":"nervous","rate":104,"durationMs":4500,"lines":[{"text":"别看太久。"}]}
{"kind":"status","mood":"love","rate":108,"durationMs":10000,"lines":[{"text":"靠近你的时候它会响一些。","durationMs":1600},{"text":"你听见了吗。","durationMs":1800}]}

完整状态卡的 durationMs 为 ${HEARTLINE_CARD_MIN_DURATION} 到 ${HEARTLINE_CARD_MAX_DURATION}，lines 为 2 到 ${HEARTLINE_CARD_MAX_LINES} 句；短心跳分享的 durationMs 为 ${HEARTLINE_SHARE_MIN_DURATION} 到 ${HEARTLINE_SHARE_MAX_DURATION}，lines 为 1 到 3 句。每句可以有不同的 durationMs，总时长会自动校正。句子要像角色正在轻声说话，简短、自然，不要写旁白、技术说明、emoji 或颜文字。rate 只表示卡片里演出的心率，不是真实健康数据。可用 mood：${HEARTLINE_MOOD_PROMPT_HINT}。
`.trim();
