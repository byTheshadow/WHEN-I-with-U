export const radioSessionKey = (chatId, characterId) => 'moonlightRadio:session:' + JSON.stringify([chatId, characterId]);
export function assertRadioVersion(stored, expected) {
  if (!stored || stored.sessionId !== expected.sessionId || stored.revision !== expected.revision ||
      stored.chatId !== expected.chatId || stored.characterId !== expected.characterId)
    throw new Error('对局已在其他窗口更新，请重新进入。');
}
export function assertRadioSettlement(stored, expected) {
  assertRadioVersion(stored, expected);
  if (!['won', 'ended'].includes(stored.phase)) throw new Error('对局尚未结束。');
}
