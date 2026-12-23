import db from '../db';
import { createAdditionalStickers } from './additionalStickerPacks.js';

// 15 款专属预设表情包
export const DEFAULT_STICKERS = [
  { name: '心动', url: 'https://u2.fukit.cn/PcyFGX4gq', category: 'preset' },
  { name: '亲亲你', url: 'https://u2.fukit.cn/7ioPavcc6', category: 'preset' },
  { name: '无聊', url: 'https://u2.fukit.cn/QsQ3U486T', category: 'preset' },
  { name: '醒醒', url: 'https://u2.fukit.cn/IFFAjnNe0', category: 'preset' },
  { name: '我来啦', url: 'https://u2.fukit.cn/JZmOAwvK1', category: 'preset' },
  { name: '你好我吃一点', url: 'https://u2.fukit.cn/lAig21Rcu', category: 'preset' },
  { name: '乖宝宝', url: 'https://u2.fukit.cn/0Omv9Oy78', category: 'preset' },
  { name: '哄哄你', url: 'https://u2.fukit.cn/h09DfAhR2', category: 'preset' },
  { name: '开心', url: 'https://u2.fukit.cn/vENEKAqtS', category: 'preset' },
  { name: '喝酒咕噜噜', url: 'https://u2.fukit.cn/ZIscxjpk1', category: 'preset' },
  { name: '嗅嗅你', url: 'https://u2.fukit.cn/VjCrvNu26', category: 'preset' },
  { name: '有点生气', url: 'https://u2.fukit.cn/PacUkxYj8', category: 'preset' },
  { name: '超心动', url: 'https://u2.fukit.cn/mSVQW0LeA', category: 'preset' },
  { name: '你好可爱', url: 'https://u2.fukit.cn/RQmg53mU9', category: 'preset' },
  { name: '哭了', url: 'https://u2.fukit.cn/sBcqPCOgz', category: 'preset' },

  { name: '安慰的摸摸', url: 'https://u2.fukit.cn/7gOI3ss2g', category: 'preset' },
  { name: '甜甜的互相亲亲', url: 'https://u2.fukit.cn/QjAR1yP3g', category: 'preset' },
  { name: '亲亲？直接打飞', url: 'https://u2.fukit.cn/AiR0BJ1OR', category: 'preset' },
  { name: '融化了', url: 'https://u2.fukit.cn/J8kX0acuu', category: 'preset' },
  { name: '开心的惊讶', url: 'https://u2.fukit.cn/kM3mk1lSa', category: 'preset' },
  { name: '严肃', url: 'https://u2.fukit.cn/06HqmURab', category: 'preset' },
  { name: '开心的鞠躬', url: 'https://u2.fukit.cn/4tvBwFw2h', category: 'preset' },
  { name: '海绵宝宝散播爱', url: 'https://u2.fukit.cn/cP44KRRyb', category: 'preset' },
  { name: '萌萌小雪糕', url: 'https://u2.fukit.cn/zr9JRopqe', category: 'preset' },
  { name: '有点尴尬', url: 'https://u2.fukit.cn/8kDMgPuwo', category: 'preset' },
  { name: '踩你', url: 'https://u2.fukit.cn/3PduOKFFW', category: 'preset' },
  { name: '好的哦', url: 'https://u2.fukit.cn/QWTsdWwRt', category: 'preset' },
  { name: '哭哭', url: 'https://u2.fukit.cn/CSj8oSevJ', category: 'preset' },
  { name: '微笑', url: 'https://u2.fukit.cn/DkJLOMoZP', category: 'preset' },
  { name: '惊喜的哇', url: 'https://u2.fukit.cn/7bxw2ubLy', category: 'preset' },
 
  
{ name: '点头点头', url: 'https://u2.fukit.cn/tSJOZObg6', category: 'preset' },
{ name: '哇万岁！', url: 'https://u2.fukit.cn/ySiuUjtoB', category: 'preset' },
{ name: '有点难过', url: 'https://u2.fukit.cn/4BWpQ9bG3', category: 'preset' },
{ name: '心情好好', url: 'https://u2.fukit.cn/hPDYDjeUc', category: 'preset' },
{ name: '摇摇尾巴', url: 'https://u2.fukit.cn/SpzB76LHh', category: 'preset' },
{ name: '炸毛', url: 'https://u2.fukit.cn/4v9wwCyKG', category: 'preset' },
{ name: '对不起', url: 'https://u2.fukit.cn/7aiynoBXz', category: 'preset' },
{ name: '放空', url: 'https://u2.fukit.cn/Xn9MHFYrQ', category: 'preset' },
{ name: '只是来巡视', url: 'https://u2.fukit.cn/6zx1mMVha', category: 'preset' },
{ name: '眨眨眼', url: 'https://u2.fukit.cn/OlxvrsGDQ', category: 'preset' },
{ name: '没干劲', url: 'https://u2.fukit.cn/sbrygXOha', category: 'preset' },
{ name: '对你火热的爱', url: 'https://u2.fukit.cn/cVdEY67fe', category: 'preset' },
{ name: '累了但还是要工作', url: 'https://u2.fukit.cn/PpWP6uE0a', category: 'preset' },
{ name: '摄入奶茶', url: 'https://u2.fukit.cn/wmsOyGvS6', category: 'preset' },
{ name: '散步走走', url: 'https://u2.fukit.cn/WQTKbclmD', category: 'preset' },
{ name: '躺倒了', url: 'https://u2.fukit.cn/d46NZVRrl', category: 'preset' },
{ name: '我来了！！', url: 'https://u2.fukit.cn/J9oZGPAgb', category: 'preset' },

{ name: '开心的准备出门', url: 'https://u2.fukit.cn/CASYd7osj', category: 'preset' },
{ name: '我要睡觉觉晚安', url: 'https://u2.fukit.cn/mnGY2ER92', category: 'preset' },
{ name: '我是小公主', url: 'https://u2.fukit.cn/shO1wMIyD', category: 'preset' },
{ name: '认真的听', url: 'https://u2.fukit.cn/Z4GNECi0S', category: 'preset' },
{ name: '你在做什么呀', url: 'https://u2.fukit.cn/GGpLXlETO', category: 'preset' },
{ name: '我是小天使', url: 'https://u2.fukit.cn/1hizPXDC3', category: 'preset' },
{ name: '去工作啦', url: 'https://u2.fukit.cn/lZoTtD7Mj', category: 'preset' },
{ name: '我是小恶魔', url: 'https://u2.fukit.cn/XQcFWI9MS', category: 'preset' },
{ name: '我超强壮', url: 'https://u2.fukit.cn/Ovn8yVI2V', category: 'preset' },
{ name: '给你点赞', url: 'https://u2.fukit.cn/Ajj1jUKuE', category: 'preset' },
{ name: '诶怀疑', url: 'https://u2.fukit.cn/SWQ9sTqh4', category: 'preset' },
{ name: '表示喜欢', url: 'https://u2.fukit.cn/1PfPknpxA', category: 'preset' },
{ name: '有点紧张', url: 'https://u2.fukit.cn/tni2q1U0g', category: 'preset' },
{ name: '幸福', url: 'https://u2.fukit.cn/X1UAqFm7v', category: 'preset' },
{ name: '嘻嘻', url: 'https://u2.fukit.cn/uT6WZ3OD2', category: 'preset' },
{ name: '超级开心哦', url: 'https://u2.fukit.cn/ZTCoEewUO', category: 'preset' },
{ name: '拿吹风机', url: 'https://u2.fukit.cn/MWQC77Oe0', category: 'preset' },
{ name: '给你热毛巾', url: 'https://u2.fukit.cn/mrqVo41U2', category: 'preset' },
{ name: '爱', url: 'https://u2.fukit.cn/HbcDNp96T', category: 'preset' },
{ name: '超多工作', url: 'https://u2.fukit.cn/f3FU2rcRA', category: 'preset' },
{ name: '流鼻涕', url: 'https://u2.fukit.cn/CaduTNT8c', category: 'preset' },
{ name: '生病了', url: 'https://u2.fukit.cn/8ZsqbJ7mj', category: 'preset' },
{ name: '穿的很暖和', url: 'https://u2.fukit.cn/p95Y8RDLD', category: 'preset' },
{ name: '好冷', url: 'https://u2.fukit.cn/AAUjgOini', category: 'preset' },
{ name: '给你大雪花', url: 'https://u2.fukit.cn/Y259F5Obr', category: 'preset' },
{ name: '煮汤喝', url: 'https://u2.fukit.cn/XAVP0C43V', category: 'preset' },
{ name: '冷冷的', url: 'https://u2.fukit.cn/cSh1nt6jD', category: 'preset' },
{ name: '好梦晚安', url: 'https://u2.fukit.cn/EotcNC9IL', category: 'preset' },
{ name: '冻成冰块啦', url: 'https://u2.fukit.cn/YO7olS29N', category: 'preset' },
{ name: '乱七八糟的穿了很多', url: 'https://u2.fukit.cn/FKyUAFeYh', category: 'preset' },
{ name: '热咖啡', url: 'https://u2.fukit.cn/X4uGZMCzL', category: 'preset' },
{ name: '乖巧的点头', url: 'https://u2.fukit.cn/Fd0ANu0LN', category: 'preset' },
{ name: '哇塞', url: 'https://u2.fukit.cn/bzbsP7VQa', category: 'preset' },
{ name: '在听哦', url: 'https://u2.fukit.cn/J9ta5drGL', category: 'preset' },
{ name: '穿了大毛衣', url: 'https://u2.fukit.cn/LchWRlxPq', category: 'preset' },

{ name: '推推眼镜', url: 'https://u2.fukit.cn/sMUmZubSB', category: 'preset' },
{ name: '想家', url: 'https://u2.fukit.cn/5YUNERA7W', category: 'preset' },
{ name: '超累', url: 'https://u2.fukit.cn/QWLC0PpWw', category: 'preset' },
{ name: '呆滞', url: 'https://u2.fukit.cn/sqBUyEab7', category: 'preset' },
{ name: '想吃饭', url: 'https://u2.fukit.cn/hWUSxeF3g', category: 'preset' },
{ name: '什么？凌乱', url: 'https://u2.fukit.cn/hxZ0pgwg5', category: 'preset' },
{ name: '打盹', url: 'https://u2.fukit.cn/UDNsevusX', category: 'preset' },
{ name: '超震惊', url: 'https://u2.fukit.cn/OPsOP5thA', category: 'preset' },
{ name: '摇摇', url: 'https://u2.fukit.cn/QyDGkm80b', category: 'preset' },
{ name: '敲电脑', url: 'https://u2.fukit.cn/I8ca9bU9V', category: 'preset' },
{ name: '排队中', url: 'https://u2.fukit.cn/ufvPQlBLx', category: 'preset' },
{ name: '好忙好忙', url: 'https://u2.fukit.cn/aSS80XoLZ', category: 'preset' },
{ name: '左思', url: 'https://u2.fukit.cn/24Bhq2tPg', category: 'preset' },
{ name: '右想', url: 'https://u2.fukit.cn/zdKDLye85', category: 'preset' },

  { name: '打电话', url: 'https://u2.fukit.cn/DU9Glwktu', category: 'preset' },
  { name: '机智', url: 'https://u2.fukit.cn/RqvB024Mu', category: 'preset' },
  { name: '趴屏幕', url: 'https://u2.fukit.cn/S0F4sDeeO', category: 'preset' },
  { name: '充满信心', url: 'https://u2.fukit.cn/dIMX2uw46', category: 'preset' },
  { name: '着急哭了', url: 'https://u2.fukit.cn/FI5oFBCI0', category: 'preset' },
  { name: '喜欢花花', url: 'https://u2.fukit.cn/263FhmGO5', category: 'preset' },
  { name: '你好呀伸爪', url: 'https://u2.fukit.cn/YXWxpwzSF', category: 'preset' },
  { name: '洗澡', url: 'https://u2.fukit.cn/OLIp07iVF', category: 'preset' },
  { name: '我是小国王', url: 'https://u2.fukit.cn/ov8Xckdy0', category: 'preset' },
  { name: '变成问号', url: 'https://u2.fukit.cn/gbL2VM51I', category: 'preset' },

  ...createAdditionalStickers(import.meta.env.BASE_URL),
];


