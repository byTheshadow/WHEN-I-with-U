import db from '../../../db';
import { claimLifeBookAi, ensureDailyLife, getLifeBookMode, localDay } from './lifeBookService';

const readSmallResponse = async (response) => {
  const MAX_BYTES = 64 * 1024;
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('AI 返回内容过大');
  if (!response.body?.getReader) throw new Error('当前浏览器无法安全读取 AI 回复');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw new Error('AI 返回内容过大');
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return JSON.parse(body);
  } finally { reader.cancel().catch(() => {}); }
};

export const enrichTodayLife = async (companionId, signal) => {
  if (await getLifeBookMode() !== 'ai') throw new Error('请先开启 AI 丰富模式');
  const companion = await db.companions.get(companionId);
  if (!companion) throw new Error('小伙伴不存在');
  const config = (await db.settings.get('apiConfig'))?.value || {};
  if (!config.baseUrl || !config.apiKey) throw new Error('请先配置 AI 接口');
  const day = localDay();
  await ensureDailyLife(companionId);
  const entries = await Promise.all([0, 1].map((index) => db.lifeBookEntries.get('daily:' + companionId + ':' + day + ':' + index)));
  const context = entries.filter((row) => row?.kind === 'simulation' && row.source === 'local')
    .map((row) => row.text).join('；').slice(0, 180);
  if (!context) throw new Error('今天的本地日常已删除，无法丰富故事');
  await claimLifeBookAi();
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model: config.model || 'gpt-3.5-turbo', max_tokens: 180,
      messages: [
        { role: 'system', content: '为虚构小伙伴写一段60到100字的温柔生活小报。只扩写给定的本地模拟内容，不要声称发生过上学、送礼、朋友来信等未给出的真实事件。不要输出标题。' },
        { role: 'user', content: `小伙伴叫${String(companion.name || '小伙伴').slice(0, 20)}。今日模拟日常：${context}` },
      ],
    }),
  });
  if (!response.ok) throw new Error(`AI 请求失败（${response.status}）`);
  const data = await readSmallResponse(response);
  const text = String(data.choices?.[0]?.message?.content || '').trim().slice(0, 400);
  if (!text) throw new Error('AI 没有返回内容');
  await db.lifeBookEntries.put({
    id: `ai:${companionId}:${day}`, companionId, day, friendId: null,
    kind: 'simulation', source: 'ai', title: '丰富今日故事', text, createdAt: Date.now(),
  });
  return text;
};
