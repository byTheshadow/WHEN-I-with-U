import React, { useState } from 'react';
import { ChevronDown, ListMusic } from 'lucide-react';
import { localDay } from './visitPolicy';
import './visitBanner.css';

export default function VisitBannerView({ rows, count, day, onExpand }) {
  const [open, setOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [blurred, setBlurred] = useState(false);
  if (!rows.length) return null;
  const latest = rows[0];
  const selected = rows.find(row => row.eventId === selectedId) || latest;
  const time = value => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const label = value => localDay(value) === day ? time(value) : `${new Date(value).toLocaleDateString()} ${time(value)}`;
  const faceMatch = selected.reason.match(/\s*(\([^()\n]{1,40}\)[ﾉノ♡♥♪✦]{0,4})\s*$/u);
  const reason = faceMatch ? selected.reason.slice(0, faceMatch.index).trim() : selected.reason;
  return (
    <aside className="visit-banner" aria-label="角色来访记录">
      <span className="visit-tape" aria-hidden="true" />
      <span className="visit-star" aria-hidden="true">✦</span>
      <button type="button" className="visit-heading" aria-expanded={open} onClick={() => {
        onExpand?.();
        setOpen(!open);
      }}>
        <span className="visit-icon" aria-hidden="true">
          <svg viewBox="0 0 40 40" width="34" height="34" fill="currentColor">
            <path d="M20 34C9 27 4 21 4 14.5 4 9.5 8 6 12.5 6c3.2 0 6 1.8 7.5 4.5C21.5 7.8 24.3 6 27.5 6 32 6 36 9.5 36 14.5 36 21 31 27 20 34Z" />
            <ellipse cx="12" cy="13" rx="3.5" ry="2.2" transform="rotate(-35 12 13)" fill="#ffffffa0" />
          </svg>
        </span>
        <span>{count ? `TA 今天来过 ${count} 次` : '近期来访记录'}<small>轻点查看详情</small></span>
        <ChevronDown size={16} className={open ? 'visit-chevron open' : 'visit-chevron'} aria-hidden="true" />
      </button>
      {open && (
        <div className="visit-details">
          <div className="visit-feature">
            <div className="visit-total">{count || rows.length}</div>
            <p>{count ? 'TA 今天来访的次数' : '近期保留的来访次数'}</p>
            <p className="visit-last">{selected === latest ? '最后一次' : '选中的记录'}是 {label(selected.createdAt)}</p>
            <button type="button" className="visit-quote" aria-pressed={blurred} onClick={() => setBlurred(!blurred)}>
              <span className={blurred ? 'visit-blurred' : ''}>“{reason}”</span>
              {faceMatch && <span className="visit-face">{faceMatch[1]}</span>}
            </button>
            <div className="visit-signature" aria-hidden="true">seen you ✦</div>
          </div>
          {rows.length > 1 && <div className="visit-history">
            <button type="button" className="visit-history-toggle" aria-expanded={showHistory} onClick={() => {
              onExpand?.();
              setShowHistory(!showHistory);
            }}><ListMusic size={15} /> 以前的来访记录 <ChevronDown size={14} /></button>
            {showHistory && <div className="visit-scroll" tabIndex={0} aria-label="以前的来访记录">
              {rows.slice(1).map((row, index) => <button type="button" className="visit-track" key={row.eventId}
                style={{ '--track-index': Math.min(index, 8) }}
                aria-pressed={selectedId === row.eventId} onClick={() => { setSelectedId(row.eventId); setBlurred(false); }}>
                <span className="visit-track-mark" aria-hidden="true"><i /><i /><i /></span>
                <span className="visit-track-text">{row.reason}</span>
                <span className="visit-track-day">{localDay(row.createdAt) === day ? '今天' : '往日'}</span>
              </button>)}
              {selectedId && <button type="button" className="visit-history-toggle" onClick={() => { setSelectedId(null); setBlurred(false); }}>返回最近一次</button>}
            </div>}
          </div>}
        </div>
      )}
    </aside>
  );
}
