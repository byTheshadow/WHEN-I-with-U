import test from 'node:test';
import assert from 'node:assert/strict';
import { radioSessionKey, assertRadioVersion, assertRadioSettlement } from '../src/apps/textgames/moonlightRadio/moonlightRadioGuards.js';

const game = { chatId: 1, characterId: 2, sessionId: 'a', revision: 3, phase: 'won' };
test('chat and character keys are isolated', () => {
  assert.notEqual(radioSessionKey(1, 2), radioSessionKey(2, 2));
  assert.notEqual(radioSessionKey(1, 2), radioSessionKey(1, 3));
});
test('stale or foreign snapshots cannot save or settle', () => {
  assert.doesNotThrow(() => assertRadioVersion(game, { ...game }));
  for (const change of [{ revision: 2 }, { sessionId: 'b' }, { chatId: 4 }, { characterId: 4 }]) {
    assert.throws(() => assertRadioVersion(game, { ...game, ...change }));
    assert.throws(() => assertRadioSettlement(game, { ...game, ...change }));
  }
  assert.throws(() => assertRadioVersion(null, game));
});
test('only terminal authoritative sessions can settle', () => {
  assert.doesNotThrow(() => assertRadioSettlement(game, game));
  assert.doesNotThrow(() => assertRadioSettlement({ ...game, phase: 'ended' }, game));
  assert.throws(() => assertRadioSettlement({ ...game, phase: 'guess' }, game));
});
