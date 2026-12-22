import { getGenerationContext } from '../../messages/interactions/interactionAiService';
import { availableActions, townView } from './townEngine.js';
import { parseTownJson, validateTownDraft } from './townDraftProtocol.js';

// Uses the existing chat configuration and completion format. A signal lets this
// game cancel its own request without changing the shared AI service.
async function request(world, character, instruction, signal) {
  if (signal?.aborted) throw signal.reason;
  const context = await getGenerationContext(world.chatId);
  if (signal?.aborted) throw signal.reason;
  if (!context || context.character.id !== character.id || world.characterId !== character.id) {
    throw new Error('请检查聊天窗和 AI 接口配置。');
  }
  const config = context.apiConfig;
  const prompt = '你正在扮演 ' + character.name + '。角色设定 ' + (character.bio || '无') +
    '。补充设定 ' + (character.extraNotes || '无') + '。\n' + instruction + '\n严禁使用任何 emoji 或颜文字。';
  const response = await fetch(String(config.baseUrl).replace(/\/$/, '') + '/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.apiKey },
    body: JSON.stringify({
      model: config.model || 'gpt-3.5-turbo', temperature: 0.82,
      messages: [
        { role: 'system', content: '你是一个游戏里的角色扮演助手，严格按用户给出的要求生成内容。' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!response.ok) throw new Error('角色接口请求失败，请重试。');
  const payload = await response.json();
  return parseTownJson(payload?.choices?.[0]?.message?.content);
}

export async function requestTownAction(world, character, signal) {
  const actions = availableActions(world);
  const data = await request(world, character,
    '你是小镇的共建者。根据自己的性格独立选择一个合法行动，可以与 User 意见不同。' +
    '当前世界 ' + JSON.stringify({ ...townView(world), projects: world.projects, history: world.choices.slice(-8) }) +
    '。合法行动 ' + JSON.stringify(actions) +
    '。只输出 JSON {"actionId":"合法行动的id","line":"符合角色口吻的行动意向，最多100字"}。' +
    '不要声称完成尚在施工的工程，不要修改世界状态。', signal);
  return validateTownDraft(world, 'action', data);
}

export async function requestEpilogue(world, character, signal) {
  const data = await request(world, character,
    '百日已结束。根据实际发生的记录，以角色口吻写80至300字小镇后记。' +
    '未完成工程只能写作未来计划。只输出 JSON {"epilogue":"后记"}。记录 ' +
    JSON.stringify({ name: world.name, events: world.events, choices: world.choices,
      locations: world.locations, futurePlans: world.futurePlans }), signal);
  return validateTownDraft(world, 'epilogue', data);
}
