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
        <path className="heartline-wave-base" d="M0 50 H100" />
        <path className="heartline-wave-path" d={path} />
        <circle className="heartline-wave-dot" cx="66" cy="50" r="1.8" />
      </svg>
    </button>
  );
};

export default HeartlineWaveform;

