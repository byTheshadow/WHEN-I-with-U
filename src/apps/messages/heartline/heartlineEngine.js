import {
  DEFAULT_HEARTLINE_STATE,
  HEARTLINE_DEFAULT_RATE,
  HEARTLINE_MOODS,
} from './heartlineConstants';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const numeric = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const getAgeBaseRate = (character) => {
  const customFactor = numeric(character?.heartlineAgeFactor, 0);
  return clamp(HEARTLINE_DEFAULT_RATE + customFactor, 48, 108);
};

export const getHeartlineMood = (mood) => HEARTLINE_MOODS[mood] || HEARTLINE_MOODS.love;

export const normalizeHeartlineState = (source = {}, character) => {
  const mood = HEARTLINE_MOODS[source.mood] ? source.mood : DEFAULT_HEARTLINE_STATE.mood;
  const moodConfig = getHeartlineMood(mood);
  const moodIntensity = clamp(numeric(source.moodIntensity, 0.7), 0, 1);
  const baseRate = clamp(numeric(source.baseRate, getAgeBaseRate(character)), 48, 108);
  const currentRate = clamp(
    numeric(source.currentRate, baseRate + moodConfig.baseAdjustment * moodIntensity),
    40,
    140,
  );

  return {
    mood,
    moodIntensity,
    moodTag: String(source.moodTag || moodConfig.tag).trim().slice(0, 32) || moodConfig.tag,
    moodLine: String(source.moodLine || moodConfig.line).trim().slice(0, 120) || moodConfig.line,
    baseRate,
    currentRate,
    source: ['default', 'chat', 'event', 'user'].includes(source.source) ? source.source : 'default',
    updatedAt: numeric(source.updatedAt, Date.now()),
    expiresAt: numeric(source.expiresAt, 0),
  };
};

export const calculateHeartlineRate = (state = DEFAULT_HEARTLINE_STATE, {
  eventAdjustment = 0,
  localVariation = 0,
} = {}) => {
  const mood = getHeartlineMood(state.mood);
  const intensity = clamp(numeric(state.moodIntensity, 0.7), 0, 1);
  const baseRate = numeric(state.baseRate, HEARTLINE_DEFAULT_RATE);

  return clamp(
    Math.round(baseRate + mood.baseAdjustment * intensity + numeric(eventAdjustment, 0) + numeric(localVariation, 0)),
    40,
    140,
  );
};

export const getHeartlineWaveform = (mood = DEFAULT_HEARTLINE_STATE.mood) => {
  const variation = getHeartlineMood(mood).variation;
  const sway = Math.round(variation * 12);

  return `M0 50 H10 L16 ${50 - sway} L22 ${50 + sway * 2} L28 ${50 - sway * 4} L34 50 H48 L54 ${50 - sway * 2} L60 ${50 + sway} L66 50 H100`;
};

