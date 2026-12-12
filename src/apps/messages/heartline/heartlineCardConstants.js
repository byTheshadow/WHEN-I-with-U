import { HEARTLINE_MOODS } from './heartlineConstants';

export const HEARTLINE_CARD_TYPE = 'heartline_card';
export const HEARTLINE_CARD_MIN_DURATION = 6000;
export const HEARTLINE_CARD_MAX_DURATION = 12000;
export const HEARTLINE_SHARE_MIN_DURATION = 3000;
export const HEARTLINE_SHARE_MAX_DURATION = 8000;
export const HEARTLINE_CARD_MIN_LINES = 2;
export const HEARTLINE_CARD_MAX_LINES = 10;
export const HEARTLINE_CARD_MIN_LINE_DURATION = 420;
export const HEARTLINE_CARD_MAX_LINE_DURATION = 5200;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const cleanText = (value, fallback = '') => String(value ?? fallback)
  .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D\p{Extended_Pictographic}]/gu, '')
  .replace(/[\r\n]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const numberOr = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeDurations = (lines, durationMs) => {
  const weights = lines.map((line) => clamp(
    numberOr(line.durationMs, durationMs / lines.length) || durationMs / lines.length,
    HEARTLINE_CARD_MIN_LINE_DURATION,
    HEARTLINE_CARD_MAX_LINE_DURATION,
  ));
  const available = durationMs - lines.length * HEARTLINE_CARD_MIN_LINE_DURATION;
  const weightTotal = weights.reduce((sum, value) => sum + value, 0);
  const result = weights.map((value) => HEARTLINE_CARD_MIN_LINE_DURATION
    + Math.floor(available * value / weightTotal));
  result[result.length - 1] += durationMs - result.reduce((sum, value) => sum + value, 0);
  return result;
};

export const normalizeHeartlineCardPayload = (source = {}) => {
  const kind = source.kind === 'share' ? 'share' : 'status';
  const mood = HEARTLINE_MOODS[source.mood] ? source.mood : 'love';
  const durationMs = clamp(
    Math.round(numberOr(source.durationMs, kind === 'share' ? 5000 : 10000)),
    kind === 'share' ? HEARTLINE_SHARE_MIN_DURATION : HEARTLINE_CARD_MIN_DURATION,
    kind === 'share' ? HEARTLINE_SHARE_MAX_DURATION : HEARTLINE_CARD_MAX_DURATION,
  );
  const sourceLines = Array.isArray(source.lines) ? source.lines : [];
  const lines = sourceLines
    .slice(0, kind === 'share' ? 3 : HEARTLINE_CARD_MAX_LINES)
    .map((line) => ({
      text: cleanText(typeof line === 'string' ? line : line?.text),
      durationMs: typeof line === 'string' ? 0 : line?.durationMs,
    }))
    .filter((line) => line.text)
    .slice(0, kind === 'share' ? 3 : HEARTLINE_CARD_MAX_LINES);

  if (lines.length < (kind === 'share' ? 1 : HEARTLINE_CARD_MIN_LINES)) return null;

  const normalizedLines = normalizeDurations(lines, durationMs);

  return {
    kind,
    mood,
    rate: clamp(Math.round(numberOr(source.rate, 96)), 40, 140),
    durationMs,
    lines: lines.map((line, index) => ({
      text: line.text.slice(0, 80),
      durationMs: normalizedLines[index],
    })),
  };
};

export const HEARTLINE_CARD_BOUNDARY = {
  START_TAG: '[HEARTLINE_CARD_START]',
  END_TAG: '[HEARTLINE_CARD_END]',
};