/**
 * 初始化并补齐预设表情包。
 *
 * 根据 URL 判断预设是否已存在：
 * - 可以自动补充未来新增的预设；
 * - 不会覆盖用户的自定义表情；
 * - 不会重复导入同一 URL。
 */
export const initDefaultStickers = async () => {
  try {
    await db.transaction('rw', db.stickers, async () => {
      const existingStickers = await db.stickers.toArray();

      const existingUrls = new Set(
        existingStickers
          .map((sticker) => sticker.url)
          .filter(Boolean)
      );

      const now = Date.now();

      const missingStickers = DEFAULT_STICKERS
        .filter((sticker) => !existingUrls.has(sticker.url))
        .map((sticker, index) => ({
          ...sticker,
          createdAt: now + index,
        }));

      if (missingStickers.length > 0) {
        await db.stickers.bulkAdd(missingStickers);
      }
    });
  } catch (err) {
    console.error('Failed to init default stickers:', err);
  }
};

/**
 * 获取全部表情包。
 */
export const getAllStickers = async () => {
  try {
    // 获取前自动补齐预设表情包
    await initDefaultStickers();

    return await db.stickers
      .orderBy('createdAt')
      .reverse()
      .toArray();
  } catch (err) {
    console.error('Failed to get stickers:', err);
    return [];
  }
};

