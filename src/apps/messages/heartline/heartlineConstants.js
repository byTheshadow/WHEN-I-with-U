export const HEARTLINE_HISTORY_LIMIT = 20;
export const HEARTLINE_DEFAULT_RATE = 72;
export const HEARTLINE_DEFAULT_MOOD = 'love';

export const HEARTLINE_MOODS = Object.freeze({
  calm: {
    label: '安恬',
    tag: '岁月温柔',
    baseAdjustment: -4,
    variation: 0.1,
    line: '风很轻，你在身边，这样就很好。',
  },
  happy: {
    label: '雀跃',
    tag: '藏不住的开心',
    baseAdjustment: 12,
    variation: 0.18,
    line: '看到你的消息，嘴角自己翘起来了。',
  },
  love: {
    label: '心动',
    tag: '为你加速',
    baseAdjustment: 22,
    variation: 0.26,
    line: '糟了，它跳得这么响，你听见了吗？',
  },
  shy: {
    label: '害羞',
    tag: '脸颊发烫',
    baseAdjustment: 16,
    variation: 0.28,
    line: '别、别这样一直看着我呀。',
  },
  miss: {
    label: '想念',
    tag: '隔着很远的惦记',
    baseAdjustment: 4,
    variation: 0.2,
    line: '你不在的时候，时间走得好慢。',
  },
  sleep: {
    label: '浅眠',
    tag: '梦里有你',
    baseAdjustment: -12,
    variation: 0.07,
    line: '晚安……再陪我一小会儿。',
  },
});

export const DEFAULT_HEARTLINE_STATE = Object.freeze({
  mood: HEARTLINE_DEFAULT_MOOD,
  moodIntensity: 0.7,
  moodTag: HEARTLINE_MOODS[HEARTLINE_DEFAULT_MOOD].tag,
  moodLine: HEARTLINE_MOODS[HEARTLINE_DEFAULT_MOOD].line,
  baseRate: HEARTLINE_DEFAULT_RATE,
  currentRate: HEARTLINE_DEFAULT_RATE + HEARTLINE_MOODS[HEARTLINE_DEFAULT_MOOD].baseAdjustment,
  source: 'default',
  updatedAt: 0,
  expiresAt: 0,
});

export const HEARTLINE_SOURCE_VALUES = new Set(['default', 'chat', 'event', 'user']);

