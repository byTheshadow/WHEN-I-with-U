import {
  TRUE_WORDS_BOUNDARY,
  TRUE_WORDS_MAX_TEXT,
} from './trueWordsConstants';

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

export const parseTrueWordsResponse = (text = '') => {
  const raw = String(text);
  const start = raw.indexOf(TRUE_WORDS_BOUNDARY.START_TAG);
  if (start < 0) return { cleanText: raw, payload: null };

  const end = raw.indexOf(
    TRUE_WORDS_BOUNDARY.END_TAG,
    start + TRUE_WORDS_BOUNDARY.START_TAG.length,
  );
  if (end < 0) return { cleanText: raw, payload: null };

  const body = raw.slice(start + TRUE_WORDS_BOUNDARY.START_TAG.length, end);
  const parsed = parseJsonObject(body);
  const content = removeEmoji(parsed?.text || parsed?.content || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, TRUE_WORDS_MAX_TEXT);

  return {
    cleanText: `${raw.slice(0, start)}${raw.slice(end + TRUE_WORDS_BOUNDARY.END_TAG.length)}`.trim(),
    payload: content ? { text: content } : null,
  };
};