/**
 * 添加单个自定义表情包。
 *
 * @param {string} name 表情名称 / 含义
 * @param {string} url 图片 URL 或 Base64 图片
 */
export const addCustomSticker = async (name, url) => {
  try {
    const trimmedName = String(name || '').trim();
    const trimmedUrl = String(url || '').trim();

    if (!trimmedName) {
      throw new Error('表情包名称不能为空');
    }

    if (!trimmedUrl) {
      throw new Error('表情包链接不能为空');
    }

    const payload = {
      name: trimmedName,
      url: trimmedUrl,
      category: 'custom',
      createdAt: Date.now(),
    };

    const id = await db.stickers.add(payload);

    return {
      id,
      ...payload,
    };
  } catch (err) {
    console.error('Failed to add sticker:', err);
    throw err;
  }
};

/**
 * 判断是否为可用的图片地址。
 *
 * 支持：
 * - https://...
 * - http://...
 * - data:image/...;base64,...（本地图片转 Base64 的格式）
 */
const isValidStickerUrl = (url) => {
  const isBase64Image = /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(url);

  if (isBase64Image) {
    return true;
  }

  try {
    const parsedUrl = new URL(url);

    return ['http:', 'https:'].includes(parsedUrl.protocol);
  } catch {
    return false;
  }
};

