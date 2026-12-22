import { assertFrozenMuseum } from './museumFrozenGuard.js';
const DB_NAME = 'forgotten-dreams-v1';
function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('sessions', { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function listMuseums() {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readonly');
    const req = tx.objectStore('sessions').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
// IndexedDB 写事务串行执行，比较版本后才能更新，跨窗口共享同一份状态。
export async function updateMuseum(id, revision, transform) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readwrite');
    const store = tx.objectStore('sessions');
    const req = store.get(id);
    let result, failure;
    req.onsuccess = () => {
      try {
        const old = req.result;
        if ((old?.revision ?? -1) !== revision) throw new Error('对局已在其他窗口更新，请刷新后继续。');
        result = transform(old);
        if (old && (result.id !== old.id || result.chatId !== old.chatId || result.characterId !== old.characterId)) {
          throw new Error('不能更改对局归属。');
        }
        assertFrozenMuseum(old, result);
        result = { ...result, revision: revision + 1, updatedAt: Date.now() };
        store.put(result);
      } catch (e) { failure = e; tx.abort(); }
    };
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onabort = tx.onerror = () => { db.close(); reject(failure || tx.error || new Error('保存失败')); };
  });
}

export async function getMuseum(id) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('sessions', 'readonly');
    const request = tx.objectStore('sessions').get(id);
    let result;
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onabort = tx.onerror = () => { db.close(); reject(tx.error || new Error('读取存档失败。')); };
  });
}
