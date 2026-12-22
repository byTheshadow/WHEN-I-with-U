import React from 'react';
import { FLOWER_BY_ID, TAGS } from './bouquetData.js';

export function CardBack() {
  return <svg viewBox="0 0 180 250" className="sb-back-art" aria-hidden="true">
    <defs><g id="sb-sprig" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M0 56 Q16 30 13 0 M7 40 Q-10 36 -10 24 Q4 26 7 40 M11 28 Q27 23 27 12 Q13 15 11 28 M13 17 Q1 11 2 2 Q13 5 13 17 M13 9 Q22 5 20 -5 Q13 0 13 9"/>
    </g></defs>
    {[0,1,2,3].map((n) => <use key={n} href="#sb-sprig" transform={['translate(45 75) rotate(-22)','translate(135 75) scale(-1 1) rotate(-22)','translate(45 175) scale(1 -1) rotate(-22)','translate(135 175) scale(-1 -1) rotate(-22)'][n]} />)}
    <path d="M90 93 Q109 112 90 132 Q71 112 90 93Z M90 101 Q102 112 90 123 Q78 112 90 101Z M90 64 V88 M90 139 V185" fill="none" stroke="currentColor"/>
    <circle cx="90" cy="112" r="3" fill="currentColor"/>
  </svg>;
}
export function FlowerCard({ id, back = false, label }) {
  const f = id && FLOWER_BY_ID[id];
  return <div className="sb-card-wrap">
    {label && <div className="sb-card-label">{label}</div>}
    <div className={'sb-card ' + (back ? 'sb-card-back' : 'sb-card-front')}>
      {back ? <CardBack /> : f && <>
        <span className="sb-card-number">Tab. {String(Object.keys(FLOWER_BY_ID).indexOf(id) + 1).padStart(2, '0')}</span>
        <img src={f.image} alt="" className="sb-specimen" />
        <div className="sb-card-caption"><strong>{f.name}</strong><i>{f.en}</i><small>花语 · {f.meaning}</small><small>标签 · {TAGS[f.tag]}</small></div>
      </>}
    </div>
  </div>;
}
export function Bouquet({ ids = [], small = false }) {
  return <div className={'sb-bunch ' + (small ? 'sb-bunch-small' : '')} aria-label={ids.length ? ids.map(id => FLOWER_BY_ID[id].name).join('、') : '空花束'}>
    <div className="sb-wrap-paper sb-wrap-left"/><div className="sb-wrap-paper sb-wrap-right"/>
    {ids.map((id, i) => {
      const angle = (i - (ids.length - 1) / 2) * 17;
      return <img key={id + i} src={FLOWER_BY_ID[id].image} alt="" style={{ '--angle': angle + 'deg', '--shift': ((i % 2) * 5) + '%' }} />;
    })}
    <div className="sb-wrap-front"/><div className="sb-wrap-tie"/>
  </div>;
}