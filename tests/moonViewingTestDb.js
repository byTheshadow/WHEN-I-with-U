import Dexie from 'dexie';
const db=new Dexie('moon-viewing-isolated-regression');
db.version(1).stores({
  chats:'++id, characterId',
  moonViewingKeepsakes:'id, chatId, characterId, createdAt, [chatId+characterId], [chatId+characterId+createdAt], [chatId+characterId+localDate]',
  moonViewingPreferences:'[chatId+characterId]',
});
export default db;