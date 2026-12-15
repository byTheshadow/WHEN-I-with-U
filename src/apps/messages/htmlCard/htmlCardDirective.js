import { HTML_CARD_AUTO, HTML_CARD_LIMITS } from './htmlCardConstants';

const WANT_PATTERN = /\s*\[HTML_CARD_WANT(?::\s*([^\]]*))?\]\s*/i;
const WANT_PATTERN_ALL = /\s*\[HTML_CARD_WANT(?::\s*[^\]]*)?\]\s*/gi;
const REQUEST_PATTERN = /(?:做|制作|写|弄|来|生成|设计|创建|给我|帮我|想要|想看|做个|做一个|请)[^。！？!?\n]{0,18}(?:网页|页面|网页卡片|HTML|html|CSS|css|小组件|小游戏)/i;

export const HTML_CARD_PROMPT_NOTE = `
【可选行为：做一个 HTML/CSS 小卡片】
如果你此刻特别想亲手给用户做一个漂亮、能点击互动的网页小卡片，可以自己决定做；没有这个念头就不要做。
想做时，在回复正文最后单独一行写（用户看不到这一行）：
[HTML_CARD_WANT: 一句话描述这张卡片]
例如：[HTML_CARD_WANT: 一个可以翻开的晚安卡片]
这次回复里不要写网页代码；系统会在回复后单独生成一条卡片消息。`;

const EXPLICIT_ADDON = `
用户明确要求了网页 / HTML / CSS 内容。请在回复中自然接住这个请求，并在末尾加上 HTML_CARD_WANT 标签，标签里的描述要忠实保留用户想要的主题。`;

const NO_OFFER = Object.freeze({ note: '', offered: false, explicit: false });

export const hasExplicitHtmlCardRequest = (userTexts = []) => (
  (Array.isArray(userTexts) ? userTexts : []).some((text) => REQUEST_PATTERN.test(String(text || '')))
);

export const buildHtmlCardPromptNote = ({ chat, userTexts = [], now = Date.now(), random = Math.random } = {}) => {
  if (!chat?.id) return NO_OFFER;

  const explicit = hasExplicitHtmlCardRequest(userTexts);
  if (explicit) {
    return { note: `${HTML_CARD_PROMPT_NOTE}${EXPLICIT_ADDON}`, offered: true, explicit: true };
  }

  const lastAutoAt = Number(chat.htmlCardLastAutoAt) || 0;
  if (now - lastAutoAt < HTML_CARD_AUTO.cooldownMs) return NO_OFFER;
  if (random() >= HTML_CARD_AUTO.offerProbability) return NO_OFFER;

  return { note: HTML_CARD_PROMPT_NOTE, offered: true, explicit: false };
};

export const applyHtmlCardDirective = ({ content }) => {
  const rawContent = String(content || '');
  const match = WANT_PATTERN.exec(rawContent);

  return {
    content: rawContent.replace(WANT_PATTERN_ALL, ''),
    wantsHtmlCard: Boolean(match),
    idea: match
      ? String(match[1] || '').replace(/\s+/g, ' ').trim().slice(0, HTML_CARD_LIMITS.requestChars)
      : '',
  };
};
