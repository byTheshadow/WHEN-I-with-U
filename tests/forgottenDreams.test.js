import test from 'node:test';
import assert from 'node:assert/strict';
import { createMuseum, currentHall, display, place, continueHall, visibleSnapshot, validPoem, openCabinets, collectionSummary } from '../src/apps/textgames/forgottenDreams/museumEngine.js';
import { buildMuseumPrompt, parseMuseumCandidate } from '../src/apps/textgames/forgottenDreams/museumProtocol.js';

test('all three variants per hall have unique solvable targets and complete all halls', () => {
  for (const random of [() => .1, () => .45, () => .8]) {
    let game = createMuseum('traveler', random);
    for (let hall = 0; hall < 3; hall++) {
      const h = currentHall(game);
      assert.equal(h.items.length, 9);
      assert.equal(new Set(h.items.map(i => i.attribute)).size, 9);
      for (const c of h.cabinets) {
        assert.equal(h.items.filter(i => i.attribute === c.attribute).length, 1);
      }
      while (game.phase === 'display') {
        const now = currentHall(game);
        const c = openCabinets(now)[0];
        const item = now.items.find(i => i.attribute === c.attribute);
        const other = now.items.find(i => i.id !== item.id && !Object.values(now.placed).includes(i.id));
        game = display(game, [item.id, other.id]);
        game = place(game, { itemId: item.id, cabinetId: c.id });
      }
      assert.equal(game.phase, 'hallDone');
      game = continueHall(game, 'leave');
    }
    assert.equal(game.phase, 'poem');
    assert.equal(collectionSummary(game).reduce((n,h) => n + h.items.length, 0), 9);
  }
});

test('wrong attempts are recorded and cannot be repeated or lock an item', () => {
  let game = createMuseum('curator', () => .1);
  const h = currentHall(game);
  const cabinet = h.cabinets[0];
  const wrong = h.items.find(i => i.attribute !== cabinet.attribute);
  game = display(game, [wrong.id, h.items.find(i => i.id !== wrong.id).id]);
  game = place(game, { itemId: wrong.id, cabinetId: cabinet.id });
  assert.equal(Object.keys(currentHall(game).placed).length, 0);
  game = display(game, [wrong.id, h.items.find(i => i.id !== wrong.id).id]);
  assert.throws(() => place(game, { itemId: wrong.id, cabinetId: cabinet.id }));
});

test('six rounds allow hint, extension or leaving without penalty', () => {
  let game = createMuseum('traveler', () => .1);
  for (let i = 0; i < 6; i++) {
    game = display(game, currentHall(game).items.slice(0, 2).map(i => i.id));
    game = place(game, { skip: true });
  }
  assert.equal(game.phase, 'repair');
  game = continueHall(game, 'hint');
  assert.throws(() => continueHall(game, 'hint'));
  assert.equal(continueHall(game, 'continue').phase, 'display');
  assert.equal(continueHall(game, 'leave').hallIndex, 1);
});

test('AI snapshots isolate hidden conditions and unshown items', () => {
  let game = createMuseum('traveler', () => .1);
  const h = currentHall(game);
  const curator = visibleSnapshot(game, 'curator');
  assert.ok(curator.cabinets.every(c => !('attribute' in c)));
  const changed = { ...game, halls: game.halls.map((x,i) => i ? x : { ...x, cabinets: x.cabinets.map(c => ({ ...c, attribute: '秘密' })) }) };
  assert.equal(buildMuseumPrompt(game, { name: '搭档' }, 'display'), buildMuseumPrompt(changed, { name: '搭档' }, 'display'));
  game = display(game, h.items.slice(0,2).map(i => i.id));
  assert.equal(visibleSnapshot(game, 'traveler').shown.length, 2);
  assert.ok(!('items' in visibleSnapshot(game, 'traveler')));
  assert.equal(parseMuseumCandidate('{"itemId":"bad","cabinetId":"bad","line":"试试"}', game, 'place'), null);
});

test('poetry and generated actions are validated before confirmation', () => {
  const game = createMuseum('traveler', () => .1);
  const h = currentHall(game);
  assert.equal(parseMuseumCandidate(JSON.stringify({ items: [h.items[0].id,h.items[0].id], line: '看看' }), game, 'display'), null);
  const lines = ['雨落在旧玻璃上','你拾起一枚蓝光','我们把昨夜收藏','梦仍有回声'];
  assert.ok(validPoem(lines));
  assert.ok(parseMuseumCandidate(JSON.stringify({ lines }), game, 'poem'));
  assert.equal(parseMuseumCandidate('{"lines":["一","二","三","四"]}', game, 'poem'), null);
});
