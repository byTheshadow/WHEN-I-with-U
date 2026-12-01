// src/apps/messages/abebe/abebeSoundService.js
//
// 角色的玩偶阿贝贝 —— 纯 Web Audio API 轻柔触感音效合成器（零外部音频文件、零 Emoji）：
//   - 通过低频柔和正弦包络 + 带通滤波微弱织物摩挲声，模拟指尖轻揉桌边毛绒玩偶的克制触感。
//   - 懒初始化并复用单个 AudioContext，防止连续点击触发浏览器上下文数量上限。
//   - 支持昼夜区分（深夜音量减半、音色更安静）与 localStorage 持久化静音开关。

const MUTE_STORAGE_KEY = 'abebe_pat_sound_muted';

let sharedAudioCtx = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
};

export const isAbebeSoundMuted = () => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
};

export const setAbebeSoundMuted = (muted) => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // 忽略隐私模式或存储受限环境
  }
};

/**
 * 播放一次极轻柔、克制的绒布轻揉触感短音
 * @param {{ isNight?: boolean, force?: boolean }} options
 */
export const playAbebePatSound = ({ isNight = false, force = false } = {}) => {
  if (!force && isAbebeSoundMuted()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const jitter = (Math.random() - 0.5) * 16;

    // 1. 软绒按压低频包络（温软的轻按感，不刺耳）
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';

    const startFreq = (isNight ? 162 : 186) + jitter;
    const endFreq = (isNight ? 104 : 122) + jitter * 0.5;
    const oscPeak = isNight ? 0.026 : 0.052;
    const oscDuration = isNight ? 0.16 : 0.14;

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + oscDuration);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(oscPeak, now + 0.018);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + oscDuration);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + oscDuration + 0.01);

    // 2. 极轻的绒布摩挲声（带通滤波短噪声，营造柔软布料触感）
    const noiseDuration = 0.09;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * noiseDuration));
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const channelData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      // 柔和三角包络衰减，避免噪声起止爆音
      const progress = i / bufferSize;
      const env = Math.sin(progress * Math.PI);
      channelData[i] = (Math.random() * 2 - 1) * env;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isNight ? 680 : 880, now);
    filter.Q.setValueAtTime(1.2, now);

    const noiseGain = ctx.createGain();
    const noisePeak = isNight ? 0.008 : 0.016;
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(noisePeak, now + 0.02);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + noiseDuration);

    noiseSrc.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseSrc.start(now);
    noiseSrc.stop(now + noiseDuration + 0.01);
  } catch {
    // 浏览器自动播放策略受限或环境不支持时静默降级
  }
};
