// 角色导演模式的静态配置。
// 这里只描述规则、台词和可选项，不访问摄像头、数据库或 AI 服务。

export const DIRECTOR_STATUS = {
  IDLE: 'idle',
  CONFIGURING: 'configuring',
  ARMED: 'armed',
  PROMPTING: 'prompting',
  COUNTDOWN: 'countdown',
  PROCESSING: 'processing',
  REVIEW: 'review',
  COOLDOWN: 'cooldown',
  PAUSED: 'paused',
};

export const DIRECTOR_MODE = {
  CALL_SHOT: 'call-shot',
};

export const DIRECTOR_PERSONALITIES = [
  {
    id: 'gentle',
    name: '温柔',
    description: '给你充足准备时间，像轻声提醒一样喊拍。',
  },
  {
    id: 'lively',
    name: '活泼',
    description: '节奏明快，适合把合影拍得更有现场感。',
  },
  {
    id: 'mischievous',
    name: '调皮',
    description: '偶尔故意卖个关子，但每次都会提前提示。',
  },
  {
    id: 'quiet',
    name: '安静',
    description: '减少打扰，只保留必要的准备提示和倒计时。',
  },
];

export const DIRECTOR_DEFAULTS = {
  mode: DIRECTOR_MODE.CALL_SHOT,
  personality: 'gentle',
  maxShots: 3,
  cooldownSec: 8,
  countdownSec: 3,
  soundOn: true,
  flashOn: false,
};

export const DIRECTOR_LIMITS = {
  maxShots: [1, 3, 5],
  cooldownSec: [5, 8, 12],
  countdownSec: 3,
};

const asPositiveInt = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fallback;
};

export const normalizeDirectorSettings = (value = {}) => {
  const personality = DIRECTOR_PERSONALITIES.some((item) => item.id === value.personality)
    ? value.personality
    : DIRECTOR_DEFAULTS.personality;
  const maxShots = DIRECTOR_LIMITS.maxShots.includes(Number(value.maxShots))
    ? Number(value.maxShots)
    : DIRECTOR_DEFAULTS.maxShots;
  const cooldownSec = DIRECTOR_LIMITS.cooldownSec.includes(Number(value.cooldownSec))
    ? Number(value.cooldownSec)
    : DIRECTOR_DEFAULTS.cooldownSec;

  return {
    ...DIRECTOR_DEFAULTS,
    ...value,
    mode: DIRECTOR_MODE.CALL_SHOT,
    personality,
    maxShots,
    cooldownSec,
    countdownSec: asPositiveInt(value.countdownSec, DIRECTOR_LIMITS.countdownSec),
    soundOn: value.soundOn !== false,
    flashOn: Boolean(value.flashOn),
  };
};

export const getDirectorPersonality = (personalityId) =>
  DIRECTOR_PERSONALITIES.find((item) => item.id === personalityId) || DIRECTOR_PERSONALITIES[0];

export const DIRECTOR_LINES = {
  gentle: {
    prepare: ['先不用急，我们把这一刻准备好。', '看向镜头就好，我会替你留意时机。'],
    call: ['准备好了就保持这样，我要喊拍了。', '很好，就这样看着我。'],
    countdown: ['三秒后留下这一格。', '我数到三，我们一起看镜头。'],
    review: ['这一格很自然，像把刚才的心情留了下来。', '光线和表情都很舒服，可以收进相册。'],
  },
  lively: {
    prepare: ['来，合影导演已经就位。', '把状态调到最好，我们马上开拍。'],
    call: ['注意，精彩画面要来了。', '别动，这一格很有戏。'],
    countdown: ['准备，三、二、一。', '镜头开工，三秒后见。'],
    review: ['这一张有现场感，像刚刚发生的好事。', '抓到啦，这个瞬间很上镜。'],
  },
  mischievous: {
    prepare: ['我已经找到一个不错的时机了。', '先装作不知道，我来安排这一格。'],
    call: ['别猜我要什么时候拍，先看镜头。', '这次不许躲，准备接住快门。'],
    countdown: ['我会提前数给你听，三、二、一。', '小小的导演恶作剧，三秒后揭晓。'],
    review: ['看吧，这一格比你预想的更有意思。', '我没有偷偷拍，这张是有预告的惊喜。'],
  },
  quiet: {
    prepare: ['镜头已准备好。', '保持现在的姿势就可以。'],
    call: ['现在合影。', '这一刻很好。'],
    countdown: ['三秒后拍摄。', '请看镜头。三、二、一。'],
    review: ['这一格已经替你保存好了。', '画面安静而完整。'],
  },
};

export const getDirectorLineSet = (personalityId) =>
  DIRECTOR_LINES[personalityId] || DIRECTOR_LINES[DIRECTOR_DEFAULTS.personality];
