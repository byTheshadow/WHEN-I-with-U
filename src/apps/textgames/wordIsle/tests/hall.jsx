import React from 'react';
import { createRoot } from 'react-dom/client';
import db from '../../../../db/index.js';
import TextGameHallApp from '../../TextGameHallApp.jsx';
import '../../../../index.css';
if (location.hostname !== '127.0.0.1' || location.port !== '5197') throw new Error('仅允许隔离测试地址');
// This page uses a dedicated test origin. Only synthetic records are created.
await db.transaction('rw', db.characters, db.chats, db.settings, async () => {
  await db.characters.put({ id: 900001, name: '测试搭档', bio: '安静的诗歌共作者' });
  await db.chats.put({ id: 900001, characterId: 900001, title: '测试诗笺' });
  await db.settings.put({ key: 'apiConfig', value: { baseUrl: 'https://word-isle.invalid', apiKey: 'mock' } });
});
const originalFetch = window.fetch.bind(window);
window.fetch = async (url, options) => {
  if (String(url).startsWith('https://word-isle.invalid/')) {
    const mock = window.__wordIsleMock ||= { calls: 0 };
    mock.calls++;
    if (mock.delay) await new Promise(resolve => setTimeout(resolve, mock.delay));
    if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (mock.fail) return new Response('', { status: 500 });
    if (mock.invalid) return new Response(JSON.stringify({ choices: [{ message: { content: '["invalid"]' } }] }));
    const prompt = JSON.parse(JSON.parse(options.body).messages[1].content);
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(prompt.pool.slice(0, 3).map(t => t.id)) } }] }), { status: 200 });
  }
  return originalFetch(url, options);
};
createRoot(document.getElementById('root')).render(<TextGameHallApp onBackHub={() => {}}/>);
