import React from 'react';
import { createRoot } from 'react-dom/client';

async function run() {
  // 每次测试使用独立数据库，避免测试入口触及日常数据。
  const testDbName = 'TripHomeRegression-' + crypto.randomUUID();
  const open = indexedDB.open.bind(indexedDB);
  indexedDB.open = (name, ...args) => open(name === 'WhenIWithUDatabase' ? testDbName : name, ...args);
  const { default: db } = await import('../src/db');
  const { default: TripApp } = await import('../src/apps/tripHome/TripApp');
  const catalog = await import('../src/apps/tripHome/tripCatalog');
  const service = await import('../src/apps/tripHome/tripService');
  const { serializeBackupValue, restoreBackupValue } = await import('../src/services/backupService');
  const checks = [];
  const check = (name, value) => { checks.push({ name, pass: !!value }); if (!value) throw Error(name); };
  const { TRIP_ITEMS: items, TRIP_DESTINATIONS: destinations, planTrip } = catalog;
  check('unique IDs', new Set(items.map(x=>x.id)).size === items.length && new Set(destinations.map(x=>x.id)).size === destinations.length);
  check('12 destinations / 23 items', destinations.length === 12 && items.length === 23);
  check('special destinations valid', items.filter(x=>x.destinationId).every(x=>catalog.getTripDestination(x.destinationId)?.special));
  check('ordinary foods random', ['strawberry-sandwich','apple-pie'].every(id=>{const p=planTrip({food:id});return !p.destination && p.pool.length===4 && p.pool.every(d=>!d.special)}));
  check('no food pool and duration', !planTrip().destination && planTrip().hours.join() === '3,8' && planTrip().pool.length === 4);
  check('old scene original', catalog.getTripJourneySceneUrl({destinationId:'park'}) === catalog.getTripDestination('park').sceneImageUrl);
  check('scene variant stable', catalog.getTripJourneySceneUrl({destinationId:'park',sceneKey:'variant-2'}).endsWith('/park-2.webp'));
  check('invalid key falls back', catalog.getTripJourneySceneUrl({destinationId:'park',sceneKey:'../bad'}) === catalog.getTripDestination('park').sceneImageUrl);
  check('scene selection boundaries', catalog.chooseTripSceneKey(catalog.getTripDestination('park'),()=>0)==='original' && catalog.chooseTripSceneKey(catalog.getTripDestination('park'),()=>0.99)==='variant-2');
  check('new assets resolve with base', catalog.getTripItemImageUrl(catalog.getTripItem('folding-map')).includes('/trip/expansion/items/'));
  const characterId = await db.characters.add({name:'测试旅客'});
  const residentId = await db.tripResidents.add({characterId,animalId:'fox',status:'home',luggage:serviceEmpty(),currentJourneyId:null});
  await db.settings.put({key:'tripHomeState',value:{coins:1000,inventory:{rice:2},checkinStreak:0,lastCheckinDate:''}});
  const checkin = await service.claimDailyCheckin(1700000000000);
  check('checkin once', checkin.ok && !(await service.claimDailyCheckin(1700000000000)).ok);
  for (const id of ['lemon-candy','film-camera','woven-bracelet','rice','strawberry-sandwich']) check('purchase '+id,(await service.purchaseTripItem(id)).ok);
  check('bad slot rejected', !(await service.setLuggageSlot(residentId,'prop','lemon-candy')).ok);
  check('equip food',(await service.setLuggageSlot(residentId,'food','lemon-candy')).ok);
  check('equip prop',(await service.setLuggageSlot(residentId,'prop','film-camera')).ok);
  check('equip gift',(await service.setLuggageSlot(residentId,'gift','woven-bracelet')).ok);
  const trip=await service.startTripJourney(residentId,{now:1700000000000,rng:()=>0.5});
  const journey=await service.getJourney(trip.journeyId);
  check('special destination and scene persisted',journey.destinationId==='island-post' && journey.sceneKey==='local-1' && journey.arriveAt-journey.departAt===30*3600000);
  check('luggage consumed',Object.values((await db.tripResidents.get(residentId)).luggage).every(x=>x===null));
  check('away locked',!(await service.setLuggageSlot(residentId,'food','rice')).ok);
  const restored=await restoreBackupValue(JSON.parse(JSON.stringify(await serializeBackupValue(journey))));
  check('backup field roundtrip',restored.sceneKey===journey.sceneKey && catalog.getTripJourneySceneUrl(restored)===catalog.getTripJourneySceneUrl(journey));
  await service.settleTripArrivals(journey.arriveAt);
  await service.saveJourneyPostcard(journey.id,{source:'fallback',letter:'一封测试明信片。',caption:'海岛邮局',hasExtraPhoto:true});
  check('claim',(await service.dismissArrivedJourney(journey.id)).ok);
  check('collection stable',(await service.listClaimedJourneys()).some(j=>j.id===journey.id && j.sceneKey==='local-1'));
  check('old inventory kept',(await service.getTripState()).inventory.rice===3);
  await service.setLuggageSlot(residentId,'food','strawberry-sandwich');
  const ordinary=await service.startTripJourney(residentId,{now:1700000000000,rng:()=>0.99});
  const row=await service.getJourney(ordinary.journeyId);
  check('ordinary real trip matches pool',planTrip({food:'strawberry-sandwich'}).pool.some(d=>d.id===row.destinationId));
  check('ordinary duration',row.arriveAt-row.departAt>=3*3600000 && row.arriveAt-row.departAt<=16*3600000);
  for (const id of ['black-tea','lemon-candy','matcha-dango','cinnamon-milk']) {
    const p = planTrip({food:id});
    check('special plan ' + id, p.destination?.id === catalog.getTripItem(id).destinationId);
  }
  for (const [id, effect] of [['film-camera','extra_photo'],['clear-raincoat','rain_story'],['folding-map','more_friends']]) {
    check('prop effect ' + id, catalog.getTripItem(id).effectKey === effect && planTrip({prop:id}).effects.length === 1);
  }
  const { SafeImage } = await import('../src/apps/tripHome/TripParts');
  const holder = document.createElement('div');
  holder.hidden = true;
  document.body.append(holder);
  const imageRoot = createRoot(holder);
  imageRoot.render(<SafeImage src="/missing-trip-test-image.webp" fallbackSrc="/WHEN-I-with-U/trip/expansion/items/folding-map.webp" fallback={<span>blank</span>}/>);
  for (let i=0; i<100 && !holder.querySelector('img[src*="folding-map"]'); i++) await new Promise(r=>setTimeout(r,30));
  check('missing image fallback', !!holder.querySelector('img[src*="folding-map"]'));
  imageRoot.unmount();
  holder.remove();
  window.tripTestResults=checks;
  createRoot(document.getElementById('root')).render(<TripApp onBackHub={()=>{}}/>);
}
function serviceEmpty(){return {food:null,prop:null,gift:null}}
if (location.hostname==='127.0.0.1' && new URLSearchParams(location.search).has('isolated')) {
  run().catch(error=>{window.tripTestError=String(error.stack||error);document.body.textContent=window.tripTestError});
} else document.body.textContent='请使用隔离测试启动器运行。';