/**
 * 批量解析表情包导入文本。
 *
 * 支持三种格式：
 *
 * 1. 推荐格式：每个表情使用两行
 *    含义：开心
 *    url：https://example.com/happy.gif
 *
 * 2. 同一行格式
 *    含义：开心 url：https://example.com/happy.gif
 *
 * 3. 简写格式：一行一个表情
 *    开心：https://example.com/happy.gif
 *
 * 同时支持中文冒号「：」与英文冒号「:」。
 * 空行与 # 开头的注释行会自动忽略。
 *
 * @param {string} text 批量导入文本
 * @returns {{
 *   stickers: Array<{name: string, url: string}>,
 *   invalidLines: Array<{line: number, content: string, reason: string}>
 * }}
 */
export const parseStickerImportText = (text) => {
  const lines = String(text || '').split(/\r?\n/);

  const stickers = [];
  const invalidLines = [];

  // 用于处理两行形式：
  // 含义：开心
  // url：https://example.com/happy.gif
  let pendingName = null;

  const pushSticker = (name, url, lineNumber, content) => {
    const trimmedName = String(name || '').trim();
    const trimmedUrl = String(url || '').trim();

    if (!trimmedName) {
      invalidLines.push({
        line: lineNumber,
        content,
        reason: '表情包含义不能为空',
      });
      return;
    }

    if (!trimmedUrl) {
      invalidLines.push({
        line: lineNumber,
        content,
        reason: '图片链接不能为空',
      });
      return;
    }

    if (!isValidStickerUrl(trimmedUrl)) {
      invalidLines.push({
        line: lineNumber,
        content,
        reason: '图片链接无效，仅支持 HTTP、HTTPS 或 Base64 图片链接',
      });
      return;
    }

    stickers.push({
      name: trimmedName,
      url: trimmedUrl,
    });
  };

  lines.forEach((rawLine, index) => {
    const lineNumber = index + 1;
    const line = rawLine.trim();

    // 忽略空行、注释行
    if (!line || line.startsWith('#')) {
      return;
    }

    /**
     * 格式：
     * 含义：开心 url：https://example.com/happy.gif
     * 名称：开心 url：https://example.com/happy.gif
     */
    const sameLineMatch = line.match(
      /^(?:含义|名称|name)\s*[：:]\s*(.+?)\s+(?:url|链接)\s*[：:]\s*(\S+)\s*$/i
    );

    if (sameLineMatch) {
      if (pendingName) {
        invalidLines.push({
          line: pendingName.line,
          content: pendingName.content,
          reason: '缺少对应的 url 图片链接',
        });
        pendingName = null;
      }

      pushSticker(
        sameLineMatch[1],
        sameLineMatch[2],
        lineNumber,
        rawLine
      );
      return;
    }

    /**
     * 格式：
     * 含义：开心
     * 名称：开心
     * name: 开心
     */
    const nameLineMatch = line.match(
      /^(?:含义|名称|name)\s*[：:]\s*(.+)\s*$/i
    );

    if (nameLineMatch) {
      // 前一个名称还没配 URL，则标记前一个为无效
      if (pendingName) {
        invalidLines.push({
          line: pendingName.line,
          content: pendingName.content,
          reason: '缺少对应的 url 图片链接',
        });
      }

      pendingName = {
        name: nameLineMatch[1].trim(),
        line: lineNumber,
        content: rawLine,
      };
      return;
    }

    /**
     * 格式：
     * url：https://example.com/happy.gif
     * 链接：https://example.com/happy.gif
     */
    const urlLineMatch = line.match(
      /^(?:url|链接)\s*[：:]\s*(.+)\s*$/i
    );

    if (urlLineMatch) {
      if (!pendingName) {
        invalidLines.push({
          line: lineNumber,
          content: rawLine,
          reason: '找到了 url，但前面没有对应的“含义”',
        });
        return;
      }

      pushSticker(
        pendingName.name,
        urlLineMatch[1],
        lineNumber,
        `${pendingName.content}\n${rawLine}`
      );

      pendingName = null;
      return;
    }

    /**
     * 简写格式：
     * 开心：https://example.com/happy.gif
     */
    const separatorIndex = line.search(/[：:]/);

    if (separatorIndex === -1) {
      invalidLines.push({
        line: lineNumber,
        content: rawLine,
        reason: '格式无法识别，请使用“含义：名称 + url：链接”或“名称：链接”',
      });
      return;
    }

    if (pendingName) {
      invalidLines.push({
        line: pendingName.line,
        content: pendingName.content,
        reason: '缺少对应的 url 图片链接',
      });
      pendingName = null;
    }

    const name = line.slice(0, separatorIndex).trim();
    const url = line.slice(separatorIndex + 1).trim();

    pushSticker(name, url, lineNumber, rawLine);
  });

  // 文本结束时仍有未匹配 URL 的名称
  if (pendingName) {
    invalidLines.push({
      line: pendingName.line,
      content: pendingName.content,
      reason: '缺少对应的 url 图片链接',
    });
  }

  return {
    stickers,
    invalidLines,
  };
};

