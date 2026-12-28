import Dexie from 'dexie';
import db from '../../../../db/index.js';
import { generateBackupData, serializeBackupValue, restoreBackupValue } from '../../../../services/backupService.js';
import { createIsle, moveTile, change, acceptPreview, usedIds } from '../isleEngine.js';
import { loadWorkspace, saveWorkspace, sendPoem, scopeKey } from '../isleStore.js';
import { pngBlob, textBlob } from '../isleExport.js';
import { requestPreview } from '../isleAi.js';
const output = document.getElementById('result'), results = [];
function assert(v, label) { if (!v) throw new Error(label); results.push('通过 · ' + label); }
try {
  if (location.hostname !== '127.0.0.1' || location.port !== '5197') throw new Error('仅允许隔离测试地址');
  // Dedicated test origin, with synthetic chat IDs only.
  const id = Date.now(), char = id + 1;
  await db.chats.put({ id, characterId: char, title: '专项测试' });
  let s = createIsle('dream', 123);
  await saveWorkspace(id, char, null, s);
  const loaded = await loadWorkspace(id, char);
  assert(loaded.state.seed === 123, '草稿刷新恢复');
  assert(!(await loadWorkspace(id, char + 1)), '角色作用域隔离');
  let stale = false;
  try { await saveWorkspace(id, char, null, s); } catch { stale = true; }
  assert(stale, '拒绝过期写入');
  s = moveTile(s, s.tiles[0].id, 0);
  await saveWorkspace(id, char, loaded.state, s);
  const aiId = s.tiles[1].id;
  const ctx = async () => ({ character: { name: '测试' }, apiConfig: { baseUrl: 'https://example.invalid', apiKey: 'mock' } });
  const ids = await requestPreview(s, { getContext: ctx, fetcher: async () => ({
    ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify([aiId]) } }] })
  }) });
  assert(!usedIds(s).has(aiId), '预览不占用词片');
  const next = acceptPreview(s, ids, 1);
  assert(usedIds(next).has(aiId), '确认后占用词片');
  await saveWorkspace(id, char, s, next); s = next;
  for (let i = 2; i < 4; i++) {
    const n = moveTile(s, s.tiles[i].id, i);
    await saveWorkspace(id, char, s, n); s = n;
  }
  const done = change(s, { status: 'finished', title: '测试诗笺' });
  await saveWorkspace(id, char, s, done, [done]);
  const txt = textBlob(done);
  assert((await txt.text()).includes('\n'), '纯文本保留换行');
  const png = await pngBlob(done, true);
  const bytes = new Uint8Array(await png.slice(0, 8).arrayBuffer());
  assert(png.type === 'image/png' && bytes[0] === 137 && bytes[1] === 80, 'PNG 实际编码');
  await Promise.all([sendPoem(id, char, done), sendPoem(id, char, done)]);
  const messages = await db.messages.where('chatId').equals(id).toArray();
  assert(messages.filter(m => m.metadata?.wordIsleId === done.id).length === 1, '并发回传幂等');
  assert((await loadWorkspace(id, char)).state.sent, '回传状态持久化');
  const sentRow = await loadWorkspace(id, char);
  assert(sentRow.works[0].sent, '收藏同步回传标记');
  const fresh = createIsle('daily', 99);
  await saveWorkspace(id, char, sentRow.state, fresh);
  const reopened = await saveWorkspace(id, char, fresh, { ...sentRow.works[0], sent: false, revision: fresh.revision + 1 });
  assert(reopened.state.sent, '重开收藏保留回传标记');
  await sendPoem(id, char, reopened.state);
  assert(await db.messages.where('chatId').equals(id).count() === 1, '重开后回传幂等');
  const row = await loadWorkspace(id, char);
  const roundtrip = await restoreBackupValue(await serializeBackupValue(row));
  assert(roundtrip.scope === scopeKey(id, char) && roundtrip.works[0].id === done.id, '备份记录往返');
  const backup = await generateBackupData();
  assert(backup.data.wordIsleWorkspaces.some(r => r.scope === row.scope), '全量备份包含词屿');
  const name = 'WordIsleMigrationTest-' + id;
  const old = new Dexie(name); old.version(131).stores({ oldRows: 'id' });
  await old.open(); await old.table('oldRows').put({ id: 1, value: '保留' }); old.close();
  const upgraded = new Dexie(name); upgraded.version(131).stores({ oldRows: 'id' });
  upgraded.version(132).stores({ wordIsleWorkspaces: 'scope, chatId, characterId, updatedAt' });
  await upgraded.open();
  assert((await upgraded.table('oldRows').get(1)).value === '保留', '131 到 132 增量迁移保留旧表');
  upgraded.close(); await Dexie.delete(name);
  output.textContent = results.join('\n');
} catch (e) { output.textContent = results.join('\n') + '\n失败 · ' + e.message; }
