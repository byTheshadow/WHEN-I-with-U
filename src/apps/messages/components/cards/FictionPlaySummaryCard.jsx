import React from 'react';
import { BookMarked } from 'lucide-react';

// 用户从互动文游主动分享的故事手记，保留为一条普通聊天记录。
const FictionPlaySummaryCard = ({ message }) => {
  const meta = message?.metadata || {};
  const title = meta.storyTitle || '未命名故事';
  const from = Number(meta.from) || 1;
  const to = Number(meta.to) || from;
  const range = from === to ? `第 ${from} 段` : `第 ${from}-${to} 段`;
  const summary = meta.summary || message?.content || '';

  return (
    <div className="my-3 flex w-full justify-end">
      <article
        className="w-[88%] max-w-[330px] rounded-2xl border p-4 shadow-sm"
        style={{
          background: 'var(--card-bg)',
          borderColor: 'var(--card-border)',
          color: 'var(--text-main)',
        }}
        aria-label="互动文游摘要"
      >
        <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-color)' }}>
          <BookMarked size={15} strokeWidth={1.8} aria-hidden="true" />
          <span>文游手记</span>
        </div>
        <div className="mt-3 break-words font-semibold">《{title}》</div>
        <div className="mt-1 text-xs" style={{ color: 'var(--text-sub)' }}>{range} · 用户分享的虚构故事</div>
        <p className="mb-0 mt-3 whitespace-pre-wrap break-words text-[13px] leading-6">{summary}</p>
      </article>
    </div>
  );
};

export default FictionPlaySummaryCard;
