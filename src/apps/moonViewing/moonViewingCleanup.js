import Dexie from 'dexie';

// Call within the chat deletion transaction with both moon tables included.
export async function deleteMoonViewingForChat(db, chatId) {
  await db.moonViewingKeepsakes.where('chatId').equals(chatId).delete();
  await db.moonViewingPreferences.where('[chatId+characterId]')
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey], true, true).delete();
}