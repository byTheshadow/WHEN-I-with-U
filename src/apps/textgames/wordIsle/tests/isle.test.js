import test from 'node:test';
import assert from 'node:assert/strict';
import { bank, COUNTS, THEMES } from '../wordBank.js';
import { acceptPreview, addCustom, change, checkChallenge, createIsle, moveTile, poemText, reroll, setRowCount, toggleLock, usedIds, validatePreview } from '../isleEngine.js';
import { buildPrompt, parsePreview, requestPreview } from '../isleAi.js';
test('theme banks and deterministic categorized draw', () => {
  for (const theme of Object.keys(THEMES)) {
    const b = bank(theme);
    assert.equal(b.noun.length, 20); assert.equal(b.noun.length + b.verb.length + b.modifier.length, 40); assert.equal(b.common.length, 40); assert.equal(b.punctuation.length, 40);
    const s = createIsle(theme, 123);
    assert.equal(s.tiles.length, 24);
    assert.equal(new Set(s.tiles.map(t => t.id)).size, 24);
    for (const [k,n] of Object.entries(COUNTS)) assert.equal(s.tiles.filter(t => t.source === k).length, n);
    assert.deepEqual(s.tiles, createIsle(theme, 123).tiles);
  }
});
test('locks, used pieces, duplicate text identities, undo snapshot and limits', () => {
  let s = createIsle('daily', 42);
  const first = s.tiles[0].id, locked = s.tiles[1].id;
  s = moveTile(s, first, 0); s = toggleLock(s, locked);
  const next = reroll(s);
  assert(usedIds(next).has(first)); assert(next.tiles.find(t => t.id === locked).locked);
  assert.equal(poemText(next).split('\n').length, 4);
  const a = addCustom(next, '同词'), b = addCustom(a, '同词');
  const custom = b.tiles.filter(t => t.text === '同词');
  assert.notEqual(custom[0].id, custom[1].id);
  assert.throws(() => addCustom(b, '一二三四五六七八九十十一'));
  const moved = moveTile(moveTile(b, custom[0].id, 1), custom[1].id, 1);
  assert.equal(moved.rows[1].tileIds.length, 2);
  assert.equal(b.rows[1].tileIds.length, 0);
  assert.equal(setRowCount(b, 6).rows.length, 6);
  assert.throws(() => setRowCount(b, 7));
  let full = b;
  for (const t of b.tiles.slice(0, 12)) full = moveTile(full, t.id, 2);
  assert.throws(() => moveTile(full, b.tiles[12].id, 2));
});
test('challenge checks exact words without scoring', () => {
  let s = createIsle('daily', 4); const t = s.tiles[0];
  s = moveTile(s, t.id, 0);
  s = change(s, { challenge: { kind: 'required', words: [t.text, '不存在', '另一个'] } });
  assert.deepEqual(checkChallenge(s).map(c => c.pass), [true, false, false]);
  assert.equal(checkChallenge(change(s, { challenge: { ...s.challenge, kind: 'forbidden' } }))[0].pass, false);
});
test('mock AI validates IDs, preserves state on error and cancellation', async () => {
  let s = createIsle('dream', 3); s = moveTile(s, s.tiles[0].id, 0);
  const id = s.tiles[1].id;
  assert.throws(() => validatePreview(s, [id,id]));
  assert.throws(() => parsePreview('["missing"]', s));
  assert.throws(() => validatePreview(s, [s.tiles[0].id]));
  assert(!buildPrompt(s).includes('"id":"' + s.tiles[0].id + '"'));
  const ctx = async () => ({ character: { name: '测试' }, apiConfig: { baseUrl: 'https://example.invalid', apiKey: 'mock' } });
  let calls = 0;
  const fetcher = async (url, opts) => {
    calls++; assert.equal(url, 'https://example.invalid/chat/completions');
    assert.equal(JSON.parse(opts.body).messages.length, 2);
    return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify([id]) } }] }) };
  };
  const ids = await requestPreview(s, { getContext: ctx, fetcher });
  assert.equal(calls, 1); assert(!usedIds(s).has(id));
  const accepted = acceptPreview(s, ids, 1);
  assert(usedIds(accepted).has(id)); assert(!usedIds(s).has(id));
  await assert.rejects(requestPreview(s, { getContext: ctx, fetcher: async () => ({ ok: false }) }));
  const ac = new AbortController(); ac.abort();
  await assert.rejects(requestPreview(s, { signal: ac.signal, getContext: ctx, fetcher }));
  assert.equal(calls, 1);
});
