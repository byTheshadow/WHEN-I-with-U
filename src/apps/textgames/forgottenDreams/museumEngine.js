import { HALL_VARIANTS } from './museumVariants.js';

export const ATTRIBUTES = [
  ['潮湿·归途','干燥·花园','金属·开启','纸张·远信','透明·滚动','银亮·衣襟','柔软·包裹','木质·书写','陶土·饮水'],
  ['温暖·闪烁','冰凉·颤动','柔软·轻拂','清凉·醒神','清脆·摇响','坚硬·冰凉','温热·捧握','微甜·融化','微酸·清香'],
  ['潮声·黄昏','雨声·深夜','汽笛·清晨','落雪·庭院','日影·长廊','薄雾·码头','灯火·暮色','星光·天台','晴光·花园'],
];
export const HALLS = [
  { title: '遗失的物品', theme: '归途藏品', words: ['海边车票','干燥花瓣','黄铜钥匙','旧信封','玻璃弹珠','银色纽扣','绒布手套','木制铅笔','陶瓷杯'] },
  { title: '遗失的感受', theme: '掌心微光', words: ['温暖灯芯','颤动水滴','柔软绒羽','清凉薄荷','轻响风铃','冰凉石片','温热茶盏','微甜糖粒','微酸青果'] },
  { title: '遗失的瞬间', theme: '时间切片', words: ['海边黄昏','雨夜窗户','清晨站台','雪中庭院','午后长廊','黎明码头','暮色书店','深夜天台','晴日花园'] },
];
export function shuffle(items, random = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 每组九件展品分别拥有唯一属性。三个展柜匹配其中三个属性。
export function makeHall(index, random = Math.random) {
  const setIndex = Math.floor(random() * 3);
  const source = setIndex === 0 ? HALLS[index] : HALL_VARIANTS[index][setIndex - 1];
  const attributes = setIndex === 0 ? ATTRIBUTES[index] : source.attributes;
  const items = source.words.map((name, i) => ({ id: 'h' + index + 's' + setIndex + 'i' + i, name, attribute: attributes[i] }));
  const targetIndices = shuffle([0,1,2,3,4,5,6,7,8], random).slice(0,3);
  const cabinets = targetIndices.map((i, n) => ({ id: 'h' + index + 'c' + n, attribute: attributes[i] }));
  return { index, setIndex, items, cabinets, placed: {}, shown: [], attempts: [], rounds: 0, extended: false, skipped: false };
}
export function createMuseum(userRole, random = Math.random) {
  if (!['traveler','curator'].includes(userRole)) throw new Error('身份无效');
  return { id: globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random(), userRole,
    hallIndex: 0, halls: HALLS.map((_, i) => makeHall(i, random)), phase: 'display',
    revision: 0, draft: null, pending: null, poem: null, confirmed: false, written: false };
}
export const currentHall = game => game.halls[game.hallIndex];
export const charRole = game => game.userRole === 'traveler' ? 'curator' : 'traveler';
export const availableItems = hall => hall.items.filter(i => !Object.values(hall.placed).includes(i.id));
export const openCabinets = hall => hall.cabinets.filter(c => !hall.placed[c.id]);
const change = (game, hall, extra = {}) => ({ ...game, ...extra, halls: game.halls.map((h, i) => i === game.hallIndex ? hall : h), draft: null, pending: null, revision: game.revision + 1 });
export function display(game, ids) {
  const h = currentHall(game), allowed = availableItems(h).map(i => i.id);
  if (game.phase !== 'display' || !Array.isArray(ids) || ids.length !== 2 || new Set(ids).size !== 2 || !ids.every(id => allowed.includes(id))) throw new Error('请选择两件可展示展品');
  return change(game, { ...h, shown: [...ids] }, { phase: 'place' });
}
export function place(game, action) {
  const h = currentHall(game);
  if (game.phase !== 'place') throw new Error('当前不能放置');
  let placed = { ...h.placed }, attempt;
  if (!action.skip) {
    const item = h.items.find(i => i.id === action.itemId && h.shown.includes(i.id));
    const cabinet = openCabinets(h).find(c => c.id === action.cabinetId);
    if (!item || !cabinet) throw new Error('展品或展柜无效');
    const key = item.id + ':' + cabinet.id;
    if (h.attempts.some(a => a.key === key)) throw new Error('这个组合已经尝试过');
    const matched = item.attribute === cabinet.attribute;
    attempt = { key, itemId: item.id, cabinetId: cabinet.id, matched };
    if (matched) placed[cabinet.id] = item.id;
  }
  const next = { ...h, placed, shown: [], rounds: h.rounds + 1, attempts: attempt ? [...h.attempts, attempt] : h.attempts };
  const phase = openCabinets(next).length === 0 ? 'hallDone' : next.rounds >= (next.extended ? 12 : 6) ? 'repair' : 'display';
  return change(game, next, { phase, feedback: attempt ? (attempt.matched ? '显影成功' : '标本已归还') : '本轮跳过' });
}
export function continueHall(game, choice) {
  const h = currentHall(game);
  if (!['hallDone','repair'].includes(game.phase)) throw new Error('当前不能换厅');
  if (game.phase === 'repair' && choice === 'continue' && !h.extended) {
    return change(game, { ...h, extended: true }, { phase: 'display', feedback: '修补继续' });
  }
  if (game.phase === 'repair' && choice === 'hint') {
    if (h.hintUsed) throw new Error('提示已使用');
    return change(game, { ...h, hintUsed: true, hint: openCabinets(h)[0]?.attribute }, { phase: 'repair' });
  }
  if (game.phase === 'repair' && choice !== 'leave') throw new Error('请选择继续或保留空缺');
  const halls = game.halls.map((v, i) => i === game.hallIndex ? { ...h, skipped: openCabinets(h).length > 0 } : v);
  const nextIndex = game.hallIndex + 1;
  return { ...game, halls, hallIndex: Math.min(nextIndex, 2), phase: nextIndex === 3 ? 'poem' : 'display', draft: null, pending: null, feedback: '', revision: game.revision + 1 };
}
export function visibleSnapshot(game, role) {
  const h = currentHall(game);
  const base = { phase: game.phase, hall: h.index, round: h.rounds + 1 };
  if (game.phase === 'poem') return { ...base, collection: collectionSummary(game) };
  if (role === 'curator') return { ...base, items: availableItems(h), cabinets: h.cabinets.map(c => ({ id: c.id, filled: !!h.placed[c.id] })),
    feedback: h.attempts.map(({ itemId, cabinetId, matched }) => ({ itemId, cabinetId, matched })) };
  return { ...base, cabinets: openCabinets(h), shown: h.items.filter(i => h.shown.includes(i.id)),
    attempted: h.attempts.map(a => a.key) };
}
export function collectionSummary(game) {
  return game.halls.map(h => ({ title: HALLS[h.index].title, items: Object.entries(h.placed).map(([c, id]) =>
    ({ cabinet: c, name: h.items.find(i => i.id === id)?.name, meaning: h.items.find(i => i.id === id)?.attribute })), missing: openCabinets(h).length }));
}
export const validPoem = (lines, free = false) => Array.isArray(lines) && lines.length === 4 &&
  lines.every((l, i) => typeof l === 'string' && /^[\p{Script=Han}，。！？、]+$/u.test(l) &&
    (free ? [...l.replace(/[，。！？、]/g, '')].length >= 2 && [...l].length <= 24 :
      [...l.replace(/[，。！？、]/g, '')].length === [7,7,7,5][i]));
