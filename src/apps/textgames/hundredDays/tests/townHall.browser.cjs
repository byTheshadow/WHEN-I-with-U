// Isolated Chrome profile and synthetic IndexedDB data. No real API requests.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const delay = ms => new Promise(r => setTimeout(r, ms));

async function boot(seed) {
  window.__vite_plugin_react_preamble_installed__ = true;
  window.$RefreshReg$ = () => {};
  window.$RefreshSig$ = () => x => x;
  const base = '/WHEN-I-with-U/';
  const hallPath = base + 'src/apps/textgames/TextGameHallApp.jsx';
  const source = await (await fetch(hallPath)).text();
  const reactPath = source.match(/from "([^"]+react[.]js[?]v=[^"]+)"/)[1];
  const React = (await import(reactPath)).default;
  const dom = await import(base + 'node_modules/.vite/deps/react-dom_client.js?v=' + reactPath.split('=')[1]);
  const db = (await import(base + 'src/db/index.js')).default;
  await db.open();
  if (seed) {
    await db.characters.bulkPut([{ id: 91001, name: '搭档甲', bio: '喜欢读书' }, { id: 91002, name: '搭档乙' }]);
    await db.chats.bulkPut([{ id: 91001, characterId: 91001, title: '甲聊天' }, { id: 91002, characterId: 91002, title: '乙聊天' }, { id: 91003, characterId: 91001, title: '甲的另一聊天' }]);
    await db.settings.put({ key: 'apiConfig', value: { baseUrl: 'https://town-mock.invalid/v1', apiKey: 'mock-only', model: 'mock' } });
  }
  const original = window.fetch.bind(window);
  window.requests = [];
  window.fetch = (url, options) => {
    if (!String(url).startsWith('https://town-mock.invalid/')) return original(url, options);
    return new Promise((resolve, reject) => {
      const entry = {
        reply: content => resolve(new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 })),
        fail: () => reject(new Error('模拟网络失败')),
      };
      window.requests.push(entry);
      options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    });
  };
  const Hall = (await import(hallPath)).default;
  document.body.innerHTML = '<div id="check"></div>';
  (dom.createRoot || dom.default.createRoot)(document.querySelector('#check')).render(React.createElement(Hall, { onBackHub() {} }));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const until = async fn => {
    for (let i = 0; i < 150; i++) { const result = fn(); if (result) return result; await sleep(100); }
    throw Error('等待超时 ' + document.body.innerText.slice(-500));
  };
  const button = text => [...document.querySelectorAll('button')].find(b => b.innerText.split(/\s+/).join('').includes(text.split(/\s+/).join('')) && !b.disabled);
  const click = async text => { try { (await until(() => button(text))).click(); } catch (error) { throw Error('按钮 ' + text + '：' + error.message); } };
  const request = async count => { await until(() => window.requests.length >= count); return window.requests[count - 1]; };
  await click('一百天的小镇');
  await click('搭档甲继续');
  await click('甲聊天#91001');
  return { db, until, click, request, button };
}

async function first() {
  const { until, click, request, button } = await boot(true);
  await click('开一座新镇');
  const input = await until(() => document.querySelector('.town-app input'));
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '测试湖岸');
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await click('开始百日');
  await click('建造');
  await click('确认行动');
  const generate = await until(() => button('请 Char 提出行动'));
  generate.click(); generate.click();
  (await request(1)).reply('{"actionId":"discuss:town","line":"先聊一聊。"}');
  await until(() => document.body.innerText.includes('先聊一聊。'));
  await click('重新生成');
  (await request(2)).reply('not json');
  await until(() => document.body.innerText.includes('格式无效'));
  if (!document.body.innerText.includes('先聊一聊。')) throw Error('失败丢失候选');
  const timer = window.setTimeout.bind(window);
  window.setTimeout = (fn, ms, ...args) => timer(fn, ms === 45000 ? 500 : ms, ...args);
  await click('重新生成');
  await request(3);
  await until(() => document.body.innerText.includes('请求超时'));
  window.setTimeout = timer;
  if (!document.body.innerText.includes('先聊一聊。')) throw Error('超时丢失候选');
  await click('重新生成');
  const canceled = await request(4);
  await click('取消生成');
  await click('重新生成');
  (await request(5)).reply('{"actionId":"explore:book","line":"去看看书店。"}');
  canceled.reply('{"actionId":"discuss:town","line":"过期结果"}');
  await until(() => document.body.innerText.includes('去看看书店。'));
  if (document.body.innerText.includes('过期结果')) throw Error('旧响应覆盖');
  return '候选已保存，准备刷新';
}

