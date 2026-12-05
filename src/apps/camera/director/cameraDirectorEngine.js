// 角色导演模式的纯规则引擎。
// 这里只产生导演意图和状态结果，绝不直接访问相机或持久化数据。

import {
  DIRECTOR_DEFAULTS,
  DIRECTOR_STATUS,
  getDirectorLineSet,
  getDirectorPersonality,
  normalizeDirectorSettings,
} from './cameraDirectorConstants';

const pickByShot = (items, shotCount = 0) => items[shotCount % items.length] || '';

export const createDirectorSession = ({ sessionId, character, settings = {} } = {}) => {
  const normalized = normalizeDirectorSettings(settings);
  return {
    sessionId: sessionId || 'director-session',
    characterId: character?.id ?? null,
    characterName: character?.name || '角色',
    personality: normalized.personality,
    mode: normalized.mode,
    maxShots: normalized.maxShots,
    cooldownSec: normalized.cooldownSec,
    countdownSec: normalized.countdownSec,
    soundOn: normalized.soundOn,
    flashOn: normalized.flashOn,
    shotCount: 0,
    status: DIRECTOR_STATUS.ARMED,
  };
};

export const getNextDirectorIntent = ({ session, phase = 'prepare' } = {}) => {
  const lineSet = getDirectorLineSet(session?.personality);
  const shotCount = Number(session?.shotCount) || 0;
  const line = pickByShot(lineSet[phase] || lineSet.prepare, shotCount);

  return {
    type: phase === 'countdown' ? 'countdown' : 'speak',
    phase,
    line,
    countdownSec: session?.countdownSec || DIRECTOR_DEFAULTS.countdownSec,
    characterName: session?.characterName || '角色',
  };
};

export const getDirectorEvaluation = ({ session, photoNo } = {}) => {
  const lineSet = getDirectorLineSet(session?.personality);
  const shotCount = Math.max(0, Number(photoNo || session?.shotCount || 1) - 1);

  return {
    personality: getDirectorPersonality(session?.personality).name,
    line: pickByShot(lineSet.review, shotCount),
    photoNo: Number(photoNo) || null,
  };
};

export const getDirectorCaptureBlockReason = ({
  session,
  liveCameraOn,
  isShooting,
  framesLeft,
} = {}) => {
  if (!session) return '导演模式尚未授权';
  if (session.status !== DIRECTOR_STATUS.ARMED && session.status !== DIRECTOR_STATUS.COOLDOWN) {
    return '导演模式当前不可拍摄';
  }
  if (!liveCameraOn) return '请先开启实时镜头';
  if (isShooting) return '上一张照片还在拍摄中';
  if (Number.isFinite(Number(framesLeft)) && Number(framesLeft) <= 0) {
    return '胶卷已拍完';
  }
  if (session.shotCount >= session.maxShots) return '已达到本次拍摄张数上限';
  return '';
};

export const advanceDirectorSession = (session, status = DIRECTOR_STATUS.ARMED) => ({
  ...session,
  shotCount: (Number(session?.shotCount) || 0) + 1,
  status,
});
