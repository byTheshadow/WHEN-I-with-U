import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, offerFlower, chooseFlower, nextChapter, scoreFlowers, totals, roleView, mockAction } from '../src/apps/textgames/secretBouquet/bouquetEngine.js';
import { FLOWERS, THEMES } from '../src/apps/textgames/secretBouquet/bouquetData.js';

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
test('twelve rounds, unique draws per chapter, alternating roles and valid scores', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const random = rng(seed);
    let g = createGame(random);
    for (let chapter = 0; chapter < 3; chapter++) {
      const seen = new Set(); let lastGiver;
      for (let round = 0; round < 4; round++) {
        const c = g.current;
        assert.equal(c.round, round);
        if (lastGiver) assert.notEqual(c.giver, lastGiver);
        lastGiver = c.giver;
        for (const id of c.pending.pair) { assert.ok(!seen.has(id)); seen.add(id); }
        const actor = c.giver;
        const view = roleView(g, 'char');
        assert.equal('deck' in view, false);
        assert.equal('themes' in view, false);
        if (actor === 'user') assert.deepEqual(view.visible, []);
        g = offerFlower(g, actor === 'char' ? mockAction(g).face : c.pending.pair[0], actor);
        assert.equal(offerFlower(g, c.pending.pair[0], actor), g);
        const chooser = actor === 'char' ? 'user' : 'char';
        g = chooseFlower(g, chooser === 'char' ? mockAction(g).choice : 'hidden', chooser);
        assert.equal(chooseFlower(g, 'face', chooser), g);
      }
      assert.equal(seen.size, 8);
      assert.equal(g.current.flowers.user.length, 4);
      assert.equal(g.current.flowers.char.length, 4);
      assert.ok(g.chapters[chapter].scores.user <= 5);
      g = nextChapter(g, random);
    }
    assert.equal(g.phase, 'finished');
    assert.ok(totals(g).char <= 15);
  }
});
test('scoring and tag distribution', () => {
  for (let tag = 0; tag < 4; tag++) assert.equal(FLOWERS.filter(f => f.tag === tag).length, 3);
  const t = THEMES[0]; const a = FLOWERS.filter(f => f.tag === t.tags[0]); const b = FLOWERS.filter(f => f.tag === t.tags[1]);
  assert.equal(scoreFlowers([a[0].id, a[1].id, b[0].id, b[1].id], 0), 5);
  assert.equal(scoreFlowers([], 0), 0);
});
test('role projection hides private themes, hidden cards and future deck', () => {
  let game = createGame(rng(42));
  const c = game.current;
  const changed = { ...game, current: { ...c, themes: { ...c.themes, user: (c.themes.user + 1) % 6 },
    deck: [...c.deck].reverse() } };
  assert.deepEqual(roleView(game, 'char'), roleView(changed, 'char'));
  game = offerFlower(game, c.pending.pair[0], 'char');
  const view = roleView(game, 'user');
  assert.equal(view.face, c.pending.pair[0]);
  assert.deepEqual(view.visible, []);
  assert.equal(JSON.stringify(view).includes(c.pending.pair[1]), false);
  assert.equal(chooseFlower(game, 'invalid', 'user'), game);
  assert.equal(chooseFlower(game, 'face', 'char'), game);
});
test('chapter scores and totals cover win, loss and draw', () => {
  assert.deepEqual(totals({ chapters: [{ scores: { user: 5, char: 2 } }, { scores: { user: 1, char: 4 } }] }), { user: 6, char: 6 });
  assert.deepEqual(totals({ chapters: [{ scores: { user: 5, char: 2 } }] }), { user: 5, char: 2 });
  assert.deepEqual(totals({ chapters: [{ scores: { user: 0, char: 5 } }] }), { user: 0, char: 5 });
});

import { buildActionPrompt, parseBouquetAction } from '../src/apps/textgames/secretBouquet/bouquetProtocol.js';
test('invalid responses can be rerolled without changing the pending turn', () => {
  let game = createGame(rng(9));
  const before = structuredClone(game);
  const id = game.current.pending.pair[0];
  for (const raw of ['null', '[]', 'invalid', '{"face":"unknown"}']) {
    assert.throws(() => parseBouquetAction(raw, game));
    assert.deepEqual(game, before);
  }
  const fence = String.fromCharCode(96).repeat(3);
  assert.deepEqual(parseBouquetAction(fence + 'JSON\n' + JSON.stringify({ face: id }) + '\n' + fence, game), { face: id });
  assert.deepEqual(game, before);
  game = offerFlower(game, id, 'char');
  game = chooseFlower(game, 'face', 'user');
  game = offerFlower(game, game.current.pending.pair[0], 'user');
  assert.throws(() => parseBouquetAction('{"choice":"invalid"}', game));
  assert.deepEqual(parseBouquetAction('{"choice":"hidden","line":"好"}', game), { choice: 'hidden', line: '好' });
});
test('role prompt excludes the user theme and future deck', () => {
  const game = createGame(rng(31));
  const changed = { ...game, current: { ...game.current,
    themes: { ...game.current.themes, user: (game.current.themes.user + 1) % 6 },
    deck: [...game.current.deck].reverse() } };
  assert.equal(buildActionPrompt(game), buildActionPrompt(changed));
});
