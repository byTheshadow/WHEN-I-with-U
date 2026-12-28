import React from 'react';
import { createRoot } from 'react-dom/client';
import TextGameHallApp from '../../TextGameHallApp.jsx';
import db from '../../../../db/index.js';
import { createIsle, addCustom, moveTile } from '../isleEngine.js';
import { loadWorkspace, saveWorkspace } from '../isleStore.js';
import '../../../../index.css';
if (location.hostname !== '127.0.0.1' || location.port !== '5197') throw new Error('仅允许隔离测试地址');
const id = 900004, char = 900004;
await db.characters.put({ id: char, name: '展示搭档' });
await db.chats.put({ id, characterId: char, title: '展示诗笺' });
if (!(await loadWorkspace(id, char))) {
  let s = createIsle('dream', 2026);
  const lines = [['月亮','躲进','窗台'], ['花','把','夜色','叠好'], ['一封信','等着','天亮'], ['风','在','茶杯里','停泊']];
  for (let i = 0; i < lines.length; i++) {
    for (const word of lines[i]) {
      s = addCustom(s, word);
      s = moveTile(s, s.tiles.at(-1).id, i);
    }
  }
  s = { ...s, title: '夜航' };
  await saveWorkspace(id, char, null, s);
}
createRoot(document.getElementById('root')).render(<TextGameHallApp onBackHub={() => {}}/>);
const click = async text => {
  for (let i = 0; i < 150; i++) {
    const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(text));
    if (b) { b.click(); return; }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('入口未出现 ' + text);
};
await click('词屿'); await click('展示搭档 · 展示诗笺');
