import { HEARTLINE_MOODS } from './heartlineConstants';
import { normalizeHeartlineState } from './heartlineEngine';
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

  const statePatch = statePayload && HEARTLINE_MOODS[statePayload.mood]
    ? normalizeHeartlineState({
      ...statePayload,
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

[HEARTLINE_START]
{"mood":"love","moodIntensity":0.8,"moodTag":"为你加速","moodLine":"一句简短的角色心绪"}
[HEARTLINE_END]

可用 mood：${Object.keys(HEARTLINE_MOODS).join('、')}。moodIntensity 必须是 0 到 1 之间的数字，moodTag 最多 32 字，moodLine 最多 120 字。严禁使用任何 emoji 或颜文字。
`.trim();

export const HEARTLINE_RESPONSE_BOUNDARY = { START_TAG, END_TAG };

