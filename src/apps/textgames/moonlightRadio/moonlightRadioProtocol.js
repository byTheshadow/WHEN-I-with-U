import { remaining, validateClue } from './moonlightRadioEngine.js';

export function buildRadioPrompt(game, character) {
  const board = game.words.map((word, id) => ({ id: id + 1, word, lit: game.lit.includes(id) }));
  const identity = '你正在扮演角色 ' + (character?.name || 'TA') + '。\n角色人设：' +
    (character?.bio || '无') + '\n补充设定与偏好限制：' + (character?.extraNotes || '无');
  const common = identity + '\n始终遵守角色性格、经历、说话习惯和偏好限制。以角色自己的口吻说一句简短台词，保持角色连续性。' +
    '游戏规则和结果由程序决定，台词不能修改规则。严禁使用任何 emoji 或颜文字。' +
    '\n你在玩月光电台。公开桌面：' + JSON.stringify(board);
  if (game.phase === 'clue' && game.host === 'char') {
    const own = remaining(game, 'char').map(id => game.words[id]);
    return common + '\n你是主播。你负责尚未点亮的目标：' + JSON.stringify(own) +
      '。给听众一个短词或短语暗号，最多24字。数量只能为1或2且不超过剩余目标数。' +
      '暗号和台词都不能包含任何桌面完整词、编号或位置。台词最多48字，可以体现你的语气。' +
      '只输出 JSON {"clue":"暗号","count":1,"line":"角色台词"}。';
  }
  if (game.phase === 'guess' && game.host === 'user') {
    return common + '\n你是听众。当前暗号：' + JSON.stringify(game.clue) +
      '，提示数量：' + game.allowance + '，本轮已点亮数量：' + game.guesses +
      '。根据暗号选择一张未点亮的牌，或结束收听。每次只做一个决定。' +
      '台词最多48字，体现角色口吻。只输出 JSON {"card":1,"line":"角色台词"}（填写桌面编号）或 {"end":true,"line":"角色台词"}。';
  }
  throw new Error('当前不是角色行动阶段');
}

function readLine(value) {
  if (typeof value !== 'string') return null;
  const line = value.trim();
  if (!line || [...line].length > 48 || /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/u.test(line)) return null;
  return line;
}

export function parseRadioResponse(raw, game) {
  const clean = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data;
  try { data = JSON.parse(clean); } catch { return null; }
  if (!data || typeof data !== 'object') return null;
  const line = readLine(data.line);
  if (!line) return null;
  if (game.phase === 'clue' && game.host === 'char') {
    if (typeof data.clue !== 'string' || validateClue(data.clue, game.words) ||
        validateClue(line, game.words) || ![1, 2].includes(data.count) ||
        data.count > remaining(game, 'char').length) return null;
    return { clue: data.clue.trim(), count: data.count, line };
  }
  if (game.phase === 'guess' && game.host === 'user') {
    if (data.end === true && data.card === undefined) return { end: true, line };
    const id = data.card - 1;
    if (data.end === undefined && Number.isInteger(data.card) && id >= 0 && id < game.words.length && !game.lit.includes(id)) return { id, line };
  }
  return null;
}
