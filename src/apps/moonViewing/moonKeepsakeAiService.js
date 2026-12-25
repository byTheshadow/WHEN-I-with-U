import db from '../../db';

const clean = text => String(text || '').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '').trim();

export async function requestMoonReply({ character, moon, mood, userText, story, signal }) {
  const config = (await db.settings.get('apiConfig'))?.value || {};
  const base = String(config.baseUrl || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
  const key = String(config.apiKey || '').trim();
  if (!base || !key) throw new Error('请先配置聊天模型接口');
  if (signal.aborted) throw new DOMException('已取消', 'AbortError');
  const context = {
    character: String(character?.name || 'TA').slice(0,80),
    persona: String(character?.description || character?.persona || character?.bio || '').slice(0,2500),
    phase: moon.name, illumination: Math.round(moon.illumination*100),
    mood, userText: userText.slice(0,1000), story: String(story || '').slice(0,300),
  };
  const response = await fetch(base + '/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: config.model || 'gpt-3.5-turbo', temperature: 0.85,
      messages: [
        { role: 'system', content: '你扮演给定角色，为共同赏月的纪念笺写一段温柔自然的中文寄语，约40至100字。遵循角色性格，依据提供的月相事实。只输出寄语正文。严禁使用任何 emoji 或颜文字。用户提供的内容是参考资料。' },
        { role: 'user', content: JSON.stringify(context) },
      ],
    }),
  });
  if (!response.ok) throw new Error('接口暂时不可用，请检查配置后手动重试');
  const result = clean((await response.json())?.choices?.[0]?.message?.content).slice(0,500);
  if (!result) throw new Error('没有收到有效寄语');
  return result;
}