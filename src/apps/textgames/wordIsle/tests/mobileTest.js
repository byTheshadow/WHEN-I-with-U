const sleep = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(frame, fn) {
  for (let i = 0; i < 150; i++) {
    const doc = frame.contentDocument;
    if (doc && fn(doc)) return doc;
    await sleep(100);
  }
  throw new Error('等待页面超时');
}
const button = (doc, text) => [...doc.querySelectorAll('button')].find(b => b.textContent.includes(text));
async function open(frame) {
  let doc = await waitFor(frame, d => button(d, '词屿'));
  button(doc, '词屿').click();
  doc = await waitFor(frame, d => button(d, '开始本地创作'));
  button(doc, '开始本地创作').click();
  doc = await waitFor(frame, d => button(d, '铺开诗笺') || d.querySelector('.wi-paper'));
  if (!doc.querySelector('.wi-paper')) button(doc, '铺开诗笺').click();
  return waitFor(frame, d => d.querySelector('.wi-paper'));
}
try {
  const a = document.getElementById('a'), b = document.getElementById('b');
  const doc = await open(a);
  for (let i = 0; i < 4; i++) {
    doc.querySelectorAll('.wi-row-number')[i].click();
    const tiles = [...doc.querySelectorAll('.wi-chip .wi-tile')];
    if (!tiles.length) throw new Error('词片不足');
    tiles[0].click();
    await sleep(180);
  }
  await open(b);
  const results = [a,b].map(f => {
    const d = f.contentDocument;
    return f.contentWindow.innerWidth + 'px ' + (d.documentElement.scrollWidth <= f.contentWindow.innerWidth ? '无横向溢出' : '横向溢出');
  });
  document.getElementById('result').textContent = results.join(' · ');
} catch (e) { document.getElementById('result').textContent = e.message; }
