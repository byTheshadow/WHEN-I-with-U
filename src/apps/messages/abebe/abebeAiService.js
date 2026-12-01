// src/apps/messages/abebe/abebeAiService.js
//
// 角色的玩偶阿贝贝 —— 独立 AI 生成服务（诞生捏偶档案生成、重 roll 文案生成、独处小票记录生成）。
// 遵循项目规范：
//   1. 严禁 import aiService.js，复用 challengeService.js 的 callSingleCompletion 直接请求 apiConfig，杜绝循环依赖。
//   2. 查最近聊天记录走 [chatId+timestamp] 复合索引，并过滤掉 offline 与 bubble 模式消息。
//   3. Prompt 与解析层双重过滤 Emoji/颜文字。
//   4. 当网络或 API 波动时，返回带 isFallback: true 的温暖兜底数据，让界面展示"重 roll"按钮。

import Dexie from 'dexie';
import db from '../../../db';
import { callSingleCompletion } from '../../challenges/challengeService';
import {
  FABRICS,
  LEVEL_TITLES,
  buildFallbackAbebeProfile,
  normalizeAbebeMode,
  removeEmoji,
  resolveWeatherIcon,
} from './abebeConstants';
import {
  addAbebeLog,
  getAbebeDollByChat,
  getAbebeLogsByChat,
  saveAbebeDollProfile,
} from './abebeService';

const RECENT_CHAT_LIMIT = 24;

// 防止同一聊天框并发发起多次捏偶或小票生成
const inflightProfileChats = new Set();
const inflightLogChats = new Set();

export const isAbebeAiBusy = (chatId) =>
  inflightProfileChats.has(chatId) || inflightLogChats.has(chatId);

/**
 * 读取当前聊天框最近一批主线聊天文本（走复合索引，排除线下与气泡模式）
 */
const getRecentMainChatText = async (chatId, characterName = '角色', userName = '用户') => {
  if (!chatId) return '';
  try {
    const rows = await db.messages
      .where('[chatId+timestamp]')
      .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
      .reverse()
      .filter((m) => m.mode !== 'offline' && m.mode !== 'bubble' && m.type === 'text' && Boolean(m.content))
      .limit(RECENT_CHAT_LIMIT)
      .toArray()
      .then((list) => list.reverse());

    return rows
      .map((m) => `${m.sender === 'user' ? userName : characterName}: ${String(m.content).slice(0, 180)}`)
      .join('\n');
  } catch (error) {
    console.warn('[abebeAiService] 读取最近聊天记录失败：', error);
    return '';
  }
};

/**
 * 从 AI 返回文本中稳健提取 JSON 对象
 */
const extractJsonObject = (rawText) => {
  if (!rawText) return null;
  const text = String(rawText).trim();

  // 先尝试去掉 markdown 代码块围栏
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : text;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null;

  const jsonSlice = candidate.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(jsonSlice);
  } catch {
    return null;
  }
};

const CARE_ICONS = ['Droplets', 'Wind', 'Heart', 'Users', 'Moon', 'Ban', 'Sparkles', 'Clock'];
const QUIRK_ICONS = ['Clock', 'Hand', 'CloudRain', 'AlarmClock', 'Sparkles', 'Ban', 'Heart', 'Moon'];

/**
 * 清洗并规范化 AI 生成的阿贝贝完整手账档案，缺失字段自动用兜底模板补齐
 */
