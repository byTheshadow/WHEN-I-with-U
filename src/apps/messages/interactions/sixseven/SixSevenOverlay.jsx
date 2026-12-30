import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './sixSeven.css';

const colors = ['#7dd3fc', '#bae6fd', '#c4b5fd', '#ddd6fe', '#fde68a', '#fff'];

function makeBurst(x, y, delay, seed) {
  return Array.from({ length: 36 }, (_, i) => {
    const angle = i * Math.PI * 2 / 36;
    const distance = 55 + ((i * 37 + seed * 19) % 90);
    return {
      left: x + '%', top: y + '%',
      '--dx': Math.cos(angle) * distance + 'px',
      '--dy': Math.sin(angle) * distance + 'px',
      '--delay': delay + 'ms',
      '--spark': colors[(i + seed) % colors.length],
      '--size': (2 + i % 3) + 'px',
    };
  });
}

const sparks = [
  ...makeBurst(22, 30, 140, 1),
  ...makeBurst(78, 28, 320, 2),
  ...makeBurst(50, 20, 560, 3),
  ...makeBurst(25, 34, 2870, 4),
  ...makeBurst(76, 32, 2870, 5),
  ...makeBurst(50, 22, 3010, 6),
];

export default function SixSevenOverlay({ year, onDone }) {
  const [phase, setPhase] = useState(0);
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 1150),
      setTimeout(() => setPhase(2), 2650),
      setTimeout(() => setPhase(3), 3750),
      setTimeout(onDone, 4320),
    ];
    const onKey = (event) => { if (event.key === 'Escape') onDone(); };
    window.addEventListener('keydown', onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };
  }, [onDone]);
  const digits = String(year - 1);
  return createPortal(
    <div className={'six-seven-overlay six-seven-phase-' + phase}
      role="dialog" aria-label={year + ' Happy New Year!'} onClick={onDone}>
      <div className="six-seven-sparks" aria-hidden="true">
        {sparks.map((style, i) => <i key={i} style={style} />)}
      </div>
      <div className="six-seven-center" aria-hidden="true">
        <div className="six-seven-digits">
          {digits.slice(0, -1).split('').map((digit, i) =>
            <span className="six-seven-prefix" key={i} style={{ '--entry': i * 55 + 60 + 'ms' }}>{digit}</span>)}
          <span className="six-seven-last">
            <span className="six-seven-six">{digits.slice(-1)}</span>
            <span className="six-seven-seven">{String(year).slice(-1)}</span>
            <span className="six-seven-tag">SIX SEVEN</span>
          </span>
        </div>
        <div className="six-seven-greeting">Happy New Year!</div>
      </div>
      <span className="six-seven-dismiss">点击任意位置关闭</span>
    </div>, document.body
  );
}
