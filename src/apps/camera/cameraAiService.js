// src/apps/camera/cameraAiService.js
//
// 次元合影相机 AI 与生图编排服务（切片 B）：
//   - 严禁从 src/services/aiService.js 导入，杜绝循环依赖；聊天/识图直接读取设置表发起原生 fetch。
//   - 识图优先读取独立视觉接口（visionApiConfig），未配置时自动回退主聊天接口（apiConfig）。
//   - 复用 imagestudio 的底层生图适配器、外貌锁定服务、画师串与 NovelAI 免费额度夹紧规则。
//   - 严格落实四道外貌防线：
//       1. 单人隔离生成（solo + 封堵多人负面词）
//       2. 贴纸永久绑定所属 characterId，重生成不随当前选角串台
//       3. 缺失 imageAppearance 时返回明确错误码，并支持从角色真实人设（bio / extraNotes / fandom）一键提炼
//       4. 贴纸专用 1:1 干净纯白底拼词管道，默认不混入生图室复杂场景前缀与用户外貌

import db from '../../db';
import { getCharacterAppearance } from '../imagestudio/appearanceService';
import { getEnabledArtistTagString } from '../imagestudio/artistTagService';
import {
  ImageGenError,
  requestNovelAiImage,
} from '../imagestudio/imageGenAdapters';
import { getImageGenConfig } from '../imagestudio/imageGenConfigService';
import { getImageGenProvider } from '../imagestudio/providers/imageGenProviderRegistry';
import { generateSeed, getMissingConfigItems } from '../imagestudio/imageGenRequest';
import {
  BACKEND_NOVELAI,
  clampNovelAiParams,
  joinPromptParts,
} from '../imagestudio/imageGenRules';
import {
  STICKER_NAI_NEGATIVE,
  STICKER_NAI_PREFIX,
  STICKER_NAI_SUFFIX,
  STICKER_THIRD_PARTY_PREFIX,
} from './cameraConstants';
import { loadImageSource, removeWhiteBackground } from './cameraImageEngine';
import { normalizeCharacterId, saveCameraSticker } from './cameraStorageService';

const CHAT_TIMEOUT_MS = 45000;
const STICKER_NAI_SIZE = 768;

export const removeEmoji = (text = '') =>
  String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\p{Extended_Pictographic}]/gu, '')
    .trim();

const stripCodeFence = (raw = '') =>
  String(raw || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

const parseJsonLoose = (raw = '') => {
  const cleaned = stripCodeFence(raw);
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } else {
      throw new Error('模型返回内容无法解析为 JSON');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('模型返回的 JSON 不是有效对象');
  }
  return parsed;
};

const normalizeApiBaseUrl = (rawUrl) =>
  String(rawUrl || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions\/?$/i, '')
    .replace(/\/models\/?$/i, '');

/**
 * 读取聊天或识图模型接口配置：
 *   - preferVision = true 时，优先读取独立的 visionApiConfig（适配主模型为纯文本模型的用户）；
 *   - 未配置独立视觉接口时，自动回退读取主聊天接口 apiConfig。
 */
const readCompletionApiConfig = async ({ preferVision = false } = {}) => {
  if (preferVision) {
    const visionSetting = await db.settings.get('visionApiConfig');
    const vCfg = visionSetting?.value || {};
    const vBase = normalizeApiBaseUrl(vCfg.baseUrl);
    const vKey = String(vCfg.apiKey || '').trim();
    const vModel = String(vCfg.model || '').trim();
    if (vBase && vKey) {
      return {
        baseUrl: vBase,
        apiKey: vKey,
        model: vModel || 'gpt-4o-mini',
        isVisionConfig: true,
      };
    }
  }

  const setting = await db.settings.get('apiConfig');
  const config = setting?.value || {};
  const baseUrl = normalizeApiBaseUrl(config.baseUrl);
  const apiKey = String(config.apiKey || '').trim();
  const model = String(config.model || '').trim() || 'gpt-4o-mini';

  if (!baseUrl || !apiKey) {
    throw new Error(
      preferVision
        ? '还没有配置识图或聊天模型接口，请先在「设置」中填写视觉识别接口或主聊天接口。'
        : '还没有配置聊天模型接口，请先在「设置」中填写接口地址和密钥。'
    );
  }

  return { baseUrl, apiKey, model, isVisionConfig: false };
};

