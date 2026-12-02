// src/apps/camera/cameraSound.js
//
// 复古胶片相机 Web Audio 机械音效合成器与手机端轻触觉震动。
// 零外部音频文件依赖，支持静音开关并自动记忆。

const SOUND_PREF_KEY = 'wiu_camera_sound_enabled';

let audioCtx = null;
let noiseBuffer = null;
let soundEnabled = (() => {
  try {
    const raw = localStorage.getItem(SOUND_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
})();

export const isCameraSoundEnabled = () => soundEnabled;

export const setCameraSoundEnabled = (enabled) => {
  soundEnabled = Boolean(enabled);
  try {
    localStorage.setItem(SOUND_PREF_KEY, soundEnabled ? '1' : '0');
  } catch {
    // 忽略隐私模式写入异常
  }
  return soundEnabled;
};

const ensureAudio = () => {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
      const length = Math.round(audioCtx.sampleRate * 0.5);
      noiseBuffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch {
      audioCtx = null;
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

const burst = (dur, freq, q, gain, delay = 0, type = 'bandpass') => {
  if (!soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx || !noiseBuffer) return;
  const t = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(t, Math.random() * 0.3);
  src.stop(t + dur + 0.02);
};

const tone = (freq, dur, gain = 0.06, delay = 0, type = 'square') => {
  if (!soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
};

export const cameraBuzz = (pattern = 8) => {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch {
    // 忽略不支持震动的设备
  }
};

export const cameraSfx = {
  tick: () => burst(0.025, 3200, 3, 0.32),
  knob: () => {
    burst(0.02, 2600, 4, 0.42);
    burst(0.03, 1300, 3, 0.24, 0.035);
    cameraBuzz(8);
  },
  soft: () => burst(0.05, 900, 1.2, 0.28),
  shutter: () => {
    burst(0.035, 4200, 1, 0.78);
    burst(0.07, 1800, 1, 0.62, 0.085);
    burst(0.06, 650, 1, 0.38, 0.095);
    cameraBuzz(22);
  },
  advance: () => {
    for (let i = 0; i < 7; i++) {
      burst(0.02, 2400 + Math.random() * 700, 5, 0.3, i * 0.055);
    }
  },
  beep: () => tone(2700, 0.07, 0.045),
  beepHigh: () => tone(3200, 0.05, 0.03, 0.25),
  done: () => {
    tone(1320, 0.09, 0.045);
    tone(1760, 0.14, 0.045, 0.11);
    cameraBuzz([12, 50, 12]);
  },
  peel: () => burst(0.14, 5200, 0.7, 0.14, 0, 'highpass'),
  print: () => {
    for (let i = 0; i < 24; i++) {
      burst(0.035, 500 + i * 12, 2, 0.12, i * 0.065);
    }
    cameraBuzz([10, 30, 10, 30, 10]);
  },
  thud: () => {
    burst(0.06, 300, 1, 0.48);
    tone(110, 0.08, 0.05, 0, 'sine');
    cameraBuzz([20, 40, 20]);
  },
};
