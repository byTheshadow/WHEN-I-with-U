import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('chat instruction with isolated database and simulated API payload', async () => {
  const server = await createServer({
    configFile: false, logLevel: 'error', appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    plugins: [{
      name: 'isolated-sticker-db', enforce: 'pre',
      resolveId(id, importer) {
        if (id === '../../db' && importer?.includes('stickerInstruction')) return '\0sticker-test-db';
      },
      load(id) {
        if (id === '\0sticker-test-db') return `
          export const state = { mode: 'dynamic', rows: Array.from({length: 45}, (_,i)=>({name:'表情'+i})) };
          export default {
            settings: { get: async () => ({value: state.mode}) },
            stickers: { toArray: async () => state.rows }
          }`;
      }
    }]
  });
  try {
    const { buildStickerInstruction } = await server.ssrLoadModule('/src/services/stickerSearch/stickerInstruction.js');
    const { default: db, state } = await server.ssrLoadModule('\0sticker-test-db');
    const requests = [];
    const fakeApi = async payload => { requests.push(payload); };
    const send = async (chatId, messages) => fakeApi({
      messages: [{ role: 'system', content: await buildStickerInstruction(chatId, async () => messages) }]
    });
    await send('a',[{chatId:'a',sender:'user',content:'你好'}]);
    const count = () => requests.at(-1).messages[0].content.match(/当前可选名称：([^。]+)/)?.[1].split('、').length || 0;
    assert.equal(count(),30);
    state.mode = 'full';
    await send('b',[]);
    assert.equal(count(),45);
    state.mode = 'dynamic';
    state.rows = [{name:'新表情'}];
    await send('a',[]);
    assert.equal(count(),1);
    state.rows = [];
    await send('a',[]);
    assert.equal(count(),0);
  } finally { await server.close(); }
});
