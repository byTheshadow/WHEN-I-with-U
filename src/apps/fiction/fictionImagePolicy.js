// 互动文游的存档级生图策略。
// 生图室仍提供 token、模型、采样器、风格词等基础配置；这里仅保存本存档的
// Anlas 开关和请求上限，不参与正向/负面提示词拼接。

import {
  FREE_MAX_PIXELS,
  FREE_MAX_STEPS,
  clampNovelAiParams,
  snapTo64,
} from '../imagestudio/imageGenRules';

export const FICTION_IMAGE_SIZE_LIMITS = {
  free: { label: '免费范围', maxPixels: FREE_MAX_PIXELS },
  standard: { label: '普通（约 1.5MP）', maxPixels: 1572864 },
  large: { label: '大图（约 4MP）', maxPixels: 4194304 },
};

export const FICTION_IMAGE_STEPS = [28, 40, 50];

export const buildDefaultFictionImagePolicy = () => ({
  allowAnlas: false,
  maxSize: 'free',
  maxSteps: FREE_MAX_STEPS,
});

export const normalizeFictionImagePolicy = (value) => {
  const source = value && typeof value === 'object' ? value : {};
  const maxSize = Object.prototype.hasOwnProperty.call(FICTION_IMAGE_SIZE_LIMITS, source.maxSize)
    ? source.maxSize
    : 'free';
  const parsedSteps = Math.round(Number(source.maxSteps));
  const maxSteps = FICTION_IMAGE_STEPS.includes(parsedSteps) ? parsedSteps : FREE_MAX_STEPS;

  return { allowAnlas: source.allowAnlas === true, maxSize, maxSteps };
};

const capPixels = (width, height, maxPixels) => {
  if (width * height <= maxPixels) return { width, height, changed: false };

  const ratio = Math.sqrt(maxPixels / (width * height));
  let nextWidth = Math.max(64, Math.floor((width * ratio) / 64) * 64);
  let nextHeight = Math.max(64, Math.floor((height * ratio) / 64) * 64);

  while (nextWidth * nextHeight > maxPixels && (nextWidth > 64 || nextHeight > 64)) {
    if (nextWidth >= nextHeight) nextWidth -= 64;
    else nextHeight -= 64;
  }

  return { width: nextWidth, height: nextHeight, changed: true };
};

export const resolveFictionNovelAiParams = (novelai, value) => {
  const policy = normalizeFictionImagePolicy(value);

  // 关闭 Anlas 时始终走现有免费范围夹紧，确保旧存档和默认行为不变。
  if (!policy.allowAnlas) return { ...clampNovelAiParams(novelai, false), policy };

  const width = snapTo64(novelai?.width);
  const height = snapTo64(novelai?.height);
  const requestedSteps = Math.round(Number(novelai?.steps)) || FREE_MAX_STEPS;
  const steps = Math.max(1, Math.min(requestedSteps, policy.maxSteps));
  const sizeLimit = FICTION_IMAGE_SIZE_LIMITS[policy.maxSize];
  const capped = capPixels(width, height, sizeLimit.maxPixels);
  const adjustments = [];

  if (steps !== requestedSteps) adjustments.push(`steps ${requestedSteps} 调整为 ${steps}`);
  if (capped.changed) {
    adjustments.push(`尺寸 ${width}x${height} 调整为 ${capped.width}x${capped.height}`);
  }

  return {
    params: { width: capped.width, height: capped.height, steps },
    adjustments,
    policy,
  };
};

