import React from 'react';
import { BookOpen } from 'lucide-react';

// 页边注退出阅读时发来的阅读记录。更新旧卡片或另发新卡片均由用户选择。
export const ReadingSummaryCard = ({ message }) => {
  const metadata = message?.metadata || {};
  const bookTitle = metadata.bookTitle || '未命名书籍';
  const chapterTitle = metadata?.chapterTitle || '';
  const minutes = Math.max(0, Math.round(metadata?.minutes) || 0);
  const chaptersRead = Math.max(0, metadata?.chaptersRead || 0);
  const newAnnotations = Math.max(0, metadata?.newAnnotations || 0);
  const newComments = Math.max(0, metadata?.newComments || 0);
  const percent = Math.max(0, Math.min(100, Math.round(metadata?.percent) || 0));
  const recap = metadata?.recap || '';

  const stats = [
    { value: minutes, label: '分钟' },
    { value: chaptersRead, label: '节' },
    { value: newAnnotations, label: '条批注' },
    { value: newComments, label: '条留言' },
  ];

  return (
    <div className="my-3 flex w-full justify-end">
      <article
        className="w-[88%] max-w-[330px] rounded-2xl border p-4 shadow-sm"
        style={{ background: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--text-main)' }}
        aria-label="阅读摘要"
      >
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-color)' }}>
          <BookOpen size={15} strokeWidth={1.8} aria-hidden="true" />
          <span>阅读手记</span>
        </div>
        <div className="mt-3 break-words font-semibold">《{bookTitle}》</div>
        {chapterTitle && <div className="mt-1 break-words text-xs" style={{ color: 'var(--text-sub)' }}>{chapterTitle}</div>}
        <div className="mt-3 grid grid-cols-4 gap-1 border-t pt-3 text-center" style={{ borderColor: 'var(--card-border)' }}>
          {stats.map((item) => (
            <div key={item.label} className="min-w-0">
              <div className="text-base font-semibold tabular-nums">{item.value}</div>
              <div className="text-[11px]" style={{ color: 'var(--text-sub)' }}>{item.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-xs" style={{ color: 'var(--text-sub)' }}>当前阅读进度 {percent}%</div>
        {recap && <p className="mb-0 mt-3 whitespace-pre-wrap break-words text-[13px] leading-6">{recap}</p>}
      </article>
    </div>
  );
};

export default ReadingSummaryCard;
