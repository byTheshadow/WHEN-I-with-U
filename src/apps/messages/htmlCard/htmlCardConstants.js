export const HTML_CARD_MESSAGE_TYPE = 'html_card';

export const HTML_CARD_STATUS = Object.freeze({
  QUEUED: 'queued',
  MAKING: 'making',
  READY: 'ready',
  FAILED: 'failed',
  DELETED: 'deleted',
});

export const HTML_CARD_LIMITS = Object.freeze({
  titleChars: 18,
  descriptionChars: 180,
  requestChars: 100,
  // HTML 只在弹窗中加载；限制单卡片体积，避免异常模型输出占用过多内存。
  htmlChars: 30000,
  attempts: 2,
  dryRunMs: 1800,
  maxQueueSize: 3,
});

export const HTML_CARD_AUTO = Object.freeze({
  cooldownMs: 6 * 60 * 60 * 1000,
  offerProbability: 0.25,
});
