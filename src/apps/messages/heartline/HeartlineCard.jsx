import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

import { getHeartlineWaveform } from './heartlineEngine';
import { normalizeHeartlineCardPayload } from './heartlineCardConstants';
import './heartlineCard.css';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const getLineIndex = (lines, elapsedMs) => {
  let total = 0;
  for (let index = 0; index < lines.length; index += 1) {
    total += lines[index].durationMs;
    if (elapsedMs < total) return index;
  }
  return Math.max(0, lines.length - 1);
};

const stopAudioNodes = (audioRef) => {
  audioRef.nodes.forEach((node) => {
    try {
      node.stop?.();
      node.disconnect?.();
    } catch {
      // 节点已经停止时无需重复处理。
    }
  });
  audioRef.nodes.clear();
};

const playHeartbeatBeat = (audioRef) => {
  const context = audioRef.context;
  const gain = audioRef.gain;
  if (!context || !gain || context.state === 'closed') return;

  const now = context.currentTime;
  const beat = (frequency, offset, volume, length) => {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, now + offset);
    envelope.gain.setValueAtTime(0.0001, now + offset);
    envelope.gain.exponentialRampToValueAtTime(volume, now + offset + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + offset + length);
    oscillator.connect(envelope);
    envelope.connect(gain);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + length + 0.02);
    audioRef.nodes.add(oscillator);
    oscillator.addEventListener('ended', () => {
      audioRef.nodes.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
  };

  beat(92, 0, 0.23, 0.12);
  beat(72, 0.14, 0.18, 0.15);
};

