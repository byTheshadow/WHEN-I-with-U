import { PLACES } from './townEngine';

const dataUrl = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});
const loadImage = src => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

export async function exportTownImage(world) {
  const source = document.querySelector('.town-chronicle-map .town-map');
  if (!source) throw new Error('地图尚未准备好。');
  const clone = source.cloneNode(true);
  clone.setAttribute('width', '780');
  clone.setAttribute('height', '620');
  await Promise.all([...clone.querySelectorAll('image')].map(async node => {
    const response = await fetch(node.getAttribute('href'));
    if (!response.ok) throw new Error('地图素材读取失败。');
    node.setAttribute('href', await dataUrl(await response.blob()));
  }));
  const svg = new XMLSerializer().serializeToString(clone);
  const map = await loadImage(await dataUrl(new Blob([svg], { type: 'image/svg+xml' })));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const width = 900, margin = 48;
  canvas.width = width;
  ctx.font = '25px Georgia, serif';
  const lines = [];
  const add = (text, size = 25, color = '#554434') => {
    ctx.font = size + 'px Georgia, serif';
    let line = '';
    for (const ch of String(text)) {
      if (ch === '\n' || ctx.measureText(line + ch).width > width - margin * 2) {
        lines.push({ text: line, size, color }); line = '';
        if (ch === '\n') continue;
      }
      line += ch;
    }
    if (line) lines.push({ text: line, size, color });
  };
  add('我们的小镇志', 38, '#97583d'); add(world.name, 48);
  const heading = lines.splice(0);
  add('留下的地点', 32, '#97583d');
  add(PLACES.filter(p => world.locations[p.id].status === 'complete').map(p => p.name).join('、') || '暂无');
  add('居民', 32, '#97583d'); add(world.residents.map(r => r.name).join('、') || '百日里没有记录居民来访。');
  add('重要事件', 32, '#97583d');
  world.events.forEach(e => { add('第 ' + e.turn * 5 + ' 天 · ' + e.title, 27); add(e.text, 23); });
  add('两人的贡献', 32, '#97583d');
  ['user','char'].forEach(actor => add((actor === 'user' ? 'User' : 'Char') + ' · ' + world.choices.filter(c => c.actor === actor).map(c => c.label).join('、')));
  add('留给未来的计划', 32, '#97583d'); add((world.futurePlans || []).map(p => p.name).join('、') || '暂无');
  add('Char 的后记', 32, '#97583d'); add(world.epilogue || '尚未撰写');
  const heightOf = rows => rows.reduce((sum, l) => sum + l.size * 1.65, 0);
  canvas.height = Math.ceil(margin * 3 + heightOf(heading) + 620 + heightOf(lines));
  ctx.fillStyle = '#f3e9d5'; ctx.fillRect(0, 0, width, canvas.height);
  let y = margin;
  const draw = rows => rows.forEach(l => {
    ctx.font = l.size + 'px Georgia, serif'; ctx.fillStyle = l.color;
    y += l.size; ctx.fillText(l.text, margin, y); y += l.size * .65;
  });
  draw(heading); y += 12; ctx.drawImage(map, margin, y, width - margin * 2, 620); y += 620 + 24;
  draw(lines);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('长图导出失败。');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = world.name + '-小镇志.png'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