const sanitizeGeneratedProfile = (parsed, { characterName, userName, fabric, lockedMode = null }) => {
  const fallback = buildFallbackAbebeProfile({ characterName, userName, fabric });
  if (!parsed || typeof parsed !== 'object') return fallback;

  const mode = lockedMode
    ? normalizeAbebeMode(lockedMode)
    : normalizeAbebeMode(parsed.mode);

  const kind = parsed.kind === 'cat' ? 'cat' : parsed.kind === 'hedgehog' ? 'hedgehog' : (mode === 'projection' ? 'cat' : 'hedgehog');
  const dollName = removeEmoji(parsed.dollName || '').slice(0, 14) || fallback.dollName;
  const size = removeEmoji(parsed.size || '').slice(0, 12) || fallback.size;
  const eyes = removeEmoji(parsed.eyes || '').slice(0, 14) || fallback.eyes;
  const backNote = removeEmoji(parsed.backNote || '') || fallback.backNote;

  // 吊牌
  const rawTag = parsed.tag || {};
  const rawCare = Array.isArray(rawTag.care) ? rawTag.care : [];
  const care = rawCare
    .slice(0, 4)
    .map((item, idx) => {
      if (Array.isArray(item)) {
        const ic = CARE_ICONS.includes(item[0]) ? item[0] : CARE_ICONS[idx % CARE_ICONS.length];
        const tx = removeEmoji(item[1] || '');
        return tx ? [ic, tx] : null;
      }
      if (typeof item === 'string') {
        const tx = removeEmoji(item);
        return tx ? [CARE_ICONS[idx % CARE_ICONS.length], tx] : null;
      }
      if (item && typeof item === 'object') {
        const ic = CARE_ICONS.includes(item.icon) ? item.icon : CARE_ICONS[idx % CARE_ICONS.length];
        const tx = removeEmoji(item.text || '');
        return tx ? [ic, tx] : null;
      }
      return null;
    })
    .filter(Boolean);

  const tag = {
    brand: removeEmoji(rawTag.brand || '').slice(0, 12) || fallback.tag.brand,
    en: removeEmoji(rawTag.en || '').toUpperCase().slice(0, 22) || fallback.tag.en,
    bio: removeEmoji(rawTag.bio || '').slice(0, 48) || fallback.tag.bio,
    care: care.length >= 3 ? care : fallback.tag.care,
  };

  // 四页手账档案
  const rawArchive = parsed.archive || {};

  // 01 初衷
  const rawOrigin = rawArchive.origin || {};
  const originParas = Array.isArray(rawOrigin.paras)
    ? rawOrigin.paras.map((p) => removeEmoji(p)).filter(Boolean).slice(0, 3)
    : [];
  const origin = {
    paras: originParas.length > 0 ? originParas : fallback.archive.origin.paras,
    quote: removeEmoji(rawOrigin.quote || '') || fallback.archive.origin.quote,
  };

  // 02 材质
  const rawMaterial = rawArchive.material || {};
  const rawRows = Array.isArray(rawMaterial.rows) ? rawMaterial.rows : [];
  const materialRows = rawRows
    .slice(0, 6)
    .map((row) => {
      if (Array.isArray(row) && row.length >= 2) {
        const k = removeEmoji(row[0]).slice(0, 4);
        const v = removeEmoji(row[1]);
        return k && v ? [k, v] : null;
      }
      if (row && typeof row === 'object') {
        const k = removeEmoji(row.label || row.k || '').slice(0, 4);
        const v = removeEmoji(row.value || row.v || '');
        return k && v ? [k, v] : null;
      }
      return null;
    })
    .filter(Boolean);

  const material = {
    rows: materialRows.length >= 4 ? materialRows : fallback.archive.material.rows,
    note: removeEmoji(rawMaterial.note || '') || fallback.archive.material.note,
  };

  // 03 脾气
  const rawTraits = rawArchive.traits || {};
  const chips = Array.isArray(rawTraits.chips)
    ? rawTraits.chips.map((c) => removeEmoji(c).slice(0, 10)).filter(Boolean).slice(0, 5)
    : [];
  const traitsParas = Array.isArray(rawTraits.paras)
    ? rawTraits.paras.map((p) => removeEmoji(p)).filter(Boolean).slice(0, 3)
    : [];
  const rawQuirks = Array.isArray(rawTraits.quirks) ? rawTraits.quirks : [];
  const quirks = rawQuirks
    .slice(0, 3)
    .map((q, idx) => {
      if (Array.isArray(q)) {
        const ic = QUIRK_ICONS.includes(q[0]) ? q[0] : QUIRK_ICONS[idx % QUIRK_ICONS.length];
        const tx = removeEmoji(q[1] || '');
        return tx ? [ic, tx] : null;
      }
      if (typeof q === 'string') {
        const tx = removeEmoji(q);
        return tx ? [QUIRK_ICONS[idx % QUIRK_ICONS.length], tx] : null;
      }
      if (q && typeof q === 'object') {
        const ic = QUIRK_ICONS.includes(q.icon) ? q.icon : QUIRK_ICONS[idx % QUIRK_ICONS.length];
        const tx = removeEmoji(q.text || '');
        return tx ? [ic, tx] : null;
      }
      return null;
    })
    .filter(Boolean);

  const traits = {
    chips: chips.length >= 2 ? chips : fallback.archive.traits.chips,
    paras: traitsParas.length > 0 ? traitsParas : fallback.archive.traits.paras,
    quirks: quirks.length >= 2 ? quirks : fallback.archive.traits.quirks,
  };

  // 04 寄语
  const rawSecret = rawArchive.secret || {};
  const secret = {
    text: removeEmoji(rawSecret.text || '') || fallback.archive.secret.text,
    sign: removeEmoji(rawSecret.sign || '') || fallback.archive.secret.sign,
    where: removeEmoji(rawSecret.where || '') || fallback.archive.secret.where,
  };

  const finale = removeEmoji(rawArchive.finale || '') || fallback.archive.finale;

  return {
    dollName,
    kind,
    mode,
    size,
    eyes,
    isFallback: false,
    tag,
    backNote,
    archive: {
      origin,
      material,
      traits,
      secret,
      finale,
    },
  };
};

