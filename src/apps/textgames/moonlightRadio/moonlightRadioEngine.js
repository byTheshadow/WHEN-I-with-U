export const RADIO_DECKS = [
  ['路灯', '围巾', '车票', '旧书', '橘子', '收音机', '手套', '水杯', '雨伞'],
  ['海风', '贝壳', '灯塔', '船票', '沙滩', '帆船', '浪花', '码头', '月亮'],
  ['钢琴', '唱片', '琴弦', '舞鞋', '剧院', '麦克风', '乐谱', '掌声', '幕布'],
];

export const otherSide = side => side === 'char' ? 'user' : 'char';

export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createRadioGame(random = Math.random) {
  const words = shuffle(RADIO_DECKS[Math.floor(random() * RADIO_DECKS.length)], random);
  const ids = shuffle(words.map((_, i) => i), random);
  return {
    sessionId: globalThis.crypto?.randomUUID?.() || (Date.now() + '-' + Math.random().toString(36).slice(2)),
    words, targets: { char: ids.slice(0, 2), user: ids.slice(2, 4) },
    lit: [], host: 'char', round: 0, phase: 'clue', clue: '', allowance: 0,
    guesses: 0, notice: '', history: [],
  };
}

export const remaining = (game, side) => game.targets[side].filter(id => !game.lit.includes(id));

// 仅拦截完整桌面词、明显编号和位置表达。
export function validateClue(text, words) {
  const clue = String(text || '').trim();
  if (!clue || [...clue].length > 24) return '请输入不超过 24 字的短暗号。';
  if (words.some(word => clue.includes(word))) return '暗号不能包含桌面上的完整词语。';
  if (/[0-9０-９]/u.test(clue) || /第[一二三四五六七八九十两]+|[一二三四五六七八九两](号|排|列|位|格|张)|左[一二三四五六七八九]|右[一二三四五六七八九]/u.test(clue)) {
    return '暗号不能使用编号或位置提示。';
  }
  return '';
}

function finishTurn(game, notice) {
  const round = game.round + 1;
  if (game.lit.length === 4) return { ...game, round, phase: 'won', notice };
  if (round >= 6) return { ...game, round, phase: 'ended', notice };
  let host = otherSide(game.host);
  if (!remaining(game, host).length) host = game.host;
  return { ...game, round, host, phase: 'clue', clue: '', allowance: 0, guesses: 0, notice };
}

export function submitClue(game, text, count) {
  if (game.phase !== 'clue') return game;
  const error = validateClue(text, game.words);
  if (error || ![1, 2].includes(count) || count > remaining(game, game.host).length) return game;
  const clue = text.trim();
  return { ...game, phase: 'guess', clue, allowance: count, guesses: 0, notice: '',
    history: [...game.history, { host: game.host, clue, count }] };
}

export function guessCard(game, id) {
  if (game.phase !== 'guess' || !Number.isInteger(id) || !game.words[id] || game.lit.includes(id)) return game;
  if (!remaining(game, game.host).includes(id)) return finishTurn(game, '串台了');
  const next = { ...game, lit: [...game.lit, id], guesses: game.guesses + 1, notice: '点亮了 ' + game.words[id] };
  if (next.lit.length === 4 || next.guesses >= next.allowance || !remaining(next, next.host).length) {
    return finishTurn(next, next.notice);
  }
  return next;
}

export function endListening(game) {
  return game.phase === 'guess' ? finishTurn(game, '本轮收听结束') : game;
}
