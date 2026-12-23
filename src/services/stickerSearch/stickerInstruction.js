import db from '../../db';
import { selectStickerNames } from './selectStickerNames.js';

export async function buildStickerInstruction(chatId, getRecentMessages, suppliedMessages) {
  let rows = [];
  try {
    const setting = await db.settings.get('stickerCandidateMode').catch(() => null);
    rows = await db.stickers.toArray();
    let messages = suppliedMessages;
    if (!messages && setting?.value !== 'full') {
      try { messages = await getRecentMessages(chatId, 60); } catch { messages = []; }
    }
    const names = selectStickerNames(rows, {
      chatId, messages: messages || [], mode: setting?.value,
      turn: messages?.at(-1)?.id || messages?.at(-1)?.timestamp || 0
    });
    return formatInstruction(names);
  } catch {
    // If retrieval fails after reading the library, use a small valid fallback.
    try { return formatInstruction(selectStickerNames(rows, { chatId }).slice(0, 8)); }
    catch { return ''; }
  }
}

export function formatInstruction(names) {
  if (!names.length) return '';
  return `
【表情包交互规范】
- 可以根据当前对话自然选择是否发送表情包，也可以只回复文字。
- 发送语法：[STICKER: 表情包名称]，仅填写下列原名，不填写 URL。
- 当前可选名称：${names.join('、')}。
`;
}
