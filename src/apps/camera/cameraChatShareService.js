// src/apps/camera/cameraChatShareService.js
//
// 次元合影相机 -> 角色聊天室发送服务（切片 D）：
//   - 查询指定角色名下的聊天窗口列表（兼容单窗直发与多窗选择）
//   - 复用聊天室标准的 sendPhotoMessage 管线发送高清合影照片，并触发实时刷新事件

import db from '../../db';
import { sendPhotoMessage } from '../messages/photoMessageService';
import { normalizeCharacterId } from './cameraStorageService';

/**
 * 查询某位角色名下的全部聊天窗口，按最近活跃时间倒序。
 */
export const listChatsForCharacter = async (characterId) => {
  const normalizedId = normalizeCharacterId(characterId);
  if (normalizedId === null) return [];

  try {
    const allChats = await db.chats.toArray();
    const matched = allChats.filter(
      (chat) => String(chat.characterId) === String(normalizedId)
    );
    matched.sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
      const tb = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });
    return matched;
  } catch (error) {
    console.warn('[CameraChatShare] 查询角色聊天窗口失败：', error);
    return [];
  }
};

/**
 * 将冲印好的合影照片以真实图片消息发送到指定聊天室，并触发聊天室实时刷新。
 */
export const sendCameraExportToChat = async ({ chatId, characterId, blob }) => {
  if (!chatId) {
    throw new Error('缺少目标聊天窗口');
  }
  if (!blob) {
    throw new Error('缺少合影图片数据');
  }

  const normalizedCharId = normalizeCharacterId(characterId);
  const file = new File([blob], `camera-sticker-${Date.now()}.jpg`, {
    type: blob.type || 'image/jpeg',
  });

  await sendPhotoMessage({
    chatId,
    characterId: normalizedCharId,
    file,
  });

  const stamp = new Date().toISOString();
  try {
    await db.chats.update(chatId, { updatedAt: stamp });
  } catch {
    // 忽略更新时间失败
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('new-local-message-inserted', {
        detail: { chatId },
      })
    );
  }

  return true;
};
