import React from 'react';

export function KitchenLights() {
  const colors = ['#F2C46D', '#E8594F', '#7FD0A4', '#BFE3F5'];
  return (
    <svg className="christmas-wk-lights" viewBox="0 0 950 72" preserveAspectRatio="xMidYMin meet" aria-hidden="true">
      <path d="M0 10Q95 58 190 10T380 10T570 10T760 10T950 10" fill="none" stroke="#0d0a14" strokeWidth="2" />
      {Array.from({ length: 18 }, (_, index) => {
        const x = 47.5 + index * 47.5;
        const y = index % 3 === 1 ? 34 : 28;
        const fill = colors[index % colors.length];
        return (
          <g key={fill + index} className={`christmas-wk-bulb christmas-wk-bulb--${index % 3}`} transform={`translate(${x} ${y})`}>
            <rect x="-3" y="0" width="6" height="6" rx="1" fill="#1a1218" />
            <ellipse cx="0" cy="13" rx="6.5" ry="9" fill={fill} />
            <ellipse cx="0" cy="13" rx="16" ry="18" fill={fill} opacity=".22" />
          </g>
        );
      })}
    </svg>
  );
}

export function KitchenHills() {
  return (
    <svg className="christmas-wk-hills" viewBox="0 0 1000 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 170C150 120 300 150 450 135S780 100 1000 150V300H0Z" fill="#4B3F78" />
      <path d="M0 210C200 170 380 205 560 185S860 160 1000 195V300H0Z" fill="#8277AE" />
      <g transform="translate(700 130)">
        <circle cx="56" cy="62" r="70" fill="#FFB35C" opacity=".14" />
        <polygon points="0,44 56,0 112,44" fill="#F7F2EA" />
        <rect x="8" y="44" width="96" height="54" rx="3" fill="#B5703D" />
        <rect x="8" y="44" width="96" height="9" fill="#F7F2EA" />
        <rect x="46" y="66" width="20" height="32" fill="#6E3B1E" />
        <rect x="16" y="62" width="20" height="18" rx="2" fill="#FFD27A" />
        <rect x="76" y="62" width="20" height="18" rx="2" fill="#FFD27A" />
      </g>
      <path d="M0 250C220 225 420 262 640 240S900 225 1000 245V300H0Z" fill="#F7EBD6" />
    </svg>
  );
}

export function KitchenGarland() {
  return (
    <svg className="christmas-wk-garland" viewBox="0 0 760 150" aria-hidden="true">
      <path d="M-10 14Q380 90 770 14" fill="none" stroke="#7A5A35" strokeWidth="2.2" />
      {Array.from({ length: 10 }, (_, index) => {
        const x = 29 + index * 78;
        const rotate = 6 - index * 1.33;
        const y = 21 + Math.sin((index / 9) * Math.PI) * 30;
        return (
          <g key={index} transform={`translate(${x} ${y}) rotate(${rotate})`}>
            <rect x="-3" y="-3" width="6" height="16" rx="2" fill="#9B6B3A" />
            <rect x="-20" y="10" width="40" height="52" rx="3" fill={index === 0 ? '#B83A3A' : '#CFA56E'} />
            <polygon points="-20,10 20,10 0,34" fill={index === 0 ? '#972C2C' : '#B98B54'} />
            {index === 0 ? <path d="M0 10V62M-20 36H20" stroke="#F2C46D" strokeWidth="4" /> : <path d="M0 10V62" stroke="#7A5A35" strokeWidth="1.5" />}
          </g>
        );
      })}
    </svg>
  );
}

export function KitchenJar({ filled = false }) {
  return (
    <svg viewBox="0 0 64 76" aria-hidden="true">
      <rect x="14" y="2" width="36" height="12" rx="3" fill="#F2E3C6" stroke="#C9B28A" strokeWidth="1.5" />
      <path d="M10 16h44a6 6 0 0 1 6 6v44a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8V22a6 6 0 0 1 6-6z" fill="#A9C3D0" fillOpacity={filled ? '.95' : '.35'} stroke="#7F9DAE" strokeWidth="1.5" />
      {filled && (
        <>
          <ellipse cx="32" cy="48" rx="15" ry="9" fill="#D9A25B" />
          <path d="M17 48v18a15 8 0 0 0 30 0V48a15 9 0 0 1-30 0z" fill="#E7B877" />
        </>
      )}
      <path d="M13 26v34" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