/**
 * 构建诞生捏偶 / 重 roll 档案的 System Prompt
 */
const buildBirthProfilePrompt = ({
  character,
  userName,
  userPersona,
  fabricName,
  historyText,
  lockedMode = null,
}) => {
  const modeInstruction = lockedMode
    ? `玩偶的属性模式已永久锁定为 "${lockedMode}"（${
        lockedMode === 'projection'
          ? '角色视角的替身化身：你把对用户的思念或自己在关系里的缩影投射在它身上'
          : '角色独处的解闷玩偶：你一个人独处、工作或发呆时放在手边陪伴解闷的小布偶'
      }），请严格围绕该模式撰写。`
    : `请根据你的性格与你对${userName}的感情，自主从以下两种模式中二选一（一旦选定将永久锁定）：
- "projection"（角色视角的替身化身：它是你心目中${userName}的缩小替身，或你照着彼此羁绊缝的分身，趁${userName}不在时对着它倾诉或折腾）
- "comfort"（角色独处的解闷玩偶：你独处、忙工作或发呆时的陪伴小布偶，用来排解想念与无聊）`;

  return `你正在扮演角色：${character.name}。
角色人设：${character.bio || '无'}
补充设定：${character.extraNotes || '无'}
你的伴侣（用户）称呼：${userName}
用户人设：${userPersona || '亲密伴侣'}

最近你们的聊天片段（供参考你们的相处氛围）：
${historyText || '（暂无最近聊天记录）'}

【情境说明】
你起意亲手缝制一只留在自己身边的私有依恋玩偶（阿贝贝）。${userName}刚刚只是在旁边顺手帮你挑了一块顺眼的外皮布料：「${fabricName}」，真正一针一线缝好、塞满棉花并留在手边的人是你自己。
注意：这只玩偶的归属权完全属于你（${character.name}），一直留在你自己身边，不是送给${userName}的礼物，也不是${userName}养的宠物；${userName}只是偶尔可以翻看你为它拍的拍立得卡片和手账笔记。

${modeInstruction}

请完全沉浸在「${character.name}」的第一人称口吻中，严格输出一个合法的 JSON 对象（不要输出任何 JSON 以外的解释文字），格式如下：
{
  "mode": "${lockedMode || 'projection 或 comfort 二选一'}",
  "kind": "hedgehog 或 cat 二选一（hedgehog 是圆滚滚小刺猬布偶，cat 是翘尾巴小猫布偶，选一个最搭的）",
  "dollName": "你给这只玩偶起的名字（2到7个字，符合你的性格与昵称习惯）",
  "size": "玩偶尺寸（例如：约 18cm、约 22cm）",
  "eyes": "纽扣眼睛材质（例如：黑纽扣 x2、异色玻璃扣、旧衬衫扣）",
  "tag": {
    "brand": "吊牌上的手作工坊名（不超过6个字，带你的名字缩影，如：序·手作所）",
    "en": "工坊英文名（大写英文字母，如 SHIXU HANDMADE）",
    "bio": "以玩偶第一人称写的一句吊牌自白（15到30字）",
    "care": [
      ["Droplets", "第1条带有你性格特色与思念细节的养护须知（不超过20字）"],
      ["Wind", "第2条养护须知（不超过20字）"],
      ["Heart", "第3条养护须知（不超过20字）"],
      ["Users", "第4条适用对象或偏爱须知（不超过20字）"]
    ]
  },
  "backNote": "你亲手写在拍立得照片背面的三行短句，用 \\n 换行（写你看着刚拍出来的玩偶照片时的真实心情，40字以内）",
  "archive": {
    "origin": {
      "paras": [
        "第一段：你决定动手缝这只玩偶的具体契机与当时的场景（第一人称，50到80字）",
        "第二段：为什么选了这个造型，它哪里像你或者像${userName}（第一人称，40到70字）"
      ],
      "quote": "初衷：（一句话总结你做它的初衷，25字以内）"
    },
    "material": {
      "rows": [
        ["外皮", "选用${fabricName}的细节与手感描写（25字以内）"],
        ["眼睛", "那两颗纽扣眼睛的来历与缝制小细节（25字以内）"],
        ["填充", "棉花里偷偷塞进的气味或小物件（25字以内）"],
        ["特征", "身体某个部位的独特构造（25字以内）"],
        ["尺寸", "具体尺寸以及正好能放进你身边的哪里（25字以内）"],
        ["瑕疵", "你手工缝制时不小心留下的一个小瑕疵或死结（25字以内）"]
      ],
      "note": "你一边缝一边记下这些材料笔记时的感慨（第一人称，35字以内）"
    },
    "traits": {
      "chips": ["性格标签1", "性格标签2", "性格标签3", "性格标签4"],
      "paras": [
        "第一段：平时你和这只玩偶独处时的日常互动细节（45到75字）",
        "第二段：它在你眼里的小脾气，以及你借它投射出的对${userName}的想念（45到75字）"
      ],
      "quirks": [
        ["Clock", "玩偶怪癖或小规矩1（25字以内）"],
        ["Hand", "玩偶怪癖或小规矩2（25字以内）"],
        ["CloudRain", "玩偶怪癖或小规矩3（25字以内）"]
      ]
    },
    "secret": {
      "text": "你偷偷藏在玩偶最底部、平时羞于或来不及直说的私密心里话（用 \\n 分成2到3行，深情且符合你的人设，60到100字）",
      "sign": "你的署名与缝制时间（如：${character.name}，缝于凌晨两点）",
      "where": "这段话藏在玩偶的具体位置（如：写在玩偶底部洗标的背面）"
    },
    "finale": "满级羁绊结语：一句最有分量、最动人的承诺或偏爱宣言（30字以内）"
  }
}

【硬性铁律】
1. 全程严格保持「${character.name}」的性格、说话语气和用词习惯（例如傲娇嘴硬、温柔细腻、清冷克制、黏人直球或搞怪幽默）。
2. 严禁出现任何 emoji 表情符号或颜文字！
3. 只输出纯 JSON 对象，确保引号闭合、格式合法。`;
};

