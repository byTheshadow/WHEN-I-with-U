import { getGenerationContext, requestAiText } from '../../messages/interactions/interactionAiService';
import { buildRadioPrompt, parseRadioResponse } from './moonlightRadioProtocol.js';

export async function requestRadioAction(chatId, game, character, signal) {
  if (!chatId) throw new Error('请先为该角色建立聊天并配置 AI 接口。');
  let timer;
  let expired = false;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const request = async () => {
      const context = await getGenerationContext(chatId);
      if (expired || controller.signal.aborted) throw new Error('请求已取消或超时。');
      if (!context || context.character.id !== character.id) {
        throw new Error('请检查角色聊天和 AI 接口配置。');
      }
      const systemPrompt = buildRadioPrompt(game, character);
      const raw = await requestAiText({ apiConfig: context.apiConfig, systemPrompt, signal: controller.signal });
      const action = parseRadioResponse(raw, game);
      if (!action) throw new Error('暗号或选择格式无效，请重试。');
      return action;
    };
    return await Promise.race([
      request(),
      new Promise((_, reject) => {
        timer = setTimeout(() => { expired = true; reject(new Error('请求超时，请重试。')); controller.abort(); }, 45000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
