import test from 'node:test';
import assert from 'node:assert/strict';
import { compose, examples, slotKeys, rollParts, insertDraft, readLibrary, writeLibrary } from '../src/apps/messages/kaomoji/kaomojiModel.js';
test('unicode, spaces and reordered slots remain exact', () => {
  const parts = { a: ' e\u0301 ', b: '𝄞' };
  assert.equal(compose(parts, ['b','a']), '𝄞 e\u0301 ');
  assert.deepEqual(insertDraft('前后文', '𝄞 e\u0301 ', 1, 2), {text:'前𝄞 e\u0301 文',caret:7});
});
test('roll respects independent locks and presets', () => {
  const parts = {...examples[0].parts, leftEye:' custom '};
  const result = rollParts(parts, {leftEye:true}, '委屈', () => 0);
  assert.equal(result.leftEye, ' custom ');
  assert.equal(result.mouth, '﹏');
  assert.equal(Object.keys(result).length, slotKeys.length);
});
test('library persists independently and tolerates invalid storage', () => {
  const map = new Map();
  const storage = {getItem:k => map.get(k), setItem:(k,v) => map.set(k,v)};
  const lib = readLibrary(storage);
  lib.entries[0].favorite = true; lib.recent = [lib.entries[0].id];
  assert.equal(writeLibrary(storage, lib), true);
  assert.equal(readLibrary(storage).entries[0].favorite, true);
  assert.deepEqual(readLibrary(storage).recent, lib.recent);
  assert.equal(writeLibrary({setItem(){throw Error()}}, lib), false);
  assert.ok(readLibrary({getItem(){throw Error()}}).entries.length);
});
