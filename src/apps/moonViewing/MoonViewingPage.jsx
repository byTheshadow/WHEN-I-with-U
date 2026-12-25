import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, CircleHelp, Moon, NotebookPen, Sparkles } from 'lucide-react';
import MoonWindow from './MoonWindow';
import { useMoonMotion } from './useMoonMotion';
import MoonSurface from './MoonSurface';
import { moonAt } from './moonAstronomy';
import { listKeepsakesPage, getKeepsake, getMoonPreferences, toggleStoryFavorite } from './moonKeepsakeService';
import './moonViewing.css';

const StoryPage = lazy(()=>import('./MoonStoryPage'));
const CalendarPage = lazy(()=>import('./MoonCalendarPage'));
const KeepsakePage = lazy(()=>import('./MoonKeepsakePage'));
const GalleryPage = lazy(()=>import('./MoonGallery'));
let activeMoonHistoryOwner=null;
const titles = { home:'共赏一轮月', details:'月相详情', gallery:'八相图鉴', stories:'月下故事', calendar:'历史月历', keepsakes:'月夜纪念笺' };

function useVisibleClock() {
  const [now,setNow] = useState(()=>new Date());
  const [visible,setVisible] = useState(()=>!document.hidden);
  useEffect(()=>{
    let timer;
    const tick=()=>{
      clearTimeout(timer);
      setVisible(!document.hidden);
      if (document.hidden) return;
      setNow(new Date());
      timer=setTimeout(tick,60000);
    };
    tick(); document.addEventListener('visibilitychange',tick);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',tick);};
  },[]);
  return [now,visible];
}

function RestoreScroll({ scrollRef, positions, page, headingRef }) {
  useLayoutEffect(()=>{
    if(scrollRef.current) scrollRef.current.scrollTop=positions.current[page] || 0;
    headingRef.current?.focus({preventScroll:true});
  },[page,scrollRef,positions,headingRef]);
  return null;
}

