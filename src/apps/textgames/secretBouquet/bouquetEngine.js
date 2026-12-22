import { FLOWERS, FLOWER_BY_ID, THEMES } from './bouquetData.js';

const shuffle = (items, random) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const other = who => who === 'user' ? 'char' : 'user';

function startChapter(chapter, random) {
  return {
    chapter, round: 0, phase: 'offer', giver: chapter % 2 === 0 ? 'char' : 'user',
    themes: { user: THEMES[Math.floor(random() * 6)].id, char: THEMES[Math.floor(random() * 6)].id },
    deck: shuffle(FLOWERS.map(f => f.id), random),
    pending: null, history: [], flowers: { user: [], char: [] },
  };
}
function drawPair(chapter) {
  return { ...chapter, pending: { pair: chapter.deck.slice(0, 2), face: null }, deck: chapter.deck.slice(2), phase: 'offer' };
}
export function createGame(random = Math.random) {
  return { version: 1, revision: 0, chapters: [], current: drawPair(startChapter(0, random)), phase: 'playing' };
}
export function scoreFlowers(ids, themeId) {
  const targets = THEMES[themeId].tags;
  const matching = ids.filter(id => targets.includes(FLOWER_BY_ID[id].tag));
  const covered = new Set(matching.map(id => FLOWER_BY_ID[id].tag));
  return matching.length + (covered.size === 2 ? 1 : 0);
}
export function offerFlower(game, face, actor) {
  const c = game.current;
  if (game.phase !== 'playing' || c.phase !== 'offer' || actor !== c.giver || !c.pending.pair.includes(face)) return game;
  return { ...game, revision: game.revision + 1, lastLine: '', current: { ...c, phase: 'choose', pending: { ...c.pending, face } } };
}
export function chooseFlower(game, choice, actor) {
  const c = game.current;
  if (game.phase !== 'playing' || c.phase !== 'choose' || actor !== other(c.giver) || !['face', 'hidden'].includes(choice)) return game;
  const face = c.pending.face;
  const hidden = c.pending.pair.find(id => id !== face);
  const selected = choice === 'face' ? face : hidden;
  const retained = choice === 'face' ? hidden : face;
  const receiver = other(c.giver);
  const flowers = { ...c.flowers, [receiver]: [...c.flowers[receiver], selected], [c.giver]: [...c.flowers[c.giver], retained] };
  const history = [...c.history, { round: c.round, giver: c.giver, face, hidden, choice, receiver, selected, retained }];
  let next = { ...c, flowers, history, pending: null, round: c.round + 1 };
  if (next.round === 4) {
    const chapter = { chapter: c.chapter, themes: c.themes, flowers, history,
      scores: { user: scoreFlowers(flowers.user, c.themes.user), char: scoreFlowers(flowers.char, c.themes.char) } };
    return { ...game, revision: game.revision + 1, chapters: [...game.chapters, chapter],
      lastLine: '', current: { ...next, phase: 'reveal' }, phase: 'reveal' };
  }
  next = drawPair({ ...next, giver: receiver });
  return { ...game, revision: game.revision + 1, lastLine: '', current: next };
}
export function nextChapter(game, random = Math.random) {
  if (game.phase !== 'reveal') return game;
  if (game.chapters.length === 3) return { ...game, revision: game.revision + 1, phase: 'finished' };
  return { ...game, revision: game.revision + 1, lastLine: '', phase: 'playing',
    current: drawPair(startChapter(game.chapters.length, random)) };
}
export function totals(game) {
  return game.chapters.reduce((a, c) => ({ user: a.user + c.scores.user, char: a.char + c.scores.char }), { user: 0, char: 0 });
}
// Only this projection is passed to a role model. The deck and the user's theme never leave the engine.
export function roleView(game, actor) {
  const c = game.current;
  return {
    chapter: c.chapter + 1, round: c.round + 1, phase: c.phase, giver: c.giver,
    theme: THEMES[c.themes[actor]],
    flowers: c.flowers[actor], otherFlowerCount: c.flowers[other(actor)].length,
    visible: c.phase === 'offer' && c.giver === actor ? [...c.pending.pair] : [],
    face: c.phase === 'choose' ? c.pending.face : null,
    history: c.history.map(h => ({ ...h })),
  };
}
export function mockAction(game) {
  const view = roleView(game, 'char');
  const matches = id => view.theme.tags.includes(FLOWER_BY_ID[id].tag);
  if (view.phase === 'offer' && view.giver === 'char') {
    // Offer a less useful flower openly when possible, keeping the preferred one if the user takes it.
    return { face: [...view.visible].sort((a, b) => Number(matches(a)) - Number(matches(b)))[0] };
  }
  if (view.phase === 'choose' && view.giver === 'user') {
    return { choice: matches(view.face) ? 'face' : 'hidden' };
  }
  return null;
}
export function revealedIds(game) {
  return [...new Set([...game.chapters.flatMap(c => c.history), ...game.current.history]
    .flatMap(h => [h.face, h.hidden]))];
}