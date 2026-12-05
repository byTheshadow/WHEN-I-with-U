// 长 RP 会话活跃时间的最小共享写入器。
// 独立成文件，避免 rpService 与 rpMessageService 互相导入形成循环依赖。

import db from '../../db';

export const touchRpSession = async (sessionId) => {
  if (sessionId === null || sessionId === undefined) return false;

  try {
    const updated = await db.rpSessions.update(Number(sessionId), { updatedAt: Date.now() });
    return updated > 0;
  } catch (err) {
    console.error('[rpSessionActivityService] 更新会话活跃时间失败:', err);
    return false;
  }
};

export default { touchRpSession };
