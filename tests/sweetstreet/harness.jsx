import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { toPng } from 'html-to-image';
import SweetPlayApp from '../../src/apps/sweetstreet/SweetPlayApp';
import { DecoIcon } from '../../src/apps/sweetstreet/SweetPlayArt';
import { SWEET_DECO_IMAGES } from '../../src/apps/sweetstreet/sweetStreetData';
import { SWEET_RECIPES, SWEET_INGREDIENTS, SWEET_DECORATIONS } from '../../src/apps/sweetstreet/sweetPlayData';

const root = createRoot(document.getElementById('game'));
const controls = document.getElementById('controls');
controls.style.cssText = 'position:fixed;right:8px;top:8px;z-index:1000;background:white;color:#30251e;padding:8px;max-width:200px;font:13px sans-serif;border:1px solid #cbb';
controls.innerHTML = '<button id="verify">运行五种配方验收</button><pre id="log" style="white-space:pre-wrap"></pre>';
const log = (message) => { document.getElementById('log').textContent += message + '\n'; };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wait = async (fn, label, timeout = 18000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const result = fn();
    if (result) return result;
    await sleep(40);
  }
  throw new Error('等待超时 ' + label);
};
const find = (selector, label) => [...document.querySelectorAll(selector)]
  .find((el) => el.textContent.trim().includes(label));
