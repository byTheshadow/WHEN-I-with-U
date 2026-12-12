// src/apps/fiction/fictionWizardService.js
//
// 新建向导的数据层：默认表单、文风预设、校验、角色副本、草稿的读写。
// 草稿就是 fictionSaves 里一条 isDraft: true 的记录，草稿和正式存档用同一张表，
// 向导里填的字段名和存档字段名一一对应，保存时不用转换。
//
// 重点角色（字段名仍叫 mainCharacter，旧存档不用迁移；可以不选）的存法：
//   { source: 'imported', importedId }  指向 importedCharacters 里某个副本的 localId
//   { source: 'custom', name, bio, extraNotes }  存档里新建的角色
// 这样导入的角色在「当主角」和「当 NPC」之间切换时，人设只有一份，不会各改各的。

import db from '../../db';
import { THINKING_MAX_TOKENS, clampThinkingMaxTokens } from './fictionThinkingPresets';
import { normalizePersonaAddress } from './fictionPerspective';
import { APPEARANCE_MAX } from './fictionAppearance';
import {
  buildDefaultFictionImagePolicy,
  normalizeFictionImagePolicy,
} from './fictionImagePolicy';
import {
  FICTION_IMAGE_MODES,
  FICTION_MODES,
  createSave,
  getSave,
  updateSave,
} from './fictionService';

export const WIZARD_STEP_COUNT = 3;
export const DRAFT_FALLBACK_TITLE = '未命名草稿';
export const STYLE_CUSTOM_MAX = 4000;
export const TEXT_FIELD_MAX = 4000;

export const MAX_IMPORTED = 3;
export const MAX_NPCS = 10;
export const MAX_STATS = 8;
export const MAX_LOCAL_ENTRIES = 30;

export const WORD_MIN_RANGE = { min: 500, max: 4000, step: 100 };
export const OPTION_MIN_RANGE = { min: 3, max: 6 };

// 数值名称会出现在 AI 的输出里（「好感度:+2,金钱:-10」），
// 这些符号和空白会破坏解析，所以不允许。
export const STAT_NAME_FORBIDDEN = /[:：,，、|[\]\s]/;

export const WIZARD_STEPS = [
  { id: 'premise', kicker: 'New Story', en: 'Premise', zh: '故事基础' },
  { id: 'cast', kicker: 'Dramatis Personae', en: 'Cast', zh: '角色编排' },
  { id: 'rules', kicker: 'House Rules', en: 'Rules', zh: '规则与数值' },
];

