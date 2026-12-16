import { HEARTLINE_MOOD_PROMPT_HINT } from './heartlineConstants';
import { normalizeHeartlineState, resolveHeartlineMoodKey } from './heartlineEngine';
import {
  HEARTLINE_CARD_BOUNDARY,
  normalizeHeartlineCardPayload,
} from './heartlineCardConstants';

const START_TAG = '[HEARTLINE_START]';
const END_TAG = '[HEARTLINE_END]';

const removeEmoji = (text = '') => String(text)
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

const parseJsonObject = (text) => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;

  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
};

const extractBlock = (raw, startTag, endTag) => {
  const start = raw.indexOf(startTag);
  if (start < 0) return { text: raw, payload: null };

  const end = raw.indexOf(endTag, start + startTag.length);
  if (end < 0) return { text: raw, payload: null };

  return {
    text: `${raw.slice(0, start)}${raw.slice(end + endTag.length)}`,
    payload: parseJsonObject(raw.slice(start + startTag.length, end)),
  };
};

export const parseHeartlineResponse = (text = '', character) => {
  const raw = String(text);
  const stateBlock = extractBlock(raw, START_TAG, END_TAG);
  const cardBlock = extractBlock(
    stateBlock.text,
    HEARTLINE_CARD_BOUNDARY.START_TAG,
    HEARTLINE_CARD_BOUNDARY.END_TAG,
  );
  const cleanText = cardBlock.text.trim();
  const statePayload = stateBlock.payload;
  const card = normalizeHeartlineCardPayload(cardBlock.payload || {});
  const mood = resolveHeartlineMoodKey(statePayload?.mood);

  const statePatch = statePayload && mood
    ? normalizeHeartlineState({
      ...statePayload,
      mood,
      moodTag: removeEmoji(statePayload.moodTag),
      moodLine: removeEmoji(statePayload.moodLine),
      source: 'chat',
      updatedAt: Date.now(),
    }, character)
    : null;

  return {
    cleanText,
    statePatch,
    card,
  };
};

export const buildHeartlineModificationInstruction = () => `
只有当你主动想调整自己的心绪时，才使用下面的格式。平时不要提起这个格式，也不要提醒用户你可以修改心绪。
mood 必须从可用列表里选，优先用英文 key。也可以写中文名：平静、紧张、心动。不要因为没有合适的词就一律写成心动。

[HEARTLINE_START]
{"mood":"calm","moodIntensity":0.3,"moodTag":"很安静","moodLine":"现在很稳，没有特别想说的事。"}
[HEARTLINE_END]

另外两种示例：
{"mood":"nervous","moodIntensity":0.8,"moodTag":"有点乱","moodLine":"手心有点潮。"}
{"mood":"love","moodIntensity":0.8,"moodTag":"为你加速","moodLine":"靠近你的时候它会响一些。"}

可用 mood：${HEARTLINE_MOOD_PROMPT_HINT}。moodIntensity 必须是 0 到 1 之间的数字，moodTag 最多 32 字，moodLine 最多 120 字。严禁使用任何 emoji 或颜文字。
`.trim();

export const HEARTLINE_RESPONSE_BOUNDARY = { START_TAG, END_TAG };
