import { usedIds, validatePreview } from './isleEngine.js';
import { THEMES } from './wordBank.js';
export function buildPrompt(s) {
  const used = usedIds(s), byId = new Map(s.tiles.map(t => [t.id, t.text]));
  return JSON.stringify({ task: '为下一行选择 1 到 12 个未使用词块，按诗句顺序仅输出 JSON 字符串数组，元素必须为提供的 ID，不得重复。严禁使用任何 emoji 或颜文字。',
    theme: THEMES[s.theme].name, confirmed: s.rows.filter(r => r.tileIds.length).map(r => r.tileIds.map(id => byId.get(id)).join('')),
    pool: s.tiles.filter(t => !used.has(t.id)).map(({ id, text }) => ({ id, text })) });
}
export function parsePreview(raw, s) {
  let ids;
  try { ids = JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*|\s*```$/g, '')); }
  catch { throw new Error('角色返回格式无效，请重试。'); }
  return validatePreview(s, ids);
}
// Dependencies are injectable for offline tests. Configuration is read only on an explicit request.
export async function requestPreview(s, { signal, getContext, fetcher = globalThis.fetch }) {
  const ctx = await getContext();
  if (signal?.aborted) throw new Error('已取消。');
  if (!ctx) throw new Error('请先绑定角色并配置 AI 接口。');
  const { character, apiConfig } = ctx;
  const response = await fetcher(String(apiConfig.baseUrl).replace(/\/$/, '') + '/chat/completions', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiConfig.apiKey },
    body: JSON.stringify({ model: apiConfig.model || 'gpt-3.5-turbo', temperature: 0.75, messages: [
      { role: 'system', content: '你是诗歌共作者 ' + character.name + '。设定：' + (character.bio || '') + '\n' + (character.extraNotes || '') + '\n严禁使用任何 emoji 或颜文字。' },
      { role: 'user', content: buildPrompt(s) }
    ] })
  });
  if (!response.ok) throw new Error('角色请求失败，请重试。');
  const body = await response.json();
  if (signal?.aborted) throw new Error('已取消。');
  return parsePreview(body?.choices?.[0]?.message?.content, s);
}
export async function requestCharacterLine(s, chatId, characterId, signal) {
  const { getGenerationContext } = await import('../../messages/interactions/interactionAiService.js');
  return requestPreview(s, { signal, getContext: async () => {
    const ctx = await getGenerationContext(chatId);
    return ctx?.character?.id === characterId ? ctx : null;
  } });
}
