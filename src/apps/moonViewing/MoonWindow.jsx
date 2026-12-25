import React from 'react';
import MoonSurface from './MoonSurface';
import { chineseDate, localDateKey } from './moonDates';

export default function MoonWindow({ now, moon, immersive, breathing, reduced, onDetails }) {
  const lunar = chineseDate(now);
  return <div className={'mv-window '+(immersive?'mv-window-immersive ':'')+(reduced?'mv-still ':'')+(breathing?'mv-breathing':'')}>
    <div className="mv-sky" aria-hidden="true"/>
    <div className="mv-halo" aria-hidden="true"/>
    <div className="mv-cloud mv-cloud-one" aria-hidden="true"/>
    <div className="mv-cloud mv-cloud-two" aria-hidden="true"/>
    {immersive ? <div className="mv-moon"><MoonSurface angle={moon.angle}/></div> :
      <button type="button" className="mv-moon mv-moon-button" onClick={onDetails} aria-label="查看月相详情"><MoonSurface angle={moon.angle}/></button>}
    <div className="mv-window-frame" aria-hidden="true"/>
    <div className="mv-grain" aria-hidden="true"/>
    {!immersive && <div className="mv-window-caption">
      <p>{localDateKey(now)}{lunar?' · '+lunar:''}</p>
      <strong>{moon.name}</strong>
      <span>照亮 {Math.round(moon.illumination*100)}% · 月龄 {moon.ageDays.toFixed(1)} 天</span>
    </div>}
    {immersive && breathing && !reduced && <div className="mv-breath-hint" aria-hidden="true">缓缓呼吸</div>}
  </div>;
}