const callChatCompletion = async ({ messages, temperature = 0.7, preferVision = false }) => {
  const { baseUrl, apiKey, model } = await readCompletionApiConfig({ preferVision });
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = '';
      try {
        const errText = await response.text();
        const parsed = JSON.parse(errText);
        detail = String(parsed?.error?.message || parsed?.message || errText).slice(0, 180);
      } catch {
        detail = '';
      }
      throw new Error(
        detail
          ? `模型请求失败（${response.status}）：${detail}`
          : `模型请求失败（状态码 ${response.status}）`
      );
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content === 'string') {
      return content.trim();
    }
    if (Array.isArray(content)) {
      return content
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim();
    }
    throw new Error('模型没有返回有效文本内容');
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('模型响应超时，请稍后重试。');
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
};

/**
 * 将照片缩放到适合多模态识图模型的轻量 JPEG DataURL（最大边 512px），减少流量与延迟。
 * 使用纯白底色填充，避免透明 PNG 线稿在黑底上不可见。
 */
const compressPhotoForVision = async (photoSource, maxSide = 512) => {
  const img = await loadImageSource(photoSource);
  const srcW = img.naturalWidth || img.width || 512;
  const srcH = img.naturalHeight || img.height || 512;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * scale));
  const h = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.8);
};

/**
 * 提取 db.characters 中真实存在的角色设定字段（bio / extraNotes / fandom），并兼容旧扩展字段。
 */
const collectCharacterProfileLines = (character) => {
  if (!character) return [];
  const lines = [];

  if (character.name) {
    lines.push(`角色名：${removeEmoji(character.name)}`);
  }
  if (character.bio) {
    lines.push(`角色简介与设定：${removeEmoji(character.bio)}`);
  }
  if (character.extraNotes) {
    lines.push(`补充设定：${removeEmoji(character.extraNotes)}`);
  }
  if (character.fandom?.enabled) {
    if (character.fandom.sourceWork) {
      lines.push(`所属原作：${removeEmoji(character.fandom.sourceWork)}`);
    }
    if (character.fandom.canonSetting) {
      lines.push(`原作外貌与设定：${removeEmoji(character.fandom.canonSetting)}`);
    }
  }
  // 兼容兜底字段
  if (character.appearance) {
    lines.push(`外貌描述：${removeEmoji(character.appearance)}`);
  }
  if (character.persona) {
    lines.push(`人设补充：${removeEmoji(character.persona)}`);
  }
  if (character.description) {
    lines.push(`详细描述：${removeEmoji(character.description)}`);
  }

  return lines;
};

// ==================== 1. 外貌防线三：从人设一键提炼英文外貌标签 ====================

/**
 * 读取角色人设字段（bio / extraNotes / fandom），调用聊天模型提炼出一串干净的英文 Danbooru 外貌标签。
 * 返回字符串由调用方填入输入框让用户确认后再写入 db.characters.imageAppearance。
 */
export const extractCharacterAppearanceFromPersona = async (character) => {
  if (!character) {
    throw new Error('请先选择一位角色。');
  }

  const profileLines = collectCharacterProfileLines(character);
  const profileText = profileLines.join('\n').slice(0, 2600);

  if (!profileText) {
    throw new Error('这位角色暂时没有可参考的人设文字，请直接手动填写外貌特征。');
  }

  const systemPrompt = [
    '你是一位擅长为二次元生图模型（NovelAI / Danbooru 标签风格）编写角色外貌锁定词的助手。',
    '请根据下面提供的角色资料，提炼出一串简洁、精准、只描述这个角色固定外观特征的英文逗号分隔标签。',
    '要求：',
    '1. 只包含：性别数量标签（如 1boy 或 1girl）、发型发色、瞳色、标志性配饰或眼镜、常见服装风格与配色。',
    '2. 绝对不要包含场景、背景、具体动作、相机镜头或多余解释。',
    '3. 如果资料里没有明确写某项特征，结合整体气质合理补全一两个协调的特征即可，保持精炼（约 8 到 16 个英文标签）。',
    '4. 严格只输出英文标签字符串本身，不要输出 Markdown 代码块，不要输出中文说明。',
    '5. 严禁使用任何 emoji 或颜文字。',
  ].join('\n');

  const raw = await callChatCompletion({
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: profileText },
    ],
    temperature: 0.4,
    preferVision: false,
  });

  const cleaned = removeEmoji(stripCodeFence(raw))
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\r?\n+/g, ', ')
    .replace(/\s*,\s*/g, ', ')
    .trim();

  if (!cleaned) {
    throw new Error('未能提炼出有效的外貌标签，请尝试手动填写。');
  }

  return cleaned;
};

