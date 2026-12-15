import { dryRunToy, prepareInlineHtml } from '../toys/toySandbox';
import { HTML_CARD_LIMITS } from './htmlCardConstants';

const cleanText = (value, maxChars) => String(value || '')
  .replace(/<[^>]*>/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, maxChars);

const grabTag = (text, tag) => {
  const match = String(text || '').match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1].trim() : '';
};

const buildPrompt = ({ character, request }) => [
  `你是「${cleanText(character?.name || '角色', 40)}」。`,
  `角色简介：${cleanText(character?.bio, 500) || '无'}`,
  `补充设定：${cleanText(character?.extraNotes, 700) || '无'}`,
  '',
  '请为用户制作一张独立的 HTML/CSS 网页卡片。',
  request ? `用户想要的主题：${cleanText(request, HTML_CARD_LIMITS.requestChars)}` : '主题由你根据当前聊天气氛决定。',
  '',
  '严格只输出下面三个标签，不要解释：',
  `<html_card_title>标题，不超过 ${HTML_CARD_LIMITS.titleChars} 个字</html_card_title>`,
  `<html_card_description>给用户看的简短说明，不超过 ${HTML_CARD_LIMITS.descriptionChars} 个字</html_card_description>`,
  '<html_card_code>网页片段</html_card_code>',
  '',
  '代码要求：',
  '1. 只写 body 内部片段；可以包含内联 <style> 和可选的内联 <script>。',
  '2. 不使用外部脚本、外部图片、外部字体、网络请求或任何外部地址。',
  '3. 不使用 iframe、object、embed、form、localStorage、indexedDB、eval、new Function、window.open 或页面跳转。',
  '4. 设计优先适配手机，内容清晰、有边界、有一点视觉完成度。',
  `5. 整份代码不要超过 ${HTML_CARD_LIMITS.htmlChars} 个字符。`,
].join('\n');

const parseReply = (raw) => {
  const title = cleanText(grabTag(raw, 'html_card_title'), HTML_CARD_LIMITS.titleChars);
  const description = cleanText(grabTag(raw, 'html_card_description'), HTML_CARD_LIMITS.descriptionChars);
  const code = grabTag(raw, 'html_card_code');

  if (!title) return { problem: '缺少标题。' };
  if (!description) return { problem: '缺少说明。' };
  if (!code) return { problem: '缺少网页代码。' };

  const { html, problem } = prepareInlineHtml(code);
  if (problem) return { problem };
  return { title, description, html, problem: '' };
};

export const generateHtmlCard = async ({ character, chatId, request = '' }) => {
  // 只有真正开始制作卡片时才加载通用 AI 服务，避免聊天室加载卡片组件时
  // 再建立一条静态反向依赖。
  const { fetchAiCompletionWithTools } = await import('../../../services/aiService');
  const systemPrompt = buildPrompt({ character, request });
  const messages = [{ role: 'user', content: '请开始制作这张网页卡片。' }];

  let lastProblem = '';
  for (let attempt = 1; attempt <= HTML_CARD_LIMITS.attempts; attempt += 1) {
    const result = await fetchAiCompletionWithTools({
      systemPrompt,
      messages,
      chatId,
      characterId: character?.id || null,
    });
    if (result?.error) throw new Error(result.message || '网页卡片 AI 请求失败');
    const raw = result?.content || '';
    const parsed = parseReply(raw);
    let problem = parsed.problem;

    if (!problem) {
      const dry = await dryRunToy(parsed.html, HTML_CARD_LIMITS.dryRunMs);
      if (!dry.ok) problem = `代码加载时报错：${dry.error}`;
    }

    if (!problem) return { title: parsed.title, description: parsed.description, html: parsed.html };

    lastProblem = problem;
    messages.push(
      { role: 'assistant', content: String(raw || '').slice(0, HTML_CARD_LIMITS.htmlChars + 2000) },
      { role: 'user', content: `上一份不能用：${problem}。请完整重写三个标签，不要解释。` },
    );
  }

  throw new Error(lastProblem || '这次网页卡片没有制作成功');
};

