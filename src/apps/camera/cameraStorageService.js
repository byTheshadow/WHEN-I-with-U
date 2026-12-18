// src/apps/camera/cameraStorageService.js
//
// 次元合影相机的纯 IndexedDB（Dexie）存储服务（不碰 AI 接口）：
//   - cameraStickers / cameraStickerFiles：按 characterId 归属的透明贴纸库
//   - cameraPhotos / cameraPhotoFiles：相机底片与导出合影相册
//   - 内置事务级原子清理，防止竞态误删收藏或遗留孤儿 Blob

import Dexie from 'dexie';
import db from '../../db';
import {
  CAMERA_DEFAULT_RATIO,
  MAX_CAMERA_PHOTOS,
  MAX_UNFAVORITED_STICKERS_PER_CHAR,
  getFilmById,
  normalizeCameraRatio,
} from './cameraConstants';
import { CAMERA_DEFAULT_FRAME_ID, getFrameById } from './cameraCreativeConstants';
import { formatDateStamp } from './cameraImageEngine';

/**
 * 统一规整 characterId 类型：
 *   - undefined / null / 空字符串 -> null
 *   - 纯数字字符串（如 "3"）-> Number(3)，与 db.characters 自增数字主键保持一致
 */
export const normalizeCharacterId = (value) => {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    return Number(text);
  }
  return text;
};

// ==================== 贴纸库 CRUD ====================

/**
 * 保存一张透明去背角色贴纸到贴纸库（元数据与高清 PNG Blob 分表事务写入）。
 */
export const saveCameraSticker = async ({
  characterId,
  characterName = '',
  actionLabel = '',
  prompt = '',
  source = 'preset',
  favorite = false,
  thumbnail = '',
  width = 0,
  height = 0,
  blob = null,
}) => {
  const normalizedCharId = normalizeCharacterId(characterId);
  const now = Date.now();
  const record = {
    characterId: normalizedCharId,
    characterName: String(characterName || '').trim(),
    actionLabel: String(actionLabel || '').trim() || '自定义动作',
    prompt: String(prompt || '').trim(),
    source,
    favorite: Boolean(favorite),
    thumbnail: String(thumbnail || ''),
    hasOriginal: Boolean(blob),
    width: Number(width) || 0,
    height: Number(height) || 0,
    createdAt: now,
  };

  const id = await db.transaction(
    'rw',
    db.cameraStickers,
    db.cameraStickerFiles,
    async () => {
      const stickerId = await db.cameraStickers.add(record);
      if (blob) {
        await db.cameraStickerFiles.put({
          stickerId,
          blob,
          mime: blob.type || 'image/png',
        });
      }
      return stickerId;
    }
  );

  // 在独立读写事务内完成上限清理并等待完成，保证紧接着刷新列表时视图一致
  await pruneCharacterStickers(normalizedCharId);

  return { ...record, id };
};

/**
 * 查询贴纸列表：可按 characterId 过滤、可仅看收藏，按创建时间倒序。
 */
export const listCameraStickers = async ({ characterId = null, onlyFavorites = false } = {}) => {
  try {
    const normalizedCharId = normalizeCharacterId(characterId);
    let rows;
    if (normalizedCharId !== null) {
      rows = await db.cameraStickers
        .where('[characterId+createdAt]')
        .between([normalizedCharId, Dexie.minKey], [normalizedCharId, Dexie.maxKey])
        .reverse()
        .toArray();
    } else {
      rows = await db.cameraStickers.orderBy('createdAt').reverse().toArray();
    }

    if (onlyFavorites) {
      return rows.filter((item) => item.favorite);
    }
    return rows;
  } catch (error) {
    console.warn('[CameraStorage] 读取贴纸库失败：', error);
    return [];
  }
};

/**
 * 读取单张贴纸的高清透明 PNG Blob；如果备份恢复后原图丢失，返回 null（调用方可优雅回退到 thumbnail）。
 */
