import test from 'node:test';
import assert from 'node:assert/strict';
import { createTownDraftManager } from '../townDraftManager.js';
import { parseTownJson, validateTownDraft } from '../townDraftProtocol.js';
import { createTown, applyAction, actorFor, availableActions } from '../townEngine.js';

const town = id => createTown({ id, name: '湖岸', characterId: 1, chatId: 2 });
const charTurn = () => {
  const world = town('one');
  return applyAction(world, { turn: 1, actor: 'user', actionId: 'build:gazebo' });
};
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((r, j) => { resolve = r; reject = j; });
  return { promise, resolve, reject };
};

test('valid candidate, reroll and failure preserve the world and last candidate', async () => {
  const world = charTurn(), snapshot = structuredClone(world);
  const manager = createTownDraftManager();
  const first = validateTownDraft(world, 'action', { actionId: 'discuss:town', line: '先聊聊。' });
  await manager.generate(async () => ({ version: 'a', value: first }));
  await manager.generate(async () => ({ version: 'b', value: { actionId: 'explore:book', line: '去看看。' } }));
  await manager.generate(async () => { throw new Error('网络失败'); });
  assert.equal(manager.getState().record.version, 'b');
  assert.equal(manager.getState().error, '网络失败');
  assert.deepEqual(world, snapshot);
  const next = applyAction(world, { turn: world.turn, actor: 'char', ...manager.getState().record.value });
  assert.equal(next.turn, 3);
  assert.equal(next.choices.length, 2);
  assert.throws(() => applyAction(next, { turn: 2, actor: 'char', ...first }));
  manager.dispose();
});

test('double clicks, canceled request and late response cannot replace newer result', async () => {
  const manager = createTownDraftManager();
  manager.hydrate({ version: 'old' });
  const slow = deferred();
  let calls = 0;
  const pending = manager.generate(() => { calls++; return slow.promise; });
  await Promise.resolve();
  assert.equal(await manager.generate(() => { calls++; }), false);
  manager.cancel();
  await manager.generate(async () => ({ version: 'new' }));
  slow.resolve({ version: 'late' });
  await pending;
  assert.equal(calls, 1);
  assert.equal(manager.getState().record.version, 'new');
  manager.dispose();
});

test('timeout and invalid output keep prior draft', async () => {
  const manager = createTownDraftManager({ timeoutMs: 15 });
  manager.hydrate({ version: 'valid' });
  await manager.generate(() => new Promise(() => {}));
  assert.equal(manager.getState().record.version, 'valid');
  assert.match(manager.getState().error, /超时/);
  assert.throws(() => parseTownJson('not JSON'));
  assert.throws(() => parseTownJson('[]'));
  assert.deepEqual(parseTownJson('```json\n{"line":"好"}\n```'), { line: '好' });
  const world = charTurn();
  assert.throws(() => validateTownDraft(world, 'action', { actionId: 'repair:missing', line: '好' }));
  assert.throws(() => validateTownDraft(world, 'action', { actionId: 'discuss:town', line: '' }));
  manager.dispose();
});

test('twenty turns, isolated worlds, events and projects stay deterministic', () => {
  let a = town('one'), b = town('two');
  const initialB = structuredClone(b);
  for (let i = 1; i <= 20; i++) {
    assert.equal(a.turn, i);
    assert.equal(actorFor(a), i % 2 ? 'user' : 'char');
    const choice = availableActions(a)[0];
    a = applyAction(a, { turn: i, actor: actorFor(a), actionId: choice.id });
    assert.deepEqual(b, initialB);
  }
  assert.equal(a.phase, 'finished');
  assert.equal(a.choices.length, 20);
  assert.equal(new Set(a.seen).size, 20);
  assert.equal(a.locations.gazebo.status, 'complete');
  assert.throws(() => applyAction(a, { turn: 20, actor: 'char', actionId: 'discuss:town' }));
  assert.deepEqual(validateTownDraft(a, 'epilogue', { epilogue: '记得湖边。' }), { epilogue: '记得湖边。' });
  assert.equal(a.epilogue, '');
});
