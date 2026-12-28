import React, { useId } from 'react';

// Local, scalable shoreline painting. The scene stays behind the writing controls.
export default function ShoreAtmosphere() {
  const id = useId().replace(/:/g, '');
  const url = name => 'url(#' + id + name + ')';
  return <div className="wi-atmosphere" aria-hidden="true">
    <svg viewBox="0 0 1200 800" preserveAspectRatio="none" className="wi-water-paint">
      <defs>
        <linearGradient id={id+'water'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--wi-water)" stopOpacity="0"/>
          <stop offset=".42" stopColor="var(--wi-water)" stopOpacity=".24"/>
          <stop offset="1" stopColor="var(--wi-water)" stopOpacity=".78"/>
        </linearGradient>
        <radialGradient id={id+'halo'}>
          <stop stopColor="var(--wi-glint)" stopOpacity=".24"/>
          <stop offset="1" stopColor="var(--wi-glint)" stopOpacity="0"/>
        </radialGradient>
        <filter id={id+'blur'} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="13"/></filter>
      </defs>
      <ellipse cx="870" cy="138" rx="225" ry="185" fill={url('halo')}/>
      <path d="M0 475 Q180 453 360 472 T720 470 T1080 467 T1300 469 V800 H0Z" fill={url('water')}/>
      <path d="M-60 509 Q160 469 355 502 T750 498 T1250 492" fill="none"
        stroke="var(--wi-glint)" strokeOpacity=".26" strokeWidth="25" filter={url('blur')}/>
      <g className="wi-water-lines" fill="none" stroke="var(--wi-glint)" strokeLinecap="round">
        {Array.from({length: 12}, (_, i) => {
          const y = 520 + i * 23;
          return <path key={i} d={'M-30 '+y+' Q140 '+(y-7)+' 300 '+y+' T620 '+y+' T940 '+y+' T1260 '+y}
            strokeWidth={i % 3 === 0 ? 1.6 : .8} opacity={.05 + i * .008}/>;
        })}
        {Array.from({length: 13}, (_, i) => <path key={'glint'+i}
          d={'M'+(866-i*10)+' '+(495+i*17)+'h'+(12+i*17)} strokeWidth={1.3} opacity={.28-i*.014}/>)}
      </g>
      <g fill="var(--wi-glint)" opacity=".46">
        {[[74,86],[155,163],[260,58],[356,202],[458,94],[590,152],[725,57],[823,207],[968,87],[1053,174],[1152,71]].map(([x,y],i) =>
          <circle key={x} cx={x} cy={y} r={i%3===0?1.5:1}/>)}
      </g>
    </svg>
    <div className="wi-grain"/>
  </div>;
}

const skies = [
  ['moon', '银月潮汐'], ['dawn', '莫奈晨雾'], ['dusk', '粉紫薄暮'], ['mist', '海盐微雾']
];
export function SkyControls({ value, onChange }) {
  return <div className="wi-skies" role="group" aria-label="切换海边天色">
    {skies.map(([id, name]) => <button type="button" key={id} className={'wi-sky-dot wi-sky-'+id}
      title={name} aria-label={name} aria-pressed={value===id} onClick={() => onChange(id)}><span/></button>)}
  </div>;
}
