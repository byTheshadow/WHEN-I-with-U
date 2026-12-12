import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import HeartlineWaveform from './HeartlineWaveform';
import {
  DEFAULT_HEARTLINE_STATE,
  HEARTLINE_MOODS,
} from './heartlineConstants';
import { normalizeHeartlineState } from './heartlineEngine';
import { getHeartlineState } from './heartlineService';

const HEARTBEAT_ALERT_MS = 4200;

const HeartlinePanel = ({ chatId, character, active = true }) => {
  const [state, setState] = useState(DEFAULT_HEARTLINE_STATE);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const [isAlertVisible, setIsAlertVisible] = useState(false);
  const alertTimerRef = useRef(null);
  const pulseResetTimerRef = useRef(null);
  const audioContextRef = useRef(null);

  useEffect(() => {
    let active = true;

    getHeartlineState(chatId, character?.id, character)
      .then((nextState) => {
        if (active) setState(nextState);
      })
      .catch(() => {
        if (active) setState(normalizeHeartlineState({}, character));
      });

    return () => {
      active = false;
    };
  }, [chatId, character]);

  useEffect(() => {
    const handleUpdate = (event) => {
      if (event.detail?.chatId !== chatId || !event.detail?.state) return;

      setState((previous) => ({ ...previous, ...event.detail.state }));
      setIsAlertVisible(true);

      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      alertTimerRef.current = window.setTimeout(() => {
        setIsAlertVisible(false);
      }, HEARTBEAT_ALERT_MS);
    };

    const handleMessageInserted = (event) => {
      if (event.detail?.chatId !== chatId) return;
      getHeartlineState(chatId, character?.id, character)
        .then((nextState) => setState(nextState))
        .catch(() => {});
    };

    window.addEventListener('heartline-state-updated', handleUpdate);
    window.addEventListener('new-local-message-inserted', handleMessageInserted);
    return () => {
      window.removeEventListener('heartline-state-updated', handleUpdate);
      window.removeEventListener('new-local-message-inserted', handleMessageInserted);
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    };
  }, [chatId, character]);

  useEffect(() => () => {
    if (pulseResetTimerRef.current) window.clearTimeout(pulseResetTimerRef.current);
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
    }
  }, []);

  const mood = HEARTLINE_MOODS[state.mood] || HEARTLINE_MOODS.love;

  const playHeartbeat = async () => {
    if (!soundEnabled || typeof window === 'undefined') return;

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;

    const context = audioContextRef.current || new AudioContext();
    audioContextRef.current = context;
    if (context.state === 'suspended') await context.resume();

    const now = context.currentTime;
    [
      { frequency: 110, delay: 0, volume: 0.08 },
      { frequency: 88, delay: 0.24, volume: 0.045 },
    ].forEach(({ frequency, delay, volume }) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.setValueAtTime(frequency, now + delay);
      oscillator.frequency.exponentialRampToValueAtTime(44, now + delay + 0.16);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.exponentialRampToValueAtTime(volume, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.18);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(now + delay);
      oscillator.stop(now + delay + 0.2);
    });
  };

  const handlePulse = () => {
    if (!active) return;
    setPulseKey((value) => value + 1);
    setState((previous) => ({
      ...previous,
      currentRate: Math.min(140, previous.currentRate + 18),
    }));
    if (pulseResetTimerRef.current) window.clearTimeout(pulseResetTimerRef.current);
    pulseResetTimerRef.current = window.setTimeout(() => {
      setState((previous) => ({
        ...previous,
        currentRate: Math.max(previous.baseRate, previous.currentRate - 18),
      }));
    }, 1800);
    playHeartbeat();
  };

  return (
    <section className="heartline-panel" aria-label="Heartline 角色心绪状态">
      <style>{`
        .heartline-panel {
          position: relative;
          min-height: 16rem;
          overflow: hidden;
          border-radius: 1.35rem;
          background: color-mix(in srgb, var(--card-bg) 72%, var(--bg-main));
          color: var(--text-main);
          font-family: var(--font-serif, serif);
        }
        .heartline-panel::before {
          content: '';
          position: absolute;
          inset: 0;
          pointer-events: none;
          background:
            radial-gradient(circle at 18% 18%, color-mix(in srgb, var(--accent-color) 12%, transparent), transparent 42%),
            radial-gradient(circle at 84% 78%, color-mix(in srgb, var(--bg-blob-2) 16%, transparent), transparent 40%);
          opacity: .8;
        }
        .heartline-panel-inner { position: relative; min-height: 16rem; padding: .9rem 1rem .75rem; }
        .heartline-rate { position: absolute; left: 1rem; top: .72rem; }
        .heartline-rate-number { display: block; font: 300 clamp(3.8rem, 16vw, 6rem)/.8 var(--font-display, Georgia, serif); font-variant-numeric: lining-nums tabular-nums; letter-spacing: -.04em; }
        .heartline-rate-unit { display: block; margin-top: .35rem; font: italic 300 .62rem Georgia, serif; letter-spacing: .28em; opacity: .62; }
        .heartline-mood { position: absolute; right: 1rem; top: .75rem; display: flex; flex-direction: column; align-items: center; gap: .45rem; writing-mode: vertical-rl; }
        .heartline-mood-label { font-size: 1.55rem; font-weight: 400; letter-spacing: .22em; }
        .heartline-mood-tag { padding-top: .75rem; font-size: .58rem; letter-spacing: .28em; opacity: .62; }
        .heartline-wave-button { position: absolute; left: 1rem; right: 1rem; top: 6.4rem; height: 4.4rem; padding: 0; border: 0; background: transparent; cursor: pointer; }
        .heartline-wave-svg { display: block; width: 100%; height: 100%; overflow: visible; }
        .heartline-wave-base { fill: none; stroke: var(--divider); stroke-width: .7; stroke-dasharray: 1 4; opacity: .75; }
        .heartline-wave-path { fill: none; stroke: var(--accent-color); stroke-width: 1.3; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke; stroke-dasharray: 42 58; animation: heartline-flow 3.8s linear infinite; animation-play-state: ${active ? 'running' : 'paused'}; }
        .heartline-wave-dot { fill: var(--accent-color); animation: heartline-dot 1.1s ease-in-out infinite; animation-play-state: ${active ? 'running' : 'paused'}; }
        .heartline-whisper { position: absolute; left: 1rem; right: 1rem; top: 11.1rem; margin: 0; min-height: 2rem; font-size: .82rem; line-height: 1.55; text-align: center; opacity: .9; }
        .heartline-whisper::before { content: '“'; margin-right: .12rem; color: var(--accent-color); font-size: 1.35em; }
        .heartline-controls { position: absolute; left: 1rem; right: 1rem; bottom: .7rem; display: flex; align-items: center; justify-content: space-between; gap: .5rem; border-top: 1px solid var(--divider); padding-top: .55rem; }
        .heartline-controls-meta { font: 600 .52rem ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; text-transform: uppercase; color: var(--text-muted); }
        .heartline-sound-button { display: inline-flex; align-items: center; gap: .3rem; border: 0; background: transparent; color: var(--text-sub); font-size: .62rem; cursor: pointer; }
        .heartline-alert { position: absolute; z-index: 2; left: 50%; top: .55rem; transform: translateX(-50%); width: max-content; max-width: calc(100% - 2rem); border: 1px solid var(--card-border); border-radius: 999px; background: var(--card-bg-gradient); box-shadow: var(--card-shadow); padding: .35rem .7rem; color: var(--text-sub); font-size: .62rem; animation: heartline-alert-in .22s ease-out both; }
        @keyframes heartline-flow { to { stroke-dashoffset: -100; } }
        @keyframes heartline-dot { 0%, 100% { opacity: .45; transform: scale(.82); transform-origin: center; } 50% { opacity: 1; transform: scale(1.28); transform-origin: center; } }
        @keyframes heartline-alert-in { from { opacity: 0; transform: translate(-50%, -.35rem); } to { opacity: 1; transform: translate(-50%, 0); } }
        @media (prefers-reduced-motion: reduce) { .heartline-wave-path, .heartline-wave-dot, .heartline-alert { animation: none; } }
      `}</style>

      {isAlertVisible && (
        <div className="heartline-alert" role="status" aria-live="polite">
          {character?.name || '角色'} 的心率刚刚有波动
        </div>
      )}

      <div className="heartline-panel-inner">
        <div className="heartline-rate" aria-label={`当前显示频率 ${Math.round(state.currentRate)} BPM`}>
          <span className="heartline-rate-number">{Math.round(state.currentRate)}</span>
          <span className="heartline-rate-unit">BPM</span>
        </div>

        <div className="heartline-mood">
          <span className="heartline-mood-label">{mood.label}</span>
          <span className="heartline-mood-tag">{state.moodTag}</span>
        </div>

        <HeartlineWaveform mood={state.mood} pulseKey={pulseKey} onPulse={handlePulse} />

        <p className="heartline-whisper">{state.moodLine}</p>

        <div className="heartline-controls">
          <span className="heartline-controls-meta">Private Frequency</span>
          <button
            type="button"
            className="heartline-sound-button"
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled((value) => !value)}
            title={soundEnabled ? '关闭心跳声' : '开启心跳声'}
          >
            {soundEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span>心跳声 {soundEnabled ? '开' : '关'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

export default HeartlinePanel;