// prompt 是写给 AI 的文风描述，第 3 轮组装提示词时直接用。
export const FICTION_STYLE_PRESETS = [
  {
    id: 'light-novel',
    label: '轻小说',
    prompt: '轻小说风格：节奏明快，对白较多，穿插吐槽和内心独白，句子偏短、画面感强，情绪表达直接。',
  },
  {
    id: 'ancient',
    label: '古风',
    prompt: '古风白话：用词典雅，意境为先，多用白描和简练的短句，避免现代口语和网络用语。',
  },
  {
    id: 'suspense',
    label: '悬疑冷峻',
    prompt: '悬疑冷峻：叙述克制冷静，以细节取胜，多写环境和线索，不直接点破真相，情绪压在文字之下。',
  },
  {
    id: 'healing',
    label: '日常治愈',
    prompt: '日常治愈：温和细腻，聚焦生活小事和人物之间的细微情感，节奏舒缓，结尾留有暖意。',
  },
  {
    id: 'firework-notes',
    label: '烟火笔记体',
    prompt: [
      '烟火笔记体：散文化短篇小说的叙述，兼具地方志的物产风俗、史传的人物来历和话本的市井场景。',
      '写具体的人做具体的事，让“一个地方怎么过日子”推动文本。开篇直接落到地址、判断或人物；用陈述句交代地方、物产、行当和人群；以几个短场景推进，场景之间可用“后来”“原来”“这地方”跨过时间；结尾停在动作、声音、风景或一句大白话上，不设标题，段落短。',
      '短句为骨，一句一个动作或判断；说明、考据和工序处可用较长句。名词优先，动词精确到工序和身体，形容词换成看得见的颜色、温度、质地和器物。适量使用方言、四字格、独立成句的拟声和清单，低频使用朴素而准确的比喻与通感。',
      '把人物处境交给身边的物、颜色、声音和多余的小动作；知识由正在干活的人带出；保留短而奇的闲笔和来自人物自嘲的幽默。每个场景至少有一种非视觉感官、一个专属声音和少量有重量的数字（价钱、斤两、尺寸、年份）。先写热闹，再收进极静的一笔。',
      '情绪后置、外化、低声处理：残酷的事只写它发生，判断交给读者；在苦处旁放一碗热饭、一句笑话或一幅好看的傍晚。避免空泛抒情、密集比喻、过度解释和戏剧化煽情，保持平视人物、相信活着本身是好的。',
    ].join('\n'),
  },
  {
    id: 'warm-soup-whisper',
    label: '热汤低语体',
    prompt: [
      '热汤低语体：第一人称治愈系日常叙述，结合私小说式独白、行业工序记录和季节随笔，写丧失之后回到具体地方、靠手上的一件活把日子重新接起来。低冲突、低幅度情绪、稳定的自嘲，像吃过一顿热饭后灶上还留着小火。',
      '开篇落在手上的动作或眼前的境况，像一个可以拍下来的镜头；随后写日常、地方和邻人关系，围绕一位客人、一道菜、一封信或一次变故展开；把事情一步一步做完；结尾停在声音、气味或日常动作。可按季节、月份或节气分章，每章一事，段落极短，常一句一段。',
      '句号密集，短句像说话换气；中句推进，长句留给回忆与小而具体的比喻。括号是心里的嘀咕。连接依靠“然后”“接着”和动作顺序。口语优先，动词落在手上；专业词出现时紧跟一个动作；形容词偏向温度、触感和柔和颜色。',
      '工序就是情绪：心越乱，步骤越细；磨墨、熬汤、腌菜、封蜡、修补等过程一步不省，并写出禁忌与理由。食物要写到入口后的温度、口感、声音和身体反应。每个场景先定温度，至少有味觉或触觉、一个专属声音和一个具体物候。声音出现，场景成立；声音消失，场景结束。',
      '情绪按“直接命名—交给实物—轻轻自嘲—去做事”推进。身体是情绪的第一现场，少写抽象神态，多写手、指尖、舌头、耳朵、肩膀、脚底和眼泪。人物之间不必把话说开，一起吃饭、做事或沉默即可完成和解。避免长篇说理、强行治愈和过度煽情，让日常成为重建世界的方式。',
    ].join('\n'),
  },
  {
    id: 'snow-window',
    label: '雪窗体',
    prompt: [
      '雪窗体：写物，不写心。让名词承担事情，动词带人走路，情绪留在手、器物和光里。以行当、器具、工序、吃食和街坊闲话写人间烟火，以缓慢移动的光影和未说破的结果维持冷静呼吸。底色是凉的，表面是暖的。',
      '以中长句为底，一句话装下完整场面：人物、地点、手上的事和周围的物。句子从容，长短参差，避免整齐的对仗、排比和连续的“不是……而是……”。短句只作落点，一段最多一两处。多用流水句、地理志句、行当句、光的运镜句、感官并置句和少量套叠定语句。',
      '动作按时间顺序连缀，地点、数量、材质、状态说全；动词选单音节的手上功夫，如腌、晾、刨、箍、劈、糊、塞、系、拢、搁、焐、揭、拧。形容词只取看得见、摸得着的红、凉、糙、硬、潮、薄、旧、青、灰、涩。数字精确与约数并用，比喻稀少，喻体取自行当和物产。',
      '以物起兴，用带年数的判断句立人；用材料、两三步动作和一个诀窍完成工序白描；不写人物内心，改写旁人如何望她、她走后留下什么。可插入一小段民俗或行业闲笔。写光时不解释光源，只写光从哪里移到哪里、照亮什么，必要时借镜子、窗玻璃或水面叠出第二层景。',
      '让屋里与屋外形成冷暖相对，中间不加解释；安排一处原本有用、此刻已无用的举动；在段末偶尔落一句口语评语或不体面的小细节。清单式铺陈只并列名词，不替物件评价。每段倒数第二句落在动作，最后一句落在物、光或声，中间不加连接词；末句删去后，段落仍应站得住。',
      '避免心理分析、抽象抒情、过度解释、工整排比和强行点破。情绪只从手停了一下、灯还亮着、给空信箱投信、炉盖轻响等具体动作和遗留物中渗出。结尾可以没有结果，停在锅碗瓢盆、雪、镜、指尖的凉、一盏灯、远处船笛或车窗里的叠影上。',
    ].join('\n'),
  },
];

