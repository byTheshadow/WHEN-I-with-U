import { availableActions, actorFor } from './townEngine.js';

export function validText(text, max) {
  return typeof text === 'string' && text.trim().length > 0 && text.trim().length <= max &&
    !/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/u.test(text);
}

export function parseTownJson(raw) {
  if (typeof raw !== 'string') throw new Error('角色返回格式无效，请重试。');
  const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('角色返回格式无效，请重试。'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('角色返回格式无效，请重试。');
  return data;
}

export function validateTownDraft(world, kind, data) {
  if (kind === 'action') {
    if (world.phase !== 'playing' || actorFor(world) !== 'char' ||
        !availableActions(world).some(a => a.id === data?.actionId) || !validText(data?.line, 100)) {
      throw new Error('角色行动无效，请重试。');
    }
    return { actionId: data.actionId, line: data.line.trim() };
  }
  if (kind === 'epilogue') {
    if (world.phase !== 'finished' || !validText(data?.epilogue, 600)) throw new Error('后记格式无效，请重试。');
    return { epilogue: data.epilogue.trim() };
  }
  throw new Error('未知草稿类型。');
}
