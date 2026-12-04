// Photo Booth 的照片级创意配置。
// 边框不是贴纸图层，因此不会进入 stickers 数组，也不会影响贴纸坐标。

export const CAMERA_FRAME_PRESETS = [
  {
    id: 'none',
    name: '无边框',
    note: '保持原始画幅',
    sideRatio: 0,
    topRatio: 0,
    bottomRatio: 0,
    paper: '#000000',
    edge: 'transparent',
    texture: 'none',
  },
  {
    id: 'classic-white',
    name: '经典白边',
    note: '底部留白更宽，适合日常合影',
    sideRatio: 0.026,
    topRatio: 0.026,
    bottomRatio: 0.15,
    paper: '#f6f2e8',
    edge: '#d8d0c1',
    texture: 'paper',
  },
  {
    id: 'warm-paper',
    name: '奶油纸张',
    note: '温暖米白与轻微纸张纹理',
    sideRatio: 0.034,
    topRatio: 0.032,
    bottomRatio: 0.17,
    paper: '#eadfc8',
    edge: '#cdbb9d',
    texture: 'warm-paper',
  },
  {
    id: 'darkroom-black',
    name: '黑色暗房',
    note: '深黑边框，适配夜航与高感胶卷',
    sideRatio: 0.028,
    topRatio: 0.028,
    bottomRatio: 0.12,
    paper: '#181513',
    edge: '#49372e',
    texture: 'darkroom',
  },
];

export const CAMERA_DEFAULT_FRAME_ID = 'none';

export const getFrameById = (frameId) => {
  const normalizedId = String(frameId || '').trim();
  return (
    CAMERA_FRAME_PRESETS.find((item) => item.id === normalizedId) ||
    CAMERA_FRAME_PRESETS.find((item) => item.id === CAMERA_DEFAULT_FRAME_ID)
  );
};

export const getFrameLayout = (frameId, width, height) => {
  const frame = getFrameById(frameId);
  const safeWidth = Math.max(1, Number(width) || 1);
  const safeHeight = Math.max(1, Number(height) || 1);
  const side = Math.round(safeWidth * frame.sideRatio);
  const top = Math.round(safeWidth * frame.topRatio);
  const bottom = Math.round(safeWidth * frame.bottomRatio);
  return {
    frame,
    left: side,
    right: side,
    top,
    bottom,
    width: safeWidth + side * 2,
    height: safeHeight + top + bottom,
    aspect: (safeWidth + side * 2) / (safeHeight + top + bottom),
  };
};