export const getCameraStickerBlob = async (stickerId) => {
  if (!stickerId) return null;
  try {
    const row = await db.cameraStickerFiles.get(stickerId);
    return row?.blob || null;
  } catch (error) {
    console.warn('[CameraStorage] 读取贴纸原图失败：', error);
    return null;
  }
};

export const toggleCameraStickerFavorite = async (stickerId, nextFavorite) => {
  if (!stickerId) return false;
  const flag = Boolean(nextFavorite);
  await db.cameraStickers.update(stickerId, { favorite: flag });
  return flag;
};

export const deleteCameraSticker = async (stickerId) => {
  if (!stickerId) return;
  await db.transaction('rw', db.cameraStickers, db.cameraStickerFiles, async () => {
    await db.cameraStickers.delete(stickerId);
    await db.cameraStickerFiles.delete(stickerId);
  });
};

/**
 * 在单个读写事务内原子清理超出上限的非收藏贴纸，彻底避免与收藏操作发生竞态。
 * 保留所有收藏贴纸不被自动清理。
 */
export const pruneCharacterStickers = async (characterId) => {
  const normalizedCharId = normalizeCharacterId(characterId);
  try {
    await db.transaction('rw', db.cameraStickers, db.cameraStickerFiles, async () => {
      let rows;
      if (normalizedCharId !== null) {
        rows = await db.cameraStickers
          .where('[characterId+createdAt]')
          .between([normalizedCharId, Dexie.minKey], [normalizedCharId, Dexie.maxKey])
          .reverse()
          .toArray();
      } else {
        const all = await db.cameraStickers.orderBy('createdAt').reverse().toArray();
        rows = all.filter((item) => item.characterId === null || item.characterId === '');
      }

      const nonFavorites = rows.filter((item) => !item.favorite);
      if (nonFavorites.length <= MAX_UNFAVORITED_STICKERS_PER_CHAR) return;

      const ids = nonFavorites
        .slice(MAX_UNFAVORITED_STICKERS_PER_CHAR)
        .map((item) => item.id);

      await db.cameraStickers.bulkDelete(ids);
      await db.cameraStickerFiles.bulkDelete(ids);
    });
  } catch (error) {
    console.warn('[CameraStorage] 清理旧贴纸失败：', error);
  }
};

// ==================== 相机底片与合影相册 CRUD ====================

export const saveCameraPhoto = async ({
  no = 1,
  filmId = 'w200',
  ratio = '3:4',
  flash = false,
  filmIntensity = 1,
  hasDateStamp = true,
  dateText = '',
  thumbnail = '',
  stickers = [],
  baseBlob = null,
  originalBlob = null,
  frameId = CAMERA_DEFAULT_FRAME_ID,
  backMessage = null,
  messageEligible = true,
}) => {
  const now = Date.now();
  const safeFilm = getFilmById(filmId);
  const safeRatio = normalizeCameraRatio(ratio || CAMERA_DEFAULT_RATIO);
  const safeIntensity = Math.max(0, Math.min(1, Number(filmIntensity) || 0));
  const safeFrame = getFrameById(frameId);
  const record = {
    no: Number(no) || 1,
    filmId: safeFilm.id,
    ratio: safeRatio,
    flash: Boolean(flash),
    hasDateStamp: Boolean(hasDateStamp),
    dateText: String(dateText || ''),
    thumbnail: String(thumbnail || ''),
    exportedThumbnail: '',
    hasBaseBlob: Boolean(baseBlob),
    hasOriginalBlob: Boolean(originalBlob),
    filmIntensity: safeFilm.unfiltered ? 0 : safeIntensity,
    frameId: safeFrame.id,
    stickers: Array.isArray(stickers) ? stickers : [],
    backMessage: backMessage && typeof backMessage === 'object' ? backMessage : null,
    messageEligible: Boolean(messageEligible),
    exported: false,
    createdAt: now,
  };

  const id = await db.transaction(
    'rw',
    db.cameraPhotos,
    db.cameraPhotoFiles,
    async () => {
      const photoId = await db.cameraPhotos.add(record);
      if (baseBlob) {
        await db.cameraPhotoFiles.put({
          photoId,
          baseBlob,
          originalBlob,
          exportedBlob: null,
        });
      }
      return photoId;
    }
  );

  await pruneOldCameraPhotos();
  return { ...record, id };
};