export default function MoonViewingPage({ chatId, character, onBack }) {
  const [now,visible]=useVisibleClock();
  const moon=useMemo(()=>{try{return moonAt(now);}catch{return null;}},[now]);
  const [stack,setStack]=useState(['home']);
  const page=stack.at(-1);
  const [records,setRecords]=useState([]);
  const [nextCursor,setNextCursor]=useState(null);
  const dataVersion=useRef(0);
  const loadingMore=useRef(false);
  const [favorites,setFavorites]=useState([]);
  const [recordId,setRecordId]=useState(null);
  const [selectedStoryId,setSelectedStoryId]=useState(null);
  const [error,setError]=useState('');
  const [immersive,setImmersive]=useState(false);
  const [duration,setDuration]=useState(0);
  const [deadline,setDeadline]=useState(null);
  const [breathing,setBreathing]=useState(false);
  const {reduced,system,automatic,setManual:setManualReduce}=useMoonMotion(visible);
  const [,setDirty]=useState(false);
  const [pendingBack,setPendingBack]=useState(false);
  const live=useRef(true);
  const navigation=useRef(null);
  const scrollRef=useRef(null);
  const scrollPositions=useRef({});
  const favoriteLock=useRef(false);
  const navigationVersion=useRef(0);
  const openingRecord=useRef(false);
  const headingRef=useRef(null);
  const confirmRef=useRef(null);
  const historyToken=useRef('moon-viewing-'+Math.random().toString(36).slice(2));
  const mounted=useRef(false);
  const dirtyRef=useRef(false);
  useEffect(()=>{
    if(pendingBack) confirmRef.current?.focus();
  },[pendingBack]);
  const onDirty=useCallback(value=>{
    dirtyRef.current=value;setDirty(value);
    if(!value) setPendingBack(false);
  },[]);
  const refresh=useCallback(async()=>{
    const version=++dataVersion.current;
    const [pageData,prefs]=await Promise.all([listKeepsakesPage(chatId,character?.id),getMoonPreferences(chatId,character?.id)]);
    if(live.current && version===dataVersion.current){
      setRecords(pageData.rows);setNextCursor(pageData.next);setFavorites(prefs.favorites || []);
    }
  },[chatId,character?.id]);
  const loadMore=async()=>{
    if(!nextCursor || loadingMore.current) return;
    loadingMore.current=true;
    const version=dataVersion.current;
    try {
      const result=await listKeepsakesPage(chatId,character?.id,nextCursor);
      if(!live.current || version!==dataVersion.current) return;
      setRecords(previous=>{
        const ids=new Set(previous.map(row=>row.id));
        return [...previous,...result.rows.filter(row=>!ids.has(row.id))];
      });
      setNextCursor(result.next);
    } catch(e){if(live.current)setError(e.message || '读取失败');}
    finally{loadingMore.current=false;}
  };
  useEffect(()=>{
    live.current=true;
    refresh().catch(e=>{if(live.current)setError(e.message || '读取失败');});
    return ()=>{live.current=false;};
  },[refresh]);

  useEffect(()=>{
    if (!deadline || !immersive) return;
    let timer;
    const check=()=>{
      clearTimeout(timer);
      if(document.hidden) return;
      const left=deadline-Date.now();
      if(left<=0){setImmersive(false);setDeadline(null);return;}
      timer=setTimeout(check,left);
    };
    check();document.addEventListener('visibilitychange',check);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',check);};
  },[deadline,immersive]);
  const exitImmersive=()=>{setImmersive(false);setDeadline(null);};
  const go=next=>{navigationVersion.current++;setError('');setStack(s=>[...s,next]);};
  const back=()=>{
    navigationVersion.current++;
    if(immersive){exitImmersive();return;}
    if(dirtyRef.current){setPendingBack(true);return;}
    if(stack.length>1){setStack(s=>s.slice(0,-1));setRecordId(null);return;}
    onBack();
  };
  navigation.current=back;
  useEffect(()=>{
    mounted.current=true;
    const token=historyToken.current;
    activeMoonHistoryOwner=token;
    const mark=()=>window.history.pushState({...window.history.state,moonViewing:token},'');
    const previous=window.history.state?.moonViewing;
    if(previous!==token) {
      // A scope remount inherits the existing entry instead of stacking another.
      if(typeof previous==='string' && previous.startsWith('moon-viewing-'))
        window.history.replaceState({...window.history.state,moonViewing:token},'');
      else mark();
    }
    const pop=()=>{if(window.history.state?.moonViewing===token)return;mark();navigation.current?.();};
    const key=e=>{if(e.key==='Escape' && !e.isComposing && e.keyCode!==229){e.preventDefault();navigation.current?.();}};
    window.addEventListener('popstate',pop);window.addEventListener('keydown',key);
    return ()=>{
      mounted.current=false;
      window.removeEventListener('popstate',pop);window.removeEventListener('keydown',key);
      // StrictMode immediately remounts effects. Remove the sentinel only on real unmount.
      queueMicrotask(()=>{
        if(!mounted.current && activeMoonHistoryOwner===token) {
          activeMoonHistoryOwner=null;
          if(window.history.state?.moonViewing===token) window.history.back();
        }
      });
    };
  },[]);
  const favorite=async id=>{
    if(favoriteLock.current)return;
    favoriteLock.current=true;
    try{setFavorites(await toggleStoryFavorite(chatId,character?.id,id));}
    catch(e){setError(e.message || '收藏失败');}
    finally{favoriteLock.current=false;}
  };
  const openRecord=async id=>{
    if(openingRecord.current) return;
    openingRecord.current=true;
    const version=navigationVersion.current;
    try {
      const row=await getKeepsake(id,chatId,character?.id);
      if(version!==navigationVersion.current || !mounted.current) return;
      if(!row){setError('纪念笺不存在');return;}
      setRecords(previous=>previous.some(r=>r.id===id)?previous:[row,...previous]);
      setRecordId(id);go('keepsakes');
    } catch {if(version===navigationVersion.current && mounted.current)setError('纪念笺读取失败');}
    finally {openingRecord.current=false;}
  };
  const start=()=>{setDeadline(duration ? Date.now()+duration*60000 : null);setImmersive(true);};
  const discard=()=>{navigationVersion.current++;setPendingBack(false);onDirty(false);if(stack.length>1){setStack(s=>s.slice(0,-1));setRecordId(null);}else onBack();};
  return <main className={'mv-app '+(reduced?'mv-reduced ':'')+(!visible?'mv-hidden ':'')+(immersive?'mv-immersive':'')}>
    {!immersive && <header className="mv-header">
      <button className="mv-back" onClick={back} aria-label="返回"><ArrowLeft size={20}/></button>
      <div className="mv-header-title"><h1 tabIndex={-1} ref={headingRef}>{titles[page]}</h1><span>{page==='home'?'夜窗观月':'共赏一轮月'}</span></div>
    </header>}
    {pendingBack && <div className="mv-confirm mv-back-confirm" role="alert" tabIndex={-1} ref={confirmRef}>这张纪念笺尚未保存。
      <button onClick={()=>setPendingBack(false)}>继续编辑</button><button onClick={discard}>放弃并返回</button>
    </div>}
    <div className="mv-scroll" key={page} ref={scrollRef} onScroll={e=>{scrollPositions.current[page]=e.currentTarget.scrollTop;}}>
      {error && <p className="mv-error" role="alert">{error}</p>}
      <Suspense fallback={<p className="mv-muted">正在打开月窗……</p>}>
        <RestoreScroll key={page} scrollRef={scrollRef} positions={scrollPositions} page={page} headingRef={headingRef}/>
        {page==='home' && (moon ? <>
          <MoonWindow now={now} moon={moon} immersive={immersive} breathing={breathing} reduced={reduced} onDetails={()=>go('details')}/>
          {immersive ? <div className="mv-immersive-controls"><button onClick={exitImmersive}>退出沉浸</button></div> : <>
            <div className="mv-home-actions">
              <button className="mv-primary" onClick={start}><Sparkles size={18}/> 静静待一会</button>
              <button onClick={()=>go('details')}><CircleHelp size={18}/> 月相详情</button>
            </div>
            <section className="mv-settings mv-panel" aria-label="沉浸设置"><h2>沉浸设置</h2><div className="mv-setting-options">
              <label>沉浸时长 <select value={duration} onChange={e=>setDuration(Number(e.target.value))}>
                <option value={0}>不限时</option>{[5,10,20,30].map(n=><option key={n} value={n}>{n} 分钟</option>)}
              </select></label>
              <label><input type="checkbox" role="switch" checked={breathing} onChange={e=>setBreathing(e.target.checked)}/> 柔和呼吸提示</label>
              <label><input type="checkbox" role="switch" checked={reduced} disabled={system} onChange={e=>setManualReduce(e.target.checked)}/> 减弱动态{system?' · 系统已开启':automatic?' · 已自动评估':''}</label>
            </div></section>
            <h2 className="mv-section-title">赏月手边</h2>
            <nav className="mv-nav" aria-label="赏月功能">
              {[['gallery','八相图鉴',Moon],['stories','月下故事',BookOpen],['calendar','历史月历',CalendarDays],['keepsakes','月夜纪念笺',NotebookPen]].map(([id,label,Icon])=>
                <button key={id} onClick={()=>{setRecordId(null);go(id);}}><span className="mv-nav-icon"><Icon size={21}/></span><span className="mv-nav-label">{label}</span></button>)}
            </nav>
          </>}
        </> : <p className="mv-error">月相数据暂不可用，请稍后重试。</p>)}
        {page==='details' && moon && <section className="mv-panel mv-details">
          <MoonSurface angle={moon.angle}/><h2>{moon.name}</h2>
          <dl><dt>月龄</dt><dd>{moon.ageDays.toFixed(2)} 天</dd>
            <dt>照亮比例</dt><dd>{(moon.illumination*100).toFixed(1)}%</dd>
            <dt>地心距离</dt><dd>{Math.round(moon.distanceKm).toLocaleString()} km</dd>
            <dt>下一主要月相</dt><dd>{moon.nextName} · {new Date(moon.nextTime).toLocaleString()}</dd></dl>
          <p className="mv-muted">月面方向为标准化艺术视图，景色不代表当地天气或月出位置。</p>
        </section>}
        {page==='gallery' && <GalleryPage/>}
        {page==='stories' && <StoryPage date={now} favorites={favorites} onFavorite={favorite} initialStoryId={selectedStoryId} onSelect={setSelectedStoryId}/>}
        {page==='calendar' && <CalendarPage now={now} chatId={chatId} characterId={character?.id} onOpenKeepsake={openRecord}/>}
        {page==='keepsakes' && moon && <KeepsakePage chatId={chatId} character={character} moon={moon} records={records} refresh={refresh} onDirty={onDirty} initialId={recordId} storyId={selectedStoryId} onMore={loadMore} hasMore={Boolean(nextCursor)}/>}
      </Suspense>
    </div>
  </main>;
}