import React from 'react';
import { createRoot } from 'react-dom/client';
import VisitBannerView from '../src/apps/messages/visits/VisitBannerView';
import { localDay } from '../src/apps/messages/visits/visitPolicy';

const samples = [
  '还没睡吗？刚才想发消息，想了想又删掉了。 (｡･ω･｡)ﾉ♡',
  '想分享刚才看到的事，决定下次聊天再说。( ´•ᴗ• )',
  '想起了还没完成的约定，暂时没有发消息。',
];
const now = Date.now();
const rows = Array.from({ length: 30 }, (_, index) => ({
  eventId: String(index), createdAt: now - index * 3 * 3600000, reason: samples[index % samples.length],
}));

function Preview() {
  return <div className="preview">
    <header>聊天窗 · 模拟预览</header>
    <main>
      <p className="sample">今天过得怎么样？</p>
      <p className="sample">晚一点再聊。</p>
      <VisitBannerView rows={rows} count={rows.filter(row => localDay(row.createdAt) === localDay()).length} day={localDay()} />
    </main>
    <footer><input placeholder="消息输入框" aria-label="模拟消息输入框" /></footer>
  </div>;
}
createRoot(document.getElementById('root')).render(<Preview />);
