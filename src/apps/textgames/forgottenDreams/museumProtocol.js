import { visibleSnapshot, validPoem, currentHall, availableItems, openCabinets } from './museumEngine.js';

export function buildMuseumPrompt(game, character, kind, free = false) {
  const role = game.userRole === 'traveler' ? 'curator' : 'traveler';
  const snapshot = visibleSnapshot(game, role);
  const identity = '你正在扮演' + (character?.name || '搭档') + '。人设：' + (character?.bio || '') +
    '。补充设定：' + (character?.extraNotes || '') + '。';
  let task;
  if (kind === 'poem') task = '为虚构梦境写原创四行中文诗。' + (free ? '使用普通四行诗。' : '每行汉字数分别为7、7、7、5。') + '只输出JSON {"lines":["第一行","第二行","第三行","第四行"]}。';
  else if (role === 'curator') task = '你是馆员，从可用展品中展示两件。只输出JSON {"items":["合法ID","合法ID"],"line":"简短反应"}。';
  else task = '你是梦旅人，从展示的两件中选一件放入一个空展柜，或跳过。反应台词不能透露隐藏展柜条件。只输出JSON {"itemId":"ID","cabinetId":"ID","line":"简短反应"} 或 {"skip":true,"line":"简短反应"}。';
  return identity + '这是虚构博物馆游戏，不代表真实聊天记忆。遵守角色口吻。严禁使用任何 emoji 或颜文字。\n' +
    task + '\n当前可见信息：' + JSON.stringify(snapshot);
}
export function parseMuseumCandidate(raw, game, kind, free = false) {
  let data;
  try { data = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')); } catch { return null; }
  if (!data || typeof data !== 'object') return null;
  if (kind === 'poem') return validPoem(data.lines, free) ? { lines: data.lines, free } : null;
  if (typeof data.line !== 'string' || !data.line.trim() || [...data.line].length > 80) return null;
  const h = currentHall(game), line = data.line.trim();
  if (game.userRole === 'curator' && openCabinets(h).some(c => line.includes(c.attribute))) return null;
  if (kind === 'display') {
    const allowed = availableItems(h).map(i => i.id);
    if (!Array.isArray(data.items) || data.items.length !== 2 || new Set(data.items).size !== 2 || !data.items.every(id => allowed.includes(id))) return null;
    return { items: data.items, line };
  }
  if (data.skip === true && !data.itemId && !data.cabinetId) return { skip: true, line };
  if (!h.shown.includes(data.itemId) || !openCabinets(h).some(c => c.id === data.cabinetId) ||
    h.attempts.some(a => a.key === data.itemId + ':' + data.cabinetId)) return null;
  return { itemId: data.itemId, cabinetId: data.cabinetId, line };
}
