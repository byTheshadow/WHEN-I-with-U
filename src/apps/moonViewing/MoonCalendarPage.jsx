import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { localDateKey, localDay, monthCells } from './moonDates';
import { MoonPhase } from 'astronomy-engine';
import { moonAt, phaseDisplayName, phaseIndex } from './moonAstronomy';
import { listMonthKeepsakes } from './moonKeepsakeService';
import MoonSurface from './MoonSurface';

export default function MoonCalendarPage({ now, chatId, characterId, onOpenKeepsake }) {
  const [keepsakes, setKeepsakes] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(()=>localDay(now.getFullYear(),now.getMonth()));
  const [selected, setSelected] = useState(()=>localDateKey(now));
  const monthKey = localDateKey(month).slice(0,7);
  useEffect(()=>{
    let active=true;
    setKeepsakes([]);setLoadError('');setLoading(true);
    listMonthKeepsakes(chatId, characterId, monthKey).then(rows=>{if(active)setKeepsakes(rows);})
      .catch(()=>{if(active)setLoadError('纪念笺读取失败');})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[chatId, characterId, monthKey]);
  const cells = useMemo(()=>monthCells(month.getFullYear(),month.getMonth()).map(date => {
    if (!date) return null;
    try {
      const angle=MoonPhase(date);
      return { date, moon: { angle, name: phaseDisplayName(phaseIndex(angle)) }, key: localDateKey(date) };
    }
    catch { return { date, key: localDateKey(date) }; }
  }),[month]);
  const active = cells.find(c=>c?.key===selected);
  const detail = useMemo(()=>{try{return active ? moonAt(active.date) : null;}catch{return null;}},[active]);
  const records = keepsakes.filter(k=>k.localDate===selected);
  const dates = useMemo(()=>new Set(keepsakes.map(k=>k.localDate)),[keepsakes]);
  const move = offset => {
    const next=localDay(month.getFullYear(),month.getMonth()+offset);
    setMonth(next); setSelected(localDateKey(next));
  };
  const today = () => { setMonth(localDay(now.getFullYear(),now.getMonth()));setSelected(localDateKey(now)); };
  return <section className="mv-calendar-page">
    <div className="mv-page-intro"><h2>月相月历</h2><p>选择日期，查看当天本地中午的月相。</p></div>
    <div className="mv-row mv-calendar-head">
      <button onClick={()=>move(-1)} aria-label="上个月"><ChevronLeft size={20}/></button>
      <h2>{month.getFullYear()}年 {month.getMonth()+1}月</h2>
      <button onClick={()=>move(1)} aria-label="下个月"><ChevronRight size={20}/></button>
    </div>
    <div className="mv-calendar">
      {['日','一','二','三','四','五','六'].map(d=><span key={d} className="mv-week">{d}</span>)}
      {cells.map((c,i)=>c ? <button key={c.key} className={(selected===c.key?'active ':'')+(c.key===localDateKey(now)?'mv-today':'')} aria-pressed={selected===c.key} aria-label={c.key+' '+(c.moon?.name || '')+(dates.has(c.key)?' 有纪念笺':'')} onClick={()=>setSelected(c.key)}>
        <span>{c.date.getDate()}</span>{c.moon && <MoonSurface angle={c.moon.angle} small/>}{dates.has(c.key)&&<i/>}
      </button> : <span key={'empty'+i}/>)}
    </div>
    <button className="mv-link" onClick={today}>回到今日</button>
    <div className="mv-panel mv-day-detail">
      <p className="mv-eyebrow">{selected===localDateKey(now)?'今日预览':'日期预览'} · 本地中午</p>
      <h2>{selected} · {active?.moon?.name || '数据不可用'}</h2>
      {detail && <p>照亮 {Math.round(detail.illumination*100)}% · 地心距离 {Math.round(detail.distanceKm).toLocaleString()} km</p>}
      {loadError && <p role="alert" className="mv-error">{loadError}</p>}
      {loading ? <p role="status" className="mv-muted">正在读取纪念笺……</p> : loadError ? null : records.length ? records.map(k=><button className="mv-record" key={k.id} onClick={()=>onOpenKeepsake(k.id)}>{k.mood} · {k.userText.slice(0,30)}</button>) : <p className="mv-muted">这一天还没有保存纪念笺。</p>}
    </div>
  </section>;
}