import React, { useEffect, useMemo, useState } from 'react';
import { liveQuery } from 'dexie';
import { ArrowLeft, ChevronDown, ChevronLeft, ChevronRight, NotebookPen } from 'lucide-react';
import {
  DAILY_TRACE_PAGE_SIZE,
} from './dailyTraceModel';
import {
  getDailyTraceToday,
  readDailyTrace,
  readDailyTraceFeatureSettings,
  readDailyTraceVisitCount,
} from './dailyTraceService';
import { parseLocalDay } from './dailyTraceModel';
import './dailyTrace.css';

const moveDay = (day, amount) => {
  const parsed = parseLocalDay(day);
  if (!parsed) return day;
  const next = new Date(parsed.start.getFullYear(), parsed.start.getMonth(), parsed.start.getDate() + amount);
  return [next.getFullYear(), String(next.getMonth() + 1).padStart(2, '0'), String(next.getDate()).padStart(2, '0')].join('-');
};

const displayDay = day => {
  const parsed = parseLocalDay(day);
  return parsed ? parsed.start.toLocaleDateString(undefined, { month: 'long', day: 'numeric', weekday: 'long' }) : day;
};

const STATUS_LABELS = {
  allowed: '开关已开',
  disabled: '已关闭',
  unavailable: '状态不可用',
};

