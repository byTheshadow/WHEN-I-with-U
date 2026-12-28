import { spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const profile = await mkdtemp(path.join(tmpdir(), 'word-isle-browser-'));
const exe = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser = spawn(exe, ['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check',
  '--disable-background-networking','--disable-component-update','--disable-sync','--remote-debugging-port=0',
  '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
try {
  let port;
  for (let i = 0; i < 150; i++) {
    try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await sleep(100); }
  }
  if (!port) throw new Error('独立浏览器启动失败');
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = e => {
    const m = JSON.parse(e.data), p = pending.get(m.id);
    if (p) { pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  const wait = async expression => {
    for (let i = 0; i < 200; i++) { try { if (await evaluate(expression)) return; } catch {} await sleep(100); }
    throw new Error('等待超时 ' + expression);
  };
  const base = 'http://127.0.0.1:5197/WHEN-I-with-U/src/apps/textgames/wordIsle/tests/';
  await send('Page.enable'); await send('Runtime.enable');
  await mkdir(path.join(here, 'screenshots'), { recursive: true });
  for (const [width, height] of [[1280,900],[320,760],[390,844]]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: base + 'showcase.html' });
    await wait("!!document.querySelector('.wi-paper .wi-tile')");
    const dimensions = await evaluate("({width:innerWidth,client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,rows:document.querySelectorAll('.wi-row .wi-tile').length})");
    if (dimensions.scroll > dimensions.client) throw new Error('横向溢出 ' + JSON.stringify(dimensions));
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(path.join(here, 'screenshots', 'headless-night-' + width + '.png'), Buffer.from(shot.data, 'base64'));
    console.log('视口', width, dimensions);
  }
  await send('Page.navigate', { url: base + 'hall.html' });
  const has = text => "[...document.querySelectorAll('button')].some(b=>b.textContent.includes(" + JSON.stringify(text) + "))";
  const click = async text => {
    await wait(has(text));
    await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes(" + JSON.stringify(text) + ")).click()");
  };
  const tile = async () => {
    await wait("!!document.querySelector('.wi-chip .wi-tile')");
    await evaluate("document.querySelector('.wi-chip .wi-tile').click()");
  };
  await click('词屿'); await click('测试搭档 · 测试诗笺'); await click('铺开诗笺');
  const typeTitle = async value => {
    await wait("!!document.querySelector('.wi-title input')");
    await evaluate("(()=>{const el=document.querySelector('.wi-title input'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el," + JSON.stringify(value) + "); el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  };
  await typeTitle('夜潮测试');
  await evaluate("document.querySelector('[aria-label=\"返回词屿封面\"]').click()");
  await click('测试搭档 · 测试诗笺');
  await wait("document.querySelector('.wi-title input')?.value==='夜潮测试'");
  console.log('立即离开诗题保存通过');  await click('开启共作'); await wait(has('确认我的这一行')); await tile();
  await wait("document.querySelectorAll('.wi-row .wi-tile').length===1");
  await click('确认我的这一行');
  await wait("!!document.querySelector('.wi-co')");
  await typeTitle('夜潮共作');  await evaluate("window.__wordIsleMock={calls:0,delay:700}");
  await click('邀请 TA 写下一行'); await click('取消请求');
  await sleep(850);
  if (await evaluate("!!document.querySelector('.wi-preview')")) throw new Error('取消后出现过期预览');
  await evaluate("window.__wordIsleMock={calls:0,invalid:true}");
  await click('邀请 TA 写下一行');
  await wait("!!document.querySelector('[role=alert]')");
  await evaluate("window.__wordIsleMock={calls:0}");
  await click('邀请 TA 写下一行'); await wait("!!document.querySelector('.wi-preview')");
  await evaluate("window.__wordIsleMock.fail=true");
  await click('重新邀请');
  await wait("!!document.querySelector('[role=alert]')");
  if (!(await evaluate("!!document.querySelector('.wi-preview')"))) throw new Error('失败丢失旧预览');
  await evaluate("window.__wordIsleMock.fail=false");
  await click('重新邀请'); await wait("!document.querySelector('[role=alert]') && !!document.querySelector('.wi-preview')");
  await click('确认这一行');
  await wait("document.querySelectorAll('.wi-row .wi-tile').length===4");
  await tile(); await wait("document.querySelectorAll('.wi-row .wi-tile').length===5");
  await click('确认我的这一行'); await click('邀请 TA 写下一行');
  await wait("!!document.querySelector('.wi-preview')"); await click('确认这一行');
  await wait("document.querySelectorAll('.wi-row .wi-tile').length===8");
  await click('完成并收藏');
  await wait("!!document.querySelector('.wi-finish button')");
  await evaluate("window.confirm=()=>true");
  await click('回传聊天'); await wait(has('已回传'));
  console.log('大厅共作通过，覆盖取消、非法 ID、失败保留预览、重试、确认与回传');
  await send('Page.navigate', { url: base + 'integration.html' });
  await wait("document.querySelector('#result') && document.querySelector('#result').textContent !== '运行中'");
  const result = await evaluate("document.querySelector('#result').textContent");
  console.log(result);
  if (result.includes('失败')) throw new Error('集成测试失败');
} finally {
  ws?.close(); browser.kill();
}
