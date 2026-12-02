// src/apps/camera/cameraStorageService.js
//
// 次元合影相机的纯 IndexedDB（Dexie）存储服务（不碰 AI 接口）：
//   - cameraStickers / cameraStickerFiles：按 characterId 归属的透明贴纸库
//   - cameraPhotos / cameraPhotoFiles：相机底片与导出合影相册
//   - 内置事务级原子清理，防止竞态误删收藏或遗留孤儿 Blob

import Dexie from 'dexie';
import db from '../../db';
import {
  MAX_CAMERA_PHOTOS,
  MAX_UNFAVORITED_STICKERS_PER_CHAR,
} from './cameraConstants';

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
  hasDateStamp = true,
  dateText = '',
  thumbnail = '',
  stickers = [],
  baseBlob = null,
}) => {
  const now = Date.now();
  const record = {
    no: Number(no) || 1,
    filmId,
    ratio,
    hasDateStamp: Boolean(hasDateStamp),
    dateText: String(dateText || ''),
    thumbnail: String(thumbnail || ''),
    exportedThumbnail: '',
    hasBaseBlob: Boolean(baseBlob),
    stickers: Array.isArray(stickers) ? stickers : [],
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
    return await db.cameraPhotos.orderBy('createdAt').reverse().toArray();
  } catch (error) {
    console.warn('[CameraStorage] 读取相机相册失败：', error);
    return [];
  }
};

export const getCameraPhotoFiles = async (photoId) => {
  if (!photoId) return null;
  try {
    return (await db.cameraPhotoFiles.get(photoId)) || null;
  } catch (error) {
    console.warn('[CameraStorage] 读取照片原图失败：', error);
    return null;
  }
};

export const updateCameraPhotoStickers = async (photoId, stickers = []) => {
  if (!photoId) return;
  await db.cameraPhotos.update(photoId, {
    stickers: Array.isArray(stickers) ? stickers : [],
  });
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
    await db.cameraPhotoFiles.put({
      photoId,
      baseBlob: existingFiles?.baseBlob || null,
      exportedBlob: exportedBlob || existingFiles?.exportedBlob || null,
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
