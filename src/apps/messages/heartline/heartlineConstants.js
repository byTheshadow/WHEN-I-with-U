export const HEARTLINE_HISTORY_LIMIT = 20;
export const HEARTLINE_DEFAULT_RATE = 72;
export const HEARTLINE_UNSET_LABEL = '暂无更新';

export const HEARTLINE_MOODS = Object.freeze({
  calm: {
    label: '平静',
    tag: '岁月温柔',
    baseAdjustment: -4,
    variation: 0.1,
    line: '风很轻，你在身边，这样就很好。',
  },
  nervous: {
    label: '紧张',
    tag: '呼吸有点乱',
    baseAdjustment: 18,
    variation: 0.32,
    line: '别看我，我只是……有点跟不上呼吸。',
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

export const HEARTLINE_MOOD_ALIASES = Object.freeze({
  calm: 'calm',
  平静: 'calm',
  安恬: 'calm',
  nervous: 'nervous',
  tense: 'nervous',
  紧张: 'nervous',
  happy: 'happy',
  雀跃: 'happy',
  love: 'love',
  心动: 'love',
  shy: 'shy',
  害羞: 'shy',
  miss: 'miss',
  想念: 'miss',
  sleep: 'sleep',
  浅眠: 'sleep',
});

export const EMPTY_HEARTLINE_STATE = Object.freeze({
  mood: '',
  moodIntensity: 0,
  moodTag: '',
  moodLine: '',
  baseRate: HEARTLINE_DEFAULT_RATE,
  currentRate: 0,
  source: 'default',
  updatedAt: 0,
  expiresAt: 0,
});

export const DEFAULT_HEARTLINE_STATE = EMPTY_HEARTLINE_STATE;

export const HEARTLINE_SOURCE_VALUES = new Set(['default', 'chat', 'event', 'user']);

export const HEARTLINE_MOOD_PROMPT_HINT = Object.keys(HEARTLINE_MOODS)
  .map((key) => `${key}（${HEARTLINE_MOODS[key].label}）`)
  .join('、');
