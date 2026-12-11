import db from '../../db';

export const RIFT_RETENTION_DAYS = 7;

export const removeRiftEmoji = (text = '') => (text == null ? '' : String(text))
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

export const getRiftAlias = async () => {
  const alias = await db.riftAliases.where('aliasId').equals('default').first();
  return removeRiftEmoji(alias?.name || '夜航马甲').slice(0, 80) || '夜航马甲';
};

export const setRiftAlias = async (name) => {
  const cleanName = removeRiftEmoji(name).slice(0, 80);
  if (!cleanName) throw new Error('invalid_alias');
  const existing = await db.riftAliases.where('aliasId').equals('default').first();
  await db.riftAliases.put({ ...existing, aliasId: 'default', name: cleanName, updatedAt: Date.now() });
  return cleanName;
};

export const getRiftDayKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getRetentionBoundary = (now = new Date()) => {
  const boundary = new Date(now);
  boundary.setDate(boundary.getDate() - RIFT_RETENTION_DAYS);
  return boundary.getTime();
};

const deleteBefore = async (table, boundary) => {
  await db.table(table).where('createdAt').below(boundary).delete();
};

export const purgeExpiredRiftData = async (now = new Date()) => {
  const boundary = getRetentionBoundary(now);
  await db.transaction('rw', db.riftSignals, db.riftPosts, db.riftReplies, db.riftBets, async () => {
    const expiredPosts = await db.riftPosts.where('createdAt').below(boundary).toArray();
    const expiredPostIds = expiredPosts.map((post) => post.id).filter(Boolean);
    await Promise.all([
      deleteBefore('riftSignals', boundary),
      deleteBefore('riftReplies', boundary),
      deleteBefore('riftBets', boundary),
    ]);
    if (expiredPostIds.length) {
      await db.riftReplies.where('postId').anyOf(expiredPostIds).delete();
      await db.riftPosts.bulkDelete(expiredPostIds);
    }
  });
};

export const clearRiftData = async () => {
  await db.transaction('rw', db.riftSignals, db.riftPosts, db.riftReplies, db.riftBets, async () => {
    await Promise.all([
    db.riftSignals.clear(),
    db.riftPosts.clear(),
    db.riftReplies.clear(),
    db.riftBets.clear(),
    ]);
  });
};

export const clearRiftChatData = async (chatId) => {
  if (!chatId) return;
  const normalizedChatId = String(chatId);
  const chatIdVariants = chatId === normalizedChatId ? [normalizedChatId] : [chatId, normalizedChatId];
  await db.transaction('rw', db.riftParticipants, db.riftSignals, db.riftPosts, db.riftReplies, db.riftBets, async () => {
    const posts = await db.riftPosts.toArray();
    const relatedPosts = posts.filter((post) => (
      chatIdVariants.some((variant) => String(post.chatId) === String(variant))
      || (Array.isArray(post.chatIds) && post.chatIds.some((id) => String(id) === normalizedChatId))
    ));
    const postIds = relatedPosts.map((post) => post.id).filter(Boolean);
    const bets = await db.riftBets.toArray();
    const relatedBetIds = bets
      .filter((bet) => Array.isArray(bet.chatIds) && bet.chatIds.some((id) => String(id) === normalizedChatId))
      .map((bet) => bet.id)
      .filter(Boolean);
    await db.riftParticipants.where('chatId').anyOf(chatIdVariants).delete();
    await db.riftSignals.where('chatId').anyOf(chatIdVariants).delete();
    if (relatedPosts.length) await db.riftPosts.bulkDelete(postIds);
    if (relatedBetIds.length) await db.riftBets.bulkDelete(relatedBetIds);
    if (postIds.length) {
      await db.riftReplies.where('postId').anyOf(postIds).delete();
    }
  });
};

const getEligibleSeedChats = async () => {
  const chats = await db.chats.orderBy('updatedAt').reverse().toArray();
  const participants = await db.riftParticipants.toArray();
  const participantMap = new Map(participants.map((item) => [String(item.chatId), item]));
  const eligibleChats = chats.filter((chat) => participantMap.get(String(chat.id))?.enabled !== false);
  const characterIds = [...new Set(eligibleChats.map((chat) => chat.characterId).filter(Boolean))];
  const characters = await Promise.all(characterIds.map((characterId) => db.characters.get(characterId)));
  const characterMap = new Map(characters.filter(Boolean).map((character) => [String(character.id), character]));

  return eligibleChats.map((chat) => ({
    chatId: chat.id,
    roomLabel: chat.title || chat.name || `聊天框 ${chat.id}`,
    characterName: characterMap.get(String(chat.characterId))?.name || '',
  }));
};

const fromStoredPost = (post, replies) => ({
  id: post.id,
  isPersisted: true,
  handle: post.handle,
  source: post.source,
  time: new Date(post.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  signal: post.signal,
  title: post.title,
  body: post.body,
  tone: post.tone,
  replies: replies
    .filter((reply) => reply.postId === post.id)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((reply) => ({ handle: reply.handle, text: reply.text })),
});

export const getRiftSquareThreads = async (now = new Date()) => {
  const dayKey = getRiftDayKey(now);
  const eligibleChats = await getEligibleSeedChats();
  const eligibleChatIds = new Set(eligibleChats.map((chat) => String(chat.chatId)));
  let posts = await db.riftPosts.where('[dayKey+kind]').equals([dayKey, 'square']).toArray();
  posts = posts.filter((post) => post.chatId && eligibleChatIds.has(String(post.chatId)));

  const postIds = posts.map((post) => post.id).filter(Boolean);
  const replies = postIds.length ? await db.riftReplies.where('postId').anyOf(postIds).toArray() : [];
  return posts.sort((a, b) => b.createdAt - a.createdAt).map((post) => fromStoredPost(post, replies));
};

export const appendRiftReply = async ({ postId, handle, text, createdAt = Date.now() }) => {
  const cleanText = removeRiftEmoji(text).slice(0, 360);
  const cleanHandle = removeRiftEmoji(handle || '夜航马甲').slice(0, 80) || '夜航马甲';
  if (!postId || !cleanText) return null;
  const post = await db.riftPosts.get(postId);
  if (!post || post.kind !== 'square') return null;
  const participant = await db.riftParticipants.where('chatId').equals(String(post.chatId)).first();
  if (participant?.enabled === false || !await db.chats.get(Number(post.chatId))) return null;
  const id = await db.riftReplies.add({ postId, handle: cleanHandle, text: cleanText, createdAt });
  return db.riftReplies.get(id);
};
