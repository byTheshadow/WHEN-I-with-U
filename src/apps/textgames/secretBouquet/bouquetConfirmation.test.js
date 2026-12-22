import test from 'node:test';
import assert from 'node:assert/strict';
import { assertBouquetWritable } from './bouquetConfirmation.js';

test('only the current finished revision with a letter can be confirmed', () => {
  const game = { sessionId: 'a', revision: 3, phase: 'finished', letter: '花笺' };
  assert.doesNotThrow(() => assertBouquetWritable(game, game));
  assert.throws(() => assertBouquetWritable(game, { ...game, revision: 2 }));
  assert.throws(() => assertBouquetWritable(game, { ...game, sessionId: 'b' }));
  assert.throws(() => assertBouquetWritable({ ...game, letter: '' }, game));
  assert.throws(() => assertBouquetWritable({ ...game, phase: 'playing' }, game));
});