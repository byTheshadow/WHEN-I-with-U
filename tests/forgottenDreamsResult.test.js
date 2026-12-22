import test from 'node:test';
import assert from 'node:assert/strict';
import { assertConfirmedMuseum } from '../src/apps/textgames/forgottenDreams/museumResultGuard.js';

test('only the current confirmed museum revision can be sent', () => {
  const stored = { id: 'a', revision: 5, chatId: 10, characterId: 20, phase: 'collection',
    confirmed: true, poem: ['甲','乙','丙','丁'] };
  assert.doesNotThrow(() => assertConfirmedMuseum({ ...stored }, stored));
  for (const patch of [{revision: 4}, {chatId: 11}, {characterId: 21}, {poem: ['旧','乙','丙','丁']}]) {
    assert.throws(() => assertConfirmedMuseum({ ...stored, ...patch }, stored));
  }
  assert.throws(() => assertConfirmedMuseum(stored, null));
  assert.throws(() => assertConfirmedMuseum(stored, { ...stored, confirmed: false }));
});
import { assertFrozenMuseum } from '../src/apps/textgames/forgottenDreams/museumFrozenGuard.js';

test('confirmed museum snapshot cannot change during or after delivery', () => {
  const old = { id: 'a', revision: 5, confirmed: true, phase: 'collection',
    poem: ['甲','乙','丙','丁'], halls: [{ items: ['ticket'] }] };
  assert.doesNotThrow(() => assertFrozenMuseum(old, { ...old, written: true }));
  for (const patch of [{ poem: ['旧','乙','丙','丁'] }, { halls: [] },
    { confirmed: false }, { chatId: 999 }, { phase: 'poem' }]) {
    assert.throws(() => assertFrozenMuseum(old, { ...old, ...patch }));
  }
  assert.throws(() => assertFrozenMuseum({ ...old, written: true }, { ...old, written: false }));
});
