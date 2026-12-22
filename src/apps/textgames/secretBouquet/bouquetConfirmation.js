export function assertBouquetWritable(game, expected) {
  if (!game || game.sessionId !== expected.sessionId) throw new Error('对局已更新，请重新进入。');
  if (game.revision !== expected.revision) throw new Error('对局已更新，请重新读取后回传。');
  if (game.phase !== 'finished' || !game.letter?.trim()) throw new Error('请先生成花笺并确认回传。');
}