// src/apps/camera/cameraConstants.js
//
// 次元合影相机的静态常量配置：
//   - 原有 6 款复古胶卷与经典胶卷风格预设
//   - 4 种纯前端贴纸渲染风格
//   - 快捷动作预设（用于模式二：快捷预设现场生图）
//   - 贴纸专用正/负面约束词与存储上限常量

import { CAMERA_CLASSIC_FILMS } from './cameraClassicFilms.js';
import { CAMERA_ADDITIONAL_FILMS } from './cameraAdditionalFilms.js';

export const CAMERA_FILMS = [
  {
    id: 'none',
    name: '原片 · 无滤镜',
    iso: null,
    frames: null,
    lab: '#e9e7e3',
    band: '#8f9698',
    css: 'none',
    grain: 0,
    lift: [0, 0, 0],
    unfiltered: true,
    note: '保留照片原本的色彩，不加颗粒和暗角',
  },
  {
    id: 'w200',
    name: '暖阳 200',
    iso: 200,
    frames: 36,
    lab: '#e8a93a',
    band: '#8a2f1c',
    css: 'sepia(0.2) saturate(1.25) contrast(1.06) brightness(1.03)',
    grain: 0.07,
    lift: [10, 5, 0],
    note: '偏暖，适合日落与日常光线',
  },
  {
    id: 's400',
    name: '银盐 400',
    iso: 400,
    frames: 36,
    lab: '#dcd8d0',
    band: '#2b2b2b',
    css: 'grayscale(1) contrast(1.3) brightness(1.02)',
    grain: 0.15,
    lift: [6, 6, 6],
    note: '黑白反差，颗粒质感明显',
  },
  {
    id: 'n800',
    name: '夜航 800',
    iso: 800,
    frames: 24,
    lab: '#2f5d7c',
    band: '#d8443a',
    css: 'hue-rotate(-14deg) saturate(1.35) contrast(1.12) brightness(0.96)',
    grain: 0.17,
    lift: [0, 8, 16],
    note: '冷调高感，夜色与霓虹好用',
  },
  {
    id: 'q160',
    name: '青柠 160',
    iso: 160,
    frames: 36,
    lab: '#a4c96e',
    band: '#2e5a3c',
    css: 'hue-rotate(10deg) saturate(0.88) contrast(0.96) brightness(1.07)',
    grain: 0.06,
    lift: [4, 12, 8],
    note: '清淡偏绿，清爽胶片感',
  },
  {
    id: 'f100',
    name: '褪色 100',
    iso: 100,
    frames: 24,
    lab: '#e6c7a7',
    band: '#7d5b4a',
    css: 'sepia(0.38) saturate(0.72) contrast(0.86) brightness(1.1)',
    grain: 0.09,
    lift: [24, 18, 12],
    note: '柔和发白，像放了很多年',
  },
  {
    id: 'i600',
    name: '即显 600',
    iso: 600,
    frames: 10,
    lab: '#f2efe8',
    band: '#3a6fb5',
    css: 'saturate(1.2) contrast(0.9) brightness(1.08) sepia(0.12)',
    grain: 0.08,
    lift: [12, 10, 14],
    note: '复古即显色调，一盒十张',
  },
  ...CAMERA_CLASSIC_FILMS,
  ...CAMERA_ADDITIONAL_FILMS,
];

export const STICKER_STYLES = [
  { id: 'die', label: '贴纸', desc: '经典手账白边模切贴纸' },
  { id: 'stamp', label: '邮票', desc: '复古锯齿边次元邮票' },
  { id: 'doodle', label: '涂鸦', desc: '手绘墨线错位贴画' },
  { id: 'pixel', label: '像素', desc: '复古点阵像素贴纸' },
];

export const STICKER_STYLE_LABELS = {
  die: '贴纸',
  stamp: '邮票',
  doodle: '涂鸦',
  pixel: '像素',
};

export const CAMERA_RATIOS = {
  '3:4': { width: 960, height: 1280, aspect: 3 / 4, label: '3:4' },
  '1:1': { width: 1080, height: 1080, aspect: 1, label: '1:1' },
};

export const CAMERA_DEFAULT_RATIO = '3:4';

export const normalizeCameraRatio = (ratio) =>
  Object.prototype.hasOwnProperty.call(CAMERA_RATIOS, ratio) ? ratio : CAMERA_DEFAULT_RATIO;

export const QUICK_ACTION_PRESETS = [
  {
    id: 'peace',
    label: '开心比耶',
    prompt: 'v, peace sign, cheerful smile, looking at viewer, winking, upper body',
  },
  {
    id: 'chin',
    label: '托腮看你',
    prompt: 'hand on own chin, head tilt, gentle smile, looking at viewer, leaning forward',
  },
  {
    id: 'peek',
    label: '探头偷看',
    prompt: 'peeking from side, curious expression, sparkling eyes, gripping edge, cute pose',
  },
  {
    id: 'cup',
    label: '捧杯暖手',
    prompt: 'holding a warm mug with both hands, cozy smile, looking at viewer, relaxed pose',
  },
  {
    id: 'pout',
    label: '鼓脸生气',
    prompt: 'pouting, puffed cheeks, arms crossed, slight blush, tsundere expression, looking at viewer',
  },
  {
    id: 'heart',
    label: '比心贴贴',
    prompt: 'heart hands, happy blush, bright smile, looking at viewer, energetic pose',
  },
  {
    id: 'wave',
    label: '挥手招呼',
    prompt: 'waving at viewer, open mouth smile, welcoming gesture, full body',
  },
  {
    id: 'sleepy',
    label: '困倦打盹',
    prompt: 'sleepy, rubbing eyes, half-closed eyes, yawning, cozy cute chibi pose',
  },
];

// 贴纸专用干净拼词约束（NovelAI Danbooru 风格）
export const STICKER_NAI_PREFIX =
  'chibi, solo, cute anime sticker illustration, clean lineart, vibrant flat cel shading';

export const STICKER_NAI_SUFFIX =
  'pure white background, simple background, solid white background, no background, centered composition, full subject inside frame, isolated on white';

export const STICKER_NAI_NEGATIVE =
  '2girls, 2boys, multiple girls, multiple boys, crowd, extra people, complex background, detailed background, scenery, gradient background, grey background, dark background, drop shadow, cast shadow, text, signature, watermark, frame, border, speech bubble, cropped, cut off';

// 第三方自然语言生图后端的纯白底 Q 版贴纸约束
export const STICKER_THIRD_PARTY_PREFIX =
  'Cute anime chibi character sticker illustration of a single solo character, clean lineart, vibrant colors, centered full character inside frame, strictly isolated on a flat pure solid white #FFFFFF background with no scenery, no shadows, no text, and no border.';

// 本地数据库防膨胀上限
export const MAX_UNFAVORITED_STICKERS_PER_CHAR = 40;
export const MAX_CAMERA_PHOTOS = 48;

export const getFilmById = (filmId) => {
  const normalizedId = String(filmId || '').trim();
  return (
    CAMERA_FILMS.find((item) => item.id === normalizedId) ||
    CAMERA_FILMS.find((item) => item.id === 'w200')
  );
};
