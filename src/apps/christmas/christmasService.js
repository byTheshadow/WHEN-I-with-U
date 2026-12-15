import db from '../../db';
import { CHRISTMAS_EVENT_YEAR, CHRISTMAS_GIFTS, getGiftState, normalizeEvent } from './christmasConstants';

const keyOf = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR }) => [Number(chatId), Number(characterId), Number(eventYear)];

const newEvent = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR }) => {
  const now = new Date().toISOString();
  return { chatId: Number(chatId), characterId: Number(characterId), eventYear: Number(eventYear), claimedDays: [], collectedGifts: [], currentStep: 'calendar', completedSteps: [], workshop: { step: 'calendar', decorationId: null, cocoaId: null }, startedAt: now, updatedAt: now, lastClaimedAt: null };
};

export const getChristmasEvent = async (identity) => {
  if (identity?.chatId == null || identity?.characterId == null) return null;
  const event = await db.christmasEvents.where('[chatId+characterId+eventYear]').equals(keyOf(identity)).first();
  return event ? normalizeEvent(event) : null;
};

export const ensureChristmasEvent = async (identity) => {
  const existing = await getChristmasEvent(identity);
  if (existing) return existing;
  const draft = newEvent(identity);
  try {
    const id = await db.christmasEvents.add(draft);
    return { ...draft, id };
  } catch (error) {
    if (error?.name !== 'ConstraintError') throw error;
    return getChristmasEvent(identity);
  }
};

export const claimChristmasGift = async ({ chatId, characterId, day, eventYear = CHRISTMAS_EVENT_YEAR }) => {
  const gift = CHRISTMAS_GIFTS.find((item) => item.day === Number(day));
  if (!gift) throw new Error('unknown-christmas-gift');
  return db.transaction('rw', db.christmasEvents, async () => {
    const event = await ensureChristmasEvent({ chatId, characterId, eventYear });
    if (event.claimedDays.includes(gift.day)) return event;
    if (getGiftState(gift.day, event) !== 'available') throw new Error('christmas-gift-not-available');
    const now = new Date().toISOString();
    const next = normalizeEvent({ ...event, claimedDays: [...event.claimedDays, gift.day], collectedGifts: [...event.collectedGifts, { day: gift.day, giftId: gift.id, name: gift.name, assetPath: gift.assetPath, claimedAt: now }], updatedAt: now, lastClaimedAt: now });
    await db.christmasEvents.put(next);
    window.dispatchEvent(new CustomEvent('christmas-event-updated', { detail: { chatId, characterId, eventYear } }));
    return next;
  });
};

export const saveWorkshopChoice = async ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR, patch }) => {
  const event = await ensureChristmasEvent({ chatId, characterId, eventYear });
  const now = new Date().toISOString();
  const next = normalizeEvent({ ...event, ...patch, workshop: { ...event.workshop, ...(patch.workshop || {}) }, updatedAt: now });
  await db.christmasEvents.put(next);
  window.dispatchEvent(new CustomEvent('christmas-event-updated', { detail: { chatId, characterId, eventYear } }));
  return next;
};

export const listChristmasChats = async () => {
  const [chats, characters] = await Promise.all([db.chats.orderBy('updatedAt').reverse().toArray(), db.characters.toArray()]);
  const byId = new Map(characters.map((character) => [String(character.id), character]));
  return chats.map((chat) => ({ chat, character: byId.get(String(chat.characterId)) })).filter(({ chat, character }) => chat?.id != null && character?.id != null);
};
