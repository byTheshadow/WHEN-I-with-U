// src/apps/messages/abebe/abebeLivingState.js
//
// 角色的玩偶阿贝贝 —— 角色视角生活态自动流转纯计算模块（零 AI Token 消耗、零 Emoji）：
//   1. 昼夜作息流转：
//      - 深夜晚安态（22:30 - 次日 06:00）：优先级最高，角色睡前给它戴上小睡帽、切入星夜暖灯感与安静睡眼。
//      - 清晨刚醒态（06:00 - 09:00）：睡帽摘掉，头顶留一撮睡翘起来的小呆毛。
//      - 午后晒太阳态（13:00 - 16:30）：晴天时斜落一道暖金窗格阳光斑。
//   2. 最新独处小票实时联动（仅 24 小时内有效）：
//      - 刮风 / 降温小票：角色顺手给它系上毛线小围巾。
//      - 下雨 / 雷雨小票：拍立得画面边缘叠加极淡的窗玻璃细雨光痕。
//      - 2 小时内刚打印的新小票：白天平缓时段自然展示角色刚留下的近期痕迹。
//   3. 多句轮换文案池：按每次打开页面的随机种子与小时轮换，守住“玩偶属于角色自己”的归属感红线。

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const RECENT_TRACE_MS = 2 * HOUR_MS;

// 深夜戴着睡帽点击「摸摸它」时的安静版文案池
export const NIGHT_PAT_LINES = [
  '戴着睡帽正迷糊着，你只敢极轻地碰了下绒球',
  '在暖夜柔光里微微晃了晃，没被你吵醒',
  '睡帽歪了一点点，软乎乎地靠在枕边打盹',
  '被你轻手轻脚碰了一下，像在梦里偷偷笑了一下',
  '正安静地陪着今晚的夜色，摸起来暖呼呼的',
  '绒球轻轻颤了一下，仿佛小声回了一句晚安',
];

const NIGHT_TRACES = [
  (c) => `${c}睡前顺手给它戴上了小睡帽`,
  (c) => `台灯调暗了，${c}把它摆在枕边守夜`,
  (c) => `${c}替它掖好小睡帽，今晚也一起早点睡`,
  (c) => `夜深了，${c}把小睡帽轻轻扣在它脑袋上`,
  (c) => `房间安静下来，它正戴着${c}给的小睡帽打盹`,
  (c) => `${c}临睡前捏了捏它的睡帽绒球才关灯`,
];

const MORNING_TRACES = [
  (c) => `刚被${c}从枕边捞起来，头顶的毛还有点翘`,
  (c) => `天刚亮，${c}顺手把它放回桌角，呆毛还没压平`,
  (c) => `清晨的光照过来，它还带着被窝里软乎乎的温度`,
  (c) => `${c}刚摘下它的小睡帽，头顶翘起一小撮绒毛`,
  (c) => `早安时刻，它正歪在${c}手边慢慢清醒`,
];

const AFTERNOON_TRACES = [
  (c) => `${c}把它摆在有阳光的桌角晒暖和了`,
  (c) => `午后的光斑落在绒毛上，闻起来像晒过的棉被`,
  (c) => `${c}忙正事的间隙，顺手挪它去晒了一会儿太阳`,
  (c) => `阳光斜斜照过窗台，它安安静静地暖着肚皮`,
  (c) => `午后有点犯困，${c}把它靠在暖洋洋的窗边`,
];

const RAIN_TRACES = [
  (c) => `外面在下雨，${c}把它往桌子里面挪了挪`,
  (c) => `雨声敲着窗玻璃，${c}顺手把它留在手边避雨`,
  (c) => `阴雨天有点凉，${c}替它理顺了微潮的绒毛`,
  (c) => `窗外飘着细雨，它正安安静静地陪${c}听雨`,
];

const WIND_TRACES = [
  (c) => `今天风有点大，${c}顺手给它系上了小围巾`,
  (c) => `怕窗台灌风，${c}替它把毛线围巾绕紧了一圈`,
  (c) => `起风了，${c}给它围上围巾后挪到了避风处`,
  (c) => `风声呼呼的，戴着小围巾的它显得圆滚滚的`,
];

const RECENT_LOG_FALLBACK_TRACES = [
  (c) => `刚才${c}刚摆弄过它，身上还留着手心的温度`,
  (c) => `${c}不久前才顺手捏了捏它，绒毛还有点软塌塌的`,
  (c) => `桌角留着刚挪动过的痕迹，${c}刚才一定又看了它一眼`,
];

const CALM_DAY_TRACES = [
  (c) => `安安静静地待在${c}手边，陪着度过这一会儿`,
  (c) => `${c}把它摆在抬眼就能看见的桌角`,
  (c) => `靠在${c}常用的物件旁边，绒毛理得整整齐齐`,
  (c) => `此刻没被乱揉，正端端正正地替${c}看着桌面`,
];

const pickFromPool = (pool, seed, characterName) => {
  if (!Array.isArray(pool) || pool.length === 0) return '';
  const idx = Math.abs(Math.floor(seed)) % pool.length;
  const item = pool[idx];
  return typeof item === 'function' ? item(characterName) : String(item || '');
};

/**
 * 判定当前所处的昼夜作息时段
 */
export const resolveDayPhase = (date = new Date()) => {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const totalMinutes = hour * 60 + minute;

  // 22:30 - 次日 06:00：深夜晚安态
  if (totalMinutes >= 22 * 60 + 30 || totalMinutes < 6 * 60) {
    return 'night';
  }
  // 06:00 - 09:00：清晨刚醒态
  if (totalMinutes < 9 * 60) {
    return 'morning';
  }
  // 13:00 - 16:30：午后晒太阳态
  if (totalMinutes >= 13 * 60 && totalMinutes < 16 * 60 + 30) {
    return 'afternoon';
  }
  return 'day';
};

