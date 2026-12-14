import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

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
  const canvasRef = useRef(null);
  const wellRef = useRef(null);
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

  useEffect(() => {
    const canvas = canvasRef.current;
    const well = wellRef.current;
    const cardNode = rootRef.current?.querySelector('.heartline-card');
    if (!canvas || !well || !cardNode || !isPlaying) return undefined;

    const context = canvas.getContext('2d');
    if (!context) return undefined;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return undefined;

    let frameId = 0;
    let disposed = false;
    const accent = '238,106,150';
    const gauss = (x, mean, spread) => Math.exp(-(((x - mean) / spread) ** 2));
    const ecg = (t) => (
      -0.14 * gauss(t, 0.035, 0.012)
      + gauss(t, 0.06, 0.011)
      - 0.3 * gauss(t, 0.085, 0.013)
      + 0.2 * gauss(t, 0.24, 0.045)
    );
    const start = performance.now();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = cardNode.clientWidth;
      const height = cardNode.clientHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (now) => {
      const width = cardNode.clientWidth;
      const height = cardNode.clientHeight;
      context.clearRect(0, 0, width, height);
      const wellBox = well.getBoundingClientRect();
      const cardBox = cardNode.getBoundingClientRect();
      const cx = wellBox.left - cardBox.left + wellBox.width / 2;
      const cy = wellBox.top - cardBox.top + wellBox.height / 2;
      const radius = well.offsetWidth / 2;
      const t = (now - start) / 1000;
      const beatPhase = (t * (card.rate / 60)) % 1;
      const gradient = context.createLinearGradient(0, 0, width, 0);
      gradient.addColorStop(0, `rgba(${accent},0)`);
      gradient.addColorStop(0.5, `rgba(${accent},0.85)`);
      gradient.addColorStop(1, `rgba(${accent},0)`);
      context.strokeStyle = gradient;
      context.lineWidth = 1.35;
      context.lineJoin = 'round';
      context.shadowColor = `rgba(${accent},0.8)`;
      context.shadowBlur = 8;
      const amp = Math.min(28, height * 0.06);
      for (let dir = -1; dir <= 1; dir += 2) {
        context.beginPath();
        let first = true;
        for (let distance = radius + 4; distance <= width / 2; distance += 3) {
          const sample = (beatPhase + distance / 280) % 1;
          const y = sample < 0.6 ? ecg(sample) : 0;
          const px = cx + dir * distance;
          const py = cy - y * amp;
          if (first) {
            context.moveTo(px, py);
            first = false;
          } else {
            context.lineTo(px, py);
          }
        }
        context.stroke();
      }
      context.shadowBlur = 0;
    };

    const loop = (now) => {
      if (disposed) return;
      draw(now);
      frameId = window.requestAnimationFrame(loop);
    };

    resize();
    frameId = window.requestAnimationFrame(loop);
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      context.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [card, isPlaying]);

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
        style={{
          '--heartline-progress': progress,
          '--heartline-h': isPlaying ? 1 : 0,
          '--heartline-p': isPlaying ? 0.7 : 0,
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
        role="group"
        aria-label="按住播放心动状态卡"
      >
        <div className="heartline-card-blob heartline-card-blob-a" aria-hidden="true" />
        <div className="heartline-card-blob heartline-card-blob-b" aria-hidden="true" />
        <div className="heartline-card-blob heartline-card-blob-c" aria-hidden="true" />
        <canvas ref={canvasRef} className="heartline-card-canvas" aria-hidden="true" />

        <div className="heartline-card-in">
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

          <div className="heartline-card-mid">
            <div ref={wellRef} className="heartline-card-well" aria-hidden="true">
              <div className="heartline-card-mist" />
              <div className="heartline-card-ripl is-outer" />
              <div className="heartline-card-ripl is-inner" />
              <div className="heartline-card-ping"><i /><i /></div>
              <div className="heartline-card-glass" />
              <div className="heartline-card-sheen" />
              <div className="heartline-card-pearl" />
            </div>
            <div className="heartline-card-read">
              {!hasStarted || !isPlaying ? (
                <div className="heartline-card-hint">轻轻按住，听我的心跳</div>
              ) : (
                <div className="heartline-card-bpm">
                  {card.rate}
                  <small>每分钟</small>
                </div>
              )}
            </div>
          </div>

          <div className="heartline-card-lyrics" aria-live="polite">
            {hasStarted ? card.lines.slice(0, currentLineIndex + 1).map((line, index) => (
              <p
                key={`${line.text}-${index}`}
                className={index === currentLineIndex ? 'is-current' : 'is-past'}
              >
                {line.text}
              </p>
            )) : null}
          </div>

          <div className="heartline-card-footer">
            <span>{isPlaying ? '正在靠近你' : elapsedMs >= card.durationMs ? '再按一次重听' : '按住继续'}</span>
            <span>{remainingSeconds}s</span>
          </div>
        </div>
        <div className="heartline-card-progress" aria-hidden="true" />
      </div>
    </div>
  );
};

export default HeartlineCard;

