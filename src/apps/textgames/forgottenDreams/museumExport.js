import { collectionSummary } from './museumEngine.js';
export function exportMuseumCard(game, full = false) {
  if (!game.confirmed || !game.poem) throw new Error('请先确认诗歌。');
  const canvas = document.createElement('canvas');
  canvas.width = 1200; canvas.height = full ? 1600 : 1200;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 1200, canvas.height);
  gradient.addColorStop(0, '#33335c'); gradient.addColorStop(1, '#11152c');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#a79ce4'; ctx.lineWidth = 2; ctx.strokeRect(44, 44, 1112, canvas.height - 88);
  ctx.textAlign = 'center'; ctx.fillStyle = '#c5b9ff'; ctx.font = '24px sans-serif';
  ctx.fillText('THE MUSEUM OF FORGOTTEN DREAMS', 600, 125);
  ctx.fillStyle = '#f1edff'; ctx.font = 'bold 52px serif'; ctx.fillText('我们的梦境收藏册', 600, 220);
  ctx.font = '42px serif'; game.poem.forEach((line, i) => ctx.fillText(line, 600, 360 + i * 85, 1020));
  if (full) {
    ctx.textAlign = 'left'; ctx.font = '30px sans-serif';
    collectionSummary(game).forEach((hall, i) => {
      ctx.fillStyle = '#c5b9ff'; ctx.fillText(hall.title, 110, 810 + i * 220);
      ctx.fillStyle = '#f1edff'; ctx.font = '26px sans-serif';
      ctx.fillText(hall.items.map(x => x.name).join('、') || '留有空缺', 110, 870 + i * 220, 980);
      ctx.font = '30px sans-serif';
    });
  }
  const a = document.createElement('a'); a.download = full ? '梦境收藏册.png' : '梦境诗卡.png';
  a.href = canvas.toDataURL('image/png'); a.click();
}