/**
 * 解析 24 小时内最新独处小票的天气效应与近期留痕
 */
const parseRecentLogSignal = (latestLog, nowMs) => {
  if (!latestLog?.timestamp) {
    return {
      isWithin24h: false,
      isRecent2h: false,
      weatherEffect: 'none',
      recentStatusText: '',
    };
  }

  const logMs = new Date(latestLog.timestamp).getTime();
  if (!Number.isFinite(logMs)) {
    return {
      isWithin24h: false,
      isRecent2h: false,
      weatherEffect: 'none',
      recentStatusText: '',
    };
  }

  const ageMs = nowMs - logMs;
  if (ageMs < 0 || ageMs > DAY_MS) {
    return {
      isWithin24h: false,
      isRecent2h: false,
      weatherEffect: 'none',
      recentStatusText: '',
    };
  }

  const weatherStr = String(latestLog.weather || '');
  let weatherEffect = 'clear';
  if (weatherStr.includes('雨') || weatherStr.includes('雷')) {
    weatherEffect = 'rain';
  } else if (weatherStr.includes('风')) {
    weatherEffect = 'wind';
  } else if (weatherStr.includes('雾') || weatherStr.includes('阴') || weatherStr.includes('云')) {
    weatherEffect = 'cloudy';
  }

  const isRecent2h = ageMs <= RECENT_TRACE_MS;
  const rawStatus = String(latestLog.dollStatus || latestLog.doll || '').trim();
  const recentStatusText =
    isRecent2h && rawStatus && rawStatus.length <= 24 ? rawStatus : '';

  return {
    isWithin24h: true,
    isRecent2h,
    weatherEffect,
    recentStatusText,
  };
};

/**
 * 计算阿贝贝当前的生活态（纯函数，可直接用于拍立得 SVG 与底部状态小字）
 */
export const computeAbebeLivingState = ({
  characterName = 'TA',
  latestLog = null,
  baseScene = 'blanket',
  baseAcc = 'none',
  now = new Date(),
  visitSeed = 0,
} = {}) => {
  const safeChar = String(characterName || 'TA').trim() || 'TA';
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const phase = resolveDayPhase(nowDate);
  const isNight = phase === 'night';
  const isMorning = phase === 'morning';
  const isAfternoon = phase === 'afternoon';

  // 结合日期 + 小时 + 访问随机种子，让多句文案在不同时段和不同次打开时自然轮换
  const rotationSeed =
    nowDate.getDate() * 31 + nowDate.getHours() * 7 + Number(visitSeed || 0);

  const logSignal = parseRecentLogSignal(latestLog, nowMs);

  // 1. 深夜晚安态优先级最高：自动戴睡帽、切星夜背景、闭眼安睡
  if (isNight) {
    const rainOnNight = logSignal.weatherEffect === 'rain';
    return {
      phase,
      isNight: true,
      isSleepy: true,
      resolvedScene: 'night',
      resolvedAcc: 'sleepcap',
      extraScarf: false,
      morningTuft: false,
      afternoonSunbeam: false,
      weatherOverlay: rainOnNight ? 'rain' : 'none',
      icon: rainOnNight ? 'CloudRain' : 'Moon',
      traceText: pickFromPool(NIGHT_TRACES, rotationSeed, safeChar),
      tone: 'night',
    };
  }

  // 2. 非深夜时段：保留基础拍立得构图，温和叠加天气联动与昼夜细节
  const weatherOverlay = logSignal.weatherEffect === 'rain' ? 'rain' : 'none';
  const extraScarf = logSignal.weatherEffect === 'wind' && baseAcc !== 'scarf';
  const morningTuft = isMorning && baseAcc !== 'paperhat';
  const afternoonSunbeam =
    isAfternoon &&
    logSignal.weatherEffect !== 'rain' &&
    logSignal.weatherEffect !== 'cloudy' &&
    baseScene !== 'night';

  // 决定底部生活态小字与对应图标
  let icon = 'Sparkles';
  let traceText = '';
  let tone = 'warm';

  if (logSignal.weatherEffect === 'rain') {
    icon = 'CloudRain';
    traceText = pickFromPool(RAIN_TRACES, rotationSeed, safeChar);
    tone = 'rain';
  } else if (logSignal.weatherEffect === 'wind') {
    icon = 'Wind';
    traceText = pickFromPool(WIND_TRACES, rotationSeed, safeChar);
    tone = 'wind';
  } else if (isMorning) {
    icon = 'Sun';
    traceText = pickFromPool(MORNING_TRACES, rotationSeed, safeChar);
    tone = 'morning';
  } else if (afternoonSunbeam) {
    icon = 'Sun';
    traceText = pickFromPool(AFTERNOON_TRACES, rotationSeed, safeChar);
    tone = 'sun';
  } else if (logSignal.isRecent2h) {
    icon = 'Sparkles';
    traceText =
      logSignal.recentStatusText ||
      pickFromPool(RECENT_LOG_FALLBACK_TRACES, rotationSeed, safeChar);
    tone = 'recent';
  } else {
    icon = 'Heart';
    traceText = pickFromPool(CALM_DAY_TRACES, rotationSeed, safeChar);
    tone = 'warm';
  }

  return {
    phase,
    isNight: false,
    isSleepy: false,
    resolvedScene: baseScene,
    resolvedAcc: baseAcc,
    extraScarf,
    morningTuft,
    afternoonSunbeam,
    weatherOverlay,
    icon,
    traceText,
    tone,
  };
};