/**
 * 触发诞生捏偶或重 roll 玩偶档案：
 *   - 首次诞生（isReroll = false）：由 AI 自主决定 mode 并永久锁定，同时自动生成第一张初始独处小票。
 *   - 重 roll 文案（isReroll = true）：保持已锁定的 mode 与布料不变，重新请求 AI 生成全套手账文案（清除 isFallback 标记）。
 */
export const generateAndSaveAbebeBirth = async ({
  chatId,
  character,
  fabric = 'coral',
  isReroll = false,
}) => {
  if (!chatId || !character) return { ok: false, reason: 'invalid' };
  if (inflightProfileChats.has(chatId)) return { ok: false, reason: 'busy' };

  inflightProfileChats.add(chatId);

  try {
    const existing = await getAbebeDollByChat(chatId);
    const chat = await db.chats.get(chatId);
    const characterName = character.name || 'TA';
    const userName = String(chat?.userName || character?.userName || '你').trim();
    const userPersona = String(chat?.userPersona || character?.userPersona || '').trim();
    const safeFabric = FABRICS[fabric] ? fabric : existing?.fabric || 'coral';
    const fabricName = FABRICS[safeFabric].name;

    // 如果是重 roll 且已有档案，强制锁定初次诞生的 mode
    const lockedMode = isReroll && existing?.mode ? existing.mode : null;

    const historyText = await getRecentMainChatText(chatId, characterName, userName);
    const prompt = buildBirthProfilePrompt({
      character,
      userName,
      userPersona,
      fabricName,
      historyText,
      lockedMode,
    });

    let generatedProfile = null;
    let usedFallback = false;

    try {
      const rawOutput = await callSingleCompletion(prompt, { temperature: 0.88 });
      const parsed = extractJsonObject(rawOutput);
      if (parsed && parsed.dollName && parsed.archive) {
        generatedProfile = sanitizeGeneratedProfile(parsed, {
          characterName,
          userName,
          fabric: safeFabric,
          lockedMode,
        });
      } else {
        usedFallback = true;
      }
    } catch (apiError) {
      console.warn('[abebeAiService] 捏偶 AI 请求波动，启用兜底模板：', apiError);
      usedFallback = true;
    }

    if (!generatedProfile) {
      usedFallback = true;
      generatedProfile = buildFallbackAbebeProfile({
        characterName,
        userName,
        fabric: safeFabric,
      });
      if (lockedMode) {
        generatedProfile.mode = normalizeAbebeMode(lockedMode);
      }
      if (isReroll && existing?.kind) {
        generatedProfile.kind = existing.kind === 'cat' ? 'cat' : 'hedgehog';
      }
    }

    const savedDoll = await saveAbebeDollProfile({
      chatId,
      characterId: character.id,
      characterName,
      userName,
      fabric: safeFabric,
      generatedProfile,
      keepExistingMode: isReroll,
    });

    // 若是首次诞生且当前还没有任何独处小票，立刻附赠第一张诞生初见小票
    const existingLogs = await getAbebeLogsByChat(chatId, { limit: 1 });
    if (existingLogs.length === 0) {
      await addAbebeLog({
        chatId,
        characterId: character.id,
        weather: '晴',
        action: `刚剪掉最后一截线头，把新鲜出炉的「${savedDoll.dollName}」立在桌角端详了半天`,
        dollStatus: `肚子里塞满了棉花，身上还带着${characterName}指尖的温度`,
        monologue:
          savedDoll.archive?.origin?.quote?.replace(/^初衷[：:]\s*/, '') ||
          `终于做好了。以后${userName}不在身边的时候，就由它陪我等${userName}回来。`,
        unread: true,
        fresh: true,
      });
    }

    return {
      ok: true,
      doll: savedDoll,
      usedFallback,
    };
  } finally {
    inflightProfileChats.delete(chatId);
  }
};

