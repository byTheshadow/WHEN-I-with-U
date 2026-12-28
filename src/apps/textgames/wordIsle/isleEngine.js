import { bank, BANK_VERSION, COUNTS, THEMES } from './wordBank.js';
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);
function random(seed) {
  let n = seed >>> 0;
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}
function shuffle(items, rng) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const usedIds = s => new Set(s.rows.flatMap(r => r.tileIds));
export function createIsle(theme = 'daily', seed = Math.floor(Math.random() * 4294967296)) {
  if (!THEMES[theme]) throw new Error('未知主题。');
  const rng = random(seed), pools = bank(theme);
  const tiles = Object.entries(COUNTS).flatMap(([k, n]) => shuffle(pools[k], rng).slice(0, n));
  const rows = Array.from({ length: 4 }, () => ({ tileIds: [], author: 'user' }));
  return { id: uid(), schemaVersion: 1, seed, wordPoolVersion: BANK_VERSION, theme, tiles, rows, mode: 'free',
    turn: 0, revision: 0, title: '', challenge: null, status: 'draft', sent: false, createdAt: Date.now(), updatedAt: Date.now() };
}
export function change(s, patch) { return { ...s, ...patch, revision: s.revision + 1, updatedAt: Date.now() }; }
export function toggleLock(s, id) {
  if (usedIds(s).has(id)) return s;
  return change(s, { tiles: s.tiles.map(t => t.id === id ? { ...t, locked: !t.locked } : t) });
}
export function reroll(s) {
  const used = usedIds(s), pools = bank(s.theme), rng = random((s.seed + (s.revision + 1) * 7919) >>> 0);
  const kept = s.tiles.filter(t => used.has(t.id) || t.locked || t.source === 'custom');
  const taken = new Set(kept.map(t => t.id));
  const next = [...kept];
  for (const [source, count] of Object.entries(COUNTS)) {
    const need = count - kept.filter(t => t.source === source).length;
    const candidates = shuffle(pools[source].filter(t => !taken.has(t.id) && !s.tiles.some(old => old.id === t.id)), rng);
    const fallback = shuffle(pools[source].filter(t => !taken.has(t.id) && !candidates.some(c => c.id === t.id)), rng);
    next.push(...[...candidates, ...fallback].slice(0, Math.max(0, need)));
  }
  return change(s, { tiles: next });
}
export function moveTile(s, id, row, index = Infinity) {
  if (!s.tiles.some(t => t.id === id)) throw new Error('词块不存在。');
  if (row !== null && (!Number.isInteger(row) || row < 0 || row >= s.rows.length)) throw new Error('行不存在。');
  const rows = s.rows.map(r => ({ ...r, tileIds: r.tileIds.filter(x => x !== id) }));
  if (row !== null) {
    if (rows[row].tileIds.length >= 12) throw new Error('每行最多 12 块。');
    rows[row].tileIds.splice(Math.min(index, rows[row].tileIds.length), 0, id);
  }
  return change(s, { rows, status: 'draft' });
}
export function addCustom(s, value) {
  const text = value.trim();
  if (!text || [...text].length > 10 || /[\r\n]/.test(text)) throw new Error('请输入不超过 10 字的短词。');
  return change(s, { tiles: [...s.tiles, { id: 'custom:' + uid(), text, source: 'custom', locked: false }] });
}
export function setRowCount(s, n) {
  if (n < 4 || n > 6 || s.rows.slice(n).some(r => r.tileIds.length)) throw new Error('请先移走末行词块。');
  return change(s, { rows: Array.from({ length: n }, (_, i) => s.rows[i] || { tileIds: [], author: 'user' }) });
}
export function checkChallenge(s) {
  if (!s.challenge) return null;
  const used = usedIds(s), texts = new Set(s.tiles.filter(t => used.has(t.id)).map(t => t.text));
  return s.challenge.words.map(word => ({ word, pass: s.challenge.kind === 'required' ? texts.has(word) : !texts.has(word) }));
}
export function poemText(s) {
  const map = new Map(s.tiles.map(t => [t.id, t.text]));
  return s.rows.map(r => r.tileIds.map(id => map.get(id) || '').join('')).join('\n');
}
export function validatePreview(s, ids) {
  const used = usedIds(s);
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 12 || new Set(ids).size !== ids.length ||
      ids.some(id => typeof id !== 'string' || used.has(id) || !s.tiles.some(t => t.id === id))) throw new Error('角色返回了无效词块，请重试。');
  return ids;
}
export function acceptPreview(s, ids, row) {
  validatePreview(s, ids);
  if (s.rows[row]?.tileIds.length) throw new Error('该行已有内容。');
  return change(s, { rows: s.rows.map((r, i) => i === row ? { tileIds: [...ids], author: 'character' } : r), turn: row + 1 });
}
