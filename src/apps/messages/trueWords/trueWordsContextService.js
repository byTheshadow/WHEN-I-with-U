import { TRUE_WORDS_BOUNDARY } from './trueWordsConstants';
import { getActiveTrueWords } from './trueWordsService';

export const buildTrueWordsPromptBlock = async (chatId) => {
  try {
    const active = await getActiveTrueWords(chatId);
    if (active) {
      return '输入框上方目前有一句真心话纸条。这次不要再输出真心话标签，也不要在聊天正文里提起纸条、真心话或用户有没有看过。';
    }

    return `
你可以偶尔交出一句没说出口的真心话。这不是常驻功能，没有固定频率，平时默认不要输出。
只有这一轮你心里真正想说、又不好意思写进正文时，才附加下面的格式。用户看不看、看了几次，你都不会知道，也不要去问。不要解释格式，不要在正文里提起「真心话」或折叠提示。严禁使用任何 emoji 或颜文字。

${TRUE_WORDS_BOUNDARY.START_TAG}
{"text":"一句第一人称的真心话，简短、具体、像私下才肯承认的那种。"}
${TRUE_WORDS_BOUNDARY.END_TAG}
`.trim();
  } catch (error) {
    console.warn('[TrueWords] 构建提示词失败：', error);
    return '';
  }
};