export const listCameraPhotos = async () => {
  try {
    const rows = await db.cameraPhotos.orderBy('createdAt').reverse().toArray();
    return rows.map((row, index) => {
      const createdAt = Number(row.createdAt) || Date.now();
      const safeFilm = getFilmById(row.filmId);
      const safeRatio = normalizeCameraRatio(row.ratio || CAMERA_DEFAULT_RATIO);
      const safeDateText = String(row.dateText || '').trim();
      const hasDateStamp = Boolean(row.hasDateStamp ?? safeDateText);

      return {
        ...row,
        no: Number.isFinite(Number(row.no)) && Number(row.no) > 0
          ? Math.round(Number(row.no))
          : Math.max(1, rows.length - index),
        filmId: safeFilm.id,
        ratio: safeRatio,
        hasDateStamp,
        dateText: hasDateStamp ? safeDateText || formatDateStamp(createdAt) : '',
        thumbnail: String(row.thumbnail || ''),
        exportedThumbnail: String(row.exportedThumbnail || ''),
        frameId: getFrameById(row.frameId || CAMERA_DEFAULT_FRAME_ID).id,
        stickers: Array.isArray(row.stickers) ? row.stickers : [],
        backMessage:
          row.backMessage && typeof row.backMessage === 'object'
            ? {
                characterId: row.backMessage.characterId ?? null,
                characterName: String(row.backMessage.characterName || '').trim(),
                review: String(row.backMessage.review || '').trim(),
                message: String(row.backMessage.message || '').trim(),
                nextShot: String(row.backMessage.nextShot || '').trim(),
                generatedAt: Number(row.backMessage.generatedAt) || 0,
              }
            : null,
        messageEligible: row.messageEligible === true,
        exported: Boolean(row.exported),
        filmIntensity: Number.isFinite(Number(row.filmIntensity))
          ? Math.max(0, Math.min(1, Number(row.filmIntensity)))
          : safeFilm.unfiltered ? 0 : 1,
        flash: Boolean(row.flash),
      };
    });
  } catch (error) {
    console.warn('[CameraStorage] 读取相机相册失败：', error);
    return [];
  }
};

export const saveCameraPhotoMessage = async (photoId, message = null) => {
  if (!photoId || !message || typeof message !== 'object') return false;

  const normalized = {
    characterId: message.characterId ?? null,
    characterName: String(message.characterName || '').trim().slice(0, 80),
    review: String(message.review || '').trim().slice(0, 120),
    message: String(message.message || '').trim().slice(0, 180),
    nextShot: String(message.nextShot || '').trim().slice(0, 120),
    generatedAt: Number(message.generatedAt) || Date.now(),
  };

  if (!normalized.review && !normalized.message && !normalized.nextShot) return false;
  await db.cameraPhotos.update(photoId, { backMessage: normalized });
  return true;
};

export const getCameraPhotoFiles = async (photoId) => {
  if (!photoId) return null;
  try {
    const row = await db.cameraPhotoFiles.get(photoId);
    if (!row) return null;
    return {
      ...row,
      // 兼容早期相机版本可能使用的通用 blob 字段名。
      baseBlob: row.baseBlob || row.blob || row.originalBlob || null,
      originalBlob: row.originalBlob || null,
      exportedBlob: row.exportedBlob || row.resultBlob || null,
    };
  } catch (error) {
    console.warn('[CameraStorage] 读取照片原图失败：', error);
    return null;
  }
};

