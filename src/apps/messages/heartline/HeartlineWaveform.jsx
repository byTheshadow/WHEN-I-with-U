import React, { useMemo } from 'react';
import { getHeartlineWaveform } from './heartlineEngine';

const HeartlineWaveform = ({ mood, pulseKey = 0, onPulse }) => {
  const path = useMemo(() => getHeartlineWaveform(mood), [mood]);

  return (
    <button
      type="button"
      className="heartline-wave-button"
      onClick={onPulse}
      aria-label="轻触让心跳加速"
    >
      <svg
        key={`${mood}-${pulseKey}`}
        className="heartline-wave-svg"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`heartline-wave-gradient-${mood}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="var(--heartline-pink-soft)" stopOpacity="0.08" />
            <stop offset="0.42" stopColor="var(--heartline-pink)" stopOpacity="0.92" />
            <stop offset="0.58" stopColor="var(--heartline-pink-hot)" stopOpacity="1" />
            <stop offset="1" stopColor="var(--heartline-pink-soft)" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path className="heartline-wave-base" d="M0 50 H100" />
        <path className="heartline-wave-glow" d={path} />
        <path className="heartline-wave-path" d={path} />
        <circle className="heartline-wave-dot" cx="66" cy="50" r="1.8" />
      </svg>
    </button>
  );
};

export default HeartlineWaveform;

