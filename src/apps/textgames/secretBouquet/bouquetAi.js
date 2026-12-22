import { getGenerationContext } from '../../messages/interactions/interactionAiService';
import { FLOWER_BY_ID, THEMES } from './bouquetData.js';
import { buildActionPrompt, cleanBouquetText, parseBouquetAction } from './bouquetProtocol.js';

async function complete(chatId, characterId, prompt, signal) {
  const context = await getGenerationContext(chatId);
  if (!context || context.character.id !== characterId) throw new Error('请检查角色聊天和 AI 接口配置。');
  const { apiConfig, character } = context;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(String(apiConfig.baseUrl).replace(/\/$/, '') + '/chat/completions', {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiConfig.apiKey },
      body: JSON.stringify({ model: apiConfig.model || 'gpt-3.5-turbo', temperature: 0.75, messages: [
        { role: 'system', content: '你在双人花牌游戏中扮演角色 ' + character.name + '。设定：' + (character.bio || '') + '\n补充：' + (character.extraNotes || '') + '\n严禁使用任何 emoji 或颜文字。' },
        { role: 'user', content: prompt },
      ] }),
    });
    if (!response.ok) throw new Error('角色请求失败，请重试当前步骤。');
    const data = await response.json();
    const text = cleanBouquetText(data?.choices?.[0]?.message?.content);
    if (!text) throw new Error('角色返回了空内容，请重试。');
    return text;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('角色请求超时，请重试当前步骤。');
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
export async function requestBouquetAction(chatId, characterId, game, signal) {
  const raw = await complete(chatId, characterId, buildActionPrompt(game), signal);
  return parseBouquetAction(raw, game);
}
export async function requestBouquetLetter(chatId, characterId, game) {
  const chapters = game.chapters.map(c => ({ chapter: c.chapter + 1, ownTheme: THEMES[c.themes.char].name,
    ownFlowers: c.flowers.char.map(id => FLOWER_BY_ID[id].name),
    userFlowers: c.flowers.user.map(id => FLOWER_BY_ID[id].name), scores: c.scores,
    exchanges: c.history.map(h => ({ giver: h.giver, choice: h.choice })) }));
  const raw = await complete(chatId, characterId, '游戏已结束。根据以下真实配花和交换过程，以角色口吻写一张约 80 至 150 字的花语笺。不要捏造历史事实，不对现实关系或亲密度作判断。只输出信笺正文。\n' + JSON.stringify(chapters));
  return raw.slice(0, 500);
}
