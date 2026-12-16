import Dexie from 'dexie';
import db from '../../db';
import { CHRISTMAS_EVENT_YEAR, CHRISTMAS_GIFTS, COCOA_OPTIONS, findDecoration, getBonusDecorationForGift, getDecorationForGift, getGiftState, normalizeEvent, WORKSHOP_ASSEMBLY_PARTS } from './christmasConstants';
import { createMemory, getMemoryById, updateMemory } from '../memory/memoryService';
import { MEMORY_CONFIDENCES, MEMORY_SOURCE_KINDS, MEMORY_SOURCE_STATES, MEMORY_SUBJECTS, MEMORY_TYPES } from '../memory/memoryConstants';

const keyOf = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR }) => [Number(chatId), Number(characterId), Number(eventYear)];
const CHRISTMAS_COMPLETION_LOCK_TTL_MS = 2 * 60 * 1000;
const completionKeyOf = ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR }) => `christmas-workshop:${Number(chatId)}:${Number(characterId)}:${Number(eventYear)}`;
const memoryIdOf = (completionKey) => `christmas-memory-${completionKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
const cleanChristmasText = (text = '') => String(text || '')
  .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
  .trim();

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
    const decoration = getDecorationForGift({ chatId, characterId, eventYear, day: gift.day });
    const bonusDecoration = getBonusDecorationForGift({ chatId, characterId, eventYear, day: gift.day });
    const next = normalizeEvent({
      ...event,
      claimedDays: [...event.claimedDays, gift.day],
      collectedGifts: [...event.collectedGifts, {
        day: gift.day,
        giftId: gift.id,
        name: gift.name,
        assetPath: gift.assetPath,
        decorationId: decoration?.id || null,
        decorationName: decoration?.name || null,
        decorationAssetPath: decoration?.assetPath || null,
        decorationSlot: decoration?.slot || null,
        decorationRarity: decoration?.rarity || null,
        decorationExtras: bonusDecoration ? [{ decorationId: bonusDecoration.id, decorationName: bonusDecoration.name, decorationAssetPath: bonusDecoration.assetPath, decorationSlot: bonusDecoration.slot, decorationRarity: bonusDecoration.rarity }] : [],
        claimedAt: now,
      }],
      updatedAt: now,
      lastClaimedAt: now,
    });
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

export const buildChristmasMemoryFallback = ({ eventYear = CHRISTMAS_EVENT_YEAR, characterName, decorationId, cocoaId, placedIngredients = [], placedParts = [], placedDecorations = {}, placedCrafts = [] }) => {
  const decoration = findDecoration(decorationId);
  const cocoa = COCOA_OPTIONS.find((option) => option.id === cocoaId);
  return `${eventYear} 年平安夜，我和${characterName || '角色'}一起完成了一间姜饼屋。${decoration ? `屋顶、窗户或门边留下了${decoration.name}。` : '小屋上还挂着你们一起放上去的装饰。'}我们一起把${placedIngredients.length || 0}种原料揉成面团，拼好了${placedParts.length || 0}个纸艺构件，挂了${Object.keys(placedDecorations).length + placedCrafts.length}件装饰，最后喝了${cocoa?.label || '热可可'}。`;
};

export const buildChristmasProductionSummary = ({ cocoaId, placedIngredients = [], placedParts = [], placedDecorations = {}, placedCrafts = [] }) => {
  const cocoa = COCOA_OPTIONS.find((option) => option.id === cocoaId);
  const partNames = placedParts.map((id) => WORKSHOP_ASSEMBLY_PARTS.find((part) => part.id === id)?.label).filter(Boolean);
  const decorationNames = [...Object.values(placedDecorations), ...placedCrafts.map((piece) => piece.id)]
    .map((id) => findDecoration(id)?.name)
    .filter(Boolean);
  return `原料：${placedIngredients.length || 0} 种；纸艺构件：${partNames.join('、') || `${placedParts.length || 0} 个`}；装饰：${decorationNames.join('、') || '保留基础糖霜'}；热可可：${cocoa?.label || '热可可'}。`;
};

const buildChristmasChatContent = ({ productionSummary, memoryContent }) => (
  `我们一起完成了圣诞姜饼屋。\n\n制作摘要\n${productionSummary}\n\n共同记忆\n${memoryContent}`
);

const findExistingChristmasMemory = async ({ chatId, completionKey }) => (
  db.memories
    .where('chatId')
    .equals(Number(chatId))
    .filter((memory) => memory.topicKey === completionKey)
    .first()
);

const findExistingChristmasWorkshopMessage = async ({ chatId, completionKey }) => (
  db.messages
    .where('[chatId+timestamp]')
    .between([Number(chatId), Dexie.minKey], [Number(chatId), Dexie.maxKey])
    .reverse()
    .filter((message) => message.metadata?.christmasWorkshopSummary === true && message.metadata?.completionKey === completionKey)
    .first()
);

const claimChristmasCompletion = async ({ chatId, characterId, eventYear, completionKey }) => {
  await ensureChristmasEvent({ chatId, characterId, eventYear });
  return db.transaction('rw', db.christmasEvents, async () => {
    const rawEvent = await db.christmasEvents.where('[chatId+characterId+eventYear]').equals(keyOf({ chatId, characterId, eventYear })).first();
    const event = normalizeEvent(rawEvent);
    if (event.workshop?.step === 'complete'
      && event.workshop?.memoryId
      && event.workshop?.chatMessageId
      && event.workshop?.completionState === 'complete') return event;

    const lockAt = event.workshop?.completionLockAt ? new Date(event.workshop.completionLockAt).getTime() : 0;
    const lockIsFresh = event.workshop?.completionState === 'saving'
      && event.workshop?.completionKey === completionKey
      && Number.isFinite(lockAt)
      && Date.now() - lockAt < CHRISTMAS_COMPLETION_LOCK_TTL_MS;
    if (lockIsFresh) throw new Error('christmas-workshop-save-in-progress');

    const now = new Date().toISOString();
    const locked = normalizeEvent({
      ...event,
      workshop: {
        ...event.workshop,
        completionKey,
        completionState: 'saving',
        completionLockAt: now,
      },
      updatedAt: now,
    });
    await db.christmasEvents.put(locked);
    return locked;
  });
};

const releaseChristmasCompletion = async ({ chatId, characterId, eventYear, completionKey, patch = {} }) => {
  await db.transaction('rw', db.christmasEvents, async () => {
    const rawEvent = await db.christmasEvents.where('[chatId+characterId+eventYear]').equals(keyOf({ chatId, characterId, eventYear })).first();
    if (!rawEvent) return;
    const event = normalizeEvent(rawEvent);
    if (event.workshop?.completionKey !== completionKey || event.workshop?.chatMessageId) return;
    const next = normalizeEvent({
      ...event,
      workshop: {
        ...event.workshop,
        ...patch,
        completionState: 'ready',
        completionLockAt: null,
      },
      updatedAt: new Date().toISOString(),
    });
    await db.christmasEvents.put(next);
  });
};

const appendChristmasWorkshopMessage = async ({ chatId, characterId, eventYear, completionKey, memoryId, productionSummary, memoryContent }) => {
  const timestamp = new Date().toISOString();
  const content = buildChristmasChatContent({ productionSummary, memoryContent });
  const metadata = {
    christmasWorkshopSummary: true,
    completionKey,
    eventYear: Number(eventYear),
    memoryId,
    productionSummary,
    memoryContent,
  };
  const messageId = await db.transaction('rw', db.christmasEvents, db.messages, db.chats, async () => {
    const rawEvent = await db.christmasEvents
      .where('[chatId+characterId+eventYear]')
      .equals(keyOf({ chatId, characterId, eventYear }))
      .first();
    const event = rawEvent ? normalizeEvent(rawEvent) : null;
    const existing = await findExistingChristmasWorkshopMessage({ chatId, completionKey });
    if (existing) {
      const versions = [...(Array.isArray(existing.versions) ? existing.versions : []), { type: 'text', content, metadata, timestamp }];
      await db.messages.update(existing.id, {
        content,
        metadata,
        versions,
        currentVersionIndex: versions.length - 1,
        timestamp,
      });
      await db.chats.update(Number(chatId), { updatedAt: timestamp });
      if (event) {
        await db.christmasEvents.put(normalizeEvent({
          ...event,
          workshop: { ...event.workshop, chatMessageId: existing.id },
          updatedAt: timestamp,
        }));
      }
      return existing.id;
    }
    if (event?.workshop?.chatMessageId) return event.workshop.chatMessageId;

    const createdMessageId = await db.messages.add({
      chatId: Number(chatId),
      characterId: Number(characterId),
      sender: 'user',
      type: 'text',
      content,
      metadata,
      versions: [{ type: 'text', content, metadata, timestamp }],
      currentVersionIndex: 0,
      isRead: true,
      timestamp,
    });
    await db.chats.update(Number(chatId), { updatedAt: timestamp });
    if (event) {
      await db.christmasEvents.put(normalizeEvent({
        ...event,
        workshop: { ...event.workshop, chatMessageId: createdMessageId },
        updatedAt: timestamp,
      }));
    }
    return createdMessageId;
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('new-local-message-inserted', { detail: { chatId: Number(chatId), sender: 'user', messageId } }));
  }
  return messageId;
};

export const completeChristmasWorkshop = async ({ chatId, characterId, eventYear = CHRISTMAS_EVENT_YEAR, characterName, decorationId, cocoaId, placedIngredients = [], placedParts = [], placedDecorations = {}, placedCrafts = [], placedPieces = placedCrafts, memoryContent = '', productionSummary = '' }) => {
  const completionKey = completionKeyOf({ chatId, characterId, eventYear });
  const event = await claimChristmasCompletion({ chatId, characterId, eventYear, completionKey });
  if (event.workshop?.step === 'complete'
    && event.workshop?.memoryId
    && event.workshop?.chatMessageId
    && event.workshop?.completionState === 'complete') return event;

  const completedAt = new Date().toISOString();
  const normalizedMemoryContent = cleanChristmasText(memoryContent);
  const normalizedProductionSummary = cleanChristmasText(productionSummary) || buildChristmasProductionSummary({ cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts });
  const fallbackMemoryContent = buildChristmasMemoryFallback({ eventYear, characterName, decorationId, cocoaId, placedIngredients, placedParts, placedDecorations, placedCrafts });

  try {
    const linkedMemory = event.workshop?.memoryId ? await getMemoryById(event.workshop.memoryId) : null;
    const existingMemory = linkedMemory || await findExistingChristmasMemory({ chatId, completionKey });
    const requestedMemoryContent = cleanChristmasText(normalizedMemoryContent || existingMemory?.content || event.workshop?.memoryContent || fallbackMemoryContent);
    let memory = existingMemory;
    if (!memory) {
      try {
        memory = await createMemory({
          chatId: Number(chatId),
          memoryId: memoryIdOf(completionKey),
          title: '一起完成了圣诞姜饼屋',
          content: requestedMemoryContent,
          type: MEMORY_TYPES.EPISODE,
          subject: MEMORY_SUBJECTS.SHARED,
          importance: 4,
          confidence: MEMORY_CONFIDENCES.USER_WRITTEN,
          sourceKind: MEMORY_SOURCE_KINDS.USER_CREATED,
          sourceState: MEMORY_SOURCE_STATES.USER_CREATED,
          topicKey: completionKey,
        });
      } catch (error) {
        const racedMemory = await findExistingChristmasMemory({ chatId, completionKey });
        if (!racedMemory) throw error;
        memory = racedMemory;
      }
    } else if (normalizedMemoryContent && cleanChristmasText(existingMemory.content) !== normalizedMemoryContent) {
      memory = await updateMemory(existingMemory.memoryId, {
        content: normalizedMemoryContent,
        title: '一起完成了圣诞姜饼屋',
      });
    }
    const savedMemoryContent = cleanChristmasText(normalizedMemoryContent || memory.content || requestedMemoryContent || fallbackMemoryContent);
    const nextWorkshop = {
      ...event.workshop,
      step: 'complete',
      decorationId: decorationId || event.workshop?.decorationId || null,
      cocoaId: cocoaId || event.workshop?.cocoaId || null,
      placedIngredients: placedIngredients.length ? placedIngredients : event.workshop?.placedIngredients || [],
      placedParts: placedParts.length ? placedParts : event.workshop?.placedParts || [],
      placedDecorations: Object.keys(placedDecorations).length ? placedDecorations : event.workshop?.placedDecorations || {},
      placedCrafts: placedCrafts.length ? placedCrafts : event.workshop?.placedCrafts || [],
      placedPieces: placedPieces.length ? placedPieces : event.workshop?.placedPieces || [],
      productionSummary: normalizedProductionSummary,
      memoryContent: savedMemoryContent,
      completedAt: event.workshop?.completedAt || completedAt,
      memoryId: memory.memoryId,
      completionKey,
      completionState: 'saving',
    };
    const next = normalizeEvent({
      ...event,
      currentStep: 'complete',
      completedSteps: Array.from(new Set([...event.completedSteps, 'mix', 'build', 'decorate', 'cocoa'])),
      memoryId: memory.memoryId,
      memorySavedAt: event.memorySavedAt || completedAt,
      workshop: nextWorkshop,
      updatedAt: completedAt,
    });
    await db.christmasEvents.put(next);
    const chatMessageId = await appendChristmasWorkshopMessage({ chatId, characterId, eventYear, completionKey, memoryId: memory.memoryId, productionSummary: normalizedProductionSummary, memoryContent: savedMemoryContent });
    const latest = await getChristmasEvent({ chatId, characterId, eventYear });
    const completed = normalizeEvent({
      ...(latest || next),
      currentStep: 'complete',
      completedSteps: Array.from(new Set([...(latest || next).completedSteps, 'mix', 'build', 'decorate', 'cocoa'])),
      memoryId: memory.memoryId,
      memorySavedAt: (latest || next).memorySavedAt || completedAt,
      workshop: {
        ...next.workshop,
        ...(latest || next).workshop,
        chatMessageId,
        completionState: 'complete',
        completionLockAt: null,
      },
      updatedAt: new Date().toISOString(),
    });
    await db.christmasEvents.put(completed);
    window.dispatchEvent(new CustomEvent('christmas-event-updated', { detail: { chatId, characterId, eventYear } }));
    return completed;
  } catch (error) {
    await releaseChristmasCompletion({
      chatId,
      characterId,
      eventYear,
      completionKey,
      patch: event.workshop?.memoryId ? { memoryId: event.workshop.memoryId, memoryContent: event.workshop.memoryContent } : {},
    });
    throw error;
  }
};

export const listChristmasChats = async () => {
  const [chats, characters] = await Promise.all([db.chats.orderBy('updatedAt').reverse().toArray(), db.characters.toArray()]);
  const byId = new Map(characters.map((character) => [String(character.id), character]));
  return chats.map((chat) => ({ chat, character: byId.get(String(chat.characterId)) })).filter(({ chat, character }) => chat?.id != null && character?.id != null);
};
