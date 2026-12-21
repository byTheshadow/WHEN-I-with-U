import React from 'react';

export default function RadioSignal() {
  return <div className="radio-signal" aria-hidden="true">
    <svg viewBox="0 0 320 54" preserveAspectRatio="none">
      <path className="radio-signal-base" d="M0 27H320" />
      <path className="radio-signal-wave" d="M0 27h24l5 -3 6 6 6 -9 5 12 7 -21 6 30 7 -38 7 45 7 -42 7 31 6 -19 5 9 8 -5 6 4h19l5 -5 6 10 6 -18 6 25 6 -32 7 40 7 -35 6 26 7 -16 6 8 6 -4h22l5 -4 5 8 6 -13 7 18 6 -22 7 26 6 -21 7 15 6 -9 6 4h25" />
    </svg>
  </div>;
}