export const updateCameraPhotoStickers = async (photoId, stickers = []) => {
  if (!photoId) return;
  await db.cameraPhotos.update(photoId, {
    stickers: Array.isArray(stickers) ? stickers : [],
    backMessage: null,
    exported: false,
    exportedThumbnail: '',
  });
};

export const updateCameraPhotoFilm = async (
  photoId,
  { baseBlob, thumbnail = '', filmIntensity = 1 } = {}
) => {
  if (!photoId || !baseBlob) return false;
  const safeIntensity = Math.max(0, Math.min(1, Number(filmIntensity) || 0));

  return db.transaction('rw', db.cameraPhotos, db.cameraPhotoFiles, async () => {
    const existingPhoto = await db.cameraPhotos.get(photoId);
    if (!existingPhoto) return false;
    const existingFiles = await db.cameraPhotoFiles.get(photoId);
    const originalBlob = existingFiles?.originalBlob || null;

    await db.cameraPhotos.update(photoId, {
      thumbnail: String(thumbnail || ''),
      exported: false,
      exportedThumbnail: '',
      filmIntensity: safeIntensity,
      backMessage: null,
    });
    await db.cameraPhotoFiles.put({
      photoId,
      baseBlob,
      originalBlob,
      exportedBlob: null,
    });
    return true;
  });
};

export const updateCameraPhotoFrame = async (photoId, frameId = CAMERA_DEFAULT_FRAME_ID) => {
  if (!photoId) return false;
  const safeFrameId = getFrameById(frameId).id;
  await db.cameraPhotos.update(photoId, {
    frameId: safeFrameId,
    exported: false,
    exportedThumbnail: '',
    backMessage: null,
  });
  return true;
};

export const saveCameraPhotoExport = async (
  photoId,
  { exportedBlob, exportedThumbnail, stickers }
) => {
  if (!photoId) return false;
  return db.transaction('rw', db.cameraPhotos, db.cameraPhotoFiles, async () => {
    const existingPhoto = await db.cameraPhotos.get(photoId);
    if (!existingPhoto) return false;

    const patch = {
      exported: true,
      exportedThumbnail: String(exportedThumbnail || ''),
    };
    if (Array.isArray(stickers)) {
      patch.stickers = stickers;
    }
    await db.cameraPhotos.update(photoId, patch);

    const existingFiles = await db.cameraPhotoFiles.get(photoId);
    const existingBaseBlob =
      existingFiles?.baseBlob || existingFiles?.blob || existingFiles?.originalBlob || null;
    const existingOriginalBlob = existingFiles?.originalBlob || null;
    const existingExportedBlob =
      existingFiles?.exportedBlob || existingFiles?.resultBlob || null;
    await db.cameraPhotoFiles.put({
      photoId,
      baseBlob: existingBaseBlob,
      originalBlob: existingOriginalBlob,
      exportedBlob: exportedBlob || existingExportedBlob,
    });
    return true;
  });
};

export const deleteCameraPhoto = async (photoId) => {
  if (!photoId) return;
  await db.transaction('rw', db.cameraPhotos, db.cameraPhotoFiles, async () => {
    await db.cameraPhotos.delete(photoId);
    await db.cameraPhotoFiles.delete(photoId);
  });
};

/**
 * 在单个读写事务内原子清理超出上限的旧底片与对应 Blob，杜绝竞态。
 */
export const pruneOldCameraPhotos = async () => {
  try {
    await db.transaction('rw', db.cameraPhotos, db.cameraPhotoFiles, async () => {
      const all = await db.cameraPhotos.orderBy('createdAt').reverse().toArray();
      if (all.length <= MAX_CAMERA_PHOTOS) return;
      const ids = all.slice(MAX_CAMERA_PHOTOS).map((item) => item.id);
      await db.cameraPhotos.bulkDelete(ids);
      await db.cameraPhotoFiles.bulkDelete(ids);
    });
  } catch (error) {
    console.warn('[CameraStorage] 清理旧相册照片失败：', error);
  }
};
