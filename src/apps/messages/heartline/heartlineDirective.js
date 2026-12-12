const HEARTLINE_WANT_TAG_PATTERN = /\s*\[HEARTLINE_WANT\]\s*/i;
const HEARTLINE_WANT_TAG_PATTERN_ALL = /\s*\[HEARTLINE_WANT\]\s*/gi;
const HEARTLINE_INTENT_PATTERN = /(我想|想要|让我|给我)\s*(调整|改变|换一下|改一下)\s*(我的)?\s*(心绪|情绪|心情|心跳状态)/i;

export const applyHeartlineDirective = ({ content }) => {
  const rawContent = String(content || '');
  return {
    content: rawContent.replace(HEARTLINE_WANT_TAG_PATTERN_ALL, '').trim(),
    wantsChange: HEARTLINE_WANT_TAG_PATTERN.test(rawContent)
      || HEARTLINE_INTENT_PATTERN.test(rawContent),
  };
};