const resolveTimePeriodLabel = (date = new Date()) => {
  const hour = date.getHours();
  if (hour >= 22 || hour < 5) return '深夜睡前时段';
  if (hour < 9) return '清晨';
  if (hour < 12) return '上午';
  if (hour < 14) return '午间';
  if (hour < 18) return '午后';
  return '傍晚入夜';
};

/**
 * 构建单条独处小票（Away Log）的 System Prompt（双模式差异化）
 */
const buildAwayLogPrompt = ({
  character,
  userName,
  doll,
  recentLogs,
  historyText,
}) => {
  const mode = normalizeAbebeMode(doll.mode);
  const kindText = doll.kind === 'cat' ? '翘尾巴小猫' : '圆滚滚小刺猬';
  const fabricName = FABRICS[doll.fabric]?.name || '柔软绒布';
  const level = Math.min(5, Math.max(1, Number(doll.unlockedLevel) || 1));
  const levelTitle = LEVEL_TITLES[level] || '初次相识';
  const traitsChips = Array.isArray(doll.archive?.traits?.chips) && doll.archive.traits.chips.length > 0
    ? doll.archive.traits.chips.join('、')
    : '安静、耐捏、认地方';

  const previousLogsText =
    recentLogs.length > 0
      ? recentLogs
          .slice(0, 3)
          .map((l) => `- 动作：${l.action} | 状态：${l.dollStatus} | 独白：${l.monologue}`)
          .join('\n')
      : '（暂无历史小票）';

  const now = new Date();
  const timePeriod = resolveTimePeriodLabel(now);
  const nowStr = now.toLocaleString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const modeDesc =
    mode === 'projection'
      ? `角色视角的替身化身（你私下把这只玩偶当成${userName}的缩小替身，隔着屏幕见不到面时，把没法当面做的亲近、揉搓、偏爱或小脾气悄悄投射在它身上）`
      : `角色独处的解闷玩偶（你平时独处、忙正事或发呆时留在手边的小布偶，用来排解无聊、承接细碎情绪）`;

  const modeTaskGuide =
    mode === 'projection'
      ? `- 侧重“移情与替身感”：比如趁对方不在粗暴揉脸或轻捏耳朵、嘴硬把它转过去面壁又很快心软抱回来、对着它小声练习不好意思直说的话、深夜把它按在枕边替对方占位置等。
- 独白要透出“隔空想念、借物寄情”的真实情绪，符合你的性格（傲娇、温柔、清冷、黏人或搞怪皆可）。`
      : `- 侧重“有呼吸感的独处日常”：比如忙完顺手理顺它的绒毛、摆在桌角当镇纸、天冷替它盖块手帕、出门随手揣进口袋、深夜放在枕边等。
- 独白可以是你忙里偷闲的碎碎念，自然带出一丝对${userName}的惦记，但重心是你和这只手边小布偶的真实生活感。`;

  const nightHint =
    timePeriod === '深夜睡前时段'
      ? '\n- 深夜提示：此刻已是深夜，适合写睡前安静陪伴、放在枕边或准备休息的画面，不要写成大白天晒太阳。'
      : '';

  return `你正在扮演角色：${character.name}。
角色人设：${character.bio || '无'}
补充设定：${character.extraNotes || '无'}
你的伴侣（用户）称呼：${userName}
当前时段：${timePeriod}（${nowStr}）

【你的私有玩偶「${doll.dollName}」档案】
- 形态与外观：${kindText}布偶，${fabricName}外皮，${doll.size || '约 18cm'}，${doll.eyes || '纽扣眼睛'}
- 玩偶小脾气：${traitsChips}
- 当前羁绊：Lv.${level} · ${levelTitle}
- 模式定位：${modeDesc}

【最近你和玩偶的独处记录（请勿重复相同桥段）】
${previousLogsText}

【最近你和${userName}的聊天近况】
${historyText || '（暂无最近聊天）'}

【任务说明】
此刻是${timePeriod}（${nowStr}），${userName}暂时不在你身边，你正在独处。请贴合你的人设性格与当前时段，生成一条你刚刚对玩偶「${doll.dollName}」做的小动作与未发出去的内心独白：
${modeTaskGuide}
- 严守归属边界：它是你留在自己身边的私有布偶，不要写成${userName}送的礼物，也不要写成${userName}正在你房间里陪你一起摸它。
- 动作描写必须符合「${kindText}」的真实外观特征，不要写错物种部位。${nightHint}

请严格输出一个合法的 JSON 对象（不要输出任何其他解释文字）：
{
  "weather": "当前氛围天气（2到4个字，如：晴、风很大、小雨、多云、夜、起雾）",
  "action": "你对阿贝贝做的具体动作（第一人称省略主语，20到40字，要有生活细节和画面感）",
  "dollStatus": "玩偶遭遇你的动作后的物理状态或模样（15到30字，生动可爱）",
  "monologue": "你心里想的、没有发给${userName}的自言自语（第一人称，35到70字，自然流露你的性格与对${userName}的想念）"
}

【硬性铁律】
1. 严禁使用任何 emoji 或颜文字！
2. 动作与独白要鲜活、有呼吸感，不要与前几条记录雷同。`;
};

