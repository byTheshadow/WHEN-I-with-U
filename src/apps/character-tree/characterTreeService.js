import Dexie from 'dexie';
import db from '../../db';
import { generateResponse } from '../../services/aiService';

const DAY_MS = 24 * 60 * 60 * 1000;
const keyFor = ({ chatId, characterId, eventYear = new Date().getFullYear() }) => {
  if (chatId == null || characterId == null || !Number.isInteger(Number(eventYear))) {
    throw new Error('character-tree-invalid-identity');
  }
  return `character-tree:v1:${Number(chatId)}:${Number(characterId)}:${Number(eventYear)}`;
};

const textOf = (message) => {
  const versions = Array.isArray(message?.versions) ? message.versions : [];
  const version = versions[message.currentVersionIndex ?? 0] || versions[0] || message;
  return version.type === 'text' && typeof version.content === 'string' ? version.content.trim() : '';
};

const sideOf = (message) => message.sender === 'user' ? 'user' : message.sender === 'character' ? 'char' : null;

const segmentWords = (text) => {
  const kaomoji = text.match(/[ヽ٩૮╰＼\\/]?[(（][^()（）\s]{2,14}[)）][ノﾉ۶و✧♡~]*/gu) || [];
  const plain = kaomoji.reduce((value, face) => value.split(face).join(' '), text)
    .replace(/[\u{1F000}-\u{1FAFF}\uFE0F\u200D\p{Extended_Pictographic}]/gu, '');
  const stop = new Set(['我们','你们','他们','这个','那个','就是','但是','然后','因为','所以','可以','一个','什么','已经','还是','没有']);
  const parts = typeof Intl.Segmenter === 'function'
    ? [...new Intl.Segmenter('zh', { granularity: 'word' }).segment(plain)]
      .filter((part) => part.isWordLike).map((part) => part.segment)
    : plain.match(/[\p{L}\p{N}]+/gu) || [];
  return [...parts.map((word) => word.toLowerCase())
    .filter((word) => [...word].length >= 2 && [...word].length <= 18 && /\p{L}/u.test(word) && !stop.has(word)), ...kaomoji];
};

/** 从截至 now 的最近 14 天本地消息提取词频和原句 ID。 */
export async function extractCharacterTreeWords({ chatId, characterId, now = new Date(), limit = 30 }) {
  keyFor({ chatId, characterId });
  const end = new Date(now);
  if (!Number.isFinite(end.getTime())) throw new Error('character-tree-invalid-date');
  const start = new Date(end.getTime() - 14 * DAY_MS);
  const rows = await db.messages.where('[chatId+timestamp]')
    .between([Number(chatId), Dexie.minKey], [Number(chatId), Dexie.maxKey])
    .filter((message) => {
      const time = new Date(message.timestamp).getTime();
      return time >= start.getTime() && time <= end.getTime()
        && (message.characterId == null || Number(message.characterId) === Number(characterId))
        && (!message.mode || message.mode === 'online')
        && !!sideOf(message);
    }).toArray();
  const counts = { user: new Map(), char: new Map() };
  for (const message of rows) {
    const text = textOf(message);
    const side = sideOf(message);
    if (!text || !side) continue;
    const words = counts[side];
    for (const word of segmentWords(text)) {
      const entry = words.get(word) || { word, count: 0, messageIds: [] };
      entry.count++;
      if (!entry.messageIds.includes(message.id)) entry.messageIds.push(message.id);
      words.set(word, entry);
    }
  }
  const rank = (map) => [...map.values()].sort((a, b) => b.count - a.count || a.word.localeCompare(b.word))
    .slice(0, Math.max(0, Number(limit) || 0));
  const user = rank(counts.user);
  const char = rank(counts.char);
  const charSet = new Set(char.map((item) => item.word));
  return {
    chatId: Number(chatId), characterId: Number(characterId),
    startAt: start.toISOString(), endAt: end.toISOString(),
    userWords: user.map((item) => item.word), charWords: char.map((item) => item.word),
    shared: user.filter((item) => charSet.has(item.word)).map((item) => item.word),
    sources: { user, char }
  };
}

/** 按聊天室、角色及活动年份保存或读取树数据。 */
export async function saveCharacterTree(identity, data) {
  const key = keyFor(identity);
  const value = { ...data, chatId: Number(identity.chatId), characterId: Number(identity.characterId),
    eventYear: Number(identity.eventYear ?? new Date().getFullYear()), updatedAt: new Date().toISOString() };
  await db.settings.put({ key, value });
  return value;
}

export async function updateCharacterTreeHang(identity, patch) {
  const key = keyFor(identity);
  const allowed = {};
  for (const field of ['userHang', 'charHang']) {
    if (Object.prototype.hasOwnProperty.call(patch, field)) allowed[field] = patch[field];
  }
  return db.transaction('rw', db.settings, async () => {
    const record = await db.settings.get(key);
    if (!record?.value) throw new Error('character-tree-not-found');
    const value = { ...record.value, ...allowed, updatedAt: new Date().toISOString() };
    await db.settings.put({ ...record, value });
    return value;
  });
}

export async function getCharacterTree(identity) {
  return (await db.settings.get(keyFor(identity)))?.value ?? null;
}

/** 通过消息主键读取当前版本的原句。 */
export async function getCharacterTreeQuote(messageId, { chatId, characterId } = {}) {
  if (messageId == null) return null;
  const message = await db.messages.get(Number(messageId));
  if (!message || (chatId != null && Number(message.chatId) !== Number(chatId))
    || (characterId != null && message.characterId != null && Number(message.characterId) !== Number(characterId))) return null;
  const text = textOf(message);
  const side = sideOf(message);
  return text && side ? { id: message.id, chatId: message.chatId, side, text, timestamp: message.timestamp } : null;
}

/** 读取角色设定，通过项目通用 AI 接口生成一个挂词。 */
export async function generateCharacterHang({ chatId, characterId, userHang = '', treeWords = [] }) {
  keyFor({ chatId, characterId });
  const [character, chat] = await Promise.all([
    db.characters.get(Number(characterId)), db.chats.get(Number(chatId))
  ]);
  if (!character || !chat || Number(chat.characterId) !== Number(characterId)) throw new Error('character-tree-chat-not-found');
  const response = await generateResponse([
    { role: 'system', content: `你是角色 ${character.name}。角色设定：${character.bio || ''}。补充设定：${character.extraNotes || ''}。用户设定：${chat.userPersona || character.userPersona || ''}。请为你与用户的字符圣诞树写一个代表你的词或短句，最多18个字符。直接输出挂词，无引号、解释或换行。` },
    { role: 'user', content: JSON.stringify({ userHang, treeWords: Array.isArray(treeWords) ? treeWords.slice(0, 60) : [] }) }
  ]);
  const word = String(response || '').replace(/[\u{1F000}-\u{1FAFF}\uFE0F\u200D\p{Extended_Pictographic}]/gu, '').trim().split(/\r?\n/)[0].replace(/^[“”"'「」『』]+|[“”"'「」『』]+$/g, '').trim();
  if (!word || [...word].length > 18) throw new Error('character-tree-invalid-hang');
  return word;
}

