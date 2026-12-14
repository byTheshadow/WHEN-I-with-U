import React, { useEffect, useState } from 'react';

import { containsChristmasKeyword, isChristmasSeasonActive } from './christmasSeason';

import './christmas.css';

const SPARKLE_POSITIONS = [
  ['8%', '-0.8rem', '0.8s'],
  ['22%', '-1.2rem', '1.5s'],
  ['78%', '-0.9rem', '1.1s'],
  ['94%', '0.1rem', '1.8s'],
  ['4%', '1.8rem', '2.1s'],
  ['97%', '2rem', '1.3s'],
];

const ChristmasInputEggOverlay = ({ text }) => {
  const active = isChristmasSeasonActive() && containsChristmasKeyword(text);
  const [burst, setBurst] = useState(0);

  useEffect(() => {
    if (active) setBurst((value) => value + 1);
  }, [active]);

  if (!isChristmasSeasonActive()) return null;

  return (
    <div className={`christmas-input-egg${active ? ' christmas-input-egg--active' : ''}`} aria-hidden="true">
      <div className="christmas-input-egg__snow" />
      <svg className="christmas-input-egg__bow" viewBox="0 0 200 138" focusable="false">
        <path d="M95 70C80 30 38 8 17 28 2 44 12 80 40 88c22 6 46-4 55-18Z" fill="#d8414f" />
        <path d="M105 70c15-40 57-62 78-42 15 16 5 52-23 60-22 6-46-4-55-18Z" fill="#d8414f" />
        <path d="M95 72c-10 16-29 39-45 56l13-8 10 14c13-16 26-34 34-52ZM105 72c10 16 29 39 45 56l-13-8-10 14c-13-16-26-34-34-52Z" fill="#b52c3c" />
        <rect x="88" y="58" width="24" height="27" rx="9" fill="#ad2b3a" />
      </svg>
      <div className="christmas-input-egg__sparkles" key={burst}>
        {SPARKLE_POSITIONS.map(([left, top, delay], index) => (
          <i key={`${burst}-${index}`} style={{ left, top, animationDelay: delay }} />
        ))}
      </div>
    </div>
  );
};

export default ChristmasInputEggOverlay;
