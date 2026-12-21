import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadioGame, remaining, validateClue, submitClue, guessCard, endListening } from '../src/apps/textgames/moonlightRadio/moonlightRadioEngine.js';
import { buildRadioPrompt, parseRadioResponse } from '../src/apps/textgames/moonlightRadio/moonlightRadioProtocol.js';

const fixture = () => ({
  words: ['路灯','围巾','车票','旧书','橘子','收音机','手套','水杯','雨伞'],
  targets: { char: [1, 6], user: [2, 0] },
  lit: [], host: 'char', round: 0, phase: 'clue', clue: '', allowance: 0, guesses: 0, notice: '', history: [],
});

test('three decks produce nine unique cards and four distinct fixed targets', () => {
  for (let i = 0; i < 100; i++) {
    const game = createRadioGame();
    assert.equal(new Set(game.words).size, 9);
    assert.equal(new Set([...game.targets.char, ...game.targets.user]).size, 4);
    assert.equal(game.host, 'char');
  }
});

test('both hosts can send clues and a wrong guess preserves prior hits', () => {
  let game = submitClue(fixture(), '保暖', 2);
  game = guessCard(game, 1);
  game = guessCard(game, 7);
  assert.deepEqual(game.lit, [1]);
  assert.equal(game.notice, '串台了');
  assert.equal(game.host, 'user');
  game = submitClue(game, '夜行', 2);
  assert.equal(game.phase, 'guess');
  assert.equal(game.clue, '夜行');
  const wrongTarget = guessCard(game, 6);
  assert.equal(wrongTarget.notice, '串台了');
  assert.equal(wrongTarget.host, 'char');
  assert.deepEqual(wrongTarget.lit, [1]);
});

test('last card wins immediately and completed hosts are skipped without charging a turn', () => {
  let game = submitClue(fixture(), '保暖', 2);
  game = guessCard(guessCard(game, 1), 6);
  assert.equal(game.round, 1);
  game = submitClue(game, '夜行', 1);
  game = guessCard(game, 2);
  assert.equal(game.host, 'user');
  assert.equal(game.round, 2);
  game = submitClue(game, '归途', 1);
  game = guessCard(game, 0);
  assert.equal(game.phase, 'won');
  assert.equal(game.round, 3);
  assert.equal(game.lit.length, 4);
});

test('six actual turns end the game and early stop counts once', () => {
  let game = fixture();
  for (let i = 0; i < 6; i++) {
    game = submitClue(game, '暗示', 1);
    game = endListening(game);
  }
  assert.equal(game.phase, 'ended');
  assert.equal(game.round, 6);
  assert.equal(endListening(game), game);
});

test('invalid clues and card choices do not advance state', () => {
  const game = fixture();
  for (const clue of ['围巾的感觉', '第3张', '左边第二格', '']) assert.ok(validateClue(clue, game.words));
  assert.equal(submitClue(game, '围巾', 1), game);
  assert.equal(submitClue(game, '保暖', 3), game);
  const guessing = submitClue(game, '保暖', 2);
  assert.equal(guessCard(guessing, 99), guessing);
  assert.equal(parseRadioResponse('{"card":99}', { ...guessing, host: 'user' }), null);
});

test('listener prompt is independent of all private target assignments and history', () => {
  const game = { ...fixture(), host: 'user', phase: 'guess', clue: '夜行', allowance: 2 };
  const changed = { ...game, targets: { char: [3, 4], user: [7, 8] },
    history: [{ private: '秘密内容' }] };
  assert.equal(buildRadioPrompt(game, { name: '搭档' }), buildRadioPrompt(changed, { name: '搭档' }));
  assert.ok(!buildRadioPrompt(changed, {}).includes('秘密内容'));
  const hostPrompt = buildRadioPrompt(fixture(), {});
  assert.ok(hostPrompt.includes('围巾'));
  assert.ok(hostPrompt.includes('手套'));
  assert.deepEqual(remaining(fixture(), 'char'), [1, 6]);
  assert.deepEqual(parseRadioResponse('{"clue":"保暖","count":2,"line":"让我想想。"}', fixture()), { clue: '保暖', count: 2, line: '让我想想。' });
  assert.equal(parseRadioResponse('{"clue":"围巾","count":2}', fixture()), null);
});

test('persona is included and missing or invalid character lines require a retry', () => {
  const game = fixture();
  const prompt = buildRadioPrompt(game, { name: '搭档', bio: '说话简短', extraNotes: '不使用敬语' });
  assert.ok(prompt.includes('说话简短'));
  assert.ok(prompt.includes('不使用敬语'));
  assert.equal(parseRadioResponse('{"clue":"保暖","count":2}', game), null);
  assert.equal(parseRadioResponse('{"clue":"保暖","count":2,"line":"围巾和手套"}', game), null);
  const listening = { ...game, host: 'user', phase: 'guess', clue: '夜行' };
  assert.equal(parseRadioResponse('{"card":1,"line":""}', listening), null);
  assert.deepEqual(parseRadioResponse('{"card":1,"line":"我选这个。"}', listening), { id: 0, line: '我选这个。' });
});
test('all themed decks have nine distinct cards and a matching title', async () => {
  const { RADIO_DECKS, RADIO_DECK_TITLES } = await import('../src/apps/textgames/moonlightRadio/moonlightRadioDecks.js');
  assert.equal(RADIO_DECKS.length, RADIO_DECK_TITLES.length);
  assert.ok(RADIO_DECKS.length >= 15);
  assert.equal(new Set(RADIO_DECK_TITLES).size, RADIO_DECK_TITLES.length);
  for (let index = 0; index < RADIO_DECKS.length; index++) {
    const deck = RADIO_DECKS[index];
    assert.equal(deck.length, 9);
    assert.equal(new Set(deck).size, 9);
    assert.ok(deck.every(word => word.trim() && word.length <= 6));
    const game = createRadioGame(() => (index + .1) / RADIO_DECKS.length);
    assert.equal(game.deckTitle, RADIO_DECK_TITLES[index]);
    assert.deepEqual(new Set(game.words), new Set(deck));
  }
});