const click = async (selector, label) => (await wait(() => find(selector, label), label)).click();
const active = '.sp-scene.is-on ';
const pointer = (el, type) => el.dispatchEvent(new PointerEvent(type, {
  bubbles: true, pointerId: 42, pointerType: 'mouse', button: 0,
}));
const originalTimeout = window.setTimeout.bind(window);
const originalInterval = window.setInterval.bind(window);
window.setInterval = (fn, delay, ...args) => originalInterval(() => {
  if (!window.sweetCaptureInProgress) fn(...args);
}, delay);
window.setTimeout = (fn, delay, ...args) => {
  if (delay === 900 && window.holdSweetDecoration) {
    window.holdSweetDecoration = false;
    const fallback = originalTimeout(fn, 600000, ...args);
    window.releaseSweetDecoration = () => {
      clearTimeout(fallback);
      window.releaseSweetDecoration = null;
      fn(...args);
    };
    return fallback;
  }
  return originalTimeout(fn, delay, ...args);
};
async function capture(name) {
  const node = document.querySelector('.sp-root');
  const freeze = document.createElement('style');
  freeze.textContent = '.sp-root{width:min(440px,100vw)!important;right:auto!important;left:0!important}.sp-root .sp-cake-deco{animation:none!important;transform:translate(-50%,-50%)!important;opacity:1!important}.sp-root .sp-fx{animation:none!important;transform:translate(-50%,-50%)!important;opacity:1!important}';
  document.head.append(freeze);
  window.sweetCaptureInProgress = true;
  let data;
  try {
    await Promise.all([...node.querySelectorAll('img')].map((img) => img.decode()));
    data = await toPng(node, { backgroundColor: '#fff4f1', pixelRatio: 1, skipFonts: true,
      width: Math.min(440, window.innerWidth), height: window.innerHeight,
      style: { position: 'relative', inset: 'auto', margin: '0' } });
  } finally { freeze.remove(); window.sweetCaptureInProgress = false; }
  const blob = await (await fetch(data)).blob();
  const response = await fetch('/__sweet_capture__/' + name + '.png', { method: 'POST', body: blob });
  if (!response.ok) throw new Error('截图保存失败');
}
async function verifyFallback() {
  const host = document.createElement('div');
  host.hidden = true;
  document.body.append(host);
  const testRoot = createRoot(host);
  const original = SWEET_DECO_IMAGES.strawberry;
  try {
    SWEET_DECO_IMAGES.strawberry = '';
    flushSync(() => testRoot.render(<DecoIcon id="strawberry" />));
    if (!host.querySelector('svg')) throw new Error('空图兜底失败');
    SWEET_DECO_IMAGES.strawberry = '/__missing_sweet_test__.png';
    flushSync(() => testRoot.render(<DecoIcon id="strawberry" />));
    await wait(() => host.querySelector('svg'), '损坏图片兜底');
  } finally {
    SWEET_DECO_IMAGES.strawberry = original;
    testRoot.unmount();
    host.remove();
  }
}
async function verifyThemesAndImages() {
  await Promise.all(Object.values(SWEET_DECO_IMAGES).map(async (url) => {
    const image = new Image();
    image.src = url + '?check=' + Date.now();
    await image.decode();
    if (image.naturalWidth !== 256 || image.naturalHeight !== 256) throw new Error('图片尺寸异常');
  }));
  const rootNode = document.querySelector('.sp-root');
  const original = document.body.getAttribute('style');
  try {
    document.body.style.backgroundColor = '#fff';
    const light = getComputedStyle(rootNode).backgroundColor;
    document.body.style.backgroundColor = '#211e28';
    const dark = getComputedStyle(rootNode).backgroundColor;
    if (light !== dark || dark === 'rgba(0, 0, 0, 0)') throw new Error('主题背景异常');
  } finally {
    if (original === null) document.body.removeAttribute('style');
    else document.body.setAttribute('style', original);
  }
}
function mount(index) {
  flushSync(() => root.render(<SweetPlayApp key={index} companion={{ id: 1, hearts: 1000 }}
    shopState={{ star: 5, exp: 1000 }} onClose={() => {}} onDataChange={() => {}} />));
}
async function runRecipe(recipe, index) {
  Math.random = () => (index + 0.1) / SWEET_RECIPES.length;
  mount(index);
  await click('.sp-page button', '开始营业');
  await wait(() => document.querySelector(active + '.sp-cust'), '顾客进店');
  await click(active + '.sp-cust', '');
  await click('.sp-order-cake', recipe.name);
  for (const id of recipe.decorations) await click('.sp-order-deco', SWEET_DECORATIONS[id].name);
  await click('.sp-order button.primary', '送去后厨');
  await click('.sp-tabs .sp-tab', '后厨');
  const ticket = await wait(() => find(active + '.sp-ticket', recipe.name), '后厨单子');
  ticket.click();
  await click('.sp-job-head button', '单子列表');
  (await wait(() => find(active + '.sp-ticket', recipe.name), '返回单子列表')).click();
  for (const [i, id] of recipe.ingredients.entries()) {
    await click(active + '.sp-shelf-item', SWEET_INGREDIENTS[id].name);
    if (i === 0) {
      await wait(() => document.querySelector('.sp-job-head button')?.disabled, '制作中返回限制');
    }
  }
  await click(active + '.sp-job-body button.primary', '放进烤箱');
  await wait(() => parseFloat(document.querySelector(active + '.sp-zone-marker')?.style.left) >= 77, '烘焙进度');
  await click(active + '.sp-job-body button.primary', '停！');
  const hold = await wait(() => find(active + '.sp-hold', '按住灌奶油'), '打奶油');
  pointer(hold, 'pointerdown');
  await wait(() => parseFloat(document.querySelector(active + '.sp-zone-marker')?.style.left) >= 77, '奶油进度');
  pointer(hold, 'pointerup');
  await wait(() => document.querySelector(active + '.sp-shelf.is-tray'), '装饰步骤');
  await click(active + '.sp-shelf-item', SWEET_DECORATIONS[recipe.decorations[0]].name);
  window.holdSweetDecoration = true;
  await click(active + '.sp-shelf-item', SWEET_DECORATIONS[recipe.decorations[1]].name);
  await wait(() => window.releaseSweetDecoration, '保留装饰结果');
  const slots = [...document.querySelectorAll(active + '.sp-cake-deco')];
  if (slots.length !== 2) throw new Error('装饰槽数量错误');
  slots.forEach((slot, i) => {
    if (slot.style.left !== recipe.decoSlots[i].x + '%' || slot.style.top !== recipe.decoSlots[i].y + '%') throw new Error('坐标错误');
    if (slot.style.width !== '37px') throw new Error('装饰尺寸错误');
    if (!slot.querySelector('img')?.src.includes(recipe.decorations[i] + '.png')) throw new Error('装饰顺序错误');
  });
  await capture(recipe.id + '-decoration');
  window.releaseSweetDecoration();
  await wait(() => !document.querySelector(active + '.sp-job'), '制作完成');
  await click('.sp-tabs .sp-tab', '前台');
  await click(active + '.sp-cust.is-ready', '');
  await wait(() => document.querySelector('.sp-fx'), '出餐反馈');
  await capture(recipe.id + '-served');
  log(recipe.name + ' 通过');
}
document.getElementById('verify').onclick = async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  const random = Math.random;
  try {
    await verifyFallback();
    await verifyThemesAndImages();
    mount(-1);
    await click('.sp-page button', '开始营业');
    await click('.sp-hud button', '');
    await click('.sp-pause button', '继续营业');
    await click('.sp-hud button', '');
    await click('.sp-pause button', '放弃这局');
    await wait(() => document.querySelector('.sp-page'), '放弃返回开局');
    for (const [index, recipe] of SWEET_RECIPES.entries()) await runRecipe(recipe, index);
    log('五种配方完成');
  } catch (error) {
    log('失败 ' + error.message);
    window.releaseSweetDecoration?.();
  } finally {
    Math.random = random;
    button.disabled = false;
  }
};
mount(0);
