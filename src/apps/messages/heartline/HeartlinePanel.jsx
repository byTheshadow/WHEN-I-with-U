import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import HeartlineWaveform from './HeartlineWaveform';
import { EMPTY_HEARTLINE_STATE, HEARTLINE_UNSET_LABEL } from './heartlineConstants';
import { getHeartlineMoodLabel, isHeartlineUnset } from './heartlineEngine';
import { getHeartlineState } from './heartlineService';

const HEARTBEAT_ALERT_MS = 4200;

const HeartlinePanel = ({ chatId, character, active = true }) => {
  const [state, setState] = useState(EMPTY_HEARTLINE_STATE);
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
        if (active) setState({ ...EMPTY_HEARTLINE_STATE });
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

  const unset = isHeartlineUnset(state);
  const moodLabel = getHeartlineMoodLabel(state);
  const moodTag = unset ? HEARTLINE_UNSET_LABEL : (state.moodTag || HEARTLINE_UNSET_LABEL);
  const moodLine = unset ? HEARTLINE_UNSET_LABEL : (state.moodLine || HEARTLINE_UNSET_LABEL);
  const displayRate = unset ? null : Math.round(Number(state.currentRate) || 0);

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
          --heartline-pink: #e887a8;
          --heartline-pink-hot: #f36f9d;
          --heartline-pink-soft: #f7c6d8;
          position: relative;
          height: 11.4rem;
          overflow: hidden;
          border: 1px solid color-mix(in srgb, var(--heartline-pink-soft) 58%, var(--card-border));
          border-radius: 1.35rem;
          background: color-mix(in srgb, #fff 90%, var(--card-bg));
          color: var(--text-main);
          font-family: var(--font-serif, serif);
          box-shadow: 0 16px 40px -22px rgba(255, 142, 180, .4), inset 0 1px 0 rgba(255,255,255,.9);
        }
        .heartline-mist {
          position: absolute;
          width: 11rem;
          height: 11rem;
          border-radius: 50%;
          background: radial-gradient(circle, var(--mist-color), transparent 70%);
          filter: blur(18px);
          pointer-events: none;
          animation: heartline-mist-drift 12s ease-in-out infinite alternate;
          animation-play-state: ${active ? 'running' : 'paused'};
        }
        .heartline-mist-a { --mist-color: rgba(255,176,205,.5); left: -4.4rem; top: 2.4rem; }
        .heartline-mist-b { --mist-color: rgba(255,205,222,.58); right: -4.2rem; top: -4.8rem; animation-delay: -5s; }
        .heartline-mist-c { --mist-color: #fff; left: 28%; top: -1.4rem; animation-delay: -8s; }
        .heartline-aura {
          position: absolute;
          left: 10%;
          right: 10%;
          top: 28%;
          height: 46%;
          border-radius: 50%;
          background: radial-gradient(closest-side, rgba(255,170,202,.28), transparent 72%);
          pointer-events: none;
          animation: heartline-aura-breathe 5.2s ease-in-out infinite;
          animation-play-state: ${active ? 'running' : 'paused'};
        }
        .heartline-panel-inner { position: relative; z-index: 1; height: 11.4rem; }
        .heartline-rate { position: absolute; left: .85rem; top: .12rem; }
        .heartline-rate-number { display: block; font: 300 clamp(2.05rem, 8.4vw, 2.7rem)/.9 var(--font-display, Georgia, serif); font-variant-numeric: lining-nums tabular-nums; letter-spacing: -.04em; }
        .heartline-rate-unit { display: block; margin-top: .08rem; font: italic 300 .52rem Georgia, serif; letter-spacing: .24em; opacity: .62; }
        .heartline-mood { position: absolute; right: .7rem; top: .45rem; display: flex; flex-direction: column; align-items: center; gap: .28rem; writing-mode: vertical-rl; }
        .heartline-mood-label { font-size: 1.05rem; font-weight: 400; letter-spacing: .18em; }
        .heartline-mood-tag { padding-top: .35rem; font-size: .5rem; letter-spacing: .22em; opacity: .62; }
        .heartline-wave-button { position: absolute; left: .35rem; right: .35rem; top: 3.15rem; height: 4.15rem; padding: 0; border: 0; background: transparent; cursor: pointer; }
        .heartline-wave-canvas { display: block; width: 100%; height: 100%; }
        .heartline-whisper { position: absolute; left: .75rem; right: .75rem; bottom: 1.55rem; margin: 0; font-size: .7rem; line-height: 1.45; text-align: center; opacity: .9; }
        .heartline-whisper::before { content: '“'; margin-right: .12rem; color: var(--accent-color); font-size: 1.2em; }
        .heartline-controls { position: absolute; left: .75rem; right: .75rem; bottom: .28rem; display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
        .heartline-controls-meta { font: 600 .48rem ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: .12em; text-transform: uppercase; color: var(--text-muted); }
        .heartline-sound-button { display: inline-flex; align-items: center; gap: .3rem; border: 0; background: transparent; color: var(--text-sub); font-size: .58rem; cursor: pointer; }
        .heartline-alert { position: absolute; z-index: 2; left: 50%; top: .4rem; transform: translateX(-50%); width: max-content; max-width: calc(100% - 1.5rem); border: 1px solid var(--card-border); border-radius: 999px; background: var(--card-bg-gradient); box-shadow: var(--card-shadow); padding: .3rem .65rem; color: var(--text-sub); font-size: .58rem; animation: heartline-alert-in .22s ease-out both; }
        @keyframes heartline-mist-drift { to { transform: translate(18%, 8%) scale(1.12); } }
        @keyframes heartline-aura-breathe { 0%, 100% { opacity: .42; transform: scale(.94); } 50% { opacity: .82; transform: scale(1.1); } }
        @keyframes heartline-alert-in { from { opacity: 0; transform: translate(-50%, -.35rem); } to { opacity: 1; transform: translate(-50%, 0); } }
        @media (prefers-reduced-motion: reduce) {
          .heartline-mist, .heartline-aura, .heartline-alert { animation: none; }
        }
      `}</style>

      {isAlertVisible && (
        <div className="heartline-alert" role="status" aria-live="polite">
          {character?.name || '角色'} 的心率刚刚有波动
        </div>
      )}

      <i className="heartline-mist heartline-mist-a" aria-hidden="true" />
      <i className="heartline-mist heartline-mist-b" aria-hidden="true" />
      <i className="heartline-mist heartline-mist-c" aria-hidden="true" />
      <div className="heartline-aura" aria-hidden="true" />

      <div className="heartline-panel-inner">
        <div className="heartline-rate" aria-label={displayRate == null ? HEARTLINE_UNSET_LABEL : `当前显示频率 ${displayRate} BPM`}>
          <span className="heartline-rate-number">{displayRate == null ? '--' : displayRate}</span>
          <span className="heartline-rate-unit">BPM</span>
        </div>

        <div className="heartline-mood">
          <span className="heartline-mood-label">{moodLabel}</span>
          <span className="heartline-mood-tag">{moodTag}</span>
        </div>

        <HeartlineWaveform
          mood={unset ? 'calm' : state.mood}
          rate={displayRate || 64}
          pulseKey={pulseKey}
          active={active}
          onPulse={handlePulse}
        />

        <p className="heartline-whisper">{moodLine}</p>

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

