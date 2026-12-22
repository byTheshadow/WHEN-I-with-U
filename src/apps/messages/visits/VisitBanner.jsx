import React, { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { cleanChatVisits, localDay, readVisits } from './visitService';
import VisitBannerView from './VisitBannerView';

export default function VisitBanner({ chatId, onExpand }) {
  const [data, setData] = useState({ rows: [], count: 0 });
  const [day, setDay] = useState(() => localDay());

  useEffect(() => {
    setData({ rows: [], count: 0 });
    if (chatId == null) return undefined;
    void cleanChatVisits(chatId).catch(error => console.warn('[visits] 清理失败', error));
    const subscription = liveQuery(() => readVisits(chatId)).subscribe({
      next: setData,
      error: error => console.warn('[visits] 读取失败', error),
    });
    return () => subscription.unsubscribe();
  }, [chatId, day]);

  useEffect(() => {
    let timer;
    const refreshDay = () => {
      setDay(localDay());
      clearTimeout(timer);
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      timer = setTimeout(refreshDay, Math.max(1000, next.getTime() - Date.now()));
    };
    refreshDay();
    window.addEventListener('focus', refreshDay);
    document.addEventListener('visibilitychange', refreshDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refreshDay);
      document.removeEventListener('visibilitychange', refreshDay);
    };
  }, []);

  return <VisitBannerView key={chatId} rows={data.rows} count={data.count} day={day} onExpand={onExpand} />;
}
