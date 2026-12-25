import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const fixture = `
export const getAllStickers = async () => [{id:1,name:'测试图片',url:'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="48" height="48"%3E%3Crect width="48" height="48" fill="gray"/%3E%3C/svg%3E'}];
export const addCustomSticker = async () => {};
export const batchAddCustomStickers = async () => ({added:[]});
export const deleteSticker = async () => {};
export const setStickerFavorite = async () => {};
`;
const server = await createServer({
  configFile:false, optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','lucide-react']}, plugins:[{
    name:'kaomoji-test-sticker-fixture', enforce:'pre',
    resolveId(source, importer) {
      if (source.endsWith('/services/stickerService') && importer?.includes('StickerPickerModal')) return 'virtual:kaomoji-fixture';
    },
    load(id) { if (id === 'virtual:kaomoji-fixture') return fixture; }
  }, (await import('@vitejs/plugin-react')).default()],
  server:{host:'127.0.0.1',port:5198,strictPort:true}
});
await server.listen();
const profile = await mkdtemp(join(tmpdir(),'kaomoji-edge-'));
const edge = spawn(process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ['--headless','--disable-extensions','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port=9229','--user-data-dir='+profile,'about:blank'],
  {stdio:'ignore',windowsHide:true});
const delay = ms => new Promise(r => setTimeout(r,ms));
let ws;
try {
  let pages;
  for(let i=0;i<100;i++){try{pages=await (await fetch('http://127.0.0.1:9229/json/list')).json(); pages=pages.filter(p=>p.type==='page' && p.url==='about:blank'); if(pages[0])break;}catch{} await delay(100);}
  if(!pages?.[0]) throw Error('Edge debugging endpoint unavailable');
  ws = new WebSocket(pages[0].webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let seq=0; const pending=new Map();
  ws.onmessage=e=>{const msg=JSON.parse(e.data);if(msg.id && pending.has(msg.id)){const [r,j]=pending.get(msg.id);pending.delete(msg.id);msg.error?j(Error(msg.error.message)):r(msg.result);}};
  const send=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const wait=async expression=>{for(let i=0;i<100;i++){try { if(await evaluate(expression))return; } catch {}await delay(100);}throw Error('Timed out: '+expression+' PAGE '+await evaluate('location.href + String(document.body?.innerText)'));};
  const click=async label=>{await wait("Array.from(document.querySelectorAll('button')).some(b=>b.textContent.trim()==="+JSON.stringify(label)+")");await evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==="+JSON.stringify(label)+").click()");};
  const out=process.argv[2] || 'tests/kaomoji-screenshots';
  await mkdir(out,{recursive:true});
  for(const width of [320,390]) for(const theme of ['mono-mist','obsidian-dark']){
    await send('Emulation.setDeviceMetricsOverride',{width,height:740,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:'http://127.0.0.1:5198/tests/kaomoji-browser.html?theme='+theme});
    await wait("!!document.querySelector('textarea[aria-label=草稿]')");
    await evaluate("localStorage.removeItem('when-i-with-u:kaomoji:v1')");
    await click('打开表情'); await click('颜文字');
    await wait("!!document.querySelector('dialog[open]')");
    const checkLayout=async()=>{
      const box=await evaluate("(() => {const d=document.querySelector('dialog'),r=d.getBoundingClientRect(),f=d.querySelector('footer').getBoundingClientRect(),s=d.querySelector('.ka-scroll');return {x:r.x,y:r.y,w:r.width,h:r.height,fw:innerWidth,fh:innerHeight,b:f.bottom,sw:s.scrollWidth,cw:s.clientWidth}})()");
      assert.ok(box.x>=10 && Math.abs(box.x+box.w/2-box.fw/2)<2 && box.y>=0 && box.b<=box.fh+1 && box.sw<=box.cw+1,JSON.stringify(box));
    };
    await checkLayout();
    const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png'});await writeFile(join(out,name+'-'+width+'-'+theme+'.png'),Buffer.from(s.data,'base64'));};
    await shot('collection');
    await click('制作'); await wait("!!document.querySelector('.ka-preview')");
    await checkLayout(); await shot('workshop');
    if(width===390 && theme==='mono-mist'){
      await evaluate("document.querySelector('.ka-editor input').focus()");
      await send('Emulation.setDeviceMetricsOverride',{width,height:420,deviceScaleFactor:1,mobile:true});
      await delay(200); await checkLayout(); await shot('keyboard-simulated');
      await send('Emulation.setDeviceMetricsOverride',{width,height:740,deviceScaleFactor:1,mobile:true});
      await delay(150);
    }
    await wait("!!document.querySelector('.ka-mood-petals')");
    await evaluate("document.querySelector('.ka-mood-petals [data-mood=委屈]').click()");
    await wait("document.querySelector('.ka-stage .ka-mood-tag')?.textContent.includes('委屈')");
    await evaluate("document.querySelector('.ka-mood-petals [data-mood=开心]').click()");
    await wait("!!document.querySelector('.ka-chain .ka-bead')");
    const beforeOrder=await evaluate("document.querySelector('.ka-preview').textContent");
    await evaluate("document.querySelector('[aria-label=向前移动]').click()");
    await wait("document.querySelector('.ka-preview').textContent !== "+JSON.stringify(beforeOrder));
    await evaluate("document.querySelector('[aria-label=向后移动]').click()");
    await wait("document.querySelector('.ka-preview').textContent === "+JSON.stringify(beforeOrder));
    assert.ok(await evaluate("!!document.querySelector('.ka-plaque input')"));
    await evaluate("document.querySelector('[aria-label=\"选择排列部件：右眼\"]').click()");
    await wait("document.querySelector('[aria-label=\"选择排列部件：右眼\"]').getAttribute('aria-pressed') === 'true'");
    await evaluate("document.querySelector('[aria-label=\"选择排列部件：左眼\"]').click()");
    await wait("document.querySelector('[aria-label=\"选择排列部件：左眼\"]').getAttribute('aria-pressed') === 'true'");
    await click('锁定');
    const before=await evaluate("document.querySelector('.ka-editor input').value");
    await click('随机重捏');
    assert.equal(await evaluate("document.querySelector('.ka-editor input').value"),before);
    assert.equal(await evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('单独重捏')).disabled"),true);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await wait("document.body.textContent.includes('放弃未保存的修改？')");
    await click('继续编辑');
    await wait("!!document.querySelector('dialog[open] .ka-preview')");
    await delay(100);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:2,y:2,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:2,y:2,button:'left',clickCount:1});
    await wait("document.body.textContent.includes('放弃未保存的修改？')");
    await click('继续编辑');
    await evaluate(`(() => {const el=document.querySelector('.ka-editor input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,' é ');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await evaluate(`(() => {const el=document.querySelector('input[placeholder="给作品起个名字"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'测试作品');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await click('保存'); await wait("document.body.textContent.includes('测试作品')");
    await click('制作'); await wait("!!document.querySelector('.ka-preview')");
    await click('随机重捏'); await click('取消');
    await wait("document.body.textContent.includes('放弃未保存的修改？')");
    await click('放弃修改'); await wait("!!document.querySelector('.ka-collection')");
    await evaluate("Array.from(document.querySelectorAll('.ka-tile')).find(e=>e.textContent.includes('测试作品')).querySelector('[aria-label=收藏]').click()");
    await send('Page.reload'); await wait("!!document.querySelector('textarea[aria-label=草稿]')");
    await evaluate("document.querySelector('textarea[aria-label=草稿]').setSelectionRange(1,3)");
    await click('打开表情'); await click('颜文字'); await wait("!!document.querySelector('dialog[open]')");
    await click('收藏'); await wait("document.querySelector('.ka-grid')?.textContent.includes('测试作品')");
    await evaluate("Array.from(document.querySelectorAll('.ka-tile')).find(e=>e.textContent.includes('测试作品')).querySelector('.ka-select').click()");
    const draft=await evaluate("document.querySelector('textarea[aria-label=草稿]').value");
    assert.ok(draft.startsWith('你') && draft.endsWith('世界') && draft.includes(' é '),draft);
    await click('打开表情'); await click('颜文字'); await wait("!!document.querySelector('dialog[open]')");
    await click('最近使用'); await wait("document.querySelector('.ka-grid')?.textContent.includes('测试作品')");
    await evaluate("document.querySelector('[aria-label=返回表情面板]').click()");
    await click('表情包'); await wait("!!document.querySelector('img[alt=测试图片]')");
    await evaluate("document.querySelector('img[alt=测试图片]').parentElement.click()");
    assert.equal(await evaluate('window.imageSelected'),true);
    await click('切换聊天');
    assert.equal(await evaluate("document.querySelector('textarea[aria-label=草稿]').value"),'');
  }

  console.log('PASS browser picker, locks, Unicode, persistence, selection, image callback and chat switch; screenshots: '+out);
} finally {ws?.close();edge.kill();await server.close();}
