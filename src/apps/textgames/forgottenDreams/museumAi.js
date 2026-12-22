import { getGenerationContext, requestAiText } from '../../messages/interactions/interactionAiService';
import { buildMuseumPrompt, parseMuseumCandidate } from './museumProtocol.js';

export async function generateMuseumCandidate(chatId, game, character, kind, free, signal) {
  const context = await getGenerationContext(chatId);
  if (!context || context.character.id !== character.id) throw new Error('请检查聊天窗和 AI 接口配置。');
  let timer;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    const raw = await Promise.race([
      requestAiText({ apiConfig: context.apiConfig, systemPrompt: buildMuseumPrompt(game, context.character, kind, free), signal: controller.signal }),
      new Promise((_, reject) => { timer = setTimeout(() => { reject(new Error('生成超时，请重试。')); controller.abort(); }, 45000); }),
    ]);
    const candidate = parseMuseumCandidate(raw, game, kind, free);
    if (!candidate) throw new Error('生成内容无效，请重新生成。');
    return candidate;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}
