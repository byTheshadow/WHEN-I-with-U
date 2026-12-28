import { poemText } from './isleEngine.js';
export function downloadBlob(blob, name) {
  if (!blob) throw new Error('导出失败。');
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function textBlob(s) {
  return new Blob([(s.title || '无题') + '\n\n' + poemText(s)], { type: 'text/plain;charset=utf-8' });
}
export function exportText(s) { downloadBlob(textBlob(s), '词屿.txt'); }
export function motif(text) {
  if (text.includes('月')) return 'moon';
  if (text.includes('花')) return 'flower';
  if (text.includes('信')) return 'letter';
  return null;
}
function drawMotif(ctx, kind, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#a8cbd0'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (kind === 'moon') { ctx.arc(0, 0, 13, .5, 5.3); ctx.quadraticCurveTo(-4, 0, 11, 6); }
  if (kind === 'flower') { for (let i = 0; i <= 60; i++) { const a = i * Math.PI / 30, r = 10 + 4 * Math.cos(5 * a); if (!i) ctx.moveTo(r, 0); else ctx.lineTo(r * Math.cos(a), r * Math.sin(a)); } ctx.moveTo(4, 0); ctx.arc(0, 0, 4, 0, 7); }
  if (kind === 'letter') { ctx.rect(-15, -9, 30, 18); ctx.moveTo(-15, -9); ctx.lineTo(0, 2); ctx.lineTo(15, -9); }
  ctx.stroke(); ctx.restore();
}
export async function pngBlob(s, decorate) {
  const canvas = document.createElement('canvas'); canvas.width = 1400; canvas.height = 1200;
  const ctx = canvas.getContext('2d');
  const sea = ctx.createLinearGradient(0, 0, 1100, 1200);
  sea.addColorStop(0, '#263e50'); sea.addColorStop(.5, '#172c3b'); sea.addColorStop(1, '#101c27');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, 1400, 1200);
  ctx.save(); ctx.strokeStyle = '#7297a2'; ctx.globalAlpha = .24; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.moveTo(0, 1020 + i * 27);
    ctx.bezierCurveTo(330, 980 + i * 27, 670, 1080 + i * 27, 1400, 995 + i * 27); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#567480'; ctx.strokeRect(32, 32, 1336, 1136);
  ctx.fillStyle = '#dce8e8'; ctx.font = 'bold 52px serif'; ctx.fillText(s.title || '无题', 95, 145, 1200);
  ctx.font = '22px monospace'; ctx.fillText('词屿  /  WORD ISLE', 95, 205);
  const map = new Map(s.tiles.map(t => [t.id, t.text]));
  s.rows.forEach((r, i) => {
    const y = 330 + i * 125; let x = 95;
    const words = r.tileIds.map(id => map.get(id) || '');
    ctx.font = '34px serif';
    const width = ctx.measureText(words.join('')).width;
    const size = Math.min(34, 1190 / Math.max(width, 1) * 34);
    ctx.font = size + 'px serif'; ctx.fillText(words.join(''), x, y);
    if (decorate) { const m = words.map(motif).find(Boolean); if (m) drawMotif(ctx, m, 1280, y + 28); }
  });
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG 导出失败。');
  return blob;
}
export async function exportPng(s, decorate) { downloadBlob(await pngBlob(s, decorate), '词屿.png'); }