/**
 * 当网络波动导致独处小票生成失败时的差异化兜底池
 */
const FALLBACK_LOG_TEMPLATES = [
  {
    weather: '微风',
    action: '忙了一阵子，顺手把旁边的{doll}捞过来捏了捏耳朵，替它理顺了有点翘起来的绒毛',
    dollStatus: '耳朵被捏得软乎乎的，乖乖靠在手边一动不动',
    monologue: '也不知道{user}现在在忙什么。本来想发条消息问问，想了想还是先忍住了，等会儿再说吧。',
  },
  {
    weather: '晴',
    action: '把{doll}放在有阳光的桌角晒了一会儿，自己托着下巴在旁边看了半天',
    dollStatus: '肚皮被晒得暖洋洋的，摸起来像刚出炉的面包',
    monologue: '阳光这么好，要是{user}也在就好了。算了，先把这份暖和替{user}攒着。',
  },
  {
    weather: '多云',
    action: '出门前犹豫了一下，还是把{doll}塞进了外套口袋里一起带出去了',
    dollStatus: '在口袋里只露出半个小脑袋，一路跟着轻轻晃悠',
    monologue: '才不是特意带着它，只是口袋刚好空着而已。……好吧，其实是路上突然有点想{user}了。',
  },
  {
    weather: '夜',
    action: '关掉大灯只留了一盏台灯，把{doll}摆在枕头边最顺手的位置',
    dollStatus: '安安静静地陷在软枕头里，纽扣眼睛在灯光下亮亮的',
    monologue: '今天也快过去了。对着它小声练习了一遍晚安，等{user}空下来就去亲口说。',
  },
];