export const getStylePreset = (presetId) => (
  FICTION_STYLE_PRESETS.find((preset) => preset.id === presetId) || null
);

const str = (value) => String(value ?? '').trim();

const asArray = (value) => (Array.isArray(value) ? value : []);

const clampInt = (value, min, max, fallback) => {
  const number = Math.round(Number(value));

  if (!Number.isFinite(number)) return fallback;

  return Math.min(max, Math.max(min, number));
};

export const makeId = (prefix) => (
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
);

// 世界书条目的关键词：用逗号、顿号、分号或换行分隔（不按空格拆，英文词组里有空格）。
export const parseKeywords = (text) => (
  String(text || '')
    .split(/[,，、;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
);

export const formatKeywords = (keywords) => asArray(keywords).join('、');

// ---------- 头像：从相册选图，居中裁成正方形，压到 256px 以内 ----------

export const fileToAvatarDataUrl = (file, size = 256) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {
    try {
      const side = Math.min(image.width, image.height);
      const out = Math.max(1, Math.min(size, side));
      const canvas = document.createElement('canvas');

      canvas.width = out;
      canvas.height = out;

      const context = canvas.getContext('2d');

      context.drawImage(
        image,
        (image.width - side) / 2,
        (image.height - side) / 2,
        side,
        side,
        0,
        0,
        out,
        out,
      );
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    } catch (error) {
      reject(error);
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  image.onerror = () => {
    URL.revokeObjectURL(url);
    reject(new Error('图片读取失败'));
  };

  image.src = url;
});

// ---------- 导入角色：复制成存档里的副本 ----------

// 聊天专用的字段不带进文游：头像先不复制、「用户对这个角色的设定」文游里有自己的「我的设定」、
// 自动消息和总结频率只对聊天有意义。
const CHAT_ONLY_KEYS = new Set([
  'id',
  'handle',
  'avatar',
  'userPersona',
  'userAvatar',
  'summaryFrequency',
  'isAutoMessageActive',
]);

const EDITABLE_KEYS = ['name', 'bio', 'extraNotes', 'appearance'];

const isHeavyValue = (value) => (
  typeof value === 'function'
  || (typeof Blob !== 'undefined' && value instanceof Blob)
  || value instanceof ArrayBuffer
  || ArrayBuffer.isView(value)
  || (typeof value === 'string' && value.startsWith('data:'))
);

export const importCharacterCopy = (character) => {
  const copy = {};

  Object.keys(character || {}).forEach((key) => {
    if (CHAT_ONLY_KEYS.has(key)) return;

    const value = character[key];

    if (isHeavyValue(value)) return;

    copy[key] = typeof value === 'object' && value !== null
      ? JSON.parse(JSON.stringify(value))
      : value;
  });

  const name = String(character?.name ?? '');
  const bio = String(character?.bio ?? '');
  const extraNotes = String(character?.extraNotes ?? '');

  return {
    ...copy,
    localId: makeId('ic'),
    sourceCharacterId: character?.id ?? null,
    sourceName: name,
    name,
    bio,
    extraNotes,
    // 原始人设：用来数「已微调几处」，也用来「恢复原人设」
    // 外貌特征只属于这份存档，不读聊天角色上原有的（生图室里的）外貌
    appearance: '',
    original: { name, bio, extraNotes, appearance: '' },
  };
};

export const countImportedEdits = (copy) => {
  const original = copy?.original || {};

  return EDITABLE_KEYS.filter((key) => str(copy?.[key]) !== str(original[key])).length;
};

export const resetImportedCopy = (copy) => {
  const original = copy?.original || {};

  return {
    ...copy,
    name: original.name ?? '',
    bio: original.bio ?? '',
       extraNotes: original.extraNotes ?? '',
    appearance: original.appearance ?? '',
  };
};

// 选择器用：只取列表要显示的几项。
export const listImportableCharacters = async () => {
  const rows = await db.characters.toArray();

  return rows.map((row) => ({
    id: row.id,
    name: str(row.name) || '未命名角色',
    bio: str(row.bio),
  }));
};

export const importCharactersByIds = async (ids) => {
  const rows = await db.characters.bulkGet(asArray(ids).map(Number));

  return rows.filter(Boolean).map(importCharacterCopy);
};

// ---------- 表单 ----------

export const buildDefaultWizardForm = () => ({
  title: '',
  mode: FICTION_MODES.CHOICE,
  background: '',
  outline: '',
  style: { presetId: '', custom: '' },
 persona: { name: '', avatar: '', identity: '', appearance: '', extra: '' },
  mainCharacter: null,
  importedCharacters: [],
  npcs: [],
  worldBookIds: [],
  localEntries: [],
  wordMin: 2000,
  optionMin: 3,
  allowFreeInput: true,
  showDeltas: false,
  stats: [],
  imageMode: FICTION_IMAGE_MODES.OFF,
  imagePolicy: buildDefaultFictionImagePolicy(),
  thinkingChain: false,
  thinkingPresetId: '',
  thinkingMaxTokens: THINKING_MAX_TOKENS.default,
});

const normalizeImported = (list) => (
  asArray(list).filter((item) => item && item.localId).slice(0, MAX_IMPORTED)
);

const normalizeNpcs = (list) => (
  asArray(list)
    .filter((item) => item && str(item.name))
    .slice(0, MAX_NPCS)
    .map((item) => ({
          id: item.id || makeId('npc'),
      appearance: str(item.appearance).slice(0, APPEARANCE_MAX),
      name: str(item.name),
      desc: str(item.desc),
    }))
);

const normalizeStats = (list) => {
  const seen = new Set();
  const result = [];

  asArray(list).forEach((item) => {
    if (!item || result.length >= MAX_STATS) return;

    const name = str(item.name);
    const min = Math.round(Number(item.min));
    const max = Math.round(Number(item.max));
    const initial = Math.round(Number(item.initial));

    if (!name || STAT_NAME_FORBIDDEN.test(name) || seen.has(name.toLowerCase())) return;
    if (![min, max, initial].every(Number.isFinite) || min >= max) return;

    seen.add(name.toLowerCase());
    result.push({
      id: item.id || makeId('st'),
      name,
      initial: Math.min(max, Math.max(min, initial)),
      min,
      max,
      desc: str(item.desc),
    });
  });

  return result;
};

const normalizeEntries = (list) => (
  asArray(list)
    .filter((item) => item && str(item.content))
    .slice(0, MAX_LOCAL_ENTRIES)
    .map((item) => ({
      id: item.id || makeId('le'),
      keywords: asArray(item.keywords).map(str).filter(Boolean),
      content: str(item.content),
      enabled: item.enabled !== false,
    }))
);

const normalizeMain = (main, imported) => {
  if (!main) return null;

  if (main.source === 'imported') {
    return imported.some((item) => item.localId === main.importedId)
      ? { source: 'imported', importedId: main.importedId }
      : null;
  }

  if (main.source === 'custom') {
    const name = str(main.name);

    if (!name) return null;

    return {
      source: 'custom',
      name,
      bio: str(main.bio),
       extraNotes: str(main.extraNotes),
      appearance: str(main.appearance).slice(0, APPEARANCE_MAX),
    };
  }

  return null;
};

// 把向导表单整理成可以写进 fictionSaves 的字段，所有字段都在这里兜底。
const pickFormFields = (form, finish) => {
  const persona = form.persona || {};
  const personaClean = {
    name: str(persona.name),
    avatar: typeof persona.avatar === 'string' ? persona.avatar : '',
    identity: str(persona.identity),
         appearance: str(persona.appearance).slice(0, APPEARANCE_MAX),
      extra: str(persona.extra),
    address: normalizePersonaAddress(persona.address),
  };
  const personaEmpty = !personaClean.name
    && !personaClean.avatar
    && !personaClean.identity
    && !personaClean.appearance
    && !personaClean.extra
    && personaClean.address === 'you';

  const style = form.style || {};
  const presetId = getStylePreset(style.presetId) ? style.presetId : '';
  const mode = form.mode === FICTION_MODES.NOVEL ? FICTION_MODES.NOVEL : FICTION_MODES.CHOICE;
  const imported = normalizeImported(form.importedCharacters);

  return {
    title: str(form.title),
    mode,
    background: str(form.background),
    outline: str(form.outline),
    style: { presetId, custom: str(style.custom) },
    persona: personaEmpty ? null : personaClean,
    mainCharacter: normalizeMain(form.mainCharacter, imported),
    importedCharacters: imported,
    npcs: normalizeNpcs(form.npcs),
    worldBookIds: asArray(form.worldBookIds),
    localEntries: normalizeEntries(form.localEntries),
    wordMin: clampInt(form.wordMin, WORD_MIN_RANGE.min, WORD_MIN_RANGE.max, 2000),
    optionMin: clampInt(form.optionMin, OPTION_MIN_RANGE.min, OPTION_MIN_RANGE.max, 3),
    allowFreeInput: form.allowFreeInput !== false,
      showDeltas: Boolean(form.showDeltas),
    thinkingChain: Boolean(form.thinkingChain),
    thinkingPresetId: str(form.thinkingPresetId),
    thinkingMaxTokens: clampThinkingMaxTokens(form.thinkingMaxTokens),
    // 纯小说式没有选项，数值系统用不上。草稿里保留，正式创建时清掉，
    // 这样书架上不会给小说式存档标「有数值」。
    stats: finish && mode === FICTION_MODES.NOVEL ? [] : normalizeStats(form.stats),
    imageMode: Object.values(FICTION_IMAGE_MODES).includes(form.imageMode)
      ? form.imageMode
      : FICTION_IMAGE_MODES.OFF,
    imagePolicy: normalizeFictionImagePolicy(form.imagePolicy),
  };
};

// 返回错误提示文字；空字符串表示通过。
export const validateWizardStep = (stepIndex, form) => {
  if (stepIndex === 0) {
    if (!str(form.title)) return '先给存档起个名字';
    if (!str(form.background)) return '背景是必填的，写几句就行';
  }

  if (stepIndex === 1) {
      // 重点角色是可选的，这一步没有必填项。

       // （原来的「主角色必填」校验已去掉）
  }

  return '';
};

// 打开草稿：把存档记录还原成向导表单。
export const loadWizardForm = async (saveId) => {
  const save = await getSave(saveId);

  if (!save) return null;

  const base = buildDefaultWizardForm();
  const form = { ...base };

  Object.keys(base).forEach((key) => {
    if (save[key] !== undefined && save[key] !== null) form[key] = save[key];
  });

  form.style = { ...base.style, ...(save.style || {}) };
  form.persona = { ...base.persona, ...(save.persona || {}) };
  form.importedCharacters = asArray(form.importedCharacters);
  form.npcs = asArray(form.npcs);
  form.stats = asArray(form.stats);
  form.localEntries = asArray(form.localEntries);
  form.worldBookIds = asArray(form.worldBookIds);
  form.imagePolicy = normalizeFictionImagePolicy(form.imagePolicy);

  if (form.title === DRAFT_FALLBACK_TITLE) form.title = '';

  return {
    form,
    step: Number(save.draftStep) || 0,
    isDraft: Boolean(save.isDraft),
  };
};

// 保存草稿（finish = false）或正式创建（finish = true），返回存档 id。
// 正式创建时会把三步的校验全跑一遍，失败时抛出带 step 字段的错误，
// 让向导跳回出问题的那一步。
export const saveWizardForm = async ({
  saveId = null,
  form,
  step = 0,
  finish = false,
}) => {
  if (finish) {
    for (let index = 0; index < WIZARD_STEP_COUNT; index += 1) {
      const message = validateWizardStep(index, form);

      if (message) {
        const error = new Error(message);

        error.step = index;
        throw error;
      }
    }
  }

  const fields = pickFormFields(form, finish);
  const patch = {
    ...fields,
    title: fields.title || DRAFT_FALLBACK_TITLE,
    isDraft: !finish,
    draftStep: finish ? 0 : step,
  };

  if (saveId) {
    await updateSave(saveId, patch);
    return saveId;
  }

  return createSave(patch);
};

// 编辑已经创建好的存档的设定（和「新建」共用同一套表单，但写回方式不同）。
// 和 saveWizardForm({ finish: true }) 的区别：
//   - 不碰 isDraft / draftStep / currentNodeId / segmentCount / branchCount /
//     coverImageId，已经玩过的剧情、分支、存档点、总结都原样保留；
//   - 玩法形式（mode）锁定，永远沿用存档自己的，表单里传什么都不会改它
//     （选择式 ↔ 小说式会让已有的选项和数值整个对不上）；
//   - 草稿不能走这里，草稿继续用 saveWizardForm。
// 数值（stats）可以改：旧节点的数值快照里缺的数值，下一段生成时会用初始值补上，
// 删掉的数值在旧快照里残留也无妨（见 fictionParser.applyDeltas）。
// 校验失败时抛出带 step 字段的错误，和 saveWizardForm 一样，向导会跳回出问题的那一步。
export const saveWizardEdits = async ({ saveId, form }) => {
  const save = await getSave(saveId);

  if (!save) throw new Error('这份存档找不到了');
  if (save.isDraft) throw new Error('草稿请在新建流程里保存');

  for (let index = 0; index < WIZARD_STEP_COUNT; index += 1) {
    const message = validateWizardStep(index, { ...form, mode: save.mode });

    if (message) {
      const error = new Error(message);

      error.step = index;
      throw error;
    }
  }

  const fields = pickFormFields({ ...form, mode: save.mode }, true);

  delete fields.mode;

  await updateSave(saveId, {
    ...fields,
    title: fields.title || save.title,
  });

  return saveId;
};

export default {
  WIZARD_STEPS,
  WIZARD_STEP_COUNT,
  FICTION_STYLE_PRESETS,
  getStylePreset,
  buildDefaultWizardForm,
  validateWizardStep,
  loadWizardForm,
  saveWizardForm,
  saveWizardEdits,
  importCharacterCopy,
  importCharactersByIds,
  listImportableCharacters,
  countImportedEdits,
  resetImportedCopy,
  fileToAvatarDataUrl,
  parseKeywords,
  formatKeywords,
  makeId,
};
