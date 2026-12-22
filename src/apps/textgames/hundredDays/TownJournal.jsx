import React from 'react';
import residentArt from './assets/resident-portrait.svg';
import { CHAPTERS, PLACES } from './townEngine';

export function TownJournal({ world }) {
  return <section className="town-journal"><h3>小镇日志</h3>
    {[...world.journal].reverse().slice(0,8).map((entry,i)=><div className="town-entry" key={i}>
      <span>{entry.actor==='user'?'User':entry.actor==='char'?'Char':'小镇'} · {entry.turn*5}日</span>
      <p>{entry.action && <strong>{entry.action} · </strong>}{entry.text}</p>
    </div>)}
    {!world.journal.length && <p>第一段故事还没有写下。</p>}
  </section>;
}

export function TownChronicle({ world }) {
  return <article className="town-chronicle"><small>我们的小镇志 · 第一百天</small><h1>{world.name}</h1>
    <p>这座小镇走过了四个章节，留下了两位共建者的选择。</p>
    <h3>留下的地点</h3><p>{PLACES.filter(p=>world.locations[p.id].status==='complete').map(p=>p.name).join('、')||'暂无'}</p>
    <h3>居民</h3><div>{world.residents.length ? world.residents.map(r=><span className="town-resident" key={r.id}><img src={residentArt} alt=""/>{r.name}</span>) : '暂无居民来访记录'}</div>
    <h3>重要事件</h3>{world.events.map(e=><p key={e.id}><strong>第 {e.turn*5} 天 · {e.title}</strong><br/>{e.text}</p>)}
    <h3>两人的贡献</h3>{['user','char'].map(actor=><p key={actor}><strong>{actor==='user'?'User':'Char'}</strong>　{world.choices.filter(c=>c.actor===actor).map(c=>c.label + (c.text || c.line ? '（' + (c.text || c.line) + '）' : '')).join('、')}</p>)}
    <h3>留给未来的计划</h3><p>{(world.futurePlans||[]).map(p=>p.name+'（还需 '+p.remaining+' 回合）').join('、')||'暂无未完成工程'}</p>
    <h3>Char 的后记</h3><p>{world.epilogue||'后记尚未撰写。'}</p>
    <small>{CHAPTERS.join(' · ')}</small>
  </article>;
}