// ==================== 2. 贴纸专用干净拼词管道（外貌防线四） ====================

/**
 * 纯函数：为 Q 版单人透明贴纸拼装正/负面提示词。
 * 不混入生图室日常插画的复杂场景 positivePrefix 和 userAppearance，保护纯白抠图效果。
 */
export const buildStickerPrompts = ({
  config,
  characterAppearance = '',
  actionPrompt = '',
  includeArtistTags = false,
  artistTags = '',
}) => {
  const cleanAppearance = String(characterAppearance || '').trim();
  const cleanAction = String(actionPrompt || '').trim();

  if (config?.backend === BACKEND_NOVELAI) {
    const positive = joinPromptParts([
      STICKER_NAI_PREFIX,
      includeArtistTags ? artistTags : '',
      cleanAppearance,
      cleanAction,
      STICKER_NAI_SUFFIX,
    ]);
    const negative = joinPromptParts([
      config?.novelai?.negativePrompt || '',
      STICKER_NAI_NEGATIVE,
    ]);
    return { positive, negative };
  }

  const positive = joinPromptParts([
    STICKER_THIRD_PARTY_PREFIX,
    cleanAppearance ? `Character appearance: ${cleanAppearance}` : '',
    cleanAction ? `Pose and expression: ${cleanAction}` : '',
  ]);

  return { positive, negative: '' };
};

// ==================== 3. 模式三：看图联动识图构思 ====================

/**
 * 把真实照片发给支持识图的模型（优先 visionApiConfig，未配置则回退 apiConfig），
 * 结合画面与角色性格构思贴合画面的 Q 版互动动作与英文提示词。
 * 明确禁止模型重复编造角色发色瞳色，避免与锁定外貌冲突。
 */
export const analyzePhotoForSticker = async ({ photoSource, character }) => {
  if (!photoSource) {
    throw new Error('缺少底片照片，无法进行看图构思。');
  }

  const imageDataUrl = await compressPhotoForVision(photoSource, 512);
  const charName = removeEmoji(character?.name || '角色');
  const charSummary = removeEmoji(
    [
      character?.bio,
      character?.extraNotes,
      character?.fandom?.enabled ? character?.fandom?.canonSetting : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 420)
  );

  const systemPrompt = [
    '你是「次元合影相机」的创意导演。用户刚拍了一张真实照片，想把一位二次元 Q 版角色做成透明贴纸叠合在这张照片上。',
    `当前合影角色：${charName}`,
    charSummary ? `角色人设与性格简介：${charSummary}` : '',
    '请仔细观察照片里的主体、光线、物品或氛围，构思一个最贴合这张照片、符合角色性格的 Q 版单人互动动作（例如看到饮品就探头偷看杯子、看到风景就比耶打卡、看到夜景就提着小灯等）。',
    '严格只输出下面格式的合法 JSON，不要输出 Markdown 代码块，不要输出额外说明：',
    '{"actionLabel": "4到8个中文字的动作短标题", "actionPrompt": "逗号分隔的英文Danbooru动作与表情标签", "sceneNote": "一句简短的中文构思说明"}',
    '约束：',
    '1. actionPrompt 只写姿态、表情、手势和随身小道具（例如 peeking, holding tiny camera, happy smile, looking at viewer），绝对不要写人物性别、发色、瞳色或背景词。',
    '2. 保持单人互动视角，适合做成独立抠图贴纸。',
    '3. 严禁使用任何 emoji 或颜文字。',
  ]
    .filter(Boolean)
    .join('\n');

  let raw = '';
  try {
    raw = await callChatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请观察这张照片，为角色构思一个贴合画面的 Q 版贴纸动作。' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
      temperature: 0.75,
      preferVision: true,
    });
  } catch (error) {
    throw new Error(
      `看图构思失败（请确认「视觉识别接口」或主聊天模型支持识图）：${error?.message || '请求出错'}`
    );
  }

  let parsed;
  try {
    parsed = parseJsonLoose(raw);
  } catch {
    throw new Error('识图模型返回格式未能解析，请重试或改用快捷预设模式。');
  }

  const actionLabel = removeEmoji(parsed?.actionLabel || '').slice(0, 14) || '看图互动';
  const actionPrompt = removeEmoji(parsed?.actionPrompt || '').trim();
  const sceneNote = removeEmoji(parsed?.sceneNote || '').slice(0, 60);

  if (!actionPrompt) {
    throw new Error('识图模型没有给出有效的动作提示词，请重试一次。');
  }

  return {
    actionLabel,
    actionPrompt,
    sceneNote,
  };
};