export default function DailyTracePage({ chat, character, onBack, onOpenStory, onOpenMessage, onOpenVisit }) {
  const chatId = chat?.id;
  const characterId = character?.id;
  const today = getDailyTraceToday();
  const [day, setDay] = useState(today);
  const [events, setEvents] = useState([]);
  const [latest, setLatest] = useState(null);
  const [pageOffset, setPageOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [sourceTruncated, setSourceTruncated] = useState(false);
  const [visitCount, setVisitCount] = useState({ count: 0, exactToday: false });
  const [features, setFeatures] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError('');
    const subscription = liveQuery(() => Promise.all([
      readDailyTrace({ chatId, characterId, day, offset: pageOffset }),
      readDailyTraceVisitCount(chatId, day),
    ])).subscribe({
      next: ([trace, count]) => {
        setEvents(trace.events);
        setLatest(trace.latest);
        setHasMore(trace.hasMore);
        setSourceTruncated(trace.sourceTruncated);
        setVisitCount(count);
        setLoading(false);
      },
      error: () => {
        setError('足迹暂时无法读取，请稍后重试。');
        setLoading(false);
      },
    });
    return () => subscription.unsubscribe();
  }, [chatId, characterId, day, pageOffset, reloadKey]);

  useEffect(() => {
    let active = true;
    readDailyTraceFeatureSettings({ chat, character })
      .then(value => { if (active) setFeatures(value); })
      .catch(() => { if (active) setFeatures(null); });
    return () => { active = false; };
  }, [chat, character]);

  const dateLabel = useMemo(() => displayDay(day), [day]);
  const dayItems = [-2, -1, 0, 1, 2].map(offset => moveDay(day, offset));
  const setDaySafe = next => {
    if (next <= today) {
      setExpandedId(null);
      setPageOffset(0);
      setDay(next);
    }
  };

  return (
    <main className="daily-trace-page" aria-label="TA 的日常足迹">
      <header className="daily-trace-header">
        <button type="button" className="daily-trace-icon-button" onClick={onBack} aria-label="返回聊天">
          <ArrowLeft size={18} />
        </button>
        <div className="daily-trace-heading">
          <span>TA 的日常足迹</span>
          <small>仅属于当前聊天窗</small>
        </div>
        <span className="daily-trace-header-mark" aria-hidden="true"><NotebookPen size={17} /></span>
      </header>

      <div className="daily-trace-scroll">
        <section className="daily-trace-id-card" aria-label="角色与来访概览">
          <div className="daily-trace-card-kicker">DAILY JOURNAL</div>
          <div className="daily-trace-profile">
            <div className="daily-trace-avatar">
              {character?.avatar ? <img src={character.avatar} alt="" /> : <span>{String(character?.name || 'TA').slice(0, 1)}</span>}
            </div>
            <div className="daily-trace-profile-name">
              <strong>{character?.name || '角色'}</strong>
              <span>{dateLabel}</span>
            </div>
            <div className="daily-trace-visit-count">
              <strong>{visitCount.count}</strong>
              <span>{day === today ? '今日来访' : '保留来访记录'}</span>
            </div>
          </div>
          <div className="daily-trace-latest">
            <span><small aria-hidden="true">(01)</small> 最近一条足迹</span>
            <p>{latest ? `${latest.time} · ${latest.summary}` : '这一页还没有留下记录。'}</p>
          </div>
        </section>

        <nav className="daily-trace-date-nav" aria-label="日期回看">
          <button type="button" onClick={() => setDaySafe(moveDay(day, -1))} aria-label="前一天">
            <ChevronLeft size={17} />
          </button>
          <div className="daily-trace-date-strip">
            {dayItems.map(item => (
              <button key={item} type="button" className={item === day ? 'selected' : ''}
                aria-current={item === day ? 'date' : undefined} disabled={item > today} onClick={() => setDaySafe(item)}>
                {item === today ? '今日' : item.slice(5).replace('-', '.')}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setDaySafe(moveDay(day, 1))} disabled={day >= today} aria-label="后一天">
            <ChevronRight size={17} />
          </button>
        </nav>

        <section className="daily-trace-background">
          <button type="button" className="daily-trace-section-toggle" aria-expanded={backgroundOpen}
            onClick={() => setBackgroundOpen(value => !value)}>
            <span><small>(02)</small> 后台活动</span>
            <span className="daily-trace-background-hint">设置中的允许状态</span>
            <ChevronDown size={16} className={backgroundOpen ? 'rotated' : ''} />
          </button>
          {backgroundOpen && (
            <div className="daily-trace-feature-list">
              {[
                ['TA 来过', features?.visits],
                ['主动消息', features?.activeMessage],
                ['平行轨迹后台扫描', features?.parallelOrbit],
                ['记忆整理', features?.memoryTidy],
              ].map(([label, status]) => (
                <div className="daily-trace-feature" key={label}>
                  <span>{label}</span><strong data-status={status || 'unavailable'}>{STATUS_LABELS[status] || '状态不可用'}</strong>
                </div>
              ))}
              <p>这里显示设置中的允许状态。页面休眠或后台未运行时，任务可能暂停。</p>
            </div>
          )}
        </section>

        <section className="daily-trace-timeline" aria-label="日常时间轴">
          <div className="daily-trace-timeline-heading">
            <h2><small aria-hidden="true">(03)</small> {day === today ? '今日足迹' : `${dateLabel} 足迹`}</h2>
            <span>{events.length ? `${events.length} 条记录` : '轻轻翻看'}</span>
          </div>
          {features?.parallelOrbit === 'disabled' && (
            <p className="daily-trace-parallel-note">平行轨迹后台扫描未开启，不会由后台自动新增片段；已保存的历史仍可在足迹中查看。</p>
          )}
          {loading ? <p className="daily-trace-empty">正在翻开这一页。</p> : error ? (
            <div className="daily-trace-empty"><p>{error}</p><button type="button" onClick={() => setReloadKey(value => value + 1)}>重试</button></div>
          ) : events.length === 0 ? (
            <div className="daily-trace-empty">
              <span aria-hidden="true"><NotebookPen size={28} /></span>
              <strong>这一页还没有写下什么</strong>
              <p>只记录已经真实发生或保存的内容。</p>
            </div>
          ) : (
            <div className="daily-trace-ledger">
              {events.map(event => {
                const expanded = expandedId === event.id;
                return (
                  <article className={`daily-trace-event ${expanded ? 'expanded' : ''}`} key={event.id}>
                    <button type="button" className="daily-trace-event-button" aria-expanded={expanded}
                      onClick={() => setExpandedId(expanded ? null : event.id)}>
                      <time>{event.time}</time>
                      <span className={`daily-trace-kind daily-trace-kind-${event.kind}`}>
                        {event.kind === 'visit' ? '来访' : event.kind === 'story' ? '平行日常' : '共同回忆'}
                      </span>
                      {event.isStory && <span className="daily-trace-story-tag">角色故事</span>}
                      <strong>{event.summary}</strong>
                      <ChevronDown size={15} className={expanded ? 'rotated' : ''} />
                    </button>
                    {expanded && (
                      <div className="daily-trace-event-detail">
                        <p>{event.detail || event.summary}</p>
                        <div className="daily-trace-source-row">
                          <span>{event.kind === 'visit' ? '来源：TA 来访记录' : event.kind === 'story' ? '来源：已保存的平行轨迹' : '来源：已确认的游戏回忆'}</span>
                          {event.kind === 'story' && onOpenStory && (
                            <button type="button" onClick={() => onOpenStory(event.sourceRef.id)}>查看原片段</button>
                          )}
                          {event.kind === 'game' && onOpenMessage && (
                            <button type="button" onClick={async () => {
                              const opened = await onOpenMessage(event.sourceRef.id);
                              if (!opened) setError('对应的聊天记录暂时无法打开。');
                            }}>查看聊天原记录</button>
                          )}
                          {event.kind === 'visit' && onOpenVisit && (
                            <button type="button" onClick={() => onOpenVisit(event.sourceRef.id)}>查看来访原记录</button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
          {!loading && !error && (pageOffset > 0 || hasMore) && (
            <div className="daily-trace-pagination">
              <button type="button" disabled={pageOffset === 0} onClick={() => setPageOffset(value => Math.max(0, value - DAILY_TRACE_PAGE_SIZE))}>上一页</button>
              <span>第 {Math.floor(pageOffset / DAILY_TRACE_PAGE_SIZE) + 1} 页</span>
              <button type="button" disabled={!hasMore} onClick={() => setPageOffset(value => value + DAILY_TRACE_PAGE_SIZE)}>下一页</button>
            </div>
          )}
          {!loading && !error && sourceTruncated && (
            <p className="daily-trace-limit-note">为保持页面流畅，每类来源最多载入 60 条较新的记录；更早的记录可能未显示。</p>
          )}
        </section>
        <footer className="daily-trace-footer">每一段足迹都来自当前聊天窗的本地记录</footer>
      </div>
    </main>
  );
}