/**
 * 为指定聊天框生成并保存一条新的独处小票记录（支持手动点击"打印一条新记录"与后台调度器自动调用）
 */
export const generateAndSaveAbebeAwayLog = async ({
  chatId,
  character = null,
  allowFallbackOnFail = true,
}) => {
  if (!chatId) return { ok: false, reason: 'invalid' };
  if (inflightLogChats.has(chatId)) return { ok: false, reason: 'busy' };

  inflightLogChats.add(chatId);

  try {
    const doll = await getAbebeDollByChat(chatId);
    if (!doll) return { ok: false, reason: 'no_doll' };

    const chat = await db.chats.get(chatId);
    const charRecord = character || (chat?.characterId ? await db.characters.get(chat.characterId) : null);
    if (!charRecord) return { ok: false, reason: 'no_character' };

    const characterName = charRecord.name || 'TA';
    const userName = String(chat?.userName || charRecord?.userName || '你').trim();

    const [recentLogs, historyText] = await Promise.all([
      getAbebeLogsByChat(chatId, { limit: 5 }),
      getRecentMainChatText(chatId, characterName, userName),
    ]);

    const prompt = buildAwayLogPrompt({
      character: charRecord,
      userName,
      doll,
      recentLogs,
      historyText,
    });

    let logPayload = null;
    let usedFallback = false;

    try {
      const rawOutput = await callSingleCompletion(prompt, { temperature: 0.92 });
      const parsed = extractJsonObject(rawOutput);
      if (parsed && (parsed.action || parsed.monologue)) {
        logPayload = {
          weather: removeEmoji(parsed.weather || '晴').slice(0, 6) || '晴',
          action: removeEmoji(parsed.action || ''),
          dollStatus: removeEmoji(parsed.dollStatus || parsed.doll || ''),
          monologue: removeEmoji(parsed.monologue || parsed.mono || ''),
        };
      }
    } catch (apiError) {
      console.warn('[abebeAiService] 独处小票 AI 生成波动：', apiError);
    }

    if (!logPayload) {
      if (!allowFallbackOnFail) {
        return { ok: false, reason: 'api_failed' };
      }
      usedFallback = true;
      const tpl = FALLBACK_LOG_TEMPLATES[recentLogs.length % FALLBACK_LOG_TEMPLATES.length];
      logPayload = {
        weather: tpl.weather,
        action: tpl.action.replace(/\{doll\}/g, doll.dollName).replace(/\{user\}/g, userName),
        dollStatus: tpl.dollStatus.replace(/\{doll\}/g, doll.dollName).replace(/\{user\}/g, userName),
        monologue: tpl.monologue.replace(/\{doll\}/g, doll.dollName).replace(/\{user\}/g, userName),
      };
    }

    const savedLog = await addAbebeLog({
      chatId,
      characterId: charRecord.id,
      weather: logPayload.weather,
      wIcon: resolveWeatherIcon(logPayload.weather),
      action: logPayload.action,
      dollStatus: logPayload.dollStatus,
      monologue: logPayload.monologue,
      unread: true,
      fresh: true,
    });

    return {
      ok: Boolean(savedLog),
      log: savedLog,
      usedFallback,
    };
  } finally {
    inflightLogChats.delete(chatId);
  }
};
