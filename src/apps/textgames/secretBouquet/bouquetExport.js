import { FLOWER_BY_ID, THEMES, CHAPTERS } from './bouquetData.js';
import { totals } from './bouquetEngine.js';

const loadImage = src => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('花束素材读取失败。'));
  image.src = src;
});
function paper(ctx, x, y, w, h) {
  ctx.fillStyle = '#e8dcc7'; ctx.strokeStyle = '#9e927c'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * .5, y + h); ctx.lineTo(x + w, y); ctx.lineTo(x + w * .78, y + h * .86); ctx.lineTo(x + w * .5, y + h); ctx.lineTo(x + w * .2, y + h * .84); ctx.closePath(); ctx.fill(); ctx.stroke();
}
async function drawBunch(ctx, ids, x, y, w, h, images) {
  paper(ctx, x, y + h * .48, w, h * .49);
  ids.forEach((id, i) => {
    ctx.save();
    ctx.translate(x + w * .5, y + h * .86);
    ctx.rotate((i - (ids.length - 1) / 2) * .19);
    const ih = h * .85, iw = ih * 2 / 3;
    ctx.drawImage(images[id], -iw / 2, -ih, iw, ih);
    ctx.restore();
  });
  ctx.fillStyle = '#e4d7bc';
  ctx.beginPath(); ctx.moveTo(x + w * .16, y + h * .63); ctx.lineTo(x + w * .5, y + h * .98); ctx.lineTo(x + w * .84, y + h * .63); ctx.lineTo(x + w * .5, y + h * .79); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#846d46'; ctx.beginPath(); ctx.ellipse(x + w * .5, y + h * .92, w * .09, h * .025, 0, 0, Math.PI * 2); ctx.stroke();
}
export async function exportBouquet(game) {
  const ids = [...new Set(game.chapters.flatMap(c => [...c.flowers.user, ...c.flowers.char]))];
  const images = Object.fromEntries(await Promise.all(ids.map(async id => [id, await loadImage(FLOWER_BY_ID[id].image)])));
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 1450;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f5ead4'; ctx.fillRect(0, 0, 1200, 1450);
  ctx.strokeStyle = '#60704b'; ctx.lineWidth = 2; ctx.strokeRect(25, 25, 1150, 1400);
  ctx.fillStyle = '#35472c'; ctx.textAlign = 'center'; ctx.font = 'bold 50px serif'; ctx.fillText('秘密花束', 600, 85);
  ctx.font = 'italic 26px Georgia'; ctx.fillText('Secret Bouquet', 600, 125);
  const score = totals(game); ctx.font = '24px serif'; ctx.fillText('User ' + score.user + '  ·  Char ' + score.char, 600, 167);
  for (let i = 0; i < 3; i++) {
    const chapter = game.chapters[i], y = 205 + i * 400;
    ctx.font = '24px serif'; ctx.fillText('Chapter ' + (i + 1) + ' · ' + CHAPTERS[i], 600, y + 25);
    for (const [j, who] of ['char', 'user'].entries()) {
      const x = 95 + j * 550;
      await drawBunch(ctx, chapter.flowers[who], x, y + 35, 460, 285, images);
      ctx.font = '22px serif'; ctx.fillText((who === 'char' ? 'Char' : 'User') + ' · ' + THEMES[chapter.themes[who]].name + ' · ' + chapter.scores[who], x + 230, y + 355);
    }
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('纪念图导出失败。');
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = 'secret-bouquet.png'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}