export function assertConfirmedMuseum(requested, stored) {
  if (!stored || !stored.confirmed || stored.phase !== 'collection' || !stored.chatId ||
      !Array.isArray(stored.poem) || stored.poem.length !== 4) {
    throw new Error('请先确认收藏册。');
  }
  if (!requested || requested.id !== stored.id || requested.revision !== stored.revision ||
      requested.chatId !== stored.chatId || requested.characterId !== stored.characterId ||
      JSON.stringify(requested.poem) !== JSON.stringify(stored.poem)) {
    throw new Error('收藏册已在其他窗口更新，请刷新后重试。');
  }
}