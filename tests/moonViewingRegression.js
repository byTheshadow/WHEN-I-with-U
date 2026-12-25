import db from './moonViewingTestDb.js';
import { saveKeepsake, listKeepsakesPage, toggleStoryFavorite, getMoonPreferences } from '../src/apps/moonViewing/moonKeepsakeService.js';
import { deleteMoonViewingForChat } from '../src/apps/moonViewing/moonViewingCleanup.js';

function assert(value,message){if(!value) throw new Error(message);}
async function run(){
  await db.delete();await db.open();
  await db.chats.bulkPut([{id:1,characterId:2},{id:3,characterId:4}]);
  await saveKeepsake({id:'first',chatId:1,characterId:2,userText:'月窗'});
  await toggleStoryFavorite(1,2,'moon-story-1');
  await saveKeepsake({id:'other',chatId:3,characterId:4,userText:'另一轮月'});
  await toggleStoryFavorite(3,4,'moon-story-2');
  const rows=Array.from({length:110},(_,i)=>({id:'page-'+String(i).padStart(3,'0'),chatId:1,characterId:2,createdAt:1000,localDate:'2026-01-01'}));
  await db.moonViewingKeepsakes.bulkPut(rows);
  const ids=new Set();let cursor=null;
  do {
    const page=await listKeepsakesPage(1,2,cursor,17);
    for(const row of page.rows){assert(!ids.has(row.id),'duplicate page row');ids.add(row.id);}
    cursor=page.next;
  } while(cursor);
  assert(ids.size===111,'pagination lost rows with equal timestamps');
  await db.transaction('rw',db.chats,db.moonViewingKeepsakes,db.moonViewingPreferences,async()=>{
    await deleteMoonViewingForChat(db,1);await db.chats.delete(1);
  });
  assert(await db.moonViewingKeepsakes.count()===1,'scoped cleanup failed');
  assert((await getMoonPreferences(3,4)).favorites.length===1,'other scope was deleted');
  let rejected=false;try{await saveKeepsake({id:'late',chatId:1,characterId:2,userText:'迟到'});}catch{rejected=true;}
  assert(rejected,'deleted chat accepted a late write');
  rejected=false;try{await toggleStoryFavorite(1,2,'moon-story-1');}catch{rejected=true;}
  assert(rejected,'deleted chat accepted a favorite');
  await db.delete();
}
let result;
try{await run();result='PASS moon viewing storage regression';}
catch(error){result='FAIL '+(error.stack || error.message);}
document.querySelector('#result').textContent=result;
await fetch('/test-result',{method:'POST',body:result});