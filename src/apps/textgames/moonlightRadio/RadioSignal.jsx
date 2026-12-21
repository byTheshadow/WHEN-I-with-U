import React, { useEffect, useRef } from 'react';

export default function RadioSignal({ active = false }) {
  const wave = useRef(null);
  useEffect(() => {
    const path = wave.current;
    if (!path) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    const draw = time => {
      if (time - last > 32 || !last) {
        last = time;
        const t = time / 1000;
        const points = [];
        for (let x = 0; x <= 320; x += 2) {
          const envelope = Math.sin(Math.PI * x / 320) ** 0.65;
          const pulse = 0.35 + 0.65 * Math.sin(x * .037 - t * 1.7) ** 2;
          const signal = Math.sin(x * .18 - t * 3.2) + .48 * Math.sin(x * .37 + t * 2.1);
          const y = 27 + envelope * pulse * signal * (active ? 17 : 11);
          points.push((x === 0 ? 'M' : 'L') + x + ' ' + y.toFixed(1));
        }
        path.setAttribute('d', points.join(' '));
      }
      if (!preference.matches) frame = requestAnimationFrame(draw);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (preference.matches) draw(1200);
      else frame = requestAnimationFrame(draw);
    };
    start();
    preference.addEventListener('change', start);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener('change', start);
    };
  }, [active]);
  return <div className={'radio-signal' + (active ? ' is-active' : '')} aria-hidden="true">
    <svg viewBox="0 0 320 54" preserveAspectRatio="none">
      <path className="radio-signal-base" d="M0 27H320" />
      <path ref={wave} className="radio-signal-wave" d="M0 27H320" />
    </svg>
  </div>;
}
