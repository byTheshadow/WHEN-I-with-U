import React from 'react';

const assets = import.meta.glob('./assets/*.webp', { eager: true, query: '?url', import: 'default' });
const specimenFiles = {
  '海边车票': 'specimen-ticket-v1.webp', '干燥花瓣': 'specimen-petals-v1.webp',
  '黄铜钥匙': 'specimen-car-key-v1.webp', '旧信封': 'specimen-letter-v1.webp',
  '温暖灯芯': 'specimen-wick-v1.webp', '颤动水滴': 'specimen-droplet-v1.webp',
  '海边黄昏': 'specimen-dusk-v1.webp', '雨夜窗户': 'specimen-rain-window-v1.webp',
};

export default function MuseumSpecimen({ item }) {
  if (!item) return <div className="museum-empty-glass"><span>◇</span></div>;
  const file = specimenFiles[item.name];
  if (file) return <img className="museum-specimen museum-specimen-image"
    src={assets['./assets/' + file]} alt="" loading="lazy" decoding="async" />;
  const index = Number(item.id?.split('i').at(-1) || 0);
  const kind = Math.floor(index % 3);
  return <svg className="museum-specimen" viewBox="0 0 160 110" aria-hidden="true">
    <defs><linearGradient id={'glass-' + item.id} x2="1" y2="1">
      <stop stopColor="#e3dfff" stopOpacity=".9"/><stop offset=".5" stopColor="#9e9ce8" stopOpacity=".6"/>
      <stop offset="1" stopColor="#59558f" stopOpacity=".8"/>
    </linearGradient></defs>
    <g transform="translate(80 52) rotate(-12)" fill={'url(#glass-' + item.id + ')'} stroke="#d2caff" strokeWidth="1.4">
      {kind === 0 ? <><path d="M-52 -31H52V-12q-9 7 0 14v29H-52V12q9-7 0-14Z"/>
        <path d="M-44 -23H44V23H-44Z M26 -23V23" fill="none" strokeDasharray="3 3"/></> :
       kind === 1 ? <><circle cx="-22" cy="-8" r="19"/><circle cx="-22" cy="-8" r="9" fill="#29294c"/>
        <path d="M-5 -15H50V-4H39V8H28V-4H-5Z"/></> :
       <><path d="M0 -42C-12 -19 -33 2 -31 17A31 31 0 0 0 31 17C33 2 12 -19 0 -42Z"/>
        <path d="M-15 4q-10 20 5 29" fill="none" stroke="#e3dfff"/></>}
    </g>
  </svg>;
}