/**
 * 批量导入自定义表情包。
 *
 * 规则：
 * - 不合法的行不会影响其他合法行导入；
 * - 数据库中已有相同 URL 时自动跳过；
 * - 本次粘贴的内容中出现重复 URL 时自动跳过；
 * - 不覆盖已有的预设表情或自定义表情。
 *
 * @param {string} text 批量导入文本
 * @returns {Promise<{
 *   added: Array,
 *   skipped: Array<{name: string, url: string, reason: string}>,
 *   invalidLines: Array<{line: number, content: string, reason: string}>
 * }>}
 */
export const batchAddCustomStickers = async (text) => {
  const { stickers, invalidLines } = parseStickerImportText(text);

  if (stickers.length === 0) {
    return {
      added: [],
      skipped: [],
      invalidLines,
    };
  }

  try {
    return await db.transaction('rw', db.stickers, async () => {
      const existingStickers = await db.stickers.toArray();

      const existingUrls = new Set(
        existingStickers
          .map((sticker) => sticker.url)
          .filter(Boolean)
      );

      const importedUrls = new Set();
      const skipped = [];

      const stickersToAdd = stickers.filter((sticker) => {
        if (existingUrls.has(sticker.url)) {
          skipped.push({
            ...sticker,
            reason: '该图片链接已经存在于表情包库中',
          });
          return false;
        }

        if (importedUrls.has(sticker.url)) {
          skipped.push({
            ...sticker,
            reason: '本次导入内容中图片链接重复',
          });
          return false;
        }

        importedUrls.add(sticker.url);
        return true;
      });

      if (stickersToAdd.length === 0) {
        return {
          added: [],
          skipped,
          invalidLines,
        };
      }

      const now = Date.now();

      const payloads = stickersToAdd.map((sticker, index) => ({
        name: sticker.name,
        url: sticker.url,
        category: 'custom',
        // 确保批量导入的表情有稳定排序
        createdAt: now + index,
      }));

      const ids = await db.stickers.bulkAdd(payloads, {
        allKeys: true,
      });

      const added = payloads.map((sticker, index) => ({
        id: ids[index],
        ...sticker,
      }));

      return {
        added,
        skipped,
        invalidLines,
      };
    });
  } catch (err) {
    console.error('Failed to batch add stickers:', err);
    throw err;
  }
};

/**
 * 删除表情包。
 *
 * @param {number|string} id 表情包 ID
 */
export const deleteSticker = async (id) => {
  try {
    await db.stickers.delete(id);
  } catch (err) {
    console.error('Failed to delete sticker:', err);
  }
};

/**
 * 设置表情包的收藏状态。
 * 只写入 isFavorite / favoritedAt 两个字段，不需要升级数据库版本。
 * 失败时会抛出错误，方便界面回滚。
 */
export const setStickerFavorite = async (
  id,
  isFavorite,
  favoritedAt = Date.now(),
) => {
  await db.stickers.update(id, {
    isFavorite: Boolean(isFavorite),
    favoritedAt: isFavorite ? favoritedAt : null,
  });
};

export default {
  initDefaultStickers,
  getAllStickers,
  addCustomSticker,
  parseStickerImportText,
  batchAddCustomStickers,
  deleteSticker,
  setStickerFavorite,
};