async function second() {
  const { db, until, click, request } = await boot(false);
  await click('测试湖岸第 10 天');
  await until(() => document.body.innerText.includes('去看看书店。'));
  const base = '/WHEN-I-with-U/src/apps/textgames/hundredDays/';
  const store = await import(base + 'townStorage.js');
  const current = (await store.listTowns(91001, 91001))[0];
  let release;
  const held = store.withTownDraftLease(current.id, current.turn, 'action', new AbortController().signal,
    () => new Promise(r => { release = r; }));
  await until(() => release);
  let rejected = false;
  try { await store.withTownDraftLease(current.id, current.turn, 'action', new AbortController().signal, async () => {}); }
  catch { rejected = true; }
  release(); await held;
  if (!rejected) throw Error('跨窗口请求未互斥');
  await click('确认行动');
  await until(() => document.body.innerText.includes('第 15 天'));
  const engine = await import(base + 'townEngine.js');
  const towns = await store.listTowns(91001, 91001);
  if (towns[0].turn !== 3 || towns[0].choices.length !== 2) throw Error('重复推进');
  const sameChat = await store.startTown({ name: '甲的另一局', characterId: 91001, chatId: 91001 });
  const otherChat = await store.startTown({ name: '甲的另一窗', characterId: 91001, chatId: 91003 });
  if ((await store.listTowns(91001, 91001)).length !== 2 ||
      (await store.listTowns(91003, 91001))[0].id !== otherChat.id || sameChat.id === towns[0].id) throw Error('分局串台');
  const other = await store.startTown({ name: '乙的小镇', characterId: 91002, chatId: 91002 });
  if ((await store.listTowns(91001, 91001)).some(w => w.id === other.id) ||
      (await store.listTowns(91002, 91002)).length !== 1) throw Error('分局串台');
  // Advance the remaining turns with isolated deterministic actions.
  let world = towns[0];
  for (let turn = 3; turn <= 20; turn++) {
    if (engine.actorFor(world) === 'char') {
      const signal = new AbortController().signal;
      const record = await store.withTownDraftLease(world.id, turn, 'action', signal, owner =>
        store.saveTownDraft(world.id, turn, 'action', { actionId: 'discuss:town', line: '一起商议。' }, signal, owner));
      world = await store.confirmTownAction(world.id, turn, record.version);
    } else world = await store.commitTown(world.id, turn, { actor: 'user', actionId: 'discuss:town' });
  }
  if (world.phase !== 'finished' || world.choices.length !== 20) throw Error('结算失败');
  // Reopen the finished save through the hall.
  await click('保存并返回档案');
  await click('测试湖岸查看镇志');
  await click('打开我们的小镇志');
  await click('请 Char 写后记');
  (await request(1)).reply('{"epilogue":"第一版后记。"}');
  await until(() => document.body.innerText.includes('第一版后记。'));
  await click('重新生成');
  (await request(2)).fail();
  await until(() => document.body.innerText.includes('模拟网络失败'));
  if (!document.body.innerText.includes('第一版后记。')) throw Error('后记丢失');
  await click('重新生成');
  (await request(3)).reply('{"epilogue":"第二版后记。"}');
  await until(() => document.body.innerText.includes('第二版后记。'));
  await click('确认后记');
  await until(() => document.body.innerText.includes('重新生成'));
  await click('重新生成');
  (await request(4)).reply('{"epilogue":"确认前的新后记。"}');
  await until(() => document.body.innerText.includes('确认前的新后记。'));
  await click('确认后记');
  await until(() => document.body.innerText.includes('重新生成'));
  await until(() => !document.querySelector('.town-draft-preview'));
  const confirmed = await store.getTown(world.id);
  const exportA = await store.finalizeTownEpilogue(world.id, confirmed.epilogue);
  const exportB = await store.finalizeTownEpilogue(world.id, confirmed.epilogue);
  const failedExport = await store.finishTownExport(world.id, exportA.token, confirmed.epilogue, false);
  if (!failedExport.epilogueFinalized) throw Error('另一窗口导出锁丢失');
  const successfulExport = await store.finishTownExport(world.id, exportB.token, confirmed.epilogue, true);
  if (!successfulExport.epilogueFinalized) throw Error('成功导出未锁定');
  let downloaded = false;
  const original = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { downloaded = this.download.endsWith('.png'); };
  await click('导出长图');
  await until(() => downloaded);
  HTMLAnchorElement.prototype.click = original;
  await click('写回聊天窗');
  await until(() => document.body.innerText.includes('已写回聊天窗'));
  await store.writeTownResult(world.id);
  let locked = false;
  try { await store.withTownDraftLease(world.id, 20, 'epilogue', new AbortController().signal, async () => {}); } catch { locked = true; }
  if (!locked) throw Error('写回后仍可修改后记');
  const messages = await db.messages.where('chatId').equals(91001).filter(m => m.metadata?.townSessionId === world.id).toArray();
  if (messages.length !== 1 || !messages[0].metadata.contextNote.includes('确认前的新后记。')) throw Error('摘要重复或版本错误');
  await click('返回地图');
  await click('保存并返回档案');
  await until(() => document.body.innerText.includes('小镇档案'));
  await until(() => !document.querySelector('.town-back').disabled);
  document.querySelector('.town-back').click();
  await until(() => document.body.innerText.includes('甲聊天'));
  document.querySelector('.town-back').click();
  await click('搭档乙');
  await click('乙聊天#91002');
  await until(() => document.body.innerText.includes('乙的小镇'));
  if (document.body.innerText.includes('测试湖岸')) throw Error('角色档案串台');
  return '刷新恢复、轮流行动、重生成、跨窗口互斥、角色隔离、结算、长图与摘要去重通过';
}

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'town-browser-test-'));
  const chrome = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const port = 19437;
  const proc = spawn(chrome, ['--headless', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + port, '--user-data-dir=' + profile], { stdio: 'ignore', windowsHide: true });
  try {
    let tabs;
    for (let i = 0; i < 100; i++) {
      try { tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json(); break; }
      catch { await delay(200); }
    }
    if (!tabs) throw Error('Chrome 启动失败');
    const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0;
    const pending = new Map();
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
    const call = (method, params = {}) => new Promise(r => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const evaluate = async expression => {
      const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: 120000 });
      if (result.result?.exceptionDetails) throw Error(result.result.exceptionDetails.exception?.description || '浏览器执行失败');
      return result.result?.result?.value;
    };
    // The two phases share IndexedDB across a real page reload.
    await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await call('Page.navigate', { url: (process.env.TOWN_TEST_URL || 'http://127.0.0.1:5199/WHEN-I-with-U/') + 'fiction-summary-reference.html' });
    await delay(1000);
    const prelude = 'const boot = ' + boot.toString() + ';';
    console.log(await evaluate('(async()=>{' + prelude + 'return await (' + first.toString() + ')()})()'));
    await call('Page.reload'); await delay(1500);
    console.log(await evaluate('(async()=>{' + prelude + 'return await (' + second.toString() + ')()})()'));
    ws.close();
  } finally { proc.kill(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
