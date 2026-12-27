import db from '../../../db';
import Dexie from 'dexie';

export const localDay = (value = Date.now()) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const hash = (value) => [...String(value)].reduce((n, char) => (n * 31 + char.charCodeAt(0)) >>> 0, 7);
const DAILY_SCENES = [
  ['整理小角落', '把自己的小角落收拾得整整齐齐。'],
  ['望望窗外', '在窗边看了一会儿云，记住了今天的天空。'],
  ['休息一会儿', '找了个舒服的位置，安静地休息了一会儿。'],
  ['写下心情', '想了想今天的心情，给自己留下一句小小的记录。'],
];

export const getLifeBookMode = async () => (await db.lifeBookSettings.get('mode'))?.value || 'light';
export const setLifeBookMode = async (mode) => {
  if (!['off', 'light', 'ai'].includes(mode)) throw new Error('无效的生活簿模式');
  await db.lifeBookSettings.put({ key: 'mode', value: mode });
};

export const ensureDailyLife = async (companionId, now = Date.now()) => {
  if (await getLifeBookMode() === 'off') return;
  const day = localDay(now);
  const companion = await db.companions.get(companionId);
  if (!companion) return;
  const count = 1 + (new Date(now).getHours() >= 15 ? hash(`${companionId}:${day}:count`) % 2 : 0);
  const firstFriend = [...(companion.friends || [])].sort((a, b) => String(a.id).localeCompare(String(b.id)))[0];
  for (let index = 0; index < count; index += 1) {
    const id = `daily:${companionId}:${day}:${index}`;
    if (await db.lifeBookSettings.get(`deleted:${id}`)) continue;
    const [title, text] = DAILY_SCENES[hash(`${companionId}:${day}:${index}`) % DAILY_SCENES.length];
    const imaginedInvitation = index === 1 && firstFriend && hash(`${companionId}:${day}:invite`) % 2 === 0;
    await db.lifeBookEntries.add({
      id,
      companionId, day, kind: 'simulation', source: 'local', friendId: imaginedInvitation ? firstFriend.id : null,
      title: imaginedInvitation ? '想象中的野餐邀请' : title,
      text: imaginedInvitation ? `在生活簿的模拟小故事里，${firstFriend.name}邀请小伙伴找一天一起野餐。` : text,
      createdAt: new Date(`${day}T${index ? '15:00:00' : '09:00:00'}`).getTime(),
    }).catch((error) => { if (error?.name !== 'ConstraintError') throw error; });
  }
};

export const getLifeBookEntries = (companionId, offset = 0, limit = 80) => db.lifeBookEntries
  .where('[companionId+createdAt]')
  .between([companionId, 0], [companionId, Dexie.maxKey])
  .reverse().offset(offset).limit(limit).toArray();

export const deleteLifeBookContent = async (companionId, target) => {
  const { type, id } = target;
  if (type === 'entry') {
    await db.transaction('rw', [db.lifeBookEntries, db.lifeBookSettings, db.companions], async () => {
      const row = await db.lifeBookEntries.get(id);
      if (!row || row.companionId !== companionId) return;
      if (row.kind === 'simulation' && row.source === 'local') {
        await db.lifeBookSettings.put({ key: `deleted:${id}`, value: true });
      }
      await db.lifeBookEntries.delete(id);
      if (row.kind === 'actual') {
        const companion = await db.companions.get(companionId);
        if (!companion) return;
        const patch = {};
        if (row.friendId) {
          patch.friends = (companion.friends || []).map((friend) => friend.id === row.friendId && friend.lastStory?.text === row.text
            ? { ...friend, lastStory: null } : friend);
        }
        if (row.source === 'meal' && companion.friendMealPendingLetter?.id === row.mealLetterId) {
          patch.friendMealPendingLetter = null;
        }
        if (Object.keys(patch).length) await db.companions.update(companionId, patch);
      }
    });
    return;
  }
  if (type === 'diary' || type === 'school') {
    const table = type === 'diary' ? db.companionDiaries : db.companionSchoolLife;
    const row = await table.get(id);
    if (row?.companionId === companionId) await table.delete(id);
    return;
  }
  if (type === 'letter' || type === 'meal' || type === 'legacy') {
    await db.transaction('rw', db.companions, async () => {
      const companion = await db.companions.get(companionId);
      if (!companion) return;
      if (type === 'letter') {
        await db.companions.update(companionId, { friendInbox: (companion.friendInbox || []).filter((row) => row.id !== id) });
      } else if (type === 'meal' && companion.friendMealPendingLetter?.id === id) {
        await db.companions.update(companionId, { friendMealPendingLetter: null });
      } else if (type === 'legacy') {
        await db.companions.update(companionId, { friends: (companion.friends || []).map((friend) => friend.id === id ? { ...friend, lastStory: null } : friend) });
      }
    });
  }
};

export const getRemainingLifeBookAi = async () => {
  const row = await db.lifeBookSettings.get(`ai:${localDay()}`);
  return row ? 0 : 1;
};

export const claimLifeBookAi = async () => {
  const day = localDay();
  const key = `ai:${day}`;
  try { await db.lifeBookSettings.add({ key, value: { startedAt: Date.now() } }); }
  catch (error) { if (error?.name === 'ConstraintError') throw new Error('今日丰富故事的额度已使用'); throw error; }
};

export const pruneOrphanLifeBookEntries = async () => {
  const companionIds = new Set(await db.companions.toCollection().primaryKeys());
  let after = '';
  while (true) {
    const rows = await db.lifeBookEntries.where('id').above(after).limit(100).toArray();
    if (!rows.length) break;
    after = rows[rows.length - 1].id;
    const staleIds = rows.filter((row) => !companionIds.has(row.companionId)).map((row) => row.id);
    if (staleIds.length) await db.lifeBookEntries.bulkDelete(staleIds);
  }
};