const HeartlineCard = ({ card: rawCard, character }) => {
  const card = useMemo(() => normalizeHeartlineCardPayload(rawCard || {}), [rawCard]);
  const rootRef = useRef(null);
  const timerRef = useRef(null);
  const heartbeatTimerRef = useRef(null);
  const elapsedRef = useRef(0);
  const startedAtRef = useRef(0);
  const audioRef = useRef({ context: null, gain: null, nodes: new Set() });
  const pressActiveRef = useRef(false);
  const pressTokenRef = useRef(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [elapsedMs, setElapsedMs] = useState(0);

  const releaseAudio = useCallback(() => {
    if (heartbeatTimerRef.current) {
      window.clearTimeout(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
    stopAudioNodes(audioRef.current);
    const context = audioRef.current.context;
    audioRef.current.context = null;
    audioRef.current.gain = null;
    if (context && context.state !== 'closed') {
      context.close().catch(() => {});
    }
  }, []);

  const pausePlayback = useCallback(({ release = true } = {}) => {
    if (startedAtRef.current) {
      elapsedRef.current = clamp(
        elapsedRef.current + (performance.now() - startedAtRef.current),
        0,
        card?.durationMs || 0,
      );
      startedAtRef.current = 0;
      setElapsedMs(elapsedRef.current);
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPlaying(false);
    if (release) releaseAudio();
  }, [card?.durationMs, releaseAudio]);

  const ensureAudio = useCallback(async (enabled = soundOn) => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !AudioContextClass) return;

    try {
      if (!audioRef.current.context || audioRef.current.context.state === 'closed') {
        const context = new AudioContextClass();
        const gain = context.createGain();
        gain.gain.value = 0.48;
        gain.connect(context.destination);
        audioRef.current.context = context;
        audioRef.current.gain = gain;
      }

      if (audioRef.current.context.state === 'suspended') {
        await audioRef.current.context.resume();
      }
    } catch {
      // 浏览器拒绝播放时，卡片的文字仍可正常推进。
      releaseAudio();
    }
  }, [soundOn, releaseAudio]);

  const scheduleHeartbeat = useCallback(() => {
    if (!isPlaying || !soundOn || !audioRef.current.context || !card) return;
    playHeartbeatBeat(audioRef.current);
    const interval = Math.round(60000 / clamp(card.rate, 40, 140));
    heartbeatTimerRef.current = window.setTimeout(scheduleHeartbeat, interval);
  }, [card, isPlaying, soundOn]);

  const startPlayback = useCallback(async (token) => {
    if (!card || !isVisible) return;

    if (elapsedRef.current >= card.durationMs) {
      elapsedRef.current = 0;
      setElapsedMs(0);
    }

    await ensureAudio();
    if (token !== pressTokenRef.current || !pressActiveRef.current || !isVisible) {
      if (!pressActiveRef.current) releaseAudio();
      return;
    }
    startedAtRef.current = performance.now();
    setIsPlaying(true);
  }, [card, ensureAudio, isVisible, releaseAudio]);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting && entry.intersectionRatio >= 0.05;
      setIsVisible(visible);
      if (!visible) {
        pressActiveRef.current = false;
        pressTokenRef.current += 1;
        pausePlayback({ release: true });
      }
    }, { threshold: [0, 0.05] });

    observer.observe(node);
    return () => observer.disconnect();
  }, [pausePlayback]);

  useEffect(() => {
    if (!isPlaying || !card) return undefined;

    timerRef.current = window.setInterval(() => {
      const next = clamp(
        elapsedRef.current + (performance.now() - startedAtRef.current),
        0,
        card.durationMs,
      );
      setElapsedMs(next);

      if (next >= card.durationMs) {
        elapsedRef.current = card.durationMs;
        startedAtRef.current = 0;
        setIsPlaying(false);
        if (timerRef.current) window.clearInterval(timerRef.current);
        timerRef.current = null;
        releaseAudio();
      }
    }, 120);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [card, isPlaying, releaseAudio]);

  useEffect(() => {
    if (isPlaying && soundOn) scheduleHeartbeat();
    return () => {
      if (heartbeatTimerRef.current) {
        window.clearTimeout(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    };
  }, [isPlaying, scheduleHeartbeat, soundOn]);

  useEffect(() => () => {
    pressActiveRef.current = false;
    pressTokenRef.current += 1;
    if (timerRef.current) window.clearInterval(timerRef.current);
    releaseAudio();
  }, [releaseAudio]);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const onVisibilityChange = () => {
      if (document.hidden) {
        pressActiveRef.current = false;
        pressTokenRef.current += 1;
        pausePlayback();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isPlaying, pausePlayback]);

  if (!card) return null;

  const currentLineIndex = getLineIndex(card.lines, elapsedMs);
  const hasStarted = elapsedMs > 0 || isPlaying;
  const progress = clamp(elapsedMs / card.durationMs, 0, 1);
  const remainingSeconds = Math.max(0, Math.ceil((card.durationMs - elapsedMs) / 1000));
  const waveform = getHeartlineWaveform(card.mood);
  const title = card.kind === 'share'
    ? `${character?.name || 'TA'}分享了一段心跳`
    : character?.name ? `${character.name}的心动状态` : '心动状态';

  const handlePointerDown = (event) => {
    if (event.button != null && event.button !== 0) return;
    if (pressActiveRef.current) return;
    pressActiveRef.current = true;
    pressTokenRef.current += 1;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    void startPlayback(pressTokenRef.current);
  };

  const handlePointerUp = (event) => {
    if (!pressActiveRef.current) return;
    pressActiveRef.current = false;
    pressTokenRef.current += 1;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    pausePlayback();
  };

  const handleSoundToggle = (event) => {
    event.stopPropagation();
    if (soundOn) {
      setSoundOn(false);
      releaseAudio();
    } else {
      if (isPlaying) void ensureAudio(true);
      setSoundOn(true);
    }
  };

  return (
    <div ref={rootRef} className="heartline-card-wrap">
      <div
        className={`heartline-card${card.kind === 'share' ? ' is-share' : ''}${isPlaying ? ' is-playing' : ''}${!isVisible ? ' is-offscreen' : ''}`}
        style={{ '--heartline-progress': progress }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        role="group"
        aria-label="按住播放心动状态卡"
      >
        <div className="heartline-card-header">
          <div>
            <div className="heartline-card-kicker">HEARTLINE</div>
            <div className="heartline-card-title">{title}</div>
          </div>
          <button
            type="button"
            className="heartline-card-sound"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={handleSoundToggle}
            aria-label={soundOn ? '关闭心跳声音' : '打开心跳声音'}
          >
            {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        <div className="heartline-card-orb" aria-hidden="true">
          <div className="heartline-card-orb-core" />
          <div className="heartline-card-orb-ring" />
          <div className="heartline-card-rate">
            <strong>{card.rate}</strong>
            <span>BPM</span>
          </div>
        </div>

        <div className="heartline-card-wave" aria-hidden="true">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={waveform} pathLength="100" />
          </svg>
        </div>

        <div className="heartline-card-lyrics" aria-live="polite">
          {hasStarted ? card.lines.slice(0, currentLineIndex + 1).map((line, index) => (
            <p
              key={`${line.text}-${index}`}
              className={index === currentLineIndex ? 'is-current' : 'is-past'}
            >
              {line.text}
            </p>
          )) : (
            <p className="heartline-card-hint">轻轻按住，听我的心跳</p>
          )}
        </div>

        <div className="heartline-card-footer">
          <span>{isPlaying ? '正在靠近你' : elapsedMs >= card.durationMs ? '再按一次重听' : '按住继续'}</span>
          <span>{remainingSeconds}s</span>
        </div>
        <div className="heartline-card-progress" aria-hidden="true" />
      </div>
    </div>
  );
};

export default HeartlineCard;