// ==================== 4. 拍立得背面留言 ====================

/**
 * 让当前主要角色查看压缩后的合影成片，并生成拍立得背面的三段式留言。
 * 只返回纯文本元数据，不把内容写入数据库，持久化由 cameraStorageService 负责。
 */
export const generateCameraPhotoMessage = async ({
  photoSource,
  character,
  photoMeta = {},
}) => {
  if (!photoSource) {
    throw new Error('缺少合影成片，无法生成背面留言。');
  }
  if (!character) {
    throw new Error('请先选择一位合影角色。');
  }

  const imageDataUrl = await compressPhotoForVision(photoSource, 512);
  const charName = removeEmoji(character.name || '角色').slice(0, 80) || '角色';
  const profileText = collectCharacterProfileLines(character).join('\n').slice(0, 2400);
  const filmName = removeEmoji(photoMeta.filmName || '').slice(0, 80);
  const photoNo = Number(photoMeta.photoNo);
  const dateText = removeEmoji(photoMeta.dateText || '').slice(0, 40);

  const systemPrompt = [
    '你是「次元合影相机」里的角色留言作者。',
    `现在由角色「${charName}」为刚刚拍下的合影写拍立得背面留言。`,
    profileText ? `角色资料如下：\n${profileText}` : '',
    filmName || Number.isFinite(photoNo) || dateText
      ? `照片信息：胶卷 ${filmName || '未知'}，编号 ${Number.isFinite(photoNo) ? `No.${photoNo}` : '未知'}，日期 ${dateText || '未知'}`
      : '',
    '请观察合影画面里的主体、动作、表情、光线和氛围，让评价能具体回应这张照片。',
    '请严格只输出合法 JSON，不要输出 Markdown 代码块或额外解释。格式如下：',
    '{"review":"角色对这张照片的评价","message":"一句符合角色性格、像写在相纸背面的专属留言","nextShot":"下次想和用户一起拍什么"}',
    '写作要求：',
    '1. review 控制在 20 到 45 个中文字符。',
    '2. message 控制在 25 到 70 个中文字符，要有角色口吻和陪伴感。',
    '3. nextShot 控制在 12 到 35 个中文字符，提出轻松具体的下一次合影想法。',
    '4. 不要虚构照片里看不见的人名、地点或事件，不要提及模型、提示词或接口。',
    '5. 严禁使用任何 emoji 或颜文字。',
  ]
    .filter(Boolean)
    .join('\n');

  let raw = '';
  try {
    raw = await callChatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请观察这张合影，写下拍立得背面的三段留言。' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
      temperature: 0.78,
      preferVision: true,
    });
  } catch (error) {
    throw new Error(
      `生成背面留言失败（请确认视觉识别接口支持看图）：${error?.message || '请求出错'}`
    );
  }

  let parsed;
  try {
    parsed = parseJsonLoose(raw);
  } catch {
    throw new Error('留言模型返回格式未能解析，请重试一次。');
  }

  const result = {
    characterId: character.id ?? null,
    characterName: charName,
    review: removeEmoji(parsed?.review || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    message: removeEmoji(parsed?.message || '').replace(/\s+/g, ' ').trim().slice(0, 180),
    nextShot: removeEmoji(parsed?.nextShot || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    generatedAt: Date.now(),
  };

  if (!result.review && !result.message && !result.nextShot) {
    throw new Error('留言模型没有返回有效内容，请重试一次。');
  }

  return result;
};

// ==================== 5. 单人角色贴纸生图 + 自动去背 + 绑定入库 ====================

/**
 * 为指定角色生成一张单人 Q 版透明贴纸并自动存入本地贴纸库。
 * 严格按 character.id 读取外貌并写入贴纸归属，绝不与其他角色串台。
 */
export const generateCharacterSticker = async ({
  character,
  actionLabel = '自定义动作',
  actionPrompt = '',
  source = 'preset',
  includeArtistTags = false,
  onStage = null,
}) => {
  const charId = normalizeCharacterId(character?.id);
  if (charId === null) {
    throw new Error('请先选择一位要合影的角色。');
  }

  const safeCharName = removeEmoji(character?.name || '') || '该角色';
  const appearance = await getCharacterAppearance(charId);
  if (!appearance) {
    const err = new Error(`「${safeCharName}」还没有填写外貌锁定词，请先补充或一键提炼。`);
    err.code = 'MISSING_APPEARANCE';
    throw err;
  }

  const config = await getImageGenConfig();
  const missing = getMissingConfigItems(config);
  if (missing.length > 0) {
    throw new ImageGenError(
      `生图接口还缺少：${missing.join('、')}。请先到「生图室 -> 设置」填写。`,
      { kind: 'config' }
    );
  }

  const artistTags =
    includeArtistTags && config.backend === BACKEND_NOVELAI
      ? await getEnabledArtistTagString()
      : '';

  const { positive, negative } = buildStickerPrompts({
    config,
    characterAppearance: appearance,
    actionPrompt,
    includeArtistTags,
    artistTags,
  });

  onStage?.('generating', { positive });

  let rawResult;
  if (config.backend === BACKEND_NOVELAI) {
    // 贴纸固定采用 1:1 方图（768x768 处于免费额度内，生成快且比例规整）
    const stickerNai = {
      ...config.novelai,
      width: STICKER_NAI_SIZE,
      height: STICKER_NAI_SIZE,
    };
    const clamped = clampNovelAiParams(stickerNai, stickerNai.allowAnlas);
    const seed = generateSeed();

    rawResult = await requestNovelAiImage({
      config: { ...config, novelai: stickerNai },
      positive,
      negative,
      params: clamped.params,
      seed,
    });
  } else {
    const thirdPartyConfig = {
      ...config,
      thirdParty: {
        ...config.thirdParty,
        size: '1024x1024',
      },
    };
    rawResult = await getImageGenProvider(config.providerId).generate({
      config: thirdPartyConfig,
      positive,
    });
  }

  if (!rawResult?.blob) {
    throw new ImageGenError(
      '生图接口只返回了受跨域限制的外链，浏览器无法直接自动去背。建议改用 NovelAI 或支持 base64 返回的第三方接口。',
      { kind: 'cors' }
    );
  }

  onStage?.('removing_bg');

  const cutout = await removeWhiteBackground(rawResult.blob, {
    maxWorkSize: 768,
    outputSize: 640,
    thumbnailSize: 160,
  });

  const sticker = await saveCameraSticker({
    characterId: charId,
    characterName: safeCharName,
    actionLabel: removeEmoji(actionLabel) || '自定义动作',
    prompt: removeEmoji(actionPrompt || ''),
    source,
    favorite: false,
    thumbnail: cutout.thumbnail,
    width: cutout.width,
    height: cutout.height,
    blob: cutout.blob,
  });

  onStage?.('done', { sticker });

  return {
    sticker,
    transparentBlob: cutout.blob,
  };
};

// ==================== 6. 看图联动全流程封装 ====================

/**
 * 一键执行「看图识图构思 -> NovelAI/第三方绘制单人 Q 版 -> 自动去背 -> 存入贴纸库」。
 */
export const generateVisionLinkedSticker = async ({
  photoSource,
  character,
  includeArtistTags = false,
  onStage = null,
}) => {
  onStage?.('analyzing');
  const idea = await analyzePhotoForSticker({ photoSource, character });

  const result = await generateCharacterSticker({
    character,
    actionLabel: idea.actionLabel,
    actionPrompt: idea.actionPrompt,
    source: 'vision',
    includeArtistTags,
    onStage,
  });

  return {
    ...result,
    idea,
  };
};
