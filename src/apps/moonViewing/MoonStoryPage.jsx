import React, { useEffect, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { MOON_STORIES, dailyStoryIndex } from './moonStories';

const categories = ['全部','月相知识','天文奇闻','月亮传说','古典艺术文学','收藏'];
export default function MoonStoryPage({ date, favorites, onFavorite, initialStoryId, onSelect }) {
  const [category, setCategory] = useState('全部');
  const [selected, setSelected] = useState(initialStoryId || MOON_STORIES[dailyStoryIndex(date)].id);
  const filtered = MOON_STORIES.filter(s => category === '全部' || (category === '收藏' ? favorites.includes(s.id) : s.category === category));
  const index = filtered.findIndex(s => s.id === selected);
  const story = filtered[index < 0 ? 0 : index];
  useEffect(()=>{if(story) onSelect(story.id);},[story?.id,onSelect]);
  const move = n => { if (filtered.length) setSelected(filtered[((index < 0 ? 0 : index)+n+filtered.length)%filtered.length].id); };
  return <section className="mv-reading">
    <div className="mv-page-intro"><h2>月下翻阅</h2><p>从天文知识到月亮传说，选一篇慢慢读。</p></div>
    <div className="mv-chips" aria-label="故事分类">{categories.map(c => <button key={c} aria-pressed={category===c} className={category===c?'active':''} onClick={()=>{setCategory(c);setSelected(null);}}>{c}</button>)}</div>
    {story ? <>
      <article className="mv-panel mv-story">
        <p className="mv-eyebrow">{story.kind} · {story.category}</p>
        <h2>{story.title}</h2><p>{story.text}</p>
        <a href={story.sourceUrl} target="_blank" rel="noreferrer">{story.sourceName} <ExternalLink size={14}/></a>
      </article>
      <div className="mv-row">
        <button onClick={()=>move(-1)} aria-label="上一篇"><ChevronLeft size={18}/> 上一篇</button>
        <button onClick={()=>onFavorite(story.id)} aria-pressed={favorites.includes(story.id)}><Bookmark size={17} fill={favorites.includes(story.id)?'currentColor':'none'}/> {favorites.includes(story.id)?'已收藏':'收藏'}</button>
        <button onClick={()=>move(1)}>下一篇 <ChevronRight size={18}/></button>
      </div>
      <h2 className="mv-section-title">故事目录</h2><div className="mv-story-list">{filtered.map(s => <button key={s.id} aria-pressed={s.id===story.id} className={s.id===story.id?'active':''} onClick={()=>setSelected(s.id)}>{s.title}</button>)}</div>
    </> : <p className="mv-empty">这里还没有收藏的故事。可以先到全部故事中收藏一篇。</p>}
  </section>;
}