import { FLOWER_BY_ID } from './bouquetData.js';
import { roleView } from './bouquetEngine.js';

export const cleanBouquetText = value => String(value || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D\p{Extended_Pictographic}]/gu, '').trim();

export function buildActionPrompt(game) {
  const view = roleView(game, 'char');
  const describe = id => ({ id, name: FLOWER_BY_ID[id].name, tag: FLOWER_BY_ID[id].tag });
  const payload = { chapter: view.chapter, round: view.round, phase: view.phase, giver: view.giver,
    ownTheme: { name: view.theme.name, tags: view.theme.tags },
    ownFlowers: view.flowers.map(describe), otherFlowerCount: view.otherFlowerCount,
    visible: view.visible.map(describe), face: view.face ? describe(view.face) : null,
    publicHistory: view.history };
  const instruction = view.phase === 'offer'
    ? '你是赠花者。从 visible 中选一张明牌，另一张暗置。仅返回 JSON {"face":"花的 id"}。'
    : '你是选花者。根据明牌和公开记录选择明牌或暗牌。仅返回 JSON {"choice":"face 或 hidden","line":"可选的一句简短回应"}。';
  return instruction + '\n游戏标签编号依次为温柔、思念、欢欣、坚定。目标是收集自己的两个标签。\n' + JSON.stringify(payload);
}

export function parseBouquetAction(raw, game) {
  let action;
  const text = String(raw || '').trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi, '');
  try { action = JSON.parse(text); } catch { throw new Error('角色选择格式无效，请重试。'); }
  if (!action || typeof action !== 'object' || Array.isArray(action)) throw new Error('角色选择格式无效，请重试。');
  const view = roleView(game, 'char');
  if (game.phase === 'playing' && view.phase === 'offer' && view.giver === 'char' && view.visible.includes(action.face)) return { face: action.face };
  if (game.phase === 'playing' && view.phase === 'choose' && view.giver === 'user' && ['face', 'hidden'].includes(action.choice)) {
    return { choice: action.choice, line: typeof action.line === 'string' ? cleanBouquetText(action.line).slice(0, 60) : '' };
  }
  throw new Error('角色选择不符合当前步骤，请重试。');
}